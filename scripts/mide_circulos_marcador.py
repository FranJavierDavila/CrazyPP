#!/usr/bin/env python3
"""AVT4 · mide los CÍRCULOS DE NEÓN del arte del marcador del dueño
(public/assets/ui/marcador.png, 2048×512) — la referencia fija que pide
el dueño para el encaje marco+avatar: perímetro interior del marco sobre
el círculo dibujado. Centros documentados en r169: azul (314,184) y rojo
(1700,184) · r≈115 (trazo interior ~110). Mide con precisión de píxel:
en 720 rayos desde cada centro, primera y última distancia con píxel del
trazo neón (color saturado no-fondo) → radio interior, exterior y centro
del trazo."""
import math

import numpy as np
from PIL import Image

im = Image.open('public/assets/ui/marcador.png').convert('RGBA')
a = np.asarray(im).astype(int)
H, W = a.shape[:2]
print(f'marcador.png {W}x{H}')

# píxel de trazo neón: saturado y claro (el fondo del hueco es oscuro)
lum = 0.299 * a[..., 0] + 0.587 * a[..., 1] + 0.114 * a[..., 2]
sat = a[..., :3].max(axis=2) - a[..., :3].min(axis=2)
trazo = (sat > 60) & (lum > 90) & (a[..., 3] > 200)

for nombre, cx, cy in [('azul (izq)', 314, 184), ('rojo (der)', 1700, 184)]:
    dentro, fuera = [], []
    for i in range(720):
        ang = 2 * math.pi * i / 720
        dx, dy = math.cos(ang), math.sin(ang)
        primer, ultimo = None, None
        for r in range(60, 200):
            x, y = int(round(cx + dx * r)), int(round(cy + dy * r))
            if 0 <= x < W and 0 <= y < H and trazo[y, x]:
                if primer is None:
                    primer = r
                ultimo = r
        if primer is not None:
            dentro.append(primer)
            fuera.append(ultimo)
    ri, rf = np.median(dentro), np.median(fuera)
    print(f'{nombre}: trazo interior r={ri:.1f} · exterior r={rf:.1f} '
          f'· centro del trazo r={(ri + rf) / 2:.1f} '
          f'(rayos con trazo: {len(dentro)}/720)')
