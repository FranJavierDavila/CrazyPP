#!/usr/bin/env python3
"""FASE 205 · captura compuesta de los 6 momentos clave del mocap."""
import asyncio, http.server, socketserver, functools, os
from playwright.async_api import async_playwright

RAIZ = '/home/z/my-project/CrazyPP/CrazyPP/public'
PUERTO = 8777

async def main():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=RAIZ)
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(('127.0.0.1', PUERTO), handler) as httpd:
        import threading
        th = threading.Thread(target=httpd.serve_forever, daemon=True); th.start()
        async with async_playwright() as p:
            br = await p.chromium.launch(args=['--use-gl=angle', '--enable-webgl'])
            pg = await br.new_page(viewport={'width': 1620, 'height': 1140})
            errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto(f'http://127.0.0.1:{PUERTO}/lab_fase205.html',
                          wait_until='domcontentloaded', timeout=30000)
            await pg.wait_for_function('window.__listo === true', timeout=60000)
            await pg.wait_for_timeout(500)
            await pg.screenshot(path='/home/z/my-project/download/captura_mocap_fase205.png')
            await br.close()
        httpd.shutdown()
    print('pageerrors:', len(errs), errs[:2])
    print('OK captura compuesta')

asyncio.run(main())
