#!/usr/bin/env python3
"""AVT4c · búsqueda FINA del anillo de neón en el arte nuevo del marcador:
para cada centro candidato (rejilla fina 1 px) y radio candidato (1 px),
fracción de píxeles de trazo neón EXACTOS sobre la circunferencia → el
máximo da centro y radio del trazo medio del anillo. Reporta también el
espesor del trazo (densidad radial alrededor del óptimo) y la simetría
izq/der. + zonas de maquetación: extensión de cada placa, posición del
reloj (manecillas blancas) y banda de malla inferior."""
import math

import numpy as np
from PIL import Image

im = Image.open('upload/marcador.png').convert('RGBA')
a = np.asarray(im).astype(int)
H, W = a.shape[:2]
lum = 0.299 * a[..., 0] + 0.587 * a[..., 1] + 0.114 * a[..., 2]
sat = a[..., :3].max(axis=2) - a[..., :3].min(axis=2)
trazo = ((sat > 60) & (lum > 90) & (a[..., 3] > 200)).astype(np.float32)

ANG = np.linspace(0, 2 * np.pi, 240, endpoint=False)
CA, SA = np.cos(ANG), np.sin(ANG)


def densidad(cx, cy, r):
    xs = np.clip((cx + r * CA).astype(int), 0, W - 1)
    ys = np.clip((cy + r * SA).astype(int), 0, H - 1)
    return trazo[ys, xs].mean()


def busca(cx0, cy0, r0, v=8):
    mejor = (-1, 0, 0, 0)
    for cx in range(cx0 - v, cx0 + v + 1):
        for cy in range(cy0 - v, cy0 + v + 1):
            for r in range(max(60, r0 - 25), r0 + 25):
                d = densidad(cx, cy, r)
                if d > mejor[0]:
                    mejor = (d, cx, cy, r)
    return mejor


# centro bruto de la detección gruesa anterior
d, cx, cy, r = busca(190, 160, 123)
print(f'izq: densidad {d:.2f} · centro ({cx},{cy}) · r trazo medio {r}')

# perfil radial del trazo alrededor del óptimo (espesor del anillo)
perf = [(rr, densidad(cx, cy, rr)) for rr in range(r - 30, r + 31)]
vivo = [rr for rr, dd in perf if dd > max(dd for _, dd in perf) * 0.45]
print(f'  anillo vivo r {min(vivo)}..{max(vivo)} (espesor {max(vivo)-min(vivo)+1}px) · centro del trazo {(min(vivo)+max(vivo))/2:.1f}')
R_CIRC = (min(vivo) + max(vivo)) / 2

# el derecho por simetría del contenido
op = a[..., 3] > 40
ys, xs = np.where(op)
x0, x1, y0, y1 = int(xs.min()), int(xs.max()), int(ys.min()), int(ys.max())
cxd = x1 - (cx - x0)
d2, cx2, cy2, r2 = busca(cxd, cy, int(R_CIRC))
print(f'der: densidad {d2:.2f} · centro ({cx2},{cy2}) · r {r2}')

# extensión de las placas: por fila, primera/última columna con alfa sólido
sol = (a[..., 3] > 200)
fila_placa = sol[cy, :]
print(f'placa izq en y={cy}: x {np.argmax(fila_placa[:1024])}..{1023 - np.argmax(fila_placa[:1024][::-1])}')
print(f'placa der en y={cy}: x {1024 + np.argmax(fila_placa[1024:])}..{2047 - np.argmax(fila_placa[1024:][::-1])}')

# reloj: píxel BLANCO brillante en la banda central (x 800..1250, y 60..280)
blanco = (lum > 200) & (sat < 40) & (a[..., 3] > 200)
blanco[:60] = False; blanco[280:] = False
blanco[:, :800] = False; blanco[:, 1250:] = False
bys, bxs = np.where(blanco)
if len(bxs):
    print(f'reloj (blancos centro): centro ≈ ({int(bxs.mean())},{int(bys.mean())}) · extensión x {bxs.min()}..{bxs.max()} y {bys.min()}..{bys.max()}')

# banda de malla inferior: filas con alfa sólido bajo x 300..1700 SOLO ahí
for yy in range(340, 512, 8):
    seg = sol[yy, 300:1700]
    if seg.mean() > 0.5:
        print(f'banda inferior: empieza y≈{yy}')
        break

print(f'\nRESUMEN · R_CIRCULO_ARTE={R_CIRC:.1f} · centros ({cx},{cy}) y ({cx2},{cy2})')
print(f'región visible: el contenido va x {x0}..{x1} y {y0}..{y1}; los discos marco llegan a')
print(f'  x {cx - R_CIRC*1.5:.0f}..{cx2 + R_CIRC*1.5:.0f} y {cy - R_CIRC*1.5:.0f}..{cy + R_CIRC*1.5:.0f} (margen 1.5R para el anillo)')
