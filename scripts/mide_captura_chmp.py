#!/usr/bin/env python3
"""Mide las proporciones de la captura del dueño (selección 2D) para la
cartela de campeonatos: panel, borde, carta central, cartas laterales,
flechas, volver, copa y banner de título."""
from PIL import Image
import sys

IM = '/home/z/my-project/upload/pasted_image_1796375701455.png'
im = Image.open(IM).convert('RGB')
W, H = im.size
px = im.load()
print(f'tamaño captura: {W}x{H}  aspect {W/H:.3f}')

def br(x, y):
    r, g, b = px[x, y]
    return 0.299*r + 0.587*g + 0.114*b

# 1) borde del panel: barrido de brillo en la fila media y columna media
ym = H // 2
fila = [br(x, ym) for x in range(W)]
print('\n-- fila media: brillo en los primeros/últimos 40 px (pasos 4)')
print('  izq :', ' '.join(f'{x}:{fila[x]:.0f}' for x in range(0, 44, 4)))
print('  der :', ' '.join(f'{x}:{fila[x]:.0f}' for x in range(W-44, W, 4)))
xm = W // 2
col = [br(xm, y) for y in range(H)]
print('  top :', ' '.join(f'{y}:{col[y]:.0f}' for y in range(0, 44, 4)))
print('  bot :', ' '.join(f'{y}:{col[y]:.0f}' for y in range(H-44, H, 4)))

# color del borde vs fondo
print('  color borde izq (x2..10):', [px[x, ym] for x in (2, 5, 8)])
print('  color fondo (x40):', px[40, ym], ' (x120):', px[120, ym])

# 2) carta central: borde plateado brillante — busco transiciones de brillo
#    en la fila ym (y=272) entre x=200..700
print('\n-- fila ym: transiciones brillo>140 en x 180..720')
tr = []
for x in range(180, 720):
    if fila[x] > 140 and fila[x-1] <= 140:
        tr.append(x)
print('  subidas brillo>140:', tr)

# 3) cartas laterales: clown (izq) y cowboy (der) — bordes plateados
print('  transiciones x 60..320:', [x for x in range(60, 320)
      if fila[x] > 110 and fila[x-1] <= 110])
print('  transiciones x 560..880:', [x for x in range(560, 880)
      if fila[x] > 110 and fila[x-1] <= 110])

# 4) flechas: amarillo vivo (r>200,g>160,b<90) en columnas
def es_amarillo(x, y):
    r, g, b = px[x, y]
    return r > 200 and g > 150 and b < 100
ys = [y for y in range(0, H) if es_amarillo(42, y)]
xs = [x for x in range(0, W) if es_amarillo(x, 262)]
print('\n-- flecha izq: col x=42 y-range', (min(ys), max(ys)) if ys else None,
      ' fila y=262 x-range', (min(xs), max(xs)) if xs else None)
ys2 = [y for y in range(0, H) if es_amarillo(W-42, y)]
xs2 = [x for x in range(W//2, W) if es_amarillo(x, 262)]
print('   flecha der: col x=W-42 y-range', (min(ys2), max(ys2)) if ys2 else None,
      ' fila y=262 x-range', (min(xs2), max(xs2)) if xs2 else None)

# 5) volver: botón verde/pala roja arriba-izquierda — busco no-fondo
#    en el rectángulo (0..200, 0..70)
print('\n-- volver: scan de "no fondo" en (0..220, 0..70)')
back = px[30, 60]
def dif(a, b):
    return abs(a[0]-b[0]) + abs(a[1]-b[1]) + abs(a[2]-b[2])
vxs, vys = [], []
for y in range(0, 70):
    for x in range(0, 220):
        if dif(px[x, y], back) > 60:
            vxs.append(x); vys.append(y)
if vxs:
    print(f'   bbox x {min(vxs)}..{max(vxs)}  y {min(vys)}..{max(vys)}')

# 6) copa: dorado (r>190,g>130,b<110) arriba centro
def es_oro(x, y):
    r, g, b = px[x, y]
    return r > 185 and g > 120 and b < 115
ox, oy = [], []
for y in range(0, 110):
    for x in range(W//2-250, W//2+250):
        if es_oro(x, y):
            ox.append(x); oy.append(y)
if ox:
    print(f'-- copa oro: bbox x {min(ox)}..{max(ox)}  y {min(oy)}..{max(oy)}')

# 7) cinta azul brillante bajo/tras la copa: azul vivo (b>200, r<110)
def es_azulvivo(x, y):
    r, g, b = px[x, y]
    return b > 190 and r < 120 and g < 170
bx, by = [], []
for y in range(0, 120):
    for x in range(W//2-350, W//2+350):
        if es_azulvivo(x, y):
            bx.append(x); by.append(y)
if bx:
    print(f'-- cinta azul: bbox x {min(bx)}..{max(bx)}  y {min(by)}..{max(by)}')

# 8) banner título abajo: azul claro brillante en y 440..530
tx, ty = [], []
for y in range(430, 545):
    for x in range(150, 740):
        if es_azulvivo(x, y):
            tx.append(x); ty.append(y)
if tx:
    print(f'-- banner título: bbox x {min(tx)}..{max(tx)}  y {min(ty)}..{max(ty)}')

# 9) carta central vertical: columna xm — transiciones brillo
print('\n-- col xm: transiciones brillo>140 en y 60..540')
try_ = []
for y in range(60, 540):
    if col[y] > 140 and col[y-1] <= 140:
        try_.append(y)
print('  subidas:', try_)

# 10) niveles de las cartas del borde (izq x 0..30 y der x W-30..W)
print('\n-- color borde extremo izq (x 0..20, y 272):', [px[x, 272] for x in range(0, 21, 5)])
print('   color extremo der (x W-20..W, y 272):', [px[x, 272] for x in range(W-20, W, 5)])

# 11) opacidades relativas: brillo medio de cada zona de carta
def zona(x0, x1, y0, y1):
    s = n = 0
    for y in range(y0, y1, 3):
        for x in range(x0, x1, 3):
            s += br(x, y); n += 1
    return s/n
print('\n-- brillo medio: fondo', f'{zona(30, 80, 300, 340):.0f}',
      ' carta izq', f'{zona(110, 280, 150, 400):.0f}',
      ' carta centro', f'{zona(320, 540, 150, 400):.0f}',
      ' carta der', f'{zona(600, 770, 150, 400):.0f}',
      ' extremo der', f'{zona(W-60, W-15, 150, 400):.0f}',
      ' extremo izq', f'{zona(15, 60, 150, 400):.0f}')
