#!/usr/bin/env python3
"""CH1 · reemplaza la SECCIÓN c06 completa dentro de public/game.html por la
versión nueva transformada (DEPS fuera + export fuera — la misma transformación
inversa del ensamblador). Valida que la sección vieja aparecía EXACTAMENTE 1 vez."""
import re
import subprocess
import sys
from pathlib import Path

RAIZ = Path('/home/z/my-project')
GAME = RAIZ / 'public/game.html'
SRC = RAIZ / 'src/game/core/c06_logros_stats_ia_rival.js'
MARK_INI = b'DEPS-FASE2-INICIO'
MARK_FIN = b'DEPS-FASE2-FIN'
RE_EXPORT = re.compile(rb'^export (?=(?:async function\b|function\b|class\b|const\b|let\b|var\b))')


def pura(datos: bytes) -> bytes:
    fuera, sal = [], False
    for l in datos.split(b'\n'):
        if MARK_INI in l:
            sal = True
            continue
        if MARK_FIN in l:
            sal = False
            continue
        if not sal:
            fuera.append(RE_EXPORT.sub(b'', l))
    return b'\n'.join(fuera)


def main() -> None:
    game = GAME.read_bytes()
    nuevo = pura(SRC.read_bytes())
    viejo_bytes = subprocess.run(
        ['git', 'show', 'HEAD:src/game/core/c06_logros_stats_ia_rival.js'],
        cwd=RAIZ, capture_output=True, check=True).stdout
    viejo = pura(viejo_bytes)
    n = game.count(viejo)
    if n != 1:
        sys.exit(f'FALLO: la sección c06 vieja aparece {n} veces en game.html')
    game = game.replace(viejo, nuevo, 1)
    GAME.write_bytes(game)
    print('OK: sección c06 de game.html reemplazada por la nueva '
          f'(+{len(nuevo.splitlines()) - len(viejo.splitlines())} líneas)')


if __name__ == '__main__':
    main()
