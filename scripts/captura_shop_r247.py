#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""SHOP2 · CAPTURA PANORÁMICA: viewport ancho (2200×840) para que la panela
L (shop.png + promo) entre completa en el visor 2D y se vea el centrado en
la ventana dorada. Vuelca probe_out/r247_shop_panoramica.png."""
import asyncio
import functools
import http.server
import socketserver
import threading
import time
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
SAL = RAIZ / 'scripts' / 'probe_out'
PUERTO = 8748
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
        try:
            await pg.wait_for_function(
                '() => window.__PP_GAME && window.__PP_GAME._shopMallaP',
                timeout=60000)
        except Exception:
            pass
        await pg.wait_for_timeout(2500)
        await pg.screenshot(path=str(SAL / 'r247_shop_panoramica.png'))
        print('· volcado r247_shop_panoramica.png')
        await b.close()


if __name__ == '__main__':
    asyncio.run(main())
