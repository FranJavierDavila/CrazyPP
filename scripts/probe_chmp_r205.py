#!/usr/bin/env python3
"""CHMP · probe de la CARTELA DE CAMPEONATOS 3D (fase 205, v3.10.3-CHMP).
Arranca el juego en vivo (SwiftShader), abre la cartela por su camino REAL
(showChampCartela) y verifica la espec del dueño pieza a pieza:
  1 · apertura: carteles = catálogo, N=0, botón izq. oculto / dcho. visible
  2 · regla de color: central gris 0 · laterales gris 1 · luz 1/0.78
  3 · estados: candado en estacion_orbital · sin Jugar/Info en bloqueados
  4 · arte real: frente c_<rival>.png 690px · dorso r_general cocido
  5 · navegación por botones: snap animado, título repintado, extremos
  6 · flip 180° (0,6 s): botones desaparecen, dorso visible, mismo sentido
      al volver (π→2π, flipIdx=-1 al re-basar)
  7 · JUGAR lanza el campeonato enfocado (espía de champs.launch)
  8 · Volver (cerrar): cartela desmontada + Cartela Principal de vuelta
  9 · snap magnético tras soltar el arrastre (_chmpSuelta → anim a round(F))
Salidas: scripts/probe_out/chmp_*.png + resumen PASS/FAIL.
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
        avisos = []
        pg.on('console', lambda m: avisos.append(m.text[:200])
              if m.type in ('warning', 'error') else None)
        await pg.add_init_script("localStorage.setItem('pp_lang','es');")
        await pg.goto(f'http://127.0.0.1:{PUERTO}/game.html',
                      wait_until='domcontentloaded')
        await pg.wait_for_function(
            '() => window.__PP_GAME && window.__PP_VERSION', timeout=60000)
        await pg.wait_for_function(
            '() => window.__PP_GAME.champs && window.__PP_GAME.champs.list().length > 0',
            timeout=30000)
        await pg.wait_for_timeout(1500)   # manifiestos + estado de candados

        # ── 1 · APERTURA por el camino real ──
        r1 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g.menuOpen = true; g.menuPage = 'main';
          const ok = g.showChampCartela();
          const cc = g.champCartela;
          if (!ok || !cc) return { ok: false };
          return { ok: true,
            n: cc.cards.length,
            ids: cc.lista.map((x) => x.id),
            locked: cc.lista.map((x) => !!x.locked),
            N: cc.N,
            btnL: cc.btns.L.mesh.visible,
            btnR: cc.btns.R.mesh.visible,
            play: cc.btns.play.mesh.visible,
            info: cc.btns.info.mesh.visible,
            volver: cc.btns.volver.mesh.visible,
            menuEscondido: !g.menuGroup.visible,
            gris: cc.cards.map((c) => +c.children[0].material.userData._g.toFixed(2)),
            luz: cc.cards.map((c) => +c.children[0].material.userData._l.toFixed(2)),
            candados: cc.candados.map((x) => x.visible),
            frenteW: cc.posters.map((m) => (m.material.map &&
              m.material.map.image && m.material.map.image.width) || 0),
            frenteSrc: cc.posters.map((m) => ((m.material.map &&
              m.material.map.image && m.material.map.image.src) || '')
              .split('/').pop()),
            dorsoW: cc.cards.map((c) => (c.children[1].material.map &&
              c.children[1].material.map.image &&
              c.children[1].material.map.image.width) || 0),
          };
        }""")
        chk(bool(r1.get('ok')), 'showChampCartela abre la cartela')
        if not r1.get('ok'):
            print('  · r1 =', r1)
            print('  · avisos consola:', avisos[-6:])
        if r1.get('ok'):
            chk(r1['n'] == len(r1['ids']) and r1['n'] >= 2,
                f"carteles = catálogo ({r1['n']}: {', '.join(r1['ids'])})")
            chk(r1['N'] == 0 and not r1['btnL'] and r1['btnR'],
                'N=0 con botón izquierdo OCULTO y derecho visible (espec §4)')
            chk(r1['volver'], 'btn_volver (el Volver de siempre) visible')
            chk(r1['menuEscondido'], 'la Cartela Principal se esconde detrás')
            chk(r1['gris'][0] < 0.1 and all(g2 >= 0.9 for g2 in r1['gris'][1:]),
                f"REGLA DE COLOR: central gris {r1['gris'][0]} · laterales {r1['gris'][1:]}")
            chk(abs(r1['luz'][0] - 1.0) < 0.01 and
                all(abs(l2 - 0.78) < 0.02 for l2 in r1['luz'][1:]),
                f"luz: central {r1['luz'][0]} · laterales {r1['luz'][1:]} (menor iluminación)")
            for i2, (idd, lock) in enumerate(zip(r1['ids'], r1['locked'])):
                if lock:
                    chk(r1['candados'][i2],
                        f"candado visible en «{idd}» (BLOQUEADO)")
            centro_ok = (not r1['locked'][0]) and r1['play'] and r1['info']
            chk(centro_ok, 'Jugar/Info flotantes sobre el central ABIERTO')
            chk(all(w2 == 690 for w2 in r1['frenteW']),
                f"frentes del arte real 690 px: {r1['frenteW']}")
            chk(all(w2 == 690 for w2 in r1['dorsoW']),
                f"dorso r_general cocido en las {r1['n']} cartas")
            await pg.wait_for_timeout(900)   # el arte ya llegó (repintado)
            r1b = await pg.evaluate("""() => {
              const cc = window.__PP_GAME.champCartela;
              return cc.posters.map((m) => ((m.material.map &&
                m.material.map.image && m.material.map.image.src) || '')
                .split('/').pop());
            }""")
            chk(r1b[0] == 'c_clown.png' and r1b[1] == 'c_wizard.png' and
                r1b[2] == 'c_forajido.png' and r1b[3] == 'c_astro.png',
                f"cartel correcto por campeonato: {r1b}")
            await pg.screenshot(path=str(SAL / 'chmp_cartela_n0.png'))

        # ── 5 · navegación por botones (snap animado) ──
        # (headless: rAF se raciona — el tiempo lo BOMBEA la sonda a 60 Hz)
        PUMPA = """(n) => { const g = window.__PP_GAME;
          for (let k = 0; k < n; k++) g._updateChampCartela(1/60);
          return true; }"""
        r2 = await pg.evaluate("""() => {
          const g = window.__PP_GAME, cc = g.champCartela;
          g._chmpNavega(1, 0);
          return { anim: !!cc.anim, f0: cc.anim && +cc.anim.f0.toFixed(2),
            f1: cc.anim && cc.anim.f1 };
        }""")
        chk(r2.get('anim') and r2.get('f1') == 1,
            'botón derecho: snap animado N=0 → N=1 (0,4 s)')
        await pg.evaluate(PUMPA, 30)
        r3 = await pg.evaluate("""() => {
          const g = window.__PP_GAME, cc = g.champCartela;
          return { N: cc.N, F: +cc.F.toFixed(3), pintadoN: cc.pintadoN,
            btnL: cc.btns.L.mesh.visible,
            gris: cc.cards.map((c) => +c.children[0].material.userData._g.toFixed(2)) };
        }""")
        chk(r3['N'] == 1 and r3['pintadoN'] == 1 and r3['btnL'],
            'N=1 al asentar: título repintado y botón izquierdo de vuelta')
        chk(r3['gris'][1] < 0.1 and r3['gris'][0] >= 0.9,
            'el color VIAJA: N=1 a color, N=0 desaturado')

        # ── 6 · FLIP 180° (0,6 s) con botones fuera y dorso delante ──
        r4 = await pg.evaluate("""() => {
          const g = window.__PP_GAME, cc = g.champCartela;
          g._chmpFlip();
          return { anim: !!cc.flipAnim, idx: cc.flipIdx,
            play: cc.btns.play.mesh.visible,
            info: cc.btns.info.mesh.visible,
            L: cc.btns.L.mesh.visible, R: cc.btns.R.mesh.visible };
        }""")
        chk(r4['anim'] and r4['idx'] == 1 and not (r4['play'] or r4['info']
            or r4['L'] or r4['R']),
            'flip arranca y TODOS los botones desaparecen (espec §5.2)')
        if not (r4['anim'] and r4['idx'] == 1 and not (r4['play'] or r4['info']
                or r4['L'] or r4['R'])):
            print('  · r4 =', r4)
        await pg.evaluate(PUMPA, 40)
        r5 = await pg.evaluate("""() => {
          const g = window.__PP_GAME, cc = g.champCartela;
          return { ang: +cc.flipAng.toFixed(3), idx: cc.flipIdx };
        }""")
        chk(abs(r5['ang'] - 3.1416) < 0.02,
            f"giro asentado a π ({r5['ang']} rad) en 0,6 s")
        r6 = await pg.evaluate("""() => {
          const g = window.__PP_GAME, cc = g.champCartela;
          g._chmpFlip();                    // 180° ADICIONALES, misma dirección
          return { desde: +cc.flipAnim.desde.toFixed(2),
            hasta: +cc.flipAnim.hasta.toFixed(2) };
        }""")
        chk(abs(r6['desde'] - 3.14) < 0.02 and abs(r6['hasta'] - 6.28) < 0.02,
            'el retorno gira π→2π en la MISMA dirección (sin rebobinar)')
        await pg.evaluate(PUMPA, 42)
        r7 = await pg.evaluate("""() => {
          const g = window.__PP_GAME, cc = g.champCartela;
          return { ang: +cc.flipAng.toFixed(3), idx: cc.flipIdx,
            play: cc.btns.play.mesh.visible };
        }""")
        chk(r7['idx'] == -1 and r7['ang'] < 0.01 and r7['play'],
            'al re-basar a 0 la carta vuelve al frente y Jugar regresa')

        # ── 7 · JUGAR lanza el campeonato enfocado (espía, sin XR real) ──
        r8 = await pg.evaluate("""() => {
          const g = window.__PP_GAME, cc = g.champCartela;
          const original = g.champs.launch.bind(g.champs);
          let lanzado = null;
          g.champs.launch = (id) => { lanzado = id; };
          const rayOriginal = g._chmpRay;
          g._chmpRay = () => ({ object: { userData: { chmpBtn: 'play' } } });
          g._chmpPulsa(0);
          g._chmpRay = rayOriginal;
          g.champs.launch = original;
          return { lanzado, cerrada: !g.champCartela,
            menuEscondido: !g.menuGroup.visible };
        }""")
        chk(r8['lanzado'] == r1['ids'][1] and r8['cerrada'] and
            r8['menuEscondido'],
            f"JUGAR lanza «{r8['lanzado']}» y retira la cartela sin reabrir el menú")

        # ── 8 · VOLVER (btn_volver): desmonta y devuelve la Cartela Principal ──
        r9 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const ok = g.showChampCartela();
          if (!ok) return { ok: false };
          const rayOriginal = g._chmpRay;
          g._chmpRay = () => ({ object: { userData: { chmpBtn: 'volver' } } });
          g._chmpPulsa(0);
          g._chmpRay = rayOriginal;
          return { ok: true, cerrada: !g.champCartela,
            menuDeVuelta: g.menuGroup.visible };
        }""")
        chk(r9.get('ok') and r9['cerrada'] and r9['menuDeVuelta'],
            'VOLVER desmonta la cartela y muestra la Cartela Principal')

        # ── 9 · snap magnético al soltar el AGARRE (Método B) ──
        r10 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g.showChampCartela();
          const cc = g.champCartela;
          cc.drag = { hand: 0, x0: 0, f0: 0, per: 1 };  // agarre vivo
          cc.F = 0.62;                       // arrastre a medio camino
          g._chmpSuelta(0);                  // suelto el gatillo
          const a = cc.anim;
          g._updateChampCartela(0.016);      // un frame de la animación
          return { destino: a && a.f1, F: +cc.F.toFixed(3) };
        }""")
        chk(r10['destino'] == 1 and r10['F'] >= 0.62,
            'soltar el agarre centra el cartel más cercano (snap magnético)')
        if not (r10['destino'] == 1 and r10['F'] >= 0.62):
            print('  · r10 =', r10)
        await pg.evaluate(PUMPA, 30)
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g._chmpNavega(9, 0);               // empuja hasta el extremo derecho
          return true;
        }""")
        await pg.evaluate(PUMPA, 40)
        r12 = await pg.evaluate("""() => {
          const g = window.__PP_GAME, cc = g.champCartela;
          return { N: cc.N, btnR: cc.btns.R.mesh.visible,
            btnL: cc.btns.L.mesh.visible };
        }""")
        chk(r12['N'] == r1['n'] - 1 and not r12['btnR'] and r12['btnL'],
            'último campeonato: botón derecho OCULTO y visible el izquierdo')
        await pg.wait_for_timeout(300)
        await pg.screenshot(path=str(SAL / 'chmp_cartela_ultimo.png'))
        await pg.evaluate("() => { window.__PP_GAME.hideChampCartela(false); }")

        await b.close()

    # ── verificación final ──
    chk(not errores, f"0 pageerrors ({len(errores)}: {errores[:2]})")
    print()
    if fallos:
        print(f"CHMP PROBE: {len(fallos)} FALLO(S)")
        sys.exit(1)
    print('CHMP PROBE: PASS (cartela de campeonatos conforme a la espec)')


if __name__ == '__main__':
    asyncio.run(main())
