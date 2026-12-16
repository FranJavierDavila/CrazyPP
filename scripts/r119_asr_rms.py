#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
r119_asr_rms.py — VEREDICTO DEFINITIVO del contenido de los bancos VOZ2.
1) ASR (z-ai) de 4 clips: tutv0a/tutv8c/tutok del banco EN + tutv0a del ES
   (control). Si los del banco EN transcriben en CASTELLANO → los slots EN
   llevan las tomas españolas del dueño (el bug del «inglés que suena ES»).
2) RMS por clip de los 31 reemplazados en AMBOS bancos → los pasos
   «mudos» del dueño = clips con nivel real casi nulo.
"""
import base64
import json
import subprocess
from pathlib import Path

RAIZ = Path('/home/z/my-project')
TMP = Path('/tmp/r119_asr')
TMP.mkdir(exist_ok=True)

es = json.loads((RAIZ / 'public/assets/audio/voz_es.json').read_text())
en = json.loads((RAIZ / 'public/assets/audio/voz_en.json').read_text())

CAMBIO = ['tutok', 'tutotra', 'tutv0a', 'tutv0b', 'tutv10a', 'tutv10b',
          'tutv1a', 'tutv1b', 'tutv1c', 'tutv1d', 'tutv1e', 'tutv1f',
          'tutv2a', 'tutv2b', 'tutv3a', 'tutv3b', 'tutv3c', 'tutv3d',
          'tutv4a', 'tutv4b', 'tutv5a', 'tutv5b', 'tutv6a', 'tutv6b',
          'tutv7a', 'tutv8a', 'tutv8b', 'tutv8c', 'tutv9a', 'tutv9b',
          'tutv9c']


def extrae(banco, clave, nombre):
    p = TMP / f'{nombre}.ogg'
    p.write_bytes(base64.b64decode(banco[clave]))
    return p


def asr(p):
    r = subprocess.run(['z-ai', 'asr', '-f', str(p), '-o', str(p) + '.json'],
                       capture_output=True, text=True, timeout=120)
    f = Path(str(p) + '.json')
    if f.exists():
        return json.loads(f.read_text()).get('text', '')[:110]
    return f'(asr falló: {r.stderr[:60]})'


def rms(p):
    r = subprocess.run(['ffmpeg', '-i', str(p), '-af', 'volumedetect',
                        '-f', 'null', '-'], capture_output=True, text=True,
                       timeout=60)
    for linea in r.stderr.splitlines():
        if 'mean_volume' in linea:
            return float(linea.split('mean_volume:')[1].replace(' dB', '').strip())
    return -99.0


print('== 1 · ASR (idioma real del contenido) ==')
for banco, clave, etiqueta in [(en, 'tutv0a', 'EN·tutv0a'), (en, 'tutv8c', 'EN·tutv8c'),
                               (en, 'tutok', 'EN·tutok'), (es, 'tutv0a', 'ES·tutv0a (control)')]:
    p = extrae(banco, clave, etiqueta.replace('·', '_'))
    print(f'   {etiqueta}: «{asr(p)}»')

print('\n== 2 · RMS de los 31 reemplazados (pasos mudos) ==')
print(f'{"clave":9} {"ES dB":>7} {"EN dB":>7}  nota')
mudos = []
for k in CAMBIO:
    pe = extrae(es, k, f'es_{k}')
    pn = extrae(en, k, f'en_{k}')
    re_, rn = rms(pe), rms(pn)
    nota = ''
    if min(re_, rn) < -45:
        nota = '← CASI MUDO'
        mudos.append((k, re_, rn))
    print(f'{k:9} {re_:7.1f} {rn:7.1f}  {nota}')
print(f'\nmudos (<-45 dB): {len(mudos)} → {[(k, round(a, 1), round(b, 1)) for k, a, b in mudos]}')
