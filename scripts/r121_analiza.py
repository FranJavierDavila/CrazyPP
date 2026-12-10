#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""r121_analiza.py — clusteriza los vértices RAW del mando (de la medición
del navegador) e identifica las piezas: gatillo (saliente frontal bajo),
grip (mango inferior), stick (cilindro superior), botones (zona superior
frontal). Calcula las anclas ideales con la fórmula del juego:
ancla = (centroide_raw − cen/esc) / 1.12  (el ×1.12 del código de halos)
y compara con las anclas r66 actuales."""
import json
import math
from pathlib import Path

SALIDA = Path('/home/z/my-project/download/r121_anclas')
d = json.loads((SALIDA / 'medicion.json').read_text())
m0 = d[0]
raws = [tuple(p) for p in m0['raws']]
cen = m0['cen']
esc = m0['esc']
print('verts:', len(raws), '· cen:', [round(c, 5) for c in cen], '· esc:', round(esc, 4))

xs = [p[0] for p in raws]; ys = [p[1] for p in raws]; zs = [p[2] for p in raws]
print('caja RAW: x[%.4f, %.4f] y[%.4f, %.4f] z[%.4f, %.4f]' % (
    min(xs), max(xs), min(ys), max(ys), min(zs), max(zs)))

# histograma en Y para ver la estructura (mango abajo, cabeza arriba)
import collections
hy = collections.Counter(round(y, 2) for y in ys)
print('densidad por franja Y:')
for k in sorted(hy):
    print('  y=%+.2f : %5d %s' % (k, hy[k], '#' * min(60, hy[k] // 25)))
