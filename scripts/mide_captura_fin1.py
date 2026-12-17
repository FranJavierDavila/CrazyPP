#!/usr/bin/env python3
"""FIN1·ajustes · centrado REAL del TEXTO en las bandas sobre el volcado del
lienzo. Ventanas puras de texto (sin oro del arte): marcador+nombres en el
centro de la banda grande, blancos junto a los iconos en la pequeña."""
import numpy as np
from PIL import Image

ESC = 1400 / 3696
S = 1272
AX = 1112 + (1472 - S) / 2          # ax del arte en canvas
AY = 26

im = np.array(Image.open('/home/z/my-project/scripts/probe_out/'
                         'mini_fin1_canvas_es.png').convert('RGB')).astype(int)
r, g, b = im[..., 0], im[..., 1], im[..., 2]

borde = (abs(r - 73) < 40) & (abs(g - 144) < 40) & (abs(b - 232) < 40)
marino = (abs(r - 7) < 12) & (abs(g - 25) < 14) & (abs(b - 60) < 8)
banda = borde | marino
blanco = (r > 200) & (g > 200) & (b > 200)
score = (b > 230) & (g > 170) & (r > 100) & (r < 190)


def caja_banda(y0z, y1z, x0z, x1z, denso=0.5):
    zona = banda[y0z:y1z, x0z:x1z]
    filas = zona.sum(axis=1)
    den = np.where(filas > (x1z - x0z) * denso)[0]
    return den.min() + y0z, den.max() + y0z


def centro(y0, y1, x0z, x1z, mask, minpx=3):
    cz = mask[y0 + 1:y1, x0z:x1z]
    fs = np.where(cz.sum(axis=1) > minpx)[0]
    return fs.min() + y0 + 1, fs.max() + y0 + 1


# ── GRANDE: texto central (marcador azul + nombres blancos), x sin avatar
By0, By1 = caja_banda(310, 410, 460, 940)
xm0, xm1 = int(AX * ESC) + int(S * ESC * 0.30), int(AX * ESC) + int(S * ESC * 0.70)
c0, c1 = centro(By0, By1, xm0, xm1, blanco | score)
d = ((c0 + c1) / 2) - ((By0 + By1) / 2)
alto = (By1 - By0) / ESC
print(f'GRANDE banda y[{By0}..{By1}] texto y[{c0}..{c1}] · Δ {d:+.1f} mini = '
      f'{d / ESC:+.1f} canvas = {d / ESC / alto:+.3f}·altoBanda')
print(f'   dyF ajustado → {0.02 - d / ESC / alto:+.3f}')

# ── PEQUEÑA: blancos junto a los iconos (dos zonas de texto)
My0, My1 = caja_banda(400, 470, 560, 840, 0.45)
for zona, x0z, x1z in (('monedas', 660, 800), ('xp', 800, 895)):
    t0, t1 = centro(My0, My1, x0z, x1z, blanco, 2)
    dz = ((t0 + t1) / 2) - ((My0 + My1) / 2)
    altom = (My1 - My0) / ESC
    print(f'PEQUEÑA·{zona}: texto y[{t0}..{t1}] · Δ {dz:+.1f} mini = '
          f'{dz / ESC:+.1f} canvas = {dz / ESC / altom:+.3f}·altoMini')
print(f'   miniDyF ajustado → {0.035 - ((dz / ESC / altom)):+.3f}')
