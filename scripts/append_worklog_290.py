#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""SON2 · añade la entrada §187 al worklog.md."""
import os

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WL = os.path.join(BASE, 'worklog.md')

ENTRADA = """
§187 · fase 290 · 3.11.78-SON2 · SELECTOR DE SONIDO DEL BOTE + REPLICACIÓN EXACTA DEL VÍDEO DEL DUEÑO (petición: «una opción en Ajustes del Juego que permita seleccionar varios sonidos, con nombre, el anterior, el de la fase 289 y uno nuevo recreado EXACTO de un archivo de audio, que será el por defecto»):
· ANÁLISIS del videoplayback.weba (Opus 48 kHz estéreo, 1.165 s — el audio del vídeo de referencia): detector de transitorios propio (_son2_detecta_botes.py) sobre envolvente RMS 5 ms → 2.537 golpes, clúster dominante del bote de mesa MUY consistente (1.013 eventos, centroide 1.3-1.9 kHz) · extracción de los 8 más limpios (suelo previo <0.0022, sin segundo golpe en la cola) con ventanas de 190 ms (_son2_extrae.py).
· FIRMA ACÚSTICA REAL encontrada: ataque seco (0.85 → 0.15 en 10 ms) + ANILLO DEL TABLERO a ~868-880 Hz (modos 833/854/870/880/890/896/1104 Hz) con cola de ~100 ms — los 7 recortes de la familia son casi idénticos (misma mesa, distintas tomas). El rumble de sala a ~26 Hz (93% de la energía bruta de algunos recortes, inaudible en el juego y NO producido por una bola de 40 mm) se retira con highpass one-pole 70 Hz — el bote queda EXACTO, sin más procesado (ni EQ ni compresión ni re-síntesis).
· MUESTRAS (scripts/_son2_genera.py → sfx_son1/base64.json): real_mesa_a (t=874.9 s) · real_mesa_b (t=673.3 s, la más fuerte de la familia) · real_mesa_c (t=851.7 s) — 3 tomas naturales distintas, 190 ms, 22.4 KB b64 cada una. El bloque PP_SFX_REALES pasa de 8 a 12 claves / 176.4 KB b64 (+74 KB): + clasico_mesa (la r62 original extraída del historial git bbf88ee2 con _son2_clasico.py) y los son1_mesa_* renombrados con prefijo.
· SELECTOR (Ajustes › Juego › Sonido del bote — petición explícita «en Ajustes del Juego»): fila con ciclo ‹ › idéntica al widget ESTILO DEL RIVAL; SFX_BOTES NUEVO en c02 (data-driven, patrón de la casa): real «Real (tu vídeo de referencia)» · son1 «Realista (modelo físico)» · clasico «Clásico». Persiste en pp_sfxbote_v1 (localStorage), getter sfxBote en c12 igual que ppEstilo, despacho case 'sfxbote' con ANUNCIO + BOTE DE PRUEBA INMEDIATO al ciclar (tableBounce centro, fuerza 0.75 — el dueño oye el cambio sin salir del menú). Traducciones es/en en c00 (sfxbote_lbl, msg_sfxbote).
· MOTOR (audio_engine.js): _presetBote() lee pp_sfxbote_v1 EN CADA bote → el cambio suena EN VIVO sin reiniciar · _bufVariante resuelve mesa con el preset activo (orden con '' primero: clasico_mesa única manda sobre sufijos; real/son1 tienen _a/b/c por fuerza) + cascada de respaldo (preset sin muestras → real → son1 → clasico → síntesis) · _loadSfxReales decodifica las 12 (umbral: pala_a + AL MENOS un preset de bote) · el DEFAULT es real — también para quienes ya tenían el juego (localStorage vacío).
· QA: node --check de engine/c00/c02/c12 · arnés nuevo scripts/_son2_smoke.mjs 32/32 (12 claves, cabeceras WAV byte a byte, presets real/son1/clasico con umbrales, instancia real con _presetBote intercambiable, preset inválido → respaldo, sin muestras → null → síntesis, SFX_BOTES en c02, despacho c12) · qa_version 29/0 · qa_peso 4/0/0 · golden nuevo 4d8fde514feeb6b7 (3.253.565 B, +3.467 B de UI/código + muestras ya incrustadas).
"""

with open(WL, 'a', encoding='utf-8') as f:
    f.write(ENTRADA)
print('worklog: §187 añadida')
