#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Diagnóstico XR1: ¿la página muere SOLA a los ~15 s en este sandbox (infra
SwiftShader) o la mata el check D del arnés? Sonda mínima: boot + evaluación
por segundo de un marcapasos, sin tocar las palancas. Salida por segundo."""
import socketserver
import threading
import time

import http.server
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
PUBLICO = RAIZ / 'public'
PUERTO = 8977


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=str(PUBLICO), **kw)

    def log_message(self, *a):
        pass


def main():
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(('127.0.0.1', PUERTO), Handler) as httpd:
        threading.Thread(target=httpd.serve_forever, daemon=True).start()
        time.sleep(0.4)

        import asyncio
        from playwright.async_api import async_playwright

        async def cuerpo():
            async with async_playwright() as p:
                b = await p.chromium.launch(args=['--enable-unsafe-swiftshader',
                                                  '--disable-dev-shm-usage'])
                pg = await b.new_page(viewport={'width': 1280, 'height': 800})
                muertes = []
                pg.on('crash', lambda *a: muertes.append('EVENTO crash'))
                pg.on('pageerror', lambda e: print('· pageerror:', str(e)[:120]))
                await pg.goto('http://127.0.0.1:%d/game.html' % PUERTO,
                              wait_until='domcontentloaded')
                t0 = time.time()
                try:
                    await pg.wait_for_function(
                        "() => window.__PP_PERF && window.__PP_PERF.g",
                        timeout=60000)
                    print(f'· boot OK a los {time.time()-t0:.1f} s')
                except Exception as e:
                    print(f'· boot FALLÓ a los {time.time()-t0:.1f} s: {str(e)[:100]}')
                    return
                # marcapasos: 1 evaluate/segundo durante 25 s
                for i in range(25):
                    await pg.wait_for_timeout(1000)
                    try:
                        v = await pg.evaluate(
                            "() => (window.__PP_XR_TUNE ? 'XR1 vivo' : 'sin XR1')"
                            " + ' · perf.g=' + String(!!(window.__PP_PERF && window.__PP_PERF.g))")
                        print(f'· t+{i+1:2d} s · {v}')
                    except Exception as e:
                        print(f'· t+{i+1:2d} s · CONTEXTO MUERTO: '
                              f'{str(e).splitlines()[0][:90]}')
                        print('· eventos crash:', muertes or 'ninguno registrado')
                        return
                print('· 25 s sin muerte — la página sola sobrevive')
                await b.close()

        asyncio.run(cuerpo())


if __name__ == '__main__':
    main()
