#!/usr/bin/env python3
"""CHP2 · probe de las CORRECCIONES de la cartela de campeonatos (fase 206,
v3.10.4-CHMP2 — mockup pegado en el chat por el dueño tras probar 3.10.3):
  1 · el PANEL CONTENEDOR desaparece (los carteles flotan sobre el velo)
  2 · el VOLVER de SIEMPRE (btn_volver + rótulo cocido) en la esquina sup.izq.
  3 · arco MÁS CERRADO: R 2.45 · paso 0.27 — vecinos casi tocándose (solape)
  4 · JUGAR centrado en la parte BAJA del cartel · INFO esquina sup. dcha,
      ANCLADOS a la carta N (siguen su posición/giro) · RO 90 sobre el frente
  5 · DOS estados en play/info/volver (texBase/texOn del par btn_*_on)
  6 · FLIP + ACERCAR: al completarse el giro la carta vuela a ~1 m del visor
      (z local +1.75) mirando al frente; pulsándola RETROCEDE a su hueco y
      gira al frontal en la MISMA dirección (π→2π), quedando en el arco
  7 · AGARRE reactivo: per = arrastre 0,25 m por cartel (antes 0,92 m)
Salidas: scripts/probe_out/chmp2_*.png + resumen PASS/FAIL.
"""
import asyncio
import sys
import threading
import time
import functools
import http.server
import socketserver
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent      # el repo, sea donde sea
SAL = RAIZ / 'scripts' / 'probe_out'
SAL.mkdir(exist_ok=True)
PUERTO = 3019


def sirve():
    class Silencio(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    handler = functools.partial(Silencio,
                                directory=str(RAIZ / 'public'))
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(('127.0.0.1', PUERTO), handler) as httpd:
        httpd.serve_forever()


async def main():
    hilo = threading.Thread(target=sirve, daemon=True)
    hilo.start()
    for _ in range(30):
        try:
            import socket as _s
            _s.create_connection(('127.0.0.1', PUERTO), 0.3).close()
            break
        except OSError:
            time.sleep(0.2)
    from playwright.async_api import async_playwright
    fallos = []

    def chk(ok, msg):
        print(('  ✓ ' if ok else '  ✗ ') + msg)
        if not ok:
            fallos.append(msg)

    async with async_playwright() as p:
        b = await p.chromium.launch(args=[
            '--enable-unsafe-swiftshader',
            '--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width': 1280, 'height': 800})
        errores = []
        pg.on('pageerror', lambda e: errores.append(str(e)[:220]))
        await pg.add_init_script("localStorage.setItem('pp_lang','es');")
        await pg.goto(f'http://127.0.0.1:{PUERTO}/game.html',
                      wait_until='domcontentloaded')
        await pg.wait_for_function(
            '() => window.__PP_GAME && window.__PP_VERSION', timeout=60000)
        await pg.wait_for_function(
            '() => window.__PP_GAME.champs && window.__PP_GAME.champs.list().length > 0',
            timeout=30000)
        await pg.wait_for_timeout(1500)   # manifiestos + estado de candados

        # ── 1 · APERTURA real + panel AUSENTE + volver de siempre ──
        r1 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g.menuOpen = true; g.menuPage = 'main';
          const ok = g.showChampCartela();
          const cc = g.champCartela;
          if (!ok || !cc) return { ok: false };
          const C = g.constructor.CHMP;
          return { ok: true, n: cc.cards.length, N: cc.N,
            R: C.R, paso: C.paso, arrastre: C.arrastre,
            panelCv: !!cc.panelCv, panelTex: !!cc.panelTex, panel: !!cc.panel,
            volver: cc.btns.volver.mesh.visible,
            volverTex: !!cc.btns.volver.texBase,
            volverOn: !!cc.btns.volver.texOn,
            volverW: +cc.btns.volver.mesh.scale.x.toFixed(2),
            volverPos: cc.btns.volver.mesh.position.toArray().map((v) => +v.toFixed(2)),
            btnL: cc.btns.L.mesh.visible, btnR: cc.btns.R.mesh.visible,
            btnLx: cc.btns.L.mesh.position.x, btnRx: cc.btns.R.mesh.position.x,
            play: cc.btns.play.mesh.visible, info: cc.btns.info.mesh.visible,
            playRO: cc.btns.play.mesh.renderOrder,
            infoRO: cc.btns.info.mesh.renderOrder,
            frenteRO: cc.cards[0].children[0].renderOrder,
            menuEscondido: !g.menuGroup.visible };
        }""")
        chk(bool(r1.get('ok')), 'showChampCartela abre la cartela')
        if not r1.get('ok'):
            print('  · r1 =', r1)
        if r1.get('ok'):
            chk(not r1['panelCv'] and not r1['panelTex'] and r1['panel'],
                'el PANEL CONTENEDOR antiguo (canvas 2048) sigue fuera · '
                'la cartela de fondo estilo casa (fase 212) está en su sitio')
            chk(r1['volver'] and r1['volverTex'] and r1['volverOn'],
                'el VOLVER de SIEMPRE con sus DOS estados (texBase + texOn)')
            chk(abs(r1['volverPos'][0] - (-0.90)) < 0.02 and
                abs(r1['volverPos'][1] - 0.56) < 0.02,
                f"Volver en la esquina superior izquierda DEL PANEL "
                f"{r1['volverPos']} (captura del dueño, fase 212)")
            chk(r1['N'] == 0 and not r1['btnL'] and r1['btnR'],
                'N=0 con flecha izq. OCULTA y dcha. visible (extremos intactos)')
            # arco más cerrado: vecinos casi tocándose (solape leve)
            sep = await pg.evaluate("""() => {
              const cc = window.__PP_GAME.champCartela;
              const a = cc.cards[0].position, b = cc.cards[1].position;
              return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
            }""")
            chk(r1['R'] < 2.6 and r1['paso'] < 0.31,
                f"arco MÁS CERRADO (R {r1['R']} · paso {r1['paso']} rad)")
            chk(sep < 0.70,
                f"carteles MÁS JUNTOS: separación vecinos {sep:.3f} m (solape leve)")
            chk(r1['play'] and r1['info'],
                'Jugar/Info vivos sobre el central ABIERTO')
            chk(r1['playRO'] > r1['frenteRO'] and r1['infoRO'] > r1['frenteRO'],
                f"Jugar/Info SOBRE el cartel (RO {r1['playRO']}/{r1['infoRO']} > {r1['frenteRO']})")
            # anclados a la carta N: Jugar abajo-centro · Info arriba-dcha
            anc = await pg.evaluate("""() => {
              const g = window.__PP_GAME, cc = g.champCartela, C = g.constructor.CHMP;
              const cN = cc.cards[cc.N], s = cN.scale.x;
              const bp = cc.btns.play.mesh.position, bi = cc.btns.info.mesh.position;
              return {
                playDx: +(bp.x - (cN.position.x + C.btnPlay.x * s)).toFixed(5),
                playDy: +(bp.y - (cN.position.y + C.btnPlay.y * s)).toFixed(5),
                infoDx: +(bi.x - (cN.position.x + C.btnInfo.x * s)).toFixed(5),
                infoDy: +(bi.y - (cN.position.y + C.btnInfo.y * s)).toFixed(5),
                playRot: +cc.btns.play.mesh.rotation.y.toFixed(4),
                cardRot: +cN.rotation.y.toFixed(4),
                abajoCentro: C.btnPlay.x === 0 && C.btnPlay.y < -0.3,
                arribaDcha: C.btnInfo.x > 0.2 && C.btnInfo.y > 0.4 };
            }""")
            chk(abs(anc['playDx']) < 1e-4 and abs(anc['playDy']) < 1e-4,
                'JUGAR centrado en la parte BAJA del cartel (anclado a la carta)')
            chk(abs(anc['infoDx']) < 1e-4 and abs(anc['infoDy']) < 1e-4,
                'INFO en la esquina superior DERECHA (anclado a la carta)')
            chk(anc['abajoCentro'] and anc['arribaDcha'],
                'offsets del mockup: Jugar abajo · Info arriba-derecha')
            chk(abs(anc['playRot'] - anc['cardRot']) < 1e-6,
                'los botones GIRAN con la carta (envoltura del arco)')
            await pg.wait_for_timeout(900)
            # el arte llega ASÍNCRONO: los DOS estados y la cinta se confirman
            # tras el repintado (mismo contrato que la carga perezosa)
            r1b = await pg.evaluate("""() => {
              const cc = window.__PP_GAME.champCartela;
              return { playOn: !!cc.btns.play.texOn, infoOn: !!cc.btns.info.texOn,
                cinta: cc.cinta.visible,
                playMap: ((cc.btns.play.mat.map &&
                  cc.btns.play.mat.map.image.src) || '').split('/').pop() };
            }""")
            chk(r1b['playOn'] and r1b['infoOn'],
                'Jugar/Info con sus DOS estados (btn_* + btn_*_on, arte del dueño)')
            chk(r1b['cinta'], 'la cinta del artista repinta sobre la cartela')
            chk(r1b['playMap'] == 'btn_play.png',
                f"Jugar viste el arte del dueño ({r1b['playMap']})")
            await pg.screenshot(path=str(SAL / 'chmp2_n0.png'))

        PUMPA = """(n) => { const g = window.__PP_GAME;
          for (let k = 0; k < n; k++) g._updateChampCartela(1/60);
          return true; }"""

        # ── 2 · FLIP + ACERCAR a ~1 m ──
        r2 = await pg.evaluate("""() => {
          const g = window.__PP_GAME, cc = g.champCartela;
          g._chmpFlip();
          return { anim: !!cc.flipAnim, idx: cc.flipIdx,
            pend: cc.acercPendiente,
            play: cc.btns.play.mesh.visible,
            info: cc.btns.info.mesh.visible,
            L: cc.btns.L.mesh.visible, R: cc.btns.R.mesh.visible };
        }""")
        chk(r2['anim'] and r2['pend'] and not (r2['play'] or r2['info'] or
            r2['L'] or r2['R']),
            'flip arranca: botones FUERA y la aproximación queda pendiente')
        await pg.evaluate(PUMPA, 40)   # 0,66 s: el giro asienta (0,6 s)
        r3 = await pg.evaluate("""() => {
          const g = window.__PP_GAME, cc = g.champCartela;
          return { ang: +cc.flipAng.toFixed(3), idx: cc.flipIdx,
            acercando: !!cc.acerc, k: +cc.acercK.toFixed(3),
            z: +cc.cards[cc.N].position.z.toFixed(3),
            x: +cc.cards[cc.N].position.x.toFixed(3),
            rot: +cc.cards[cc.N].rotation.y.toFixed(3) };
        }""")
        chk(abs(r3['ang'] - 3.1416) < 0.02 and r3['acercando'] and r3['k'] > 0,
            'giro asentado a π y la carta EMPIEZA a acercarse (corrección)')
        await pg.evaluate(PUMPA, 30)   # 0,5 s: la aproximación asienta (0,45 s)
        r4 = await pg.evaluate("""() => {
          const g = window.__PP_GAME, cc = g.champCartela;
          const C = g.constructor.CHMP;
          const p = cc.cards[cc.acercIdx].position;
          return { k: +cc.acercK.toFixed(3), enCurso: !!cc.acerc,
            z: +p.z.toFixed(3), x: +p.x.toFixed(3), y: +p.y.toFixed(3),
            objetivo: C.acercar.z, rot: +cc.cards[cc.acercIdx].rotation.y.toFixed(3),
            ro: cc.cards[cc.acercIdx].children[0].renderOrder };
        }""")
        chk(abs(r4['k'] - 1) < 0.001 and not r4['enCurso'],
            'aproximación asentada (k=1, EaseInOutCubic 0,45 s)')
        chk(abs(r4['z'] - r4['objetivo']) < 0.01 and abs(r4['x']) < 0.01,
            f"la carta queda a ~1 m del jugador (z local {r4['z']} = +1,75 → visor a ~1 m)")
        chk(abs(r4['rot'] - 3.1416) < 0.02,
            f"el DORSO de cara al jugador (rot {r4['rot']} rad)")
        chk(r4['ro'] >= 96, f"la carta volando se dibuja SOBRE todo (RO {r4['ro']})")
        await pg.screenshot(path=str(SAL / 'chmp2_volando.png'))

        # ── 3 · PULSARLA: retrocede a su hueco Y gira al frontal (misma dir) ──
        r5 = await pg.evaluate("""() => {
          const g = window.__PP_GAME, cc = g.champCartela;
          const idx = cc.acercIdx;
          const rayOriginal = g._chmpRay;
          // el PRIMER rayo de _chmpPulsa recorre los BOTONES (chmpBtn) —
          // el mock debe pasarlos de largo y acertar sólo en la carta
          g._chmpRay = (h, objetos) =>
            (objetos && objetos.length && objetos[0].userData &&
              objetos[0].userData.chmpBtn !== undefined) ? null
            : { object: { userData: { chmpIdx: idx } } };
          g._chmpPulsa(0);
          g._chmpRay = rayOriginal;
          const fa = cc.flipAnim, ac = cc.acerc;
          return { faDesde: fa && +fa.desde.toFixed(2), faHasta: fa && +fa.hasta.toFixed(2),
            acDesde: ac && +ac.desde.toFixed(2), acHasta: ac && +ac.hasta.toFixed(2) };
        }""")
        chk(abs(r5['faDesde'] - 3.14) < 0.02 and abs(r5['faHasta'] - 6.28) < 0.02,
            'al pulsarla gira π→2π en la MISMA dirección (sin rebobinar)')
        chk(abs(r5['acDesde'] - 1) < 0.01 and abs(r5['acHasta']) < 0.01,
            'y RETROCEDE a su hueco a la vez (k 1→0)')
        await pg.evaluate(PUMPA, 42)   # 0,7 s: giro (0,6) asienta tras la retirada
        r6 = await pg.evaluate("""() => {
          const g = window.__PP_GAME, cc = g.champCartela;
          const p = cc.cards[cc.N].position;   // la carta volando era la N
          return { ang: +cc.flipAng.toFixed(3), idx: cc.flipIdx,
            k: +cc.acercK.toFixed(3), z: +p.z.toFixed(3), x: +p.x.toFixed(3),
            play: cc.btns.play.mesh.visible,
            hueco: Math.abs(p.z) < 0.02 && Math.abs(p.x) < 0.02 };
        }""")
        chk(r6['idx'] == -1 and r6['ang'] < 0.01 and r6['k'] < 0.001,
            'carta de vuelta al FRONTAL (flipAng re-basado a 0, vuelo cerrado)')
        chk(r6['hueco'],
            f"retrocede a SU HUECO del arco ({r6['x']}, {r6['z']})")
        chk(r6['play'], 'Jugar vuelve al asentarse el frontal')
        await pg.screenshot(path=str(SAL / 'chmp2_de_vuelta.png'))

        # ── 4 · AGARRE reactivo: per = arrastre (0,25 m) ──
        r7 = await pg.evaluate("""() => {
          const g = window.__PP_GAME, cc = g.champCartela;
          const rayOriginal = g._chmpRay;
          g._chmpRay = (h, objetos) =>
            (objetos && objetos.length && objetos[0].userData &&
              objetos[0].userData.chmpBtn !== undefined) ? null
            : { object: { userData: { chmpIdx: 1 } } };
          cc.drag = null; cc.anim = null;
          g._chmpPulsa(0);
          g._chmpRay = rayOriginal;
          return { per: cc.drag && +cc.drag.per.toFixed(3),
            arrastre: g.constructor.CHMP.arrastre };
        }""")
        chk(r7['per'] == r7['arrastre'] and r7['per'] < 0.4,
            f"agarre MUY reactivo: {r7['per']} m de gesto por cartel (antes 0,92)")
        await pg.evaluate("""() => { window.__PP_GAME.champCartela.drag = null; }""")

        # ── 5 · snap magnético (intacto) + extremo derecho sin flecha ──
        r8 = await pg.evaluate("""() => {
          const g = window.__PP_GAME, cc = g.champCartela;
          cc.drag = { hand: 0, x0: 0, f0: 0, per: g.constructor.CHMP.arrastre };
          cc.F = 0.55;
          g._chmpSuelta(0);
          return { destino: cc.anim && cc.anim.f1 };
        }""")
        chk(r8['destino'] == 1, 'snap magnético al soltar (intacto)')
        await pg.evaluate(PUMPA, 30)
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g._chmpNavega(9, 0);
          return true;
        }""")
        await pg.evaluate(PUMPA, 40)
        r9 = await pg.evaluate("""() => {
          const g = window.__PP_GAME, cc = g.champCartela;
          return { N: cc.N, btnR: cc.btns.R.mesh.visible,
            btnL: cc.btns.L.mesh.visible };
        }""")
        chk(r9['N'] == r1['n'] - 1 and not r9['btnR'] and r9['btnL'],
            'último campeonato: flecha dcha. OCULTA e izq. visible (intacto)')
        await pg.wait_for_timeout(300)
        await pg.screenshot(path=str(SAL / 'chmp2_ultimo.png'))

        # ── 6 · VOLVER (el de siempre): desmonta y reabre la Principal ──
        r10 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const rayOriginal = g._chmpRay;
          g._chmpRay = () => ({ object: { userData: { chmpBtn: 'volver' } } });
          g._chmpPulsa(0);
          g._chmpRay = rayOriginal;
          return { cerrada: !g.champCartela,
            menuDeVuelta: g.menuGroup.visible };
        }""")
        chk(r10['cerrada'] and r10['menuDeVuelta'],
            'el VOLVER de siempre desmonta la cartela y muestra la Principal')

        await b.close()

    chk(not errores, f"0 pageerrors ({len(errores)}: {errores[:2]})")
    print()
    if fallos:
        print(f"CHP2 PROBE: {len(fallos)} FALLO(S)")
        sys.exit(1)
    print('CHP2 PROBE: PASS (correcciones del mockup conforme)')


if __name__ == '__main__':
    asyncio.run(main())
