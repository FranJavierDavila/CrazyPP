#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Detecta transitorios tipo BOTE en el audio del vídeo de referencia.
Decodifica a mono 44.1k, calcula envolvente RMS y busca onsets con:
salto de energía brusco (<15 ms), duración corta (<350 ms) y decaimiento
rápido. Agrupa en clústeres por espectro para ver si hay un bote
recurrente dominante."""
import subprocess
import sys

import numpy as np

SRC = '/home/z/my-project/upload/videoplayback.weba'
SR = 44100

# decodificar (ffmpeg → s16le mono 44100 por stdout)
cmd = ['ffmpeg', '-v', 'error', '-i', SRC, '-ac', '1', '-ar', str(SR),
       '-f', 's16le', '-']
raw = subprocess.run(cmd, capture_output=True, check=True).stdout
x = np.frombuffer(raw, dtype=np.int16).astype(np.float64) / 32768.0
print(f'decodificado: {len(x)/SR:.1f} s · mono {SR} Hz')

# envolvente RMS: ventana 5 ms, hop 2.5 ms
win = int(0.005 * SR)
hop = win // 2
n = (len(x) - win) // hop
rms = np.sqrt(np.mean(np.lib.stride_tricks.sliding_window_view(x, win)[::hop]**2, axis=1))
t = np.arange(len(rms)) * hop / SR
print(f'envolvente: {len(rms)} frames · rms máx {rms.max():.3f} · mediana {np.median(rms):.5f}')

# detección de onsets: frames donde rms salta >8x respecto a la mediana móvil
# de 200 ms y supera umbral absoluto
k = int(0.2 / (hop / SR))   # ventana móvil ~200 ms
med = np.array([np.median(rms[max(0, i-k):i+k+1]) for i in range(len(rms))])
umbral = np.maximum(med * 8, 0.004)
picos = np.where((rms > umbral) & (rms > np.roll(rms, 1)) & (rms >= np.roll(rms, -1)))[0]
print(f'candidatos brutos: {len(picos)}')

# filtrar por forma del transitorio: decay a <20% del pico en <350 ms
eventos = []
h300 = int(0.35 / (hop / SR))
for p in picos:
    if p < 5 or p >= len(rms) - h300:
        continue
    pico = rms[p]
    cola = rms[p:p+h300]
    idx20 = np.where(cola < pico * 0.2)[0]
    if len(idx20) == 0 or idx20[0] < 2:
        continue   # demasiado largo (voz/música sostenida) o demasiado corto
    dur = idx20[0] * hop / SR * 1000
    if dur > 340 or pico < 0.02:
        continue
    eventos.append((t[p], pico, dur))
print(f'transitorios tipo bote: {len(eventos)}')

# clúster por espectro del primer tramo (30 ms tras el onset)
from collections import Counter
centros = []
for t0, pico, dur in eventos:
    i0 = int(t0 * SR)
    seg = x[i0:i0+int(0.04*SR)]
    if len(seg) < 64:
        centros.append(0)
        continue
    esp = np.abs(np.fft.rfft(seg * np.hanning(len(seg))))
    fr = np.fft.rfftfreq(len(seg), 1/SR)
    banda = (200, 5200)
    m = (fr >= banda[0]) & (fr <= banda[1])
    cent = np.sum(fr[m]*esp[m]) / (np.sum(esp[m]) + 1e-12)
    centros.append(cent)
centros = np.array(centros)

# histograma del centroide para ver el bote dominante
if len(centros):
    bins = np.histogram(centros, bins=12)
    print('histograma centroide (Hz):')
    for cnt, edge in zip(bins[0], bins[1]):
        if cnt: print(f'  ~{edge:6.0f} Hz : {"#"*min(cnt,60)} {cnt}')
    mejor = np.bincount(np.digitize(centros, bins[1][:-1])).argmax()
    m = (centros >= bins[1][max(0,mejor-1)]) & (centros <= bins[1][mejor+1])
    idx = np.where(m)[0]
    print(f'clúster dominante: {m.sum()} eventos')
    print('primeros 15 del clúster (t_s · pico · dur_ms · centroide):')
    for i in idx[:15]:
        print(f'  {eventos[i][0]:8.2f} · {eventos[i][1]:.3f} · {eventos[i][2]:5.0f} · {centros[i]:6.0f}')

# guardar lista completa para el paso de extracción
np.save('/home/z/my-project/scripts/sfx_real_eventos.npy',
        np.array([(e[0], e[1], e[2]) for e in eventos]))
np.save('/home/z/my-project/scripts/sfx_real_centros.npy', centros)
print('eventos guardados para extracción')
