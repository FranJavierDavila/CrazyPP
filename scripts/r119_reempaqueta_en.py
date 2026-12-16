#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
r119_reempaqueta_en.py — FIX del bug del dueño: «en inglés solo se escucha
castellano». El empaquetado VOZ2 (r114) dejó las tomas EN CASTELLANO en los
31 slots tut* del banco EN; las tomas INGLESESAS (ASR-verificadas en la
ronda: «Welcome to the Crazy Ping Pong Academy», «Well done»…) están en
scripts/voz_clips_tutv/*_en.ogg en el MISMO formato del banco (opus 48 kHz
mono) y NUNCA llegaron al banco. Este script las incrusta DIRECTAMENTE
(sin re-codificar) en public/assets/audio/voz_en.json. ES queda intacto
(la voz del dueño). tutfin se conserva como átomo (sin referencia EN).
"""
import base64
import json
from pathlib import Path

RAIZ = Path('/home/z/my-project')
SRC = RAIZ / 'scripts/voz_clips_tutv'
P_EN = RAIZ / 'public/assets/audio/voz_en.json'

CAMBIO = ['tutok', 'tutotra', 'tutv0a', 'tutv0b', 'tutv10a', 'tutv10b',
          'tutv1a', 'tutv1b', 'tutv1c', 'tutv1d', 'tutv1e', 'tutv1f',
          'tutv2a', 'tutv2b', 'tutv3a', 'tutv3b', 'tutv3c', 'tutv3d',
          'tutv4a', 'tutv4b', 'tutv5a', 'tutv5b', 'tutv6a', 'tutv6b',
          'tutv7a', 'tutv8a', 'tutv8b', 'tutv8c', 'tutv9a', 'tutv9b',
          'tutv9c']

banco = json.loads(P_EN.read_text())
antes = P_EN.stat().st_size
cambiados = 0
for k in CAMBIO:
    src = SRC / f'{k}_en.ogg'
    nuevo = base64.b64encode(src.read_bytes()).decode()
    if banco[k] != nuevo:
        cambiados += 1
    banco[k] = nuevo
P_EN.write_text(json.dumps(banco, separators=(',', ':'), ensure_ascii=False))
print(f'slots re-empaquetados con toma EN: {cambiados}/{len(CAMBIO)}')
print(f'tamaño voz_en.json: {antes} → {P_EN.stat().st_size} B')
print(f'claves totales: {len(banco)} (tutfin conservado como átomo sin referencia EN)')
