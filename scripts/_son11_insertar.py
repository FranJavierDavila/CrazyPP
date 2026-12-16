#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""_son11_insertar.py — SON14 · fase 303 · bloque PP_SFX_REALES_B64 SIN
PALA aparte (el dueño: «no uses otros sonidos diferentes... es exactamente
el bote pero amortiguado por el impacto sobre una superficie de la madera
de la pala»): las claves pala_a/pala_b SALIERON del bloque — la pala es el
BOTE de la gama activa procesado en runtime (audio_engine: low-pass suave
2400 Hz + cola al 85 % — el timbre del bote queda intacto).
19 claves en PP_SFX_REALES_B64. Fuente íntegra: scripts/sfx_son13/
base64.json. IDEMPOTENTE.
"""
import base64
import json
import os
import re
import sys

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ENGINE = os.path.join(BASE, 'src', 'game', 'modules', 'audio_engine.js')
B64_PREVIO = os.path.join(BASE, 'scripts', 'sfx_son10', 'base64.json')
B64_FUENTE = os.path.join(BASE, 'scripts', 'sfx_son13', 'base64.json')
WAVS = os.path.join(BASE, 'assets', 'sfx_reales')

NUEVAS = ('cemento_mesa_a', 'cemento_mesa_b', 'cemento_mesa_c')
TODAS = ('m4a_mesa_a', 'm4a_mesa_b', 'm4a_mesa_c',
         'cemento_mesa_a', 'cemento_mesa_b', 'cemento_mesa_c',
         'torneo_mesa_a', 'torneo_mesa_b', 'torneo_mesa_c',
         'real_mesa_a', 'real_mesa_b', 'real_mesa_c',
         'son1_mesa_a', 'son1_mesa_b', 'son1_mesa_c',
         'clasico_mesa', 'canto', 'red', 'suelo')
ORDEN = list(NUEVAS)

INI_MARCA = re.compile(r'/\* PP_SFX_REALES-INICIO[^\n]*\n')
FIN = '/* PP_SFX_REALES-FIN */'


def b64_wav(ruta):
    with open(ruta, 'rb') as f:
        return base64.b64encode(f.read()).decode('ascii')


def bloque(b64):
    lineas = [
        '/* PP_SFX_REALES-INICIO (generado por scripts/_son11_insertar.py'
        ' — no editar a mano) */',
        '// SON14 · fase 303 · LA PALA ES EL BOTE, AMORTIGUADO POR LA MADERA',
        '// (sin muestras aparte) + variante CEMENTO + presets por MATERIAL',
        '// (el dueño los usará según la mesa o la bola):',
        '//   pala · NO tiene muestra propia: es EXACTAMENTE EL BOTE DE LA',
        '//     GAMA ACTIVA procesado en runtime por audio_engine (_playReal):',
        '//     low-pass SUAVE 2400 Hz (la madera de la pala redondea solo el',
        '//     brillo del ataque — el cuerpo del bote queda intacto) + cola',
        '//     al 85 % (la madera absorbe un poco de resonancia final) — el',
        '//     dueño: «no uses otros sonidos diferentes... es exactamente el',
        '//     bote pero amortiguado por el impacto sobre una superficie de',
        '//     la madera de la pala».',
        '//     El SAQUE suena así SOLO en el golpe real (paddle): al lanzar',
        '//     la bola al aire NO suena NADA (serve mudo y sin tick en el',
        '//     punto muerto — SON14).',
        '//   cemento_mesa_a/b/c · «Cemento (mesa exterior)» — derivada FIEL',
        '//     de m4a_mesa_a/b/c (×0.62 + low-pass 900 Hz): dura y sorda.',
        '//   cristal_mesa_a/b/c · «Cristal (bola de vidrio)» — SÍNTESIS en',
        '//     runtime (_genCristal: 0 KB en el HTML), muy distinta.',
        '//   m4a_mesa_a/b/c · «Original (tu grabación)» — extracción fiel',
        '//     del m4a (SON10) · DEFAULT del juego · TONO FIJO.',
        '//   torneo_mesa_a/b/c · «Madera de torneo» (síntesis modal SON5/6).',
        '//   real_mesa_a/b/c · «Salón real (vídeo)» (anillo ~1240 Hz).',
        '//   son1_mesa_a/b/c · «Metálico (modelo físico)» (fase 289).',
        '//   clasico_mesa · «MDF clásico» (la r62 original).',
        '//   canto · red · suelo · compartidos (canto/red derivados de las',
        '//     muestras del vídeo; suelo de la síntesis).',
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
    for k in ORDEN:
        ruta = os.path.join(WAVS, f'{k}.wav')
        if not os.path.exists(ruta):
            sys.exit(f'ABORTA: falta {ruta} (corre _son11_extrae_pala.py)')
        b64[k] = b64_wav(ruta)
    os.makedirs(os.path.dirname(B64_FUENTE), exist_ok=True)
    with open(B64_FUENTE, 'w') as f:
        # la fuente íntegra ESPEJA el bloque exactamente (19 claves)
        json.dump({k: b64[k] for k in TODAS}, f)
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
    print('· SIN pala_a/b: la pala es exactamente el bote de la gama activa '
          'amortiguado por la madera (SON14)')
    print('· añadidas (cemento ×0.62 fiel): cemento_mesa_a/b/c')
    print('· fuente íntegra: scripts/sfx_son13/base64.json')


if __name__ == '__main__':
    principal()
