#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""qa_peso.py — guardián de la política de peso del repo (H4 · INFORME-MAESTRO §21).

Mide las tres superficies que engordan solas y las compara con los umbrales
de la política (fase 288e):
  · pack de git (toda la historia)      AVISO ≥ 2 GiB   FALLO ≥ 3 GiB
  · public/ trackeado (sitio vivo)      AVISO ≥ 450 MB  FALLO ≥ 600 MB
  · scripts/ trackeado (build+archivo)  AVISO ≥ 200 MB  FALLO ≥ 300 MB
  · COMPLETO de la release (si existe)  AVISO ≥ 550 MB  FALLO ≥ 600 MB
  · cualquier fichero trackeado         AVISO ≥ 50 MB   FALLO ≥ 100 MB
    (100 MB es el límite duro de push de GitHub sin LFS)

Regla de oro (§21): un binario > 5 MB reemplazable NO entra al repo — vive
como asset de una release. Los directorios de archivo van a una release
ARCHIVO, no a la historia de git. Exit 1 si hay FALLOS."""
import subprocess
import sys
from pathlib import Path

RAIZ = Path('/home/z/my-project')
GIB, MB = 1024**3, 1024**2


def tracked_size(rel):
    """(bytes, n) del contenido TRACKED bajo rel/."""
    r = subprocess.run(['git', 'ls-files', '-z', rel], cwd=RAIZ,
                       capture_output=True)
    n = b = 0
    for f in r.stdout.split(b'\0'):
        if not f:
            continue
        try:
            b += (RAIZ / f.decode()).stat().st_size
            n += 1
        except OSError:
            pass
    return b, n


def pack_bytes():
    r = subprocess.run(['git', 'count-objects', '-v'], cwd=RAIZ,
                       capture_output=True, text=True)
    for linea in r.stdout.splitlines():
        if linea.startswith('size-pack:'):
            return int(linea.split()[1]) * 1024  # size-pack va en KiB
    return 0


def human(n):
    return f'{n/MB:,.1f} MB' if n < GIB else f'{n/GIB:,.2f} GiB'


ok = avisos = fallos = 0


def check(nombre, actual, aviso, fallo, extra=''):
    global ok, avisos, fallos
    if actual >= fallo:
        print(f'  ✗ FALLO · {nombre}: {human(actual)} ≥ umbral {human(fallo)} {extra}')
        fallos += 1
    elif actual >= aviso:
        print(f'  ⚠ AVISO · {nombre}: {human(actual)} ≥ umbral {human(aviso)} {extra}')
        avisos += 1
    else:
        print(f'  ✓ OK · {nombre}: {human(actual)} (aviso en {human(aviso)}) {extra}')
        ok += 1


print('qa_peso — política de peso (INFORME-MAESTRO §21 · fase 288e)\n')

check('pack de git (historia completa)', pack_bytes(),
      2 * GIB, 3 * GIB, '— cirugía filter-repo solo al superar el FALLO')
pub, n_pub = tracked_size('public')
check(f'public/ trackeado ({n_pub} ficheros)', pub, 450 * MB, 600 * MB,
      '— límite duro de Pages: 1000 MB')
sc, n_sc = tracked_size('scripts')
check(f'scripts/ trackeado ({n_sc} ficheros)', sc, 200 * MB, 300 * MB,
      '— scripts/archivo debe mudar a release ARCHIVO')

comp = list((RAIZ / 'public/descargas').glob('crazypp-v*-COMPLETO.zip')) \
    if (RAIZ / 'public/descargas').is_dir() else []
if comp:
    check(f'COMPLETO de release ({comp[0].name})', comp[0].stat().st_size,
          550 * MB, 600 * MB)
else:
    print('  · COMPLETO de release no presente en public/descargas (sin check)')

# ficheros individuales: solo se pica el máx (el barrido completo es lento)
r = subprocess.run(['git', 'ls-files'], cwd=RAIZ, capture_output=True, text=True)
mayor = (0, '')
for f in r.stdout.splitlines():
    try:
        t = (RAIZ / f).stat().st_size
        if t > mayor[0]:
            mayor = (t, f)
    except OSError:
        pass
check(f'mayor fichero trackeado ({mayor[1]})', mayor[0], 50 * MB, 100 * MB,
      '— 100 MB: límite de push sin LFS')

# desglose informativo de las zonas pesadas
print('\nDesglose (trackeado):')
for zona in ['public/championships', 'public/assets', 'public/modules',
             'scripts/archivo', 'scripts/voz_clips_tutv', 'src']:
    b, n = tracked_size(zona)
    print(f'  · {zona}: {human(b)} ({n} ficheros)')

print(f'\nRESULTADO: {ok} OK · {avisos} AVISOS · {fallos} FALLOS')
sys.exit(1 if fallos else 0)
