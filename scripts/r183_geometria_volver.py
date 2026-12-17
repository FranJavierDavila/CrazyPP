#!/usr/bin/env python3
"""r183 · geometría PRECISA del banner (barra azul/naranja) del arte nuevo.
Mide: bordes izq/der de la barra, banda vertical, punta de la flecha,
para colocar el texto «Volver» centrado en la zona libre SIN pisar pala
ni tocar bordes."""
from PIL import Image
import numpy as np

UP = '/home/z/my-project/upload/'

def analiza(path, tag):
    im = Image.open(path).convert('RGBA')
    a = np.asarray(im, dtype=np.int16)
    H, W = a.shape[:2]
    al = a[..., 3]
    print(f'=== {tag} {W}x{H}')
    # 1) detectar barra: en la mitad derecha (x>=140) filas opacas
    zona = al[:, 140:290] > 128
    filas = np.where(zona.mean(axis=1) > 0.5)[0]
    print('banda vertical barra (x140-290, >50% opaca):', filas.min(), '-', filas.max())
    # centro vertical de la banda
    cy = (filas.min() + filas.max()) / 2
    print('centro vertical barra:', cy, '-> fracción', cy / H)
    # 2) borde derecho de la barra: en la fila central, última x opaca
    fila = int(cy)
    xs = np.where(al[fila] > 128)[0]
    print('fila central opaca x:', xs.min(), '-', xs.max())
    # 3) punta de la flecha: pixels BLANCOS (flecha) por columna en la banda
    banda = slice(filas.min(), filas.max() + 1)
    sub = a[banda]
    blanco = (sub[..., 0] > 200) & (sub[..., 1] > 200) & (sub[..., 2] > 210) & (sub[..., 3] > 128)
    porcol = blanco.mean(axis=0)
    flechas = np.where(porcol > 0.15)[0]
    if len(flechas):
        print('flecha blanca columnas:', flechas.min(), '-', flechas.max())
    # 4) pala roja: extensión por columna
    rojo = (sub[..., 0] > 150) & (sub[..., 1] < 110) & (sub[..., 3] > 128)
    porcolr = rojo.mean(axis=0)
    rr = np.where(porcolr > 0.1)[0]
    if len(rr):
        print('pala roja columnas:', rr.min(), '-', rr.max())
    # 5) columna a columna: ¿dónde empieza el AZUL/NARANJA de la barra (continuo hasta el borde der)?
    # color barra = mediana de la zona libre (x 200-260, banda)
    libre = a[banda, 200:260, :3].reshape(-1, 3)
    med = np.median(libre, axis=0)
    print('color barra (mediana zona x200-260):', med)
    d = np.abs(a[banda, :, :3] - med).sum(axis=2)
    esbarra = (d < 70) & (al[banda] > 128)
    porcol = esbarra.mean(axis=0)
    # barra continua: primera x desde la que TODAS las columnas hasta 285 son >40% barra
    seg = porcol[:286] > 0.4
    xsb = np.where(seg)[0]
    # busca el inicio del tramo continuo final
    fin = xsb.max()
    ini = fin
    while ini - 1 in xsb:
        ini -= 1
    print('barra continua desde x', ini, 'hasta', fin)
    return

analiza(UP + 'btn_volver.png', 'NUEVO normal (barra azul)')
analiza(UP + 'btn_volver_on.png', 'NUEVO hover (barra naranja)')
