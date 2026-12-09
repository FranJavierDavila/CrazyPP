#!/usr/bin/env python3
"""Extrae los clips de voz del TUTORIAL (tutv*, tutok, tutotra) de los
bancos voz_es.json / voz_en.json a ficheros .ogg para transcripción ASR.

Uso: python3 scripts/extrae_clips_tutv.py   → scripts/voz_clips_tutv/*.ogg
"""
import base64
import json
import os

REPO = '/home/z/my-project'
SALIDA = f'{REPO}/scripts/voz_clips_tutv'
os.makedirs(SALIDA, exist_ok=True)

n = 0
for lang, ruta in (('es', f'{REPO}/public/assets/audio/voz_es.json'),
                   ('en', f'{REPO}/public/assets/audio/voz_en.json')):
    banco = json.load(open(ruta, encoding='utf-8'))
    for k, b64 in banco.items():
        if not (k.startswith('tutv') or k in ('tutok', 'tutotra')):
            continue
        destino = f'{SALIDA}/{k}_{lang}.ogg'
        open(destino, 'wb').write(base64.b64decode(b64))
        n += 1
print(f'{n} clips extraídos a {SALIDA}')
