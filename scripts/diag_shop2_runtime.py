#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""SHOP2 · DIAGNÓSTICO 3: ¿qué _shopTick está VIVO en la página? Compara el
código fuente de la función en runtime contra el esperado (latido/alarma)."""
import asyncio
import functools
import http.server
import socketserver
import threading
import time
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
PUERTO = 3027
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
        pg = await b.new_page(viewport={'width': 1280, 'height': 800})
        await pg.add_init_script(
            "window.__PP_KEEP_FRAMEBUFFER = true;"
            "localStorage.setItem('pp_lang','es');")
        await pg.add_init_script(FAKE.read_text(encoding='utf-8'))
        await pg.goto(f'http://127.0.0.1:{PUERTO}/game.html',
                      wait_until='domcontentloaded')
        await pg.wait_for_function(
            '() => window.__PP_GAME && window.__PP_VERSION', timeout=60000)
        res = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const proto = Object.getPrototypeOf(g);
          const src = proto._shopTick.toString();
          return {
            ver: window.__PP_VERSION,
            shopAlarmaEnProto: typeof proto._shopAlarma,
            latAmp: g.constructor.SHOP.latAmp,
            ventCx: g.constructor.SHOP.ventCx,
            promoW: g.constructor.SHOP.promoW,
            tickTieneLatido: src.indexOf('kLat') >= 0,
            tickTieneAlarma: src.indexOf('_shopAlarma') >= 0,
            tickLen: src.length,
            docTiene: (document.scripts.length),
          };
        }""")
        for k, v in res.items():
            print(f'{k}: {v}')
        await b.close()


if __name__ == '__main__':
    asyncio.run(main())
