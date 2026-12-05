#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""AJUS2 · medida fina del sprite del dueño (fondo.png 1234×942) y de la
máscara (mascara.png) + calibración del dorado contra mockup_boton pulsado.
Salida: límites exactos de las 6 filas, disco del icono, color de máscara
y color real del icono pulsado en el mockup (para hornear los _on)."""
from PIL import Image
import numpy as np

RAIZ = '/home/z/my-project/upload/ajustes_extract/'

sp = Image.open(RAIZ + 'fondo.png').convert('RGBA')
a = np.array(sp)
print('sprite', sp.size, sp.mode)

# ── 1 · filas: perfil de alfa por línea (suma de opacidad por y) ──
fila_alfa = (a[:, :, 3] > 8).sum(axis=1)
huecos = fila_alfa < 12          # líneas sin contenido
runs = []
en_run = False
for y, vacio in enumerate(huecos):
    if not vacio and not en_run:
        y0 = y; en_run = True
    elif vacio and en_run:
        runs.append((y0, y - 1)); en_run = False
if en_run:
    runs.append((y0, len(huecos) - 1))
print('runs de filas (y0,y1,alto):', [(r[0], r[1], r[1] - r[0] + 1) for r in runs])

# ── 2 · bbox x de cada fila + disco del icono (x<230) ──
for (y0, y1) in runs:
    banda = a[y0:y1 + 1]
    opaco = banda[:, :, 3] > 8
    xs = np.where(opaco.any(axis=0))[0]
    izq = opaco[:, :230]
    xsi = np.where(izq.any(axis=0))[0]
    ysi = np.where(izq.any(axis=1))[0]
    disco_x = (xsi[0], xsi[-1]) if len(xsi) else None
    disco_y = (int(ysi[0]) + y0, int(ysi[-1]) + y0) if len(ysi) else None
    print(f'fila y{y0}-{y1}: x {xs[0]}..{xs[-1]} · disco x {disco_x} · disco y {disco_y}')

# ── 3 · máscara: canal alfa y color ──
mk = Image.open(RAIZ + 'mascara.png').convert('RGBA')
m = np.array(mk)
print('mascara', mk.size, 'alfa min/max/media:',
      m[:, :, 3].min(), m[:, :, 3].max(), round(m[:, :, 3].mean(), 1))
op = m[:, :, 3] > 8
rgb = m[:, :, :3][op]
print('mascara RGB media opaca:', rgb.mean(axis=0).round(1),
      '· bbox opaca:', np.where(op.any(axis=0))[0][[0, -1]],
      np.where(op.any(axis=1))[0][[0, -1]])

# ── 4 · mockups: diff base vs pulsado → disco dorado real ──
base = np.array(Image.open(RAIZ + 'mockup.jpg').convert('RGB')).astype(int)
puls = np.array(Image.open(RAIZ + 'mockup_boton pulsado.jpg').convert('RGB')).astype(int)
dif = np.abs(base - puls).sum(axis=2) > 60
ys, xs = np.where(dif)
print('píxeles cambiados:', len(xs), '· bbox dif:',
      (xs.min(), xs.max(), ys.min(), ys.max()) if len(xs) else '—')
# cluster por filas (y): separar los grupos de y cambiantes
if len(ys):
    ordn = np.argsort(ys)
    ys2 = ys[ordn]; xs2 = xs[ordn]
    grupos = []
    g0 = ys2[0]; prev = g0
    for yy in ys2[1:]:
        if yy - prev > 20:
            grupos.append((g0, prev)); g0 = yy
        prev = yy
    grupos.append((g0, prev))
    for (gy0, gy1) in grupos:
        sel = (ys >= gy0) & (ys <= gy1)
        print(f'  grupo dif y {gy0}-{gy1}: x {xs[sel].min()}..{xs[sel].max()}')
# color medio del mayor grupo (el disco pulsado)
if len(ys):
    sel = (ys >= grupos[0][0]) & (ys <= grupos[0][1])
    px = puls[ys[sel], xs[sel]]
    print('color medio disco pulsado (mockup):', px.mean(axis=0).round(1))
