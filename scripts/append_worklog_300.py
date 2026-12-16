#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""append_worklog_300.py — añade §190 (fase 300 · 3.11.88-SON11 · pala real
de golpeos.mp3 + saque con golpe + par muy distinto: cemento y cristal)."""

TEXTO = """
§190 · fase 300 · 3.11.88-SON11 · PALA CREÍBLE + SAQUE CON GOLPE + UN PAR DE VARIANTES MUY DISTINTAS:
· DIAGNÓSTICO (golpeos.mp3 · 12.8 s mono 256kbps): 41 golpes detectados por PICO instantáneo (ventana 1 ms — los transitorios de pala son secos: pico global -0.3 dBFS con RMS global -29.6 dB; la envolvente RMS de 10 ms los diluye y la detección clásica daba 0; además el primer intento de bucle manual tenía código residual que reiniciaba picos — reescrito con find_peaks). Elegidos #19 suave (6.14 s · RMS15ms -18.1 dB · 3102 Hz) y #13 fuerte (4.36 s · -16.6 dB · 3464 Hz) — centrales <4.5 kHz; los >5.6 kHz son toques de borde/goma.
· PALA REAL: _son11_extrae_pala.py con la regla fiel SON10 (HP 50 Hz · recorte hasta que la cola cae 35 dB bajo el pico propio, cap 300 ms · fade lineal 30 ms · -1 dBFS) → pala_nueva_a/b (120 ms) SUSTITUYEN pala_a/b vía _son11_insertar.py (21 claves · 327.8 KB b64 · fuente íntegra scripts/sfx_son11/base64.json). TONO DE PALA ESTRECHO 0.96-1.06 en c02 (el tono por velocidad 0.84-1.34 deformaba el timbre — el dueño: «no es para nada creíble»).
· SAQUE: root cause — serve() era un SOPLIDO DE RUIDO a 650 Hz (playNoise 0.14/650/0.8) que no sonaba a nada (el dueño: «el golpe del saque no se escucha, parece que no tiene sonido») → serve() GOLPEA con la muestra real de pala (fuerza media 0.78 · tono fijo 1.0) con fallback al ruido (el sonido nunca rompe el saque).
· PAR MUY DISTINTO: CEMENTO — cemento_mesa_a/b/c derivada FIEL del m4a del dueño (resample_poly 50/31 = ×0.62 pitch abajo; el intento 31/50 quedaba invertido — 102 ms agudo — corregido a 266 ms grave — + low-pass 900 Hz) · CRISTAL — síntesis RUNTIME _genCristal (0 KB en el HTML): click + 3 modos agudos (2.1-6.9 kHz) con decay largo y shimmer, a/b/c de 0.35/0.45/0.60 s. Ambas en _presetBote/_bufVariante/_loadSfxReales (umbral ok.cemento_mesa_a + generación post-decode) y rateFijo extendido a cemento (derivada fiel).
· AJUSTES: SFX_BOTES con 7 variantes (es/en): ORIGINAL (TU GRABACIÓN) [m4a, default] · CEMENTO (MESA EXTERIOR) [cemento] · CRISTAL (BOLA DE VIDRIO) [cristal] · MADERA DE TORNEO [torneo] · SALÓN REAL (VÍDEO) [real] · METÁLICO (MODELO FÍSICO) [son1] · MDF CLÁSICO [clasico].
· ARNÉS: test_son11.mjs 14 OK · 0 FALLOS (palas nuevas ≠ m4a · serve() toca pala con tono fijo · cemento decodifica · cristal runtime · bote con cristal suena · cemento tono fijo · 7 ids y nombres · tono pala estrecho) · REGRESIÓN: test_son10.mjs 10/0 (aserción 5→7 variantes) · test_3partidas.mjs 23/0 · test_son7_rescate.mjs 38/0 · test_son8_igualdad.mjs 19/0 · qa_version 31/0 · qa_peso 0 fallos 1 AVISO · smoke de Pages verde · pages ea56db249 + respaldo main→proyecto · release v3.11.88-SON11 (4 ZIPs CRC) · commit f7a7620d.
"""

with open('/home/z/my-project/worklog.md', 'a', encoding='utf-8') as f:
    f.write(TEXTO)
print('§190 añadida a worklog.md')
