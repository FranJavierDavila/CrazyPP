#!/usr/bin/env python3
"""AJUS · probe de la fase 213 (v3.10.12-AJUS1) — CARTELA DE AJUSTES EN 3D
sobre los mockups del dueño (ajustes.zip: mockup.jpg 1672×1024,
mockup_boton pulsado.jpg, fondo.png 1234×942, mascara.png 145×144):
  1 · PANEL estilo CASA (mismo canvas que CHMP fase 212): cristal azul
      oscuro degradado + trazo perimetral azul claro + ligera transparencia
      · 2.22×1.36 a z −0.4 · RO 69 · sin velo ni plano #002180
  2 · 6 BOTONES del sprite: fila 1.5186×0.1823 · fila 1 a y +0.4124 ·
      período 0.1958 · TODO dentro del panel (incl. Volver −0.94,+0.61)
  3 · RÓTULOS horneados (T cat_* ES) visibles en el canvas de cada fila
  4 · MÁSCARA DORADA sobre el icono SOLO del botón seleccionado (hover)
  5 · PULSAR botón → cartela cerrada + arco visible + menuPage legada
      (optsJuego…optsPala ids EXACTOS) · VOLVER → arco sin navegación
  6 · B/toggleMenu cierra la cartela · teardown + reapertura limpia
Salidas: scripts/probe_out/ajus1_*.png + resumen PASS/FAIL.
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
PUERTO = 3024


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
        await pg.wait_for_timeout(1200)

        # ── 0 · assets del dueño servidos ──
        r0 = await pg.evaluate("""async () => {
          const f = await fetch('assets/ui/Ajustes/fondo.png');
          const m = await fetch('assets/ui/Ajustes/mascara.png');
          return { fondo: f.status, fondoBytes: (await f.arrayBuffer()).byteLength,
            masc: m.status, mascBytes: (await m.arrayBuffer()).byteLength };
        }""")
        chk(r0['fondo'] == 200 and r0['fondoBytes'] == 1703717,
            f"fondo.png servido ({r0['fondo']}, {r0['fondoBytes']} B)")
        chk(r0['masc'] == 200 and r0['mascBytes'] == 3458,
            f"mascara.png servida ({r0['masc']}, {r0['mascBytes']} B)")

        # ── 1 · APERTURA: panel estilo casa + geometría del mockup ──
        r1 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          if (window.__PP_GAME) {
            document.querySelectorAll('#overlay > div').forEach((d) => d.remove());
          }
          g.menuOpen = true; g.menuPage = 'main';
          const ok = g.showAjustesCartela();
          const ac = g.ajustesCartela;
          if (!ok || !ac) return { ok: false };
          let panel = null, velo = 0, plano002180 = 0;
          ac.group.traverse((o) => {
            if (o.isMesh && o.renderOrder === 69) {
              const p = o.geometry.parameters;
              const hex = o.material.color ? o.material.color.getHex() : -1;
              if (o.material.map && Math.abs(p.width - 2.22) < 0.005 &&
                  Math.abs(p.height - 1.36) < 0.005 &&
                  Math.abs(o.position.z - (-0.4)) < 0.005 &&
                  o.material.transparent) panel = o;
              else if (hex === 0x002180) plano002180++;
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
          const A = g.constructor.AJUS;
          const ys = ac.filas.map((f) => +f.grp.position.y.toFixed(4));
          const base = ac.filas.map((f) => f.base.geometry.parameters);
          const dentro = [];
          ac.filas.forEach((f, i) => {
            const hw = base[i].width / 2, hh = base[i].height / 2;
            dentro.push(Math.abs(f.grp.position.x) + hw <= A.panel.w / 2 + 1e-6 &&
              Math.abs(f.grp.position.y) + hh <= A.panel.h / 2 + 1e-6);
          });
          const vl = ac.btns.volver.mesh;
          const volDentro = Math.abs(vl.position.x) +
            vl.geometry.parameters.width / 2 <= A.panel.w / 2 + 1e-6 &&
            Math.abs(vl.position.y) + vl.geometry.parameters.height / 2 <=
            A.panel.h / 2 + 1e-6;
          const masksVis = ac.filas.map((f) => !!f.masc.visible);
          const mascD = ac.filas.map((f) =>
            +f.masc.geometry.parameters.width.toFixed(3));
          const mascX = ac.filas.map((f) => +f.masc.position.x.toFixed(3));
          return { ok: true, panel: !!panel, panelTrans: panel ?
            !!panel.material.transparent : false, velo, plano002180,
            n: ac.filas.length, ys, w: +base[0].width.toFixed(4),
            h: +base[0].height.toFixed(4), dentro, volDentro,
            volX: +vl.position.x.toFixed(2), volY: +vl.position.y.toFixed(2),
            volW: +vl.geometry.parameters.width.toFixed(2),
            masksVis, mascD, mascX,
            grupos: ac.filas.map((f) => !!f.grp.parent) };
        }""")
        chk(bool(r1.get('ok')), 'showAjustesCartela abre la cartela')
        if not r1.get('ok'):
            print('  · r1 =', r1)
        if r1.get('ok'):
            chk(r1['panel'] and r1['panelTrans'] and r1['velo'] == 0 and
                r1['plano002180'] == 0,
                'PANEL estilo casa: canvas azul oscuro + trazo claro + '
                'transparencia · 2.22×1.36 a z −0.4 · RO 69 único '
                '(ni plano #002180 ni velo negro)')
            chk(r1['n'] == 6, f"6 botones en la cartela ({r1['n']})")
            chk(r1['w'] == 1.5186 and abs(r1['h'] - 0.1823) < 0.001,
                f"fila {r1['w']}×{r1['h']} (sprite 1234×148 del dueño)")
            esperado = [round(0.4124 - i * 0.1958, 4) for i in range(6)]
            chk(r1['ys'] == esperado,
                f"períodos verticales {r1['ys']} (mockup: fila 1 y +0.4124, "
                'paso 0.1958)')
            chk(all(r1['dentro']) and r1['volDentro'],
                'TODO ENCAJA dentro de la cartela (filas + Volver, borde '
                '≤ panel/2)')
            chk(r1['volX'] == -0.94 and r1['volY'] == 0.61 and
                r1['volW'] == 0.27,
                f"Volver a ({r1['volX']}, {r1['volY']}) ancho {r1['volW']} "
                '(esquina sup. izq., bien visible)')
            chk(not any(r1['masksVis']),
                'las 6 MÁSCARAS doradas nacen OCULTAS')
            chk(r1['mascD'] == [0.178] * 6 and
                r1['mascX'] == [-0.666] * 6,
                f"máscara {r1['mascD'][0]} a x {r1['mascX'][0]} sobre el "
                'icono del sprite (145 px ↔ icono)')
            await pg.wait_for_timeout(1800)   # arte async llega (sin blancos)

        # ── 2 · RÓTULOS horneados + arte del dueño en el canvas ──
        r2 = await pg.evaluate("""() => {
          const g = window.__PP_GAME, ac = g.ajustesCartela;
          if (!ac) return { ok: false };
          const imF = g._ajusImgs && g._ajusImgs.fondo;
          const imM = g._ajusImgs && g._ajusImgs.mascara;
          const luminancias = ac.filas.map((f) => {
            const c = f.cv.getContext('2d');
            const d = c.getImageData(520, 58, 320, 34).data;  // zona rótulo
            let mx = 0;
            for (let k = 0; k < d.length; k += 4) {
              const l = 0.299 * d[k] + 0.587 * d[k + 1] + 0.114 * d[k + 2];
              if (l > mx) mx = l;
            }
            return Math.round(mx);
          });
          const iconos = ac.filas.map((f) => {
            const c = f.cv.getContext('2d');
            const d = c.getImageData(36, 44, 80, 60).data;   // zona icono
            let mx = 0;
            for (let k = 0; k < d.length; k += 4) {
              const l = 0.299 * d[k] + 0.587 * d[k + 1] + 0.114 * d[k + 2];
              if (l > mx) mx = l;
            }
            return Math.round(mx);
          });
          return { ok: true, fondoCargado: !!(imF && imF.width),
            mascCargada: !!(imM && imM.width),
            luminancias, iconos,
            mascarasConMapa: ac.filas.map((f) => !!f.masc.material.map) };
        }""")
        if r2.get('ok'):
            chk(r2['fondoCargado'] and r2['mascCargada'],
                'arte del dueño cargado (fondo + mascara)')
            chk(all(l > 150 for l in r2['luminancias']),
                f"RÓTULOS horneados en las 6 barras (luz máx "
                f"{r2['luminancias']}: texto blanco sobre la barra)")
            chk(all(i > 60 for i in r2['iconos']),
                f"ICONO del sprite dibujado en las 6 filas "
                f"(luz máx {r2['iconos']})")
            chk(all(r2['mascarasConMapa']),
                'las 6 máscaras tienen su textura dorada (llegó el PNG)')
        else:
            chk(False, 'estado de arte accesible')
        await pg.screenshot(path=str(SAL / 'ajus1_panel.png'))

        # ── 3 · HOVER: la MÁSCARA dorada SÓLO sobre el botón apuntado ──
        r3 = await pg.evaluate("""() => {
          const g = window.__PP_GAME, ac = g.ajustesCartela;
          const rayOriginal = g._ajusRay;
          const conOrig = g.connected;
          g.connected = [true, true];
          g._ajusRay = () => ({ object: { userData: { ajusBtn: 2 } },
            distance: 1.5, point: { x: 0, y: 0.3, z: 0 } });
          g._updateAjustesCartela(1 / 60);
          const vis = ac.filas.map((f) => !!f.masc.visible);
          // otra mano apunta a otra fila: la 5 gana (dos hovers simultáneos)
          // — el modelo permite un hover por mano; comprobamos la mano 0
          // cambiando el objetivo
          g._ajusRay = () => ({ object: { userData: { ajusBtn: 4 } },
            distance: 1.5, point: { x: 0, y: -0.4, z: 0 } });
          g._updateAjustesCartela(1 / 60);
          const vis2 = ac.filas.map((f) => !!f.masc.visible);
          g._ajusRay = () => null;
          g._updateAjustesCartela(1 / 60);
          const visNada = ac.filas.map((f) => !!f.masc.visible);
          g._ajusRay = rayOriginal;
          g.connected = conOrig;
          return { vis, vis2, visNada };
        }""")
        chk(r3['vis'] == [False, False, True, False, False, False],
            f"hover fila 3 → MÁSCARA dorada SÓLO ahí {r3['vis']} "
            '(mockup pulsado)')
        chk(r3['vis2'] == [False, False, False, False, True, False],
            f"hover fila 5 → la máscara CAMBIA sola {r3['vis2']}")
        chk(not any(r3['visNada']),
            'sin hover: todas las máscaras se apagan')
        await pg.screenshot(path=str(SAL / 'ajus1_hover.png'))

        # ── 4 · PULSAR botón 1 → página legada optsJuego ──
        r4 = await pg.evaluate("""() => {
          const g = window.__PP_GAME, ac = g.ajustesCartela;
          const rayOriginal = g._ajusRay;
          g._ajusRay = () => ({ object: { userData: { ajusBtn: 0 } },
            distance: 1.5, point: { x: 0, y: 0.4, z: 0 } });
          g._ajusPulsa(0);
          g._ajusRay = rayOriginal;
          return { cerrada: !g.ajustesCartela,
            menuVisible: g.menuGroup.visible,
            pagina: g.menuPage };
        }""")
        chk(r4['cerrada'] and r4['menuVisible'] and
            r4['pagina'] == 'optsJuego',
            f"botón JUEGO → cartela cerrada + arco visible + página "
            f"«{r4['pagina']}» (id EXACTO del despacho legado)")

        # ── 5 · las 6 páginas legadas (pura lógica de cfg) ──
        r5 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const A = g.constructor.AJUS;
          return { paginas: A.botones.map((b) => b.pagina),
            claves: A.botones.map((b) => b.clave) };
        }""")
        chk(r5['paginas'] == ['optsJuego', 'optsSala', 'optsSonido',
                              'optsVisual', 'optsRendi', 'optsPala'],
            f"páginas legadas {r5['paginas']} (las 6 categorías del AJUSTES)")
        chk(r5['claves'] == ['cat_juego', 'cat_sala', 'cat_sonido',
                             'cat_visual', 'cat_rendi', 'cat_pala'],
            f"rótulos i18n {r5['claves']} (ES/EN vivos)")

        # ── 6 · VOLVER → arco sin navegación · toggleMenu cierra ──
        r6 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g.menuPage = 'main';
          const ok = g.showAjustesCartela();
          if (!ok || !g.ajustesCartela) return { ok: false };
          const rayOriginal = g._ajusRay;
          g._ajusRay = () => ({ object: { userData: { ajusBtn: 'volver' } },
            distance: 1.5, point: { x: -0.9, y: 0.6, z: 0 } });
          g._ajusPulsa(1);
          g._ajusRay = rayOriginal;
          const trasVolver = { cerrada: !g.ajustesCartela,
            menuVisible: g.menuGroup.visible, pagina: g.menuPage };
          // reabrir y cerrar con B (toggleMenu)
          g.showAjustesCartela();
          g.toggleMenu();
          const trasB = { cerrada: !g.ajustesCartela,
            menuVisible: g.menuGroup.visible };
          return { ok: true, trasVolver, trasB };
        }""")
        if r6.get('ok'):
            chk(r6['trasVolver']['cerrada'] and
                r6['trasVolver']['menuVisible'] and
                r6['trasVolver']['pagina'] == 'main',
                'VOLVER desmonta la cartela y el arco vuelve (sin salto de '
                'página)')
            chk(r6['trasB']['cerrada'] and r6['trasB']['menuVisible'],
                'B (toggleMenu) cierra la cartela (pacto CHMP)')
        else:
            chk(False, 'reapertura para VOLVER/toggleMenu')

        # ── 7 · teardown limpio + reapertura nace con SU panel ──
        r7 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g.menuPage = 'main';
          const ok = g.showAjustesCartela();
          const ac = g.ajustesCartela;
          let panel = 0;
          if (ok && ac) ac.group.traverse((o) => {
            if (o.isMesh && o.renderOrder === 69 && o.material.map &&
                Math.abs(o.geometry.parameters.width - 2.22) < 0.005) panel++;
          });
          g.hideAjustesCartela(true);
          const cerrada = !g.ajustesCartela;
          g.showAjustesCartela();
          const ac2 = g.ajustesCartela;
          const n2 = ac2 ? ac2.filas.length : 0;
          g.hideAjustesCartela(false);
          return { ok, panel, cerrada, n2 };
        }""")
        chk(r7['ok'] and r7['panel'] == 1,
            'REAPERTURA nace con SU panel de la casa')
        chk(r7['cerrada'] and r7['n2'] == 6,
            f"teardown limpio + nueva apertura con 6 botones ({r7['n2']})")

        await b.close()

    chk(not errores, f"0 pageerrors ({len(errores)}: {errores[:2]})")
    print()
    if fallos:
        print(f"AJUS1 PROBE: {len(fallos)} FALLO(S)")
        sys.exit(1)
    print('AJUS1 PROBE: PASS (cartela de AJUSTES: panel de la casa + 6 '
          'botones del sprite + máscara dorada + páginas legadas)')
    sys.exit(0)


if __name__ == '__main__':
    asyncio.run(main())
