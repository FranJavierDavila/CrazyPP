#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
r119_correlacion.py — PRUEBA DEFINITIVA: ¿los slots EN de VOZ2 son la MISMA
TOMA que los ES (castellano)? Correlación cruzada del PCM decodificado
(16 kHz mono) de 6 pares + lista de frases EN sin gemela ES + átomos EN
candidatos para el final de academia (you know how to play...).
"""
import base64
import json
import subprocess
import tempfile
import wave
from pathlib import Path

import numpy as np

RAIZ = Path('/home/z/my-project')
es = json.loads((RAIZ / 'public/assets/audio/voz_es.json').read_text())
en = json.loads((RAIZ / 'public/assets/audio/voz_en.json').read_text())


def pcm16k(b64):
    with tempfile.NamedTemporaryFile(suffix='.ogg', delete=False) as f:
        f.write(base64.b64decode(b64))
        p = f.name
    out = p + '.wav'
    subprocess.run(['ffmpeg', '-y', '-i', p, '-ac', '1', '-ar', '16000',
                    '-f', 'wav', out], capture_output=True, timeout=60)
    with wave.open(out) as w:
        d = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16)
    return d.astype(np.float32) / 32768.0


def correlacion(a, b):
    """Normalizada por el solape: correlación en el mejor desfase (grueso)."""
    n = min(len(a), len(b))
    if n < 8000:
        return 0.0
    a, b = a[:n], b[:n]
    mejor = 0.0
    for desfase in range(0, min(8000, n - 8000), 160):   # ±0.5 s grueso
        for d in (desfase, -desfase):
            if d >= 0:
                x, y = a[d:], b[:n - d]
            else:
                x, y = a[:n + d], b[-d:]
            m = min(len(x), len(y))
            if m < 8000:
                continue
            x, y = x[:m], y[:m]
            if x.std() < 1e-6 or y.std() < 1e-6:
                continue
            c = float(np.mean(x * y) / (x.std() * y.std()))
            mejor = max(mejor, c)
    return mejor


print('== CORRELACIÓN ES_act vs EN_act (misma toma ⇒ >0.5) ==')
for k in ['tutv0a', 'tutv1a', 'tutv3a', 'tutv5a', 'tutv8c', 'tutv9c']:
    print(f'   {k}: {correlacion(pcm16k(es[k]), pcm16k(en[k])):.3f}')

print('\n== FRASES: ES sin gemela EN ==')
src = open(RAIZ / 'src/game/modules/audio_engine.js').read()
bloque = src[src.index('const VOICE_FULL = {'):]
bloque = bloque[:bloque.index('\n};')]
subes = bloque[bloque.index('es: {') + 5:bloque.index('},')]
suben = bloque[bloque.index('en: {') + 5:bloque.index('}')]
import re
kes = set(re.findall(r"'([^']+)'\s*:\s*\[", subes))
ken = set(re.findall(r"'([^']+)'\s*:\s*\[", suben))
print(f'ES={len(kes)} EN={len(ken)}')
for k in sorted(kes - ken):
    print(f'   solo ES: «{k}»')

print('\n== ÁTOMOS EN candidatos para el final de academia ==')
for k in sorted(en):
    if any(s in k for s in ['welcome', 'know', 'play', 'congrat', 'fin', 'ready']):
        print(f'   {k}')
