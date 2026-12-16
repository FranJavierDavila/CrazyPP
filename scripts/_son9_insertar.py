#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""_son9_insertar.py — SON9 · fase 298 · INYECTA las MUESTRAS REALES del
m4a del dueño (scripts/extract_real_sfx.py → assets/sfx_reales/) en el
bloque PP_SFX_REALES_B64 de audio_engine.js.

- Sustituye SOLO 5 claves: real_mesa_a/b/c (botes de mesa: suave/medio/
  fuerte — anillo MDF de la ventana 0-18.5 s del dueño) y pala_a (golpe
  suave) / pala_b (remate con clic). Las otras 10 (torneo_*, son1_*,
  clasico, canto, red, suelo) quedan intactas.
- Fuente íntegra: scripts/sfx_son9/base64.json (15 claves) para
  re-ejecuciones futuras. IDEMPOTENTE.
- WAV 44100 Hz · mono · PCM 16-bit · 110 ms · high-pass 110 Hz · ataque a
  0 ms · normalizado a -1.0 dBFS (reglas exactas del dueño).
"""
import base64
import json
import os
import re
import sys

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ENGINE = os.path.join(BASE, 'src', 'game', 'modules', 'audio_engine.js')
B64_PREVIO = os.path.join(BASE, 'scripts', 'sfx_son5', 'base64.json')
B64_FUENTE = os.path.join(BASE, 'scripts', 'sfx_son9', 'base64.json')
WAVS = os.path.join(BASE, 'assets', 'sfx_reales')

SUSTITUIR = ('real_mesa_a', 'real_mesa_b', 'real_mesa_c', 'pala_a', 'pala_b')
TODAS = ('torneo_mesa_a', 'torneo_mesa_b', 'torneo_mesa_c',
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
        '/* PP_SFX_REALES-INICIO (generado por scripts/_son9_insertar.py'
        ' — no editar a mano) */',
        '// SON9 · fase 298 · MUESTRAS REALES DEL M4A DEL DUEÑO',
        '// (upload/sonido_bola.m4a → scripts/extract_real_sfx.py):',
        '//   real_mesa_a/b/c · botes de MESA grabados por el dueño (anillo',
        '//     del MDF ~1240 Hz, micro lejano — Russell JASA 141: el micro',
        '//     lejos pierde el clic; son los 3 de su ventana 0-18.5 s),',
        '//     suave/medio/fuerte por RMS. ADIÓS la renormalización del',
        '//     vídeo: el high-pass 110 Hz de la misión elimina de raíz el',
        '//     rumble de sala que absorbía el pico.',
        '//   pala_a · golpe SUAVE de pala (cuerpo grave 853 Hz).',
        '//   pala_b · REMATE de pala con clic dominante (4772 Hz).',
        '//   Reglas del dueño: recorte 110 ms con ataque EXACTO a 0 ms',
        '//   (cruce de -45 dBFS ~1.5-2 ms antes del pico), fade-in 0.5 ms,',
        '//   fade-out exponencial 20 ms, high-pass suave 110 Hz, pico',
        '//   normalizado a -1.0 dBFS · candidatos en',
        '//   assets/sfx_reales/all_candidates/ (permuta manual posible).',
        '//   torneo_*/son1_*/clasico/canto/red/suelo · intactos (síntesis',
        '//     calibrada SON5/SON6 — presets alternativos).',
        '// El motor elige preset en _bufVariante leyendo pp_sfxbote_v1',
        '// (FÁBRICA REAL desde SON7) y el VOLUMEN en pp_botevol (slider',
        '// 0.3-2.5) — SON9: fábrica 1.3 y curva de pegada 0.48+0.52·s^0.6',
        '// (calibración literal del dueño). El resto de presets comparten',
        '// las mismas muestras de pala/canto/red/suelo.',
        '// WAV 44100 Hz · mono · PCM 16-bit en base64. Fallback: síntesis.',
        'const PP_SFX_REALES_B64 = {',
    ]
    for k in TODAS:
        lineas.append(f"  {k}: '{b64[k]}',")
    lineas += ['};', FIN, '']
    return '\n'.join(lineas)


def principal():
    with open(B64_PREVIO) as f:
        b64 = json.load(f)
    for k in SUSTITUIR:
        ruta = os.path.join(WAVS, f'{k}.wav')
        if not os.path.exists(ruta):
            sys.exit(f'ABORTA: falta {ruta} (corre extract_real_sfx.py)')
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
    print('· sustituidas con WAVs reales del m4a:',
          ', '.join(SUSTITUIR))
    print('· fuente íntegra: scripts/sfx_son9/base64.json')


if __name__ == '__main__':
    principal()
