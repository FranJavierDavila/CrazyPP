#!/usr/bin/env python3
"""AVT4 · UNIFICA el tamaño de las imágenes de recurso de la cartela Jugar
(encargo del dueño: la del RETO DEL DÍA, desafio.png, es opaca y llena el
lienzo 1024×512 entero; las demás traen la tarjeta inset con MÁRGENES
TRANSPARENTES — en el juego se ven más pequeñas sobre el fondo oscuro).

Método por fichero: bbox del contenido OPACO (alfa>40), recortar y
reescalar CUBRIENDO 1024×512 (recorte centrado del exceso, sin deformar);
los restos transparentes (esquinas redondeadas) se rellenan por extensión
del borde y el alfa se cierra a 255 → full-bleed como el canon. Los
originales se RESERVAN en scripts/_reserva_recurso_originales/."""
import glob
import os
import shutil

import numpy as np
from PIL import Image

RAIZ = '/home/z/my-project'
DIR = os.path.join(RAIZ, 'public/assets/ui/UI_Default/Jugar')
RESERVA = os.path.join(RAIZ, 'scripts/_reserva_recurso_originales')

objetivos = ['jugar', 'entrenamiento', 'supervivencia', 'escalera',
             'tutorial']
ficheros = []
for base in objetivos:
    for variante in ['', '_en']:
        f = os.path.join(DIR, f'{base}{variante}.png')
        if os.path.exists(f):
            ficheros.append(f)


def inpaint(arr):
    """Rellena píxeles con alfa<255 extendiendo el color opaco más próximo
    (primero horizontal, luego vertical) y cierra el alfa a 255."""
    alfa = arr[..., 3]
    huecos = alfa < 255
    if not huecos.any():
        return arr
    rgb = arr[..., :3].copy()
    for y in range(arr.shape[0]):
        fila = huecos[y]
        if fila.any():
            opacos = np.where(~fila)[0]
            if len(opacos):
                idx = np.searchsorted(opacos, np.where(fila)[0])
                idx = np.clip(idx, 0, len(opacos) - 1)
                rgb[y, np.where(fila)[0]] = rgb[y, opacos[idx]]
    huecos = huecos & (np.asarray(rgb).sum(axis=2) == 0)  # columnas sin opacos
    for x in range(arr.shape[1]):
        col = huecos[:, x] & (arr[:, x, 3] < 255)
        if col.any():
            opacos = np.where(arr[:, x, 3] >= 255)[0]
            if len(opacos):
                idx = np.clip(np.searchsorted(opacos, np.where(col)[0]),
                              0, len(opacos) - 1)
                rgb[np.where(col)[0], x] = rgb[opacos[idx], x]
    arr = np.dstack([rgb, np.full(arr.shape[:2], 255, dtype=np.uint8)])
    return arr


for f in ficheros:
    nombre = os.path.basename(f)
    im = Image.open(f).convert('RGBA')
    a = np.asarray(im)
    alfa = a[..., 3]
    ys, xs = np.where(alfa > 40)
    x0, x1, y0, y1 = int(xs.min()), int(xs.max()), int(ys.min()), int(ys.max())
    bw, bh = x1 - x0 + 1, y1 - y0 + 1
    opaco = int((alfa == 255).sum())
    if bw >= 1014 and bh >= 502 and opaco >= 1024 * 512 * 0.999:
        print(f'{nombre}: ya full-bleed opaco — sin cambios')
        continue
    os.makedirs(RESERVA, exist_ok=True)
    shutil.copy2(f, os.path.join(RESERVA, nombre))
    contenido = im.crop((x0, y0, x1 + 1, y1 + 1))
    escala = max(1024 / bw, 512 / bh)
    nw, nh = round(bw * escala), round(bh * escala)
    estirada = np.asarray(contenido.resize((nw, nh), Image.LANCZOS)).copy()
    ox, oy = (nw - 1024) // 2, (nh - 512) // 2
    final = estirada[oy:oy + 512, ox:ox + 1024]
    final = inpaint(final)
    Image.fromarray(final).save(f)
    print(f'{nombre}: tarjeta opaca {bw}x{bh} ({opaco / 1024 / 512:.0%} del '
          f'lienzo) bbox ({x0},{y0})-({x1},{y1}) → cover 1024×512 full-bleed')

print(f'\nprocesados: {len(ficheros)} ficheros (canon desafio intacto)')
