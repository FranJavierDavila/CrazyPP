#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""r174 · medidas finas del arte del entrenamiento (es el MISMO arte que
r173 — los defectos del perímetro eran del recorte, no del PNG):
1 · la línea azul inclinada del panel: y exacto en la franja central
    (donde cruza el texto FUERA) para subir los textos centrales.
2 · baseline y altura del «Total» horneado → alinear el número.
3 · hueco libre bajo la placa (modo) y bajo las estrellas (precisión)."""
import numpy as np
from PIL import Image

im = Image.open('/home/z/my-project/upload/marcador_entrenamiento.png')
a = np.asarray(im.convert('RGBA')).astype(int)
H, W = a.shape[:2]

# 1 · línea azul inclinada: azul brillante saturado (cian/neón), por filas
#     en la franja central del panel (x 700-1400)
azul = (a[..., 2] > 190) & (a[..., 1] > 150) & (a[..., 0] < 130) & \
       (a[..., 3] > 200)
print('línea azul — filas con píxeles en x 700-1400:')
for y in range(300, 1000):
    n = int(azul[y, 700:1400].sum())
    if n > 40:
        xs = np.where(azul[y, 700:1400])[0]
        print('  y %d · n %d · x %d-%d' %
              (y, n, 700 + xs.min(), 700 + xs.max()))

# 2 · «Total» horneado: blanco en x 1560-1740, y 800-920
lum = 0.299 * a[..., 0] + 0.587 * a[..., 1] + 0.114 * a[..., 2]
blanco = (lum > 225) & (a[..., 3] > 200)
m = np.zeros((H, W), bool)
m[800:920, 1560:1745] = blanco[800:920, 1560:1745]
ys, xs = np.where(m)
print('«Total»: x %d-%d · y %d-%d · baseline ≈ %d · alto %d' %
      (xs.min(), xs.max(), ys.min(), ys.max(), ys.max(),
       ys.max() - ys.min()))
# distribución por filas para separar el texto del bisel blanco
for y in range(ys.min(), ys.max() + 1, 6):
    print('   fila %d · %d px' % (y, int(m[y].sum())))

# 3 · moneda centro exacto (oro sólido)
oro = (a[..., 0] > 180) & (a[..., 1] > 125) & (a[..., 2] < 135) & \
      (a[..., 3] > 200)
m = np.zeros((H, W), bool)
m[780:920, 130:290] = oro[780:920, 130:290]
ys, xs = np.where(m)
print('moneda: centro (%d, %d) · r ≈ %d' %
      (int(xs.mean()), int(ys.mean()),
       (xs.max() - xs.min()) // 2))

# 4 · estrellas: centros
m = np.zeros((H, W), bool)
m[140:270, 1500:1950] = oro[140:270, 1500:1950]
colsum = m.sum(axis=0)
runs, inrun = [], False
for x in range(1500, 1950):
    if colsum[x] > 2 and not inrun:
        x0, inrun = x, True
    elif colsum[x] <= 2 and inrun:
        runs.append((x0, x)); inrun = False
if inrun:
    runs.append((x0, 1950))
for x0, x1 in runs:
    if x1 - x0 > 20:
        mm = m[:, x0:x1]
        yy, xx = np.where(mm)
        print('estrella: centro (%d, %d) · ancho %d' %
              (x0 + int(xx.mean()), int(yy.mean()), x1 - x0))

# 5 · hueco bajo la placa: la placa azul sólida acaba en…
azulplaca = (a[..., 2] > 140) & (a[..., 2] > a[..., 0] + 30) & \
            (a[..., 3] > 200)
for y in range(240, 420):
    n = int(azulplaca[y, 150:900].sum())
    if n < 80:
        print('placa termina ≈ y %d' % y)
        break
# estrellas acaban en…
mm = m[140:270, 1500:1950]
yy2 = np.where(mm.any(axis=1))[0]
print('estrellas y %d-%d' % (140 + yy2.min(), 140 + yy2.max()))
