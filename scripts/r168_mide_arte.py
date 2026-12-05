#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""r168 · mide la geometría de marcador.png (2048×512) para maquetar el
marcador nuevo: bounding boxes de los 3 paneles (alfa), los huecos
cuadrados de avatar (zona oscura interior) y la banda de mensajes."""
from PIL import Image

im = Image.open('/home/z/my-project/upload/marcador.png').convert('RGBA')
W, H = im.size
px = im.load()


def bbox(x0, x1, y0, y1):
    mnx, mny, mxx, mxy = 10**9, 10**9, -1, -1
    for y in range(y0, y1):
        for x in range(x0, x1):
            if px[x, y][3] > 40:
                if x < mnx: mnx = x
                if x > mxx: mxx = x
                if y < mny: mny = y
                if y > mxy: mxy = y
    return (mnx, mny, mxx, mxy)


print('todo:', bbox(0, W, 0, H))
print('panel azul:', bbox(0, 780, 0, 360))
print('panel centro:', bbox(782, 1180, 0, 360))
print('panel rojo:', bbox(1182, W, 0, 360))
print('banda mensajes:', bbox(0, W, 360, H))

# hueco de avatar del panel azul: busca el cuadrado oscuro interior —
# escanea la fila y=190 (centro vertical del panel) buscando luminancia baja
# sostenida tras el borde brillante
import colorsys
def escaneo(y):
    runs = []
    run0 = None
    for x in range(150, 1900):
        r, g, b, a = px[x, y]
        lum = 0.2126 * r + 0.7152 * g + 0.0722 * b
        oscuro = a > 40 and lum < 60
        if oscuro and run0 is None:
            run0 = x
        elif not oscuro and run0 is not None:
            if x - run0 > 60:
                runs.append((run0, x))
            run0 = None
    return runs

for yy in (120, 190, 260):
    print('oscur@ y=%d:' % yy, escaneo(yy))

# círculos pequeños (indicadores de saque): alfa parcial/line-art dentro
# de los paneles — busco píxeles de trazo claro aislados en x 650-780 (azul)
# y 1230-1360 (rojo), y 180-280
def trazos(x0, x1, y0, y1):
    minx, miny, maxx, maxy = 10**9, 10**9, -1, -1
    for y in range(y0, y1):
        for x in range(x0, x1):
            r, g, b, a = px[x, y]
            lum = 0.2126 * r + 0.7152 * g + 0.0722 * b
            if a > 60 and lum > 90:
                minx = min(minx, x); maxx = max(maxx, x)
                miny = min(miny, y); maxy = max(maxy, y)
    return (minx, miny, maxx, maxy)

print('círculo azul (zona 640-790/180-290):', trazos(640, 790, 180, 290))
print('círculo rojo (zona 1230-1380/180-290):', trazos(1230, 1380, 180, 290))
print('cronómetro centro (zona 850-990/180-300):', trazos(850, 990, 180, 300))
