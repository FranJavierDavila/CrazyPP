#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""append_worklog_299.py — añade §189 (fase 299 · 3.11.87-SON10 · variante
«Original (tu grabación)» calcada al m4a + 5 sonidos renombrados por
material) al worklog.md."""

TEXTO = """
§189 · fase 299 · 3.11.87-SON10 · VARIANTE «ORIGINAL (TU GRABACIÓN)» — CALCADA AL M4A DEL DUEÑO + 5 SONIDOS RENOMBRADOS POR MATERIAL:
· DIAGNÓSTICO (el dueño: la SON9 «se asemeja al sonido de una pista de tenis, no tenis de mesa»): diag_colas_son10.py + debug_son10.py probaron la CAUSA — la envolvente real de cada impacto DECAE a -26 dB en 10 ms, REBOTA a -12 dB a los ~20 ms (transitorio interno del bote — parte del carácter) y se funde con la sala (~-32 dB con HP50) hacia los 140-160 ms. Los recortes de 110 ms de SON9 CORTABAN el rebote interno y la cola → quedaba un golpe seco «de pista de tenis». Agravante del MOTOR: el tono por velocidad (0.86-1.30) deformaba el timbre en cada bote.
· EXTRACCIÓN FIEL (_son10_extrae_fiel.py): high-pass SUAVE 50 Hz (el 110 Hz de la regla SON9 quitaba el thump del impacto), recorte de 165 ms CON el rebote interno + cola completa, fade-out LINEAL 30 ms (solo anti-clic), pico -1.0 dBFS, SIN más retoques → assets/sfx_reales/m4a_mesa_a/b/c.wav (los 3 botes de anillo de la ventana 0-18.5 s del dueño: suave/medio/fuerte por RMS — RMS -21.2 dB, centroides 1345-1351 Hz) · 7 candidatos fiels en all_candidates_fiel/ · metadatos scripts/sfx_son10/seleccion.json. El ataque es pico-2 ms (con HP50 el ruido de sala está a -32 dB y el cruce de -45 dBFS no es alcanzable — documentado en seleccion.json).
· INYECCIÓN (_son10_insertar.py): el bloque PP_SFX_REALES_B64 pasa a 18 CLAVES (233.6 KB b64, +57 KB) · fuente íntegra scripts/sfx_son10/base64.json · lista de decode de _loadSfxReales ampliada (m4a_mesa_a/b/c primero) + umbral con m4a_mesa_a.
· MOTOR (fidelidad total): _presetBote() acepta 'm4a' y es el DEFAULT (el dueño: «yo quiero una variante que sea como el audio del archivo adjunto») · _bufVariante: fallback m4a_mesa primero · _playReal: TONO FIJO rate=1.0 cuando el preset es m4a (ni tono por velocidad ni jitter — el timbre suena TAL CUAL al archivo; la fuerza la lleva el VOLUMEN con la curva 0.48+0.52·s^0.6 y botevol) · c12: getter pp_sfxbote_v1 default m4a.
· AJUSTES RENOMBRADOS POR MATERIAL (el dueño: «renombra en ajustes los sonidos por algo mejor... podremos usar estos diferentes sonidos más adelante según la mesa o la bola») — SFX_BOTES con 5 variantes (es/en): ORIGINAL (TU GRABACIÓN) [m4a, default] · MADERA DE TORNEO [torneo] · SALÓN REAL (VÍDEO) [real] · METÁLICO (MODELO FÍSICO) [son1] · MDF CLÁSICO [clasico]. El selector de Ajustes › Sonido cicla las 5.
· ARNÉS: test_son10.mjs 10 OK · 0 FALLOS (decodificación de las 3 fiels a 165 ms · TONO FIJO: playbackRate 1.0 aunque el dispatcher pida 1.3 · las otras variantes conservan su tono por velocidad · selección por fuerza a/b/c · 5 ids y nombres es/en) · REGRESIÓN: test_3partidas.mjs 23/0 · test_son7_rescate.mjs 38/0 (aserción default actualizada: real→m4a) · test_son8_igualdad.mjs 19/0 · qa_version 31/0 · qa_peso 0 fallos 1 AVISO · smoke de Pages verde · pages 84e59f433 + respaldo main→proyecto · release v3.11.87-SON10 (4 ZIPs CRC + index 3.268.136 B) · commit d303c245.
"""

with open('/home/z/my-project/worklog.md', 'a', encoding='utf-8') as f:
    f.write(TEXTO)
print('§189 añadida a worklog.md')
