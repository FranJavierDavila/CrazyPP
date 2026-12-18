#!/usr/bin/env python3
"""Gráfico A/B ns/substep ANTES vs DESPUÉS (CH2) para el informe docx.
Datos reales del arnés pareado intercalado (mediana de 11 reps)."""
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import numpy as np

bloques = [
    'Vuelo puro\n(sin palas)',
    'Rally 2 palas\nlejos',
    'Rally pala\ncerca',
    'Bote en\nmesa',
    'Roce CINTA\n(FIS7)',
    'Roce TELA\n(softNet)',
]
antes = [166.8, 1221.8, 668.4, 181.2, 183.2, 139.7]
despues = [167.0, 260.4, 338.6, 180.6, 181.1, 151.7]

x = np.arange(len(bloques))
w = 0.38
fig, ax = plt.subplots(figsize=(8.6, 4.4), constrained_layout=True)
b1 = ax.bar(x - w/2, antes, w, label='ANTES (módulo real 3.15.0-CH1)', color='#5B6B7D', edgecolor='white')
b2 = ax.bar(x + w/2, despues, w, label='DESPUÉS (proto CH2 palanca ON)', color='#1B6B7A', edgecolor='white')
for r in list(b1) + list(b2):
    ax.annotate(f'{r.get_height():.0f}', (r.get_x() + r.get_width()/2, r.get_height()),
                textcoords='offset points', xytext=(0, 3), ha='center', fontsize=8, color='#333')
ax.set_ylabel('ns por subpaso de 1/480 s', fontsize=10)
ax.set_xticks(x)
ax.set_xticklabels(bloques, fontsize=9)
ax.set_ylim(0, 1400)
ax.legend(fontsize=9, loc='upper right', frameon=False)
ax.spines[['top', 'right']].set_visible(False)
ax.grid(axis='y', alpha=0.25, linewidth=0.6)
ax.set_title('Camino caliente: ns/substep pareado intercalado (mediana de 11 reps)', fontsize=11, pad=10)
fig.savefig('/home/z/my-project/scripts/ch2_report_assets/ab_camino.png', dpi=170)
print('gráfico generado')
