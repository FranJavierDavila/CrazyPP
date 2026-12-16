#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Extrae las muestras PP_SFX_REALES_B64 de audio_engine.js a WAV + análisis acústico."""
import base64, io, re, wave, sys
import numpy as np

SRC = '/home/z/my-project/prod-repo/src/game/modules/audio_engine.js'
OUT = '/home/z/my-project/scripts/sfx_analisis'

with open(SRC, encoding='utf-8') as f:
    src = f.read()

i = src.index('const PP_SFX_REALES_B64 = {')
j = src.index('};', i)
bloque = src[i:j]
pares = re.findall(r"(\w+): '([A-Za-z0-9+/=]+)'", bloque)

import os
os.makedirs(OUT, exist_ok=True)
print(f"{'muestra':>8} | {'dur(ms)':>8} | {'ataque(ms)':>10} | {'pico Hz':>8} | {'centroid':>8} | {'T60(ms)':>8}")
for k, b64 in pares:
    raw = base64.b64decode(b64)
    with wave.open(io.BytesIO(raw)) as w:
        sr = w.getframerate(); n = w.getnframes(); ch = w.getnchannels(); sw = w.getsampwidth()
        data = np.frombuffer(w.readframes(n), dtype=np.int16 if sw == 2 else np.uint8).astype(np.float64)
        if ch > 1: data = data[::ch]
    data /= 32768.0
    dur_ms = n / sr * 1000
    # ataque: tiempo hasta llegar del 10% al 100% del pico
    pico = np.argmax(np.abs(data))
    env = np.abs(data)
    # T60 aproximado: tiempo hasta caer 60 dB bajo el pico o fin de muestra
    umb = np.max(env) * 10**(-60/20) if np.max(env) > 0 else 0
    idx = np.where(env[pico:] < umb)[0]
    t60 = (idx[0] / sr * 1000) if len(idx) else dur_ms
    # espectro del primer tramo audible (20 ms tras pico)
    seg = data[max(0,pico-20):pico+int(0.03*sr)]
    seg_win = seg * np.hanning(len(seg))
    esp = np.abs(np.fft.rfft(seg_win))
    freqs = np.fft.rfftfreq(len(seg), 1/sr)
    pk = freqs[np.argmax(esp[1:])+1]
    cent = np.sum(freqs*esp)/(np.sum(esp)+1e-12)
    with open(f'{OUT}/{k}.wav', 'wb') as fo: fo.write(raw)
    print(f"{k:>8} | {dur_ms:8.1f} | {'-':>10} | {pk:8.0f} | {cent:8.0f} | {t60:8.1f} | sr={sr} ch={ch} sw={sw} b64={len(b64)}")

print('\nWAVs en', OUT)
