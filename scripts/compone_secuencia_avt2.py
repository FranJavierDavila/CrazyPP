#!/usr/bin/env python3
"""AVT2 · ORDEN 5 · composición 2×2 del rally real etiquetada por fase:
   guardia lista · preparación/backswing · impacto derecha · impacto revés.
Lee avt2_fase{1..4}_*.png del directorio de capturas y escribe
avt2_secuencia_4fases.png (2 columnas × 2 filas, etiqueta por celda).

Uso: python3 scripts/compone_secuencia_avt2.py [dir_capturas]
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
    ('avt2_fase1_guardia.png', '1 · GUARDIA LISTA'),
    ('avt2_fase2_preparacion.png', '2 · PREPARACIÓN / BACKSWING'),
    ('avt2_fase3_impacto_derecha.png', '3 · IMPACTO DERECHA'),
    ('avt2_fase4_impacto_reves.png', '4 · IMPACTO REVÉS'),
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
    fnt = fuente(26)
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
    alto = (CELDA_H + ETIQUETA_H) * 2 + MARGEN * 3
    lienzo = Image.new('RGB', (ancho, alto), (10, 12, 16))
    pos = [(MARGEN, MARGEN), (MARGEN * 2 + CELDA_W, MARGEN),
           (MARGEN, MARGEN * 2 + CELDA_H + ETIQUETA_H),
           (MARGEN * 2 + CELDA_W, MARGEN * 2 + CELDA_H + ETIQUETA_H)]
    d = ImageDraw.Draw(lienzo)
    for (img, etiqueta), (x, y) in zip(celdas, pos):
        if img is not None:
            lienzo.paste(img, (x, y))
        # etiqueta bajo la celda
        d.rectangle([x, y + CELDA_H, x + CELDA_W, y + CELDA_H + ETIQUETA_H],
                    fill=(16, 22, 32))
        d.text((x + 16, y + CELDA_H + 9), etiqueta, fill=(120, 220, 255), font=fnt)
    destino = SALIDA / 'avt2_secuencia_4fases.png'
    lienzo.save(destino, optimize=True)
    kb = destino.stat().st_size / 1024
    print(f'  · composición 2×2: {destino.name} ({ancho}×{alto} px, {kb:.0f} KB)')

if __name__ == '__main__':
    main()
