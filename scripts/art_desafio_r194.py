#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""r194 · FASE 194 · arte del RETO DEL DÍA.

Genera, clonando la SILUETA y los gradientes del arte existente del dueño:
  · public/assets/externos/icono_desafio.png            (256×256 medallón)
  · public/assets/ui/UI_Default/Jugar/btn_desafio.png        (512×128 azul)
  · public/assets/ui/UI_Default/Jugar/btn_desafio_on.png     (512×128 dorado)
  · gemelas _en idénticas (convención r161 verificada con sha256)

El recurso grande (Jugar/desafio.png) lo genera la IA (art_desafio_recurso.mjs).
"""
from PIL import Image, ImageDraw, ImageFilter
import hashlib
import os

RAIZ = '/home/z/my-project'
JUGAR = os.path.join(RAIZ, 'public/assets/ui/UI_Default/Jugar')
EXTERN = os.path.join(RAIZ, 'public/assets/externos')

BASE = Image.open(os.path.join(JUGAR, 'btn_maquina.png')).convert('RGBA')
MASK = BASE.split()[3]   # silueta EXACTA del botón del dueño


def gradiente(mascara, paradas, tam):
    """Rellena la silueta con un gradiente vertical por paradas (y, rgb)."""
    w, h = tam
    col = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    cd = ImageDraw.Draw(col)
    for y in range(h):
        # interpolar entre paradas
        t = y / max(1, h - 1)
        lo, hi = paradas[0], paradas[-1]
        for i in range(len(paradas) - 1):
            if paradas[i][0] <= t <= paradas[i + 1][0]:
                lo, hi = paradas[i], paradas[i + 1]
                break
        span = max(1e-6, hi[0] - lo[0])
        f = (t - lo[0]) / span
        f = min(1.0, max(0.0, f))
        rgb = tuple(int(lo[1][k] + (hi[1][k] - lo[1][k]) * f) for k in range(3))
        cd.line([(0, y), (w, y)], fill=rgb + (255,))
    out = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    out.paste(col, (0, 0), mascara)
    return out


def borde_luz(mascara, color, grosor=3):
    """Aro exterior brillante: borde de la silueta engrosado y difuminado."""
    erodida = mascara.filter(ImageFilter.MinFilter(grosor * 2 + 1))
    borde = Image.new('RGBA', mascara.size, (0, 0, 0, 0))
    dif = Image.new('L', mascara.size, 0)
    dif.paste(mascara, (0, 0))
    # borde = mascara - erodida
    from PIL import ImageChops
    anillo = ImageChops.subtract(mascara, erodida)
    tmp = Image.new('RGBA', mascara.size, color + (255,))
    borde.paste(tmp, (0, 0), anillo)
    borde = borde.filter(ImageFilter.GaussianBlur(1.2))
    return borde


def brillo_diagonal(im, mascara):
    """El reflejo glossy del canto superior-izquierdo del arte del dueño."""
    w, h = im.size
    luz = Image.new('L', (w, h), 0)
    ld = ImageDraw.Draw(luz)
    ld.polygon([(0, 0), (w, 0), (w, 26), (0, 92)], fill=70)
    ld.polygon([(0, 0), (w * 0.55, 0), (0, 70)], fill=60)
    luz = luz.filter(ImageFilter.GaussianBlur(6))
    tmp = Image.new('RGBA', (w, h), (255, 255, 255, 0))
    blanco = Image.new('RGBA', (w, h), (235, 248, 255, 255))
    tmp.paste(blanco, (0, 0), luz)
    tmp.putalpha(ImageChops_multiply(tmp.split()[3], mascara))
    out = Image.alpha_composite(im, tmp)
    return out


def ImageChops_multiply(a, b):
    from PIL import ImageChops
    return ImageChops.multiply(a, b)


def boton(paradas_azul, rim):
    """Un botón 512×128 con la silueta del dueño y el GLIFO calendario."""
    im = gradiente(MASK, paradas_azul, (512, 128))
    im = Image.alpha_composite(im, borde_luz(MASK, rim, 3))
    im = brillo_diagonal(im, MASK)
    # GLIFO: calendario con rayo (blanco + navy + amarillo) en la caja izquierda
    d = ImageDraw.Draw(im)
    cx, cy = 78, 64   # centro del icono (zona del robot original)
    # pestañas del calendario
    d.rounded_rectangle([cx - 34, cy - 40, cx - 22, cy - 22], 4, fill=(245, 248, 252, 255))
    d.rounded_rectangle([cx + 22, cy - 40, cx + 34, cy - 22], 4, fill=(245, 248, 252, 255))
    # cuerpo blanco
    d.rounded_rectangle([cx - 40, cy - 32, cx + 40, cy + 40], 10, fill=(245, 248, 252, 255))
    # banda de cabecera navy
    d.rounded_rectangle([cx - 40, cy - 32, cx + 40, cy - 8], 10, fill=(8, 34, 66, 255))
    d.rectangle([cx - 40, cy - 20, cx + 40, cy - 8], fill=(8, 34, 66, 255))
    # puntos de la rejilla (navy)
    for ix in (-22, 0, 22):
        for iy in (4, 22):
            d.ellipse([cx + ix - 5, cy + iy - 5, cx + ix + 5, cy + iy + 5],
                      fill=(10, 46, 86, 255))
    # RAYO amarillo sobre el calendario
    d.polygon([(cx + 34, cy - 18), (cx + 6, cy + 18), (cx + 20, cy + 18),
               (cx + 8, cy + 46), (cx + 44, cy + 4), (cx + 28, cy + 4),
               (cx + 44, cy - 18)], fill=(255, 203, 40, 255))
    d.line([(cx + 34, cy - 18), (cx + 44, cy - 18)], fill=(180, 120, 0, 255), width=2)
    return im


def guarda(im, ruta):
    im.save(ruta, 'PNG', optimize=True)
    print('·', os.path.relpath(ruta, RAIZ), im.size,
          hashlib.sha256(open(ruta, 'rb').read()).hexdigest()[:12])


# —— gradientes MEDIDOS del arte existente (muestreo btn_maquina / _on) ——
AZUL = [
    (0.00, (75, 231, 246)),   # cian del canto superior
    (0.10, (43, 206, 239)),
    (0.24, (11, 94, 160)),
    (0.50, (0, 42, 99)),      # núcleo oscuro
    (0.78, (0, 62, 133)),
    (0.92, (6, 86, 147)),
    (1.00, (24, 128, 200)),
]
DORADO = [
    (0.00, (255, 239, 89)),
    (0.10, (231, 140, 14)),
    (0.24, (174, 94, 8)),
    (0.50, (127, 53, 0)),
    (0.78, (177, 84, 2)),
    (0.92, (216, 122, 10)),
    (1.00, (255, 190, 60)),
]

boton(AZUL, (64, 230, 250)).save
im_azul = boton(AZUL, (64, 230, 250))
im_dorado = boton(DORADO, (255, 239, 89))
guarda(im_azul, os.path.join(JUGAR, 'btn_desafio.png'))
guarda(im_dorado, os.path.join(JUGAR, 'btn_desafio_on.png'))
guarda(im_azul, os.path.join(JUGAR, 'btn_desafio_en.png'))
guarda(im_dorado, os.path.join(JUGAR, 'btn_desafio_on_en.png'))


# ————— MEDALLÓN 256×256 (convención ICONOS_MENUS: esfera navy + sol amarillo) —————
def medallon():
    S = 256
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    # esfera navy con gradiente radial (más clara arriba)
    for r in range(S // 2, 0, -1):
        t = r / (S / 2)
        # borde azulado claro → núcleo navy
        rgb = (int(38 + 52 * (1 - t) ** 0.2), int(60 + 84 * (1 - t) ** 0.2),
               int(110 + 96 * (1 - t) ** 0.2))
        d.ellipse([S / 2 - r, S / 2 - r, S / 2 + r, S / 2 + r], fill=rgb)
    # aro exterior
    d.ellipse([4, 4, S - 4, S - 4], outline=(64, 128, 200, 255), width=6)
    # brillo superior (gloss)
    glos = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glos)
    gd.ellipse([S * 0.22, S * 0.08, S * 0.78, S * 0.44], fill=(255, 255, 255, 70))
    glos = glos.filter(ImageFilter.GaussianBlur(8))
    im = Image.alpha_composite(im, glos)
    # sol amarillo central + reborde blanco
    d = ImageDraw.Draw(im)
    d.ellipse([S * 0.26, S * 0.26, S * 0.74, S * 0.74], fill=(245, 248, 252, 255))
    d.ellipse([S * 0.30, S * 0.30, S * 0.70, S * 0.70], fill=(255, 196, 21, 255))
    # GLIFO: calendario navy con rayo blanco (espejo del botón)
    cx, cy = S / 2, S / 2
    d.rounded_rectangle([cx - 26, cy - 28, cx + 26, cy + 24], 7, fill=(16, 42, 84, 255))
    d.rounded_rectangle([cx - 26, cy - 28, cx + 26, cy - 12], 7, fill=(255, 255, 255, 255))
    d.rectangle([cx - 26, cy - 20, cx + 26, cy - 12], fill=(255, 255, 255, 255))
    d.rounded_rectangle([cx - 18, cy - 36, cx - 10, cy - 26], 3, fill=(255, 255, 255, 255))
    d.rounded_rectangle([cx + 10, cy - 36, cx + 18, cy - 26], 3, fill=(255, 255, 255, 255))
    # rayo amarillo
    d.polygon([(cx + 16, cy - 8), (cx - 2, cy + 12), (cx + 8, cy + 12),
               (cx + 0, cy + 28), (cx + 22, cy + 4), (cx + 12, cy + 4),
               (cx + 22, cy - 8)], fill=(255, 196, 21, 255))
    return im


guarda(medallon(), os.path.join(EXTERN, 'icono_desafio.png'))
print('ARTE OK')
