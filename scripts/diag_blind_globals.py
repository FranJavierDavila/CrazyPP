#!/usr/bin/env python3
# diag: ¿sobreviven las propiedades nuevas de window en la página del juego?
import asyncio
import functools
import http.server
import socketserver
import threading
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
PUERTO = 8761


def sirve():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler,
                                directory=str(RAIZ / 'public'))
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(('127.0.0.1', PUERTO), handler) as httpd:
        httpd.serve_forever()


async def main():
    threading.Thread(target=sirve, daemon=True).start()
    import time as _t
    import socket as _s
    for _ in range(30):
        try:
            _s.create_connection(('127.0.0.1', PUERTO), 0.3).close()
            break
        except OSError:
            _t.sleep(0.2)
    from playwright.async_api import async_playwright
    async with async_playwright() as pw:
        b = await pw.chromium.launch(args=[
            '--enable-unsafe-swiftshader',
            '--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width': 1280, 'height': 800})
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:120]))
        await pg.goto(f'http://127.0.0.1:{PUERTO}/game.html',
                      wait_until='domcontentloaded')
        await pg.wait_for_function(
            '() => window.__PP_GAME && window.__PP_VERSION', timeout=60000)
        await pg.evaluate('() => { window.__ppX = 42; }')
        for i in range(14):
            await pg.wait_for_timeout(500)
            v = await pg.evaluate(
                '() => ({ x: window.__ppX, g: typeof window.__PP_GAME,'
                ' url: location.href.slice(-14) })')
            print(i, v)
        print('pageerrors:', len(errs))
        for e in errs[:5]:
            print('  ·', e)
        await b.close()

asyncio.run(main())
