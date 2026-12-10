#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""r248 · DIAGNÓSTICO de la mini-cartela y de la tienda: estado del juego
(_shopImgs.ok, fondo.png en _uiCv, menuRects de la shop) + muestreo de
píxeles del LIENZO VIRTUAL (velo y cristal de la tienda)."""
import asyncio
import functools
import http.server
import socketserver
import threading
import time
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
PUERTO = 8750
FAKE = RAIZ / 'scripts' / 'xr_fake_session.js'


def sirve():
    class Silencio(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass

        def handle_one_request(self):
            try:
                super().handle_one_request()
            except (ConnectionResetError, BrokenPipeError):
                self.close_connection = True

    handler = functools.partial(Silencio, directory=str(RAIZ / 'public'))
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
    async with async_playwright() as p:
        b = await p.chromium.launch(args=[
            '--enable-unsafe-swiftshader',
            '--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width': 2200, 'height': 840})
        await pg.add_init_script(
            "window.__PP_KEEP_FRAMEBUFFER = true;"
            "localStorage.setItem('pp_lang','es');")
        await pg.add_init_script(FAKE.read_text(encoding='utf-8'))
        await pg.goto(f'http://127.0.0.1:{PUERTO}/game.html',
                      wait_until='domcontentloaded')
        await pg.wait_for_function(
            '() => window.__PP_GAME && window.__PP_VERSION', timeout=90000)
        await pg.wait_for_timeout(1200)
        await pg.evaluate("""async () => {
          const g = window.__PP_GAME;
          document.querySelectorAll('#overlay > div').forEach((d) => d.remove());
          if (!g.menuOpen) g.toggleMenu();
        }""")
        await pg.wait_for_timeout(3000)
        st = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const SH = g.constructor.SHOP;
          const fondoKey = 'assets/ui/UI_Default/Main/fondo.png';
          return {
            version: window.__PP_VERSION,
            menuOpen: g.menuOpen, menuPage: g.menuPage,
            shopOk: !!(g._shopImgs && g._shopImgs.ok),
            shopFallo: !!(g._shopImgs && g._shopImgs.fallo),
            shopNat: g._shopImgs ? [g._shopImgs.shop.naturalWidth,
              g._shopImgs.shop.naturalHeight] : null,
            fondoEnCache: !!g._uiCv[fondoKey],
            uiCvKeys: Object.keys(g._uiCv).filter(k => k.indexOf('Shop') >= 0
              || k.indexOf('fondo') >= 0),
            SH: { x: SH.x, y: SH.y, w: SH.w, h: SH.h, cartW: SH.cartW,
                  promoGap: SH.promoGap, promoW: SH.promoW },
            mallaP: !!g._shopMallaP,
            mallaPOp: g._shopMallaP ? g._shopMallaP.material.opacity : null,
            mallaPPos: g._shopMallaP ? [g._shopMallaP.position.x.toFixed(3),
              g._shopMallaP.position.y.toFixed(3)] : null,
            mallaPSc: g._shopMallaP ? [g._shopMallaP.scale.x.toFixed(3),
              g._shopMallaP.scale.y.toFixed(3)] : null,
            promos: g._shopPromoLis,
            modoMain: !!g._uiModoVals.Main,
            menuRectsShop: (g.menuRects || []).filter(r => r.id === 'page:tienda'),
          };
        }""")
        import json
        print(json.dumps(st, indent=1, ensure_ascii=False))
        # muestreo del lienzo virtual: velo Main vs tienda (centro de carta)
        px = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const cv = g.menuCanvas;
          const c = cv.getContext('2d');
          const p1 = [...c.getImageData(1848, 900, 1, 1).data];   // centro Main
          g.menuPage = 'tienda';
          g.drawMenu();
          const p2 = [...c.getImageData(1848, 900, 1, 1).data];   // centro tienda
          const p3 = [...c.getImageData(1848, 150, 1, 1).data];   // banda alta
          g.menuPage = 'main';
          g.drawMenu();
          return { mainCentro: p1, tiendaCentro: p2, tiendaBandaAlta: p3 };
        }""")
        print('píxeles lienzo:', px)
        await b.close()


if __name__ == '__main__':
    asyncio.run(main())
