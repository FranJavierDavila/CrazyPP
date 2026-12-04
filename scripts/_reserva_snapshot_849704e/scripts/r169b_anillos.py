#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""r169b · aísla el ANILLO del hueco de avatar en el arte actualizado:
runs de trazo brillante en la fila/columna central del círculo."""
from PIL import Image

im = Image.open('/home/z/my-project/upload/marcador.png').convert('RGBA')
px = im.load()

def runs_fila(y, x0, x1, prueba):
    out, run0 = [], None
    for x in range(x0, x1):
        r, g, b, a = px[x, y]
        ok = a > 40 and prueba(r, g, b)
        if ok and run0 is None:
            run0 = x
        elif not ok and run0 is not None:
            out.append((run0, x - 1)); run0 = None
    if run0 is not None:
        out.append((run0, x1 - 1))
    return out

def runs_col(x, y0, y1, prueba):
    out, run0 = [], None
    for y in range(y0, y1):
        r, g, b, a = px[x, y]
        ok = a > 40 and prueba(r, g, b)
        if ok and run0 is None:
            run0 = y
        elif not ok and run0 is not None:
            out.append((run0, y - 1)); run0 = None
    if run0 is not None:
        out.append((run0, y1 - 1))
    return out

azul = lambda r, g, b: b > 160 and b > r + 50 and g > 110
rojo = lambda r, g, b: r > 160 and r > b + 50 and g < 120

print('— AZUL fila y=186 (runs brillantes x 180-560):', runs_fila(186, 180, 560, azul))
print('— AZUL col x=310 (runs y 40-360):', runs_col(310, 40, 360, azul))
print('— ROJO fila y=186 (runs x 1480-1860):', runs_fila(186, 1480, 1860, rojo))
print('— ROJO col x=1700 (runs y 40-360):', runs_col(1700, 40, 360, rojo))

# indicadores de saque (trazos tenues): fila central de cada uno
tenue_azul = lambda r, g, b: b > 90 and b > r + 20
tenue_rojo = lambda r, g, b: r > 90 and r > b + 20
print('— indicador azul y=230 x 620-800:', runs_fila(230, 620, 800, tenue_azul))
print('— indicador rojo y=230 x 1200-1400:', runs_fila(230, 1200, 1400, tenue_rojo))

# reloj: centro vertical exacto por columnas
gris = lambda r, g, b: r > 150 and g > 150 and b > 150 and abs(r - b) < 30
print('— reloj col x=915 runs y 150-330:', runs_col(915, 150, 330, gris))
print('— reloj fila y=222 runs x 860-980:', runs_fila(222, 860, 980, gris))

# banda: interior en x=1000 y x=400 (trapecio: bordes inclinados)
for col in (300, 700, 1000, 1400, 1700):
    ys = [y for y in range(355, 512) if px[col, y][3] > 40]
    print(f'— banda x={col}: y {min(ys)}-{max(ys)}' if ys else f'— banda x={col}: vacía')

# paneles: filas de las líneas horizontales interiores (el brillo del panel)
# fila y=53 ya se sabe; interiores: buscar píxeles claros (líneas) en el azul
claro = lambda r, g, b: r > 190 and g > 190 and b > 190
print('— línea inferior azul y=330..360 en x=600:', runs_col(600, 320, 365, lambda r, g, b: True))
