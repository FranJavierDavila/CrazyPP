#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Análisis fino del vídeo: movimiento entre frames + recortes clave."""
import subprocess, os
from PIL import Image, ImageChops, ImageDraw

SRC = 'bloqueo.mp4'
OUT = '/tmp/render'
os.makedirs(OUT, exist_ok=True)

# 1) fotogramas COMPLETOS en momentos clave (resolución nativa del vídeo)
for t, tag in [(0.2, 'a002'), (3.0, 'b300'), (8.0, 'c800'), (11.3, 'd113')]:
    subprocess.run(['ffmpeg', '-v', 'error', '-ss', str(t), '-i', SRC,
                    '-frames:v', '1', '-q:v', '3',
                    f'{OUT}/{tag}.jpg'], check=True)

# 2) movimiento: diff píxel a píxel entre pares de frames de la zona estática
def grab(t, n='m'):
    f = f'{OUT}/{n}{int(t*10):04}.jpg'
    subprocess.run(['ffmpeg', '-v', 'error', '-ss', str(t), '-i', SRC,
                    '-frames:v', '1', '-q:v', '3', f], check=True)
    return Image.open(f).convert('L')

def diff(t1, t2):
    a, b = grab(t1), grab(t2)
    if a.size != b.size:
        b = b.resize(a.size)
    d = ImageChops.difference(a, b)
    h = d.histogram()
    tot = sum(h)
    moviles = sum(h[12:])            # píxeles con cambio > 12 niveles
    print(f'diff {t1}s vs {t2}s: {a.size[0]}x{a.size[1]} · '
          f'píxeles que cambian (>12): {moviles} ({100.0*moviles/tot:.2f}%)')
    return moviles / tot

diff(2.0, 2.2)   # durante el freeze aparente
diff(5.0, 5.2)
diff(9.0, 9.2)
diff(0.2, 1.0)   # referencia de movimiento real al inicio

# 3) recorte del panel superior y de la zona del rival, a ojo
im = Image.open(f'{OUT}/b300.jpg')
w, h = im.size
print('frame completo:', w, 'x', h)
im.crop((int(w*0.25), 0, int(w*0.75), int(h*0.25))).save(f'{OUT}/z_panel.jpg', quality=75)
im.crop((int(w*0.30), int(h*0.05), int(w*0.85), int(h*0.45))).save(f'{OUT}/z_rival.jpg', quality=75)
im2 = Image.open(f'{OUT}/d113.jpg')
im2.resize((im2.size[0]//2, im2.size[1]//2)).save(f'{OUT}/z_menu.jpg', quality=75)
print('listos')
