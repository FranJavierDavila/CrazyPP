#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Mide el mockup correcto.png (fase 218 · cartela FIN enmarcada) y el
poster transparente assets/externos/poster_es_lose.webp para mapear
fracciones al lienzo 1024² del banner FIN."""
import sys
from PIL import Image

MOCK = '/home/z/my-project/upload/correcto.png'
im = Image.open(MOCK).convert('RGBA')
W, H = im.size
print(f'mockup: {W}x{H}')

px = im.load()

def col(x, y):
    r, g, b, a = px[x, y]
    return f'({x},{y}) #{r:02x}{g:02x}{b:02x} a{a}'

# fondo general (esquina interior)
print('fondo:', col(30, 460), col(W - 30, 460), col(W // 2, 40))

# borde: barrido horizontal en y=H//2 buscando el trazo claro
fila = H // 2
for x in range(0, 40):
    r, g, b, a = px[x, fila]
    if r > 90 and b > 150:
        print(f'borde izq en x={x}: #{r:02x}{g:02x}{b:02x}')
        break
for x in range(W - 1, W - 40, -1):
    r, g, b, a = px[x, fila]
    if r > 90 and b > 150:
        print(f'borde dcho en x={x}: #{r:02x}{g:02x}{b:02x}')
        break

# bandas de brillo vertical: media luminancia por fila (detectar la barra
# del marcador, que es más clara que el fondo)
import statistics
print('\n--- filas con brillo medio (paso 8) ---')
for y in range(0, H, 8):
    vals = [px[x, y] for x in range(20, W - 20, 24)]
    lum = statistics.mean((v[0] + v[1] + v[2]) / 3 for v in vals)
    barra = '#' * int(lum / 12)
    print(f'y={y:4d} ({y/H:6.3f}) lum={lum:6.1f} {barra}')

# la barra del marcador: muestrear color dentro (y≈0.71H)
print('\nbarra marcador color:', col(W // 2, int(H * 0.70)), col(int(W * 0.3), int(H * 0.71)))
# premios
print('zona premios:', col(int(W * 0.42), int(H * 0.83)))
# botones
print('botones fila:', col(int(W * 0.2), int(H * 0.945)), col(int(W * 0.8), int(H * 0.945)))

# bbox del texto del marcador (blanco cian dentro de la barra): buscar
# columnas con píxeles muy brillantes en la franja 0.66..0.78
y0, y1 = int(H * 0.655), int(H * 0.78)
xs = []
for x in range(0, W):
    for y in range(y0, y1, 3):
        r, g, b, a = px[x, y]
        if r > 200 and g > 200 and b > 230:
            xs.append(x)
            break
if xs:
    print(f'\nmarcador blanco x: {min(xs)}..{max(xs)}  ({min(xs)/W:.3f}..{max(xs)/W:.3f})')

# poster webp: bbox alfa
try:
    po = Image.open('/home/z/my-project/CrazyPP/public/assets/externos/poster_es_lose.webp').convert('RGBA')
    pw, ph = po.size
    alpha = po.split()[3]
    bbox = alpha.getbbox()
    print(f'\nposter lose: {pw}x{ph} bbox_alfa={bbox}')
    # filas con contenido (paso 32)
    ap = alpha.load()
    rows = []
    for y in range(0, ph, 32):
        n = sum(1 for x in range(0, pw, 16) if ap[x, y] > 30)
        rows.append((y, n))
    print('filas con alfa>30 (y, n):', rows)
except Exception as e:
    print('poster error:', e)
