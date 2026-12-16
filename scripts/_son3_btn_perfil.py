#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""SON3 · genera el arte del botón PERFIL de la cartela ENTRENA
(assets/ui/UI_Default/Entrena/btn_perfil.png + _on).

Estilo calado de los botones del dueño (Entrena/btn_*.png 512×128):
cuerpo navy degradado + borde cian brillante + icono blanco a la izquierda.
El botón PERFIL es CUADRADO (128×128 de hit, espejo del «volver») en la
esquina superior derecha de la cartela: placa redondeada + icono de
usuario. El rótulo NO va horneado (el motor pinta T()). El _on replica el
estado dorado de los botones del dueño (el cuerpo pasa a oro/cobre).
"""
from PIL import Image, ImageDraw, ImageFilter

S = 256   # lienzo 2× del hit 128×128 (nitidez en el casco)
R = 52    # radio de las esquinas

def placa(body_top, body_bot, borde):
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    # cuerpo: rectángulo redondeado con degradado vertical
    grad = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    gd = ImageDraw.Draw(grad)
    for y in range(S):
        t = y / (S - 1)
        gd.line([(0, y), (S, y)],
                fill=(int(body_top[0] + (body_bot[0] - body_top[0]) * t),
                      int(body_top[1] + (body_bot[1] - body_top[1]) * t),
                      int(body_top[2] + (body_bot[2] - body_top[2]) * t), 255))
    mask = Image.new('L', (S, S), 0)
    md = ImageDraw.Draw(mask)
    md.rounded_rectangle([10, 10, S - 10, S - 10], radius=R, fill=255)
    im.paste(grad, (0, 0), mask)
    # brillo superior (gloss del arte del dueño)
    gloss = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    gld = ImageDraw.Draw(gloss)
    gld.rounded_rectangle([14, 14, S - 14, S // 2], radius=R - 6,
                          fill=(255, 255, 255, 26))
    gloss = gloss.filter(ImageFilter.GaussianBlur(6))
    im.alpha_composite(gloss)
    # borde cian
    d.rounded_rectangle([10, 10, S - 10, S - 10], radius=R,
                        outline=borde, width=7)
    # icono USUARIO (cabeza + hombros) en blanco, centrado-derecha
    cx = S // 2 + 8
    blanco = (255, 255, 255, 242)
    # cabeza
    d.ellipse([cx - 34, 62, cx + 34, 130], fill=blanco)
    # hombros (arco)
    d.pieslice([cx - 56, 132, cx + 56, 232], 180, 360, fill=blanco)
    return im

# base: navy (colores muestreados del arte del dueño: cuerpo (2,43,95) →
# azul vivo abajo, borde cian (66,234,252))
base = placa((2, 43, 95), (10, 96, 190), (66, 234, 252, 255))
base.save('/home/z/my-project/prod-repo/public/assets/ui/UI_Default/'
          'Entrena/btn_perfil.png')

# _on: cuerpo ORO/COBRE (estado activo del arte del dueño ~(144,63,1))
on = placa((150, 66, 5), (214, 130, 22), (255, 214, 120, 255))
on.save('/home/z/my-project/prod-repo/public/assets/ui/UI_Default/'
        'Entrena/btn_perfil_on.png')

# variantes _en idénticas (el arte del dueño no hornea texto — así lo hace
# él también: btn_* y btn_*_en son md5 idénticos)
import shutil
for suf in ('', '_on'):
    shutil.copyfile(
        '/home/z/my-project/prod-repo/public/assets/ui/UI_Default/'
        f'Entrena/btn_perfil{suf}.png',
        '/home/z/my-project/prod-repo/public/assets/ui/UI_Default/'
        f'Entrena/btn_perfil{suf}_en.png')
print('btn_perfil.png · _on · _en · _on_en generados (256×256)')
