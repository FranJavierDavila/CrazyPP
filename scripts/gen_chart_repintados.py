#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""gen_chart_repintados.py — gráfico del informe de rendimiento.

Barras horizontales: ancho de banda GPU (MiB) por evento de repintado de
textura-canvas, antes/después de las optimizaciones ya aplicadas (AUDIT7/8,
FLUID2) frente al coste vivo del menú (hallazgo P1 de la auditoría).
Paleta derivada del acento tech #5B8DB8 (Dawn Mist). Salida: 1500×900 px.
"""
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt

fm = matplotlib.font_manager
plt.rcParams['font.sans-serif'] = ['DejaVu Sans']
plt.rcParams['axes.unicode_minus'] = False

# (etiqueta, MiB por evento, color) — el menú en rojo suave = hallazgo P1
datos = [
    ('Reloj del marcador\n(canvas 256×96 · 1 Hz)', 0.09, '#5B8DB8'),
    ('Mensaje del marcador\n(canvas 1504×128 · AUDIT8)', 0.77, '#5B8DB8'),
    ('Panel FIN 1024×1024\n(throttle 30 Hz · FLUID2)', 4.0, '#7FA8C9'),
    ('Marcador 2048×512\n(solo punto/saque/set/nombre)', 4.0, '#7FA8C9'),
    ('Menú · las 3 panelas\n(3696×1400 · POR REPINTADO)', 19.7, '#C4574E'),
]

etiquetas = [d[0] for d in datos]
valores = [d[1] for d in datos]
colores = [d[2] for d in datos]

fig, ax = plt.subplots(figsize=(7.5, 4.2), dpi=200, constrained_layout=True)
barras = ax.barh(etiquetas, valores, color=colores, height=0.62, zorder=3)

for b, v in zip(barras, valores):
    ax.text(v + 0.25, b.get_y() + b.get_height() / 2,
            ('%.2f' % v).rstrip('0').rstrip('.').replace('.', ',') + ' MiB',
            va='center', ha='left', fontsize=10, color='#1A2B40')

ax.set_xlabel('Ancho de banda de subida a la GPU por evento (MiB)',
              fontsize=10.5, color='#1A2B40')
ax.set_title('Subida de textura-canvas por repintado — lo ya optimizado vs. el menú vivo',
             fontsize=12, color='#0A1628', pad=12, loc='left')
ax.set_xlim(0, 23.5)
ax.tick_params(axis='y', labelsize=9.5, colors='#1A2B40')
ax.tick_params(axis='x', labelsize=9, colors='#6878A0')
ax.grid(True, axis='x', color='#D9E4EF', linewidth=0.8, zorder=0)
for borde in ('top', 'right'):
    ax.spines[borde].set_visible(False)
for borde in ('left', 'bottom'):
    ax.spines[borde].set_color('#9AAFC4')

fig.savefig('/home/z/my-project/scripts/chart_repintados.png',
            facecolor='white', bbox_inches=None)
print('chart OK')
