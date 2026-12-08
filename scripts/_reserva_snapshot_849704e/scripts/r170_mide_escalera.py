#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""r170 · mide el arte de la escalera: para CADA carrera (open):
centros/radios de los 3 huecos de avatar horneados (bloques oscuros con
aro brillante en el panel derecho), y del close: el candado (píxeles
ámbar) y la zona libre del panel del nombre."""
from PIL import Image

CARRERAS = ['bronce', 'plata', 'oro', 'diamante', 'Leyenda']


def huecos_avatar(im):
    """3 blobs oscuros (silueta+interior) en x 950-1520, y 10-200."""
    px = im.load()
    col = []
    for x in range(950, 1520):
        n = 0
        for y in range(10, 200):
            r, g, b, a = px[x, y]
            if a > 40 and r + g + b < 230:
                n += 1
        col.append(n)
    # clusters de columnas con presencia oscura
    clus, cur = [], None
    for i, n in enumerate(col):
        if n > 6 and cur is None:
            cur = [950 + i, 950 + i]
        elif n > 6:
            cur[1] = 950 + i
        elif cur is not None and 950 + i - cur[1] > 12:
            clus.append(cur); cur = None
    if cur is not None:
        clus.append(cur)
    clus = [c for c in clus if c[1] - c[0] > 40][:4]
    out = []
    for c in clus:
        cx = (c[0] + c[1]) / 2
        ys = [y for y in range(10, 200) for x in (c[0], (c[0] + c[1]) // 2, c[1])
              if px[x, y][3] > 40 and sum(px[x, y][:3]) < 230]
        out.append({'x0': c[0], 'x1': c[1], 'cx': cx,
                    'w': c[1] - c[0], 'cy': (min(ys) + max(ys)) / 2,
                    'h': max(ys) - min(ys)})
    return out


def candado(im):
    px = im.load()
    xs, ys = [], []
    for x in range(1700, 2048):
        for y in range(0, 256):
            r, g, b, a = px[x, y]
            if a > 60 and r > 150 and 90 < g < 210 and b < 110 and r > b + 90:
                xs.append(x); ys.append(y)
    if not xs:
        return None
    return (min(xs), min(ys), max(xs), max(ys),
            (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2)


def panel_nombre(im):
    """bbox del área clara del panel izquierdo (x 180-950)."""
    px = im.load()
    xs, ys = [], []
    for x in range(180, 960):
        for y in range(30, 230):
            r, g, b, a = px[x, y]
            if a > 40 and r + g + b > 330:
                xs.append(x); ys.append(y)
    return (min(xs), min(ys), max(xs), max(ys)) if xs else None


for c in CARRERAS:
    im_o = Image.open(f'tmp_escalera/Carrera_{c}_open.png').convert('RGBA')
    im_c = Image.open(f'tmp_escalera/Carrera_{c}_close.png').convert('RGBA')
    h = huecos_avatar(im_o)
    k = candado(im_c)
    p = panel_nombre(im_o)
    print(f'== {c}: huecos {[(round(x["cx"]), round(x["cy"]), x["w"], x["h"]) for x in h]}')
    print(f'   candado {k}')
    print(f'   panel nombre {p}')
