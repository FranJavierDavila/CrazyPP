#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""append_worklog_297.py — añade §187 (fase 297 · 3.11.85-SON8 · igualdad de
volumen en toda la mesa) al worklog.md en el formato de las secciones recientes."""

TEXTO = """
§187 · fase 297 · 3.11.85-SON8 · IGUALDAD DE VOLUMEN EN TODA LA MESA (refuerzo del dueño sobre el fix 2 de SON6/SON7: «no atenuar el sonido en la zona del rival dejándolo prácticamente igual de volumen que en nuestro lado de la mesa»):
· CAZA COMPLETA DE ATENUACIÓN: cero audio 3D en TODO el juego (sin PositionalAudio, sin AudioListener, sin createPanner, sin rolloffFactor — verificado estáticamente sobre toda src/game) — no existía ningún mecanismo de ganancia por distancia; la lejanía percibida era el PANEO EXTREMO. Y quedaban 3 restos del mapeo viejo x/2.5 a ±1 (que empuja los extremos a UN solo oído por equal-power): el SWISH del vuelo de la bola (c12 29135 — la bola en el extremo rival silenciaba el oído contrario), el highpass del fénix y el lowpass del humo. Los 3 convertidos.
· PAN POR DATOS (patrón de la casa): CONFIG_AUDIO.sfx.pan {divisor: 1.2, techo: 0.65} en c02 — la fábrica es EXACTAMENTE la fórmula que dictó el dueño en SON7 — y _panDe(x) en c12 como ÚNICO camino del paneo de mesa: 11 llamadas (despacho de eventos, 7 llamadas de pala — 2 arcade + 5 IA/dobles —, swish y 2 efectos). Perilla del dueño sin tocar el motor: techo más bajo (p.ej. 0.45) = aún más uniformidad; más alto = más localización lateral.
· IGUALDAD DEMOSTRADA EN ARNÉS (scripts/test_son8_igualdad.mjs · 19 OK · 0 FALLOS): energía equal-power L²+R² = 1.0 EXACTA en todo el rango ±0.65 (0 dB de diferencia entre lados — la ley del StereoPannerNode del spec WebAudio); en el MOTOR REAL con las muestras reales embebidas: bote a v=0.8 → gain 1.4078 IDÉNTICO en el fondo rival y en nuestro lado (sólo cambia el pan 0 → 0.65) y golpeo a v=5.0 → 0.6155 idéntico; _panDe extraído del BLOQUE REAL de c12 (mapeo, clamp y perilla por datos: techo 0.45 funciona sin tocar el motor); estático: cero x/2.5 a ±1, 11 llamadas, el despacho NO referencia pos.z para sonido, dato en c02; el panNode del motor honra el techo del dato y los panners siguen conectados al fxBus del ctx vivo (herencia SON7 intacta).
· REGRESIÓN: arnés del rescate SON7 (test_son7_rescate.mjs) sigue 38 OK · 0 FALLOS — el fix del silencio entre partidas no se tocó.
· PIPELINE: bump 3.11.85-SON8 (golden 89e7ae02 · 3.267.497 B, byte-exacto) · qa_version 31/0 · qa_peso 4 OK 1 AVISO (scripts/archivo, pendiente del dueño) · smoke de Pages 240 peticiones 0 fallos 0 pageerrors · pages 6339117c5 + respaldo main→proyecto · release v3.11.85-SON8 (4 ZIPs, CRC + index único 3.267.497 B, subida 4/4 limpia) · commit fdccdd6c.
"""

with open('/home/z/my-project/worklog.md', 'a', encoding='utf-8') as f:
    f.write(TEXTO)
print('§187 añadida a worklog.md')
