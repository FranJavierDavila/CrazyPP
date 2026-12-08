#!/usr/bin/env python3
"""Reserva los ficheros SIN trackear del snapshot 849704e que colisionan con
la rama fusionada integracion-avt4 (origin), moviéndolos a una carpeta de
reserva (nada se borra). Después el checkout podrá traer las versiones
autoritativas de la rama."""
import subprocess
from pathlib import Path

RAIZ = Path('/home/z/my-project')
RESERVA = RAIZ / 'scripts' / '_reserva_snapshot_849704e'
TARGET = 'origin/integracion-avt4'


def git(*args):
    return subprocess.run(['git'] + list(args), capture_output=True,
                          text=True, cwd=RAIZ).stdout


tracked = set(git('ls-tree', '-r', '--name-only', TARGET).splitlines())
# ls-files --others lista FICHEROS individuales (status --porcelain colapsa
# los directorios enteros sin trackear en una sola línea «dir/»)
sin_trackear = [ln for ln in git('ls-files', '--others', '--exclude-standard').splitlines() if ln]
colisionan = [f for f in sin_trackear if f in tracked]
libres = [f for f in sin_trackear if f not in tracked]

iguales, distintas = 0, []
for f in colisionan:
    src = RAIZ / f
    local = subprocess.run(['git', 'hash-object', str(src)],
                           capture_output=True, text=True, cwd=RAIZ).stdout.strip()
    remoto = git('rev-parse', f'{TARGET}:{f}').strip()
    if local == remoto:
        iguales += 1
    else:
        distintas.append(f)
    dst = RESERVA / f
    dst.parent.mkdir(parents=True, exist_ok=True)
    src.rename(dst)

print(f'sin trackear: {len(sin_trackear)} · colisionan con la rama: '
      f'{len(colisionan)} (idénticos: {iguales} · distintos: {len(distintas)})')
print(f'libres (se quedan en el árbol): {len(libres)}')
for f in distintas[:12]:
    print('  distinto:', f)
print('reserva en:', RESERVA)
