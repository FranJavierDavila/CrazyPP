#!/usr/bin/env python3
"""AVT2 · ORDEN 4 (4.ª revisión) · composición 4×2 de la DERECHA I=0.90:
   8 frames cronológicos de UN solo golpe (armado → impacto → follow →
   recuperación) con etiqueta de fase — avt2_derecha_8frames.png.
Lee avt2_der8_cap_*.png (orden por número de frame) del directorio de
capturas y escribe avt2_derecha_8frames.png.

Uso: python3 scripts/compone_derecha_8frames.py [dir_capturas]
     (por defecto /home/z/my-project/download)
"""
import re
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

SALIDA = Path(sys.argv[1] if len(sys.argv) > 1 else '/home/z/my-project/download')
CELDA_W, CELDA_H = 620, 388     # celda escalada (las capturas son 1280×800)
MARGEN = 8
ETIQUETA_H = 34
COLS, FILAS = 4, 2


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
    caps = []
    for p in sorted(SALIDA.glob('avt2_der8_cap_*.png')):
        m = re.search(r'avt2_der8_cap_\d+_(\d+)_', p.name)
        if m:
            caps.append((int(m.group(1)), p))
    caps.sort()
    caps = caps[:COLS * FILAS]
    lienzo = Image.new('RGB',
                       (CELDA_W * COLS + MARGEN * (COLS + 1),
                        (CELDA_H + ETIQUETA_H) * FILAS + MARGEN * (FILAS + 1)),
                       (10, 12, 16))
    d = ImageDraw.Draw(lienzo)
    for i, (num, p) in enumerate(caps):
        col, fila = i % COLS, i // COLS
        x = MARGEN + col * (CELDA_W + MARGEN)
        y = MARGEN + fila * (CELDA_H + ETIQUETA_H + MARGEN)
        img = Image.open(p).convert('RGB').resize((CELDA_W, CELDA_H), Image.LANCZOS)
        lienzo.paste(img, (x, y))
        # etiqueta: la parte legible del nombre (fase del golpe)
        # etiqueta legible: hito + fase real del puente en el disparo
        resto = p.stem.replace(f'avt2_der8_cap_{num}_', '')
        fase = ('swing (impacto)' if '_swing' in resto else
            'follow' if '_follow' in resto else
            'idle' if '_idle' in resto else 'prepare')
        clave = resto.replace('_prepare', '').replace('_swing', '') \
            .replace('_follow', '').replace('_idle', '')
        nombre_clave = {
            'aprox': 'armado (aproximación)',
            'carga': 'carga final',
            't3': 'contacto',
            't4': 'post-contacto (1)',
            't5': 'post-contacto (2)',
            't6': 'acompañamiento',
            't7': 'follow tardío',
            't8': 'recuperación',
        }.get(clave, clave)
        etiqueta = f'F{num + 1} · {nombre_clave} · fase {fase}'
        d.rectangle([x, y + CELDA_H, x + CELDA_W, y + CELDA_H + ETIQUETA_H],
                    fill=(16, 22, 32))
        d.text((x + 10, y + CELDA_H + 7), etiqueta[:70], fill=(120, 220, 255), font=fnt)
    salida = SALIDA / 'avt2_derecha_8frames.png'
    lienzo.save(salida)
    print(f'  · compuesta {salida.name} ({len(caps)} frames {COLS}×{FILAS})')


if __name__ == '__main__':
    main()
