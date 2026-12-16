#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Verificación acústica de las muestras SON1: ataque, decaimiento y espectro."""
import numpy as np, wave, os, glob

D = '/home/z/my-project/prod-repo/scripts/sfx_son1/wav'
print(f"{'clave':>8} | {'ataque(ms)':>10} | {'T60(ms)':>8} | {'pico Hz':>8} | {'centroid':>9} | {'cauda>60dB':>10}")
for p in sorted(glob.glob(os.path.join(D, '*.wav'))):
    k = os.path.basename(p)[:-4]
    with wave.open(p) as w:
        sr, n = w.getframerate(), w.getnframes()
        x = np.frombuffer(w.readframes(n), dtype='<i2').astype(float) / 32768.0
    e = np.abs(x)
    pico_i = int(np.argmax(e))
    # ataque: ms hasta 100% del pico desde el primer sample
    ata_ms = pico_i / sr * 1000
    # T60: caída 60 dB bajo el pico
    umb = e.max() * 10**(-60/20)
    idx = np.where(e[pico_i:] < umb)[0]
    t60 = (idx[0] - pico_i) / sr * 1000 if len(idx) else -1
    seg = x[pico_i:pico_i + int(0.03 * sr)]
    if len(seg) > 64:
        ew = seg * np.hanning(len(seg))
        esp = np.abs(np.fft.rfft(ew))
        fr = np.fft.rfftfreq(len(seg), 1 / sr)
        pk = fr[np.argmax(esp[1:]) + 1]
        cent = np.sum(fr * esp) / (np.sum(esp) + 1e-12)
    else:
        pk = cent = -1
    print(f"{k:>8} | {ata_ms:10.2f} | {t60:8.1f} | {pk:8.0f} | {cent:9.0f} | {'sí' if t60 < 0 else 'no':>10}")
