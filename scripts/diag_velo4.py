#!/usr/bin/env python3
"""diag_velo4.py — el velo NO es drawImage(shop.png). Intercepto TODAS las
primitivas del 2D del menú (fillRect/drawImage/putImageData/fill/stroke) que
toquen el punto fantasma (474,259) mientras menuPage === 'tienda'."""
import asyncio
import threading
import socketserver
import functools
import http.server
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
PUERTO = 3038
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
    import socket as _s
    for _ in range(30):
        try:
            _s.create_connection(('127.0.0.1', PUERTO), 0.3).close()
            break
        except OSError:
            import time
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
        await pg.evaluate("""async () => {
          const g = window.__PP_GAME;
          document.querySelectorAll('#overlay > div').forEach((d) => d.remove());
          const gl = g.renderer.getContext();
          gl.makeXRCompatible = () => Promise.resolve();
          g.renderer.xr.enabled = true;
          const ses = window.__ppFakeXR.crear(gl, { blend: 'alpha-blend' });
          await g.renderer.xr.setSession(ses);
          window.__ppFakeXR.mando(0, -0.9, 0.85);
          window.__ppFakeXR.mando(1, 0.9, 0.85);
          if (!g.menuOpen) g.toggleMenu();
        }""")
        await pg.wait_for_timeout(1800)
        await pg.evaluate("""() => {
          const proto = CanvasRenderingContext2D.prototype;
          window.__hits = [];
          const PX = 474, PY = 259;
          const cubre = (args, n) => {
            if (n === 3) return args[0] <= PX && args[1] <= PY &&
              PX <= args[0] + args[2] && PY <= args[1] + args[3];
            return true;
          };
          const origDI = proto.drawImage;
          proto.drawImage = function (...a) {
            try {
              if ((window.__PP_GAME || {}).menuPage === 'tienda' &&
                  a.length >= 5 && a[1] <= 700 &&
                  a[1] + (a[3] || 0) >= 200 && a[0] &&
                  (a[0].width || 0) > 0) {
                window.__hits.push({ op: 'drawImage',
                  src: (a[0].src || ('canvas:' + (a[0].width + 'x' +
                    a[0].height))).slice(-40),
                  ga: this.globalAlpha,
                  args: a.slice(1, 5).map((v) => Math.round(v)),
                  stack: (new Error().stack || '').split('\\n')
                    .filter((s) => s.indexOf('game.html') >= 0).slice(0, 3) });
              }
            } catch (e) { /* */ }
            return origDI.apply(this, a);
          };
          for (const nom of ['fill', 'stroke', 'fillRect', 'clearRect',
                             'strokeRect', 'putImageData']) {
            const orig = proto[nom];
            proto[nom] = function (...a) {
              try {
                if ((window.__PP_GAME || {}).menuPage === 'tienda' &&
                    cubre(a, nom === 'putImageData' ? 5 : 4) &&
                    nom !== 'clearRect') {
                  window.__hits.push({ op: nom, ga: this.globalAlpha,
                    fill: String(this.fillStyle).slice(0, 40),
                    args: ['path'],
                    stack: (new Error().stack || '').split('\\n')
                      .filter((s) => s.indexOf('game.html') >= 0).slice(0, 3) });
                }
              } catch (e) { /* */ }
              return orig.apply(this, a);
            };
          }
          return 'ok';
        }""")
        idx = await pg.evaluate(
            "() => window.__PP_GAME.menuRects.findIndex("
            "(r) => r.id === 'page:tienda')")
        print('idx shop:', idx)
        await pg.evaluate("() => { window.__PP_GAME.menuHover = [-1, " +
                          str(idx) + "]; }")
        await pg.wait_for_timeout(250)
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g.menuClick(g.menuRects.findIndex((r) => r.id === 'page:tienda'),
                      null);
        }""")
        await pg.wait_for_timeout(700)
        st = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const c = g.menuCanvas.getContext('2d');
          return { px: Array.from(c.getImageData(474, 259, 1, 1).data),
            hits: window.__hits.length };
        }""")
        print('estado:', {k: st[k] for k in ('px', 'hits')})
        hits = await pg.evaluate('() => window.__hits.slice(0, 16)')
        print('pinturas sobre la zona en tienda:')
        for h in hits:
            print('  ', h['op'], 'ga', h.get('ga'), 'src', h.get('src',
                  h.get('fill')), 'args', h['args'])
            for s in h['stack']:
                print('     ', s.strip()[:130])
        b64 = await pg.evaluate("""() => {
          const cv = window.__PP_GAME.menuCanvas;
          const c2 = document.createElement('canvas');
          c2.width = 900; c2.height = 1250;
          c2.getContext('2d').drawImage(cv, 0, 0, 900, 1250,
            0, 0, 900, 1250);
          return c2.toDataURL('image/png');
        }""")
        import base64 as _b64
        (RAIZ / 'scripts' / 'probe_out' / 'velo_tienda_zona.png').write_bytes(
            _b64.b64decode(b64.split(',', 1)[1]))
        print('captura: scripts/probe_out/velo_tienda_zona.png')
        await b.close()

asyncio.run(main())
