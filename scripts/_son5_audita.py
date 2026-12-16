#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""_son5_audita.py — auditoría acústica de las 12 muestras del motor.
Mide: pico, RMS total, RMS del primer ataque (ventana 20 ms desde el onset),
energía por bandas (click 2-6k/6-12k · anillo 600-1100 · cuerpo 100-600),
duración de la cola al -30 dB y centroid espectral. Diagnóstico del
«tenue/increíble» del dueño con números."""
import json
import math
import wave
import struct

import numpy as np

RUTA = '/tmp/sfx_audit'
CLAVES = ['real_mesa_a', 'real_mesa_b', 'real_mesa_c', 'son1_mesa_a',
          'son1_mesa_b', 'son1_mesa_c', 'clasico_mesa', 'pala_a', 'pala_b',
          'canto', 'red', 'suelo']


def lee_wav(p):
    with wave.open(p, 'rb') as w:
        sr = w.getframerate()
        n = w.getnframes()
        ch = w.getnchannels()
        raw = w.readframes(n)
    x = np.array(struct.unpack('<' + 'h' * (len(raw) // 2), raw),
                 dtype=np.float64) / 32768.0
    if ch > 1:
        x = x.reshape(-1, ch).mean(axis=1)
    return sr, x


def envolvente(x, sr, ms=5):
    n = max(1, int(sr * ms / 1000))
    k = len(x) // n
    if k < 1:
        return np.abs(x)
    return np.sqrt((x[:k * n] ** 2).reshape(k, n).mean(axis=1))


def banda(x, sr, f1, f2):
    X = np.fft.rfft(x * np.hanning(len(x)))
    f = np.fft.rfftfreq(len(x), 1.0 / sr)
    m = (f >= f1) & (f < f2)
    p = np.abs(X) ** 2
    tot = p.sum() + 1e-12
    return float(p[m].sum() / tot)


res = {}
for k in CLAVES:
    sr, x = lee_wav(f'{RUTA}/{k}.wav')
    pk = float(np.abs(x).max())
    rms = float(np.sqrt((x ** 2).mean()))
    # onset: primer instante con |x| > 10% del pico
    idx = np.where(np.abs(x) > 0.1 * pk)[0]
    on = int(idx[0]) if len(idx) else 0
    a20 = float(np.sqrt((x[on:on + int(sr * 0.02)] ** 2).mean()))
    # cola: tiempo desde onset hasta caer y quedarse bajo -30 dB (0.0316)
    lim = 0.0316 * pk
    cola = 0
    for i in range(on, len(x)):
        if abs(x[i]) < lim:
            if abs(x[i:i + int(sr * 0.01)]).max() < lim:
                cola = (i - on) / sr * 1000
                break
    if cola == 0:
        cola = (len(x) - on) / sr * 1000
    res[k] = {
        'sr': sr, 'ms': round(len(x) / sr * 1000, 1),
        'pk': round(pk, 3), 'rms': round(rms, 3), 'rms_ataque20': round(a20, 3),
        'cola_ms': round(cola, 0),
        'e_click2k6k': round(banda(x, sr, 2000, 6000), 3),
        'e_click6k12k': round(banda(x, sr, 6000, 12000), 3),
        'e_anillo600_1100': round(banda(x, sr, 600, 1100), 3),
        'e_cuerpo100_600': round(banda(x, sr, 100, 600), 3),
        'onset_idx': on,
    }
    # modos dominantes de la mesa (picos espectrales 500-1200 Hz)
    X = np.abs(np.fft.rfft(x * np.hanning(len(x))))
    f = np.fft.rfftfreq(len(x), 1.0 / sr)
    m = (f >= 500) & (f <= 1300)
    fi, Xi = f[m], X[m]
    picos = []
    for i in range(2, len(Xi) - 2):
        if Xi[i] == Xi[i - 2:i + 3].max() and Xi[i] > Xi.max() * 0.15:
            picos.append(round(float(fi[i]), 0))
    res[k]['modos_mesa'] = picos[:4]

print(json.dumps(res, indent=1, ensure_ascii=False))
