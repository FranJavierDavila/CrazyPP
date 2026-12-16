#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""SON3 · CALCA el bote del vídeo de referencia TAL CUAL (v3).

Firma verificada del BOTE DE MESA en este vídeo (análisis espectral de las
familias): ataque seco + ANILLO DEL TABLERO en los modos 854-900 Hz
(885/877/892/869/854) con decaimiento de 110-120 ms. El clúster BRILLANTE
1.3-2.0 kHz (clics de 12-24 ms) es OTRA cosa (clics cortos, pala/distancia)
— v2 lo eligió mal y v1 el peor.

Filtro del candidato (por IDENTIDAD, no sólo por centroide):
  · centroide de ataque 150-900 Hz,
  · el espectro del anillo (20-150 ms) domina en 830-910 Hz,
  · decaimiento al 10% del pico ≥ 80 ms (hay anillo, no es un thud).
Purity: suelo previo < 0.02 · sin clip (pk_sample < 0.985) · sin otro
transitorio a ±0.25 s. Cola COMPLETA (cierre al 4%, hasta 600 ms).
SIN highpass agresivo: sólo one-pole 40 Hz (DC + sub-grave inaudible).
Normalización de pico 0.95 + fade final 6 ms.
Salidas: sfx_son2/final/real_mesa_{a,b,c}.wav + base64.json (sólo las 3
claves real_mesa_*; las otras 9 intactas).
"""
import base64
import json
import os
import subprocess
import wave

import numpy as np
from numpy.lib.stride_tricks import sliding_window_view

SRC = '/home/z/my-project/upload/videoplayback.weba'
SR = 44100
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(RAIZ, 'scripts', 'sfx_son2', 'final')
B64J = os.path.join(RAIZ, 'scripts', 'sfx_son1', 'base64.json')
os.makedirs(OUT, exist_ok=True)

raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', SRC, '-ac', '1',
                      '-ar', str(SR), '-f', 's16le', '-'],
                     capture_output=True, check=True).stdout
x = np.frombuffer(raw, dtype=np.int16).astype(np.float64) / 32768.0
print(f'audio: {len(x)/SR:.1f} s')

win = int(0.005 * SR); hop = win
n = (len(x) - win) // hop
# RMS por BLOQUES (la vista deslizante entera materializaría ~22 GB — OOM)
rms = np.empty(n)
CH = 100000
for a in range(0, n, CH):
    b = min(a + CH, n)
    v = sliding_window_view(x[a * hop:a * hop + (b - a - 1) * hop + win], win)[::hop]
    rms[a:b] = np.sqrt(np.mean(v ** 2, axis=1))
k = int(0.2 / (hop / SR))
r4 = rms[::4]; k4 = max(4, k // 4)
sw = sliding_window_view(np.pad(r4, (k4 // 2, k4 // 2), mode='edge'), k4)
med = np.repeat(np.median(sw, axis=1), 4)[:len(rms)]
umbral = np.maximum(med * 8, 0.02)
picos = np.where((rms > umbral) & (rms > np.roll(rms, 1)) &
                 (rms >= np.roll(rms, -1)))[0]
h350 = int(0.35 / (hop / SR))
ev = []
for p in picos:
    if p < 5 or p >= len(rms) - h350:
        continue
    pico = rms[p]
    cola = rms[p:p + h350]
    i20 = np.where(cola < pico * 0.2)[0]
    if len(i20) == 0 or i20[0] < 2:
        continue
    dur = i20[0] * hop / SR * 1000
    if dur > 340 or pico < 0.03:
        continue
    ev.append((p * hop / SR, pico, dur))
print(f'transitorios tipo bote: {len(ev)}')
ev = np.array([(e[0], e[1], e[2]) for e in ev])
h50 = int(0.05 * SR)
cent = []
for t0, pk, du in ev:
    i0 = int(t0 * SR); seg = x[i0:i0 + h50]
    esp = np.abs(np.fft.rfft(seg * np.hanning(len(seg))))
    f = np.fft.rfftfreq(len(seg), 1 / SR)
    m = esp > esp.max() * 0.05
    cent.append(float((f[m] * esp[m]).sum() / (esp[m].sum() + 1e-9)))
cent = np.array(cent)

# CLÚSTER DEL BOTE DE MESA por IDENTIDAD: anillo de la MESA 854-900 Hz.
cand = np.where((cent >= 150) & (cent <= 900))[0]
PRE = int(0.010 * SR)

def anillo(t0):
    """frecuencia dominante del anillo (20-150 ms tras el ataque)."""
    on = int(t0 * SR)
    ring = x[on + int(0.02 * SR):on + int(0.15 * SR)]
    if len(ring) < 256:
        return 0.0
    esp = np.abs(np.fft.rfft(ring * np.hanning(len(ring))))
    f = np.fft.rfftfreq(len(ring), 1 / SR)
    banda = (f >= 700) & (f <= 1100)
    return float(f[banda][np.argmax(esp[banda])]) if banda.any() else 0.0

def decay10(t0, pk):
    """ms hasta que el envolvente por bloques baja del 10% del pico."""
    on = int(t0 * SR)
    hopE = int(0.01 * SR)
    for j in range(on, min(on + int(0.5 * SR), len(x) - hopE), hopE):
        if np.max(np.abs(x[j:j + hopE])) < pk * 0.10:
            return (j - on) / SR * 1000
    return 500

evals = []
for i in cand:
    t0 = ev[i, 0]
    if ev[i, 2] < 30 or ev[i, 2] > 120:        # el bote dura 40-70 ms de envolvente
        continue
    on = int(t0 * SR) - PRE
    if on < int(0.05 * SR) or on + int(0.7 * SR) >= len(x) - 1:
        continue
    pk0 = float(np.max(np.abs(x[on:on + int(0.35 * SR)])))
    if pk0 < 0.05:
        continue
    fr = anillo(t0)
    if not (830 <= fr <= 910):                 # el anillo ha de ser LA MESA
        continue
    d10 = decay10(t0, pk0)
    if d10 < 80:                               # sin cola suficiente
        continue
    hopE = int(0.002 * SR)
    att = on + PRE
    fin = min(att + int(0.6 * SR), len(x) - 1)
    for j in range(att, fin, hopE):
        if np.max(np.abs(x[j:j + hopE])) < pk0 * 0.04:
            fin = j + hopE
            break
    if fin <= att or fin >= len(x):
        continue
    seg = x[on:fin]
    pkw = float(np.max(np.abs(seg)))
    if pkw >= 0.985:                           # clipado → distorsión, fuera
        continue
    suelo = float(np.sqrt(np.mean(x[on - int(0.04 * SR):on] ** 2)))
    if suelo > 0.02:
        continue
    # sin otro transitorio a ±0.25 s (los tiempos de eventos son la verdad)
    cerca = np.abs(ev[:, 0] - t0) < 0.25
    if cerca.sum() > 1:
        continue
    evals.append((t0, pkw, on, fin, fin - on))

print(f'tomas limpias de la familia del anillo: {len(evals)}')
if len(evals) < 3:
    raise SystemExit('ABORTA: menos de 3 tomas limpias sin clip')

evals.sort(key=lambda e: e[1])              # suave → fuerte
# reparto natural de VARIANTES: suave (p30) · media (p60) · fuerte (p97),
# con separación >= 1,5 s para no coger el mismo golpe repetido
def cerca_de_objetivo(frac, ya):
    objetivo = evals[min(len(evals) - 1, int(frac * (len(evals) - 1)))]
    for e in sorted(evals, key=lambda q: abs(q[1] - objetivo[1])):
        if all(abs(e[0] - f[0]) > 1.5 for f in ya):
            return e
    return objetivo
elegidos = []
for frac in (0.30, 0.60, 0.97):
    elegidos.append(cerca_de_objetivo(frac, elegidos))
elegidos.sort(key=lambda e: e[1])          # suave → fuerte
print('tomas elegidas (t s · pico · dur ms):',
      [(round(e[0], 2), round(e[1], 3), round(e[4] / SR * 1000)) for e in elegidos])

def highpass1(seg, fc=40.0):
    a = np.exp(-2 * np.pi * fc / SR)
    y = np.empty_like(seg)
    acc = 0.0
    prev = 0.0
    for i, v in enumerate(seg):
        acc = a * (acc + v - prev)
        prev = v
        y[i] = v - acc
    return y

for suf, (t0, pk, on, fin, dur) in zip('abc', elegidos):
    seg = highpass1(x[on:fin].copy())
    pk2 = np.max(np.abs(seg))
    seg = seg / (pk2 + 1e-9) * 0.95
    nf = int(0.006 * SR)
    seg[-nf:] *= np.linspace(1, 0, nf)
    pcm = (seg * 32767).astype(np.int16)
    w = wave.open(os.path.join(OUT, f'real_mesa_{suf}.wav'), 'w')
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes(pcm.tobytes()); w.close()
    a30 = np.sqrt(np.mean(seg[:int(0.03 * SR)] ** 2))
    print(f'real_mesa_{suf}.wav · t={t0:.2f}s · dur={len(pcm)/SR*1000:.0f} ms · '
          f'rms={np.sqrt(np.mean(seg**2)):.3f} · ataque30={a30:.3f}')

with open(B64J) as f:
    b64 = json.load(f)
for suf in 'abc':
    with open(os.path.join(OUT, f'real_mesa_{suf}.wav'), 'rb') as f:
        b64[f'real_mesa_{suf}'] = base64.b64encode(f.read()).decode('ascii')
with open(B64J, 'w') as f:
    json.dump(b64, f)
print(f'base64.json · real_mesa_* = '
      f'{sum(len(b64[f"real_mesa_{s}"]) for s in "abc")/1024:.1f} KB b64 · '
      f'otras 9 claves intactas')
