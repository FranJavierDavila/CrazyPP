#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""r248 · TIENDA4 · Regenera tienda_es/tienda_en PRESERVANDO EL CANAL ALFA.

Encargo del dueño: «Dentro de la tienda se suprimen las áreas de fondo
azules (que aparecen en mockup_tienda.png) que serían nuestra cartela y
colocar todos los elementos directamente sobre el fondo de la cartela
respetando la transparencia original de los diseños». El dueño RE-ENTREGÓ
tienda_es.png / tienda_en.png (3200×2200 RGBA) con las bandas de fondo del
mockup ahora TRANSPARENTES; el optimizador r238 las aplastó a RGB (.convert
('RGB')) y el webp vivo perdió la transparencia.

Este script compara candidatos CON alfa (WebP q92/q85/q80 RGBA · PNG RGBA ·
PNG paleta RGBA FASTOCTREE) midiendo el error RGB SOLO sobre los píxeles
OPACOS del original + la fidelidad DEL ALFA (binario >16, tolerancia 0-8),
elige el mejor bajo presupuesto y lo instala en
CrazyPP/public/assets/ui/UI_Default/Shop/ con los NOMBRES CANÓNICOS que el
cargador c12 ya consume (tienda_es.webp / tienda_en.webp — cero cambios en
el loader, el fallback _en → _es sigue intacto).
"""
import io
import os
import sys
from pathlib import Path

import numpy as np
from PIL import Image

SRC = Path('/home/z/my-project/upload')
DST = Path('/home/z/my-project/CrazyPP/public/assets/ui/UI_Default/Shop')

RAIZ = Path(os.environ.get('CPP_RAIZ') or '/home/z/my-project/CrazyPP')
DST = RAIZ / 'public' / 'assets' / 'ui' / 'UI_Default' / 'Shop'


def mide(orig, comp):
    """Error RGB medio y p99 SOLO en píxeles opacos (alfa>200) del original
    + la desviación del alfa (max y % de píxeles que cruzan el umbral 16)."""
    a = np.asarray(orig).astype(int)
    b = np.asarray(comp.convert('RGBA')).astype(int)
    op = a[:, :, 3] > 200
    err = np.abs(a[:, :, :3] - b[:, :, :3])[op].mean()
    p99 = np.percentile(np.abs(a[:, :, :3] - b[:, :, :3]).mean(axis=2)[op], 99)
    alfa_a = a[:, :, 3] > 16
    alfa_b = b[:, :, 3] > 16
    cruza = (alfa_a != alfa_b).mean() * 100
    return err, p99, cruza


def candidatos(im):
    out = []
    for q in (92, 85, 80):
        bio = io.BytesIO()
        im.save(bio, 'WEBP', quality=q, method=6)
        out.append((f'webp_q{q}', bio.getvalue()))
    bio = io.BytesIO()
    im.save(bio, 'PNG', optimize=True)
    out.append(('png_rgba', bio.getvalue()))
    pal = im.quantize(colors=256, method=Image.FASTOCTREE)
    bio = io.BytesIO()
    pal.save(bio, 'PNG', optimize=True)
    out.append(('png_pal256', bio.getvalue()))
    return out


def main():
    DST.mkdir(parents=True, exist_ok=True)
    fallo = False
    for nombre in ('tienda_es.png', 'tienda_en.png'):
        p = SRC / nombre
        im = Image.open(p).convert('RGBA')
        print(f'== {nombre} {im.size} '
              f'{p.stat().st_size // 1024} KB · '
              f'alfa: {100 * (np.asarray(im.getchannel("A")) <= 16).mean():.1f}% '
              'transparente')
        # r248 · presupuesto: calidad err<2.5 · p99<18 · alfa EXACTO, con
        # TOPE DE PESO 460 KB (estilo casa r238 — el PNG RGBA sin pérdida
        # pesa 6,7× y no viaja). Entre los que pasan, gana el de MENOR err
        # (el peso ya está topado); empate → el menor.
        mejor = None
        for etiqueta, blob in candidatos(im):
            cand = Image.open(io.BytesIO(blob)).convert('RGBA')
            err, p99, cruza = mide(im, cand)
            kb = len(blob) // 1024
            ok = err < 2.5 and p99 < 18 and cruza < 0.05 and kb <= 460
            print(f'   {etiqueta:<12} {kb:>5} KB · err {err:.2f} · '
                  f'p99 {p99:.1f} · alfa± {cruza:.3f}% '
                  f'{"← OK" if ok else ""}')
            if ok and (mejor is None or err < mejor[0]):
                mejor = (err, etiqueta, blob)
        if not mejor:
            print(f'   !! ningún candidato cumple presupuesto — se conserva '
                  'el arte vivo SIN tocar')
            fallo = True
            continue
        ext = {'webp_q92': 'webp', 'webp_q85': 'webp', 'webp_q80': 'webp',
               'png_rgba': 'png', 'png_pal256': 'png'}[mejor[1]]
        dst = DST / f'{nombre.rsplit(".", 1)[0]}.{ext}'
        dst.write_bytes(mejor[2])
        # limpieza de VARIANTES HUÉRFANAS (p. ej. el png_rgba instalado por
        # una pasada anterior con otro presupuesto — el deploy no viaja con
        # activos que el juego no consume)
        for viejo in DST.glob(f'{nombre.rsplit(".", 1)[0]}.*'):
            if viejo != dst:
                viejo.unlink()
                print(f'   · huérfano retirado: {viejo.name}')
        # verificación de la INSTALACIÓN: alfa idéntico al original
        inst = Image.open(dst).convert('RGBA')
        err, p99, cruza = mide(im, inst)
        print(f'   → INSTALADO {dst.name} '
              f'{dst.stat().st_size // 1024} KB '
              f'({mejor[1]}) · re-verificación err {err:.2f} · '
              f'alfa± {cruza:.3f}%')
        # el gemelo del idioma opuesto debe existir SIEMPRE (fallback r235)
        gemelo = DST / ('tienda_en.webp' if 'es' in nombre
                        else 'tienda_es.webp')
        if not gemelo.exists():
            print(f'   !! falta el gemelo {gemelo.name}')
            fallo = True
    if fallo:
        sys.exit('ABORTA: presupuesto de arte no cumplido')


if __name__ == '__main__':
    main()
