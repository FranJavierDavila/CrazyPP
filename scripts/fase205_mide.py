#!/usr/bin/env python3
"""FASE 205 · TIENDA — medición de bandas del arte del dueño.

Clasifica cada fila de tienda_es.png por color de fondo (negro / amarillo /
gris) y reporta las bandas contiguas + los rects de los elementos (paneles
azules, botón RECARGAR, banner TIENDA, caja de monedas, fila de 8 botones).
La salida guía la composición 2600×1400 (scripts/fase205_assets.py).
"""
from PIL import Image
import sys

ART = '/home/z/my-project/upload/tienda_es.png'
im = Image.open(ART).convert('RGB')
W, H = im.size
px = im.load()


def fila(y):
    """Clase de la fila por muestreo de bordes y centro."""
    muestras = [px[x, y] for x in (4, 30, W // 2, W - 30, W - 4)]
    negro = sum(1 for r, g, b in muestras if r < 40 and g < 40 and b < 40)
    amar = sum(1 for r, g, b in muestras if r > 200 and g > 150 and b < 110)
    gris = sum(1 for r, g, b in muestras if 165 < r < 225 and 165 < g < 225
               and 165 < b < 225)
    if amar >= 2:
        return 'amarillo'
    if gris >= 3:
        return 'gris'
    if negro >= 3:
        return 'negro'
    return 'mixta'


bandas = []
cur = None
for y in range(H):
    k = fila(y)
    if cur and cur[0] == k:
        cur[2] = y
    else:
        if cur:
            bandas.append(cur)
        cur = [k, y, y]
bandas.append(cur)
print(f'— bandas de {ART} ({W}×{H}) —')
for k, y0, y1 in bandas:
    if y1 - y0 >= 2:
        print(f'  {k:9s} y {y0:5d}..{y1:5d}  (h {y1 - y0 + 1})')

# — elementos: escaneo por franjas —
def cols_clase(y0, y1, test, min_run=40):
    """Runs horizontales de columnas cuyo color medio en [y0,y1] pasa test."""
    runs, run0 = [], None
    for x in range(W):
        m = [px[x, y] for y in range(y0, y1 + 1, max(1, (y1 - y0) // 12))]
        r = sum(p[0] for p in m) / len(m)
        g = sum(p[1] for p in m) / len(m)
        b = sum(p[2] for p in m) / len(m)
        ok = test(r, g, b)
        if ok and run0 is None:
            run0 = x
        if not ok and run0 is None:
            continue
        if not ok:
            if x - run0 >= min_run:
                runs.append((run0, x - 1))
            run0 = None
    if run0 is not None and W - run0 >= min_run:
        runs.append((run0, W - 1))
    return runs


azul = lambda r, g, b: b > 60 and b > r + 20 and g < 120 and r < 90
oro = lambda r, g, b: r > 170 and g > 110 and b < 110
fila_tienda = None
for k, y0, y1 in bandas:
    if k == 'negro' and y0 < 200 and y1 - y0 > 100:
        fila_tienda = (y0, y1)
if fila_tienda:
    print('— banner TIENDA (azul en banda negra superior) —')
    print('  ', cols_clase(fila_tienda[0] + 20, fila_tienda[1] - 20, azul, 60))
    print('— caja monedas (azul en tercio derecho) —')
    runs = cols_clase(fila_tienda[0] + 10, fila_tienda[1] - 10, azul, 30)
    print('  todos:', runs)
    print('  dcha :', [r for r in runs if r[0] > W * 0.6])
for k, y0, y1 in bandas:
    if k == 'gris' and y1 - y0 > 200:
        mid = (y0 + y1) // 2
        print(f'— banda gris y {y0}..{y1}: franjas azul/oro en fila {mid} —')
        print('  azul:', cols_clase(mid - 30, mid + 30, azul, 60))
        print('  oro :', cols_clase(mid - 30, mid + 30, oro, 60))
sys.exit(0)
