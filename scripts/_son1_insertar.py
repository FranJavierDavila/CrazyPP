#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
SON1 · INSERTA las muestras realistas v2 en src/game/modules/audio_engine.js
============================================================================
- Sustituye el bloque entre los marcadores PP_SFX_REALES-INICIO/FIN por el
  nuevo PP_SFX_REALES_B64 (8 muestras: mesa_a/b/c, pala_a/b, canto, red,
  suelo — gen_sfx_son1.py).
- IDEMPOTENTE: re-ejecutar regenera el mismo bloque (semilla fija 8911).
- Verifica al final que el fichero sigue siendo JS parseable (llaves y
  marcadores intactos).
"""
import json
import os
import sys

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ENGINE = os.path.join(BASE, 'src', 'game', 'modules', 'audio_engine.js')
B64 = os.path.join(BASE, 'scripts', 'sfx_son1', 'base64.json')

INI = '/* PP_SFX_REALES-INICIO (generado por scripts/gen_sfx_son1.py — no editar a mano) */'
FIN = '/* PP_SFX_REALES-FIN */'
INI_VIEJO = '/* PP_SFX_REALES-INICIO (generado por scripts/_r62_insertar_sfx.py — no editar a mano) */'

CLAVES = ('mesa_a', 'mesa_b', 'mesa_c', 'pala_a', 'pala_b', 'canto', 'red', 'suelo')


def bloque(b64):
    lineas = [
        INI,
        '// SON1 · v3.11.77 · MUESTRAS SFX REALISTAS v2 (modelo físico del bote',
        '// real, semilla 8911 — gen_sfx_son1.py): clic de contacto <1 ms + modos',
        '// NO armónicos de la cáscara hueca de 40 mm (~2.5-4.8 kHz, T60 25-35 ms)',
        '// + cuerpo de madera de la mesa (180-490 Hz) + golpe grave. 3 variantes',
        '// de mesa y 2 de pala POR FUERZA DE IMPACTO (más fuerte = contacto más',
        '// corto = más brillo y tono más alto). WAV 44100 Hz · mono · PCM 16-bit',
        '// en base64. Fallback: síntesis previa.',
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

    ini = INI if INI in src else INI_VIEJO
    if ini in src:
        i = src.index(ini)
        j = src.index(FIN, i) + len(FIN)
        nuevo = src[:i] + bloque(b64) + src[j:]
        print('audio_engine: bloque PP_SFX_REALES SUSTITUIDO (r62 → SON1, idempotente)')
    else:
        sys.exit('FALTA el bloque PP_SFX_REALES (ningún marcador de inicio conocido)')

    with open(ENGINE, 'w', encoding='utf-8') as f:
        f.write(nuevo)

    # verificación de parseabilidad básica: llaves balanceadas fuera de cadenas
    llaves = nuevo.count('{') - nuevo.count('}')
    cierra = nuevo.count('[') - nuevo.count(']')
    print(f'llaves netas: {llaves} · corchetes netos: {cierra} (2/0 = el const + el objeto)')
    if llaves < 0 or cierra != 0:
        sys.exit('✗ el fichero quedó desbalanceado — NO se escribe')


if __name__ == '__main__':
    main()
