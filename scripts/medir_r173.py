#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""r173 · mido los ANCLAJES del nuevo arte marcador_entrenamiento.png
(2048×1024) y de la referencia de maquetación del dueño (1545×814,
mockup con textos de muestra) para mapear cada texto a su hueco:
plate PRO TRAINING · estrellas · Precisión · número gigante ·
RACHA·META · estado (FUERA) · moneda · Total."""
from PIL import Image
import numpy as np


def maskas(im):
    a = np.asarray(im.convert('RGBA')).astype(int)
    lum = 0.299 * a[..., 0] + 0.587 * a[..., 1] + 0.114 * a[..., 2]
    opaco = a[..., 3] > 200
    return a, lum, opaco, {
        'blanco': (lum > 225) & opaco,
        'oro': (a[..., 0] > 180) & (a[..., 1] > 125) & (a[..., 2] < 135)
        & opaco,
        'gris': (np.abs(a[..., 0] - 150) < 62) & (np.abs(a[..., 1] - 175)
          < 62) & (np.abs(a[..., 2] - 200) < 58) & opaco,
        'rojo': (a[..., 0] > 185) & (a[..., 1] < 135) & (a[..., 2] < 145)
        & opaco,
    }


def caja(masks, zona, tipo):
    x0, y0, x1, y1 = zona
    m = masks[tipo] if isinstance(tipo, str) else tipo
    mm = np.zeros(m.shape, bool)
    mm[y0:y1, x0:x1] = m[y0:y1, x0:x1]
    ys, xs = np.where(mm)
    if not len(xs):
        return None
    return (int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max()),
            len(xs))


print('== ARTE nuevo 2048×1024 ==')
a, lum, opaco, masks = maskas(Image.open(
    'upload/marcador_entrenamiento.png'))
art = {
    'plate_blanco': caja(masks, (100, 80, 1150, 290), 'blanco'),
    'estrellas': caja(masks, (1350, 90, 2048, 330), 'oro'),
    'moneda': caja(masks, (80, 680, 560, 1015), 'oro'),
    'total': caja(masks, (1450, 770, 2048, 1010), 'blanco'),
}
for k, v in art.items():
    print(' ', k, v)
# cuerpo del panel: columnas/filas con alpha ~opaco sostenido (>90% alto)
alto_op = (a[..., 3] > 240).mean(axis=0)
ancho_op = (a[..., 3] > 240).mean(axis=1)
cols = np.where(alto_op > 0.55)[0]
rows = np.where(ancho_op > 0.55)[0]
print('  cuerpo x', int(cols.min()), '-', int(cols.max()),
      '· y', int(rows.min()), '-', int(rows.max()))

print('== REFERENCIA 1545×814 ==')
a2, lum2, op2, masks2 = maskas(Image.open(
    'upload/pasted_image_1795984206308.png'))
ref = {
    'plate_blanco': caja(masks2, (100, 80, 1150, 240), 'blanco'),
    'modo': caja(masks2, (130, 205, 760, 300), 'blanco'),
    'estrellas': caja(masks2, (1200, 120, 1545, 235), 'oro'),
    'precision': caja(masks2, (1150, 215, 1545, 305), 'blanco'),
    'bignum': caja(masks2, (480, 300, 1180, 515), 'blanco'),
    'rachameta': caja(masks2, (550, 505, 1060, 600), 'gris'),
    'fuera': caja(masks2, (600, 585, 1000, 695), 'rojo'),
    'total': caja(masks2, (1300, 670, 1545, 770), 'blanco'),
}
for k, v in ref.items():
    print(' ', k, v)
alto_op2 = (a2[..., 3] > 240).mean(axis=0)
ancho_op2 = (a2[..., 3] > 240).mean(axis=1)
cols2 = np.where(alto_op2 > 0.55)[0]
rows2 = np.where(ancho_op2 > 0.55)[0]
print('  cuerpo x', int(cols2.min()), '-', int(cols2.max()),
      '· y', int(rows2.min()), '-', int(rows2.max()))
