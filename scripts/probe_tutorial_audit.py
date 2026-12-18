#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""SONDA AUDIT · ¿por qué no funciona el botón del TUTORIAL?

Abre el juego headless, abre el menú, navega a la página Jugar, localiza el
rect 'tut:go', lo PULSA (menuClick) y reporta: pageerrors, estado del
despachador (ns/arg), guardias de __PP_TUT.start, y el estado tras el clic
(calib / tutV1 / velo / mensaje del árbitro). También prueba la puerta
tutask (oferta de primera vez).

Uso: python3 /home/z/my-project/scripts/probe_tutorial_audit.py <raíz-sitio> [puerto]
"""
import asyncio
import sys
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

SITE = sys.argv[1] if len(sys.argv) > 1 else '/home/z/my-project/prod-repo/pages-site'
PORT = int(sys.argv[2]) if len(sys.argv) > 2 else 3011


class Prefixed(SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=SITE, **k)

    def log_message(self, *a):
        pass


class QuietServer(ThreadingHTTPServer):
    def handle_error(self, *a):
        pass


async def main():
    httpd = QuietServer(('127.0.0.1', PORT), Prefixed)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()

    from playwright.async_api import async_playwright
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(args=[
            '--enable-unsafe-swiftshader',
            '--autoplay-policy=no-user-gesture-required',
        ])
        page = await browser.new_page(viewport={'width': 1280, 'height': 800})
        errs = []
        page.on('pageerror', lambda e: errs.append(str(e)))
        await page.goto(f'http://127.0.0.1:{PORT}/game.html',
                        wait_until='domcontentloaded', timeout=60_000)
        try:
            await page.wait_for_function(
                '() => !!window.__game && !!window.__game.menuGroup', timeout=45_000)
        except Exception as e:
            print('✗ __game no llegó:', e)
        await page.wait_for_timeout(1500)

        r = await page.evaluate("""() => {
          const G = window.__game;
          const out = { pp_tut: !!(window.__PP_TUT), ver: window.__PP_VERSION };
          out.tut_version = window.__PP_TUT && window.__PP_TUT.version;
          const rectList = () => (G.menuRects || []).map((x, i) => ({
            i, id: x.id, x: Math.round(x.x), y: Math.round(x.y),
            w: Math.round(x.w), h: Math.round(x.h) }));
          // página main → abre JUGAR → busca tut:go
          G.menuOpen = true;
          G.menuPage = 'main';
          G._menuConchaPintada = false;
          G.menuHover = [];
          try { G.drawMenu(); } catch (e) { out.err_draw = String(e); }
          const rs0 = rectList();
          out.mainIds = rs0.map((x) => x.id);
          const pj = rs0.find((x) => x.id === 'page:jugar');
          if (pj) {
            try { G.menuClick(pj.i, 0); } catch (e) { out.err_clickjugar = String(e); }
            try { G.drawMenu(); } catch (e) { out.err_drawj = String(e); }
          }
          out.menuPage = G.menuPage;
          const rs = rectList();
          out.total = rs.length;
          out.tutRects = rs.filter((x) => x.id === 'tut:go');
          out.ids = rs.map((x) => x.id);
          return out;
        }""")
        print('· __PP_TUT:', r.get('pp_tut'), r.get('tut_version'), '· versión', r.get('ver'))
        print('· page main:', r.get('mainIds'))
        print('· página tras click Jugar:', r.get('menuPage'), '· rects:', r.get('total'))
        print('· tut:go en', r.get('tutRects'))
        if not r.get('tutRects'):
            print('· ids visibles:', r.get('ids'))
        for e in errs[:5]:
            print('· pageerror temprano:', e[:200])

        # PULSA el botón del tutorial si está
        if r.get('tutRects'):
            idx = r['tutRects'][0]['i']
            r2 = await page.evaluate("""(idx) => {
              const G = window.__game;
              const before = {
                menuOpen: G.menuOpen, calib: !!G.calib, tutV1: !!G.tutV1,
                state: G.rules && G.rules.state, msg: G.rules && G.rules.message,
              };
              let des = null;
              try { G.menuClick(idx, 0); } catch (e) { des = String(e); }
              return { before, err: des };
            }""", idx)
            print('· antes del clic:', r2['before'])
            if r2.get('err'):
                print('· ✗ EXCEPCIÓN en menuClick:', r2['err'])
            await page.wait_for_timeout(2500)
            r3 = await page.evaluate("""() => {
              const G = window.__game;
              return {
                menuOpen: G.menuOpen, calib: !!G.calib, tutV1: !!G.tutV1,
                state: G.rules && G.rules.state, msg: G.rules && G.rules.message,
                velo: window.__PP_CARGA && window.__PP_CARGA._estado(),
                palaOculta: typeof G._palaOculta !== 'undefined' ? G._palaOculta : null,
                mode: G.mode,
              };
            }""")
            print('· tras clic +2,5 s:', r3)
        for e in errs[:10]:
            print('· pageerror:', e[:300])
        await browser.close()
    httpd.shutdown()


asyncio.run(main())
