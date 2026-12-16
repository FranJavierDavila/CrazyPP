#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""C2 (r129 · ola 3) · sella el nuevo golden tras la externalización de recursos.
Actualiza src/game/GOLDEN_SHA256.txt y los campos tamano/golden de VERSION.json.
Fase 288b (auditoría 14-dic): la era (versión/fase) se deriva de VERSION.json —
antes el texto de cabecera y el campo fase estaban clavados a la era 188 y un
re-sello machacaba la fase real (desajuste del golden en la fase 287)."""
import hashlib
import json
from pathlib import Path

RAIZ = Path('/home/z/my-project')
GAME = RAIZ / 'public/game.html'

sha = hashlib.sha256(GAME.read_bytes()).hexdigest()
tamano = GAME.stat().st_size
print(f'game.html: {tamano} B · sha256 {sha}')

vj = RAIZ / 'src/game/VERSION.json'
datos = json.loads(vj.read_text(encoding='utf-8'))
ver = datos.get('version', '?')
fase = datos.get('fase', '?')
nombre = datos.get('faseNombre', '')

# GOLDEN_SHA256.txt (formato de 2 líneas de cabecera + hash)
golden_txt = RAIZ / 'src/game/GOLDEN_SHA256.txt'
golden_txt.write_text(
    f'# SHA256 del game.html que produjo esta división ({ver}, fase {fase} · {nombre}; sello actualizado\n'
    f'# por c2_sellar.py desde la era anterior — el build reproduce byte-exacto este artefacto)\n'
    f'{sha}\n', encoding='utf-8')

antes = (datos.get('tamano'), datos.get('golden'), datos.get('fase'))
datos['tamano'] = tamano
datos['golden'] = sha
vj.write_text(json.dumps(datos, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
print(f'VERSION.json: tamano {antes[0]}→{tamano} · golden {str(antes[1])[:8]}…→{sha[:8]}… · fase {antes[2]}→{datos.get("fase")} (intacta)')
