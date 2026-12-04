#!/usr/bin/env python3
"""MJ1c · PÓSTERS DEL CARTEL 3D DE FIN DE PARTIDO con el ARTE DEL DUEÑO.

Los poster_*_win/lose.webp (v2.44, 27 nov) eran el arte ANTIGUO que el
dueño sigue viendo al terminar un partido. Se derivan de SU cartela
(upload/panel/partido_*_{ganado,perdido}.png, 1024×1024): recorte de la
sección trofeo+cintón (por encima de la banda grande, y < 0.64·H) y
composición centrada en 1024×1024 con aire abajo para el chip del
marcador y el de estadísticas que pinta createFanfareBanner.draw()."""
from PIL import Image
from pathlib import Path

RAIZ = Path('/home/z/my-project')
SRC = RAIZ / 'upload' / 'panel'
DST = RAIZ / 'public' / 'assets' / 'externos'

PARES = [  # (origen del dueño, destino webp)
    ('partido_es_ganado.png', 'poster_es_win.webp'),
    ('partido_es_perdido.png', 'poster_es_lose.webp'),
    ('partido_en_ganado.png', 'poster_en_win.webp'),
    ('partido_en_perdido.png', 'poster_en_lose.webp'),
]

RECORTE_H = 656     # banda grande del dueño empieza en 0.6504·1024 ≈ 666
Escala = 0.86       # 880 px de ancho, centrado
Y_POS = 100         # aire superior; abajo quedan ~360 px para los chips

for origen, destino in PARES:
    im = Image.open(SRC / origen).convert('RGBA')
    recorte = im.crop((0, 0, im.width, RECORTE_H))
    nw = int(1024 * Escala)
    nh = int(RECORTE_H * Escala)
    recorte = recorte.resize((nw, nh), Image.LANCZOS)
    lienzo = Image.new('RGBA', (1024, 1024), (0, 0, 0, 0))
    lienzo.paste(recorte, ((1024 - nw) // 2, Y_POS), recorte)
    salida = DST / destino
    lienzo.save(salida, 'WEBP', quality=88, method=4)
    print(f'✓ {destino}: {salida.stat().st_size} B')
print('4 pósters generados')
