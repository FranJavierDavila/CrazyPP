#!/usr/bin/env python3
"""CHP4 · probe de la fase 210 (v3.10.9-CHMP4) — mockup del dueño pegado en
el chat tras probar 3.10.8 en el visor:
  «queda mejor con una cartela por debajo pero que sea prácticamente el
   ancho de los carteles cuando tiene a ambos lados del centro carteles»
  + «añade el cartel del zombi después de Estación Orbital, poniendo como
    título 'Mi amigo Zombi' … Este campeonato también bloqueado»
  1 · PANEL de fondo: plano #002180 de 2.354×1.452 a z −0.4 · RO 69 — el
      ÚNICO RO 69 del grupo (el velo negro 9.5×5.2 de la 205 sigue fuera)
  2 · composición del mockup (k 0,001431 m/px): cinta 1.153×0.196 a y
      +0.612 · título 1.259×0.173 a y −0.617 · flechas 0.142×0.217 a
      x ±1.081 · Volver 0.272 a (−1.00, +0.646)
  3 · ORDEN del carrusel: locura · magia · oeste · estacion_orbital ·
      halloween (el zombi tras Estación Orbital)
  4 · el zombi: label «MI AMIGO ZOMBI» · locked=true · candado visible en
      SU carta · SIN Jugar/Info al enfocarlo · extremos intactos
Salidas: scripts/probe_out/chmp4_*.png + resumen PASS/FAIL.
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
PUERTO = 3023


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

        # ── 1 · APERTURA: panel + orden + composición del mockup ──
        r1 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          // el watchdog de arranque (15 s) puede dispararse en headless frío
          // aunque el juego termine bien: limpiamos SOLO si __PP_GAME existe
          if (window.__PP_GAME) {
            document.querySelectorAll('#overlay > div').forEach((d) => d.remove());
          }
          g.menuOpen = true; g.menuPage = 'main';
          const ok = g.showChampCartela();
          const cc = g.champCartela;
          if (!ok || !cc) return { ok: false };
          let panel = null, velo = 0;
          cc.group.traverse((o) => {
            if (o.isMesh && o.renderOrder === 69) {
              const p = o.geometry.parameters;
              const hex = o.material.color.getHex();
              if (hex === 0x002180 && Math.abs(p.width - 2.354) < 0.005 &&
                  Math.abs(p.height - 1.452) < 0.005 &&
                  Math.abs(o.position.z - (-0.4)) < 0.005) panel = o;
              else velo++;
            }
            if (o.isMesh) {
              const p2 = o.geometry.parameters;
              if (p2.width === 9.5 && p2.height === 5.2) velo++;
              if (o.material.color && o.material.color.getHex() === 0x040914) {
                velo++;
              }
            }
          });
          const ci = cc.cinta.geometry.parameters;
          const no = cc.nombre.geometry.parameters;
          const vl = cc.btns.volver.mesh;
          const L = cc.btns.L.mesh, R = cc.btns.R.mesh;
          return { ok: true, panel: !!panel, velo,
            ids: cc.lista.map((x) => x.id),
            labels: cc.lista.map((x) => x.label),
            locks: cc.lista.map((x) => !!x.locked),
            n: cc.cards.length, N: cc.N,
            cintaW: +ci.width.toFixed(3), cintaH: +ci.height.toFixed(3),
            cintaY: +cc.cinta.position.y.toFixed(3),
            nomW: +no.width.toFixed(3), nomH: +no.height.toFixed(3),
            nomY: +cc.nombre.position.y.toFixed(3),
            volX: +vl.position.x.toFixed(3), volY: +vl.position.y.toFixed(3),
            volW: +vl.geometry.parameters.width.toFixed(3),
            Lx: +L.position.x.toFixed(3), Rx: +R.position.x.toFixed(3),
            Lvis: L.visible, Rvis: R.visible,
            flW: +R.geometry.parameters.width.toFixed(3),
            flH: +R.geometry.parameters.height.toFixed(3) };
        }""")
        chk(bool(r1.get('ok')), 'showChampCartela abre la cartela')
        if not r1.get('ok'):
            print('  · r1 =', r1)
        if r1.get('ok'):
            chk(r1['panel'] and r1['velo'] == 0,
                'PANEL #002180 2.354×1.452 a z −0.4 · RO 69 único (velo negro fuera)')
            chk(r1['ids'] == ['locura', 'magia', 'oeste', 'estacion_orbital',
                              'halloween'],
                f'orden del carrusel {r1["ids"]} (zombi tras Estación Orbital)')
            chk(r1['n'] == 5, f'5 cartas en el carrusel ({r1["n"]})')
            chk(r1['cintaW'] == 1.153 and r1['cintaH'] == 0.196 and
                r1['cintaY'] == 0.612,
                f'cinta {r1["cintaW"]}×{r1["cintaH"]} a y {r1["cintaY"]} (mockup)')
            chk(r1['nomW'] == 1.259 and abs(r1['nomH'] - 0.173) < 0.002 and
                r1['nomY'] == -0.617,
                f'título {r1["nomW"]}×{r1["nomH"]} a y {r1["nomY"]} (mockup)')
            chk(r1['volX'] == -1.0 and r1['volY'] == 0.646 and
                r1['volW'] == 0.272,
                f'Volver a ({r1["volX"]}, {r1["volY"]}) ancho {r1["volW"]} (mockup)')
            chk(r1['Lx'] == -1.081 and r1['Rx'] == 1.081 and
                r1['flW'] == 0.142 and r1['flH'] == 0.217,
                f'flechas a x ±{r1["Rx"]} · {r1["flW"]}×{r1["flH"]} (mockup)')
            chk(r1['N'] == 0 and not r1['Lvis'] and r1['Rvis'],
                'N=0: flecha izq. OCULTA y dcha. visible (extremos intactos)')
            await pg.wait_for_timeout(2500)   # el arte async llega (sin blancos)
            await pg.screenshot(path=str(SAL / 'chmp4_panel_n0.png'))

        # ── 2 · el ZOMBI: enfocar el último (N=4) ──
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g._chmpNavega(9, 0);
          for (let k = 0; k < 60; k++) g._updateChampCartela(1 / 60);
          return true;
        }""")
        await pg.wait_for_timeout(1200)   # arte async del candado del zombi
        r2 = await pg.evaluate("""() => {
          const g = window.__PP_GAME, cc = g.champCartela;
          const ch = cc.lista[cc.N];
          const cand = cc.candados[cc.N];
          return { N: cc.N, id: ch.id, label: ch.label, locked: !!ch.locked,
            candadoVisible: !!cand.visible,
            play: cc.btns.play.mesh.visible, info: cc.btns.info.mesh.visible,
            Lvis: cc.btns.L.mesh.visible, Rvis: cc.btns.R.mesh.visible };
        }""")
        chk(r2['N'] == 4 and r2['id'] == 'halloween',
            f"el último enfocado es halloween (N={r2['N']})")
        chk('MI AMIGO ZOMBI' in r2['label'],
            f"título del zombi: {r2['label']!r} → «MI AMIGO ZOMBI»")
        chk(r2['locked'] and r2['candadoVisible'],
            'el zombi nace BLOQUEADO (candado visible sobre su carta)')
        chk(not r2['play'] and not r2['info'],
            'sin Jugar/Info sobre el zombi (bloqueado no acciona)')
        chk(not r2['Rvis'] and r2['Lvis'],
            'última carta: flecha dcha. OCULTA e izq. visible')
        await pg.screenshot(path=str(SAL / 'chmp4_zombi_n4.png'))

        # ── 3 · volver al inicio y VOLVER de siempre: desmonta limpio ──
        r3 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g._chmpNavega(-9, 0);
          for (let k = 0; k < 60; k++) g._updateChampCartela(1 / 60);
          const rayOriginal = g._chmpRay;
          g._chmpRay = () => ({ object: { userData: { chmpBtn: 'volver' } } });
          g._chmpPulsa(0);
          g._chmpRay = rayOriginal;
          const cerrada = !g.champCartela;
          const ok = g.showChampCartela();
          const cc = g.champCartela;
          let panel = 0;
          if (ok && cc) cc.group.traverse((o) => {
            if (o.isMesh && o.renderOrder === 69 &&
                o.material.color.getHex() === 0x002180) panel++;
          });
          return { cerrada, ok, N: cc ? cc.N : -1, n: cc ? cc.cards.length : 0,
            panel };
        }""")
        chk(r3['cerrada'],
            'el VOLVER desmonta la cartela (teardown con panel no rompe)')
        chk(r3['ok'] and r3['panel'] == 1 and r3['N'] == 0 and r3['n'] == 5,
            'REAPERTURA nace con SU panel y 5 cartas (N=0)')
        await pg.evaluate("() => { window.__PP_GAME.hideChampCartela(true); }")

        await b.close()

    chk(not errores, f"0 pageerrors ({len(errores)}: {errores[:2]})")
    print()
    if fallos:
        print(f"CHP4 PROBE: {len(fallos)} FALLO(S)")
        sys.exit(1)
    print('CHP4 PROBE: PASS (panel del mockup + zombi bloqueado conforme)')


if __name__ == '__main__':
    asyncio.run(main())
