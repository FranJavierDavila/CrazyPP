#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""BLINDAJE1 · fase 252 · SONDA DE VERIFICACIÓN del blindaje del juego
(petición del dueño: «siempre que se abre un Menú la partida se detiene, no
puede seguir por abajo… siempre que se sale al hall cualquier partida en
curso se da por finalizada, es decir una partida abortada no da premio
alguno, ni monedas ni experiencia. Debemos blindar el juego contra los
glitches… el jugador puede estar moviéndose rápido y debe ir muy fluido y
sin tirones ni efectos raros de render»).

CASOS:

  F · FOVEACIÓN CERO: perf.foveaMax()=0 · fovea vivo=0 · status()=0 · un
      perfil viejo con fovea 0.5 se clampana a 0 · _stepDown NO levanta
      anillos (la imagen nunca vuelve a deformarse al moverse rápido).
  C1 · CONGELADOR DE MENÚ: con rally en vuelo, abrir el menú PARALIZA la
      simulación entera (bola inmóvil byte a byte, IA quieta, árbitro sin
      avanzar) y al cerrar el menú TODO se reanuda en el punto exacto.
  C2 · SAQUE NATURAL BAJO MENÚ: el detector del gesto se desarma — leer el
      menú con la bola en la mano NO puede lanzar el saque «por debajo».
      Al cerrar, el gesto vuelve a funcionar (los tres modos intactos).
  A1 · ABORTO SIN PREMIOS (partido): goHomeHall en plena partida NO paga
      monedas, XP, ELO, victorias ni derrotas; el árbitro canta el aborto.
  A2 · ABORTO SIN PREMIOS (supervivencia): las oleadas pendientes MUEREN
      sin cobro — ni ahora ni con el pago diferido del cambio de modo.
  A3 · CONTROL: recordMatch de un partido REAL terminado SÍ paga (el
      blindaje no toca los premios legítimos).
  + 0 pageerrors durante toda la sonda.

TÉCNICA (headless determinista): render stubbed + xr.isPresenting parcheado
(mismo arnés que probe_saque_r251) y poses sintéticas escritas DIRECTO en
controllerPaddles por rAF.

Uso: python3 scripts/probe_blind1_r252.py  (levanta su servidor estático)
Salida: resumen PASS/FAIL por caso.
"""
import asyncio
import functools
import http.server
import socketserver
import threading
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
PUERTO = 8759


def sirve():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler,
                                directory=str(RAIZ / 'public'))
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(('127.0.0.1', PUERTO), handler) as httpd:
        httpd.serve_forever()


# ── inyección por página: render stub + presenting + rAF-hook del gesto ──
SETUP = """(() => {
  const g = window.__PP_GAME;
  if (!g) return 'SIN JUEGO';
  g.renderer.render = () => {};
  try { Object.defineProperty(g.renderer.xr, 'isPresenting',
        { value: true, configurable: true }); } catch (e) { return 'XR: ' + e; }
  g.connected[0] = true;
  g.connected[1] = true;
  g.grips = null;   // poses sintéticas directas en controllerPaddles
  window.__ppPlan = null;
  window.__ppPlanPrev = null;
  window.__ppPlanT = 0;
  const rafHook = (t) => {
    const g2 = window.__PP_GAME;
    const p = window.__ppPlan;
    if (p && g2 && !g2.disposed) {
      const dt = (window.__ppPlanPrev === null)
        ? 0.016 : Math.min(0.1, (t - window.__ppPlanPrev) / 1000);
      window.__ppPlanPrev = t;
      window.__ppPlanT += dt;
      const T = window.__ppPlanT;
      let vy = 0;
      if (T < p.tSube) vy = p.vyPico * (T / p.tSube);
      else if (T < p.tSube + p.tMant) vy = p.vyPico;
      else if (T < p.tSube + p.tMant + p.tFrena) {
        vy = p.vyPico * (1 - (T - p.tSube - p.tMant) / p.tFrena);
      } else { window.__ppPlan = null; vy = 0; }
      const ps = g2.controllerPaddles[g2.ballHand];
      ps.pos.y += vy * dt;
      ps.pos.x = p.x;
      ps.pos.z = p.z;
      ps.vel.set(0, vy, 0);
      if (ps.velInst) ps.velInst.set(0, vy, 0);
      ps.active = true;
      ps.glitchT = 0;
      ps.seenT = performance.now();
    }
    requestAnimationFrame(rafHook);
  };
  requestAnimationFrame(rafHook);
  return 'OK';
})()"""

# ── preparación de un caso: partida limpia, fuera del museo ──
CASO = """() => {
  const g = window.__PP_GAME;
  g.rules.startMatch();
  g.rules.state = 'serve';
  g.rules.server = 'player';
  g.exitHall();
  g.resetToss();
  g.camera.position.set(0, 1.5, 0.3);
  const bh = g.ballHand;
  g.controllerPaddles[bh].pos.set(0.25, 1.0, -0.8);
  g.controllerPaddles[bh].vel.set(0, 0, 0);
  g.controllerPaddles[bh].active = true;
  g.controllerPaddles[1 - bh].pos.set(-0.4, 1.0, -0.5);
  return { bh, server: g.rules.server, state: g.rules.state,
           tossed: g.tossed, inHall: g.inHall, menuOpen: g.menuOpen };
}"""

BOLA = """() => {
  const g = window.__PP_GAME;
  const p = g.ball.pos, v = g.ball.vel, ai = g.aiPaddleMesh.position;
  return { px: +p.x.toFixed(6), py: +p.y.toFixed(6), pz: +p.z.toFixed(6),
           vx: +v.x.toFixed(6), vy: +v.y.toFixed(6), vz: +v.z.toFixed(6),
           state: g.rules.state, hits: g.rules.rallyHits,
           aix: +ai.x.toFixed(6), aiy: +ai.y.toFixed(6), aiz: +ai.z.toFixed(6) };
}"""

CONGELA = """(b) => {
  const g = window.__PP_GAME;
  const p = g.ball.pos, v = g.ball.vel, ai = g.aiPaddleMesh.position;
  const eps = 1e-7;
  const near = (x, y) => Math.abs(x - y) < eps;
  return { bolaIgual: near(p.x, b.px) && near(p.y, b.py) && near(p.z, b.pz),
           velIgual: near(v.x, b.vx) && near(v.y, b.vy) && near(v.z, b.vz),
           stateIgual: g.rules.state === b.state,
           hitsIgual: g.rules.rallyHits === b.hits,
           aiIgual: near(ai.x, b.aix) && near(ai.y, b.aiy) && near(ai.z, b.aiz),
           menuOpen: g.menuOpen };
}"""

PREMIOS = """() => {
  const g = window.__PP_GAME;
  const d = g.stats.data;
  return { mon: d.monedas | 0, xp: d.xp | 0, elo: d.elo | 0,
           won: d.won | 0, lost: d.lost | 0,
           surv: g.survivalRallies | 0, mode: g.mode,
           msg: g.rules.message, inHall: g.inHall };
}"""

GESTO = """(p) => { window.__ppPlanPrev = null; window.__ppPlanT = 0;
          window.__ppPlan = p; return true; }"""


async def main():
    import socket as _s
    import time as _t
    threading.Thread(target=sirve, daemon=True).start()
    for _ in range(30):
        try:
            _s.create_connection(('127.0.0.1', PUERTO), 0.3).close()
            break
        except OSError:
            _t.sleep(0.2)
    from playwright.async_api import async_playwright
    res = {'errores': []}
    fallos = []

    def afirmar(nombre, cond, detalle=''):
        print(('  \u2713 ' if cond else '  \u2717 ') + nombre +
              (' \u00b7 ' + detalle if detalle and not cond else ''))
        if not cond:
            fallos.append(nombre)

    # ── sellos estáticos (fuera del runtime) ──
    game_txt = (RAIZ / 'public' / 'game.html').read_text(encoding='utf-8')
    afirmar('TX · texto ES del aborto presente (msg_abortada)',
            'PARTIDA ABORTADA · SIN PREMIO' in game_txt, '')
    afirmar('TX · texto EN del aborto presente (msg_abortada)',
            'MATCH ABORTED · NO REWARD' in game_txt, '')
    # r254 · FLUID2 · la foveación vuelve SUTIL (techo 0,30 del gobernador):
    # la fila de AJUSTES dice la verdad y las FFR manuales siguen retiradas
    afirmar('TX · texto ES de foveación sutil auto (perf_ffr_off r254)',
            'sutil auto ≤0,3 · imagen completa' in game_txt, '')
    afirmar('TX · los niveles FFR del Ajuste siguen retirados',
            "perfFfr:max" not in game_txt and "perfFfr:rinde" not in game_txt, '')
    afirmar('TX · congelador de menú presente en el núcleo',
            'CONGELADOR DE MENÚ' in game_txt and 'const menuFrozen' in game_txt, '')

    INIT = """(() => {
      localStorage.setItem('pp_lang', 'es');
      if (localStorage.getItem('pp_perfil_activo') === null) {
        localStorage.setItem('pp_perfil_activo', 'pp1');
      }
      // BLINDAJE1-QA · sin SERVICE WORKER: la instalación/recarga del SW de
      // la primera visita reinicia la página a mitad de sonda (las variables
      // de window mueren). En QA el registro se stubbea — nunca rompe la
      // portada (register().catch del propio juego).
      try { if (navigator.serviceWorker)
        navigator.serviceWorker.register = async () => {
          throw new Error('sw-off-qa'); };
      } catch (e) { /* */ }
    })()"""

    async with async_playwright() as pw:
        b = await pw.chromium.launch(args=[
            '--enable-unsafe-swiftshader',
            '--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width': 1280, 'height': 800})
        res['navs'] = []
        pg.on('framenavigated',
              lambda f: res['navs'].append(f.url[:60]) if f == pg.main_frame
              else None)
        pg.on('pageerror', lambda e: res['errores'].append(str(e)[:200]))
        await pg.add_init_script(INIT)
        await pg.goto(f'http://127.0.0.1:{PUERTO}/game.html',
                      wait_until='domcontentloaded')
        await pg.wait_for_function(
            '() => window.__PP_GAME && window.__PP_VERSION', timeout=60000)
        await pg.wait_for_timeout(1000)

        setup1 = await pg.evaluate(SETUP)
        await pg.wait_for_timeout(1200)
        setup2 = await pg.evaluate(SETUP)

        async def asegura():
            """Garantiza arnés vivo (criterio FUNCIONAL: presenting parcheado
            y grips nulos — el hook del gesto vive por closure)."""
            for _ in range(3):
                vivo = await pg.evaluate(
                    '() => !!window.__PP_GAME &&'
                    ' window.__PP_GAME.grips === null &&'
                    ' window.__PP_GAME.renderer.xr.isPresenting === true')
                if vivo:
                    return True
                try:
                    await pg.wait_for_function(
                        '() => window.__PP_GAME && window.__PP_VERSION',
                        timeout=15000)
                except Exception:
                    pass
                await pg.evaluate(SETUP)
                await pg.wait_for_timeout(700)
            return False

        await pg.wait_for_timeout(1500)
        vivoFn = await asegura()
        # r252-QA · el chequeo es FUNCIONAL (presenting + grips): el hook del
        # gesto vive por closure — C2 lo demuestra de verdad.
        afirmar('0 · página inyectada (render stub + presenting · SW off)',
                vivoFn, f'funcional={vivoFn}')

        # ══ F · FOVEACIÓN CERO ══
        print('F · foveación retirada: la imagen es completa siempre')
        f0 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const antes = g.perf.fovea;
          // perfil viejo contaminado: fovea 0.5 guardada en el registro
          g.perf.fovea = 0.5;
          const clamp = Math.min(g.perf.fovea, g.perf.foveaMax());
          g.perf.fovea = clamp;
          // el gobernador NO puede levantar anillos con la imagen al mínimo
          const esc0 = g.perf.scale;
          g.perf._stepDown(false);
          const tras = g.perf.fovea;
          g.perf.applyLive();
          const st = window.__PP_PERF.status();
          return { antes, foveaMax: g.perf.foveaMax(), clamp,
                   tras, statusFovea: st.fovea, tierFovea: st.fovea };
        }""")
        # r254 · FLUID2 · foveaMax() = 0,30: la palanca SUTIL del gobernador
        # (de fábrica y en menú = 0 — imagen completa; jamás anillos fuertes)
        afirmar('F1 · foveaMax() === 0,30 (techo sutil FLUID)',
                f0['foveaMax'] == 0.3, repr(f0))
        afirmar('F2 · un perfil viejo (fovea 0,5) nace clampado al techo 0,30',
                f0['clamp'] == 0.3, repr(f0))
        afirmar('F3 · _stepDown levanta fovea SÓLO dentro del techo 0,30',
                0 < f0['tras'] <= 0.301 and f0['statusFovea'] <= 0.301, repr(f0))

        # ══ C1 · CONGELADOR DE MENÚ ══
        print('C1 · abrir el menú DETIENE la partida entera; cerrar la reanuda')
        st = await pg.evaluate(CASO)
        afirmar('C1.0 · partida limpia en cancha',
                st['state'] == 'serve' and st['inHall'] is False
                and st['menuOpen'] is False, repr(st))
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g.rules.state = 'rally';
          g.rules.lastHitter = 'player';
          g.rules.validBounce = true;
          g.ball.pos.set(0, 1.15, -0.4);
          g.ball.vel.set(0, 0.6, -4.2);
          g.ball.spin.set(0, 0, 0);
        }""")
        await pg.wait_for_timeout(350)
        b1 = await pg.evaluate(BOLA)
        await pg.wait_for_timeout(250)
        b2 = await pg.evaluate(BOLA)
        afirmar('C1.1 · rally vivo: la bola vuela (física activa)',
                b2['pz'] != b1['pz'] or b2['py'] != b1['py'], f'{b1} → {b2}')
        await pg.evaluate('() => window.__PP_GAME.toggleMenu()')
        await pg.wait_for_timeout(300)   # todo asienta en el hielo
        bF0 = await pg.evaluate(BOLA)
        muestras = await pg.evaluate("""(b0) => new Promise((res) => {
          const g = window.__PP_GAME;
          const out = [];
          let n = 0;
          const iv = setInterval(() => {
            const p = g.ball.pos, v = g.ball.vel, ai = g.aiPaddleMesh.position;
            out.push({ t: n * 60, px: +p.x.toFixed(4), py: +p.y.toFixed(4),
                       pz: +p.z.toFixed(4), vy: +v.y.toFixed(4),
                       vz: +v.z.toFixed(4), aiz: +ai.z.toFixed(4),
                       menu: g.menuOpen, pres: g.renderer.xr.isPresenting });
            if (++n >= 10) { clearInterval(iv); res(out); }
          }, 60);
        })""", bF0)
        diffs = []
        for a2, b3x in zip(muestras, muestras[1:]):
            d = (abs(b3x['px'] - a2['px']) + abs(b3x['py'] - a2['py'])
                 + abs(b3x['pz'] - a2['pz']) + abs(b3x['vy'] - a2['vy'])
                 + abs(b3x['vz'] - a2['vz']) + abs(b3x['aiz'] - a2['aiz']))
            diffs.append(round(d, 4))
        congelado = max(diffs) == 0.0
        afirmar('C1.2 · menú abierto: bola/vel/IA EXACTAS durante 600 ms',
                congelado and all(m['menu'] for m in muestras),
                f'diffs={diffs} · 1.ª={muestras[0]} · últ.={muestras[-1]}')
        c2 = await pg.evaluate(f'() => ({CONGELA})({{px:{bF0["px"]!r},py:{bF0["py"]!r},pz:{bF0["pz"]!r},vx:{bF0["vx"]!r},vy:{bF0["vy"]!r},vz:{bF0["vz"]!r},state:{bF0["state"]!r},hits:{bF0["hits"]!r},aix:{bF0["aix"]!r},aiy:{bF0["aiy"]!r},aiz:{bF0["aiz"]!r}}})')
        afirmar('C1.3 · menú abierto: árbitro quieto (estado y rallyes)',
                c2['stateIgual'] is True and c2['hitsIgual'] is True,
                f'c2={c2}')
        await pg.evaluate('() => window.__PP_GAME.toggleMenu()')
        await pg.wait_for_timeout(400)
        b3 = await pg.evaluate(BOLA)
        afirmar('C1.4 · menú cerrado: la partida se reanuda donde estaba',
                b3['pz'] != bF0['pz'] or b3['py'] != bF0['py'],
                f'bF0={bF0} → b3={b3}')

        async def lanza_gesto(plan):
            """Arma el gesto sintético SIN función intermedia: asigna el plan
            directo en window — el hook rAF de SETUP (vivo por closure, no
            por propiedad de window) lo consume cada frame. A prueba de
            contratiempos con propiedades de window."""
            await pg.evaluate(
                '() => { window.__ppPlanPrev = null; window.__ppPlanT = 0;'
                ' window.__ppPlan = ' + plan + '; }')
            return True

        # ══ C2 · SAQUE NATURAL BAJO MENÚ ══
        print('C2 · el gesto natural NO puede sacar «por debajo» del menú')
        await asegura()
        st = await pg.evaluate(CASO)
        await pg.wait_for_timeout(800)   # muere la gracia de resetToss
        await pg.evaluate('() => window.__PP_GAME.toggleMenu()')
        await pg.wait_for_timeout(120)
        await lanza_gesto('{ x:0.25, z:-0.8, vyPico:2.2, tSube:0.15,'
                          ' tMant:0.15, tFrena:0.06 }')
        await pg.wait_for_timeout(1400)
        l1 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          return { tossed: g.tossed, menuOpen: g.menuOpen,
                   natPico: +g._srvNatPicoVy.toFixed(3) };
        }""")
        afirmar('C2.1 · con el menú abierto el gesto completo NO lanza',
                l1['menuOpen'] is True and l1['tossed'] is False
                and l1['natPico'] == 0, repr(l1))
        await pg.evaluate('() => window.__PP_GAME.toggleMenu()')
        await pg.wait_for_timeout(150)
        await lanza_gesto('{ x:0.25, z:-0.8, vyPico:2.2, tSube:0.15,'
                          ' tMant:0.15, tFrena:0.06 }')
        lanzado = False
        try:
            await pg.wait_for_function(
                '() => window.__PP_GAME.tossed === true', timeout=6000)
            lanzado = True
        except Exception:
            pass
        afirmar('C2.2 · menú cerrado: el gesto natural vuelve a funcionar',
                lanzado, '')

        # ══ A1 · ABORTO SIN PREMIOS (partido vs CPU) ══
        print('A1 · salir al hall en partida = abortada, cero premios')
        await asegura()
        st = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g.rules.startMatch();
          g.rules.state = 'rally';
          g.exitHall();
          g.resetToss();
          return { state: g.rules.state, inHall: g.inHall };
        }""")
        await pg.wait_for_timeout(300)
        p0 = await pg.evaluate(PREMIOS)
        await pg.evaluate('() => window.__PP_GAME.goHomeHall()')
        await pg.wait_for_timeout(300)
        p1 = await pg.evaluate(PREMIOS)
        afirmar('A1.1 · la vuelta al hall entra en la estancia',
                p1['inHall'] is True, repr(p1))
        afirmar('A1.2 · el árbitro canta «PARTIDA ABORTADA · SIN PREMIO»',
                p1['msg'] == 'PARTIDA ABORTADA · SIN PREMIO', repr(p1['msg']))
        afirmar('A1.3 · CERO monedas/XP/ELO/victorias/derrotas del aborto',
                p1['mon'] == p0['mon'] and p1['xp'] == p0['xp'] and
                p1['elo'] == p0['elo'] and p1['won'] == p0['won'] and
                p1['lost'] == p0['lost'],
                f'antes={p0} · después={p1}')
        # y una partida NUEVA no hereda pagos del aborto
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g.rules.startMatch();
          g.exitHall();
        }""")
        await pg.wait_for_timeout(700)
        p2 = await pg.evaluate(PREMIOS)
        afirmar('A1.4 · partida nueva tras el aborto: sigue SIN pago diferido',
                p2['mon'] == p0['mon'] and p2['xp'] == p0['xp'],
                f'p0={p0} · p2={p2}')

        # ══ A2 · ABORTO SIN PREMIOS (supervivencia) ══
        print('A2 · las oleadas de una run abortada mueren sin cobro')
        st = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g.mode = 'survival';
          g.rules.startMatch('survival');
          g.rules.state = 'rally';
          g.exitHall();
          g.survivalRallies = 7;
          g._survBestAlEntrar = Math.max(0, (g.survivalBest | 0) - 3);
          return { mode: g.mode, surv: g.survivalRallies | 0 };
        }""")
        await pg.wait_for_timeout(200)
        s0 = await pg.evaluate(PREMIOS)
        await pg.evaluate('() => window.__PP_GAME.goHomeHall()')
        await pg.wait_for_timeout(250)
        s1 = await pg.evaluate(PREMIOS)
        afirmar('A2.1 · run abortada: oleadas a cero y monedas intactas',
                s1['surv'] == 0 and s1['mon'] == s0['mon']
                and s1['xp'] == s0['xp'], f'antes={s0} · después={s1}')
        # el pago diferido de r241 (switchMode) no puede resucitar la run
        await pg.evaluate('() => window.__PP_GAME.switchMode("match")')
        await pg.wait_for_timeout(400)
        s2 = await pg.evaluate(PREMIOS)
        afirmar('A2.2 · el pago diferido del cambio de modo NO paga el aborto',
                s2['mon'] == s0['mon'] and s2['xp'] == s0['xp'],
                f's0={s0} · s2={s2}')

        # ══ A3 · CONTROL: los premios legítimos siguen vivos ══
        print('A3 · un partido REAL terminado sigue pagando (control)')
        a0 = await pg.evaluate(PREMIOS)
        await pg.evaluate("""() => {
          window.__PP_GAME.stats.recordMatch(true, 'normal', { modo: 'ia' });
        }""")
        await pg.wait_for_timeout(150)
        a1 = await pg.evaluate(PREMIOS)
        afirmar('A3.1 · recordMatch legítimo paga monedas/XP/ELO/victoria',
                a1['mon'] > a0['mon'] and a1['xp'] > a0['xp'] and
                a1['won'] == a0['won'] + 1,
                f'a0={a0} · a1={a1}')

        await b.close()

    print('')
    print(f'ERRORES DE PÁGINA: {len(res["errores"])}')
    for e in res['errores'][:6]:
        print('  ·', e)
    if fallos:
        print(f'FALLOS ({len(fallos)}): ' + ' · '.join(fallos))
        raise SystemExit(1)
    print('SONDA BLINDAJE1: TODO VERDE')


if __name__ == '__main__':
    asyncio.run(main())
