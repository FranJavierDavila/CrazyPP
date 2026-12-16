#!/usr/bin/env python3
# -*- coding: utf-8 -*-
TEXTO = """
§191 · fase 301 · 3.11.89-SON12 · LA PALA SUENA AL BOTE, AMORTIGUADA POR LA GOMA:
· PETICIÓN del dueño: «solo quiero que cambies el sonido de la pala... debe sonar similar al bote solo que algo amortiguado por la goma que recubre la pala» — los clicks agudos de 3.5 kHz del golpeos.mp3 (SON11) NO eran lo que quería.
· RECETA (_son12_pala_goma.py): pala_nueva_a ← m4a_mesa_a (bote suave) · pala_nueva_b ← m4a_mesa_c (bote fuerte) — el MISMO impacto que ya le gusta; GOMA = low-pass Butterworth orden 2 a 1800 Hz (absorbe el brillo del clic) + cola ×0.75 (también absorbe la resonancia) + fade lineal 30 ms + pico -1 dBFS → 124 ms · centroide 1151/1156 Hz (el bote crudo: 165 ms).
· INYECCIÓN: _son11_insertar.py re-inyecta pala_a/b (21 claves · 328.6 KB b64) con documentación SON12 en el bloque; fuente íntegra scripts/sfx_son11/base64.json · seleccion.json en scripts/sfx_son12/.
· INTACTOS: el SAQUE sigue golpeando con la muestra de pala (SON11) · las 7 variantes de bote (Original/Cemento/Cristal/Torneo/Salón real/Metálico/MDF) · cemento ×0.62 · cristal runtime · TONO DE PALA ESTRECHO 0.96-1.06 · rateFijo m4a+cemento.
· ARNÉS: test_son12.mjs 8 OK · 0 FALLOS (pala_a/b embebidas == WAV derivados BYTE A BYTE · duración 124 ms · centroide <2 kHz vía seleccion.json numpy — el DFT casero de Node aliasaba y se sustituyó por igualdad de bytes + metadatos · pico -1 dBFS · receta documentada · 7 variantes y saque intactos) · REGRESIÓN: test_son11 14/0 (aserciones actualizadas a SON12) · test_son10 10/0 · test_3partidas 23/0 · test_son7 38/0 · test_son8 19/0 · qa_version 29/0 · qa_peso 0 fallos 1 AVISO · bump 3.11.89-SON12 · commit 1a383a64 · pages 3ab3e7806 + respaldo main→proyecto · release v3.11.89-SON12 (4 ZIPs CRC) · smoke de prod vía verificación CDN directa (smoke_prod_r244.py usa fixture CrazyPP/ vieja y quedó obsoleto).
"""
with open('/home/z/my-project/worklog.md', 'a', encoding='utf-8') as f:
    f.write(TEXTO)
print('§191 añadida a worklog.md')
