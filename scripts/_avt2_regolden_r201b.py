#!/usr/bin/env python3
"""AVT2 · fase 201 · re-sellado del golden tras la CORRECCIÓN DEFINITIVA del
agarre shakehand (socket en mano + inversión matricial) en c12 + avatar_ik.
Replica el paso 4/5 de bump_version (patrón _r62_regolden) con CPP_RAIZ del
clone local."""
import hashlib
import json
import os
import subprocess
import sys
from datetime import date
from pathlib import Path

RAIZ = Path(os.environ.get('CPP_RAIZ') or '/home/z/my-project/CrazyPP')
SRC = RAIZ / 'src' / 'game'
GOLDEN = SRC / 'GOLDEN_SHA256.txt'
GAME = RAIZ / 'public' / 'game.html'
VJSON = SRC / 'VERSION.json'

r = subprocess.run([sys.executable, str(RAIZ / 'scripts' / 'build_game.py'),
                    '--escribir'], capture_output=True, text=True,
                   env={**os.environ, 'CPP_RAIZ': str(RAIZ)})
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
    f'# por regolden de la 4.a REVISION SHAKEHAND del agarre (ORDENES 1-4: tunel\n'
    f'# de agarre real con 3 puntos de contacto, envolvente fenotipica con\n'
    f'# impacto exacto, perimetro de cadera en U con zancada, 3 capturas limas)\n'
    f'# en c12+avatar_ik — el modulo vive EXTERNO al monolito y el golden no cambia\n'
    f'{sha}\n', encoding='utf-8')
vdat['golden'] = sha
vdat['tamano'] = tam
vdat['fecha'] = date.today().isoformat()
VJSON.write_text(json.dumps(vdat, ensure_ascii=False, indent=2) + '\n',
                 encoding='utf-8')
print(f'✓ regolden: golden {sha[:16]}… · game.html {tam:,} B · VERSION.json re-sellado '
      f'(versión intacta {vdat["version"]}, fase {vdat.get("fase")})')
