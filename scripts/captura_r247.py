#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""r247 · CAPTURAS de estado para los dos ajustes del dueño:
  1 · MI PERFIL (panela C del lienzo 3696×1400) — avatar/marco pisado por
      el botón rango (wrl:open y 670).
  2 · MAIN (panela L) — el arte actual de la tienda flotante (shop.png
      768×1024 · el puesto con toldo) y su hueco para recolocar el arte
      nuevo modesto alineado con la parte superior de la cartela.
Sin afirmaciones: sólo vuelca PNG a scripts/probe_out/r247_*.png.
"""
import asyncio
import base64
import functools
import http.server
import io
import socketserver
import threading
from pathlib import Path

from PIL import Image

RAIZ = Path(__file__).resolve().parent.parent
PUERTO = 8747
OUT = RAIZ / 'scripts' / 'probe_out'


def sirve():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler,
                                directory=str(RAIZ / 'public'))
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(('127.0.0.1', PUERTO), handler) as httpd:
        httpd.serve_forever()


async def main():
    OUT.mkdir(exist_ok=True)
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

    INIT = """(() => {
      localStorage.setItem('pp_lang', 'es');
      if (localStorage.getItem('pp_perfil_activo') === null) {
        localStorage.setItem('pp_perfil_activo', 'pp1');
      }
    })()"""

    async def lienzo(pg, nombre, cortes, dibuja):
        """Dibuja la página y extrae el menuCanvas SINCRONO (sin hueco para
        que la máquina de estados re-navegue) + recortes escalados."""
        data = await pg.evaluate(
            '() => { const G = window.__PP_GAME; ' + dibuja + ';'
            ' return G.menuCanvas.toDataURL("image/png"); }')
        im = Image.open(io.BytesIO(base64.b64decode(data.split(',', 1)[1])))
        print(f'{nombre}: lienzo {im.size}')
        for (cx, cy, cw, ch, esc, suf) in cortes:
            rec = im.crop((cx, cy, cx + cw, cy + ch))
            rec = rec.resize((int(cw * esc), int(ch * esc)),
                             Image.LANCZOS)
            ruta = OUT / f'r247_{nombre}_{suf}.png'
            rec.save(ruta)
            print(f'  → {ruta.name} {rec.size}')

    async with async_playwright() as pw:
        b = await pw.chromium.launch(args=[
            '--enable-unsafe-swiftshader',
            '--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width': 1280, 'height': 800})
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        await pg.add_init_script(INIT)
        await pg.goto('http://127.0.0.1:8747/game.html',
                      wait_until='domcontentloaded')
        await pg.wait_for_function(
            '() => window.__PP_GAME && window.__PP_VERSION', timeout=60000)
        await pg.wait_for_timeout(1500)

        # calienta el arte shop (async) y los ico_* de MI PERFIL
        await pg.evaluate('() => window.__PP_GAME._shopArte()')
        await pg.wait_for_function(
            '() => window.__PP_GAME._shopImgs &&'
            ' window.__PP_GAME._shopImgs.ok', timeout=30000)
        await pg.evaluate(
            '() => { const G = window.__PP_GAME;'
            ' G.menuPage = "perfil"; G.drawMenu(); }')
        await pg.wait_for_timeout(1200)

        # MAIN (portada del menú) — shop flotante en panela L · captura sync
        await lienzo(pg, 'main', [
            (0, 0, 948, 1400, 0.52, 'L'),
            (948, 0, 1800, 1400, 0.34, 'C'),
        ], 'G.menuPage = "main"; G.drawMenu()')

        # MI PERFIL — avatar/marco + rango + 3 botones (panela C) · sync
        await lienzo(pg, 'perfil', [
            (948, 0, 1800, 1400, 0.46, 'C'),
        ], 'G.menuPage = "perfil"; G.drawMenu()')
        await b.close()
        print('pageerrors:', len(errs), errs[:3])


asyncio.run(main())
