#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""FIS3 · bump quirúrgico de sellos vivos (patrón del linaje FIS2/PAL1):
game.html const VERSION + verBadge · sw.js CACHE · PAGES-VERSION.txt ·
VERSION.json (registro de fase). Los fragmentos desincronizados (c00/
03_body) NO se tocan — la cadena viva vive en public/."""
import json
import sys
from pathlib import Path

RAIZ = Path('/tmp/cp8')
VIEJA = '3.13.0-PAL1'
NUEVA = '3.14.0-FIS3'
FASE = 309
NOMBRE = ('FIS3 · MEJORAS DE FÍSICA REALISTA (skid de mesa, retención dinámica '
          'del giro entrante, patada escalada por avance existente, enfriamiento '
          'anti doble-evento de red) + RED BLANDA / CINTA VIBRANTE OPCIONAL '
          '(DIMS.softNet: cesión en collideNet + meneo visual económico de la '
          'malla y la cinta · kill-switch __PP_SET_SOFT_NET / DIMS.softNet=0 '
          'byte a byte con la red de siempre)')

def swap(path, a, b, n=1):
    t = path.read_text(encoding='utf-8')
    c = t.count(a)
    if c != n:
        sys.exit(f'FALLO {path.name}: {c}× {a!r} (esperaba {n})')
    path.write_text(t.replace(a, b, n), encoding='utf-8')
    print(f'  · {path.name}: {a[:48]} → {b[:48]}')

game = RAIZ / 'public' / 'game.html'
swap(game, f"const VERSION = '{VIEJA}'", f"const VERSION = '{NUEVA}'")
swap(game, f'>V{VIEJA}<', f'>V{NUEVA}<')

swap(RAIZ / 'public' / 'sw.js',
     f"const CACHE = 'crazypp-v{VIEJA}'", f"const CACHE = 'crazypp-v{NUEVA}'")

swap(RAIZ / 'public' / 'PAGES-VERSION.txt', f'version={VIEJA}', f'version={NUEVA}')

vj = RAIZ / 'src' / 'game' / 'VERSION.json'
vdat = json.loads(vj.read_text(encoding='utf-8'))
vdat['version'] = NUEVA
vdat['fase'] = FASE
vdat['faseNombre'] = NOMBRE
vdat['fecha'] = '2026-12-17'
vdat['hub'] = 'v3140-fis3'
vj.write_text(json.dumps(vdat, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
print(f'  · VERSION.json: {NUEVA} · fase {FASE}')
print('OK bump FIS3')
