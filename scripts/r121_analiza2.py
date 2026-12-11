#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""r121_analiza2.py — nube de vértices en espacio glb (donde viven los
halos): 3 vistas ortográficas con los halos r66 marcados + tabla de
candidatos por región. El ancla ideal (raw) = centroide_glb/(esc*1.12)."""
import json
import numpy as np
import matplotlib
matplotlib.use('Agg')
import matplotlib.font_manager as fm
fm.fontManager.addfont('/usr/share/fonts/truetype/chinese/NotoSansSC-Regular.ttf')
import matplotlib.pyplot as plt
plt.rcParams['font.sans-serif'] = ['DejaVu Sans']
plt.rcParams['axes.unicode_minus'] = False

SALIDA = '/home/z/my-project/download/r121_anclas'
d = json.loads(open(SALIDA + '/medicion.json').read())
m = d[0]
P = np.array(m['raws'])            # ahora SON glb-space (pre-π)
esc, cen = m['esc'], np.array(m['cen'])
halos = {k: np.array(v) for k, v in m['halos'].items()}
print('puntos:', len(P), '· caja glb: x[%.4f,%.4f] y[%.4f,%.4f] z[%.4f,%.4f]' % (
    P[:,0].min(), P[:,0].max(), P[:,1].min(), P[:,1].max(),
    P[:,2].min(), P[:,2].max()))

fig, ejes = plt.subplots(1, 3, figsize=(21, 7))
vistas = [('frente (xy)', 0, 1), ('perfil (zy)', 2, 1), ('desde arriba (xz)', 0, 2)]
for ax, (tit, i, j) in zip(ejes, vistas):
    ax.scatter(P[:, i], P[:, j], s=1.5, c='#5588cc', alpha=0.35, linewidths=0)
    for k, h in halos.items():
        ax.scatter([h[i]], [h[j]], s=140, c='#ff2222', marker='X', zorder=5)
        ax.annotate(k, (h[i], h[j]), fontsize=9, color='#aa0000',
                    xytext=(4, 4), textcoords='offset points')
    ax.set_title(tit); ax.set_aspect('equal'); ax.grid(alpha=0.2)
plt.tight_layout()
plt.savefig(SALIDA + '/nube_con_halos.png', dpi=110)
print('guardado nube_con_halos.png')

# regiones: y alto = cabeza; y bajo = mango
ymax, ymin = P[:,1].max(), P[:,1].min()
alto = P[P[:,1] > ymin + 0.75 * (ymax - ymin)]
bajo = P[P[:,1] < ymin + 0.45 * (ymax - ymin)]
print('cabeza (y alto): centro [%.4f, %.4f, %.4f] · n=%d' % (*alto.mean(0), len(alto)))
print('mango (y bajo): centro [%.4f, %.4f, %.4f] · n=%d' % (*bajo.mean(0), len(bajo)))
# en la cabeza: stick vs botones vs gatillo por z
zh = alto[:, 2]
print('cabeza z p50/p90:', np.percentile(zh, 50).round(4), np.percentile(zh, 90).round(4))
