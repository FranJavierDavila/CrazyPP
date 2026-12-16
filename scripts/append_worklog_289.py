#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""SON1 · añade la entrada §186 al worklog.md (patrón append_worklog_288e.py)."""
import os

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WL = os.path.join(BASE, 'worklog.md')

ENTRADA = """
§186 · fase 289 · 3.11.77-SON1 · REALISMO DEL SONIDO DE LA PELOTA (petición del dueño: «mejorar el sonido de la pelota para que parezca realismo al máximo», referencia: vídeo real de un bote JGiq1C_FALc):
· DIAGNÓSTICO de las muestras r62 (extraídas y analizadas con FFT): la mesa picaba a 1.248 Hz con centroide 1.584 — grave y apagada para un bote real (la cáscara hueca de 40 mm suena a ~2.5-4.8 kHz) y sin dinámica por impacto.
· MODELO FÍSICO v2 (gen_sfx_son1.py NUEVO, semilla fija 8911 — build reproducible): 4 capas sumadas por muestra — (1) CLIC de contacto de 0.3-0.8 ms (pulso de media luna + ráfaga de ruido paso-bajo; las muestras NUNCA empiezan con rampa), (2) modos NO armónicos de la cáscara con gemelos desafinados (beating, la voz hueca de la bola), (3) cuerpo de madera de la mesa 175-490 Hz, (4) golpe grave 108-128 ms de peso. Todo DC-block + fade final 3 ms + normalización 0.88.
· DINÁMICA POR IMPACTO (lo que faltaba): 3 variantes de MESA (suave: cuerpo domina a 167 Hz · media: «poc» presente · fuerte: cáscara DOMINA a 2.933 Hz y tono +6%) y 2 de PALA (la fuerte lleva el crack de madera 2.05/2.68 kHz integrado). El motor elige por fuerza en _bufVariante (umbral 0.34/0.67 con fallback encadenado) — un bote flojo suena distinto a un smash, física real: más fuerza = contacto más corto = más brillo y tono más alto.
· MOTOR (audio_engine.js): _loadSfxReales carga 8 muestras (antes 5) · _playReal gana el parámetro fuerza (última posición, default 0.5 — los caminos canto/red/suelo con muestra única no cambian) · las 5 llamadas (pala, mesa, canto, red, suelo) pasan su strength post-piso · el bloque PP_SFX_REALES pasa de ~58 a ~103 KB base64 (+45 KB, dentro del presupuesto de peso; game.html +2 B por los sellos). El jitter anti-ametralladora (±1,5%) y el mapeo de rate por fila de CONFIG_AUDIO se mantienen — las variantes y el rate se multiplican.
· QA: node --check src y espejo público · espejo idéntico (cmp) · qa_version 29/0 · qa_peso 4 OK/0 AVISO/0 FALLO · arnés nuevo scripts/_son1_smoke.mjs 28/28 (8 claves, cabeceras WAV RIFF/44100/mono/16-bit verificadas byte a byte, umbrales de variante 0.33/0.34/0.66/0.67, instancia real de GameAudio con _bufVariante, presupuesto de bloque) · build byte-exacto golden nuevo 77ede8ef70a4e93b (3.250.098 B).
· NOTA: el dueño dio un vídeo de YouTube como referencia del bote real; el sandbox no puede oírlo — el modelo sigue la acústica estándar del bote de ping-pong documentada (clic <1 ms, cáscara hueca 2.5-4.8 kHz con T60 25-35 ms, cuerpo de madera grave). Ajuste fino de niveles/tono pendiente de su oído tras la subida (tabla de la casa: mesa nivel 0.5 · tonoMin 0.86 · tonoMax 1.30 — todo en c02, editable sin regenerar muestras).
"""

with open(WL, 'a', encoding='utf-8') as f:
    f.write(ENTRADA)
print('worklog: §186 añadida')
print('tamaño nuevo:', os.path.getsize(WL), 'B')
