#!/usr/bin/env python3
"""AVT2 · ORDEN 4 (4.ª revisión) · composición 2×1 del AGARRE con los 3
   puntos de contacto reales: vista PALMAR (dedos envolviendo la madera en
   el túnel) + vista DORSAL (hoja por la horquilla, pulgar a la goma de
   derecha) — avt2_agarre_closeup_v3.png (mano+pala al 70 % de la caja).
Lee avt2_agarre_v3_palmar.png y avt2_agarre_v3_dorsal.png.

Uso: python3 scripts/compone_agarre_v3.py [dir_capturas]
"""
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

SALIDA = Path(sys.argv[1] if len(sys.argv) > 1 else '/home/z/my-project/download')
CELDA_W, CELDA_H = 900, 560
MARGEN = 10
ETIQUETA_H = 44

FICHAS = [
    ('avt2_agarre_v3_palmar.png',
     'PALMAR 3/4 — túnel de agarre real: mango envuelto por Middle/Ring/Pinky (cuello en la horquilla)'),
    ('avt2_agarre_v3_dorsal.png',
     'DORSAL 3/4 — hoja saliendo por pulgar-índice · pulgar a la base de la goma de derecha'),
]


def fuente(tam):
    for ruta in ('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
                 '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'):
        try:
            return ImageFont.truetype(ruta, tam)
        except Exception:
            continue
    return ImageFont.load_default()


def main():
    fnt = fuente(20)
    celdas = []
    for ficha, etiqueta in FICHAS:
        p = SALIDA / ficha
        if not p.exists():
            print(f'  · falta {ficha} — celda vacía')
            celdas.append((None, etiqueta))
            continue
        img = Image.open(p).convert('RGB')
        img = img.resize((CELDA_W, CELDA_H), Image.LANCZOS)
        celdas.append((img, etiqueta))
    ancho = CELDA_W * 2 + MARGEN * 3
    alto = CELDA_H + ETIQUETA_H + MARGEN * 2
    lienzo = Image.new('RGB', (ancho, alto), (10, 12, 16))
    d = ImageDraw.Draw(lienzo)
    x = MARGEN
    for (img, etiqueta) in celdas:
        if img is not None:
            lienzo.paste(img, (x, MARGEN))
        d.rectangle([x, MARGEN + CELDA_H, x + CELDA_W, MARGEN + CELDA_H + ETIQUETA_H],
                    fill=(16, 22, 32))
        d.text((x + 14, MARGEN + CELDA_H + 10), etiqueta, fill=(120, 220, 255), font=fnt)
        x += CELDA_W + MARGEN
    salida = SALIDA / 'avt2_agarre_closeup_v3.png'
    lienzo.save(salida)
    print(f'  · compuesta {salida.name} (2×1 palmar + dorsal)')


if __name__ == '__main__':
    main()
