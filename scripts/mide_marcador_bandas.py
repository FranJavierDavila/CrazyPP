#!/usr/bin/env python3
"""AVT4c · medidas de maquetación del arte nuevo del marcador:
banda central (SET + reloj), banda de malla inferior (mensajes),
circulitos de saque, y superposición visual del anillo ajustado.
Genera /tmp/render/overlay_circulo.png (rejilla 20px + círculo candidato)."""
import numpy as np
from PIL import Image, ImageDraw

im = Image.open('upload/marcador.png').convert('RGBA')
a = np.asarray(im).astype(int)
H, W = a.shape[:2]
sol = a[..., 3] > 200
lum = 0.299 * a[..., 0] + 0.587 * a[..., 1] + 0.114 * a[..., 2]
sat = a[..., :3].max(axis=2) - a[..., :3].min(axis=2)

# ── banda central (trapecio oscuro): en la fila del reloj, columnas con
#    alfa sólido y Color OSCURO (lum<90) entre las placas
oscur = sol & (lum < 90)
fila = oscur[211, :]
tramo = np.where(fila[600:1500])[0]
print(f'banda central en y=211: x {600 + tramo.min()}..{600 + tramo.max()} · centro {(600 + tramo.min() + 600 + tramo.max()) / 2:.1f}')
filas = [oscur[yy, 600:1500] for yy in range(41, 466, 10)]
ancho = [(yy, 600 + np.where(f)[0].min(), 600 + np.where(f)[0].max()) for yy, f in zip(range(41, 466, 10), filas) if f.any()]
print(f'  banda central y-extensión: {ancho[0][0]}..{ancho[-1][0]} · tramo superior {ancho[0][1:]} · inferior {ancho[-1][1:]}')

# ── reloj: píxeles grises/blancos del icono (trazo claro no saturado) en la banda
gris = sol & (sat < 60) & (lum > 120)
zona = np.zeros_like(gris); zona[60:300, 820:1100] = True
g = gris & zona
bys, bxs = np.where(g)
print(f'reloj bbox: x {bxs.min()}..{bxs.max()} · y {bys.min()}..{bys.max()} · centro ({(bxs.min()+bxs.max())//2},{(bys.min()+bys.max())//2})')

# ── banda de malla inferior: extensión completa
malla = sol & (np.arange(H)[:, None] > 340)
ys2, xs2 = np.where(malla)
print(f'banda malla: x {xs2.min()}..{xs2.max()} · y {ys2.min()}..{ys2.max()} · centro y {(ys2.min()+ys2.max())/2:.1f}')

# ── circulitos de saque: anillos pequeños (r 12..26) en las placas
trazo = (sat > 60) & (lum > 90) & (a[..., 3] > 200)
mejores = []
for cy in range(180, 280, 2):
    for cx in list(range(640, 820, 2)) + list(range(1200, 1380, 2)):
        cnt = 0
        for r in range(10, 28, 2):
            for i in range(0, 360, 30):
                ang = np.radians(i)
                x, y = int(cx + r * np.cos(ang)), int(cy + r * np.sin(ang))
                if trazo[y, x]:
                    cnt += 1
        mejores.append((cnt, cx, cy))
mejores.sort(reverse=True)
vistos = []
for cnt, cx, cy in mejores:
    if all((cx - vx) ** 2 + (cy - vy) ** 2 > 40 ** 2 for vx, vy in vistos):
        vistos.append((cx, cy))
        if len(vistos) <= 4:
            print(f'circulito de saque candidato: ({cx},{cy}) · {cnt} hits')
    if len(vistos) >= 2:
        break

# ── superposición visual del anillo izquierdo
fondo = Image.new('RGB', im.size, (16, 20, 24))
fondo.paste(im, (0, 0), im)
rec = fondo.crop((0, 0, 420, 380)).resize((840, 760), Image.LANCZOS)
d = ImageDraw.Draw(rec)
for gx in range(0, 420, 20):
    d.line((gx * 2, 0, gx * 2, 760), fill=(70, 80, 90))
    d.line((gx * 2, 0, gx * 2, 10), fill=(190, 200, 210))
    if gx % 100 == 0:
        d.text((gx * 2 + 2, 10), str(gx), fill=(255, 255, 255))
for gy in range(0, 380, 20):
    d.line((0, gy * 2, 840, gy * 2), fill=(70, 80, 90))
    if gy % 100 == 0:
        d.text((2, gy * 2 + 2), str(gy), fill=(255, 255, 255))
for col, (ccx, ccy, rr) in [((80, 255, 120), (198, 168, 127)), ((255, 200, 60), (198, 168, 123.5))]:
    d.ellipse((2 * (ccx - rr), 2 * (ccy - rr), 2 * (ccx + rr), 2 * (ccy + rr)), outline=col, width=3)
rec.save('/tmp/render/overlay_circulo.png')
print('overlay en /tmp/render/overlay_circulo.png')
