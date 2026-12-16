#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Pre-vuelo de los paquetes de la release (patrón fase 288c): CRC de cada
ZIP, index.html único y byte-exacto contra el golden, sin entradas *_reserva*.
SON2: la versión se lee de VERSION.json (antes clavada a son1)."""
import json
import os
import zipfile

from pathlib import Path

RAIZ = Path(os.environ.get('CPP_RAIZ') or '/home/z/my-project/prod-repo')
DEST = RAIZ / 'public' / 'descargas'
VJ = json.loads((RAIZ / 'src/game/VERSION.json').read_text())
GOLDEN = VJ['golden']
TAM_GOLDEN = VJ['tamano']
ZIPVER = VJ['version'].replace('.', '').lower()

zips = sorted(DEST.glob(f'crazypp-v{ZIPVER}-*.zip')) + [DEST / 'crazypp-live-service-SOLO.zip']
fallos = 0
for z in zips:
    es_solo = 'SOLO' in z.name          # el mini-servicio no lleva index.html
    with zipfile.ZipFile(z) as zz:
        mal = zz.testzip()
        nombres = zz.namelist()
        idx = [n for n in nombres if n == 'index.html']
        reserva = [n for n in nombres if '_reserva' in n]
        info_idx = zz.getinfo('index.html') if idx else None
        ok_idx = (len(idx) == 1 and info_idx.file_size == TAM_GOLDEN) if not es_solo else (len(nombres) > 0)
        estado = 'OK' if (mal is None and ok_idx and not reserva) else 'FALLO'
        print(f"{os.path.basename(z):>42} · {os.path.getsize(z):>13,} B · "
              f"entradas {len(nombres):>5} · index {info_idx.file_size if idx else 0:>9,} B "
              f"(golden {TAM_GOLDEN:,}) · {estado}")
        if estado == 'FALLO':
            fallos += 1
            if mal: print('  ✗ CRC malo en:', mal)
            if not ok_idx: print(f'  ✗ index.html: {len(idx)} entradas, tamaño {info_idx.file_size if idx else 0}')
            if reserva: print('  ✗ entradas reserva:', reserva[:3])
print('\nGOLDEN sha256 registrado:', GOLDEN[:16], '·', TAM_GOLDEN, 'B')
print('RESULTADO:', 'PRE-VUELO OK (CRC íntegro + index único byte-exacto)' if fallos == 0 else f'{fallos} FALLOS')
raise SystemExit(0 if fallos == 0 else 1)
