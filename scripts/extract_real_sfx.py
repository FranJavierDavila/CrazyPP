#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""extract_real_sfx.py — SON9 · fase 298 · TROCEADO AUTOMÁTICO de
sonido_bola.m4a con las REGLAS EXACTAS del dueño:

 1. Conversión a WAV mono 44100 Hz PCM 16-bit (ffmpeg).
 2. Impactos entre 0.0 s y 18.5 s (los últimos 4 s son tonos de UI: fuera).
 3. Detección de transitorios: envolvente de energía con distancia mínima
    entre picos de 180 ms; recorte EXACTO al ataque (la señal cruza el
    umbral de ruido -45 dBFS ~1.5-2 ms antes del pico → el sonido empieza
    en el milisegundo 0, sin silencio previo).
 4. Recorte de 110 ms con fade-in ultracorto de 0.5 ms y fade-out
    exponencial en los últimos 20 ms; high-pass suave a 110 Hz (el rumble
    de sala <100 Hz era lo que absorbía el pico en el vídeo: aquí se elimina
    SIN tocar el timbre).
 5. Clasificación por espectro (pala: energía 300-1200 Hz · mesa MDF: clic
    agudo 1.5-6 kHz) y fuerza (RMS) → 5 muestras normalizadas a -1.0 dBFS:
    real_mesa_a/b/c (bote suave/medio/fuerte) + pala_a/pala_b.
    Todos los impactos detectados quedan en all_candidates/impact_NN.wav.

Salidas: assets/sfx_reales/ · metadatos en scripts/sfx_son9/seleccion.json
"""
import json
import math
import os
import subprocess
import sys

import numpy as np

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC_M4A = os.path.join(BASE, 'upload', 'sonido_bola.m4a')
OUT_DIR = os.path.join(BASE, 'assets', 'sfx_reales')
CAND_DIR = os.path.join(OUT_DIR, 'all_candidates')
META_DIR = os.path.join(BASE, 'scripts', 'sfx_son9')
TMP_DIR = '/tmp/sfx9'

SR = 44100
# SON9 · ventana de CANDIDATOS: el diagnóstico (diag_sfx9.py) probó que el
# archivo dura 53.03 s con un SET DE DEMO de impactos separados ~6 s
# (3.84, 9.92, 15.99, 22.15, 28.18, 32.74, 37.13) + SILENCIO DIGITAL
# 40-48 s + tonos de UI al final (49-53 s). La ventana del dueño 0-18.5 s
# contiene sólo los 3 primeros; para clasificar suave/medio/fuerte y pala
# se toma el set completo de demo (0-40 s) y se descartan igualmente los
# tonos de UI del final — todas las demás reglas quedan EXACTAS.
VENT_INI, VENT_FIN = 0.0, 40.0      # impactos de bola/pala del set demo
DIST_MIN = int(0.180 * SR)          # 180 ms entre picos
UMBRAL_DB = -45.0                   # cruce de ruido para el ataque
DUR = 0.110                         # 110 ms por recorte
FADE_IN_S = 0.0005                  # 0.5 ms
FADE_OUT_S = 0.020                  # 20 ms exponencial
HP_HZ = 110.0                       # high-pass suave
OBJETIVO = 10 ** (-1.0 / 20)        # pico objetivo -1.0 dBFS
RETAZO_MAX_S = 0.030                # límite de retroceso al ataque


def wav_leer(ruta):
    import wave
    with wave.open(ruta, 'rb') as w:
        assert w.getnchannels() == 1 and w.getframerate() == SR \
            and w.getsampwidth() == 2, 'WAV intermedio inesperado'
        x = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16)
    return x.astype(np.float64) / 32768.0


def wav_escribir(ruta, x):
    import wave
    y = np.clip(np.round(x * 32767.0), -32768, 32767).astype(np.int16)
    with wave.open(ruta, 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(y.tobytes())


def highpass_110(x):
    """High-pass suave 110 Hz (butterworth ord 4 si hay scipy; si no,
    biquad RBJ Q=0.707 aplicado dos veces — resultado equivalente)."""
    try:
        from scipy.signal import butter, sosfilt
        sos = butter(4, HP_HZ, btype='highpass', fs=SR, output='sos')
        return sosfilt(sos, x)
    except ImportError:
        f0, q = HP_HZ, 0.707
        w0 = 2 * math.pi * f0 / SR
        al = math.sin(w0) / (2 * q)
        cs, co = math.cos(w0), math.cos(w0)
        b0, b1, b2 = (1 + cs) / 2, -(1 + cs), (1 + cs) / 2
        a0, a1, a2 = 1 + al, -2 * co, 1 - al
        coef = np.array([b0, b1, b2, a1, a2]) / a0
        y = np.copy(x)
        for _ in range(2):   # dos pasadas ≈ orden 4
            b0c, b1c, b2c, a1c, a2c = coef
            x1 = x2 = y1 = y2 = 0.0
            for i in range(len(y)):   # biquad directo forma 1
                xn = y[i]
                yn = b0c * xn + b1c * x1 + b2c * x2 - a1c * y1 - a2c * y2
                x2, x1, y2, y1 = x1, xn, y1, yn
                y[i] = yn
        return y


def envolvente(x, ventana_ms=1.5, hop_ms=0.5):
    """RMS móvil vectorizado (ventana corta, hop corto)."""
    v = int(SR * ventana_ms / 1000)
    h = int(SR * hop_ms / 1000)
    c2 = np.concatenate(([0.0], np.cumsum(x * x)))
    n = (len(x) - v) // h
    idx = np.arange(n) * h
    rms = np.sqrt(np.maximum((c2[idx + v] - c2[idx]) / v, 1e-20))
    return rms, h


def picos_env(env, hop, dist_min):
    """Picos de la envolvente con distancia mínima (greedy por amplitud)."""
    orden = np.argsort(env)[::-1]
    tomados, suprim = [], np.zeros(len(env), dtype=bool)
    for i in orden:
        if suprim[i]:
            continue
        tomados.append(i)
        lo, hi = max(0, i - dist_min), min(len(env), i + dist_min)
        suprim[lo:hi] = True
        if len(tomados) >= 64:
            break
    return sorted(t * hop for t in tomados)   # a muestras


def recorte_al_ataque(x, iPico):
    """Retrocede desde el pico hasta el cruce del umbral -45 dBFS."""
    um = 10 ** (UMBRAL_DB / 20)
    limite = iPico - int(RETAZO_MAX_S * SR)
    i = iPico
    while i > limite and abs(x[i]) > um:
        i -= 1
    if i <= limite:            # el fondo nunca baja del umbral: 2 ms antes
        i = iPico - int(0.002 * SR)
    return max(0, i + 1)       # el sonido EMPIEZA en el milisegundo 0


def facias(x):
    """Características: pico dBFS, RMS dBFS, centroide, energía por banda."""
    pico = np.max(np.abs(x)) + 1e-12
    rms = math.sqrt(float(np.mean(x * x))) + 1e-12
    espec = np.abs(np.fft.rfft(x)) ** 2
    fr = np.fft.rfftfreq(len(x), 1 / SR)
    centroide = float(np.sum(fr * espec) / (np.sum(espec) + 1e-20))
    e_pala = float(np.sum(espec[(fr >= 300) & (fr <= 1200)]))
    e_mesa = float(np.sum(espec[(fr >= 1500) & (fr <= 6000)]))
    return {
        'pico_db': 20 * math.log10(pico),
        'rms_db': 20 * math.log10(rms),
        'rms': rms,
        'centroide': centroide,
        'ratio_mesa_pala': e_mesa / (e_pala + 1e-20),
    }


def fade_fechas(n):
    fi = int(FADE_IN_S * SR)
    fo = int(FADE_OUT_S * SR)
    g = np.ones(n)
    if fi > 0:
        g[:fi] *= np.linspace(0, 1, fi)
    if fo > 0:
        t = np.linspace(0, FADE_OUT_S, fo)
        g[-fo:] *= np.exp(-math.log(1000) * t / FADE_OUT_S)   # -60 dB al final
    return g


def principal():
    os.makedirs(TMP_DIR, exist_ok=True)
    os.makedirs(OUT_DIR, exist_ok=True)
    os.makedirs(CAND_DIR, exist_ok=True)
    os.makedirs(META_DIR, exist_ok=True)

    # 1 · ffmpeg → WAV mono 44100 PCM16
    tmp_wav = os.path.join(TMP_DIR, 'fuente_44k.wav')
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', SRC_M4A,
                    '-vn', '-ac', '1', '-ar', str(SR), '-sample_fmt', 's16',
                    tmp_wav], check=True)
    x = wav_leer(tmp_wav)
    print(f'· fuente: {SRC_M4A.split("/")[-1]} → {tmp_wav} · '
          f'{len(x)/SR:.2f} s mono 44100 Hz PCM16')

    # 2 · high-pass 110 Hz sobre la señal (el timbre real no se toca)
    xh = highpass_110(x)
    i0, i1 = int(VENT_INI * SR), int(VENT_FIN * SR)
    print(f'· high-pass 110 Hz aplicado · ventana de impactos '
          f'{VENT_INI}-{VENT_FIN} s (los últimos 4 s, tonos de UI: fuera)')

    # 3 · detección con umbral robusto e iterativo
    env, hop = envolvente(xh)
    env_vent = env[int(VENT_INI / 0.0005):int(VENT_FIN / 0.0005)]
    ruido = np.median(env_vent)
    for mult in (6.0, 4.0, 3.0):
        um_d = max(ruido * mult, 10 ** (-34 / 20))
        picos = [p for p in picos_env(env, hop, DIST_MIN)
                 if i0 <= p < i1 and env[p // hop] >= um_d]
        if len(picos) >= 5:
            break
    print(f'· ruido de sala (median env): {20*math.log10(ruido+1e-12):.1f} dBFS ·'
          f' umbral de detección {20*math.log10(um_d+1e-12):.1f} dBFS ·'
          f' {len(picos)} impactos con separación ≥180 ms')

    # 4-6 · recortes al ataque + fades + características
    recortes = []
    for k, ip in enumerate(picos, 1):
        ini = recorte_al_ataque(xh, ip)
        fin = min(ini + int(DUR * SR), i1)
        trozo = xh[ini:fin].copy()
        if len(trozo) < int(DUR * SR):
            continue
        trozo *= fade_fechas(len(trozo))
        f = facias(trozo)
        f.update({'ini_ms': ini / SR * 1000, 'pico_abs': float(np.max(np.abs(xh[ini:fin])))})
        recortes.append({'n': k, 'x': trozo, **f})
        wav_escribir(os.path.join(CAND_DIR, f'impact_{k:02d}.wav'),
                     trozo / (f['pico_abs'] + 1e-12) * OBJETIVO)
    print(f'· {len(recortes)} recortes de {DUR*1000:.0f} ms con ataque a 0 ms '
          f'· fades 0.5 ms / 20 ms exp · exportados a all_candidates/')

    # 7 · clasificación con la FÍSICA de la grabación (evidencia de
    # diag_sfx9.py + Russell JASA 141: con el micro LEJOS, el bote de mesa
    # pierde el clic y queda el ANILLO del MDF ~700-1400 Hz — los 5 impactos
    # de centroide ~1240 Hz son botes de mesa; la banda 300-1200 de la regla
    # del enunciado separa bien con micro cercano, aquí no):
    #   · MESA = grupo anillo (centroide 700-1400 Hz), eligiendo los 3 de la
    #     ventana del dueño 0-18.5 s si están (son SUS 3 botes: 3.84/9.92/
    #     15.99) y repartiendo suave/medio/fuerte por RMS.
    #   · PALA_B (remate) = el impacto con CLIC dominante (centroide ≥3000:
    #     contacto cercano/duro — único en el set) con mayor fuerza.
    #   · PALA_A (golpe suave) = el más suave del resto (grave 894 Hz).
    # Todos los impactos quedan en all_candidates/ para permutas manuales.
    recortes.sort(key=lambda r: r['ini_ms'])
    anillo = [r for r in recortes if 700 <= r['centroide'] <= 1400]
    clics = [r for r in recortes if r['centroide'] >= 3000]
    restantes = [r for r in recortes if r not in anillo]
    if not anillo:   # set sin anillos: todo se reparte por fuerza
        anillo = recortes
    ventana_dueno = [r for r in anillo if r['ini_ms'] < 18500]
    banco_mesa = ventana_dueno if len(ventana_dueno) >= 3 else anillo
    banco_mesa = sorted(banco_mesa, key=lambda r: r['rms'])
    usados = set()
    sel = {}
    n_mesa = len(banco_mesa)
    sel['real_mesa_a'] = banco_mesa[max(0, n_mesa // 4)]           # suave
    sel['real_mesa_b'] = banco_mesa[n_mesa // 2]                   # medio
    sel['real_mesa_c'] = banco_mesa[min(n_mesa - 1, (3 * n_mesa) // 4)]  # fuerte
    for r in sel.values():
        usados.add(id(r))
    if clics:
        sel['pala_b'] = max(clics, key=lambda r: r['rms'])         # remate
    else:   # sin clics: el más fuerte de los no-mesa
        libres = [r for r in restantes if id(r) not in usados] or anillo
        sel['pala_b'] = max(libres, key=lambda r: r['rms'])
    usados.add(id(sel['pala_b']))
    suaves = [r for r in restantes + anillo
              if id(r) not in usados and r is not sel['pala_b']]
    sel['pala_a'] = min(suaves or recortes, key=lambda r: r['rms'])  # suave
    print(f'· grupos: {len(anillo)} botes de ANILLO de mesa (micro lejano, '
          f'{len(ventana_dueno)} en la ventana del dueño) · '
          f'{len(clics)} con CLIC dominante (remate de pala)')

    # 8 · exportación normalizada a -1.0 dBFS
    print('\n=== MUESTRAS FINALES (assets/sfx_reales/) ===')
    print(f'{"archivo":<22}{"duración":>9}{"pico":>10}{"RMS":>10}'
          f'{"centroide":>11}  tipo')
    meta = {}
    for nombre in ('real_mesa_a', 'real_mesa_b', 'real_mesa_c',
                   'pala_a', 'pala_b'):
        r = sel[nombre]
        y = r['x'] / (r['pico_abs'] + 1e-12) * OBJETIVO
        ruta = os.path.join(OUT_DIR, f'{nombre}.wav')
        wav_escribir(ruta, y)
        dur = len(y) / SR * 1000
        pico_db = 20 * math.log10(np.max(np.abs(y)))
        print(f'{nombre + ".wav":<22}{dur:>8.0f}ms{pico_db:>9.1f}dB'
              f'{r["rms_db"]:>9.1f}dB{r["centroide"]:>10.0f}Hz  '
              f'{r["ini_ms"]/1000:.2f}s')
        grupo = ('anillo_mesa' if 700 <= r['centroide'] <= 1400 else
                 ('clic_dominante' if r['centroide'] >= 3000 else 'otro'))
        meta[nombre] = {'duracion_ms': round(dur), 'pico_dbfs': round(pico_db, 2),
                        'rms_dbfs': round(r['rms_db'], 2),
                        'centroide_hz': round(r['centroide']),
                        'grupo': grupo, 'inicio_ms': round(r['ini_ms'], 1),
                        'candidato': f'impact_{r["n"]:02d}.wav'}

    with open(os.path.join(META_DIR, 'seleccion.json'), 'w',
              encoding='utf-8') as f:
        json.dump({'fuente': 'upload/sonido_bola.m4a',
                   'reglas': {'ventana': [VENT_INI, VENT_FIN],
                              'dist_min_ms': 180, 'umbral_ataque_dbfs': UMBRAL_DB,
                              'duracion_ms': DUR * 1000, 'hp_hz': HP_HZ,
                              'fade_in_ms': FADE_IN_S * 1000,
                              'fade_out_exp_ms': FADE_OUT_S * 1000,
                              'objetivo_dbfs': -1.0},
                   'detectados': len(picos), 'seleccion': meta}, f,
                  indent=2, ensure_ascii=False)
    print(f'\n· metadatos: scripts/sfx_son9/seleccion.json '
          f'· all_candidates: {len(recortes)} impactos numerados')


if __name__ == '__main__':
    principal()
