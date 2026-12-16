#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""_son12_pala_goma.py — SON12 · fase 301 · PALA = EL BOTE DEL DUEÑO
AMORTIGUADO POR LA GOMA.

El dueño: «solo quiero que cambies el sonido de la pala... debe sonar
similar al bote solo que algo amortiguado por la goma que recubre la pala».
Los clicks agudos del golpeos.mp3 (SON11, 3.5 kHz) NO eran lo que quería.

Receta (derivación FIEL del m4a del dueño, sin inventar nada):
  · pala_nueva_a ← m4a_mesa_a (bote suave) · pala_nueva_b ← m4a_mesa_c
    (bote fuerte) — el MISMO impacto que ya le gusta.
  · GOMA: low-pass suave Butterworth orden 2 a 1800 Hz (quita el brillo
    del clic, deja el cuerpo — la goma absorbe los agudos).
  · COLA MÁS CORTA ×0.75 (la goma también absorbe la resonancia).
  · pico -1 dBFS (el nivel lo lleva el volumen del motor).

Salida: assets/sfx_reales/pala_nueva_a/b.wav (sobrescriben las de SON11) +
metadatos scripts/sfx_son12/seleccion.json. Después _son11_insertar.py
re-inyecta (idempotente).
"""
import json
import math
import os

import numpy as np
import scipy.signal as ss
from scipy.io import wavfile

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(BASE, 'assets', 'sfx_reales')
META = os.path.join(BASE, 'scripts', 'sfx_son12')
SR = 44100
OBJETIVO = 10 ** (-1.0 / 20)
FADE = int(0.030 * SR)
FC_GOMA = 1800.0          # low-pass de la goma (suave, orden 2)
COLA_K = 0.75             # la cola pierde un cuarto (goma amortigua)


def leer_wav(ruta):
    sr, x = wavfile.read(ruta)
    x = x.astype(np.float64)
    if x.ndim > 1:
        x = x.mean(axis=1)
    if np.issubdtype(x.dtype, np.integer):
        x /= float(np.iinfo(x.dtype).max)
    return int(sr), x


def escribir_wav(ruta, y):
    pcm = (np.clip(y, -1, 1) * 32767).astype('<i2')
    dat = pcm.tobytes()
    cab = (b'RIFF' + (36 + len(dat)).to_bytes(4, 'little') + b'WAVE' +
           b'fmt ' + (16).to_bytes(4, 'little') +
           (1).to_bytes(2, 'little') + (1).to_bytes(2, 'little') +
           SR.to_bytes(4, 'little') + (SR * 2).to_bytes(4, 'little') +
           (2).to_bytes(2, 'little') + (16).to_bytes(2, 'little') +
           b'data' + len(dat).to_bytes(4, 'little'))
    with open(ruta, 'wb') as f:
        f.write(cab + dat)


def principal():
    os.makedirs(META, exist_ok=True)
    sos_lp = ss.butter(2, FC_GOMA, btype='lowpass', fs=SR, output='sos')
    meta = {}
    for fuente, destino in (('m4a_mesa_a', 'pala_nueva_a'),
                            ('m4a_mesa_c', 'pala_nueva_b')):
        _, x = leer_wav(os.path.join(OUT, f'{fuente}.wav'))
        y = ss.sosfilt(sos_lp, x)                 # la goma absorbe el brillo
        n_cola = int(len(y) * COLA_K)             # cola más corta
        f0 = min(FADE, n_cola // 3)
        y = y[:n_cola].copy()
        y[-f0:] *= np.linspace(1, 0, f0)
        y /= (np.max(np.abs(y)) + 1e-12) * (1 / OBJETIVO)
        escribir_wav(os.path.join(OUT, f'{destino}.wav'), y)
        rms = 20 * math.log10(math.sqrt(float(np.mean(y ** 2))) + 1e-12)
        espec = np.abs(np.fft.rfft(y)) ** 2
        fr = np.fft.rfftfreq(len(y), 1 / SR)
        cen = float(np.sum(fr * espec) / (np.sum(espec) + 1e-20))
        print(f'  {destino}.wav ← {fuente} · {len(y)/SR*1000:.0f} ms · '
              f'RMS {rms:.1f} dB · centroide {cen:.0f} Hz')
        meta[destino] = {'fuente': fuente, 'duracion_ms':
                         round(len(y) / SR * 1000), 'rms_dbfs': round(rms, 2),
                         'centroide_hz': round(cen)}
    with open(os.path.join(META, 'seleccion.json'), 'w', encoding='utf-8') as f:
        json.dump({'receta': 'pala = bote del dueño amortiguado por la goma: '
                   f'low-pass Butterworth orden 2 a {FC_GOMA:.0f} Hz + cola '
                   f'×{COLA_K} + fade 30 ms + pico -1 dBFS (SON12 · fase 301)',
                   'palas': meta}, f, indent=2, ensure_ascii=False)
    print('· metadatos: scripts/sfx_son12/seleccion.json')


if __name__ == '__main__':
    principal()
