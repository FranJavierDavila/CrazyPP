#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""SON2 · análisis post-highpass: contenido REAL del bote sin rumble de sala.
Highpass one-pole a 70 Hz + espectro por bandas + envolvente. Decide los 3
recortes definitivos y escribe las WAV finales normalizadas."""
import glob
import os
import wave

import numpy as np

SR = 44100
OUT = '/home/z/my-project/prod-repo/scripts/sfx_son2'

def hp70(x):
    """paso-alto one-pole (rumble/sala ~26 Hz fuera, todo el bote dentro)."""
    RC = 1 / (2 * np.pi * 70)
    dt = 1 / SR
    a = RC / (RC + dt)
    y = np.zeros_like(x)
    prev_x = prev_y = 0.0
    for i in range(len(x)):        # 190 ms = ~8400 muestras — bucle asumible
        prev_y = a * (prev_y + x[i] - prev_x)
        prev_x = x[i]
        y[i] = prev_y
    return y

def leer(p):
    with wave.open(p) as w:
        return np.frombuffer(w.readframes(w.getnframes()), dtype='<i2').astype(float) / 32768.0

files = sorted(glob.glob(os.path.join(OUT, 'bote_*.wav')))
for p in files:
    x = hp70(leer(p))
    e = np.abs(x)
    pico_i = int(np.argmax(e))
    franjas = []
    for k in range(19):
        a, b = pico_i + k*441, min(pico_i + (k+1)*441, len(e))
        franjas.append(e[a:b].max() if b > a else 0.0)
    seg = x[pico_i:pico_i+int(0.10*SR)]
    ew = seg * np.hanning(len(seg))
    esp = np.abs(np.fft.rfft(ew)) ** 2
    fr = np.fft.rfftfreq(len(seg), 1/SR)
    bandas = [(80,200,'A'),(200,600,'B'),(600,1200,'C'),(1200,2400,'D'),(2400,5000,'E'),(5000,11000,'F')]
    tot = esp.sum()
    bs = ' '.join(f'{b[2]}:{100*esp[(fr>=b[0])&(fr<b[1])].sum()/tot:4.1f}' for b in bandas)
    # modos visibles >500 Hz
    top = np.argsort(esp)[-6:][::-1]
    modos = ','.join(f'{fr[i]:.0f}' for i in top if fr[i] > 300)
    print(f'{os.path.basename(p)[:22]:>24} · env [{" ".join(f"{v:.2f}" for v in franjas[:12])}]')
    print(f'{"":>26} bandas({bs}) · modos: {modos}')

# guardar las filtradas para inspección
for p in files:
    x = hp70(leer(p))
    x = x / np.max(np.abs(x)) * 0.9
    f = int(0.003 * SR)
    x[-f:] *= np.linspace(1, 0, f)
    with wave.open(p.replace('.wav', '_hp.wav'), 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((x * 32767).astype('<i2').tobytes())
print('\nWAV _hp (highpass + normalizadas) escritas para inspección')
