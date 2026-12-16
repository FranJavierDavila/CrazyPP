#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""diag_son11.py — diagnostica golpeos.mp3 (convertido a /tmp/sfx11/
fuente_44k.wav): impactos por PICO instantáneo (los golpes de pala son
transitorios muy breves, la envolvente RMS larga los diluye), con RMS de
15 ms, centroide y cola de cada uno."""
import math

import numpy as np
import scipy.signal as ss
from scipy.io import wavfile
from scipy.signal import find_peaks

SR = 44100
sr_leido, x_raw = wavfile.read('/tmp/sfx11/fuente_44k.wav')
SR = int(sr_leido)
x = x_raw.astype(np.float64)
if x.ndim > 1:
    x = x.mean(axis=1)
if x_raw.dtype == np.int16:
    x /= 32768.0
elif np.issubdtype(x_raw.dtype, np.integer):
    x /= float(np.iinfo(x_raw.dtype).max)
print(f'duración {len(x)/SR:.2f}s · pico global '
      f'{20*math.log10(np.max(np.abs(x))+1e-12):.1f} dBFS')

sos = ss.butter(4, 50.0, btype='highpass', fs=SR, output='sos')
x50 = ss.sosfilt(sos, x)
c2 = np.cumsum(x50 ** 2)

# envolvente de PICO 1 ms (hop 0.5 ms) — el transitorio de pala es corto
v, h = int(SR * 0.001), int(SR * 0.0005)
n = (len(x50) - v) // h
idx = np.arange(n) * h
env = np.sqrt((c2[idx + v] - c2[idx]) / v)
print(f'ruido de fondo (mediana envolvente): '
      f'{20*math.log10(np.median(env)+1e-12):.1f} dBFS · pico máx '
      f'{20*math.log10(env.max()+1e-12):.1f} dB')

um = max(np.median(env) * 4.0, 10 ** (-30 / 20))
idxp, _ = find_peaks(env, height=um, distance=int(0.18 * SR / h))
picos = [int(i) * h for i in idxp]
print(f'\n{len(picos)} impactos (umbral pico {20*math.log10(um):.1f} dB):')
print(f'{"#":>2} {"tiempo":>8} {"RMS 15ms":>9} {"centroide":>10} '
      f'{"cola a -30dB":>12}')
for k, p in enumerate(picos, 1):
    trozo = x50[max(0, p - int(0.002 * SR)):p + int(0.013 * SR)]
    if len(trozo) < 100:
        continue
    rms = 20 * math.log10(math.sqrt(float(np.mean(trozo ** 2))) + 1e-12)
    t45 = x50[p:p + int(0.45 * SR)]
    espec = np.abs(np.fft.rfft(t45)) ** 2
    fr = np.fft.rfftfreq(len(t45), 1 / SR)
    cen = float(np.sum(fr * espec) / (np.sum(espec) + 1e-20))
    v2, h2 = int(SR * 0.003), int(SR * 0.001)
    nn = (min(len(x50), p + int(0.8 * SR)) - p - v2) // h2
    if nn > 10:
        ii = np.arange(nn) * h2 + p
        env2 = np.sqrt((c2[ii + v2] - c2[ii]) / v2)
        pico_db = 20 * math.log10(env2.max() + 1e-12)
        um30 = max(10 ** ((pico_db - 30) / 20),
                   np.median(env2[len(env2)//2:]) * 1.5)
        debajo = np.where(env2 < um30)[0]
        cola = debajo[0] * h2 / SR * 1000 if len(debajo) else 800
    else:
        cola = 0
    print(f'{k:>2} {p/SR:7.2f}s {rms:>8.1f}dB {cen:>9.0f}Hz {cola:>11.0f}ms')
