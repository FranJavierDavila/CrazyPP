#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Contact sheets del vídeo de bloqueo (2 lecturas de imagen en vez de 25)."""
from PIL import Image, ImageDraw
import os

SRC = '/tmp/render/f'
OUT = '/tmp/render'
FRAMES = sorted(os.listdir(SRC))
fps = 2.0

def sheet(names, out, cols=3):
    tiles = []
    for n in names:
        im = Image.open(os.path.join(SRC, n)).convert('RGB')
        d = ImageDraw.Draw(im)
        idx = int(n[1:4])
        t = (idx - 1) / fps
        d.rectangle([0, 0, 70, 16], fill=(0, 0, 0))
        d.text((4, 2), f'{t:04.1f}s', fill=(255, 255, 0))
        tiles.append(im)
    w, h = tiles[0].size
    rows = (len(tiles) + cols - 1) // cols
    sh = Image.new('RGB', (cols * w, rows * h), (20, 20, 20))
    for i, im in enumerate(tiles):
        sh.paste(im, ((i % cols) * w, (i // cols) * h))
    sh.save(out, quality=70)
    print(out, sh.size, len(tiles), 'tiles')

sheet(FRAMES[:12], os.path.join(OUT, 'sheet1.jpg'))
sheet(FRAMES[12:], os.path.join(OUT, 'sheet2.jpg'))
