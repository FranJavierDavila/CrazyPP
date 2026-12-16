#!/usr/bin/env python3
"""r238b · refino: círculo dorado del monedero, cabecera, y verificación
de que tienda_en.png comparte las MISMAS zonas (slots/botones)."""
from PIL import Image
import numpy as np

for fich in ['tienda_es.png', 'tienda_en.png']:
    A = np.array(Image.open('/home/z/my-project/upload/' + fich).convert('RGB')).astype(int)
    H, W = A.shape[:2]
    print('=====', fich)
    # monedero: píldora navy
    reg = A[0:320, 2400:3200]
    navy = (reg[:, :, 2] > 90) & (reg[:, :, 2] < 190) & (reg[:, :, 0] < 60) & (reg[:, :, 1] < 90)
    ys, xs = np.where(navy)
    print('pill navy: x', 2400+xs.min(), '..', 2400+xs.max(), '· y', ys.min(), '..', ys.max())
    # círculo dorado DENTRO de la píldora (x 2663..2900)
    reg2 = A[0:320, 2660:2900]
    oro = (reg2[:, :, 0] > 185) & (reg2[:, :, 1] > 130) & (reg2[:, :, 2] < 110)
    ys2, xs2 = np.where(oro)
    print('oro círculo: x', 2660+xs2.min(), '..', 2660+xs2.max(), '· y', ys2.min(), '..', ys2.max())
    # cabecera: franja superior — media de luminancia por fila hasta y 300
    lum = A[:300].mean(axis=(1, 2))
    oscuras = [y for y in range(300) if lum[y] < 110]
    print('cabecera oscura filas:', (min(oscuras), max(oscuras)) if oscuras else '—')
    # 3 tarjetas (navy) — bbox por columna en y 500..1000
    reg3 = A[500:1000, 0:2520]
    navy3 = (reg3[:, :, 0] < 40) & (reg3[:, :, 1] < 70) & (reg3[:, :, 2] > 95) & (reg3[:, :, 2] < 190)
    b3 = np.zeros((H, W), bool); b3[500:1000, 0:2520] = navy3
    ys3, xs3 = np.where(b3)
    cols3 = np.zeros(W, bool); cols3[xs3] = True
    runs, ini = [], None
    for x in range(W):
        if cols3[x] and ini is None: ini = x
        if (not cols3[x]) and ini is not None:
            if x - ini > 120: runs.append((ini, x - 1))
            ini = None
    if ini is not None: runs.append((ini, W - 1))
    print('tarjetas:', len(runs), runs)
    # 8 botones (azul brillante) — y real (sin doble suma)
    reg5 = A[1650:2200, :]
    azul5 = (reg5[:, :, 2] > 190) & (reg5[:, :, 1] > 110) & (reg5[:, :, 0] < 110)
    b5 = np.zeros((H, W), bool); b5[1650:2200, :] = azul5
    ys5, xs5 = np.where(b5)
    cols5 = np.zeros(W, bool); cols5[xs5] = True
    runs5, ini = [], None
    for x in range(W):
        if cols5[x] and ini is None: ini = x
        if (not cols5[x]) and ini is not None:
            if x - ini > 60: runs5.append((ini, x - 1))
            ini = None
    if ini is not None: runs5.append((ini, W - 1))
    yy = np.where(b5.any(axis=1))[0]
    print('botones y:', yy.min(), '..', yy.max(), '· nº cols:', len(runs5))
    for i, (c0, c1) in enumerate(runs5):
        print(f'  btn{i+1}: x {c0}..{c1} (w {c1-c0+1})')
