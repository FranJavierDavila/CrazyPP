#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""SHOP1 · CAPTURA VISUAL de la fase 218: abre el juego con XR falsa, deja
el menú principal abierto y vuelca el FOTOGRAMA WEBGL (no sólo el lienzo 2D)
— la única forma de ver la promo flotando con su HALO sobre la ventana azul
de shop.png. Salidas: scripts/probe_out/shop_vr_*.png."""
import asyncio
import base64
import functools
import http.server
import socketserver
import sys
import threading
import time
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
SAL = RAIZ / 'scripts' / 'probe_out'
SAL.mkdir(exist_ok=True)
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
        await pg.wait_for_timeout(1500)
        await pg.evaluate("""async () => {
          const g = window.__PP_GAME;
          document.querySelectorAll('#overlay > div').forEach((d) => d.remove());
          if (!g.menuOpen) g.toggleMenu();   // modo 2D: el arco pinta al canvas visible
        }""")
        await pg.wait_for_timeout(2600)   # cascada + promos cargadas + fade

        async def vuelca(nombre):
            await pg.screenshot(path=str(SAL / nombre))
            print('· volcado', nombre)

        await pg.wait_for_timeout(400)
        await vuelca('shop_vr_main.png')
        # abre la TIENDA por despacho directo (el rayo vive en XR; aquí la
        # composición es lo que importa) y captura
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const idx = g.menuRects.findIndex((r) => r.id === 'page:tienda');
          g.menuClick(idx, 0);
        }""")
        await pg.wait_for_timeout(900)
        await vuelca('shop_vr_tienda.png')
        # Volver → Main con shop y su promo
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const idx = g.menuRects.findIndex((r) => r.id === 'page:main');
          g.menuClick(idx, 0);
        }""")
        await pg.wait_for_timeout(1200)
        await vuelca('shop_vr_vuelta.png')
        await b.close()
        print('OK')


if __name__ == '__main__':
    asyncio.run(main())
