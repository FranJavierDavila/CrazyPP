#!/usr/bin/env python3
"""r238 · MEDICIÓN de las zonas interactivas de tienda_es.png (3200×2200).
Barridos de color (patrón SHOP2 de la casa):
  · píldora del monedero (arriba-dcha): círculo dorado + píldora navy
  · 3 tarjetas «más vendidos» (banda gris, navy oscuro)
  · botón RECARGAR MONEDAS (dorado)
  · los 8 botones inferiores (marcos azul brillante en la banda baja)
Salida: bboxes en coords del ARTE (3200×2200) listos para el pintor.
"""
from PIL import Image
import numpy as np

IM = Image.open('/home/z/my-project/upload/tienda_es.png').convert('RGB')
W, H = IM.size
A = np.array(IM).astype(int)

def bbox(masc, label):
    ys, xs = np.where(masc)
    if len(xs) == 0:
        print(f'{label}: VACÍO')
        return None
    x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
    print(f'{label}: x {x0}..{x1} (w {x1-x0+1}) · y {y0}..{y1} (h {y1-y0+1})')
    return (x0, y0, x1, y1)

# 1 · MONEDERO: píldora navy oscura arriba-dcha (y<300, x>2500)
reg = A[0:320, 2400:3200]
navy = (reg[:, :, 2] > 90) & (reg[:, :, 2] < 190) & (reg[:, :, 0] < 60) & (reg[:, :, 1] < 90)
b = np.zeros((H, W), bool); b[0:320, 2400:3200] = navy
bbox(b, 'monedero-navy')

# círculo dorado del monedero
oro = (reg[:, :, 0] > 190) & (reg[:, :, 1] > 140) & (reg[:, :, 2] < 110)
b2 = np.zeros((H, W), bool); b2[0:320, 2400:3200] = oro
bbox(b2, 'monedero-oro(circulo)')

# 2 · BANDA GRIS (donde viven tarjetas y RECARGAR): filas mayoritariamente gris claro
fila_gris = ((np.abs(A[:, :, 0] - A[:, :, 1]) < 14) &
             (np.abs(A[:, :, 1] - A[:, :, 2]) < 14) &
             (A[:, :, 0] > 120) & (A[:, :, 0] < 215)).mean(axis=1)
bandas = [y for y in range(H) if fila_gris[y] > 0.45]
print('banda gris filas:', (min(bandas), max(bandas)) if bandas else '—')

# 3 · TARJETAS navy oscuras dentro de la banda gris (y 500..1000)
reg3 = A[500:1000, 0:2520]
navy3 = (reg3[:, :, 0] < 40) & (reg3[:, :, 1] < 70) & (reg3[:, :, 2] > 95) & (reg3[:, :, 2] < 190)
b3 = np.zeros((H, W), bool); b3[500:1000, 0:2520] = navy3
ys3, xs3 = np.where(b3)
if len(xs3):
    # separar por columnas: huecos > 40 px
    cols = np.zeros(W, bool); cols[xs3] = True
    runs, ini = [], None
    for x in range(W):
        if cols[x] and ini is None: ini = x
        if (not cols[x]) and ini is not None:
            if x - ini > 120: runs.append((ini, x - 1))
            ini = None
    if ini is not None: runs.append((ini, W - 1))
    print('tarjetas: columnas', runs)
    for i, (c0, c1) in enumerate(runs):
        sub = b3[:, c0:c1 + 1]
        yy = np.where(sub.any(axis=1))[0]
        print(f'  tarjeta{i+1}: x {c0}..{c1} (w {c1-c0+1}) · y {yy.min()}..{yy.max()} (h {yy.max()-yy.min()+1})')

# 4 · RECARGAR (dorado grande, x>2500, y 500..1000)
reg4 = A[500:1000, 2520:3200]
oro4 = (reg4[:, :, 0] > 185) & (reg4[:, :, 1] > 130) & (reg4[:, :, 2] < 110)
b4 = np.zeros((H, W), bool); b4[500:1000, 2520:3200] = oro4
bbox(b4, 'recargar')

# 5 · BOTONES INFERIORES: banda y>1650, marcos azul brillante
reg5 = A[1650:2200, :]
azul5 = (reg5[:, :, 2] > 190) & (reg5[:, :, 1] > 110) & (reg5[:, :, 0] < 110)
b5 = np.zeros((H, W), bool); b5[1650:2200, :] = azul5
ys5, xs5 = np.where(b5)
if len(xs5):
    cols5 = np.zeros(W, bool); cols5[xs5] = True
    runs5, ini = [], None
    for x in range(W):
        if cols5[x] and ini is None: ini = x
        if (not cols5[x]) and ini is not None:
            if x - ini > 60: runs5.append((ini, x - 1))
            ini = None
    if ini is not None: runs5.append((ini, W - 1))
    print('botones azules: columnas', len(runs5))
    for i, (c0, c1) in enumerate(runs5):
        sub = b5[:, c0:c1 + 1]
        yy = np.where(sub.any(axis=1))[0]
        print(f'  btn{i+1}: x {c0}..{c1} (w {c1-c0+1}) · y {1650+yy.min()}..{1650+yy.max()} (h {yy.max()-yy.min()+1})')

# 6 · fondo banda inferior (gris oscuro) para saber el alto del bloque
fila6 = ((np.abs(A[1700:, :, 0] - A[1700:, :, 1]) < 12) &
         (np.abs(A[1700:, :, 1] - A[1700:, :, 2]) < 12) &
         (A[1700:, :, 0] > 100) & (A[1700:, :, 0] < 200)).mean(axis=1)
b6 = [y for y in range(1700, H) if fila6[y - 1700] > 0.4]
print('banda baja gris filas:', (min(b6), max(b6)) if b6 else '—')

# 7 · cabecera oscura superior (para Volver / título)
fila7 = ((A[:420, :, 0] < 90) & (A[:420, :, 1] < 110) & (A[:420, :, 2] > 60) &
         (A[:420, :, 2] < 200)).mean(axis=1)
b7 = [y for y in range(420) if fila7[y] > 0.5]
print('cabecera navy filas:', (min(b7), max(b7)) if b7 else '—')
