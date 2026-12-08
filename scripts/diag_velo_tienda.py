#!/usr/bin/env python3
"""diag_velo_tienda.py — ¿quién pinta el velo blanco (alfa 14) sobre la
panela L cuando la página tienda está abierta? Diagnóstico por bisect:
1 · abre main · 2 · dispara page:tienda por el despachador · 3 · muestrea
el píxel (474,259) del lienzo · 4 · clearRect + drawMenu() → muestrea
· 5 · clearRect + _uiCartela('Tienda') → muestrea · 6 · clearRect + las
piezas por separado (montaje/arco/fondo/atras) → muestrea."""
import asyncio
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ / 'scripts'))
VER = '3.11.36-R258'
PUERTO = 3028


async def main():
    from playwright.async_api import async_playwright
    import http.server
    import socketserver
    import threading
    import functools

    PUB = RAIZ / 'public'

    class Silencioso(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass

    handler = functools.partial(Silencioso, directory=str(PUB))
    httpd = socketserver.TCPServer(('127.0.0.1', PUERTO), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()

    async with async_playwright() as p:
        browser = await p.chromium.launch(args=[
            '--enable-unsafe-swiftshader',
            '--autoplay-policy=no-user-gesture-required'])
        pg = await browser.new_page(viewport={'width': 1280, 'height': 800})
        await pg.add_init_script(
            "try { localStorage.setItem('pp_tele','0'); } catch (e) {}")
        await pg.goto(f'http://127.0.0.1:{PUERTO}/game.html',
                      wait_until='domcontentloaded', timeout=60000)
        await pg.wait_for_timeout(16000)
        ver = await pg.evaluate('() => window.__PP_VERSION')
        print('versión:', ver)

        # abre el menú si hace falta y entra en tienda por el despachador
        await pg.evaluate("() => { const g = window.__PP_GAME;"
                          " if (!g.menuOpen) g.menuOpen = true;"
                          " g.menuPage = 'tienda'; g.drawMenu(); }")
        await pg.wait_for_timeout(800)
        estado = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const c = g.menuCanvas.getContext('2d');
          return { pag: g.menuPage,
            p0: Array.from(c.getImageData(474, 259, 1, 1).data) };
        }""")
        print('tras page:tienda:', estado)

        # bisect 1 · clear + drawMenu completo
        r1 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const c = g.menuCanvas.getContext('2d');
          c.setTransform(1,0,0,1,0,0);
          c.clearRect(0,0,g.menuCanvas.width,g.menuCanvas.height);
          g.drawMenu();
          return Array.from(c.getImageData(474, 259, 1, 1).data);
        }""")
        print('clear + drawMenu():', r1)

        # bisect 2 · clear + sólo _uiCartela('Tienda')
        r2 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const c = g.menuCanvas.getContext('2d');
          c.setTransform(1,0,0,1,0,0);
          c.clearRect(0,0,g.menuCanvas.width,g.menuCanvas.height);
          const rects = [];
          const ok = g._uiCartela('Tienda', rects);
          return { ok, ids: rects.map((r) => r.id),
            px: Array.from(c.getImageData(474, 259, 1, 1).data) };
        }""")
        print('clear + _uiCartela(Tienda):', r2)

        # bisect 3 · clear + montaje/arco + fondo + atras por separado
        r3 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const c = g.menuCanvas.getContext('2d');
          const W = g.menuCanvas.width, H = g.menuCanvas.height;
          const out = {};
          c.setTransform(1,0,0,1,0,0);
          c.clearRect(0,0,W,H);
          g._menuArco(['C']);
          out.arco = Array.from(c.getImageData(474,259,1,1).data);
          // fondo de la def Tienda sobre la C
          const tema = (window.__PP_UI_TEMAS ||
            (g._uiTema ? null : null));
          c.clearRect(0,0,W,H);
          try {
            const def = g._uiCartelaDef('Tienda');
            const kf = g._uiK(def.fondo);
            const im = g._uiCv[kf];
            const paC = g.CONFIG_MENUS
              ? g.CONFIG_MENUS.arco.panelas.find((q) => q.id === 'C')
              : null;
            if (im && paC) c.drawImage(im, paC.x, 0, paC.w, H);
          } catch (e) { out.err = String(e); }
          out.fondo = Array.from(c.getImageData(474,259,1,1).data);
          return out;
        }""")
        print('bisect arco/fondo:', r3)

        # bisect 4 · ¿quién repinta DESPUÉS? vigilar 1,2 s de repintados
        r4 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const c = g.menuCanvas.getContext('2d');
          const ant = c.getImageData.bind(c);
          let hit = null;
          c.getImageData = function (...a) {
            hit = { args: a, t: performance.now(),
              px: Array.from(ant.apply(this, a).data) };
            return ant.apply(this, a);
          };
          return 'instrumentado';
        }""")
        await pg.wait_for_timeout(1200)
        r5 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const c = g.menuCanvas.getContext('2d');
          const px = Array.from(c.getImageData(474,259,1,1).data);
          return { px,
            drawPend: g._menuDrawPend,
            tickMallaP: g._shopMallaP ? g._shopMallaP.visible : null,
            tickHalo: g._shopMallaH ? g._shopMallaH.visible : null };
        }""")
        print('tras 1,2 s en tienda:', r5)

        await browser.close()
    httpd.shutdown()

asyncio.run(main())
