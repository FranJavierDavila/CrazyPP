#!/usr/bin/env python3
"""FASE 205 · TIENDA — composición de los fondos de la cartela.

Toma upload/tienda_es.png y tienda_en.png (3200×2200, RGBA del dueño) y
compone public/assets/ui/UI_Default/Tienda/fondo.png / fondo_en.png a
2600×1400 (el lienzo de la panela DEDICADA del juego) SIN distorsión:
· cada banda opaca se reescala a escala UNIFORME k = 2600/3200 = 0.8125.
· la banda central transparente (donde el mockup coloca las promos) se
  rellena con un degradado navy y absorbe el recorte vertical.
· separadores amarillos conservados.
También: copia la máscara de selección (mascara.png) y genera el icono
shop.png del menú principal en el estilo de los iconos de la casa
(disco navy + aro azul + glifo dorado).
Imprime el JSON de constantes de maquetación que consume el pintor.
"""
from PIL import Image, ImageDraw
import json
import os

RAIZ = '/home/z/my-project'
K = 2600 / 3200.0

# bandas del arte (medidas con fase205_mide.py / sondas de píxel)
BANDAS = [
    ('b1', 0, 261),        # banner TIENDA + caja de monedas (fondo transparente)
    ('sep', 261, 269),
    ('b2', 269, 923),      # MÁS VENDIDOS + 3 paneles + RECARGAR (gris opaco)
    ('sep', 923, 931),
    ('b3', 931, 1713),     # banda PROMOS (transparente → navy)
    ('sep', 1713, 1721),
    ('b4', 1721, 2200),    # fila de 8 categorías (gris opaco)
]

FIJOS = 0
for _, a, b in BANDAS:
    if a != 931:
        FIJOS += round((b - a) * K)
H_PROMOS = 1400 - FIJOS          # la banda navy absorbe el resto


def compone(origen, destino):
    art = Image.open(origen).convert('RGBA')
    lienz = Image.new('RGBA', (2600, 1400), (4, 16, 38, 255))
    y = 0
    for nombre, a, b in BANDAS:
        h_art = b - a
        if nombre == 'b3':
            # banda navy de PROMOS (el dueño la dejó vacía a propósito)
            g = Image.new('RGBA', (2600, H_PROMOS))
            d = ImageDraw.Draw(g)
            for i in range(H_PROMOS):
                t = i / max(1, H_PROMOS - 1)
                d.line([(0, i), (2600, i)],
                       fill=(int(4 + 6 * (1 - t)), int(22 + 14 * (1 - t)),
                             int(50 + 26 * (1 - t)), 255))
            lienz.paste(g, (0, y))
            y += H_PROMOS
            continue
        h_t = round(h_art * K)
        tira = art.crop((0, a, 3200, b)).resize((2600, h_t),
                                                Image.LANCZOS)
        if nombre == 'b1':
            # relleno azul tras la banda transparente superior
            g = Image.new('RGBA', (2600, h_t))
            d = ImageDraw.Draw(g)
            for i in range(h_t):
                t = i / max(1, h_t - 1)
                d.line([(0, i), (2600, i)],
                       fill=(int(13 - 5 * t), int(61 - 22 * t),
                             int(145 - 30 * t), 255))
            g.alpha_composite(tira)
            tira = g
        lienz.alpha_composite(tira, (0, y))
        y += h_t
    lienz.convert('RGB').save(destino, 'PNG')
    print('compuesto', destino, lienz.size)


def icono_shop(destino):
    """Icono TIENDA estilo casa: disco navy, aro azul, bolsa dorada+moneda."""
    S = 256
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    cx, cy = S / 2, S / 2
    # disco navy con leve gradiente radial (como icono_ajustes)
    for i in range(S // 2, 0, -1):
        t = i / (S / 2)
        d.ellipse([cx - i, cy - i, cx + i, cy + i],
                  fill=(int(13 + 18 * t), int(27 + 30 * t),
                        int(58 + 44 * t), 255))
    # aro azul + filo exterior claro
    d.ellipse([6, 6, S - 6, S - 6], outline=(30, 130, 240, 255), width=7)
    d.ellipse([14, 14, S - 14, S - 14], outline=(120, 200, 255, 180), width=2)
    # bolsa de la compra dorada
    bx0, by0, bx1, by1 = 78, 108, 178, 196
    d.rounded_rectangle([bx0, by0, bx1, by1], 14,
                        fill=(244, 180, 26, 255), outline=(120, 74, 6, 255),
                        width=5)
    d.arc([98, 62, 158, 122], 180, 360, fill=(120, 74, 6, 255), width=9)
    # moneda superpuesta (arriba-derecha de la bolsa)
    mx, my, mr = 172, 96, 34
    d.ellipse([mx - mr, my - mr, mx + mr, my + mr],
              fill=(255, 214, 64, 255), outline=(140, 92, 8, 255), width=5)
    d.text((mx - 11, my - 17), '$', fill=(150, 96, 10, 255),
           font_size=34)
    im.save(destino)
    print('icono', destino)


os.makedirs(RAIZ + '/CrazyPP/public/assets/ui/UI_Default/Tienda', exist_ok=True)
compone(RAIZ + '/upload/tienda_es.png',
        RAIZ + '/CrazyPP/public/assets/ui/UI_Default/Tienda/fondo.png')
compone(RAIZ + '/upload/tienda_en.png',
        RAIZ + '/CrazyPP/public/assets/ui/UI_Default/Tienda/fondo_en.png')

# máscara de selección (amarillo translúcido con alfa, tal cual el dueño)
import shutil
shutil.copy(RAIZ + '/upload/mascara.png',
            RAIZ + '/CrazyPP/public/assets/ui/UI_Default/Tienda/mascara.png')
print('máscara copiada')

icono_shop(RAIZ + '/CrazyPP/public/assets/externos/shop.png')

# — constantes de maquetación (target 2600×1400) para el pintor —
KX = lambda x: round(x * K)
centros_art = [282, 670, 1053, 1424, 1787, 2160, 2538, 2910]
const = {
    'k': K,
    'y_b1': [0, 212], 'y_sep1': [212, 218], 'y_b2': [218, 749],
    'y_promos': [755, 755 + H_PROMOS],
    'y_b4': [1400 - round(479 * K), 1400],
    'monedas': [KX(2655), KX(35), KX(3110) - KX(2655), KX(190) - KX(35)],
    'paneles': [
        [KX(54), KX(553), KX(880) - KX(54), KX(893) - KX(553)],
        [KX(890), KX(553), KX(1687) - KX(890), KX(893) - KX(553)],
        [KX(1701), KX(553), KX(2498) - KX(1701), KX(893) - KX(553)],
    ],
    'recarga': [KX(2576), KX(568), KX(3120) - KX(2576), KX(890) - KX(568)],
    'btns': [[round(c * K) - 138, 1034, 276, 333] for c in centros_art],
}
print(json.dumps(const, indent=1))
