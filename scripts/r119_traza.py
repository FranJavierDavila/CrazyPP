#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
r119_traza.py — TRAZA DE EMPAQUETADO: para los 31 clips VOZ2, clasifica de
qué FUENTE se empaquetó cada slot del banco (EN y ES) por duración exacta
(ffprobe). Clave del veredicto del bug del dueño: ¿el banco EN lleva las
tomas _es (castellano) en vez de las _en (inglés)?
"""
import base64
import json
import os
import subprocess
import tempfile
from pathlib import Path

RAIZ = Path('/home/z/my-project')
SRC = RAIZ / 'scripts/voz_clips_tutv'

CAMBIO = ['tutok', 'tutotra', 'tutv0a', 'tutv0b', 'tutv10a', 'tutv10b',
          'tutv1a', 'tutv1b', 'tutv1c', 'tutv1d', 'tutv1e', 'tutv1f',
          'tutv2a', 'tutv2b', 'tutv3a', 'tutv3b', 'tutv3c', 'tutv3d',
          'tutv4a', 'tutv4b', 'tutv5a', 'tutv5b', 'tutv6a', 'tutv6b',
          'tutv7a', 'tutv8a', 'tutv8b', 'tutv8c', 'tutv9a', 'tutv9b',
          'tutv9c']


def dur_b64(b64):
    with tempfile.NamedTemporaryFile(suffix='.ogg', delete=False) as f:
        f.write(base64.b64decode(b64))
        p = f.name
    try:
        r = subprocess.run(['ffprobe', '-v', 'quiet', '-show_entries',
                            'format=duration', '-of', 'csv=p=0', p],
                           capture_output=True, text=True, timeout=30)
        return round(float(r.stdout.strip()), 3)
    finally:
        os.unlink(p)


def dur_fichero(p):
    r = subprocess.run(['ffprobe', '-v', 'quiet', '-show_entries',
                        'format=duration', '-of', 'csv=p=0', str(p)],
                       capture_output=True, text=True, timeout=30)
    return round(float(r.stdout.strip()), 2)


en = json.loads((RAIZ / 'public/assets/audio/voz_en.json').read_text())
es = json.loads((RAIZ / 'public/assets/audio/voz_es.json').read_text())

print(f'{"clave":9} {"srcEN":>7} {"srcES":>7} | {"bancoEN":>7} {"bancoES":>7} | empaquetado')
mal_en, mal_es = [], []
for k in CAMBIO:
    fen = dur_fichero(SRC / f'{k}_en.ogg')
    fes = dur_fichero(SRC / f'{k}_es.ogg')
    den = dur_b64(en[k])
    des = dur_b64(es[k])
    # la fuente más cercana a cada slot (tolerancia 0.35 s por re-codificación)
    cerca_en = 'EN' if abs(den - fen) <= abs(den - fes) else 'ES'
    cerca_es = 'EN' if abs(des - fen) <= abs(des - fes) else 'ES'
    ok_en = cerca_en == 'EN'
    ok_es = cerca_es == 'ES'
    if not ok_en:
        mal_en.append(k)
    if not ok_es:
        mal_es.append(k)
    print(f'{k:9} {fen:7.2f} {fes:7.2f} | {den:7.2f} {des:7.2f} | '
          f'bancoEN←{cerca_en}{" " if ok_en else " ←¡FUENTE ES!"}  '
          f'bancoES←{cerca_es}{"" if ok_es else " ←¡FUENTE EN!"}')

print(f'\nVEREDICTO: slots EN con toma ES: {len(mal_en)}/31 {mal_en}')
print(f'           slots ES con toma EN: {len(mal_es)}/31 {mal_es}')
