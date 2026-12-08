#!/usr/bin/env python3
# diag2: bisect del arnés — ¿cuándo muere __ppGesto?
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


SETUP = """(() => {
  const g = window.__PP_GAME;
  if (!g) return 'SIN JUEGO';
  g.renderer.render = () => {};
  try { Object.defineProperty(g.renderer.xr, 'isPresenting',
        { value: true, configurable: true }); } catch (e) { return 'XR: ' + e; }
  g.connected[0] = true;
  g.connected[1] = true;
  g.grips = null;
  window.__ppGesto = (p) => { window.__ppPlan = p; return true; };
  window.__ppPlan = null;
  const rafHook = (t) => {
    const g2 = window.__PP_GAME;
    if (g2 && !g2.disposed) {
      const ps = g2.controllerPaddles[g2.ballHand];
      if (ps && window.__ppPlan) {
        ps.pos.y += 0.001;
        ps.active = true;
        ps.seenT = performance.now();
      }
    }
    requestAnimationFrame(rafHook);
  };
  requestAnimationFrame(rafHook);
  return 'OK';
})()"""


async def main():
    threading.Thread(target=sirve, daemon=True).start()
    import time as _t
    import socket as _s
    for _ in range(30):
        try:
            _s.create_connection(('127.0.0.1', PUERTO), 0.3).close()
            break
        except OSError:
            _t.sleep(0.2)
    from playwright.async_api import async_playwright
    async with async_playwright() as pw:
        b = await pw.chromium.launch(args=[
            '--enable-unsafe-swiftshader',
            '--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width': 1280, 'height': 800})
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:150]))
        INIT = """(() => {
          localStorage.setItem('pp_lang', 'es');
          if (localStorage.getItem('pp_perfil_activo') === null) {
            localStorage.setItem('pp_perfil_activo', 'pp1');
          }
          try { if (navigator.serviceWorker)
            navigator.serviceWorker.register = async () => {
              throw new Error('sw-off-qa'); };
          } catch (e) { /* */ }
        })()"""
        await pg.add_init_script(INIT)
        await pg.goto(f'http://127.0.0.1:{PUERTO}/game.html',
                      wait_until='domcontentloaded')
        await pg.wait_for_function(
            '() => window.__PP_GAME && window.__PP_VERSION', timeout=60000)
        await pg.wait_for_timeout(1000)
        for i in range(8):
            r = await pg.evaluate(SETUP)
            tipo = await pg.evaluate('() => typeof window.__ppGesto')
            await pg.wait_for_timeout(800)
            tipo2 = await pg.evaluate('() => typeof window.__ppGesto')
            print(i, 'setup=', r, '· inmediato=', tipo, '· tras800ms=', tipo2,
                  '· errs=', len(errs))
        for e in errs[:6]:
            print('  ERR ·', e)
        await b.close()

asyncio.run(main())
