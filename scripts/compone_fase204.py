#!/usr/bin/env python3
# compone_fase204.py · composiciones etiquetadas del dueño (fase 204)
#   modo golpes: avt2_guardia_y_golpes.png  (2×2 · 1 Guardia · 2 Impacto
#                Derecha · 3 Impacto Revés · 4 Estocada / Dejada)
#   modo saque:  avt2_saque_mano_izq.png   (2×1 · 1 Hold en palma
#                (serve_cup) · 2 Toss soltando bola (serve_release))
import sys
from PIL import Image, ImageDraw

SALIDA = sys.argv[1] if len(sys.argv) > 1 else '/home/z/my-project/download'
MODO = sys.argv[2] if len(sys.argv) > 2 else 'golpes'
AZUL = (55, 224, 255)
BLANCO = (234, 252, 255)


def carga(nombre, ancho, alto):
    try:
        im = Image.open(f'{SALIDA}/{nombre}').convert('RGB')
        # recorte central para el plano medio-cercano (el rival ≥ 50 %)
        w, h = im.size
        escala = max(ancho / w, alto / h)
        im = im.resize((int(w * escala) + 1, int(h * escala) + 1))
        w, h = im.size
        x0 = (w - ancho) // 2
        y0 = max(0, int((h - alto) * 0.35))
        return im.crop((x0, y0, x0 + ancho, y0 + alto))
    except Exception:
        im = Image.new('RGB', (ancho, alto), (10, 14, 24))
        return im


def etiqueta(im, texto):
    d = ImageDraw.Draw(im)
    d.rectangle([10, 10, 10 + 30 + 12 * len(texto), 58], fill=(8, 10, 18))
    d.text((24, 20), texto, fill=BLANCO)
    d.rectangle([8, 8, 12 + 30 + 12 * len(texto), 60], outline=AZUL, width=2)
    return im


if MODO == 'golpes':
    W, H = 640, 760
    paneles = [
        ('avt2_f204_guardia.png', '1 · GUARDIA'),
        ('avt2_f204_impacto_derecha.png', '2 · IMPACTO DERECHA'),
        ('avt2_f204_impacto_reves.png', '3 · IMPACTO REVÉS'),
        ('avt2_f204_estocada.png', '4 · ESTOCADA / DEJADA'),
    ]
    lienzo = Image.new('RGB', (W * 2 + 30, H * 2 + 90), (10, 14, 24))
    for i, (f, t) in enumerate(paneles):
        im = etiqueta(carga(f, W, H), t)
        x = 10 + (i % 2) * (W + 10)
        y = 10 + (i // 2) * (H + 10)
        lienzo.paste(im, (x, y))
    d = ImageDraw.Draw(lienzo)
    d.text((14, H * 2 + 30), 'FASE 204 · codo bajo el hombro · pala erguida · '
           'mano izquierda viva', fill=AZUL)
    lienzo.save(f'{SALIDA}/avt2_guardia_y_golpes.png')
    print(f'  · compuesta avt2_guardia_y_golpes.png (2×2 · {lienzo.size[0]}×{lienzo.size[1]})')
else:
    W, H = 760, 720
    paneles = [
        ('avt2_f204_saque_hold.png', '1 · HOLD EN PALMA (serve_cup)'),
        ('avt2_f204_saque_toss.png', '2 · TOSS SOLTANDO BOLA (serve_release)'),
    ]
    lienzo = Image.new('RGB', (W + 20, H * 2 + 80), (10, 14, 24))
    for i, (f, t) in enumerate(paneles):
        im = etiqueta(carga(f, W, H), t)
        lienzo.paste(im, (10, 10 + i * (H + 10)))
    d = ImageDraw.Draw(lienzo)
    d.text((14, H * 2 + 26), 'FASE 204 · saque real del rival · '
           'LeftBallSocket + continuidad < 10 mm', fill=AZUL)
    lienzo.save(f'{SALIDA}/avt2_saque_mano_izq.png')
    print(f'  · compuesta avt2_saque_mano_izq.png (2×1 · {lienzo.size[0]}×{lienzo.size[1]})')
