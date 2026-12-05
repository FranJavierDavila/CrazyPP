#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""fase 232 · exporta el ARTE REAL de las dos placas (texOn/texOff) desde
las CanvasTexture vivas del juego — inspección visual del busto de la
voz y del altavoz de la música en sus dos estados."""
import asyncio
import functools
import http.server
import socketserver
import threading
import base64
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
SAL = RAIZ / 'scripts' / 'probe_out'
SAL.mkdir(exist_ok=True)
PUERTO = 3136


def sirve():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler,
                                directory=str(RAIZ / 'public'))
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(('127.0.0.1', PUERTO), handler) as httpd:
        httpd.serve_forever()


async def main():
    hilo = threading.Thread(target=sirve, daemon=True)
    hilo.start()
    import socket as _s
    import time as _t
    for _ in range(30):
        try:
            _s.create_connection(('127.0.0.1', PUERTO), 0.3).close()
            break
        except OSError:
            _t.sleep(0.2)
    from playwright.async_api import async_playwright
    async with async_playwright() as p:
        b = await p.chromium.launch(args=[
            '--enable-unsafe-swiftshader',
            '--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width': 800, 'height': 600})
        await pg.add_init_script("localStorage.setItem('pp_lang','es');")
        await pg.goto(f'http://127.0.0.1:{PUERTO}/game.html',
                      wait_until='domcontentloaded')
        await pg.wait_for_function(
            '() => window.__PP_GAME && window.__PP_VERSION', timeout=60000)
        await pg.wait_for_timeout(1500)
        # partir cada textura en 4 cuadrantes para burlar el tope del evaluate
        parts = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const saca = (tex, si) => {
            const cv = tex.image;
            const c2 = document.createElement('canvas');
            c2.width = cv.width / 2; c2.height = cv.height / 2;
            const cx = (si % 2) * c2.width, cy = (si > 1) * c2.height;
            c2.getContext('2d').drawImage(cv, -cx, -cy);
            return c2.toDataURL('image/png');
          };
          return {
            vozOn: [0, 1, 2, 3].map((si) => saca(g._vozPartida.texOn, si)),
            vozOff: [0, 1, 2, 3].map((si) => saca(g._vozPartida.texOff, si)),
            musOn: [0, 1, 2, 3].map((si) => saca(g._musPartida.texOn, si)),
            musOff: [0, 1, 2, 3].map((si) => saca(g._musPartida.texOff, si)),
          };
        }""")

        def junta(nombre, cuadros):
            import io
            from PIL import Image
            imgs = [Image.open(io.BytesIO(base64.b64decode(q.split(',')[1])))
                    for q in cuadros]
            mitad = imgs[0].width
            full = Image.new('RGBA', (mitad * 2, mitad * 2))
            full.paste(imgs[0], (0, 0))
            full.paste(imgs[1], (mitad, 0))
            full.paste(imgs[2], (0, mitad))
            full.paste(imgs[3], (mitad, mitad))
            gran = full.resize((512, 512), Image.LANCZOS)
            # fondo contrastado para ver el alfa
            fondo = Image.new('RGB', (512, 512), (46, 54, 68))
            fondo.paste(gran, (0, 0), gran)
            fondo.save(SAL / f'arte_{nombre}.png')
            print('arte_' + nombre + '.png', full.size)

        junta('voz_on', parts['vozOn'])
        junta('voz_off', parts['vozOff'])
        junta('mus_on', parts['musOn'])
        junta('mus_off', parts['musOff'])
        await b.close()


if __name__ == '__main__':
    asyncio.run(main())
