#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""_son5_genera.py — SON5/SON6 · SÍNTESIS MODAL DEL BOTE «TORNEO»
calibrada con los papers científicos + re-normalización AUDIBLE del preset
Real.

SON6 · fase 295 · AJUSTE FINO DEL TIMBRE (petición del dueño: «timbre más
seco y con más pegada» — referencia Eleven Table Tennis en Quest 3):
 · El CLICK desplaza parte de su energía desde 11 kHz a la banda 3.0-5.5
   kHz: los altavoces laterales del visor rinden en 2-5 kHz — el
   transitorio «muerde» ahí (la firma ~11 kHz de Gossard sigue presente
   pero ya no es la que más energía lleva). Resonador 4.2 kHz 0.60 +
   11 kHz 0.35 + 5.8 kHz 0.25; banda de ruido 2.6-9.5 kHz.
 · La COLA del anillo de la mesa pasa de T60 90/75/60 ms a 50/42/35 ms
   (suave/media/fuerte): bote ultraseco y nítido, sin resonancia larga —
   los buffers se acortan a 80/70/60 ms (la cola muere ~T60+3.5τ).
 · La normalización por ENERGÍA AUDIBLE (150 Hz-12 kHz) SE MANTIENE
   (RMS objetivo idéntico): cambia el TIMBRE, no la sonoridad.

BASE CIENTÍFICA (leída y citada en el worklog §191):
 · Gossard et al. 2024 (arXiv:2409.11760, Sony AI/U. Tübingen): los botes
   de tenis de mesa exhiben energía CONSISTENTE alrededor de 11 kHz; la
   firma principal del bote dura ~15 ms y la señal audible se extiende más
   allá del contacto (vibración de mesa + sala); el VOLUMEN codifica la
   fuerza (el jugador anticipa por él); spin → más agudos.
 · Kawazoe & Suzuki 2003/2004: contacto bola-raqueta 1.3-1.8 ms; contra
   MESA (placa rígida) el contacto Hertziano es aún más corto (~0.5-1 ms).
 · Russell (JASA 141, 3979 · 2017 «Acoustics of ping-pong»): el sonido del
   impacto es la suma de los modos de la BOLA (cáscara hueca fina, modos
   ~5-8 kHz) y de la PLACA (mesa); el micro lejos pierde el click y queda
   solo el anillo — lo que le pasa al vídeo del dueño.
 · Erlandsson 2020 (DIVA): la sonoridad percibida de un transitorio depende
   del onset — un click <2 ms a plena energía manda sobre todo lo demás.

AUDITORÍA _son5_audita.py (por qué los actuales son tenues):
 · real_mesa_* (vídeo del dueño): el pico 0.95 lo ABSORBE el rumble <100 Hz
   de la sala; el RMS audible del bote real dentro del WAV es ~1/3 del
   nominal y en el Quest (que apenas reproduce sub-100 Hz) suena tenue.
 · son1: RMS total 0.09-0.10, energía en cuerpo 100-600 — apagado.
 · clasico: el mejor balance (ataque/RMS 1.84), por eso el dueño lo
   prefiere — pero corto (42 ms) y su nivel de motor lo deja bajo.

DISEÑO «TORNEO» — tres capas físicas sumadas (modelo del impacto real):
 1. CLICK DE CONTACTO (bola↔mesa, pulso Hertziano ~0.8-1.4 ms): ráfaga de
    ruido bandpass 3-11.5 kHz + resonador en 11 kHz (la firma del paper)
    con envolvente media-seno. Escala FUERTE con la velocidad (más velocidad
    → más fuerza de contacto → click más brillante y sonoro).
 2. CÁSCARA DE LA BOLA (modos de esfera hueca 40 mm): 5.4k/6.2k/8.1 kHz,
    Q alto, decay 10-18 ms — el «ting» que identifica la bola de ping-pong.
 3. ANILLO DE LA MESA (placa 25 mm ITTF): modos 710/854/877/886/960 Hz
    (los del vídeo del dueño, medida real de SU mesa) + 1150 Hz en los
    fuertes, cola exponencial T60 50/42/35 ms (SON6: ultraseco — antes
    90/75/60).
Normalización por ENERGÍA AUDIBLE (RMS en 150-12 kHz): el sub-grave NO
participa. Pico ≤ 0.95. DC-block + fade 3 ms. 44100 Hz mono PCM16.

RE-NORMALIZACIÓN «REAL» (el vídeo del dueño, mismo timbre — solo audible):
 highpass 130 Hz one-pole (fuera el rumble que robaba el pico) + ganancia
 hasta pico 0.95. Nada más: el carácter queda TAL CUAL.

Salida: JSON base64 para _son5_insertar.py."""
import base64
import json
import math
import wave
import struct

import numpy as np

SR = 44100
RNG = np.random.default_rng(73051)   # semilla fija — build reproducible


def one_pole_hp(x, fc):
    dt = 1.0 / SR
    rc = 1.0 / (2 * math.pi * fc)
    a = rc / (rc + dt)
    y = np.zeros_like(x)
    prev_x = 0.0
    prev_y = 0.0
    for i in range(len(x)):
        prev_y = a * (prev_y + x[i] - prev_x)
        prev_x = x[i]
        y[i] = prev_y
    return y


def bandpass_ruido(n, f1, f2, rng):
    """Ruido gaussiano con banda [f1,f2] (FFT masking) — espectro plano."""
    x = rng.standard_normal(n)
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(n, 1.0 / SR)
    m = (f >= f1) & (f <= f2)
    X[~m] = 0
    return np.fft.irfft(X, n)


def click_contacto(ms, brillo, rng):
    """Pulso Hertziano: envolvente media-seno Tc ms × ruido bandpass con
    resonadores 4.2 kHz (SON6: la banda donde MUERDE el visor) y 11 kHz
    (firma del paper) y en 5.8 kHz (modos de bola)."""
    n = int(SR * ms / 1000)
    env = np.sin(np.pi * np.arange(n) / n) ** 1.5
    # SON6 · banda del click centrada en la PRESENCIA 3.0-5.5 kHz — los
    # altavoces laterales de Quest 3 son más eficientes en 2-5 kHz; el
    # extremo 9.5-11.5 kHz del ruido cae (inaudible en el visor)
    ruido = bandpass_ruido(n, 2600, 9500, rng)
    # resonador de PRESENCIA 4.2 kHz (SON6, gana el peso principal)
    res42 = np.sin(2 * np.pi * 4200 * np.arange(n) / SR)
    # la firma ~11 kHz del paper de Sony AI sigue — ya no domina
    res11 = np.sin(2 * np.pi * 11000 * np.arange(n) / SR)
    env11 = env ** 2
    res58 = np.sin(2 * np.pi * 5800 * np.arange(n) / SR) * 0.25
    sig = ruido * (0.55 + 0.45 * brillo) + res42 * 0.60 * env11 + \
        res11 * 0.35 * env11 + res58
    return sig * env


def cascara_bola(ms, amp, rng):
    """Modos de la cáscara hueca de la bola (Russell): 5.4/6.2/8.1 kHz con
    Q alto — decay exponencial corto (10-18 ms)."""
    n = int(SR * ms / 1000)
    t = np.arange(n) / SR
    sig = np.zeros(n)
    for (f, q, g) in ((5400, 34, 1.0), (6200, 38, 0.8), (8100, 30, 0.55)):
        tau = q / (2 * math.pi * f)
        sig += g * np.sin(2 * np.pi * f * t + rng.uniform(0, 6.28)) * \
            np.exp(-t / tau)
    return sig * amp


def anillo_mesa(ms, fuerza, rng):
    """Modos de la MESA (los del vídeo del dueño: 854/877/886/900 Hz
    medidos; placa ITTF 25 mm): cola exponencial — T60 según fuerza.
    SON6 · T60 50/42/35 ms (antes 90/75/60): el bote reglamentario es
    ULTRASECO — el anillo muere antes de que llegue el siguiente."""
    n = int(SR * ms / 1000)
    t = np.arange(n) / SR
    t60 = {0: 0.050, 1: 0.042, 2: 0.035}[fuerza]
    tau = t60 / 6.9     # T60 → constante de tiempo exp
    modos = [(854, 1.0), (877, 0.85), (886, 0.9), (900, 0.6), (710, 0.5),
             (960, 0.45)]
    if fuerza == 2:
        modos += [(1150, 0.5), (1180, 0.35)]
    sig = np.zeros(n)
    for f, g in modos:
        fjit = f * (1.0 + rng.uniform(-0.004, 0.004))   # variación natural
        sig += g * np.sin(2 * np.pi * fjit * t + rng.uniform(0, 6.28)) * \
            np.exp(-t / tau)
    # micro-ruido de superficie en el ataque del anillo (contacto real)
    n_atq = int(SR * 0.006)
    atq = bandpass_ruido(n_atq, 1200, 4000, rng) * 0.12 * \
        np.sin(np.pi * np.arange(n_atq) / n_atq)
    sig[:n_atq] += atq
    return sig


def genera_fuerza(fuerza):
    """suave (0) · media (1) · fuerte (2) — pesos físicos: el click escala
    fuerte con la velocidad; el anillo poco (saturación de contacto)."""
    rng = np.random.default_rng(73051 + fuerza * 977)
    ms_click = {0: 0.8, 1: 1.05, 2: 1.4}[fuerza]
    click = click_contacto(ms_click, {0: 0.45, 1: 0.75, 2: 1.0}[fuerza], rng)
    bola = cascara_bola({0: 10, 1: 14, 2: 18}[fuerza],
                        {0: 0.18, 1: 0.30, 2: 0.42}[fuerza], rng)
    anillo = anillo_mesa({0: 80, 1: 70, 2: 60}[fuerza], fuerza, rng)
    n = max(len(anillo), len(bola) + int(SR * 0.001), len(click) + int(SR * 0.0005))
    mez = np.zeros(n)
    # el click y la cáscara nacen en t=0; el anillo arranca CON el contacto
    # (SON5b · el ANILLO es la masa del sonido: el click es el filo —
    # crest factor objetivo 4-5, no 9-10 que el techo de pico aplastaba)
    mez[:len(click)] += click * {0: 0.28, 1: 0.42, 2: 0.55}[fuerza]
    mez[:len(bola)] += bola
    # el anillo normalizado por su PROPIO pico antes de mezclar: los modos
    # coherentes no clavan picos falsos y el crest queda bajo control
    anillo = anillo / (np.abs(anillo).max() + 1e-9) * 0.95
    mez[:len(anillo)] += anillo * {0: 1.0, 1: 1.02, 2: 1.05}[fuerza]
    # waveshaper suave (tanh k=1.4 — el compresor del mastering): doma los
    # picos coherentes del arranque SIN aplastar el timbre — crest 4-7
    k = 1.4
    mez = np.tanh(k * mez) / math.tanh(k)
    return mez


def renormaliza_audible(x, floor_hp=130.0):
    """Highpass 130 Hz (el rumble que ABSORBÍA el pico) + normalización a
    pico 0.95. Mismo timbre — solo audible (preset Real del dueño)."""
    y = one_pole_hp(x, floor_hp)
    y = one_pole_hp(y, floor_hp)          # 2.ª pasada: pendiente más limpia
    pk = np.abs(y).max()
    return y / pk * 0.95


def rms_audible(x):
    """RMS en la banda AUDIBLE del bote (150 Hz-12 kHz): el objetivo de
    normalización — el sub-grave NO participa."""
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1.0 / SR)
    X[(f < 150) | (f > 12000)] = 0
    y = np.fft.irfft(X, len(x))
    return float(np.sqrt((y ** 2).mean()))


def acabado(x, objetivo_rms, pk_max=0.95):
    """DC-block → normalización por ENERGÍA AUDIBLE al objetivo → techo de
    pico → fade final 3 ms."""
    x = x - x.mean()
    r = rms_audible(x)
    if r > 1e-9:
        x = x * (objetivo_rms / r)
    pk = np.abs(x).max()
    if pk > pk_max:
        x = x * (pk_max / pk)
    fade = int(SR * 0.003)
    x[-fade:] *= np.linspace(1, 0, fade)
    x[:int(SR * 0.0005)] *= np.linspace(0, 1, int(SR * 0.0005))
    return x


def wav16(x):
    x = np.clip(x, -0.999, 0.999)
    import io
    buf = io.BytesIO()
    with wave.open(buf, 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(struct.pack('<' + 'h' * len(x),
                                  *[int(round(v * 32767)) for v in x]))
    return buf.getvalue()


RMS_OBJETIVO = {0: 0.16, 1: 0.18, 2: 0.20}   # suave/media/fuerte (audible,
                                             # crest 4-7 realista)

salida = {}

# ① TORNEO — 3 variantes por fuerza
for fuerza, suf in ((0, 'a'), (1, 'b'), (2, 'c')):
    x = genera_fuerza(fuerza)
    x = acabado(x, RMS_OBJETIVO[fuerza])
    salida['torneo_mesa_' + suf] = base64.b64encode(wav16(x)).decode('ascii')
    pk = float(np.abs(x).max())
    print(f"torneo_mesa_{suf}: {len(x)/SR*1000:.0f} ms · pk {pk:.3f} · "
          f"rms_aud {rms_audible(x):.3f}")

# ② REAL — re-normalización audible del vídeo del dueño (mismo timbre)
for suf in ('a', 'b', 'c'):
    with wave.open(f'/tmp/sfx_audit/real_mesa_{suf}.wav', 'rb') as w:
        n = w.getnframes()
        raw = w.readframes(n)
    x = np.array(struct.unpack('<' + 'h' * (len(raw) // 2), raw),
                 dtype=np.float64) / 32768.0
    x = renormaliza_audible(x)
    salida['real_mesa_' + suf] = base64.b64encode(wav16(x)).decode('ascii')
    print(f"real_mesa_{suf} (renorm): {len(x)/SR*1000:.0f} ms · "
          f"pk {np.abs(x).max():.3f} · rms_aud {rms_audible(x):.3f}")

with open('/tmp/sfx_son5_base64.json', 'w') as f:
    json.dump(salida, f)
print('claves:', len(salida), '· /tmp/sfx_son5_base64.json')
