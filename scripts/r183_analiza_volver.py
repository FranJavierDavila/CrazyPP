#!/usr/bin/env python3
"""r183 · análisis del arte btn_volver (viejo vs nuevo) y ico_XP.
Busca la ZONA LIBRE para el texto «Volver»: dentro del banner opaco,
sin la pala y con margen respecto a los bordes."""
from PIL import Image
import numpy as np

UP = '/home/z/my-project/upload/'
PUB = '/home/z/my-project/public/assets/ui/UI_Default/Jugar/'

def zonas(path, tag):
    im = Image.open(path).convert('RGBA')
    a = np.asarray(im, dtype=np.int16)
    H, W = a.shape[:2]
    al = a[..., 3]
    print(f'--- {tag} {W}x{H}')
    # columnas opacas (banner)
    colcov = (al > 128).mean(axis=0)
    # color de banner por columna = mediana de pixeles opacos
    med = []
    for x in range(W):
        ys = np.where(al[:, x] > 128)[0]
        if len(ys) < 5:
            med.append(None); continue
        px = a[ys, x, :3]
        med.append(np.median(px, axis=0))
    # pixel «distinto del banner» = pala/texto horneado: delta grande vs mediana de su columna
    diff = np.zeros((H, W), dtype=bool)
    for x in range(W):
        if med[x] is None: continue
        ys = np.where(al[:, x] > 128)[0]
        d = np.abs(a[ys, x, :3] - med[x]).sum(axis=1)
        diff[ys, x] = d > 60
    # densidad de pixels distintos por columna (fracción de columna opaca)
    dens = []
    for x in range(W):
        n = (al[:, x] > 128).sum()
        dens.append(diff[:, x].sum() / n if n else 0.0)
    dens = np.array(dens)
    # imprime en bloques de 10 px la densidad media
    print('densidad-pala por bloque de 10px:')
    for x0 in range(0, W, 10):
        b = dens[x0:x0+10].mean()
        bar = '#' * int(b * 40)
        print(f'  x{x0:3d}-{x0+10:3d} {b:5.2f} {bar}')
    # bbox de la zona ocupada (pala) con densidad alta
    occ = dens > 0.12
    if occ.any():
        xs = np.where(occ)[0]
        print(f'zona ocupada (pala) aprox: x {xs.min()}..{xs.max()}')
    # bbox de opacidad total
    print('alpha bbox:', im.split()[3].getbbox())
    return im

for p, t in [(PUB+'btn_volver.png', 'VIEJO btn_volver'),
             (UP+'btn_volver.png', 'NUEVO btn_volver'),
             (UP+'btn_volver_on.png', 'NUEVO btn_volver_on')]:
    zonas(p, t)

# ico_XP viejo vs nuevo
for p, t in [('/home/z/my-project/public/assets/ui/iconos/ico_XP.png', 'VIEJO ico_XP'),
             (UP+'ico_XP.png', 'NUEVO ico_XP')]:
    im = Image.open(p)
    print(t, im.size, im.mode)
