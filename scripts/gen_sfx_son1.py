#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
SON1 · GENERADOR DE MUESTRAS SFX REALISTAS (modelo físico v2)
=============================================================
Reemplaza las muestras r62 (gen_sfx_r62.py, era_legacy) por un modelo
físico calibrado contra la acústica REAL de un bote de ping-pong
(referencia del dueño: vídeo JGiq1C_FALc — bote real grabado junto a la
mesa). Qué se oye en un bote de verdad, capa por capa:

  1. CLIC DE CONTACTO   0.3-0.8 ms de ancho (la bola comprime y rebota)
                        — transitorio casi instantáneo: la muestra NUNCA
                        empieza con rampa suave.
  2. CÁSCARA DE LA BOLA  esfera hueca de 40 mm: modos NO armónicos en
                        ~2.5-4.8 kHz con decaimiento muy rápido (T60
                        ≈ 25-35 ms). Es el «poc» brillante característico.
  3. CUERPO DE LA MESA   panel de madera: modos 180-470 Hz graves con
                        T60 ≈ 70-100 ms — el «tok» que llena el bote.
  4. GOLPE GRAVE         95-135 Hz, 25 ms, da peso físico.

DINÁMICA POR IMPACTO (3 variantes de mesa, 2 de pala): a más fuerza la
boquilla es más rígida → contacto más corto → MÁS BRILLO y TONO MÁS
ALTO, y la cáscara domina sobre el cuerpo. Las variantes hornean ese
equilibrio; el motor elige por fuerza y mantiene su mapeo de rate.

Salida: scripts/sfx_son1/base64.json (claves mesa_a/b/c, pala_a/b,
canto, red, suelo) + WAV de control en scripts/sfx_son1/wav/.
Formato idéntico al r62: WAV 44100 Hz · mono · PCM 16-bit · base64.
"""
import base64
import json
import os
import wave

import numpy as np

SR = 44100
BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(BASE, 'scripts', 'sfx_son1')
WAVD = os.path.join(OUT, 'wav')

RNG = np.random.default_rng(8911)   # semilla fija: build reproducible


# ---------------------------------------------------------------- utilidades
def envolvente_exp(n, tau_ms):
    """Decaimiento exponencial con constante de tiempo tau (ms)."""
    t = np.arange(n) / SR * 1000.0
    return np.exp(-t / tau_ms)


def modo(sr_len, freq, tau_ms, amp, detune=0.0, fase=None):
    """Modo resonante: seno con decaimiento exponencial (+ gemelo con
    desafinación para el BEATING de los modos casi degenerados de la
    cáscara — lo que da a la bola su «voz» viva en vez de un pitido)."""
    t = np.arange(sr_len) / SR
    if fase is None:
        fase = RNG.uniform(0, 2 * np.pi)
    s = amp * np.sin(2 * np.pi * freq * t + fase) * envolvente_exp(sr_len, tau_ms)
    if detune:
        f2 = freq + detune
        s += amp * 0.9 * np.sin(2 * np.pi * f2 * t + RNG.uniform(0, 2 * np.pi)) \
            * envolvente_exp(sr_len, tau_ms * 0.92)
    return s


def clic_contacto(n, dur_ms, corte_hz, amp):
    """Transitorio de contacto: pulso de media luna (la bola aplasta y
    suelta) + ráfaga de ruido paso-bajo ultra corta. El ATAQUE REAL: la
    muestra empieza aquí, sin rampa."""
    m = max(3, int(SR * dur_ms / 1000))
    t = np.linspace(0, np.pi, m)
    pulso = np.sin(t) ** 2.2                    # media luna suavizada
    ruido = RNG.normal(0, 1, n)
    # paso-bajo simple (media móvil) para limitar el corte del ruido
    k = max(1, int(SR / corte_hz))
    ruido = np.convolve(ruido, np.ones(k) / k, mode='same')
    golpe = np.zeros(n)
    golpe[:m] += pulso * amp
    golpe[:m * 3] += ruido[:m * 3] * amp * 0.55 * envolvente_exp(m * 3, dur_ms * 0.8)
    return golpe


def cuerpo_grave(n, freqs, taus, amps):
    """Panel de madera (mesa) o goma (pala): 2-4 modos graves sumados."""
    s = np.zeros(n)
    for f, tau, a in zip(freqs, taus, amps):
        s += modo(n, f, tau, a, detune=f * 0.012)
    return s


def fade_final(x, ms=3.0):
    """Cruce a cero al final (evita chasquido del corte PCM)."""
    m = min(len(x), int(SR * ms / 1000))
    if m > 0:
        x[-m:] *= np.linspace(1, 0, m)
    return x


def dc_y_normaliza(x, pico=0.88):
    """Bloquea DC y normaliza al pico pedido."""
    x = x - np.mean(x)
    m = np.max(np.abs(x))
    if m > 0:
        x = x / m * pico
    return x


def a_wav_b64(x):
    """float64 [-1,1] → WAV mono 16-bit 44100 → bytes → base64."""
    y = np.clip(x, -1, 1)
    pcm = (y * 32767).astype('<i2')
    buf = io_wav(pcm.tobytes())
    return base64.b64encode(buf).decode('ascii')


def io_wav(data_bytes):
    import io
    with io.BytesIO() as b:
        with wave.open(b, 'wb') as w:
            w.setnchannels(1)
            w.setsampwidth(2)
            w.setframerate(SR)
            w.writeframes(data_bytes)
        return b.getvalue()


# ---------------------------------------------------------------- superficies
def mesa(variante):
    """BOTE REAL en la mesa: clic + cáscara + cuerpo + golpe grave.
    suave: contacto más largo (rigidez menor) → tono más bajo, cáscara
    apagada, cuerpo domina. fuerte: contacto corto y duro → cáscara
    brillante que domina, cuerpo queda de fondo."""
    n = int(SR * 0.115)                          # 115 ms de cola total
    if variante == 'suave':
        shell_f = [2450, 2960, 3720]             # cáscara, tono bajo
        shell_tau = [11, 9, 7]
        shell_amp = [0.28, 0.17, 0.10]           # cáscara APAGADA
        body_f = [175, 285, 430]
        body_tau = [16, 13, 9]                   # cuerpo presente
        body_amp = [0.42, 0.30, 0.18]
        thump = modo(n, 108, 14, 0.34)
        click = clic_contacto(n, 0.75, 4200, 0.85)   # contacto blando
        pit = 1.0
    elif variante == 'media':
        shell_f = [2600, 3140, 3950]
        shell_tau = [13, 11, 8]
        shell_amp = [0.55, 0.34, 0.18]   # el «poc» hueco presente de verdad
        body_f = [190, 310, 465]
        body_tau = [15, 12, 9]
        body_amp = [0.40, 0.27, 0.15]
        thump = modo(n, 118, 13, 0.30)
        click = clic_contacto(n, 0.55, 6800, 0.95)
        pit = 1.0
    else:                                        # fuerte
        shell_f = [2760, 3330, 4180, 4980]       # +4.º modo brillante
        shell_tau = [14, 11, 9, 7]
        shell_amp = [0.58, 0.40, 0.26, 0.14]     # cáscara DOMINA
        body_f = [205, 330, 490]
        body_tau = [13, 10, 8]
        body_amp = [0.34, 0.21, 0.11]            # cuerpo de fondo
        thump = modo(n, 128, 11, 0.26)
        click = clic_contacto(n, 0.38, 9500, 1.05)   # contacto duro
        pit = 1.06                                # tono alto horneado
    s = np.zeros(n)
    # cáscara con gemelos desafinados (beating) — la voz hueca de la bola
    for f, tau, a in zip(shell_f, shell_tau, shell_amp):
        s += modo(n, f * pit, tau, a, detune=f * pit * 0.006)
    s += cuerpo_grave(n, [f * pit for f in body_f], body_tau, body_amp)
    s += thump
    s += click
    return dc_y_normaliza(fade_final(s))


def pala(variante):
    """GOLPE DE PALA: goma-esponja (grave, amortiguado) + hoja de madera
    (tock 700-1100 Hz). Fuerte añade el CRACK de madera (1.9-2.7 kHz,
    8 ms) del bottoming-out — v3.7.1-FEEL2 ya lo sintetizaba aparte; la
    muestra fuerte lo lleva integrado."""
    n = int(SR * 0.095)                          # 95 ms
    goma_f = [165, 235, 320]
    if variante == 'suave':
        goma_tau, goma_amp = [15, 11, 8], [0.46, 0.30, 0.16]
        hoja_f, hoja_tau, hoja_amp = [720, 980], [8, 6], [0.20, 0.12]
        click = clic_contacto(n, 0.6, 5000, 0.8)
    else:
        goma_tau, goma_amp = [13, 10, 7], [0.42, 0.28, 0.15]
        hoja_f, hoja_tau, hoja_amp = [840, 1150], [10, 7], [0.30, 0.18]
        click = clic_contacto(n, 0.4, 8800, 1.0)
    s = np.zeros(n)
    s += cuerpo_grave(n, goma_f, goma_tau, goma_amp)         # esponja
    for f, tau, a in zip(hoja_f, hoja_tau, hoja_amp):        # madera
        s += modo(n, f, tau, a, detune=f * 0.014)
    if variante == 'fuerte':
        s += modo(n, 2050, 6, 0.16, detune=22)               # crack de madera
        s += modo(n, 2680, 5, 0.10)
    s += click
    return dc_y_normaliza(fade_final(s))


def canto():
    """CANTO (chapa metálica del borde): racimo INHARMÓNICO con pares
    desafinados que laten — anillo más largo que el bote llano."""
    n = int(SR * 0.155)                          # 155 ms
    s = np.zeros(n)
    modos = [(1850, 34, 0.30), (2340, 28, 0.24), (2960, 22, 0.19),
             (3480, 18, 0.14), (4370, 14, 0.10)]
    for f, tau, a in modos:
        s += modo(n, f, tau, a, detune=f * 0.011)   # beating metálico
    s += modo(n, 210, 12, 0.18)                     # cuerpo de la chapa
    s += clic_contacto(n, 0.4, 9500, 0.9)
    return dc_y_normaliza(fade_final(s))


def red():
    """RED: golpe sordo de tela — grave corto + ráfaga de ruido
    paso-banda (la malla vibra y roza)."""
    n = int(SR * 0.095)
    s = np.zeros(n)
    s += cuerpo_grave(n, [145, 210], [13, 9], [0.42, 0.24])
    # malla: ruido paso-banda ~600 Hz con decaimiento rápido
    ruido = RNG.normal(0, 1, n)
    # paso-banda aproximado: pasa-bajo 900 − pasa-bajo 350 (diferencia)
    k1 = max(1, int(SR / 350)); k2 = max(1, int(SR / 900))
    lp1 = np.convolve(ruido, np.ones(k1) / k1, mode='same')
    lp2 = np.convolve(ruido, np.ones(k2) / k2, mode='same')
    banda = lp2 - lp1
    s[:int(SR * 0.05)] += banda[:int(SR * 0.05)] * 0.22 \
        * envolvente_exp(int(SR * 0.05), 12)
    s += clic_contacto(n, 0.7, 2600, 0.55)          # sin brillo: es tela
    return dc_y_normaliza(fade_final(s))


def suelo():
    """SUELO: knock sordo de hormigua/madera del suelo — grave con
    decaimiento medio y ruido aplastado."""
    n = int(SR * 0.105)
    s = np.zeros(n)
    s += cuerpo_grave(n, [98, 155, 240], [18, 13, 8], [0.44, 0.26, 0.12])
    s += clic_contacto(n, 0.8, 2200, 0.6)
    return dc_y_normaliza(fade_final(s))


# ---------------------------------------------------------------- main
def main():
    os.makedirs(WAVD, exist_ok=True)
    muestras = {
        'mesa_a': mesa('suave'),
        'mesa_b': mesa('media'),
        'mesa_c': mesa('fuerte'),
        'pala_a': pala('suave'),
        'pala_b': pala('fuerte'),
        'canto': canto(),
        'red': red(),
        'suelo': suelo(),
    }
    b64 = {}
    print(f"{'clave':>8} | {'dur(ms)':>8} | {'b64(B)':>7} | {'pico Hz':>8} | {'centroid':>9}")
    for k, x in muestras.items():
        b64[k] = a_wav_b64(x)
        n = len(x)
        # control: espectro de los primeros 30 ms
        seg = x[:int(SR * 0.03)] * np.hanning(int(SR * 0.03))
        esp = np.abs(np.fft.rfft(seg))
        freqs = np.fft.rfftfreq(int(SR * 0.03), 1 / SR)
        pk = freqs[np.argmax(esp[1:]) + 1]
        cent = np.sum(freqs * esp) / (np.sum(esp) + 1e-12)
        # WAV de control (auditable con cualquier reproductor)
        with open(os.path.join(WAVD, f'{k}.wav'), 'wb') as f:
            f.write(base64.b64decode(b64[k]))
        print(f"{k:>8} | {n / SR * 1000:8.1f} | {len(b64[k]):7d} | {pk:8.0f} | {cent:9.0f}")
    with open(os.path.join(OUT, 'base64.json'), 'w') as f:
        json.dump(b64, f)
    total = sum(len(v) for v in b64.values())
    print(f"\nTOTAL base64: {total / 1024:.1f} KB (r62 actual: ~58 KB)")
    print(f"JSON en {OUT}/base64.json · WAV de control en {WAVD}/")


if __name__ == '__main__':
    main()
