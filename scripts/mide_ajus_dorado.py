#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""AJUS2b · disco dorado real: filtro DORADO (R-B alto) base vs pulsado +
perfil de columnas del sprite para clavar el centro/radio del icono."""
from PIL import Image
import numpy as np

RAIZ = '/home/z/my-project/upload/ajustes_extract/'

base = np.array(Image.open(RAIZ + 'mockup.jpg').convert('RGB')).astype(int)
puls = np.array(Image.open(RAIZ + 'mockup_boton pulsado.jpg').convert('RGB')).astype(int)

def dorado(im):
    return (im[:, :, 0] - im[:, :, 2] > 50) & (im[:, :, 0] > 130)

db, dp = dorado(base), dorado(puls)
nuevo = dp & ~db
ys, xs = np.where(nuevo)
print('píxeles NUEVOS dorados:', len(xs))
if len(xs):
    # cluster por y
    ordn = np.argsort(ys)
    ys2 = ys[ordn]
    grupos = []
    g0 = ys2[0]; prev = g0
    for yy in ys2[1:]:
        if yy - prev > 25:
            grupos.append((g0, prev)); g0 = yy
        prev = yy
    grupos.append((g0, prev))
    for (gy0, gy1) in grupos:
        sel = (ys >= gy0) & (ys <= gy1)
        gx0, gx1 = xs[sel].min(), xs[sel].max()
        cx = (int(gx0) + int(gx1)) / 2
        cy = (gy0 + gy1) / 2
        px = puls[ys[sel], xs[sel]]
        print(f'  disco y {gy0}-{gy1} (h {gy1-gy0}) · x {gx0}-{gx1} (w {gx1-gx0}) '
              f'· centro ({cx:.0f},{cy:.0f}) · RGB medio {px.mean(axis=0).round(0)}')

# ── disco del SPRITE: perfil de columnas (conteo opaco) en fila 1 (y 0..148) ──
sp = np.array(Image.open(RAIZ + 'fondo.png').convert('RGBA'))
fila = sp[0:149]
opaco = fila[:, :, 3] > 8
cont = opaco.sum(axis=0)
# imprimir cada 8 columnas para ver la silueta
print('perfil columnas fila 1 (x:conteo):')
print('  ' + ' '.join(f'{x}:{cont[x]}' for x in range(0, 300, 10)))
# bounding del disco: columnas con conteo > 120 (casi columna llena)
lleno = np.where(cont > 125)[0]
print('columnas >125 px de alto:', lleno.min(), '..', lleno.max() if len(lleno) else '—')

# fila 3 (altavoz, la del mockup pulsado): y 318..465
fila3 = sp[318:467]
op3 = fila3[:, :, 3] > 8
c3 = op3.sum(axis=0)
ll3 = np.where(c3 > 125)[0]
print('fila 3 columnas >125:', ll3.min(), '..', ll3.max())
