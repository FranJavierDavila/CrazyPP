#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""FLUID1 · fase 253 · SONDA DE VERIFICACIÓN del reloj en tiempo real y del
gobernador honesto (petición del dueño: «algo ha pasado… las partidas
parecen que van a cámara lenta. Revisión profunda no sea que tengamos algo
penalizando el render… la fluidez, calidad deben ser MÁXIMAS siempre»).

★★★ JUBILADA EN r254 (FLUID2) — NO EJECUTAR ★★★
Los casos TX/P1/G1/S1 describen la escalera y la época de r253 (e253,
foveaMax 0, 90→72→60 inmediato) que r254 LEGITIMAMENTE cambió (techo
sutil 0.30, escalera 90→72→fovea→60→escala, época e254). La cobertura
VIVA del reloj (R1/R2) y del gobernador vive en probe_fluid2_r254.py.
El main() corta con aviso para que ninguna batería la arrastre.

CAUSA RAÍZ (r250+r252 → r253): el render nativo 1.0-1.25 SIN foveación
cargó la GPU hasta el territorio de frames perdidos (< 45 FPS) y los caps
del paso de simulación (uiMax 1/30 · fisMax 1/45) MINTÍAN la velocidad
justo ahí: partida a cámara lenta. Además los perfiles de casco guardados
por la sonda de la era fovea (render barato) seguían mandando una escala
que el render actual ya no puede pagar, y el orden de _stepDown gastaba
45+ s en palancas muertas (fovea jubilada, escala que no aplica en sesión)
antes de tocar los 60 Hz de emergencia.

CASOS:

  TX · SELLOS ESTÁTICOS: PASO_TUNE 1/15 · PERF_EPOCA e253 · epo en el
       perfil guardado · escalera de _stepDown sin los escalones de fovea
       muertos · sonda de boot con 2 rondas útiles.
  R1 · RELOJ EN TIEMPO REAL: bucle pilotado a mano a ~17 FPS (frames de
       56,7 ms — territorio de la queja): la bola integra su tiempo REAL.
       Vuelo limpio (sin drag: dragMul=0, spin=0) → cinemática EXACTA
       t_eff = 2·Δy/(vy_a+vy_b) frente al reloj de pared: ratio ≈ 1.
       Los caps viejos daban ≈ 0,38 (fisMax 1/45) — cámara lenta.
  R2 · CLAMP ANTI-ESPIRAL: a 8 FPS sintéticos (frames de 120 ms, hitch
       extremo) el clamp 1/15 actúa (ratio ≈ 0,556) — sin espiral de la
       muerte ni barridos gigantes de intervalo.
  P1 · ÉPOCA DEL RENDER: un perfil guardado de la era fovea (sin epo) se
       DESCARTA entero (escala/rate al default del tier, lastCal null → la
       sonda recalibra al entrar en VR) y el perfil de la época ACTUAL se
       honra tras recargar. save() escribe epo:'e253'.
  G1 · ESCALERA _stepDown: 90→72 (vivo) → 60 de emergencia INMEDIATO (el
       orden viejo caminaba 45+ s la escala sin alivio) → y solo entonces
       la escala baja PARA LA PRÓXIMA sesión (piso 1,0) · con el MENÚ
       abierto la escala no se toca.
  S1 · SONDA DE BOOT: _probeRound falla → ronda 0 baja 90→72 · ronda 1
       escala −0,15 y CIERRA (cap 2, antes 3 con una ronda quemada en
       fovea muerta) · emergencia 60 con media < 60.
  + 0 pageerrors durante toda la sonda.

TÉCNICA (headless determinista): render stubbed + xr.isPresenting parcheado
(mismo arnés que probe_blind1_r252) y BUCLE PILOTADO A MANO —
setAnimationLoop(null) + g.animate(t) sintético con setTimeout REAL: el dt
del frame es EXACTO y el reloj de pared es medible sin depender del rAF de
SwiftShader.

Uso: python3 scripts/probe_fluid_r253.py  (levanta su servidor estático)
Salida: resumen PASS/FAIL por caso.
"""
import asyncio
import functools
import http.server
import socketserver
import threading
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
PUERTO = 8762


def sirve():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler,
                                directory=str(RAIZ / 'public'))
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(('127.0.0.1', PUERTO), handler) as httpd:
        httpd.serve_forever()


# ── inyección por página: render stub + presenting (arnés r252) ──
SETUP = """(() => {
  const g = window.__PP_GAME;
  if (!g) return 'SIN JUEGO';
  g.renderer.render = () => {};
  try { Object.defineProperty(g.renderer.xr, 'isPresenting',
        { value: true, configurable: true }); } catch (e) { return 'XR: ' + e; }
  g.connected[0] = true;
  g.connected[1] = true;
  return 'OK';
})()"""

INIT = """(() => {
  localStorage.setItem('pp_lang', 'es');
  if (localStorage.getItem('pp_perfil_activo') === null) {
    localStorage.setItem('pp_perfil_activo', 'pp1');
  }
  // BLINDAJE1-QA · sin SERVICE WORKER (misma razón que la sonda r252)
  try { if (navigator.serviceWorker)
    navigator.serviceWorker.register = async () => {
      throw new Error('sw-off-qa'); };
  } catch (e) { /* */ }
  // FLUID1-P1 · perfil CONTAMINADO de la era fovea (sin epo): escala 1,25
  // calibrada cuando el render tenía compresión periférica barata
  localStorage.setItem('ppxr_perf_v2', JSON.stringify({
    tier: 'gen', auto: true, scale: 1.25, fovea: 0.4, rate: 90,
    cal: { fps: 88, when: 1700000000000, round: 1 }, ffr: 'def',
  }));
})()"""

INIT_EPOCA_OK = """(() => {
  localStorage.setItem('pp_lang', 'es');
  if (localStorage.getItem('pp_perfil_activo') === null) {
    localStorage.setItem('pp_perfil_activo', 'pp1');
  }
  try { if (navigator.serviceWorker)
    navigator.serviceWorker.register = async () => {
      throw new Error('sw-off-qa'); };
  } catch (e) { /* */ }
  // FLUID1-P1b · perfil de la ÉPOCA ACTUAL: se honra entero
  localStorage.setItem('ppxr_perf_v2', JSON.stringify({
    tier: 'gen', auto: true, scale: 1.10, fovea: 0, rate: 72,
    cal: { fps: 70, when: 1700000000000, round: 1 }, ffr: 'def',
    epo: 'e253',
  }));
})()"""

# ── R1/R2 · bola en vuelo limpio (sin drag → cinemática exacta) ──
BOLA_LIBRE = """window.__bolaLibre = (vy0) => {
  const g = window.__PP_GAME;
  window.__drvGen = (window.__drvGen || 0) + 1;   // mata cualquier driver vivo
  if (window.__drv) window.__drv.on = false;
  g.rules.startMatch();
  g.exitHall();                       // fuera del salón (r252: aborto anunciado — inofensivo aquí)
  g.rules.state = 'rally';            // sin glue del saque ni rescate de 8 s
  g.rules.server = 'player';
  g.tossed = true;
  g.resetToss();
  const b = g.ball;
  b.frozen = false;
  b.ppTransito = false;
  b.__ppRestIdx = -1;
  b.__ppMesa = 0;
  b.ignoreNet = true;                 // sin red que la detenga
  b.ppEfecto = false;                 // sin Magnus
  b.spin.set(0, 0, 0);
  b.dragMul = 0;                      // sin drag: vuelo = g constante → cinemática EXACTA
  // fuera de la mesa (x 1,6 > halfWidth) y lejos de las dos palas
  b.pos.set(1.6, 1.0, 0.2);
  b.vel.set(0, vy0, 0);
  const pp = g.controllerPaddles[0];
  pp.pos.set(-0.6, 0.4, 1.7);
  pp.vel.set(0, 0, 0);
  pp.active = true;
  pp.glitchT = 0;
  return { y: b.pos.y, vy: b.vel.y };
}"""

MUESTRA_BOLA = """() => {
  const b = window.__PP_GAME.ball;
  return { t: performance.now(), y: b.pos.y, vy: b.vel.y };
}"""

PILOTA = """window.__pilota = (pasoMs) => {
  const g = window.__PP_GAME;
  const gen = (window.__drvGen = (window.__drvGen || 0) + 1);  // token de generación: el driver viejo MUERE
  g.renderer.setAnimationLoop(null);   // el rAF de SwiftShader ya no manda
  window.__drv = { t: performance.now(), on: true, err: '', frames: 0 };
  const tick = () => {
    if (gen !== window.__drvGen) return;   // superseded: sin un solo frame más
    const d = window.__drv;
    if (!d || !d.on) return;
    d.t += pasoMs;
    d.frames++;
    try { g.animate(d.t); } catch (e) { d.err = String(e).slice(0, 160); }
    setTimeout(tick, pasoMs);
  };
  setTimeout(tick, pasoMs);
  return 'OK';
}"""

PARA_PILOTO = """() => {
  window.__drvGen = (window.__drvGen || 0) + 1;   // el token viejo deja de disparar
  if (window.__drv) window.__drv.on = false;
  return true;
}"""


async def main():
    print('JUBILADA · probe_fluid_r253 fue sustituida por probe_fluid2_r254')
    print('(fase 254 · FLUID2) — la escalera/época que esta sonda fija '
          'cambió de forma legítima en r254.')
    raise SystemExit(0)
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

    # ══ TX · sellos estáticos ══
    game_txt = (RAIZ / 'public' / 'game.html').read_text(encoding='utf-8')
    print('TX · sellos estáticos del reloj y del gobernador')
    afirmar('TX · PASO_TUNE en tiempo real (uiMax 1/15 · fisMax 1/15)',
            'const PASO_TUNE = { uiMax: 1 / 15, fisMax: 1 / 15 };' in game_txt, '')
    afirmar('TX · el cap viejo de física 1/45 está fuera',
            'fisMax: 1 / 45' not in game_txt, '')
    afirmar('TX · el cap viejo de UI 1/30 está fuera',
            'uiMax: 1 / 30' not in game_txt, '')
    afirmar("TX · PERF_EPOCA 'e253' presente",
            "const PERF_EPOCA = 'e253';" in game_txt, '')
    afirmar('TX · el perfil guardado exige SU época (load)',
            'd.epo === PERF_EPOCA' in game_txt, '')
    afirmar('TX · el perfil guardado escribe SU época (save)',
            'epo: PERF_EPOCA' in game_txt, '')
    afirmar('TX · _stepDown: emergencia 60 antes de tocar escala',
            'último palanco vivo' in game_txt, '')
    afirmar('TX · los escalones de fovea muerta están retirados',
            'this.fovea + 0.08' not in game_txt and
            'this.fovea + 0.10' not in game_txt, '')
    afirmar('TX · sonda de boot: 2 rondas útiles (cap ronda 2)',
            'p.round >= 2' in game_txt, '')

    async with async_playwright() as pw:
        b = await pw.chromium.launch(args=[
            '--enable-unsafe-swiftshader',
            '--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width': 1280, 'height': 800})
        pg.on('pageerror', lambda e: res['errores'].append(str(e)[:200]))
        await pg.add_init_script(INIT)
        await pg.goto(f'http://127.0.0.1:{PUERTO}/game.html',
                      wait_until='domcontentloaded')
        await pg.wait_for_function(
            '() => window.__PP_GAME && window.__PP_VERSION', timeout=60000)
        await pg.wait_for_timeout(800)
        setup1 = await pg.evaluate(SETUP)
        afirmar('0 · página inyectada (render stub + presenting)',
                setup1 == 'OK', f'setup={setup1}')
        await pg.evaluate(BOLA_LIBRE)
        await pg.evaluate(PILOTA)

        # ══ P1 · ÉPOCA DEL RENDER (perfil contaminado descartado) ══
        print('P1 · época del render: el perfil de la era fovea se descarta')
        p1 = await pg.evaluate("""() => {
          const p = window.__PP_GAME.perf;
          const ls = JSON.parse(localStorage.getItem('ppxr_perf_v2') || '{}');
          return { scale: p.scale, fovea: p.fovea, rate: p.rate,
                   lastCal: p.lastCal, auto: p.auto,
                   epoGuardado: ls.epo || null };
        }""")
        afirmar('P1a · la escala 1,25 de la era fovea NO sobrevive (default tier gen 1,20)',
                abs(p1['scale'] - 1.20) < 0.001, f"scale={p1['scale']}")
        afirmar('P1b · sin lastCal vieja → la sonda recalibra al entrar en VR',
                p1['lastCal'] is None, f"lastCal={p1['lastCal']}")
        afirmar('P1c · fovea nace 0 (jubilada)',
                p1['fovea'] == 0, f"fovea={p1['fovea']}")
        await pg.evaluate('() => window.__PP_GAME.perf.save()')
        p1s = await pg.evaluate(
            "() => JSON.parse(localStorage.getItem('ppxr_perf_v2') || '{}')")
        afirmar("P1d · save() escribe epo:'e253'",
                p1s.get('epo') == 'e253', f"epo={p1s.get('epo')}")

        # ══ G1 · ESCALERA _stepDown (solo palancas vivas) ══
        print('G1 · escalera _stepDown: 72 → 60 inmediato → escala próxima sesión')
        g1 = await pg.evaluate("""() => {
          const p = window.__PP_GAME.perf;
          const out = [];
          p.rate = 90; p.scale = 1.20; p.fovea = 0; p._coolDown = 0;
          p._stepDown(true);
          out.push({ paso: 's90', rate: p.rate, scale: p.scale });
          p._stepDown(false);
          out.push({ paso: 's72', rate: p.rate, scale: p.scale });
          p._stepDown(false);
          out.push({ paso: 's60', rate: p.rate, scale: p.scale });
          p._stepDown(false);
          out.push({ paso: 's60b', rate: p.rate, scale: p.scale });
          p._stepDown(false);
          out.push({ paso: 's60c', rate: p.rate, scale: p.scale });
          // menú abierto: la escala NO se toca
          const g = window.__PP_GAME;
          const mgViejo = g.menuGroup;
          g.menuOpen = true;
          g.menuGroup = { visible: true };
          p.scale = 1.15;
          p._stepDown(false);
          out.push({ paso: 'sMenu', rate: p.rate, scale: p.scale });
          g.menuOpen = false;
          g.menuGroup = mgViejo;
          return out;
        }""")
        by = {o['paso']: o for o in g1}
        afirmar('G1a · 90 → 72 (vivo e inmediato), escala intacta',
                by['s90']['rate'] == 72 and
                abs(by['s90']['scale'] - 1.20) < 0.001, f"{by['s90']}")
        afirmar('G1b · en el piso y fallando → 60 de EMERGENCIA al primer golpe',
                by['s72']['rate'] == 60 and
                abs(by['s72']['scale'] - 1.20) < 0.001, f"{by['s72']}")
        afirmar('G1c · con la tasa al suelo → la escala baja PARA LA PRÓXIMA sesión',
                by['s60']['rate'] == 60 and
                abs(by['s60']['scale'] - 1.10) < 0.001, f"{by['s60']}")
        afirmar('G1d · el colchón llega a 1,0 y se queda (piso r250)',
                by['s60c']['rate'] == 60 and
                abs(by['s60c']['scale'] - 1.0) < 0.001, f"{by['s60c']}")
        afirmar('G1e · MENÚ abierto: la escala NO se degrada (se está leyendo)',
                abs(by['sMenu']['scale'] - 1.15) < 0.001, f"{by['sMenu']}")

        # ══ S1 · SONDA DE BOOT (_probeRound, cap 2 rondas) ══
        print('S1 · sonda de boot: rondas útiles y emergencia honesta')
        s1 = await pg.evaluate("""() => {
          const p = window.__PP_GAME.perf;
          const out = [];
          p.rate = 90; p.scale = 1.20; p.fovea = 0; p.auto = true;
          p.probe = { round: 0, t: 0, n: 0, acc: 0, min: 999, why: 'qa' };
          p._probeRound(40, 35);   // falla el piso de la sonda (84 de media pedida)
          out.push({ ronda: 0, rate: p.rate, scale: p.scale, activa: !!p.probe });
          if (p.probe) {
            p._probeRound(40, 35);
            out.push({ ronda: 1, rate: p.rate, scale: p.scale, activa: !!p.probe });
          }
          return out;
        }""")
        afirmar('S1a · ronda 0 falla → 90→72 (la fovea muerta ya no quema rondas)',
                s1 and s1[0]['rate'] == 72, f"{s1 and s1[0]}")
        afirmar('S1b · ronda 1 falla → escala −0,15 y CAP: la sonda cierra (antes 3)',
                len(s1) > 1 and not s1[1]['activa'] and
                abs(s1[1]['scale'] - 1.05) < 0.001, f"{s1[1:]}")
        afirmar('S1c · cierre con media < 60 → emergencia 60 honesta',
                len(s1) > 1 and s1[1]['rate'] == 60, f"{s1[1:]}")

        # ══ R1 · RELOJ EN TIEMPO REAL (frames de 56,7 ms ≈ 17,6 FPS) ══
        print('R1 · reloj en tiempo real a ~17,6 FPS (frames 56,7 ms)')
        await pg.evaluate('(v) => window.__bolaLibre(v)', 6.0)
        await pg.evaluate('(v) => window.__pilota(v)', 56.7)
        await pg.wait_for_timeout(250)   # el vuelo se estabiliza en el aire
        m1a = await pg.evaluate(MUESTRA_BOLA)
        await pg.wait_for_timeout(800)   # ventana de muestreo REAL
        m1b = await pg.evaluate(MUESTRA_BOLA)
        drv1 = await pg.evaluate(
            "() => ({ f: window.__drv.frames, err: window.__drv.err })")
        await pg.evaluate(PARA_PILOTO)
        t_wall1 = (m1b['t'] - m1a['t']) / 1000.0
        dy1 = m1b['y'] - m1a['y']
        denom1 = m1a['vy'] + m1b['vy']
        t_eff1 = (2.0 * dy1 / denom1) if abs(denom1) > 0.5 else -1.0
        ratio1 = t_eff1 / t_wall1 if t_wall1 > 0 else -1.0
        afirmar('R1a · el bucle pilotado corre (frames avanzan, sin error)',
                drv1['f'] > 10 and drv1['err'] == '',
                f"frames={drv1['f']} err={drv1['err']}")
        afirmar('R1b · el vuelo medido avanza 1:1 con el reloj de pared (ratio ≥ 0,90)',
                0.90 <= ratio1 <= 1.15,
                f"ratio={ratio1:.3f} · t_eff={t_eff1:.3f}s · t_wall={t_wall1:.3f}s")
        afirmar('R1c · la bola sigue en vuelo (la ventana no toca el suelo)',
                m1b['y'] > 0.25, f"y={m1b['y']:.3f}")

        # ══ R2 · CLAMP ANTI-ESPIRAL (frames de 120 ms ≈ 8 FPS) ══
        print('R2 · clamp anti-espiral a 8 FPS (frames 120 ms): ratio ≈ 0,556')
        await pg.evaluate('(v) => window.__bolaLibre(v)', 6.0)
        await pg.evaluate('(v) => window.__pilota(v)', 120.0)
        await pg.wait_for_timeout(250)
        m2a = await pg.evaluate(MUESTRA_BOLA)
        await pg.wait_for_timeout(600)
        m2b = await pg.evaluate(MUESTRA_BOLA)
        await pg.evaluate(PARA_PILOTO)
        t_wall2 = (m2b['t'] - m2a['t']) / 1000.0
        dy2 = m2b['y'] - m2a['y']
        denom2 = m2a['vy'] + m2b['vy']
        t_eff2 = (2.0 * dy2 / denom2) if abs(denom2) > 0.5 else -1.0
        ratio2 = t_eff2 / t_wall2 if t_wall2 > 0 else -1.0
        esperado2 = (1 / 15) / 0.120   # cap 1/15 ÷ frame real = 0,5556
        afirmar('R2a · el clamp actúa EXACTO en el cap (ratio 0,556 ± 0,06)',
                abs(ratio2 - esperado2) <= 0.06,
                f"ratio={ratio2:.3f} · esperado={esperado2:.3f}")
        afirmar('R2b · la bola sigue en vuelo (ventana sin suelo)',
                m2b['y'] > 0.25, f"y={m2b['y']:.3f}")

        # ══ P1b · ÉPOCA ACTUAL HONRADA (recarga con epo e253) ══
        print('P1b · época actual: el perfil con epo e253 se honra tras recargar')
        await b.close()
        b = await pw.chromium.launch(args=[
            '--enable-unsafe-swiftshader',
            '--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width': 1280, 'height': 800})
        pg.on('pageerror', lambda e: res['errores'].append(str(e)[:200]))
        await pg.add_init_script(INIT_EPOCA_OK)
        await pg.goto(f'http://127.0.0.1:{PUERTO}/game.html',
                      wait_until='domcontentloaded')
        await pg.wait_for_function(
            '() => window.__PP_GAME && window.__PP_VERSION', timeout=60000)
        await pg.wait_for_timeout(800)
        p1ok = await pg.evaluate("""() => {
          const p = window.__PP_GAME.perf;
          return { scale: p.scale, fovea: p.fovea, rate: p.rate,
                   lastCal: p.lastCal };
        }""")
        afirmar('P1e · escala 1,10 guardada CON epo e253 sobrevive la recarga',
                abs(p1ok['scale'] - 1.10) < 0.001, f"scale={p1ok['scale']}")
        afirmar('P1f · lastCal de la época actual se restaura',
                p1ok['lastCal'] is not None and
                p1ok['lastCal'].get('fps') == 70, f"lastCal={p1ok['lastCal']}")

        afirmar('+ · 0 pageerrors durante toda la sonda',
                len(res['errores']) == 0,
                f"errores={res['errores'][:3]}")
        await b.close()

    print()
    if fallos:
        print(f'RESULTADO: {len(fallos)} FALLOS → ' + ' · '.join(fallos))
        raise SystemExit(1)
    print('RESULTADO: PASS (FLUID1 r253)')


if __name__ == '__main__':
    asyncio.run(main())
