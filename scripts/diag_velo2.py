#!/usr/bin/env python3
"""diag_velo2.py — reproduce el camino EXACTO de probe_shop (apuntar el rayo
a la shop → select → tienda) con instrumentación: cuenta llamadas a
_uiShopCartela y a drawMenu, y muestrea el píxel fantasma cada 100 ms."""
import asyncio
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ / 'scripts'))
PUERTO = 3033


async def main():
    from playwright.async_api import async_playwright
    import http.server
    import socketserver
    import threading
    import functools

    handler = functools.partial(http.server.SimpleHTTPRequestHandler,
                                directory=str(RAIZ / 'public'))

    class Silencioso(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass

    handler = functools.partial(Silencioso, directory=str(RAIZ / 'public'))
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
        await pg.wait_for_timeout(12000)

        # espera al arranque natural del menú (el juego lo abre solo) y a
        # que el rect de la shop exista en menuRects
        for _ in range(60):
            await pg.wait_for_timeout(1000)
            listo = await pg.evaluate(
                "() => { const g = window.__PP_GAME;"
                " return !!(g && g.menuOpen && g.menuRects &&"
                " g.menuRects.some((r) => r.id === 'page:tienda')); }")
            if listo:
                break
        print('versión:', await pg.evaluate('() => window.__PP_VERSION'))

        # instrumenta los pintores
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g.__log = [];
          const origCart = g._uiShopCartela.bind(g);
          g._uiShopCartela = (rects) => {
            g.__log.push(['shopCartela', g.menuPage, performance.now()]);
            return origCart(rects);
          };
          const origDraw = g.drawMenu.bind(g);
          g.drawMenu = () => {
            g.__log.push(['drawMenu', g.menuPage, performance.now()]);
            return origDraw();
          };
          return 'ok';
        }""")

        idx = await pg.evaluate(
            "() => window.__PP_GAME.menuRects.findIndex("
            "(r) => r.id === 'page:tienda')")
        print('rect shop idx:', idx)

        # apunta el rayo (hover) y dispara select — camino de la sonda
        await pg.evaluate(f"""() => {{
          const g = window.__PP_GAME;
          g.menuHover = [-1, {idx}];
          g.drawMenu();
        }}""")
        await pg.wait_for_timeout(300)
        await pg.evaluate("() => window.__PP_GAME.menuClick("
                          "window.__PP_GAME.menuRects.findIndex("
                          "(r) => r.id === 'page:tienda'), null)")
        # muestrea el píxel fantasma durante 1,2 s
        for i in range(8):
            await pg.wait_for_timeout(150)
            st = await pg.evaluate("""() => {
              const g = window.__PP_GAME;
              const c = g.menuCanvas.getContext('2d');
              return { pag: g.menuPage,
                px: Array.from(c.getImageData(474, 259, 1, 1).data),
                n: g.__log.length };
            }""")
            print(f't+{(i + 1) * 150}ms', st)
        log = await pg.evaluate('() => window.__PP_GAME.__log.slice(-14)')
        print('log:')
        for e in log:
            print('  ', e)
        await browser.close()
    httpd.shutdown()

asyncio.run(main())
