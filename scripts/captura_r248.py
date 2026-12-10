#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""r248 · SHOP4/TIENDA4 · CAPTURA DOBLE de verificación visual:
  1) r248_shop_panoramica.png — la Main con la MINI-CARTELA pegada al canto
     izquierdo (carrito dentro + promo encima sin solaparlo), viewport
     panorámico 2200×840 para que la panela L entre completa.
  2) r248_tienda_cartela.png — la cartela TIENDA con el arte TRANSPARENTE
     del dueño tendido sobre la piel real de la cartela (fondo.png): las
     bandas de fondo del mockup suprimidas, los elementos directos.
Vuelca en scripts/probe_out/."""
import asyncio
import functools
import http.server
import socketserver
import threading
import time
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
SAL = RAIZ / 'scripts' / 'probe_out'
PUERTO = 8749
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
        errores = []
        pg.on('pageerror', lambda e: errores.append(str(e)))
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
        try:
            await pg.wait_for_function(
                '() => window.__PP_GAME && window.__PP_GAME._shopMallaP',
                timeout=60000)
        except Exception:
            pass
        await pg.wait_for_timeout(2500)
        await pg.screenshot(path=str(SAL / 'r248_shop_panoramica.png'))
        print('· volcado r248_shop_panoramica.png')
        # ── LA TIENDA: página propia con el arte transparente sobre fondo.png
        await pg.evaluate("""async () => {
          const g = window.__PP_GAME;
          g.menuPage = 'tienda';
          g.drawMenu();
        }""")
        try:
            await pg.wait_for_function(
                '() => window.__PP_GAME && window.__PP_GAME._tiendaImgs && '
                'window.__PP_GAME._tiendaImgs.ok', timeout=30000)
        except Exception:
            pass
        await pg.wait_for_timeout(1200)
        await pg.evaluate("() => { window.__PP_GAME.drawMenu(); }")
        await pg.wait_for_timeout(600)
        await pg.screenshot(path=str(SAL / 'r248_tienda_cartela.png'))
        print('· volcado r248_tienda_cartela.png')
        if errores:
            print('· PAGEERRORS:', errores[:5])
        else:
            print('· 0 pageerrors')
        await b.close()


if __name__ == '__main__':
    asyncio.run(main())
