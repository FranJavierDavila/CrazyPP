#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""_son10_insertar.py — SON10 · fase 299 · AÑADE las 3 claves de la nueva
variante «Original (tu grabación)» — m4a_mesa_a/b/c, EXTRAÍDAS FIELMENTE del
m4a del dueño (_son10_extrae_fiel.py: HP 50 Hz, 165 ms con rebote interno y
cola completa, fade lineal, -1 dBFS) — al bloque PP_SFX_REALES_B64 (18
claves). Las 15 anteriores quedan INTACTAS.

Fuente íntegra: scripts/sfx_son10/base64.json. IDEMPOTENTE.
"""
import base64
import json
import os
import re
import sys

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ENGINE = os.path.join(BASE, 'src', 'game', 'modules', 'audio_engine.js')
B64_PREVIO = os.path.join(BASE, 'scripts', 'sfx_son9', 'base64.json')
B64_FUENTE = os.path.join(BASE, 'scripts', 'sfx_son10', 'base64.json')
WAVS = os.path.join(BASE, 'assets', 'sfx_reales')

NUEVAS = ('m4a_mesa_a', 'm4a_mesa_b', 'm4a_mesa_c')
TODAS = ('m4a_mesa_a', 'm4a_mesa_b', 'm4a_mesa_c',
         'torneo_mesa_a', 'torneo_mesa_b', 'torneo_mesa_c',
         'real_mesa_a', 'real_mesa_b', 'real_mesa_c',
         'son1_mesa_a', 'son1_mesa_b', 'son1_mesa_c',
         'clasico_mesa', 'pala_a', 'pala_b', 'canto', 'red', 'suelo')

INI_MARCA = re.compile(r'/\* PP_SFX_REALES-INICIO[^\n]*\n')
FIN = '/* PP_SFX_REALES-FIN */'


def b64_wav(ruta):
    with open(ruta, 'rb') as f:
        return base64.b64encode(f.read()).decode('ascii')


def bloque(b64):
    lineas = [
        '/* PP_SFX_REALES-INICIO (generado por scripts/_son10_insertar.py'
        ' — no editar a mano) */',
        '// SON10 · fase 299 · VARIANTE «ORIGINAL (TU GRABACIÓN)» + presets',
        '// por MATERIAL (el dueño los usará según la mesa o la bola):',
        '//   m4a_mesa_a/b/c · EXTRACCIÓN FIEL del m4a del dueño',
        '//     (_son10_extrae_fiel.py): HP suave 50 Hz · 165 ms CON el',
        '//     rebote interno del impacto (~20 ms) y la cola hasta fundirse',
        '//     con la sala (lección: los 110 ms de SON9 cortaban el',
        '//     carácter → sonaba «pista de tenis») · fade lineal 30 ms ·',
        '//     pico -1.0 dBFS · TONO FIJO en el motor (rate 1.0: tal cual,',
        '//     sin deformar el timbre) · PRESET POR DEFECTO del juego.',
        '//   torneo_mesa_a/b/c · «Madera de torneo» (síntesis modal SON5/6).',
        '//   real_mesa_a/b/c · «Salón real (vídeo)» (anillo ~1240 Hz).',
        '//   son1_mesa_a/b/c · «Metálico (modelo físico)» (fase 289).',
        '//   clasico_mesa · «MDF clásico» (la r62 original).',
        '//   pala_a/b · canto · red · suelo · compartidos (SON9: pala_a/b',
        '//     son golpes reales del m4a del dueño).',
        '// El motor elige preset en _bufVariante leyendo pp_sfxbote_v1 y el',
        '// VOLUMEN en pp_botevol (slider 0.3-2.5) con la curva de pegada',
        '// 0.48+0.52·s^0.6. WAV 44100 Hz · mono · PCM 16-bit en base64.',
        '// Fallback: síntesis.',
        'const PP_SFX_REALES_B64 = {',
    ]
    for k in TODAS:
        lineas.append(f"  {k}: '{b64[k]}',")
    lineas += ['};', FIN, '']
    return '\n'.join(lineas)


def principal():
    with open(B64_PREVIO) as f:
        b64 = json.load(f)
    for k in NUEVAS:
        ruta = os.path.join(WAVS, f'{k}.wav')
        if not os.path.exists(ruta):
            sys.exit(f'ABORTA: falta {ruta} (corre _son10_extrae_fiel.py)')
        b64[k] = b64_wav(ruta)
    os.makedirs(os.path.dirname(B64_FUENTE), exist_ok=True)
    with open(B64_FUENTE, 'w') as f:
        json.dump(b64, f)
    for k in TODAS:
        assert k in b64 and len(b64[k]) > 500, f'falta base64 de {k}'

    with open(ENGINE, encoding='utf-8') as f:
        js = f.read()
    m0 = INI_MARCA.search(js)
    i1 = js.find(FIN)
    if not m0 or i1 < 0 or i1 < m0.start():
        sys.exit('ABORTA: marcadores del bloque no encontrados')
    js2 = js[:m0.start()] + bloque(b64) + js[i1 + len(FIN):]
    with open(ENGINE, 'w', encoding='utf-8') as f:
        f.write(js2)
    tam = sum(len(b64[k]) for k in TODAS)
    print(f'· bloque actualizado: {len(TODAS)} claves · {tam/1024:.1f} KB b64')
    print('· añadidas con extracción FIEL del m4a:', ', '.join(NUEVAS))
    print('· fuente íntegra: scripts/sfx_son10/base64.json')


if __name__ == '__main__':
    principal()
