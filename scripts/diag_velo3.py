#!/usr/bin/env python3
"""diag_velo3.py — caza al pintor del velo: intercepta drawImage del 2D del
menú (fuente = imagen de shop.png) registrando globalAlpha y pila de llamadas,
reproduciendo el flujo de probe_shop (fake XR + menú + clic en la shop)."""
import asyncio
import sys
import threading
import time
import socketserver
import functools
import http.server
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
PUERTO = 3034
FAKE = RAIZ / 'scripts' / 'xr_fake_session.js'


def sirve():
    class Silencio(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    handler = functools.partial(Silencio, directory=str(RAIZ / 'public'))
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(('127.0.0.1', PUERTO), handler) as httpd:
        httpd.serve_forever()


async def main():
    threading.Thread(target=sirve, daemon=True).start()
    for _ in range(30):
        try:
            import socket as _s
            _s.create_connection(('127.0.0.1', PUERTO), 0.3).close()
            break
        except OSError:
            time.sleep(0.2)
    from playwright.async_api import async_playwright
    async with async_playwright() as p:
        b = await p.chromium.launch(args=[
            '--enable-unsafe-swiftshader',
            '--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width': 1280, 'height': 800})
        await pg.add_init_script("localStorage.setItem('pp_lang','es');")
        await pg.add_init_script(FAKE.read_text(encoding='utf-8'))
        await pg.goto(f'http://127.0.0.1:{PUERTO}/game.html',
                      wait_until='domcontentloaded')
        await pg.wait_for_function(
            '() => window.__PP_GAME && window.__PP_VERSION', timeout=60000)
        await pg.wait_for_timeout(2200)

        # sesión XR falsa + menú (igual que probe_shop)
        await pg.evaluate("""async () => {
          const g = window.__PP_GAME;
          document.querySelectorAll('#overlay > div').forEach((d) => d.remove());
          const gl = g.renderer.getContext();
          gl.makeXRCompatible = () => Promise.resolve();
          g.renderer.xr.enabled = true;
          const ses = window.__ppFakeXR.crear(gl, { blend: 'alpha-blend' });
          window.__ppXRSession = ses;
          await g.renderer.xr.setSession(ses);
          window.__ppFakeXR.mando(0, -0.9, 0.85);
          window.__ppFakeXR.mando(1, 0.9, 0.85);
          if (!g.menuOpen) g.toggleMenu();
        }""")
        await pg.wait_for_timeout(1800)

        # instrumenta drawImage del 2D del menú
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const cv = g.menuCanvas;
          const proto = CanvasRenderingContext2D.prototype;
          const orig = proto.drawImage;
          window.__dd = [];
          proto.drawImage = function (...a) {
            try {
              if (a[0] && a[0].src && a[0].src.indexOf('shop.png') >= 0) {
                window.__dd.push({
                  t: performance.now(),
                  pag: (window.__PP_GAME || {}).menuPage,
                  ga: this.globalAlpha,
                  op: this.globalCompositeOperation,
                  args: a.slice(1).map((v) => Math.round(v * 10) / 10),
                  stack: (new Error().stack || '').split('\\n').slice(2, 5)
                });
              }
            } catch (e) { /* */ }
            return orig.apply(this, a);
          };
          return 'instrumentado';
        }""")

        idx = await pg.evaluate(
            "() => window.__PP_GAME.menuRects.findIndex("
            "(r) => r.id === 'page:tienda')")
        print('idx shop:', idx)
        # apunta + select (camino de la sonda, por el gamepad falso)
        await pg.evaluate(f"""() => {{
          const g = window.__PP_GAME;
          g.menuHover = [-1, {idx}];
        }}""")
        await pg.wait_for_timeout(250)
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g.menuClick(g.menuRects.findIndex((r) => r.id === 'page:tienda'),
                      null);
        }""")
        for i in range(6):
            await pg.wait_for_timeout(150)
            st = await pg.evaluate("""() => {
              const g = window.__PP_GAME;
              const c = g.menuCanvas.getContext('2d');
              return { pag: g.menuPage,
                px: Array.from(c.getImageData(474, 259, 1, 1).data),
                dd: window.__dd.length };
            }""")
            print(f't+{(i + 1) * 150}ms', {k: st[k] for k in ('pag', 'px', 'dd')})
        dd = await pg.evaluate('() => window.__dd')
        print('drawImage de shop.png:')
        for e in dd:
            print('  t', round(e['t']), 'pag', e['pag'], 'ga', e['ga'],
                  'op', e['op'], 'args', e['args'])
            for s in e['stack']:
                print('     ', s.strip()[:120])
        await b.close()

asyncio.run(main())
