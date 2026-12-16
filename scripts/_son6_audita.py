#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""_son6_audita.py — SON6 · fase 295 · auditoría acústica + RENDER OFFLINE
de la cadena del motor (fxBus → presencia → master → techo suave).

Parte 1 · MUESTRAS: decodifica el bloque base64 (JSON, 15 claves) a WAV y
mide pico, RMS, RMS de ataque (20 ms desde onset), cola al -30 dB y energía
por bandas — incluida la banda de PRESENCIA 2-5 kHz (el veredicto SON6:
«la energía en 2-5 kHz ha subido de forma medible respecto a SON5»).

Parte 2 · CADENA OFFLINE (numpy, byte a byte el diseño del motor):
  muestra × nivel de fila × (0.6+0.4·s) × botevol(1.4) × fxVol(1)
  → BiquadFilter peaking 3200 Hz +3.0 dB Q 0.9 (SON6-4, RBJ exacto)
  × master 0.9 → TECHO SUAVE WaveShaper (identidad ≤0.75, techo exp.
  0.995, tau 0.15) → pico/RMS/banda en destino. También la SUMA peor caso
  (bote fuerte + pala fuerte) para certificar «sin clipping».

Uso: python3 scripts/_son6_audita.py [ruta_base64.json] [dir_salida_wav]
"""
import json
import math
import os
import struct
import sys
import wave

import numpy as np

SR = 44100
BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RUTA_B64 = sys.argv[1] if len(sys.argv) > 1 else os.path.join(
    BASE, 'scripts', 'sfx_son5', 'base64.json')
DIR_WAV = sys.argv[2] if len(sys.argv) > 2 else '/tmp/sfx_audit'

CLAVES = ['torneo_mesa_a', 'torneo_mesa_b', 'torneo_mesa_c',
          'real_mesa_a', 'real_mesa_b', 'real_mesa_c',
          'son1_mesa_a', 'son1_mesa_b', 'son1_mesa_c', 'clasico_mesa',
          'pala_a', 'pala_b', 'canto', 'red', 'suelo']


def banda(x, f1, f2):
    """RMS ABSOLUTO de la banda [f1,f2] (FFT masking → irfft → RMS).
    La fracción de potencia total es inservible aquí: el anillo grave
    domina el denominador y esconde el click. El RMS absoluto de banda
    es el que sube «de forma medible» SON5→SON6."""
    X = np.fft.rfft(x * np.hanning(len(x)))
    f = np.fft.rfftfreq(len(x), 1.0 / SR)
    X[(f < f1) | (f >= f2)] = 0
    y = np.fft.irfft(X, len(x))
    return float(np.sqrt((y ** 2).mean()))


# ---------------------------------------------------------------- PARTE 1
with open(RUTA_B64) as f:
    B64 = json.load(f)
os.makedirs(DIR_WAV, exist_ok=True)

res = {}
for k in CLAVES:
    bin = __import__('base64').b64decode(B64[k])
    with open(os.path.join(DIR_WAV, k + '.wav'), 'wb') as f:
        f.write(bin)
    with wave.open(os.path.join(DIR_WAV, k + '.wav'), 'rb') as w:
        raw = w.readframes(w.getnframes())
    x = np.array(struct.unpack('<' + 'h' * (len(raw) // 2), raw),
                 dtype=np.float64) / 32768.0
    pk = float(np.abs(x).max())
    rms = float(np.sqrt((x ** 2).mean()))
    idx = np.where(np.abs(x) > 0.1 * pk)[0]
    on = int(idx[0]) if len(idx) else 0
    a20 = float(np.sqrt((x[on:on + int(SR * 0.02)] ** 2).mean()))
    lim = 0.0316 * pk
    cola = (len(x) - on) / SR * 1000
    for i in range(on, len(x)):
        if abs(x[i]) < lim and abs(x[i:i + int(SR * 0.01)]).max() < lim:
            cola = (i - on) / SR * 1000
            break
    res[k] = {'ms': round(len(x) / SR * 1000, 1), 'pk': round(pk, 3),
              'rms': round(rms, 3), 'ataque20': round(a20, 3),
              'cola_ms': round(cola, 0),
              'e_presencia2k5k': round(banda(x, 2000, 5000), 4),
              'e_agudos6k12k': round(banda(x, 6000, 12000), 4),
              'e_anillo600_1100': round(banda(x, 600, 1100), 4)}

print('== PARTE 1 · muestras (' + RUTA_B64 + ') ==')
for k in CLAVES:
    r = res[k]
    print(f"  {k:15s} {r['ms']:7.1f} ms · pk {r['pk']:.3f} · "
          f"rms {r['rms']:.3f} · atq20 {r['ataque20']:.3f} · "
          f"cola {r['cola_ms']:.0f} ms · 2-5k {r['e_presencia2k5k']:.4f} · "
          f"6-12k {r['e_agudos6k12k']:.4f} · anillo {r['e_anillo600_1100']:.4f}")

# ------------------------------------------- PARTE 2 · render OFFLINE
# Datos del motor (c02 CONFIG_AUDIO — única fuente de verdad)
MASTER = 0.9
NIVEL_REAL = 1.08          # sfx.mesa.nivelReal (presets calibrados)
NIVEL_MESA = 0.72          # sfx.mesa.nivel (son1/clasico)
NIVEL_PALA = 0.72          # sfx.pala.nivel
BOTEVOL = 1.4              # SON6 · fábrica pp_botevol
FREC, GDB, QP = 3200.0, 3.0, 0.9   # presencia SON6-4
RODILLA, TECHO, TAU = 0.75, 0.995, 0.15

# Biquad peaking (RBJ cookbook) — el BiquadFilterNode de WebAudio
A = 10 ** (GDB / 40.0)
w0 = 2 * math.pi * FREC / SR
al = math.sin(w0) / (2 * QP)
b = np.array([1 + al * A, -2 * math.cos(w0), 1 - al * A])
a = np.array([1 + al / A, -2 * math.cos(w0), 1 - al / A])
b, a = b / a[0], a / a[0]


def peaking(x):
    y = np.zeros_like(x)
    x1 = x2 = y1 = y2 = 0.0
    for i in range(len(x)):
        y[i] = b[0] * x[i] + b[1] * x1 + b[2] * x2 - a[1] * y1 - a[2] * y2
        x2, x1 = x1, x[i]
        y2, y1 = y1, y[i]
    return y


def techo(x):
    """WaveShaper _techoCurva del motor: identidad ≤ rodilla, techo exp."""
    a_ = np.abs(x)
    y = np.where(a_ <= RODILLA, a_,
                 RODILLA + (TECHO - RODILLA) *
                 (1 - np.exp(-(a_ - RODILLA) / TAU)))
    y = np.minimum(y, TECHO)
    return np.sign(x) * y


def cadena(x, nivel_fila, botevol=1.0, presencia=True):
    """El grafo EXACTO de _wire/_playReal para una muestra de mesa/pala."""
    y = x * nivel_fila * (0.6 + 0.4 * 1.0) * botevol   # s=1 (fuerte)
    if presencia:
        y = peaking(y)
    y = y * MASTER
    return techo(y)


def lee(k):
    with wave.open(os.path.join(DIR_WAV, k + '.wav'), 'rb') as w:
        raw = w.readframes(w.getnframes())
    return np.array(struct.unpack('<' + 'h' * (len(raw) // 2), raw),
                    dtype=np.float64) / 32768.0


print('== PARTE 2 · render OFFLINE de la cadena (fxBus→presencia→master→techo) ==')
n = len(B64)
torch_f = lee('torneo_mesa_c')
torch_f_out = cadena(torch_f, NIVEL_REAL, BOTEVOL)
print(f"  torneo fuerte × {NIVEL_REAL} × botevol {BOTEVOL}: "
      f"pk {np.abs(torch_f_out).max():.3f} · "
      f"rms {np.sqrt((torch_f_out**2).mean()):.3f} · "
      f"2-5k {banda(torch_f_out, 2000, 5000):.4f}")
pala_f = lee('pala_b')
pala_out = cadena(pala_f, NIVEL_PALA, 1.0)
print(f"  pala fuerte (sin botevol): "
      f"pk {np.abs(pala_out).max():.3f} · "
      f"rms {np.sqrt((pala_out**2).mean()):.3f}")
n_sum = max(len(torch_f), len(pala_f))
t_f = np.zeros(n_sum); t_f[:len(torch_f)] = torch_f
p_f = np.zeros(n_sum); p_f[:len(pala_f)] = pala_f
suma = techo(peaking(t_f * NIVEL_REAL * BOTEVOL + p_f * NIVEL_PALA) * MASTER)
print(f"  SUMA peor caso (bote+pala simultáneos): "
      f"pk {np.abs(suma).max():.3f} "
      f"({'SIN clipping' if np.abs(suma).max() <= 0.9955 else '¡CLIPPING!'})")
# referencia SIN presencia (equivalente SON5) para el delta 2-5 kHz
sin_pre = techo(torch_f * NIVEL_REAL * BOTEVOL * MASTER)
con_pre = torch_f_out
b_sin = banda(sin_pre, 2000, 5000)
b_con = banda(con_pre, 2000, 5000)
print(f"  delta presencia 2-5 kHz: sin filtro {b_sin:.4f}"
      f" → con filtro {b_con:.4f} "
      f"({20*np.log10((b_con+1e-12)/(b_sin+1e-12)):+.2f} dB)")
