#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""AVT4d · fase 218 · REHORNEA los 6 botones de la cartela de Ajustes con la
MÁSCARA NUEVA del dueño (petición: «la sustituimos por una nueva máscara que
se posiciona sobre las casillas horizontales que contienen los nombres de los
apartados, ajustando su colocación perfectamente… diseñada para que encaje
bien como en encaje.jpg»).

ANTES (fase 214/214b): la máscara dorada (145×144) iba sobre el DISCO del
icono (76,74). AHORA: la máscara nueva (upload/mascara.png, 1087×113, oro
215/185/47, alfa media 153) va sobre la CASILLA HORIZONTAL del nombre:
  · ALINEACIÓN MEDIDA contra encaje.jpg (1234×942 = el fondo nativo con la
    fila 1 ya enmascarada): núcleo denso del encaje x 153..1208 · y 18..127;
    núcleo denso de la máscara x 21..1085 · y 0..112 → colocar el canvas de
    la máscara en (132, 18) sobre cada fila de 1234×149. El centro que
    resulta (675) coincide con el centro real de la caja del nombre
    (674.5, medido en btn_sonido) y el y0=18 es el centrado vertical
    exacto ((149-113)/2) — encaje perfecto.
  · DOBLE PASADA igual que la hornada r214b: alfa nativo ≈153 (60 %) → dos
    pasadas ≈84 % (intensidad del mockup «botón pulsado» del dueño).
  · Las BASES btn_<cat>.png (1234×149, limpias, ya hornadas en su día desde
    fondo.png) no llevan máscara → se recomponen desde ellas, sin depender
    de upload/ajustes_extract/.
Salida: btn_<cat>_on.png + gemelas _en (12) + montaje de verificación en
scripts/probe_out/ajus3_montaje.png + verificación numérica de oro."""
from PIL import Image
import numpy as np
import os

RAIZ = '/home/z/my-project/'
DST = RAIZ + 'public/assets/ui/UI_Default/Ajustes/'
os.makedirs(RAIZ + 'scripts/probe_out', exist_ok=True)

CATS = ['juego', 'sala', 'sonido', 'visual', 'rendi', 'pala']
POS = (132, 18)          # esquina del canvas de la máscara sobre la fila (medido)

mk = Image.open(RAIZ + 'upload/mascara.png').convert('RGBA')

piezas = []
for cat in CATS:
    base = Image.open(DST + 'btn_' + cat + '.png').convert('RGBA')
    on = base.copy()
    on.alpha_composite(mk, POS)
    on.alpha_composite(mk, POS)
    on.save(DST + 'btn_' + cat + '_on.png')
    on.save(DST + 'btn_' + cat + '_on_en.png')
    piezas.append((cat, base, on))
    print(cat, '· _on con máscara nueva en', POS)

# ── montaje de verificación: fila 3 (sonido) base | _on NUEVA | fila 1 del encaje.jpg
enc = Image.open(RAIZ + 'upload/encaje.jpg').convert('RGB').crop((0, 0, 1234, 149))
m1 = piezas[2][1].resize((618, 75), Image.LANCZOS)
m2 = piezas[2][2].resize((618, 75), Image.LANCZOS)
enc_r = enc.resize((618, 75), Image.LANCZOS)
mont = Image.new('RGBA', (650, 260), (10, 20, 40, 255))
mont.paste(m1, (16, 10), m1)
mont.paste(m2, (16, 95), m2)
mont.paste(enc_r, (16, 180))
mont.save(RAIZ + 'scripts/probe_out/ajus3_montaje.png')
print('montaje (base | _on nueva | referencia del dueño) → scripts/probe_out/ajus3_montaje.png')

# ── verificación numérica: la CASILLA del _on debe ser ORO (R-B alto) y la base no
a0 = np.array(piezas[2][1]).astype(int)
a1 = np.array(piezas[2][2]).astype(int)
zona = (slice(25, 125), slice(160, 1190))     # interior de la casilla
b = (a0[..., 0] - a0[..., 2]); d = (a1[..., 0] - a1[..., 2])
mb = b[zona].mean(); md = d[zona].mean()
print('R-B medio casilla base:', round(mb, 1), '· casilla _on:', round(md, 1),
      '→ dorado OK' if md > mb + 40 else '→ REVISAR')
