#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""diag_sfx9.py — diagnóstico del m4a: dónde están los impactos de verdad.
Perfil de energía por bloques de 0.5 s + recuento de picos con varios
umbrales, para elegir ventana y umbral con datos (no a ojo)."""
import math
import os
import subprocess
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from extract_real_sfx import SR, envolvente, picos_env, highpass_110, wav_leer

TMP = '/tmp/sfx9/fuente_44k.wav'
x = wav_leer(TMP)
xh = highpass_110(x)
env, hop = envolvente(xh)

print('=== perfil de energía (RMS dBFS por bloque de 0.5 s) ===')
B = int(0.5 * SR)
for b in range(0, len(x), B * 8):
    trozo = xh[b:b + B * 8]
    if len(trozo) < B:
        break
    rms = math.sqrt(float(np.mean(trozo * trozo)))
    pico = float(np.max(np.abs(trozo)))
    seg = b / SR
    marca = ' ← ventana dueño 0-18.5' if seg < 18.5 else ''
    print(f'  {seg:5.1f}-{seg+8:5.1f} s · RMS {20*math.log10(rms+1e-12):6.1f} dB'
          f' · pico {20*math.log10(pico+1e-12):6.1f} dB{marca}')

print('\n=== recuento de picos por umbral y ventana ===')
for um_db in (-30, -33, -36, -38):
    um = 10 ** (um_db / 20)
    for (ini, fin, nom) in ((0.0, 18.5, '0-18.5s (dueño)'),
                            (0.0, 49.0, '0-49s (sin tonos UI)')):
        i0, i1 = int(ini * SR), int(fin * SR)
        picos = [p for p in picos_env(env, hop, int(0.18 * SR))
                 if i0 <= p < i1 and env[p // hop] >= um]
        print(f'  umbral {um_db} dBFS · ventana {nom:<22} → {len(picos):2d} impactos')

print('\n=== los 12 impactos más fuertes de TODO el archivo ===')
picos = picos_env(env, hop, int(0.18 * SR))
fuertes = sorted(picos, key=lambda p: -env[p // hop])[:12]
for p in sorted(fuertes):
    seg = p / SR
    trozo = xh[p:p + int(0.03 * SR)]
    espec = np.abs(np.fft.rfft(trozo)) ** 2
    fr = np.fft.rfftfreq(len(trozo), 1 / SR)
    cen = float(np.sum(fr * espec) / (np.sum(espec) + 1e-20))
    print(f'  {seg:6.2f} s · pico env {20*math.log10(env[p//hop]+1e-12):6.1f} dB'
          f' · centroide {cen:7.0f} Hz'
          + ('  ← dentro 0-18.5' if seg < 18.5 else ''))
