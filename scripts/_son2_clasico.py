#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""SON2 · extrae la muestra MESA r62 (sonido CLÁSICO del selector) desde el
historial de git (commit previo al SON1) y la deja en scripts/sfx_son2/."""
import base64
import json
import re
import subprocess

B64 = json.load(open('/home/z/my-project/prod-repo/scripts/sfx_son1/base64.json'))
src = subprocess.run(
    ['git', '-C', '/home/z/my-project/prod-repo', 'show', 'bbf88ee2:src/game/modules/audio_engine.js'],
    capture_output=True, text=True, check=True).stdout

i = src.index('const PP_SFX_REALES_B64 = {')
j = src.index('};', i)
pares = dict(re.findall(r"(\w+): '([A-Za-z0-9+/=]+)'", src[i:j]))
assert 'mesa' in pares, 'la r62 no trae mesa'
B64['clasico_mesa'] = pares['mesa']
# renombrar las SON1 con prefijo (el bloque nuevo distingue presets)
for k in ('mesa_a', 'mesa_b', 'mesa_c'):
    B64['son1_' + k] = B64.pop(k)

with open('/home/z/my-project/prod-repo/scripts/sfx_son1/base64.json', 'w') as f:
    json.dump(B64, f)
print('base64.json actualizado:',
      {k: len(v) for k, v in B64.items()})
print('TOTAL b64:', sum(len(v) for v in B64.values()) / 1024, 'KB')
