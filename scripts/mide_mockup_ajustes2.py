#!/usr/bin/env python3
"""Medición fina de la rejilla de botones en mockup.jpg de AJUSTES.

Busca filas de fondo navy puro (huecos) en la zona de la barra
(x 450..1400) para delimitar los 6 botones y calcular el período.
"""
from PIL import Image
import numpy as np

im = Image.open('upload/ajustes_extract/mockup.jpg').convert('RGB')
a = np.array(im).astype(int)
H, W, _ = a.shape
zona = a[:, 450:1400, :]
lum = zona.mean(axis=2)

# fila "vacía" = sin ningún píxel brillante (el navy de fondo es ~20)
filas_vacias = (lum > 45).sum(axis=1) == 0
ys = np.where(~filas_vacias)[0]
runs = []
start = ys[0]; prev = ys[0]
for y in ys[1:]:
    if y - prev > 1:
        runs.append((start, prev)); start = y
    prev = y
runs.append((start, prev))
print('bandas de contenido en zona barra (y0,y1,h,centro):')
for r in runs:
    print(f'   {r[0]}..{r[1]} h={r[1]-r[0]+1} centro={(r[0]+r[1])/2:.1f}')
if len(runs) >= 6:
    centros = [(r[0] + r[1]) / 2 for r in runs[-6:]]
    print('centros últimos 6:', [round(c, 1) for c in centros])
    pasos = [round(centros[i + 1] - centros[i], 1) for i in range(len(centros) - 1)]
    print('pasos:', pasos)

# también: bbox horizontal exacto de la fila 1 (banda con más contenido)
# y del icono (x 280..460)
print()
print('bbox horizontal fila a fila (umbral lum>45):')
for r in runs[-6:]:
    banda = a[r[0]:r[1] + 1]
    lb = banda.mean(axis=2)
    cols = (lb > 45).sum(axis=0)
    xs = np.where(cols > 2)[0]
    print(f'   y {r[0]}..{r[1]}: x {xs[0]}..{xs[-1]}')
    # icono: densidad en x 280..500
    ico = cols[280:500]
    xi = np.where(ico > (r[1] - r[0]) * 0.3)[0]
    if len(xi):
        print(f'      icono x {280 + xi[0]}..{280 + xi[-1]}')
