#!/usr/bin/env python3
# Depuración síncrona: abre tienda, drawMenu + muestreo en el MISMO evaluate.
# Localiza píxeles blancos/amarillos/verdes con bboxes amplios.
import asyncio, functools, http.server, socketserver, threading, time
from pathlib import Path
RAIZ = Path('/home/z/my-project')
PUERTO = 3031
FAKE = RAIZ / 'scripts' / 'xr_fake_session.js'

def sirve():
    class S(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    handler = functools.partial(S, directory=str(RAIZ / 'public'))
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(('127.0.0.1', PUERTO), handler) as h:
        h.serve_forever()

async def main():
    threading.Thread(target=sirve, daemon=True).start()
    time.sleep(0.6)
    from playwright.async_api import async_playwright
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width': 1280, 'height': 800})
        await pg.add_init_script("window.__PP_KEEP_FRAMEBUFFER = true;localStorage.setItem('pp_lang','es');")
        await pg.add_init_script(FAKE.read_text(encoding='utf-8'))
        await pg.goto(f'http://127.0.0.1:{PUERTO}/game.html', wait_until='domcontentloaded')
        await pg.wait_for_function('() => window.__PP_GAME && window.__PP_VERSION', timeout=90000)
        await pg.wait_for_timeout(1200)
        await pg.evaluate("""async () => {
          const g = window.__PP_GAME;
          document.querySelectorAll('#overlay > div').forEach((d) => d.remove());
          g.stats.data.monedas = 2450;
          if (!g.menuOpen) g.toggleMenu();
        }""")
        for _ in range(150):
            if await pg.evaluate("() => (window.__PP_GAME.menuRects||[]).some(r => r.id === 'page:tienda')"):
                break
            await pg.wait_for_timeout(200)
        await pg.evaluate("() => { const g = window.__PP_GAME; const i = g.menuRects.findIndex(r => r.id === 'page:tienda'); g.menuClick(i, 0); }")
        for _ in range(150):
            if await pg.evaluate("() => (window.__PP_GAME.menuRects||[]).some(r => r.id === 'tienda:avat')"):
                break
            await pg.wait_for_timeout(200)
        out = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g.menuHover = [];
          g.drawMenu();
          const c = g.menuCanvas.getContext('2d');
          const escanea = (x0, y0, x1, y1) => {
            const d = c.getImageData(x0, y0, x1 - x0, y1 - y0).data;
            let blanco = 0, amar = 0, minx = 1e9, maxx = -1, miny = 1e9, maxy = -1;
            for (let y = 0; y < y1 - y0; y++) {
              for (let x = 0; x < x1 - x0; x++) {
                const i = (y * (x1 - x0) + x) * 4;
                const r = d[i], gg = d[i+1], bb = d[i+2];
                if (r > 215 && gg > 215 && bb > 215) {
                  blanco++; minx = Math.min(minx, x0+x); maxx = Math.max(maxx, x0+x);
                  miny = Math.min(miny, y0+y); maxy = Math.max(maxy, y0+y);
                }
                if (r > 200 && gg > 150 && bb < 130) amar++;
              }
            }
            return { blanco, amar, bbox: blanco ? [minx, miny, maxx, maxy] : null };
          };
          return {
            monedasTxt: escanea(2400, 40, 2820, 200),
            botZona: escanea(930, 1090, 1180, 1340),
            statMonedas: g.stats.data.monedas,
            tiendaOk: g._tiendaImgs && g._tiendaImgs.ok,
            mascOk: g._tiendaImgs && g._tiendaImgs.mascara &&
                    g._tiendaImgs.mascara.complete
          };
        }""")
        print('monedasTxt:', out['monedasTxt'])
        print('botZona  :', out['botZona'])
        print('stats.monedas =', out['statMonedas'],
              '· tiendaOk =', out['tiendaOk'], '· mascOk =', out['mascOk'])
        await b.close()

asyncio.run(main())
