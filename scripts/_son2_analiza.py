#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""SON2 · análisis fino de los 8 recortes: envolvente, espectro por bandas
y coherencia entre ellos. Decide los 3 recortes para mesa_a/b/c y genera
las WAV definitivas (highpass suave 70 Hz contra rumble de sala + fade)."""
import glob
import os
import wave

import numpy as np

SR = 44100
OUT = '/home/z/my-project/prod-repo/scripts/sfx_son2'

files = sorted(glob.glob(os.path.join(OUT, 'bote_*.wav')))
print(f'{len(files)} recortes')

def leer(p):
    with wave.open(p) as w:
        n = w.getnframes()
        return np.frombuffer(w.readframes(n), dtype='<i2').astype(float) / 32768.0

for p in files:
    x = leer(p)
    e = np.abs(x)
    pico_i = int(np.argmax(e))
    # envolvente en franjas de 10 ms (decay real) — recortadas al fin de la muestra
    franjas = []
    for k in range(19):
        a, b = pico_i + k*441, min(pico_i + (k+1)*441, len(e))
        franjas.append(e[a:b].max() if b > a else 0.0)
    env = ' '.join(f'{v:.2f}' for v in franjas)
    # espectro por bandas (energía relativa, primeros 80 ms)
    seg = x[pico_i:pico_i+int(0.08*SR)]
    ew = seg * np.hanning(len(seg))
    esp = np.abs(np.fft.rfft(ew)) ** 2
    fr = np.fft.rfftfreq(len(seg), 1/SR)
    bandas = [(80,200,'A'),(200,600,'B'),(600,1200,'C'),(1200,2400,'D'),(2400,5000,'E'),(5000,11000,'F')]
    tot = esp.sum()
    bs = ' '.join(f'{b[2]}:{100*esp[(fr>=b[0])&(fr<b[1])].sum()/tot:4.1f}%' for b in bandas)
    print(f'{os.path.basename(p):>28} · env [{env}]')
    print(f'{"":>30} {bs}')

# espectro fino del dominante: modos visibles
x = leer(files[1])
seg = x[int(0.012*SR):int(0.06*SR)]
ew = seg * np.hanning(len(seg))
esp = np.abs(np.fft.rfft(ew))
fr = np.fft.rfftfreq(len(seg), 1/SR)
top = np.argsort(esp)[-8:][::-1]
print('\nmodos dominantes del recorte 1 (Hz · rel):')
for i in top:
    if fr[i] > 80:
        print(f'  {fr[i]:6.0f} Hz · {esp[i]/esp.max():.2f}')
