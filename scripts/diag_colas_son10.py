#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""diag_colas_son10.py — mide la COLA NATURAL de cada impacto del m4a con
ATAQUE EXACTO (cruce de -45 dBFS) para decidir la duración de los recortes
FIELES de la variante SON10 (sin cortar el carácter del archivo)."""
import math
import os
import sys

import numpy as np
import scipy.signal as ss

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from extract_real_sfx import SR, envolvente, wav_leer, recorte_al_ataque

x = wav_leer('/tmp/sfx9/fuente_44k.wav')
sos = ss.butter(4, 50.0, btype='highpass', fs=SR, output='sos')
x50 = ss.sosfilt(sos, x)   # fidelidad: HP suave que conserva el thump

print(f'{"impacto":>9} {"ataque":>9} {"cola -35dB":>11} {"cola -40dB":>11} '
      f'{"cola -45dB":>11} {"ruido sala":>11}  RMS 45 ms')
for t_ref in (3.84, 9.92, 15.99, 22.15, 28.18, 32.74, 37.13):
    ip = int(t_ref * SR)
    # pico local EXACTO (±60 ms alrededor del tiempo de referencia)
    lo, hi = ip - int(0.06 * SR), ip + int(0.06 * SR)
    pico = lo + int(np.argmax(np.abs(x50[lo:hi])))
    # cola medida DESDE EL PICO (el ataque arranca en ruido de sala): dura
    # hasta fundirse con la sala (ruido×1.5) o caer 40 dB bajo el pico
    env, hop = envolvente(x50[pico:pico + int(0.8 * SR)], 3, 1)
    pico_db = 20 * math.log10(env.max() + 1e-12)
    ruido = np.median(env[-len(env) // 4:])
    dur_total = len(env) * hop / SR
    cola = {}
    for umb_db in (-30, -35, -40):
        um = max(10 ** ((pico_db + umb_db) / 20), ruido * 1.5)
        debajo = np.where(env < um)[0]
        cola[umb_db] = debajo[0] * hop / SR if len(debajo) else dur_total
    trozo45 = x50[pico - int(0.002 * SR):pico + int(0.043 * SR)]
    rms45 = 20 * math.log10(math.sqrt(float(np.mean(trozo45 ** 2))) + 1e-12)
    print(f'{t_ref:8.2f}s {pico/SR:8.3f}s {cola[-30]:10.0f}ms '
          f'{cola[-35]:10.0f}ms {cola[-40]:10.0f}ms '
          f'{20*math.log10(ruido+1e-12):10.1f}dB  {rms45:6.1f} dB')
