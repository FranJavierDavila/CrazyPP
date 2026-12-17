#!/usr/bin/env python3
"""fase 189 · re-sellado del golden tras editar la fuente con los sellos ya
en 3.7.2-NETAAA (bump_version aborta en re-ejecución; esto replica su paso
4/5: rebuild + GOLDEN_SHA256.txt + VERSION.json.golden/tamano)."""
import hashlib
import json
import os
import subprocess
import sys
from pathlib import Path

RAIZ = Path(os.environ.get('CPP_RAIZ') or '/home/z/my-project/CrazyPP')
SRC = RAIZ / 'src' / 'game'
GOLDEN = SRC / 'GOLDEN_SHA256.txt'
GAME = RAIZ / 'public' / 'game.html'
VJSON = SRC / 'VERSION.json'

r = subprocess.run([sys.executable, str(RAIZ / 'scripts' / 'build_game.py'),
                    '--escribir'], capture_output=True, text=True)
sys.stdout.write(r.stdout[-500:])
if r.returncode != 0:
    sys.stdout.write(r.stderr)
    sys.exit('build falló')

sha = hashlib.sha256(GAME.read_bytes()).hexdigest()
tam = GAME.stat().st_size
vdat = json.loads(VJSON.read_text(encoding='utf-8'))
GOLDEN.write_text(
    f'# SHA256 del game.html que produjo esta división ({vdat["version"]}, fase '
    f'{vdat.get("fase")} · {vdat.get("faseNombre", "")}; sello actualizado\n'
    f'# por regolden_r189.py tras el ajuste rs>=0 de NETAAA en c09\n{sha}\n',
    encoding='utf-8')
vdat['golden'] = sha
vdat['tamano'] = tam
VJSON.write_text(json.dumps(vdat, ensure_ascii=False, indent=2) + '\n',
                 encoding='utf-8')
print(f'· golden nuevo: {sha[:16]}… · {tam:,} B · VERSION.json actualizado')
