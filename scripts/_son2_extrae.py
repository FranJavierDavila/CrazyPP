#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""SON2 · EXTRAe los mejores botes reales del vídeo de referencia.
Para cada evento del clúster dominante (~1.4-1.9 kHz) extrae una ventana
de 180 ms, mide su PUREZA (suelo previo al onset limpio, sin otro
transitorio cerca, decaimiento natural) y elige los 3 mejores sueltos
(mesa_a/b/c: suave/media/fuerte por pico relativo). Sin procesado más
allá de recortar, normalizar y fade final 3 ms — replicar EXACTO."""
import subprocess
import wave

import numpy as np

SRC = '/home/z/my-project/upload/videoplayback.weba'
SR = 44100
OUT = '/home/z/my-project/prod-repo/scripts/sfx_son2'

ev = np.load('/home/z/my-project/scripts/sfx_real_eventos.npy')      # t, pico, dur_ms
ce = np.load('/home/z/my-project/scripts/sfx_real_centros.npy')

# clúster dominante del BOTE DE MESA: centroide 1300-2000 Hz
m = (ce >= 1300) & (ce <= 2000) & (ev[:, 2] <= 60) & (ev[:, 1] >= 0.05)
cand = np.where(m)[0]
print(f'candidatos en clúster del bote: {len(cand)}')

# decodificar una sola vez
cmd = ['ffmpeg', '-v', 'error', '-i', SRC, '-ac', '1', '-ar', str(SR),
       '-f', 's16le', '-']
raw = subprocess.run(cmd, capture_output=True, check=True).stdout
x = np.frombuffer(raw, dtype=np.int16).astype(np.float64) / 32768.0
print(f'audio: {len(x)/SR:.1f} s')

win = int(0.19 * SR)      # 190 ms de ventana
pre = int(0.012 * SR)     # 12 ms antes del onset
hop = 2205                # envolvente del detector (50 ms/2 → hop 25 ms)
INV_HOP = hop / SR

def pureza(i0):
    """suelo RMS antes del onset (40 ms) y si hay OTRO pico >35% del principal
    después de 90 ms (cola contaminada por el siguiente golpe)."""
    pre_seg = x[max(0, i0 - int(0.04 * SR)):i0]
    suelo = np.sqrt(np.mean(pre_seg ** 2)) if len(pre_seg) else 1
    pico_win = np.max(np.abs(x[i0:i0 + win])) if i0 + win < len(x) else 0
    cola = np.abs(x[i0 + int(0.09 * SR):i0 + win])
    segundo = np.max(cola) if len(cola) else 0
    return suelo, (segundo / (pico_win + 1e-9))

evals = []
for i in cand:
    t0 = ev[i, 0]
    i0 = int(t0 * SR) - pre
    if i0 < int(0.05 * SR) or i0 + win >= len(x):
        continue
    suelo, contaminacion = pureza(i0)
    evals.append((t0, ev[i, 1], ev[i, 2], ce[i], suelo, contaminacion))

# ordenar por pureza: suelo bajo y contaminación baja, entre los FUERTES
evals.sort(key=lambda e: (-e[1] * (0.3 if (e[4] > 0.002 or e[5] > 0.4) else 1.0)))
limpios = [e for e in evals if e[4] < 0.0022 and e[5] < 0.42]
print(f'eventos limpios: {len(limpios)}')

# separación mínima 5 s entre elegidos (para captar naturalidad distinta)
elegidos = []
for e in limpios:
    if all(abs(e[0] - f[0]) > 5.0 for f in elegidos):
        elegidos.append(e)
    if len(elegidos) == 8:
        break
print('elegidos (t · pico · dur · centroide · suelo · contam):')
for e in elegidos:
    print(f'  {e[0]:8.2f} · {e[1]:.3f} · {e[2]:4.0f} ms · {e[3]:6.0f} Hz · {e[4]:.4f} · {e[5]:.2f}')

# extraer y guardar WAV de control + npy
import os
os.makedirs(OUT, exist_ok=True)
recortes = []
for j, e in enumerate(elegidos):
    i0 = int(e[0] * SR) - pre
    seg = x[i0:i0 + win].copy()
    # fade final 3 ms (evita chasquido al cortar la cola)
    f = int(0.003 * SR)
    seg[-f:] *= np.linspace(1, 0, f)
    recortes.append(seg)
    p = seg / np.max(np.abs(seg)) * 0.9
    with wave.open(f'{OUT}/bote_{j}_t{e[0]:.2f}s.wav', 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((p * 32767).astype('<i2').tobytes())
np.save(f'{OUT}/recortes.npy', np.array(recortes))
print(f'\n{len(recortes)} recortes en {OUT}/ (190 ms · 44100 · mono)')

# espectro resumen de cada recorte (verificación de coherencia)
for j, (e, s) in enumerate(zip(elegidos, recortes)):
    seg = s[int(0.012*SR):int(0.05*SR)]
    seg = seg * np.hanning(len(seg))
    esp = np.abs(np.fft.rfft(seg))
    fr = np.fft.rfftfreq(len(seg), 1/SR)
    pk = fr[np.argmax(esp[1:]) + 1]
    cent = np.sum(fr * esp) / np.sum(esp)
    print(f'  recorte {j}: pico {pk:6.0f} Hz · centroide {cent:6.0f} Hz · pico amp {e[1]:.3f}')
