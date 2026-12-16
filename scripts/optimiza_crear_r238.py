#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""CREAR1 · fase 238 · optimiza el arte del dueño (crear.zip) para la
CARTELA «CREAR PARTIDAS» de Multijugador: crear_es/crear_en (1672×941,
rótulos horneados) y crear_mascara (655×267, marco oro + medallón del
estado al apuntar). PNG paleta 256 con alfa (FASTOCTREE) — mismo pacto
que Salir r236 (fondo transparente intacto, error medido sobre opacos).
Salida: public/assets/ui/Crear/*.png + informe de error."""
import os
from pathlib import Path
from PIL import Image
import numpy as np

RAIZ = Path(__file__).resolve().parent.parent
SRC = Path('/tmp/crear')
DST = RAIZ / 'public' / 'assets' / 'ui' / 'Crear'
DST.mkdir(parents=True, exist_ok=True)

PIEZAS = [
    ('crear_es.png', 'crear_es.png'),
    ('crear_en.png', 'crear_en.png'),
    ('crear_mascara.png', 'crear_mascara.png'),
]

for origen, destino in PIEZAS:
    im = Image.open(SRC / origen).convert('RGBA')
    # paleta 256 con alfa (FASTOCTREE mantiene RGBA en la paleta)
    pq = im.quantize(colors=256, method=Image.Quantize.FASTOCTREE,
                     dither=Image.Dither.FLOYDSTEINBERG)
    # error sobre píxeles OPAcos (el alfa del fondo se mide aparte)
    a = np.array(im).astype(int)
    b = np.array(pq.convert('RGBA')).astype(int)
    op = a[:, :, 3] > 128
    err = np.abs(a[:, :, :3] - b[:, :, :3]).max(axis=2)[op]
    alfa_err = np.abs(a[:, :, 3] - b[:, :, 3])
    pq.save(DST / destino, optimize=True)
    p99 = int(np.percentile(err, 99)) if err.size else 0
    print(f'{destino}: {im.size[0]}×{im.size[1]} · '
          f'{os.path.getsize(SRC / origen)//1024} KB → '
          f'{os.path.getsize(DST / destino)//1024} KB · '
          f'error medio {err.mean():.1f} · p99 {p99} · '
          f'alfa medio {alfa_err.mean():.2f}')

print('— onCreate OK ·', DST)
