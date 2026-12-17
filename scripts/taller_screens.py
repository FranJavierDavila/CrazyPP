#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""r-PLANTILLA · VISUAL CHECK del Taller UGC 3.0 (public/ugc/index.html).
Capturas en vivo (Playwright headless + http servido de public/):
  1 escritorio · paso 1 IDENTIDAD (raíl + progreso + caja de recursos vacía)
  2 escritorio · paso 2 RIVAL (poses + caja de recursos llena)
  3 móvil 375px · paso 1 (responsive: raíl compacto, sin overflow)
Uso: python3 scripts/taller_screens.py   → /tmp/render/taller_*.png
"""
import asyncio
import functools
import http.server
import socketserver
import sys
import threading
import time
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
PUERTO = 8781
SALIDA = Path('/tmp/render')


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
    SALIDA.mkdir(parents=True, exist_ok=True)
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
        b = await p.chromium.launch(args=['--enable-unsafe-swiftshader'])
        # 1 · escritorio, paso 1
        pg = await b.new_page(viewport={'width': 1280, 'height': 900})
        await pg.goto(f'http://127.0.0.1:{PUERTO}/ugc/index.html',
                      wait_until='domcontentloaded')
        await pg.wait_for_timeout(500)
        await pg.screenshot(path=str(SALIDA / 'taller_d1_identidad.png'))
        # 2 · escritorio, paso 2 (recursos del rival) con el clásico cargado
        await pg.click('#rail-paso-rival')
        await pg.wait_for_timeout(300)
        await pg.screenshot(path=str(SALIDA / 'taller_d2_rival.png'))
        # export abierto (dialog visual)
        await pg.click('#btnExportar')
        await pg.wait_for_timeout(300)
        await pg.screenshot(path=str(SALIDA / 'taller_d3_export.png'))
        await pg.evaluate("() => document.getElementById('dlgJson').close()")
        # 3 · móvil 375px, paso 1
        pgm = await b.new_page(viewport={'width': 375, 'height': 740})
        await pgm.goto(f'http://127.0.0.1:{PUERTO}/ugc/index.html',
                       wait_until='domcontentloaded')
        await pgm.wait_for_timeout(500)
        await pgm.screenshot(path=str(SALIDA / 'taller_m1_identidad.png'))
        over = await pgm.evaluate(
            "() => document.documentElement.scrollWidth > document.documentElement.clientWidth")
        print('overflow horizontal a 375px:', over)
        await b.close()
    print('capturas en', SALIDA)
    return 0


if __name__ == '__main__':
    sys.exit(asyncio.run(main()))
