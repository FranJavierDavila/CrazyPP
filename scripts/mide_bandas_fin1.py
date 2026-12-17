#!/usr/bin/env python3
"""FIN1 · mide bandas cocidas (interior marino) en los fondos 1024x1024."""
import numpy as np
from PIL import Image

BASE = '/home/z/my-project/public/assets/ui/FinPartida/'

def mide(nombre):
    im = np.array(Image.open(BASE + nombre).convert('RGBA')).astype(int)
    r, g, b, a = im[..., 0], im[..., 1], im[..., 2], im[..., 3]
    marino = (a > 200) & (r < 40) & (b > 40) & (b - r > 15) & (g < 90)
    filas = marino.sum(axis=1)
    segs, dentro, ini = [], False, 0
    for y in range(im.shape[0]):
        denso = filas[y] > 200
        if denso and not dentro:
            dentro, ini = True, y
        elif not denso and dentro:
            dentro = False
            if y - ini > 40:
                segs.append((ini, y))
    if dentro and im.shape[0] - ini > 40:
        segs.append((ini, im.shape[0]))
    print(f'== {nombre}')
    for (y0, y1) in segs:
        cols = marino[y0:y1].sum(axis=0)
        xs = np.where(cols > (y1 - y0) * 0.5)[0]
        x0, x1 = int(xs.min()), int(xs.max()) + 1
        print(f'  banda y[{y0}..{y1}] x[{x0}..{x1}] · fx=({x0/1024:.4f},{x1/1024:.4f})'
              f' · fy=({y0/1024:.4f},{y1/1024:.4f})')
        if (y1 - y0) < 140:  # banda pequeña: iconos oro dentro
            oro = (a > 200) & (r > 140) & (r - b > 50) & (g > 90)
            zona = oro[y0:y1, x0:x1]
            cs = zona.sum(axis=0)
            densos = np.where(cs > (y1 - y0) * 0.12)[0]
            if len(densos):
                cl, ini2, prev = [], densos[0], densos[0]
                for x in densos[1:]:
                    if x - prev > 30:
                        cl.append((ini2, prev)); ini2 = x
                    prev = x
                cl.append((ini2, prev))
                for (c0, c1) in cl[:5]:
                    sub = zona[:, c0:c1 + 1]
                    fs = np.where(sub.sum(axis=1) > 2)[0]
                    print(f'    oro x[{x0+c0}..{x0+c1+1}] y[{y0+fs.min()}..{y0+fs.max()+1}]'
                          f' · fx=({(x0+c0)/1024:.4f},{(x0+c1+1)/1024:.4f})')

for n in ['partido_es_ganado.png', 'partido_es_perdido.png',
          'partido_en_ganado.png', 'partido_en_perdido.png']:
    mide(n)
