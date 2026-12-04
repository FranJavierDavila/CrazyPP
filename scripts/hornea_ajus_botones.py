#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""AJUS2 · hornea los 6 botones de la cartela de Ajustes desde el sprite del
dueño (fondo.png 1234×942, 6 filas de ~1234×148) + MÁSCARA dorada (mascara.png
145×144, alfa natural ≤153) centrada en el disco del icono (76,74) para la
variante _on (estado seleccionado — mockup «botón pulsado»).
Salida: public/assets/ui/UI_Default/Ajustes/btn_<cat>.png y _on.png (12) +
GEMELAS _en idénticas (convención r161 — el rótulo lo dibuja T() vivo,
el arte es idioma-neutral: sin ellas el smoke/Producción da 12×404 en
inglés) + montaje de verificación en scripts/probe_out/ajus2_montaje.png."""
from PIL import Image
import numpy as np
import os

RAIZ = '/home/z/my-project/'
SRC = RAIZ + 'upload/ajustes_extract/'
DST = RAIZ + 'public/assets/ui/UI_Default/Ajustes/'
os.makedirs(DST, exist_ok=True)
os.makedirs(RAIZ + 'scripts/probe_out', exist_ok=True)

FILAS = [0, 159, 318, 477, 635, 794]     # y de arranque de cada fila (medido)
H = 149                                   # alto uniforme de recorte
CATS = ['juego', 'sala', 'sonido', 'visual', 'rendi', 'pala']
DISCO = (76, 74)                          # centro del icono en la fila (medido)

sp = Image.open(SRC + 'fondo.png').convert('RGBA')
mk = Image.open(SRC + 'mascara.png').convert('RGBA')

piezas = []
for i, cat in enumerate(CATS):
    y0 = FILAS[i]
    fila = sp.crop((0, y0, 1234, min(y0 + H, sp.height)))
    lienzo = Image.new('RGBA', (1234, H), (0, 0, 0, 0))
    lienzo.paste(fila, (0, 0), fila)
    base = lienzo
    on = lienzo.copy()
    # máscara centrada en el disco (76, 74): el icono izquierdo SELECCIONADO.
    # DOBLE PASADA: el alfa nativo de la máscara (≤153 = 60 %) cae por
    # debajo del dorado del mockup «botón pulsado» del dueño (disco RGB
    # medio 210,146,62) — dos pasadas dan alfa efectivo ≈84 % conservando
    # el sombreado del icono, como en el mockup.
    mx = DISCO[0] - mk.width // 2
    my = DISCO[1] - mk.height // 2
    on.alpha_composite(mk, (mx, my))
    on.alpha_composite(mk, (mx, my))
    base.save(DST + 'btn_' + cat + '.png')
    on.save(DST + 'btn_' + cat + '_on.png')
    # r161 · gemelas _en BYTE-IDENTICAS (rótulo vivo, arte sin texto)
    base.save(DST + 'btn_' + cat + '_en.png')
    on.save(DST + 'btn_' + cat + '_on_en.png')
    piezas.append((cat, base, on))
    print(cat, 'base', base.size, '· on con máscara en', (mx, my))

# ── montaje de verificación: fila 3 (sonido) base | _on | disco pulsado real ──
mock = Image.open(SRC + 'mockup_boton pulsado.jpg').convert('RGB')
real = mock.crop((352, 396, 510, 550))    # disco pulsado del dueño (medido)
m1 = piezas[2][1].resize((494, 60), Image.LANCZOS)
m2 = piezas[2][2].resize((494, 60), Image.LANCZOS)
real_r = real.resize((234, 220))
mont = Image.new('RGBA', (760, 240), (10, 20, 40, 255))
mont.paste(m1, (10, 10), m1)
mont.paste(m2, (10, 80), m2)
mont.paste(real_r, (10, 148))
mont.save(RAIZ + 'scripts/probe_out/ajus2_montaje.png')
print('montaje → scripts/probe_out/ajus2_montaje.png')

# verificación numérica: el _on del disco debe ser ORO (R-B alto) y la base no
# (r214b · la condición ANTES medía la imagen ENTERA y cantaba «REVISAR»
#  siempre — ahora usa el recorte zona del disco, igual que las medias)
a0 = np.array(piezas[2][1]); a1 = np.array(piezas[2][2])
d = (a1[:, :, 0].astype(int) - a1[:, :, 2].astype(int))
b = (a0[:, :, 0].astype(int) - a0[:, :, 2].astype(int))
zona = (slice(21, 128), slice(21, 128))
mb = b[zona].mean(); md = d[zona].mean()
print('R-B medio disco base:', round(mb, 1),
      '· disco _on:', round(md, 1),
      '→ dorado OK' if md > mb + 40 else '→ REVISAR')
