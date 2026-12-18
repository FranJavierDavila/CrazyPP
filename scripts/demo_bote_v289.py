#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
fase 289 · DEMO AUDIBLE del bote v289 — réplica del MAPEO DEL MOTOR
(audio_engine.js) sobre las tomas reales, para oído directo del dueño
fuera del casco: blando → medio → fuerte → REMATE (con crack).

Mapeo idéntico al motor:
  · rate  = sfxRate(s, 0.86, 1.30) · cuerpo(0.86..1.10 por borde, aquí 1.0)
  · lowpass = 4600 + 9400·brillo, brillo = 0.22 + 0.78·s
  · remate: además el CRACK (bandpass 10.5 kHz, 11 ms) gateado a s > 0.85
Salida: download/muestras_sfx_v289/demo_bote_v289.wav (44.1 kHz · 16-bit)
"""
import os
import wave

import numpy as np
from scipy.signal import butter, sosfilt

SR = 44100
BASE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'prod-repo',
                    'scripts', 'sfx_f289')
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'download',
                   'muestras_sfx_v289', 'demo_bote_v289.wav')


def lee(clave):
    p = os.path.join(BASE, f'{clave}.wav')
    with wave.open(p, 'rb') as w:
        assert w.getframerate() == SR and w.getnchannels() == 1
        pcm = np.frombuffer(w.readframes(w.getnframes()), dtype='<i2')
    return pcm.astype(np.float64) / 32767.0


def lowpass(x, fc):
    sos = butter(2, min(fc, 20000) / (SR / 2), btype='low', output='sos')
    return sosfilt(sos, x)


def bandpass(x, fc, q):
    w0 = fc / (SR / 2)
    sos = butter(2, [w0 / (2 * q), min(w0 * (1 + 1 / (2 * q)), 0.999)],
                 btype='band', output='sos')
    return sosfilt(sos, x)


def crack(s):
    """El _bolaSnap del motor: ruido bandpass 10.5 kHz · 11 ms · ganancia."""
    n = int(0.011 * SR)
    x = np.random.default_rng(7).standard_normal(n)
    x = bandpass(x, 10500, 1.4)
    env = np.exp(-np.linspace(0, 6, n))
    return 0.10 * (s - 0.85) / 0.15 * 4.0 * x * env   # ×4: el ruido BP baja el pico


def evento(clave, s, gap_s=0.55):
    """Un bote: toma + rate + lowpass (+ crack si remate) + silencio."""
    x = lee(clave)
    rate = (0.86 + (1.30 - 0.86) * s) * 1.0    # cuerpo 1.0 (centro)
    idx = np.clip((np.arange(int(len(x) / rate)) * rate).astype(int), 0, len(x) - 1)
    y = x[idx]
    brillo = 0.22 + 0.78 * s
    y = lowpass(y, 4600 + 9400 * brillo) if brillo < 0.97 else y
    if s > 0.85:
        n_cr = len(crack(s))
        y[:n_cr] += crack(s)
    pico = np.max(np.abs(y))
    if pico > 0:
        y = y / pico * 0.88
    silencio = np.zeros(int(gap_s * SR))
    return np.concatenate([y, silencio])


# secuencia de escucha: dos blandos, dos medios, dos fuertes, DOS REMATES
partes = [
    evento('mesa_0', 0.18), evento('mesa_1', 0.22),
    evento('mesa_2', 0.50), evento('mesa_0', 0.55),
    evento('mesa_1', 0.78), evento('mesa_2', 0.80),
    evento('mesa_0', 1.00), evento('mesa_2', 1.00),
]
# tomas de pala y canto para contexto
partes += [evento('pala_0', 0.45), evento('pala_1', 0.85),
           evento('canto_0', 0.60), evento('canto_1', 0.95)]

y = np.concatenate(partes)
pcm = (np.clip(y, -1, 1) * 32767).astype('<i2')
os.makedirs(os.path.dirname(OUT), exist_ok=True)
with wave.open(OUT, 'wb') as w:
    w.setnchannels(1)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes(pcm.tobytes())
print(f'demo: {OUT} · {len(pcm) / SR:.1f} s · {os.path.getsize(OUT)} B')
