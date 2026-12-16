#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""r174 · preparación: (1) extrae am.zip (avatares b0-b23 + marcos
m1-m20 del dueño) a un directorio de trabajo; (2) mide el arte del
marcador de entrenamiento — línea azul decorativa y recorte interior
para dejar fuera el halo del perímetro; (3) monta un contact-sheet de
los 44 recursos para bautizar el catálogo."""
import os
import zipfile

from PIL import Image, ImageDraw

RAIZ = '/home/z/my-project'
ZIP = os.path.join(RAIZ, 'upload/am.zip')
TMP = os.path.join(RAIZ, 'tmp_am')
os.makedirs(TMP, exist_ok=True)

with zipfile.ZipFile(ZIP) as z:
    z.extractall(TMP)
av = sorted((f for f in os.listdir(os.path.join(TMP, 'AVATARES'))
             if f.endswith('.png')),
            key=lambda s: int(s[1:-4]))
mc = sorted((f for f in os.listdir(os.path.join(TMP, 'MARCOS'))
             if f.endswith('.png')),
            key=lambda s: int(s[1:-4]))
print('avatares:', len(av), av[0], '…', av[-1])
print('marcos:', len(mc), mc[0], '…', mc[-1])

# tamaños de muestra
for f in (av[0], av[-1], mc[0], mc[-1]):
    d = ('AVATARES' if f.startswith('b') else 'MARCOS')
    im = Image.open(os.path.join(TMP, d, f))
    print('  ', f, im.size, im.mode,
          'bbox', im.convert('RGBA').getchannel('A').getbbox())

# ---------- contact sheet 6 columnas ----------
fichas = [('AVATARES/' + f, f) for f in av] + \
         [('MARCOS/' + f, f) for f in mc]
TH = 150
cols = 6
rows = (len(fichas) + cols - 1) // cols
sheet = Image.new('RGB', (cols * (TH + 10) + 10,
                          rows * (TH + 26) + 10), (28, 34, 44))
dr = ImageDraw.Draw(sheet)
for i, (ruta, nombre) in enumerate(fichas):
    im = Image.open(os.path.join(TMP, ruta)).convert('RGBA')
    im.thumbnail((TH, TH))
    x = 10 + (i % cols) * (TH + 10)
    y = 10 + (i // cols) * (TH + 26)
    sheet.paste(im, (x + (TH - im.size[0]) // 2,
                     y + (TH - im.size[1]) // 2), im)
    dr.text((x + TH // 2 - 18, y + TH + 4), nombre[:-4], fill=(240, 240, 240))
sal = os.path.join(RAIZ, 'tmp_am', 'contact_sheet.jpg')
sheet.save(sal, quality=85)
print('sheet:', sal, sheet.size)

# ---------- arte del entrenamiento: línea azul + recorte interior ----------
im = Image.open(os.path.join(RAIZ, 'upload/marcador_entrenamiento.png'))
a = __import__('numpy').asarray(im.convert('RGBA')).astype(int)
# línea azul: filas con muchos píxeles azul brillante en el panel central
azul = (a[..., 2] > 200) & (a[..., 0] < 120) & (a[..., 1] > 120) & \
       (a[..., 3] > 200)
filas = azul[:, 400:1600].sum(axis=1)
cands = [(y, int(filas[y])) for y in range(300, 900) if filas[y] > 500]
print('filas azul brillante (y, px):', cands[:12])
# recorte interior: alpha sostenido por filas/columnas con umbral alto
op = (a[..., 3] > 240)
fil = op.mean(axis=1)
col = op.mean(axis=0)
ys = [i for i, v in enumerate(fil) if v > 0.80]
xs = [i for i, v in enumerate(col) if v > 0.80]
print('cuerpo 80%%: x %d-%d · y %d-%d' %
      (xs[0], xs[-1], ys[0], ys[-1]))
ys9 = [i for i, v in enumerate(fil) if v > 0.90]
xs9 = [i for i, v in enumerate(col) if v > 0.90]
print('cuerpo 90%%: x %d-%d · y %d-%d' %
      (xs9[0], xs9[-1], ys9[0], ys9[-1]))
