#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""_son11_extrae_pala.py — SON11 · fase 300 · PALA CREÍBLE + VARIANTE
CEMENTO, a partir de los archivos del dueño.

① PALAS REALES — de upload/golpeos.mp3 (41 golpes detectados por
   diag_son11.py; transitorios secos de 2-4 kHz, pico global -0.3 dBFS con
   RMS global bajo: por eso la detección es por PICO 1 ms, no RMS 10 ms).
   Selección (golpes centrales <4.5 kHz, los >5.6 kHz son toques de borde):
     · pala_nueva_a (suave)  → #19 · 6.14 s · RMS 15 ms -18.1 dB · 3102 Hz
     · pala_nueva_b (fuerte) → #13 · 4.36 s · RMS 15 ms -16.6 dB · 3464 Hz
   Regla FIEL (la de SON10): HP suave 50 Hz · recorte hasta que la cola se
   funde con el fondo (~-40 dB, máx 400 ms) · fade lineal 30 ms · -1 dBFS.
   SUSTITUYEN a las claves pala_a/b (las de sonido_bola.m4a no creían).

② CEMENTO — derivada FIEL de las muestras del m4a del dueño
   (m4a_mesa_a/b/c): re-muestreo ×0.62 (pitch abajo = superficie dura de
   exterior) + low-pass 900 Hz + normalizado. Muy distinta de las 5.

Salidas: assets/sfx_reales/{pala_nueva_a,pala_nueva_b,cemento_mesa_a..c}.wav
+ metadatos scripts/sfx_son11/seleccion.json
"""
import json
import math
import os
import sys

import numpy as np
import scipy.signal as ss
from scipy.io import wavfile

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(BASE, 'assets', 'sfx_reales')
META = os.path.join(BASE, 'scripts', 'sfx_son11')

SR = 44100
OBJETIVO = 10 ** (-1.0 / 20)
FADE = int(0.030 * SR)

# (tiempo_s, etiqueta) — golpes elegidos (ver diag_son11.py)
ELECCION = [(6.14, 'pala_nueva_a'), (4.36, 'pala_nueva_b')]


def leer_wav(ruta):
    sr, x = wavfile.read(ruta)
    x = x.astype(np.float64)
    if x.ndim > 1:
        x = x.mean(axis=1)
    if np.issubdtype(x.dtype, np.integer):
        x /= float(np.iinfo(x.dtype).max)
    return int(sr), x


def escribir_wav(ruta, y):
    with open(ruta, 'wb') as f:
        # WAV PCM16 mono 44100 (cabecera mínima de 44 B)
        pcm = np.clip(y, -1, 1)
        pcm = (pcm * 32767).astype('<i2')
        dat = pcm.tobytes()
        cab = (b'RIFF' + (36 + len(dat)).to_bytes(4, 'little') + b'WAVE' +
               b'fmt ' + (16).to_bytes(4, 'little') +
               (1).to_bytes(2, 'little') + (1).to_bytes(2, 'little') +
               SR.to_bytes(4, 'little') + (SR * 2).to_bytes(4, 'little') +
               (2).to_bytes(2, 'little') + (16).to_bytes(2, 'little') +
               b'data' + len(dat).to_bytes(4, 'little'))
        f.write(cab + dat)


def recorte_fiel(x50, pico, ruido_db, cap_s=0.3):
    """ataque (pico-2 ms) hasta que la cola cae 35 dB bajo el pico propio
    (relativo: la sala varía) o hasta el cap."""
    n_max = min(int(cap_s * SR), len(x50) - pico)
    trozo = x50[pico - int(0.002 * SR):pico + n_max]
    v2, h2 = int(SR * 0.003), int(SR * 0.001)
    nn = (len(trozo) - v2) // h2
    ii = np.arange(nn) * h2
    env = np.sqrt(np.maximum((np.cumsum(trozo[ii + v2] ** 2) -
                              np.cumsum(trozo[ii] ** 2)) / v2, 1e-20))
    pico_env = float(env.max())
    um = max(pico_env * 10 ** (-35 / 20),
             10 ** (ruido_db / 20) * 1.5, 10 ** (-40 / 20))
    debajo = np.where(env < um)[0]
    dur = debajo[0] * h2 if len(debajo) else nn * h2
    dur = min(max(dur + v2, int(0.12 * SR)), len(trozo))
    return trozo[:dur]


def con_fade(y):
    y = y.copy()
    f0 = min(FADE, len(y) // 3)
    y[-f0:] *= np.linspace(1, 0, f0)
    return y / (np.max(np.abs(y)) + 1e-12) * OBJETIVO


def principal():
    os.makedirs(OUT, exist_ok=True)
    os.makedirs(META, exist_ok=True)
    print('① PALAS REALES de golpeos.mp3 (regla fiel SON10):')
    meta = {}
    sr_leido, x = leer_wav('/tmp/sfx11/fuente_44k.wav')
    assert sr_leido == SR, f'sample rate inesperado {sr_leido}'
    sos = ss.butter(4, 50.0, btype='highpass', fs=SR, output='sos')
    x50 = ss.sosfilt(sos, x)
    ruido_db = 20 * math.log10(np.median(np.abs(x50)) + 1e-12)
    for t_ref, nombre in ELECCION:
        ip = int(t_ref * SR)
        lo, hi = ip - int(0.06 * SR), ip + int(0.06 * SR)
        pico = lo + int(np.argmax(np.abs(x50[lo:hi])))
        y = con_fade(recorte_fiel(x50, pico, ruido_db))
        escribir_wav(os.path.join(OUT, f'{nombre}.wav'), y)
        rms = 20 * math.log10(math.sqrt(float(np.mean(y ** 2))) + 1e-12)
        t45 = y[:int(0.3 * SR)]
        espec = np.abs(np.fft.rfft(t45)) ** 2
        fr = np.fft.rfftfreq(len(t45), 1 / SR)
        cen = float(np.sum(fr * espec) / (np.sum(espec) + 1e-20))
        print(f'  {nombre}.wav · {len(y)/SR*1000:.0f} ms · pico -1.0 dBFS · '
              f'RMS {rms:.1f} dB · centroide {cen:.0f} Hz · origen {t_ref}s')
        meta[nombre] = {'duracion_ms': round(len(y) / SR * 1000),
                        'rms_dbfs': round(rms, 2),
                        'centroide_hz': round(cen), 'origen_s': t_ref}

    print('② CEMENTO — derivada fiel del m4a del dueño (×0.62 + LP 900 Hz):')
    sos_lp = ss.butter(4, 900.0, btype='lowpass', fs=SR, output='sos')
    meta_cem = {}
    for suf in ('a', 'b', 'c'):
        _, xm = leer_wav(os.path.join(OUT, f'm4a_mesa_{suf}.wav'))
        # re-muestreo 50/31: pitch ABAJO ×0.62 (superficie dura y sorda —
        # up=50/down=31 alarga la señal 1.61×: más muestras = más grave)
        y = ss.resample_poly(xm, 50, 31)
        y = ss.sosfilt(sos_lp, y)
        y = con_fade(y)
        nombre = f'cemento_mesa_{suf}'
        escribir_wav(os.path.join(OUT, f'{nombre}.wav'), y)
        rms = 20 * math.log10(math.sqrt(float(np.mean(y ** 2))) + 1e-12)
        print(f'  {nombre}.wav · {len(y)/SR*1000:.0f} ms · RMS {rms:.1f} dB')
        meta_cem[nombre] = {'duracion_ms': round(len(y) / SR * 1000),
                            'rms_dbfs': round(rms, 2), 'derivada_de': suf}

    with open(os.path.join(META, 'seleccion.json'), 'w', encoding='utf-8') as f:
        json.dump({'fuente_palas': 'upload/golpeos.mp3',
                   'fuente_cemento': 'm4a_mesa_a/b/c (SON10)',
                   'reglas': {'hp_hz': 50, 'recorte': 'cola hasta el fondo '
                              '(-40 dB, cap 400 ms)', 'fade_lineal_ms': 30,
                              'objetivo_dbfs': -1.0,
                              'cemento': 'resample_poly 31/50 (×0.62) + '
                                         'low-pass 900 Hz'},
                   'palas': meta, 'cemento': meta_cem}, f, indent=2,
                  ensure_ascii=False)
    print('· metadatos: scripts/sfx_son11/seleccion.json')


if __name__ == '__main__':
    principal()
