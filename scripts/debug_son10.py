#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""debug_son10.py — depuración del cálculo de colas: valores reales de la
envolvente en el impacto de 3.84 s."""
import math
import os
import sys

import numpy as np
import scipy.signal as ss

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from extract_real_sfx import SR, envolvente, wav_leer

x = wav_leer('/tmp/sfx9/fuente_44k.wav')
sos = ss.butter(4, 50.0, btype='highpass', fs=SR, output='sos')
x50 = ss.sosfilt(sos, x)

ip = int(3.84 * SR)
lo, hi = ip - int(0.06 * SR), ip + int(0.06 * SR)
pico = lo + int(np.argmax(np.abs(x50[lo:hi])))
print('pico muestra', pico, '· |x| pico', float(np.max(np.abs(x50[lo:hi]))),
      '=', 20 * math.log10(np.max(np.abs(x50[lo:hi]))), 'dBFS')

env, hop = envolvente(x50[pico:pico + int(0.8 * SR)], 3, 1)
print('env len', len(env), '· hop', hop)
print('env.max()', float(env.max()),
      '=', 20 * math.log10(env.max() + 1e-12), 'dB')
ruido = np.median(env[-len(env) // 4:])
print('ruido (mediana último cuarto)', float(ruido),
      '=', 20 * math.log10(ruido + 1e-12), 'dB')
print('env primeros 20 (dB):',
      [round(20 * math.log10(v + 1e-12), 1) for v in env[:20]])
print('env cada 20 bloques hasta 400 ms (dB):',
      [round(20 * math.log10(v + 1e-12), 1) for v in env[::20][:20]])
