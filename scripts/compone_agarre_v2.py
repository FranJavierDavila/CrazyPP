#!/usr/bin/env python3
"""AVT2 · ORDEN 5 · composición 2×1 del AGARRE SHAKEHAND (3.ª revisión):
   vista PALMAR 3/4 + vista DORSAL 3/4 — confirma hoja saliendo por
   pulgar-índice, dedos envolviendo la madera en el hueco de la palma y
   muñeca alineada.
Lee avt2_agarre_v2_palmar.png y avt2_agarre_v2_dorsal.png del directorio
de capturas y escribe avt2_agarre_closeup_v2.png (1 fila × 2 columnas).

Uso: python3 scripts/compone_agarre_v2.py [dir_capturas]
     (por defecto /home/z/my-project/download)
"""
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

SALIDA = Path(sys.argv[1] if len(sys.argv) > 1 else '/home/z/my-project/download')
CELDA_W, CELDA_H = 900, 560    # celda escalada (las capturas son 1280×800)
MARGEN = 10
ETIQUETA_H = 44

FICHAS = [
    ('avt2_agarre_v2_palmar.png', 'VISTA PALMAR 3/4 — dedos envolviendo el mango'),
    ('avt2_agarre_v2_dorsal.png', 'VISTA DORSAL 3/4 — hoja por pulgar-índice'),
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
    fnt = fuente(24)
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
        d.text((x + 16, MARGEN + CELDA_H + 9), etiqueta, fill=(120, 220, 255), font=fnt)
        x += CELDA_W + MARGEN
    # cabecera del agarre
    d.text((MARGEN + 4, 2), 'AGARRE SHAKEHAND · avt2_agarre_closeup_v2 · hoja por pulgar-índice · mango en el hueco de la palma',
           fill=(255, 210, 120), font=fuente(18))
    destino = SALIDA / 'avt2_agarre_closeup_v2.png'
    lienzo.save(destino, optimize=True)
    kb = destino.stat().st_size / 1024
    print(f'  · composición 2×1: {destino.name} ({ancho}×{alto} px, {kb:.0f} KB)')


if __name__ == '__main__':
    main()
