#!/usr/bin/env python3
"""AVT4 · mide la TARJETA VISIBLE dentro de cada imagen de recurso de la
cartela Jugar (1024×512): píxeles claramente visibles (lum>40) por fila y
columna; la tarjeta interior = filas/columnas con >5% de visibles.
El canon es desafio.png (full-bleed, contenido 100%)."""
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
    vis = lum > 40
    filas = vis.sum(axis=1) / 1024
    cols = vis.sum(axis=0) / 512
    ys = np.where(filas > 0.05)[0]
    xs = np.where(cols > 0.05)[0]
    if not len(xs) or not len(ys):
        print(f'{os.path.basename(f)}: sin tarjeta detectable')
        continue
    x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
    print(f'{os.path.basename(f)}: tarjeta ({x0},{y0})-({x1},{y1}) '
          f'{x1 - x0 + 1}x{y1 - y0 + 1} · ratio {(x1 - x0 + 1) / (y1 - y0 + 1):.2f}')
