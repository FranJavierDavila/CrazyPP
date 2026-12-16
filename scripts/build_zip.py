#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
build_zip.py — los 4 paquetes de la release (recreado r122; el original era
una herramienta sin trackear que murió con el reciclaje del sandbox — esta
vez va COMMITIDO). Lee la versión de src/game/VERSION.json y escribe en
public/descargas/:
  crazypp-v<ver sin puntos>-COMPLETO.zip    · sitio + src + scripts + extras
  crazypp-v<ver sin puntos>-ligera.zip      · el sitio SIN campeonatos
  crazypp-v<ver sin puntos>-CLOUDFLARE.zip  · subida directa CF (sin TS)
  crazypp-live-service-SOLO.zip             · mini-services/live-service
El sitio va con game.html renombrado a index.html (convención de las
releases anteriores, verificada contra el COMPLETO de INT2).
"""
import os
import zipfile
from pathlib import Path

RAIZ = Path(os.environ.get('CPP_RAIZ') or '/home/z/my-project')   # r109-b: CPP_RAIZ para clones (SON1)
PUB = RAIZ / 'public'
DEST = PUB / 'descargas'
ver_json = (RAIZ / 'src/game/VERSION.json').read_text(encoding='utf-8')
import json as _j
VER = _j.loads(ver_json)['version']
zipver = VER.replace('.', '').lower()
DEST.mkdir(parents=True, exist_ok=True)

# raíz del sitio: TODO public salvo descargas; game.html pasa a index.html
SITIO_EXCLUIR = {'descargas'}
EXTRA_RAIZ = ['CHULETA-DIRECTO.txt']


def sitio(ficheros_excluidos=()):
    """(ruta_relativa_en_zip, ruta_absoluta) del sitio."""
    for p in sorted(PUB.rglob('*')):
        rel = p.relative_to(PUB)
        if rel.parts and rel.parts[0] in SITIO_EXCLUIR:
            continue
        if not p.is_file():
            continue
        if any(str(rel).startswith(x) for x in ficheros_excluidos):
            continue
        # el index.html de la raíz es un redirect a game.html y dentro del
        # paquete SOBRA: el index.html canónico de las releases es el JUEGO
        # (game.html renombrado — convención INT2); meter ambos crea un
        # duplicado cuyo ganador al descomprimir es indefinido
        if str(rel) == 'index.html':
            continue
        nombre = 'index.html' if str(rel) == 'game.html' else str(rel)
        yield nombre, p


def extra_repo():
    for rel in ['src', 'scripts', 'mini-services', 'package.json',
                'worklog.md', 'Caddyfile']:
        base = RAIZ / rel
        if base.is_file():
            yield rel, base
        elif base.is_dir():
            for p in sorted(base.rglob('*')):
                if p.is_file() and '.reserva' not in str(p) \
                        and 'staging-release' not in str(p) \
                        and '_reserva' not in str(p):
                    yield str(p.relative_to(RAIZ)), p


def paquete(nombre, entradas):
    ruta = DEST / nombre
    with zipfile.ZipFile(ruta, 'w', zipfile.ZIP_DEFLATED, compresslevel=6) as z:
        for nz, p in entradas:
            z.write(p, nz)
    print(f'· {nombre}: {ruta.stat().st_size:,} B')


sitio_completo = list(sitio())
sin_champs = list(sitio(ficheros_excluidos=('championships',)))
sin_ts = [x for x in sitio_completo
          if not (x[0].startswith('src/app') or x[0] == 'package.json'
                  or x[0].startswith('src/app/'))]

paquete(f'crazypp-v{zipver}-COMPLETO.zip',
        sitio_completo + list(extra_repo()))
paquete(f'crazypp-v{zipver}-ligera.zip', sin_champs)
paquete(f'crazypp-v{zipver}-CLOUDFLARE.zip', sin_ts)
solo = RAIZ / 'mini-services/live-service'
paquete('crazypp-live-service-SOLO.zip',
        [(str(p.relative_to(solo.parent)), p) for p in sorted(solo.rglob('*'))
         if p.is_file()])
print(f'✓ 4 paquetes en {DEST} (versión {VER})')
