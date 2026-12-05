#!/usr/bin/env python3
# extrae_c12.py · reconstruye src/game/core/c12_pingponggame.js desde el
# monolito VIVO (game.html): clase PingPongGame actual + ámbito mínimo.
import re, sys

GH = '/home/z/my-project/public/game.html'
OUT = '/home/z/my-project/src/game/core/c12_pingponggame.js'
lines = open(GH).read().splitlines()

def bloque(ini):  # ini = número de línea 1-based del `const X = {` o similar
    i = ini - 1
    profundidad = 0
    visto = False
    for j in range(i, len(lines)):
        for ch in lines[j]:
            if ch == '{':
                profundidad += 1; visto = True
            elif ch == '}':
                profundidad -= 1
        if not visto and lines[j].rstrip().endswith(';'):
            return '\n'.join(lines[i:j + 1])   # declaración simple sin llaves
        if visto and profundidad <= 0 and ('}' in lines[j]):
            fin = j + 1
            # arrastrar ; final si lo hay
            if fin < len(lines) and lines[fin].strip() == ';':
                fin += 1
            return '\n'.join(lines[i:fin])
    raise SystemExit(f'bloque {ini} sin cierre')

partes = ['import * as THREE from \'three\';',
          'import { GLTFLoader } from \'three/addons/loaders/GLTFLoader.js\';', '']
# constantes de ámbito compartido que los métodos del puente consultan
for nombre, ln in [('PALA_SCALE', 4505), ('PALA_GRIP_Y', 4507),
                   ('PALA_BLADE_Y', 4508), ('PALA_UNIDADES', 4533), ('DIMS', 5267)]:
    # buscar la línea real que declara ese símbolo a col-0
    for k in range(ln - 3, ln + 8):
        if k < 1 or k >= len(lines): break
        if re.match(rf'^(const|let|var) {nombre}\b', lines[k - 1]):
            partes.append(bloque(k))
            partes.append('')
            break
    else:
        print(f'AVISO: {nombre} no hallado cerca de {ln}', file=sys.stderr)

ini_cls = None
for k, l in enumerate(lines):
    if l.startswith('class PingPongGame {'):
        ini_cls = k + 1
        break
assert ini_cls, 'clase no encontrada'
fin_cls = None
for k in range(ini_cls, len(lines)):
    if lines[k] == '}':
        fin_cls = k + 1
        break
assert fin_cls, 'cierre de clase no encontrado'
partes.append('/* ── scratches compartidos del puente (ámbito del monolito) ── */')
partes.append('\n'.join(lines[42928 - 1:42952]))
partes.append('')
partes.append('/* ── helpers AVT1 del ámbito compartido (identidades + IK procedural) ── */')
partes.append('\n'.join(lines[10692 - 1:10756 - 1]))
partes.append('')
partes.append(f'/* ── clase PingPongGame EXTRAÍDA del monolito vivo game.html '
              f'(líneas {ini_cls}..{fin_cls}) — fuente REAL actual ── */')
partes.append('\n'.join(lines[ini_cls - 1:fin_cls]))
partes.append('export { PingPongGame };')

open(OUT, 'w').write('\n'.join(partes) + '\n')
print(f'OK · {OUT} · clase {ini_cls}..{fin_cls} · {len(partes)} bloques')
