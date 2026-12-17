#!/usr/bin/env python3
"""Medición final: perfiles de columna para bordes verticales de las
cartas + escaneos limpios de banner, botón play, 'i', flechas y volver."""
from PIL import Image

IM = '/home/z/my-project/upload/pasted_image_1796375701455.png'
im = Image.open(IM).convert('RGB')
W, H = im.size
px = im.load()

def br(x, y):
    r, g, b = px[x, y]
    return 0.299*r + 0.587*g + 0.114*b

# 1) bordes verticales de la carta central: columnas con muchos píxeles claros
print('== columnas claras (y 200..750) x 480..1260 ==')
cols = []
for x in range(480, 1260):
    n = sum(1 for y in range(200, 750, 2) if br(x, y) > 115)
    if n > 200:
        cols.append((x, n))
print(' ', cols)

# 2) bordes verticales de las cartas laterales (y 220..800)
print('== columnas claras laterales ==')
izq = [(x, n) for x in range(100, 560)
       for n in [sum(1 for y in range(220, 800, 2) if br(x, y) > 115)] if n > 170]
print('  izq:', izq)
der = [(x, n) for x in range(1060, 1620)
       for n in [sum(1 for y in range(220, 800, 2) if br(x, y) > 115)] if n > 170]
print('  der:', der)

# 3) banner: filas con mucha azules vivas
print('== banner (filas azules) ==')
for y in range(880, 1027, 4):
    n = sum(1 for x in range(400, 1260, 4) if px[x, y][2] > 150 and
            px[x, y][2]-px[x, y][0] > 50)
    if n > 30:
        print(f'  y={y} n={n}')
# límites x del banner en su fila central
ysb = None
for y in range(880, 1027):
    n = sum(1 for x in range(400, 1260, 4) if px[x, y][2] > 150 and
            px[x, y][2]-px[x, y][0] > 50)
    if n > 40:
        ysb = y; break
if ysb:
    xs = [x for x in range(300, 1400) if px[x, ysb][2] > 150 and
          px[x, ysb][2]-px[x, ysb][0] > 50]
    print(f'  fila {ysb}: x {min(xs)}..{max(xs)}')

# 4) botón play (círculo azul con triángulo blanco) dentro de la carta:
#    azules vivas en x 700..960, y 700..900
print('== botón play ==')
bx, by = [], []
for y in range(700, 910):
    for x in range(700, 970):
        r, g, b = px[x, y]
        if b > 190 and b-r > 60 and g > 100:
            bx.append(x); by.append(y)
if bx:
    print(f'  bbox x {min(bx)}..{max(bx)}  y {min(by)}..{max(by)}')

# 5) botón 'i' (círculo azul arriba derecha de la carta)
print("== botón 'i' ==")
ix, iy = [], []
for y in range(60, 260):
    for x in range(950, 1200):
        r, g, b = px[x, y]
        if b > 190 and b-r > 60 and g > 100:
            ix.append(x); iy.append(y)
if ix:
    print(f'  bbox x {min(ix)}..{max(ix)}  y {min(iy)}..{max(iy)}')

# 6) flechas: amarillo Y azul del borde, en franjas y 350..620
print('== flechas (franja limpia) ==')
for lado, x0, x1 in (('L', 0, 220), ('R', 1440, 1665)):
    ax, ay = [], []
    for y in range(330, 640):
        for x in range(x0, x1):
            r, g, b = px[x, y]
            amar = r > 180 and g > 130 and b < 130 and r-b > 70
            azul = b > 170 and b-r > 60
            if amar or azul:
                ax.append(x); ay.append(y)
    if ax:
        print(f'  {lado}: x {min(ax)}..{max(ax)}  y {min(ay)}..{max(ay)}')

# 7) volver: no-fondo en x 12..320, y 12..120 (sin el trazo del panel)
print('== volver ==')
vx, vy = [], []
fnd = (0, 6, 46)
for y in range(14, 120):
    for x in range(14, 320):
        r, g, b = px[x, y]
        if abs(r-fnd[0]) + abs(g-fnd[1]) + abs(b-fnd[2]) > 70:
            vx.append(x); vy.append(y)
if vx:
    print(f'  bbox x {min(vx)}..{max(vx)}  y {min(vy)}..{max(vy)}')

# 8) clown card: ¿se ve su borde derecho en algún hueco? filas claras x 500..560
print('== hueco clown->central (x 500..560, y 220..800) ==')
for x in range(500, 565, 5):
    n = sum(1 for y in range(220, 800, 2) if br(x, y) > 115)
    print(f'  x={x} n={n}')
