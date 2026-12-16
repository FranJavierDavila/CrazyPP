#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
SON2 · INSERTA el bloque de muestras con 3 PRESETS de bote en audio_engine.js
=============================================================================
- Sustituye el bloque entre los marcadores PP_SFX_REALES-INICIO/FIN por el
  PP_SFX_REALES_B64 ampliado (12 claves):
    real_mesa_a/b/c  · botes REALES extraídos del vídeo del dueño (DEFAULT)
    son1_mesa_a/b/c  · modelo físico v2 (fase 289)
    clasico_mesa     · muestra r62 original (el «sonido anterior»)
    pala_a/b · canto · red · suelo (compartidos, modelo SON1)
- IDEMPOTENTE: re-ejecutar regenera el mismo bloque.
"""
import json
import os
import sys

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ENGINE = os.path.join(BASE, 'src', 'game', 'modules', 'audio_engine.js')
B64 = os.path.join(BASE, 'scripts', 'sfx_son1', 'base64.json')

INI = '/* PP_SFX_REALES-INICIO (generado por scripts/_son2_insertar.py — no editar a mano) */'
FIN = '/* PP_SFX_REALES-FIN */'

CLAVES = ('real_mesa_a', 'real_mesa_b', 'real_mesa_c',
          'son1_mesa_a', 'son1_mesa_b', 'son1_mesa_c',
          'clasico_mesa', 'pala_a', 'pala_b', 'canto', 'red', 'suelo')


def bloque(b64):
    lineas = [
        INI,
        '// SON2/SON3 · MUESTRAS SFX con 3 PRESETS de BOTE (Ajustes › Juego',
        '// › Sonido del bote — petición del dueño):',
        '//   real_mesa_a/b/c · BOTES REALES recalcaados del vídeo del dueño',
        '//     (_son3_calca.py: familia del ANILLO de la MESA 854-900 Hz,',
        '//     sin clip, cola completa, sólo highpass 40 Hz — «calcarlo tal',
        '//     cual es»). El motor los suena a rate ≈ 1.0 (calco exacto).',
        '//     PRESET POR DEFECTO.',
        '//   son1_mesa_a/b/c · modelo físico v2 de la fase 289 (clic + cáscara',
        '//     hueca + cuerpo de madera, semilla 8911).',
        '//   clasico_mesa    · la muestra r62 original (el sonido anterior).',
        '//   pala_a/b · canto · red · suelo · compartidos (modelo SON1).',
        '// El motor elige preset en _bufVariante leyendo pp_sfxbote_v1.',
        '// WAV 44100 Hz · mono · PCM 16-bit en base64. Fallback: síntesis.',
        'const PP_SFX_REALES_B64 = {',
    ]
    for k in CLAVES:
        lineas.append(f"  {k}: '{b64[k]}',")
    lineas += ['};', FIN, '']
    return '\n'.join(lineas)


def main():
    with open(B64) as f:
        b64 = json.load(f)
    for k in CLAVES:
        assert k in b64 and len(b64[k]) > 1000, f'falta base64 de {k}'

    with open(ENGINE, encoding='utf-8') as f:
        src = f.read()

    if 'PP_SFX_REALES-INICIO' not in src:
        sys.exit('FALTA el bloque PP_SFX_REALES')
    i = src.index('/* PP_SFX_REALES-INICIO')
    j = src.index(FIN, i) + len(FIN)
    nuevo = src[:i] + bloque(b64) + src[j:]
    print('audio_engine: bloque PP_SFX_REALES SUSTITUIDO (12 claves, 3 presets)')

    with open(ENGINE, 'w', encoding='utf-8') as f:
        f.write(nuevo)

    llaves = nuevo.count('{') - nuevo.count('}')
    corchetes = nuevo.count('[') - nuevo.count(']')
    print(f'llaves netas: {llaves} · corchetes netos: {corchetes}')
    if llaves != 0 or corchetes != 0:
        sys.exit('✗ el fichero quedó desbalanceado')
    total = sum(len(b64[k]) for k in CLAVES)
    print(f'bloque: {total / 1024:.1f} KB b64 · 12 muestras')


if __name__ == '__main__':
    main()
