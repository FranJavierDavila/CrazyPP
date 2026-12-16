#!/usr/bin/env python3
"""Mide la geometría de los mockups de AJUSTES (cartela nueva).

Produce: bandas verticales de contenido (botones/volver), bbox horizontal de
cada banda y conversion a fracciones de cartela (panel 2.22x1.36 m, aspecto
1672x1024 del mockup).
"""
from PIL import Image
import numpy as np
import sys

UP = 'upload/ajustes_extract/'
W_REF, H_REF = 1672.0, 1024.0   # tamaño de ambos mockups
PANEL_W, PANEL_H = 2.22, 1.36   # cartela de la casa (misma que CHMP)


def bandas(nombre, umbral=70, min_px=60):
    im = Image.open(UP + nombre).convert('RGB')
    a = np.array(im).astype(int)
    H, W, _ = a.shape
    print('==', nombre, W, 'x', H, ' fondo esquina:', a[5, 5].tolist())
    lum = a.mean(axis=2)
    cont = lum > umbral
    rows = cont.sum(axis=1)
    ys = np.where(rows > min_px)[0]
    if not len(ys):
        print('   (vacío)')
        return
    runs = []
    start = ys[0]; prev = ys[0]
    for y in ys[1:]:
        if y - prev > 4:
            runs.append((start, prev)); start = y
        prev = y
    runs.append((start, prev))
    for i, r in enumerate(runs):
        band = cont[r[0]:r[1] + 1]
        cols = band.sum(axis=0)
        xs = np.where(cols > 2)[0]
        if not len(xs):
            print(f'   banda{i}: y {r[0]}..{r[1]} (sin columnas)')
            continue
        y0, y1 = r
        cx = (xs[0] + xs[-1]) / 2
        cy = (y0 + y1) / 2
        print(f'   banda{i}: y {y0}..{y1} (h={y1-y0+1})  x {xs[0]}..{xs[-1]} '
              f'(w={xs[-1]-xs[0]+1})  centro=({cx:.0f},{cy:.0f})')
    return runs


def frac(px_x, px_y):
    """Convierte px de mockup → metros dentro del panel centrado en el origen."""
    x = (px_x / W_REF - 0.5) * PANEL_W
    y = (0.5 - px_y / H_REF) * PANEL_H
    return round(x, 3), round(y, 3)


if __name__ == '__main__':
    bandas('mockup.jpg')
    print()
    bandas('mockup_boton pulsado.jpg')
    print()
    print('referencias en metros (panel 2.22x1.36 centrado):')
    for etiqueta, (px, py) in {
        'volver centro': (118, 54),
        'btn1 centro': (865, 145),
        'btn3 centro': (865, 442),
        'btns izquierda (icono)': (348, 145),
        'btns derecha (fin barra)': (1452, 145),
    }.items():
        print(f'   {etiqueta}: {frac(px, py)}')
