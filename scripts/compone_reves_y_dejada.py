#!/usr/bin/env python3
"""AVT2 · ORDEN 4 (4.ª revisión) · composición 2×2 REVÉS + DEJADA:
   armado / impacto / follow del revés (fila superior) y la ZANCADA de la
   dejada (bola corta, lungeT alto) en la celda inferior —
   avt2_reves_y_dejada.png.
Lee avt2_rev2_cap_*_{armado,impacto,follow}.png y avt2_dejada_lunge.png.

Uso: python3 scripts/compone_reves_y_dejada.py [dir_capturas]
"""
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

SALIDA = Path(sys.argv[1] if len(sys.argv) > 1 else '/home/z/my-project/download')
CELDA_W, CELDA_H = 620, 388
MARGEN = 8
ETIQUETA_H = 34


def fuente(tam):
    for ruta in ('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
                 '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'):
        try:
            return ImageFont.truetype(ruta, tam)
        except Exception:
            continue
    return ImageFont.load_default()


def main():
    fnt = fuente(19)
    def busca(prefijo):
        cand = sorted(SALIDA.glob(prefijo))
        return str(cand[0]) if cand else None
    celdas = [
        (busca('avt2_rev2_cap_0_*'), 'REVÉS · 1 · ARMADO (prepare)'),
        (busca('avt2_rev2_cap_1_*'), 'REVÉS · 2 · IMPACTO (swing)'),
        (busca('avt2_rev2_cap_2_*'), 'REVÉS · 3 · FOLLOW (acompañamiento)'),
        (busca('avt2_dejada_lunge*.png'), 'DEJADA · bola corta → ZANCADA (lungeT)'),
    ]
    lienzo = Image.new('RGB',
                       (CELDA_W * 2 + MARGEN * 3,
                        (CELDA_H + ETIQUETA_H) * 2 + MARGEN * 3),
                       (10, 12, 16))
    d = ImageDraw.Draw(lienzo)
    for i, (ficha, etiqueta) in enumerate(celdas):
        col, fila = i % 2, i // 2
        x = MARGEN + col * (CELDA_W + MARGEN)
        y = MARGEN + fila * (CELDA_H + ETIQUETA_H + MARGEN)
        p = Path(ficha) if ficha else None
        if p and p.exists():
            img = Image.open(p).convert('RGB').resize((CELDA_W, CELDA_H), Image.LANCZOS)
            lienzo.paste(img, (x, y))
        else:
            d.rectangle([x, y, x + CELDA_W, y + CELDA_H], fill=(24, 28, 36))
        d.rectangle([x, y + CELDA_H, x + CELDA_W, y + CELDA_H + ETIQUETA_H],
                    fill=(16, 22, 32))
        d.text((x + 10, y + CELDA_H + 7), etiqueta, fill=(120, 220, 255), font=fnt)
    salida = SALIDA / 'avt2_reves_y_dejada.png'
    lienzo.save(salida)
    print(f'  · compuesta {salida.name} (2×2 revés + dejada)')


if __name__ == '__main__':
    main()
