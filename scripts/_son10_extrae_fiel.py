#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""_son10_extrae_fiel.py — SON10 · fase 299 · EXTRACCIÓN FIEL de los botes
del m4a del dueño para la nueva variante «Original (tu grabación)».

Lección del dueño (por qué la SON9 no sonaba calcada): el recorte a 110 ms
cortaba el REBOTE INTERNO del impacto (~20 ms tras el pico, la envolvente
rebota de -26 a -12 dB — diag/debug_son10.py) y la cola hasta fundirse con
la sala (~140-160 ms) → quedaba un golpe seco «de pista de tenis». Aquí:

  · high-pass SUAVE 50 Hz (solo anti-rumble; el 110 Hz quitaba el thump)
  · recorte FIEL de 165 ms: ataque (pico-2 ms) + rebote interno + cola
    completa hasta fundirse con la sala
  · fade-out LINEAL final de 30 ms (sin desvanecer el carácter)
  · pico normalizado a -1.0 dBFS · SIN ningún otro retoque
  · variante suave/medio/fuerte = los 3 botes de anillo de la ventana
    0-18.5 s del dueño, por RMS TOTAL del recorte

Salidas: assets/sfx_reales/m4a_mesa_{a,b,c}.wav · candidatos fiels en
all_candidates_fiel/ · metadatos scripts/sfx_son10/seleccion.json
"""
import json
import math
import os
import sys

import numpy as np
import scipy.signal as ss

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from extract_real_sfx import SR, envolvente, wav_leer, wav_escribir

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(BASE, 'assets', 'sfx_reales')
CAND = os.path.join(OUT, 'all_candidates_fiel')
META = os.path.join(BASE, 'scripts', 'sfx_son10')

DUR_MS = 165          # cola natural completa (evidencia: debug_son10.py)
FADE_MS = 30          # lineal, solo anti-clic
OBJETIVO = 10 ** (-1.0 / 20)

REFS = (3.84, 9.92, 15.99, 22.15, 28.18, 32.74, 37.13)   # set demo del m4a


def principal():
    os.makedirs(CAND, exist_ok=True)
    os.makedirs(META, exist_ok=True)
    x = wav_leer('/tmp/sfx9/fuente_44k.wav')
    sos = ss.butter(4, 50.0, btype='highpass', fs=SR, output='sos')
    x50 = ss.sosfilt(sos, x)   # HP suave: conserva el thump del impacto

    n = int(DUR_MS / 1000 * SR)
    fade = np.ones(n)
    f0 = int(FADE_MS / 1000 * SR)
    fade[-f0:] = np.linspace(1, 0, f0)          # lineal, anti-clic

    recortes = []
    for k, t_ref in enumerate(REFS, 1):
        ip = int(t_ref * SR)
        lo, hi = ip - int(0.06 * SR), ip + int(0.06 * SR)
        pico = lo + int(np.argmax(np.abs(x50[lo:hi])))
        ini = pico - int(0.002 * SR)            # 2 ms antes del pico
        trozo = x50[ini:ini + n].copy()
        if len(trozo) < n:
            continue
        pico_abs = float(np.max(np.abs(trozo)))
        trozo *= fade
        rms = math.sqrt(float(np.mean(trozo ** 2)))
        espec = np.abs(np.fft.rfft(trozo)) ** 2
        fr = np.fft.rfftfreq(len(trozo), 1 / SR)
        cen = float(np.sum(fr * espec) / (np.sum(espec) + 1e-20))
        recortes.append({'n': k, 'x': trozo, 't': t_ref,
                         'rms': rms, 'pico_abs': pico_abs,
                         'pico_db': 20 * math.log10(pico_abs + 1e-12),
                         'rms_db': 20 * math.log10(rms + 1e-12),
                         'centroide': cen})
        wav_escribir(os.path.join(CAND, f'impact_fiel_{k:02d}.wav'),
                     trozo / (pico_abs + 1e-12) * OBJETIVO)

    # los 3 de la ventana del dueño (0-18.5 s): suave/medio/fuerte por RMS
    ventana = [r for r in recortes if r['t'] < 18.5]
    ventana.sort(key=lambda r: r['rms'])
    sel = {}
    n_v = len(ventana)
    sel['m4a_mesa_a'] = ventana[0]                                # suave
    sel['m4a_mesa_b'] = ventana[n_v // 2]                         # medio
    sel['m4a_mesa_c'] = ventana[-1]                               # fuerte

    print(f'· extracción FIEL: HP 50 Hz · {DUR_MS} ms (rebote interno + '
          f'cola hasta la sala) · fade lineal {FADE_MS} ms · pico -1.0 dBFS')
    print(f'· {len(recortes)} candidatos fiels en all_candidates_fiel/')

    print('\n=== VARIANTE «ORIGINAL (tu grabación)» — assets/sfx_reales/ ===')
    print(f'{"archivo":<18}{"duración":>9}{"pico":>10}{"RMS":>10}'
          f'{"centroide":>11}  origen')
    meta = {}
    for nombre in ('m4a_mesa_a', 'm4a_mesa_b', 'm4a_mesa_c'):
        r = sel[nombre]
        y = r['x'] / (r['pico_abs'] + 1e-12) * OBJETIVO
        wav_escribir(os.path.join(OUT, f'{nombre}.wav'), y)
        pico_db = 20 * math.log10(float(np.max(np.abs(y))))
        print(f'{nombre + ".wav":<18}{len(y)/SR*1000:>8.0f}ms'
              f'{pico_db:>9.1f}dB{r["rms_db"]:>9.1f}dB'
              f'{r["centroide"]:>10.0f}Hz  {r["t"]:.2f}s')
        meta[nombre] = {'duracion_ms': round(len(y) / SR * 1000),
                        'pico_dbfs': round(pico_db, 2),
                        'rms_dbfs': round(r['rms_db'], 2),
                        'centroide_hz': round(r['centroide']),
                        'origen_s': r['t']}

    with open(os.path.join(META, 'seleccion.json'), 'w', encoding='utf-8') as f:
        json.dump({'fuente': 'upload/sonido_bola.m4a', 'modo': 'FIEL',
                   'reglas': {'hp_hz': 50, 'duracion_ms': DUR_MS,
                              'fade_out_lineal_ms': FADE_MS,
                              'objetivo_dbfs': -1.0,
                              'ataque': 'pico-2ms (el ruido de sala con HP50 '
                                        'está a -32 dB, el cruce -45 dBFS no '
                                        'es alcanzable)'},
                   'detectados': len(recortes), 'seleccion': meta}, f,
                  indent=2, ensure_ascii=False)
    print('\n· metadatos: scripts/sfx_son10/seleccion.json')


if __name__ == '__main__':
    principal()
