#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
SON5/SON6 · INSERTA el bloque de muestras con 4 PRESETS de bote en audio_engine.js
=============================================================================
- Sustituye el bloque entre los marcadores PP_SFX_REALES-INICIO/FIN por el
  PP_SFX_REALES_B64 ampliado (15 claves):
    torneo_mesa_a/b/c · preset «Torneo» (síntesis modal calibrada con
                        papers — _son5_genera.py) — DEFAULT del juego.
                        SON6: click desplazado a la banda de presencia
                        3.0-5.5 kHz y anillo T60 50/42/35 ms (ultraseco).
    real_mesa_a/b/c   · re-normalización AUDIBLE del vídeo del dueño
                        (highpass 130 Hz: el rumble que absorbía el pico)
    son1_mesa_a/b/c   · modelo físico v2 (fase 289) — intactas
    clasico_mesa      · la r62 original — intacta
    pala_a/b · canto · red · suelo (compartidos) — intactas
- IDEMPOTENTE: re-ejecutar regenera el mismo bloque.
- La fuente es scripts/sfx_son1/base64.json (12 claves heredadas) + las 6
  nuevas de /tmp/sfx_son5_base64.json; el resultado COMPLETO queda en
  scripts/sfx_son5/base64.json (15 claves) para re-ejecuciones futuras.
"""
import json
import os

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ENGINE = os.path.join(BASE, 'src', 'game', 'modules', 'audio_engine.js')
B64_VIEJO = os.path.join(BASE, 'scripts', 'sfx_son1', 'base64.json')
B64_NUEVO = os.path.join(BASE, 'scripts', 'sfx_son5', 'base64.json')
SON5_TMP = '/tmp/sfx_son5_base64.json'

INI = ('/* PP_SFX_REALES-INICIO (generado por scripts/_son5_insertar.py'
       ' — no editar a mano) */')
FIN = '/* PP_SFX_REALES-FIN */'

CLAVES = ('torneo_mesa_a', 'torneo_mesa_b', 'torneo_mesa_c',
          'real_mesa_a', 'real_mesa_b', 'real_mesa_c',
          'son1_mesa_a', 'son1_mesa_b', 'son1_mesa_c',
          'clasico_mesa', 'pala_a', 'pala_b', 'canto', 'red', 'suelo')


def bloque(b64):
    lineas = [
        INI,
        '// SON5/SON6 · MUESTRAS SFX con 4 PRESETS de BOTE (Ajustes ›',
        '// Sonido › Sonido del bote) + slider de calibración de volumen:',
        '//   torneo_mesa_a/b/c · «TORNEO» (preset POR DEFECTO):',
        '//     síntesis modal del impacto calibrada con los papers',
        '//     (_son5_genera.py): click Hertziano 0.8-1.4 ms con la energía',
        '//     desplazada a la banda de PRESENCIA 3.0-5.5 kHz (SON6 — donde',
        '//     muerden los altavoces del visor; la firma ~11 kHz de Gossard',
        '//     et al. arXiv:2409.11760 sigue presente) + cáscara hueca de la',
        '//     bola 5.4/6.2/8.1 kHz (Russell JASA 141) + anillo de la MESA',
        '//     710-960 Hz (modos medidos del vídeo del dueño), cola T60',
        '//     50/42/35 ms ULTRASECA (SON6), waveshaper suave (crest 5-7),',
        '//     normalización por ENERGÍA AUDIBLE 150 Hz-12 kHz.',
        '//   real_mesa_a/b/c · el vídeo del dueño RE-NORMALIZADO AUDIBLE',
        '//     (_son5_audita.py: su pico lo absorbía el rumble <100 Hz de la',
        '//     sala; highpass 130 Hz + makeup — mismo timbre, solo audible).',
        '//   son1_mesa_a/b/c · modelo físico v2 de la fase 289 (intacto).',
        '//   clasico_mesa    · la muestra r62 original (intacta — el favorito',
        '//     del dueño; ahora con slider de volumen para calibrarlo).',
        '//   pala_a/b · canto · red · suelo · compartidos (modelo SON1).',
        '// El motor elige preset en _bufVariante leyendo pp_sfxbote_v1 y el',
        '// VOLUMEN en pp_botevol (slider 0.3-2.5 de Ajustes › Sonido) — SON6:',
        '// el multiplicador se aplica a los CUATRO presets y su fábrica es',
        '// 1.4 (el techo suave del master aguanta 2.5× sin clipping duro).',
        '// WAV 44100 Hz · mono · PCM 16-bit en base64. Fallback: síntesis.',
        'const PP_SFX_REALES_B64 = {',
    ]
    for k in CLAVES:
        lineas.append(f"  {k}: '{b64[k]}',")
    lineas += ['};', FIN, '']
    return '\n'.join(lineas)


def main():
    with open(B64_VIEJO) as f:
        b64 = json.load(f)
    with open(SON5_TMP) as f:
        nuevas = json.load(f)
    # real_mesa_* se SUSTITUYEN (renormalizadas); torneo_* se AÑADEN
    for k in ('real_mesa_a', 'real_mesa_b', 'real_mesa_c', 'torneo_mesa_a',
              'torneo_mesa_b', 'torneo_mesa_c'):
        b64[k] = nuevas[k]
    os.makedirs(os.path.dirname(B64_NUEVO), exist_ok=True)
    with open(B64_NUEVO, 'w') as f:
        json.dump(b64, f)
    for k in CLAVES:
        assert k in b64 and len(b64[k]) > 1000, f'falta base64 de {k}'

    with open(ENGINE, encoding='utf-8') as f:
        js = f.read()
    # los marcadores llevan el sello del generador de turno (son2/son5):
    # se buscan por PREFIRO, no por texto exacto
    import re
    m0 = re.search(r'/\* PP_SFX_REALES-INICIO[^\n]*\n', js)
    i1 = js.find(FIN)
    if not m0 or i1 < 0 or i1 < m0.start():
        sys_exit = __import__('sys').exit
        sys_exit('ABORTA: marcadores del bloque no encontrados')
    i0 = m0.start()
    nuevo = bloque(b64)
    js2 = js[:i0] + nuevo + js[i1 + len(FIN):]
    with open(ENGINE, 'w', encoding='utf-8') as f:
        f.write(js2)
    tam = sum(len(b64[k]) for k in CLAVES)
    print(f'· bloque actualizado: {len(CLAVES)} claves · {tam/1024:.1f} KB b64')
    print('· fuente íntegra: scripts/sfx_son5/base64.json')


if __name__ == '__main__':
    main()
