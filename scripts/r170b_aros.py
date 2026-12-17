#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""r170b · localiza los aros brillantes de los 3 huecos de avatar:
perfil por columnas de la luminancia MÁXIMA en la franja vertical del
reloj de cada hueco, y detección de picos (bordes izquierdo/derecho del
aro de cada círculo)."""
from PIL import Image

CARRERAS = ['bronce', 'plata', 'oro', 'diamante', 'Leyenda']

for c in CARRERAS:
    im = Image.open(f'tmp_escalera/Carrera_{c}_open.png').convert('RGBA')
    px = im.load()
    # perfil: en cada columna x 900-1560, luminancia máxima en y 30-200
    prof = []
    for x in range(900, 1560):
        mx = 0
        for y in range(30, 200):
            r, g, b, a = px[x, y]
            if a > 60:
                mx = max(mx, r + g + b)
        prof.append(mx)
    # fondo del panel = mediana del perfil; picos = columnas por encima
    orden = sorted(prof)
    fondo = orden[len(orden) // 2]
    picos = [900 + i for i, v in enumerate(prof) if v > fondo + 160]
    # agrupar picos en runs
    runs, cur = [], None
    for x in picos:
        if cur is None:
            cur = [x, x]
        elif x - cur[1] <= 4:
            cur[1] = x
        else:
            runs.append(cur); cur = [x, x]
    if cur is not None:
        runs.append(cur)
    print(f'== {c}: fondo~{fondo} · runs de aro:', runs)
