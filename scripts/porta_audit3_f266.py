#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
porta_audit3_f266.py — Porta la fuente de 3.11.56-AUDIT3 (origin/pages 948e6ae0)
al árbol canónico public/ de main, byte-exacto.

El deploy (deploy_pages.py) aplica 2 reescrituras ruta absoluta→relativa al
construir el sitio; para reconstruir la FUENTE desde el SITIO desplegado hay
que revertirlas. Verificación: se re-aplican las 2 reescrituras a la fuente
reconstruida y se compara byte a byte contra el game.html servido en
origin/pages. Cualquier desvío ABORTA.
"""
import hashlib
import subprocess
import sys

COMMIT = '948e6ae0'
REWRITES = [  # (original_fuente, sustituto_sitio, ocurrencias esperadas)
    ('src="/vendor/socket.io.min.js"', 'src="vendor/socket.io.min.js"', 1),
    ('href="/tv.html"', 'href="tv.html"', 1),
]
FICHEROS = ['game.html', 'sw.js', 'borrar-cache.html', 'modules/audio_engine.js']


def sh(*args):
    return subprocess.run(args, check=True, capture_output=True, text=True).stdout


def sha(b):
    return hashlib.sha256(b).hexdigest()


def main():
    fallos = 0
    for f in FICHEROS:
        sitio = sh('git', 'show', f'{COMMIT}:{f}').encode()
        print(f'{f}: sitio {sha(sitio)[:16]} ({len(sitio)} B)')
    juego_sitio = sh('git', 'show', f'{COMMIT}:game.html').encode()

    # 1 · revertir reescrituras (sustituto→original) con conteo asertado
    fuente = juego_sitio
    for original, sustituto, esperado in REWRITES:
        n = fuente.count(sustituto.encode())
        if n != esperado:
            print(f'ABORTA: "{sustituto}" aparece {n} veces (esperadas {esperado})')
            sys.exit(1)
        fuente = fuente.replace(sustituto.encode(), original.encode())
        print(f'  revertida: "{sustituto}" x{n} → "{original}"')

    # 2 · re-aplicar y exigir byte-exacto contra el sitio servido
    verif = fuente
    for original, sustituto, esperado in REWRITES:
        n = verif.count(original.encode())
        if n != esperado:
            print(f'ABORTA: al re-aplicar "{original}" aparece {n} (esperadas {esperado})')
            sys.exit(1)
        verif = verif.replace(original.encode(), sustituto.encode())
    if verif != juego_sitio:
        print('ABORTA: la fuente reconstruida NO reproduce el sitio byte-exacto')
        sys.exit(1)
    print(f'game.html fuente reconstruida: {sha(fuente)[:16]} ({len(fuente)} B) — roundtrip OK')

    # 3 · escribir en public/
    import pathlib
    for f in FICHEROS:
        contenido = fuente if f == 'game.html' else \
            sh('git', 'show', f'{COMMIT}:{f}').encode()
        destino = pathlib.Path('public') / f
        destino.parent.mkdir(parents=True, exist_ok=True)
        destino.write_bytes(contenido)
        antes = sha(destino.read_bytes())[:16]
        print(f'  escrito public/{f} ({len(contenido)} B) → {antes}')
        if antes != sha(contenido)[:16]:
            fallos += 1
    if fallos:
        sys.exit(1)
    print('PORT AUDIT3 → public/ COMPLETO')


if __name__ == '__main__':
    main()
