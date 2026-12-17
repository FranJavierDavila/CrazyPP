#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""r247 · MEDICIÓN de la alineación superior de la shop con la cartela:
  1 · sesión fake-VR (la Main artística pinta) → vuelca el menuCanvas.
  2 · barrido de píxeles:
      a · borde SUPERIOR de la cartela C (marco claro sobre fondo) en la
          rodaja C (x 948..2748) → su altura física (panela 1,60 m).
      b · borde superior del icono shop (rodaja L, arte 591×512) → altura
          física (panela 1,20 m).
  3 · calcula el SH.y que IGUALA ambas alturas físicas (top del icono =
      top de la cartela) y lo imprime.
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
PUERTO = 8749
OUT = RAIZ / 'scripts' / 'probe_out'
FAKE = RAIZ / 'scripts' / 'xr_fake_session.js'

ALTO = 1400
ALTO_C = 1.60
ALTO_L = 1.20


def sirve():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler,
                                directory=str(RAIZ / 'public'))
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(('127.0.0.1', PUERTO), handler) as httpd:
        httpd.serve_forever()


def altura_L(y):
    """metros sobre el centro de la panela L para un y del lienzo."""
    return ALTO_L / 2 - (y / ALTO) * ALTO_L


def altura_C(y):
    return ALTO_C / 2 - (y / ALTO) * ALTO_C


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

    async with async_playwright() as pw:
        b = await pw.chromium.launch(args=[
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
        await pg.evaluate('() => window.__PP_GAME._shopArte()')
        await pg.wait_for_function(
            '() => window.__PP_GAME.menuOpen &&'
            ' window.__PP_GAME._shopImgs && window.__PP_GAME._shopImgs.ok',
            timeout=90000)
        await pg.wait_for_timeout(2500)
        est = await pg.evaluate(
            '() => ({ page: window.__PP_GAME.menuPage,'
            ' modo: !!window.__PP_GAME._uiModoVals &&'
            ' !!window.__PP_GAME._uiModoVals.Main,'
            ' malla: !!window.__PP_GAME._shopMallaP })')
        print('estado:', est)
        data = await pg.evaluate(
            '() => window.__PP_GAME.menuCanvas.toDataURL("image/png")')
        im = Image.open(io.BytesIO(base64.b64decode(data.split(',', 1)[1])))
        OUT.mkdir(exist_ok=True)
        im.save(OUT / 'r247_main_vr_canvas.png')
        print('lienzo', im.size, '→ r247_main_vr_canvas.png')
        await b.close()

    px = im.load()
    W, H = im.size

    # a · borde superior de la CARTELA C: barrido vertical por la columna
    # central de la rodaja C (x≈1848) — el marco de la cartela es más claro
    # que el fondo; buscamos el primer píxel brillante sostenido.
    def brillo(p):
        return p[0] + p[1] + p[2]

    col = 1848
    filas = []
    for y in range(0, 400):
        filas.append(brillo(px[col, y]))
    # el marco del tablero = salto sostenido de brillo respecto al fondo
    # oscuro del vestíbulo (fondo.png). Umbral: percentil dinámico.
    base = sorted(filas)[len(filas) // 10]      # fondo oscuro
    yb = None
    for y in range(4, 396):
        if all(brillo(px[col, yy]) > base + 40 for yy in (y, y + 2, y + 4)):
            yb = y
            break
    print(f'C · columna {col}: fondo={base} · borde superior del tablero '
          f'en y={yb} (altura física {altura_C(yb):+.3f} m)')

    # b · borde superior del ICONO shop en la rodaja L: el arte nuevo es un
    # icono azul claro sobre el fondo oscuro; barrido por su columna central
    # (x = SH.x + w/2 = 274+215 = 489) buscando brillo sostenido.
    colL = 489
    filasL = [brillo(px[colL, y]) for y in range(0, 700)]
    baseL = sorted(filasL)[len(filasL) // 10]
    ys = None
    for y in range(4, 696):
        if all(brillo(px[colL, yy]) > baseL + 40 for yy in (y, y + 2, y + 4)):
            ys = y
            break
    print(f'L · columna {colL}: fondo={baseL} · top del icono en y={ys} '
          f'(altura física {altura_L(ys):+.3f} m)')

    # c · SH.y que iguala alturas: top del icono a la MISMA altura física
    # que el borde superior del tablero C.
    if yb and ys is not None:
        h_obj = altura_C(yb)
        # altura_L(y) = ALTO_L/2 - (y/ALTO)*ALTO_L  →  y = (ALTO_L/2 - h)*ALTO/ALTO_L
        y_eq = int(round((ALTO_L / 2 - h_obj) * ALTO / ALTO_L))
        print(f'→ alinear top del icono con el tablero C: SH.y = {y_eq} '
              f'(actual 236 · desplazamiento {y_eq - 236:+d})')
    # d · también: top de la RODAJA L (y=0) para referencia
    print(f'ref · top físico rodaja L: {altura_L(0):+.3f} m · '
          f'top físico tablero C en su propio borde y=0: {altura_C(0):+.3f} m')


asyncio.run(main())
