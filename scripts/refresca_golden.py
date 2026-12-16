#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Refresca GOLDEN_SHA256.txt + VERSION.json (golden/tamano) con el sha del
game.html ACTUAL — mismo formato que el paso 4 de bump_version.py. Para el
rebuild tras editar src con la versión ya sellada (el bump repetido aborta)."""
import hashlib
import json
from pathlib import Path

RAIZ = Path('/home/z/my-project')
SRC = RAIZ / 'src' / 'game'
GAME = RAIZ / 'public' / 'game.html'
GOLDEN = SRC / 'GOLDEN_SHA256.txt'
VJSON = SRC / 'VERSION.json'

vdat = json.loads(VJSON.read_text(encoding='utf-8'))
sha = hashlib.sha256(GAME.read_bytes()).hexdigest()
tam = GAME.stat().st_size
GOLDEN.write_text(
    f'# SHA256 del game.html que produjo esta división ({vdat["version"]}, '
    f'fase {vdat.get("fase")} · {vdat.get("faseNombre", "")}; golden '
    f'refrescado tras rebuild con build_game.py --escribir\n{sha}\n',
    encoding='utf-8')
vdat['golden'] = sha
vdat['tamano'] = tam
VJSON.write_text(json.dumps(vdat, ensure_ascii=False, indent=2) + '\n',
                 encoding='utf-8')
print(f'golden refrescado: {sha[:16]}… ({tam:,} B) · {vdat["version"]}')
