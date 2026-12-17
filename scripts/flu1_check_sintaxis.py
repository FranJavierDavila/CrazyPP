#!/usr/bin/env python3
# FLU1 · valida la sintaxis de TODOS los bloques <script> de public/game.html
# con node --check (los type="module" como .mjs, el resto como .js).
import re
import subprocess
import sys
from pathlib import Path

GAME = Path('/home/z/my-project/public/game.html')
TMP = Path('/tmp/flu1_sintaxis')
TMP.mkdir(exist_ok=True)

html = GAME.read_text(encoding='utf-8')
bloques = []
for m in re.finditer(r'<script([^>]*)>([\s\S]*?)</script>', html):
    attrs, js = m.group(1), m.group(2)
    if 'importmap' in attrs or 'json' in attrs:
        continue
    if not js.strip():
        continue
    esm = 'module' in attrs
    bloques.append((esm, js))

fallos = 0
for i, (esm, js) in enumerate(bloques):
    ext = 'mjs' if esm else 'js'
    p = TMP / f'bloque_{i:02d}.{ext}'
    p.write_text(js, encoding='utf-8')
    r = subprocess.run(['node', '--check', str(p)], capture_output=True, text=True)
    if r.returncode != 0:
        fallos += 1
        print(f'FALLO bloque {i} ({ext}, {len(js)} B):')
        print((r.stderr or '')[:1200])
print(f'{len(bloques)} bloques <script> · {fallos} fallos')
sys.exit(1 if fallos else 0)
