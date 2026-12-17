#!/usr/bin/env python3
"""AVT4 · mide el CONTENIDO visible de las imágenes de recurso de la
cartela Jugar (1024×512): bbox de píxeles no-negros y % de llenado.
El encargo del dueño: la imagen del RETO DEL DÍA (desafio.png) es
full-bleed y las demás traen la ilustración inset con márgenes — hay que
unificarlas al tamaño de contenido de la del Reto."""
import glob
import os

import numpy as np
from PIL import Image

for f in sorted(glob.glob('public/assets/ui/UI_Default/Jugar/*.png')):
    im = Image.open(f)
    if im.size != (1024, 512):
        continue
    a = np.asarray(im.convert('RGB')).astype(int)
    lum = 0.299 * a[..., 0] + 0.587 * a[..., 1] + 0.114 * a[..., 2]
    contenido = lum > 14
    ys, xs = np.where(contenido)
    if not len(xs):
        print(f'{os.path.basename(f)}: VACÍA')
        continue
    x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
    bw, bh = x1 - x0 + 1, y1 - y0 + 1
    print(f'{os.path.basename(f)}: contenido {bw}x{bh} bbox ({x0},{y0})-'
          f'({x1},{y1}) · ancho {bw / 1024:.0%} · alto {bh / 512:.0%}')
