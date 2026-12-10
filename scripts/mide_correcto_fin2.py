#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Refinado: borde, barra del marcador, premios y botones de correcto.png."""
from PIL import Image

im = Image.open('/home/z/my-project/upload/correcto.png').convert('RGBA')
W, H = im.size
px = im.load()

# 1) borde: barrer la fila y=460 y columna x=W//2 buscando píxeles más
#    brillantes que el fondo #00062e
def brillo(p):
    return p[0] + p[1] + p[2]

print('== borde fila y=460 (primeros 24 px) ==')
for x in range(0, 24):
    p = px[x, 460]
    if brillo(p) > brillo((0, 6, 46, 255)) + 60:
        print(f'  x={x} #{p[0]:02x}{p[1]:02x}{p[2]:02x}')
print('== borde columna x=511 (primeros 24 px) ==')
for y in range(0, 24):
    p = px[511, y]
    if brillo(p) > brillo((0, 6, 46, 255)) + 60:
        print(f'  y={y} #{p[0]:02x}{p[1]:02x}{p[2]:02x}')

# 2) barra del marcador: fill en 12 puntos sin texto
print('== barra fill (puntos sin texto) ==')
for (x, y) in [(60, 700), (250, 690), (450, 745), (700, 690), (900, 700),
               (960, 730), (60, 680), (960, 680)]:
    p = px[x, y]
    print(f'  ({x},{y}) #{p[0]:02x}{p[1]:02x}{p[2]:02x}')

# 3) rango vertical EXACTO de la barra: buscar el trazo del borde (fila con
#    brillo alto constante)
print('== filas con borde claro (y, media rgb en x 100..900) ==')
import statistics
for y in range(640, 800):
    vals = [px[x, y] for x in range(100, 900, 40)]
    m = statistics.mean(v[2] for v in vals)   # canal azul
    r = statistics.mean(v[0] for v in vals)
    if m > 100 and r > 50:
        print(f'  y={y} r={r:.0f} b={m:.0f}')

# 4) premios: bbox de píxeles blancos en franja y 800..920
xs, ys = [], []
for y in range(800, 925):
    for x in range(0, W):
        p = px[x, y]
        if p[0] > 220 and p[1] > 220 and p[2] > 220:
            xs.append(x)
            ys.append(y)
if xs:
    print(f'== premios blancos x {min(xs)}..{max(xs)} y {min(ys)}..{max(ys)}')
    # separar en dos grupos por x
    xs.sort()
    gap = None
    for i in range(1, len(xs)):
        if xs[i] - xs[i - 1] > 40:
            gap = (xs[i - 1], xs[i])
    print('   hueco entre textos:', gap)

# 5) score "3 - 1": bbox de blancos en y 680..770 centro
xs2 = []
for y in range(680, 770):
    for x in range(380, 660):
        p = px[x, y]
        if p[0] > 220 and p[1] > 220 and p[2] > 220:
            xs2.append((x, y))
if xs2:
    bx = [a for a, b in xs2]
    by = [b for a, b in xs2]
    print(f'== score centro x {min(bx)}..{max(bx)} y {min(by)}..{max(by)} '
          f'(alto {max(by)-min(by)})')

# 6) banderas: bbox de saturación roja/amarilla en la franja de la barra
rojos = []
for y in range(660, 780):
    for x in range(0, W):
        p = px[x, y]
        if p[0] > 140 and p[1] < 90 and p[2] < 90:
            rojos.append((x, y))
if rojos:
    bx = [a for a, b in rojos]
    by = [b for a, b in rojos]
    print(f'== píxeles rojos (banderas) x {min(bx)}..{max(bx)} y {min(by)}..{max(by)}')

# 7) botones: rango vertical por color azul brillante del botón izq
print('== botones: fila azul #003f7d en x=204 ==')
ys3 = [y for y in range(900, H) if px[204, y][2] > 90 and px[204, y][0] < 90]
if ys3:
    print(f'   botón azul y {min(ys3)}..{max(ys3)}')
# x-range de los 3 botones: fila y=967 buscar no-fondo
runs = []
en = None
for x in range(0, W):
    p = px[x, 967]
    ifo = brillo(p) > brillo((0, 6, 46, 255)) + 50
    if ifo and en is None:
        en = x
    elif not ifo and en is not None:
        if x - en > 60:
            runs.append((en, x))
        en = None
if en is not None:
    runs.append((en, W))
print('   botones x runs:', runs)
