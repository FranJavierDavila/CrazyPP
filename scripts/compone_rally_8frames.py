#!/usr/bin/env python3
"""AVT2 · ORDEN 5 · tira CRONOLÓGICA de 8 frames de un rally REAL:
   guardia → armado → aceleración → impacto → follow-through →
   recuperación, en derecha rápida y revés (4 columnas × 2 filas).
Lee avt2_rally_cap_*_*.png del directorio de capturas (en orden
cronológico por el sufijo numérico) y escribe avt2_rally_8frames.png.

Uso: python3 scripts/compone_rally_8frames.py [dir_capturas]
     (por defecto /home/z/my-project/download)
"""
import re
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

SALIDA = Path(sys.argv[1] if len(sys.argv) > 1 else '/home/z/my-project/download')
CELDA_W, CELDA_H = 640, 400    # celda escalada (las capturas son 1280×800)
MARGEN = 8
ETIQUETA_H = 34
NCOL, NFIL = 4, 2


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
    pat = re.compile(r'avt2_rally_cap_(\d+)_(\d+)_(.+)\.png$')
    fichas = []
    for p in sorted(SALIDA.glob('avt2_rally_cap_*.png')):
        m = pat.search(p.name)
        if m:
            fichas.append((int(m.group(1)), int(m.group(2)), m.group(3), p))
    fichas.sort(key=lambda t: (t[0], t[1]))
    fichas = [(a[1], a[2], a[3]) for a in fichas]
    fichas = fichas[:NCOL * NFIL]
    print(f'  · frames del rally: {len(fichas)}')
    ancho = CELDA_W * NCOL + MARGEN * (NCOL + 1)
    alto = (CELDA_H + ETIQUETA_H) * NFIL + MARGEN * (NFIL + 1) + 30
    lienzo = Image.new('RGB', (ancho, alto), (10, 12, 16))
    d = ImageDraw.Draw(lienzo)
    d.text((MARGEN + 4, 4),
           'RALLY REAL · avt2_rally_8frames · guardia → armado → aceleración → impacto → follow → recuperación (derecha rápida y revés)',
           fill=(255, 210, 120), font=fuente(16))
    for i, (_, clave, p) in enumerate(fichas):
        col, fil = i % NCOL, i // NCOL
        x = MARGEN + col * (CELDA_W + MARGEN)
        y = 30 + MARGEN + fil * (CELDA_H + ETIQUETA_H + MARGEN)
        img = Image.open(p).convert('RGB').resize((CELDA_W, CELDA_H), Image.LANCZOS)
        lienzo.paste(img, (x, y))
        num = i + 1
        d.rectangle([x, y + CELDA_H, x + CELDA_W, y + CELDA_H + ETIQUETA_H],
                    fill=(16, 22, 32))
        d.text((x + 10, y + CELDA_H + 7), f'{num} · {clave}',
               fill=(120, 220, 255), font=fnt)
    destino = SALIDA / 'avt2_rally_8frames.png'
    lienzo.save(destino, optimize=True)
    kb = destino.stat().st_size / 1024
    print(f'  · composición 4×2: {destino.name} ({ancho}×{alto} px, {kb:.0f} KB)')


if __name__ == '__main__':
    main()
