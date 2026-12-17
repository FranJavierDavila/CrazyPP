#!/usr/bin/env python3
"""Medición v2 de la captura: bordes de cartas (plateado), fondo, flechas,
volver, banner de título — todo en px reales (1665x1027)."""
from PIL import Image

IM = '/home/z/my-project/upload/pasted_image_1796375701455.png'
im = Image.open(IM).convert('RGB')
W, H = im.size
px = im.load()

def br(x, y):
    r, g, b = px[x, y]
    return 0.299*r + 0.587*g + 0.114*b

def es_plateado(x, y):
    r, g, b = px[x, y]
    return br(x, y) > 130 and abs(r-g) < 30 and abs(g-b) < 30 and abs(r-b) < 35

# ── carta central: columna central x=832
print('== CARTA CENTRAL (col x=832) ==')
ys = [y for y in range(80, H-60) if es_plateado(832, y)]
print(' plateados x=832:', ys[:6], '...', ys[-6:] if len(ys) > 6 else '')
print('== fila y=513 ==')
xs = [x for x in range(80, W-80) if es_plateado(x, 513)]
# agrupo en runs
def runs(seq):
    if not seq: return []
    out, s, p = [], seq[0], seq[0]
    for v in seq[1:]:
        if v - p > 6:
            out.append((s, p)); s = v
        p = v
    out.append((s, p))
    return out
print(' runs plateados fila 513:', runs(xs))

# carta central vertical: columna 832 evitando el arte (borde = primeras y últimas)
ysc = [y for y in range(80, H-60) if br(832, y) > 120]
print(' brillo>120 x=832 primeros/últimos:', ysc[:8], ysc[-8:])

# clown card: columnas a través del centro estimado
print('\n== CARTA IZQUIERDA ==')
for xc in (300, 340, 380):
    ys = [y for y in range(80, H-60) if br(xc, y) > 110]
    print(f' col x={xc} brillo>110 y-extremos:', (ys[0], ys[-1]) if ys else None,
          ' n=', len(ys))
for yy in (250, 380, 513, 650):
    xs = [x for x in range(60, 560) if br(x, yy) > 110]
    r = runs(xs)
    print(f' fila y={yy} runs x 60..560:', r[:8])

print('\n== CARTA DERECHA ==')
for xc in (1200, 1260, 1300):
    ys = [y for y in range(80, H-60) if br(xc, y) > 110]
    print(f' col x={xc} brillo>110 y-extremos:', (ys[0], ys[-1]) if ys else None,
          ' n=', len(ys))
for yy in (250, 380, 513, 650):
    xs = [x for x in range(1060, W-60) if br(x, yy) > 110]
    r = runs(xs)
    print(f' fila y={yy} runs x 1060..{W-60}:', r[:8])

# ── fondo del panel: rejilla de puntos limpios
print('\n== FONDO (muestras limpias) ==')
puntos = [(300, 130), (500, 130), (1150, 130), (1350, 130), (200, 900),
          (450, 990), (1250, 990), (1450, 900), (200, 300), (1450, 300),
          (60, 700), (1600, 700), (832, 950), (60, 100), (1600, 100)]
for p in puntos:
    print(f'  {p}: {px[p[0], p[1]]}')

# ── flechas: amarillo con umbral amplio, clusters por x
print('\n== FLECHAS ==')
ay = []
for y in range(0, H):
    for x in range(0, W):
        r, g, b = px[x, y]
        if r > 180 and g > 130 and b < 130 and r-b > 80:
            ay.append((x, y))
lx = [x for x, y in ay if x < W//2]
rx = [x for x, y in ay if x >= W//2]
if lx:
    ly = [y for x, y in ay if x < W//2]
    print(f' izq: x {min(lx)}..{max(lx)}  y {min(ly)}..{max(ly)}')
if rx:
    ry = [y for x, y in ay if x >= W//2]
    print(f' der: x {min(rx)}..{max(rx)}  y {min(ry)}..{max(ry)}')

# ── volver: no-fondo en (0..300, 0..120)
print('\n== VOLVER ==')
fnd = px[260, 110]
def dif(a, b):
    return abs(a[0]-b[0]) + abs(a[1]-b[1]) + abs(a[2]-b[2])
vx, vy = [], []
for y in range(0, 130):
    for x in range(0, 300):
        if dif(px[x, y], fnd) > 70:
            vx.append(x); vy.append(y)
print(f' bbox x {min(vx)}..{max(vx)}  y {min(vy)}..{max(vy)}')

# ── banner título: azul claro brillante en la zona baja
print('\n== BANNER TÍTULO (zona baja) ==')
tx, ty = [], []
for y in range(780, H-40):
    for x in range(200, 1450):
        r, g, b = px[x, y]
        if b > 170 and b-r > 60 and g > 80:
            tx.append(x); ty.append(y)
print(f' bbox x {min(tx)}..{max(tx)}  y {min(ty)}..{max(ty)}')

# ── borde del panel: grosor del trazo claro
print('\n== TRAZO DEL PERÍMETRO ==')
for yy in (513, 200, 800):
    seg = [x for x in range(0, 40) if br(x, yy) > 100]
    print(f' fila {yy}: x claros 0..40:', seg)
for xx in (400, 832, 1300):
    seg = [y for y in range(0, 40) if br(xx, y) > 100]
    print(f' col {xx}: y claros 0..40:', seg)
