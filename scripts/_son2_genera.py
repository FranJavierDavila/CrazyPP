#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""SON2 · genera las 3 muestras REALES del bote (recortes del vídeo del
dueño) y las añade a scripts/sfx_son1/base64.json como real_mesa_a/b/c.
Tratamiento mínimo para replicar EXACTO: highpass one-pole 70 Hz (fuera el
rumble de sala a ~26 Hz que una bola de 40 mm no produce), normalización de
nivel y fade final 3 ms. Nada de EQ, compresión ni re-síntesis.
Selección (familia coherente del clúster dominante ~880 Hz de la mesa):
  mesa_a (suave) = bote_4  t=874.89 s
  mesa_b (media) = bote_1  t=673.31 s (el más fuerte de la familia)
  mesa_c (fuerte)= bote_7  t=851.67 s"""
import base64
import json
import os
import wave

import numpy as np

SR = 44100
DIR = '/home/z/my-project/prod-repo/scripts/sfx_son2'
BJ = '/home/z/my-project/prod-repo/scripts/sfx_son1/base64.json'

ELEGIDOS = [
    ('real_mesa_a', 'bote_4_t874.89s.wav'),
    ('real_mesa_b', 'bote_1_t673.31s.wav'),
    ('real_mesa_c', 'bote_7_t851.67s.wav'),
]


def hp70(x):
    RC = 1 / (2 * np.pi * 70)
    dt = 1 / SR
    a = RC / (RC + dt)
    y = np.zeros_like(x)
    prev_x = prev_y = 0.0
    for i in range(len(x)):
        prev_y = a * (prev_y + x[i] - prev_x)
        prev_x = x[i]
        y[i] = prev_y
    return y


B64 = json.load(open(BJ))
for clave, fich in ELEGIDOS:
    with wave.open(os.path.join(DIR, fich)) as w:
        x = np.frombuffer(w.readframes(w.getnframes()), dtype='<i2').astype(float) / 32768.0
    y = hp70(x)
    y = y - np.mean(y)
    y = y / np.max(np.abs(y)) * 0.9
    f = int(0.003 * SR)
    y[-f:] *= np.linspace(1, 0, f)
    pcm = (np.clip(y, -1, 1) * 32767).astype('<i2')
    import io
    with io.BytesIO() as b:
        with wave.open(b, 'wb') as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
            w.writeframes(pcm.tobytes())
        B64[clave] = base64.b64encode(b.getvalue()).decode('ascii')
    # verificación: duración y espectro
    seg = y[int(0.012*SR):int(0.05*SR)]
    seg = seg * np.hanning(len(seg))
    esp = np.abs(np.fft.rfft(seg))
    fr = np.fft.rfftfreq(len(seg), 1/SR)
    pk = fr[np.argmax(esp[1:]) + 1]
    cent = np.sum(fr*esp)/np.sum(esp)
    print(f'{clave}: {fich} · {len(y)/SR*1000:.0f} ms · b64 {len(B64[clave])} B · pico {pk:.0f} Hz · centroide {cent:.0f} Hz')

# WAV de control de las definitivas
os.makedirs(os.path.join(DIR, 'final'), exist_ok=True)
for clave, fich in ELEGIDOS:
    with open(os.path.join(DIR, 'final', clave + '.wav'), 'wb') as fo:
        fo.write(base64.b64decode(B64[clave]))

json.dump(B64, open(BJ, 'w'))
print(f'\nTOTAL bloque b64: {sum(len(v) for v in B64.values())/1024:.1f} KB · claves: {len(B64)}')
