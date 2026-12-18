#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Grafico de picos de salida por fuente (dBFS) — CrazyPP SON5.
Picos maximos teoricos con volumenes de fabrica (fxVol 1.0, master 0.9,
muestras a pico ~0.95, techo suave aplicado). Valores calculados del codigo:
gn x master x pico_muestra -> curva del techo (rodilla 0.75, techo 0.995, tau 0.15).
"""
import math
import matplotlib
matplotlib.use('Agg')
import matplotlib.font_manager as fm
fm.fontManager.addfont('/usr/share/fonts/truetype/chinese/NotoSansSC-Regular.ttf')
fm.fontManager.addfont('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf')
import matplotlib.pyplot as plt
plt.rcParams['font.sans-serif'] = ['Noto Sans SC', 'DejaVu Sans']
plt.rcParams['axes.unicode_minus'] = False


def techo(x):
    """Curva del WaveShaper de salida (SON5 fase 294d)."""
    a = abs(x)
    if a <= 0.75:
        return a
    y = 0.75 + (0.995 - 0.75) * (1 - math.exp(-(a - 0.75) / 0.15))
    return min(y, 0.995)


MASTER = 0.9
PICO_MUESTRA = 0.95

fuentes = [
    ('Bote de mesa · torneo / real (calibración 1,0)', 1.08),
    ('Bote de mesa · son1 / clásico', 0.72),
    ('Golpeo de pala', 0.72),
    ('Red', 0.50),
    ('Canto de la mesa', 0.42),
    ('Suelo', 0.42),
    ('Música (base 0,26)', 0.26),
]
etiquetas, dbfs, colores = [], [], []
AZUL = '#1a4a7a'
ACENTO = '#2d7ab3'
GRIS = '#8fa6ba'
for i, (nombre, nivel) in enumerate(fuentes):
    pico = techo(nivel * MASTER * PICO_MUESTRA)
    etiquetas.append(nombre)
    dbfs.append(20 * math.log10(pico))
    colores.append(ACENTO if i == 0 else (AZUL if i < 3 else GRIS))

orden = sorted(range(len(dbfs)), key=lambda i: dbfs[i])
etiquetas = [etiquetas[i] for i in orden]
dbfs = [dbfs[i] for i in orden]
colores = [colores[i] for i in orden]

fig, ax = plt.subplots(figsize=(8.6, 4.4), dpi=200, constrained_layout=True)
barras = ax.barh(etiquetas, dbfs, color=colores, edgecolor='none', height=0.62)
for b, v in zip(barras, dbfs):
    ax.text(v - 0.3, b.get_y() + b.get_height() / 2,
            f'{v:.1f} dBFS', va='center', ha='right', fontsize=10,
            color='#142840')
ax.set_xlim(-16, 0)
ax.spines['top'].set_visible(False)
ax.spines['right'].set_visible(False)
ax.spines['left'].set_visible(False)
ax.spines['bottom'].set_color('#c0d0e2')
ax.tick_params(axis='y', length=0, labelsize=10.5, colors='#142840')
ax.tick_params(axis='x', labelsize=9.5, colors='#5a7a96')
ax.grid(axis='x', linestyle='--', alpha=0.2, linewidth=0.5)
ax.set_axisbelow(True)
ax.set_xlabel('Pico de salida al destino (dBFS, 0 = saturación)',
              fontsize=10, color='#5a7a96')
fig.savefig('/home/z/my-project/scripts/doc_sonido/niveles.png',
            facecolor='white')
print('niveles.png OK')
