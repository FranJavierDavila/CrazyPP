#!/usr/bin/env python3
# extrae_c01.py · reconstruye src/game/core/c01_modelos_3d.js (parte PALA:
# constantes + calibratePaddleGeom + makePaddleVisual) desde el monolito
# VIVO game.html — la fuente REAL actual (c01@fase201 del repo no sabe de
# pala_real.glb ni del modo METROS de FASE 202).
import re, sys

GH = '/home/z/my-project/public/game.html'
OUT = '/home/z/my-project/src/game/core/c01_modelos_3d.js'
lines = open(GH).read().splitlines()

def bloque_llaves(ini_1based):
    i = ini_1based - 1
    prof = 0
    visto = False
    for j in range(i, len(lines)):
        for ch in lines[j]:
            if ch == '{':
                prof += 1; visto = True
            elif ch == '}':
                prof -= 1
        if not visto and lines[j].rstrip().endswith(';'):
            return j + 1          # declaración simple sin llaves
        if visto and prof <= 0 and '}' in lines[j]:
            fin = j + 1
            if fin < len(lines) and lines[fin].strip() == ';':
                fin += 1
            return fin
    raise SystemExit(f'bloque {ini_1based} sin cierre')

def halla_decl(nombre, desde, hasta):
    pat = re.compile(rf'^(const|let|var|function) {nombre}\b')
    for k in range(desde - 1, min(hasta, len(lines))):
        if pat.match(lines[k]):
            return k + 1
    return None

partes = [
  'import * as THREE from \'three\';',
  '',
  '/* ═════════════════════════════════════════════════════════════════════',
  ' * c01 · MODELO DE PALA — EXTRAÍDO del monolito vivo game.html (fuente',
  ' * REAL actual: pala_real.glb del dueño + modo METROS de FASE 202).',
  ' * ═════════════════════════════════════════════════════════════════════ */',
  '',
]
for nombre in ['PALA_SCALE', 'PALA_GRIP_Y', 'PALA_BLADE_Y']:
    ln = halla_decl(nombre, 4500, 4520)
    assert ln, nombre
    fin = bloque_llaves(ln)
    partes.append('\n'.join(lines[ln - 1:fin]))
    partes.append('')
ln = halla_decl('PALA_UNIDADES', 4525, 4545)
assert ln, 'PALA_UNIDADES'
fin = bloque_llaves(ln)
partes.append('\n'.join(lines[ln - 1:fin]))
partes.append('')
for nombre in ['calibratePaddleGeom', 'makePaddleVisual']:
    ln = halla_decl(nombre, 4700, 5200) if nombre == 'calibratePaddleGeom' \
        else halla_decl(nombre, 5100, 5200)
    assert ln, nombre
    fin = bloque_llaves(ln)
    partes.append('\n'.join(lines[ln - 1:fin]))
    partes.append('')
partes.append('export { PALA_SCALE, PALA_GRIP_Y, PALA_BLADE_Y, PALA_UNIDADES,')
partes.append('  calibratePaddleGeom, makePaddleVisual };')
open(OUT, 'w').write('\n'.join(partes) + '\n')
print(f'OK · {OUT} · calibratePaddleGeom@{halla_decl("calibratePaddleGeom", 4700, 5200)} · '
      f'makePaddleVisual@{halla_decl("makePaddleVisual", 5100, 5200)} · {len(partes)} bloques')
