#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Completa los assets de la release v3.11.52-GA2 (variante r126 del
completador idempotente: salta los ya subidos, renombra los a medias con
prefijo ANTIGUO- — el PAT no puede borrar, lección r112 — y reintenta con
timeout de lectura 1800 s, que es lo que la red de este sandbox aguanta)."""
import glob
import json
import os
import sys
import time

import requests

TOK = os.environ['GIT_TOKEN']
API = 'https://api.github.com/repos/FranJavierDavila/CrazyPP'
H = {'Authorization': f'Bearer {TOK}',
     'Accept': 'application/vnd.github+json'}
TAG = sys.argv[1] if len(sys.argv) > 1 else 'v3.11.52-GA2'
# CPP_RAIZ para clones (SON1 · patrón r109-b de build_game/deploy_pages)
RAIZ = os.environ.get('CPP_RAIZ') or '/home/z/my-project'
# versión de los paquetes: de VERSION.json (antes fijo a v31152-ga2 —
# el completador era de un solo uso y moría con cada release nueva)
ZIPVER = json.loads(open(os.path.join(RAIZ, 'src/game/VERSION.json'),
                         encoding='utf-8').read())['version']\
    .replace('.', '').lower()
INTENTOS = 6

r = requests.get(f'{API}/releases/tags/{TAG}', headers=H, timeout=(15, 60))
r.raise_for_status()
rel = r.json()
rid = rel['id']
print('release:', rel['name'], '· id:', rid)
up_url = rel['upload_url'].split('{')[0]

zips = sorted(glob.glob(os.path.join(RAIZ, 'public/descargas',
                        f'crazypp-v{ZIPVER}-*.zip')))
solo = os.path.join(RAIZ, 'public/descargas/crazypp-live-service-SOLO.zip')
if os.path.exists(solo):
    zips.append(solo)

for z in zips:
    nombre = os.path.basename(z)
    tam = os.path.getsize(z)
    ya = [a for a in rel['assets']
          if a['name'] == nombre and a['state'] == 'uploaded'
          and a['size'] == tam]
    if ya:
        print('· salto (ya está, tamaño exacto):', nombre)
        continue

    # asset homónimo a medias o de otra pasada: renombrar (DELETE da 404
    # con este PAT) para liberar el nombre canónico
    for a in rel['assets']:
        if a['name'] == nombre:
            pr = requests.patch(f'{API}/releases/assets/{a["id"]}',
                                headers=H, timeout=(15, 60),
                                json={'name': f'ANTIGUO-{nombre}'})
            print(f'  · homónimo viejo renombrado ANTIGUO-{nombre} '
                  f'(PATCH {pr.status_code})')
    rel = requests.get(f'{API}/releases/{rid}', headers=H,
                       timeout=(15, 60)).json()

    ok = False
    for intento in range(1, INTENTOS + 1):
        print(f'· subiendo {nombre} ({tam:,} B) · intento {intento}…',
              flush=True)
        try:
            with open(z, 'rb') as fh:
                ru = requests.post(
                    f'{up_url}?name={nombre}',
                    headers={'Authorization': f'Bearer {TOK}',
                             'Content-Type': 'application/zip',
                             'Content-Length': str(tam)},
                    data=fh, timeout=(30, 1800))
            if ru.status_code in (200, 201):
                print('  ✓ subido')
                ok = True
                break
            print('  ! status', ru.status_code, ru.text[:120])
        except requests.exceptions.RequestException as e:
            print('  ! red:', str(e)[:140])
        time.sleep(20)
        # puede haber dejado un asset a medias: liberar el nombre
        rel = requests.get(f'{API}/releases/{rid}', headers=H,
                           timeout=(15, 60)).json()
        for a in rel['assets']:
            if a['name'] == nombre and a['state'] != 'uploaded':
                pr = requests.patch(f'{API}/releases/assets/{a["id"]}',
                                    headers=H, timeout=(15, 60),
                                    json={'name': f'ANTIGUO-{nombre}-{intento}'})
                print(f'  · a medias renombrado (PATCH {pr.status_code})')
    if not ok:
        sys.exit(f'✗ {nombre}: {INTENTOS} intentos fallidos')

# verificación final
rel = requests.get(f'{API}/releases/{rid}', headers=H,
                   timeout=(15, 60)).json()
print('\nASSETS FINALES:')
for a in sorted(rel['assets'], key=lambda x: x['name']):
    marca = '' if a['state'] == 'uploaded' else f"  ⚠ estado={a['state']}"
    print(f"  {a['name']} · {a['size']:,} B{marca}")
esperados = {os.path.basename(z): os.path.getsize(z) for z in zips}
falta = [n for n, t in esperados.items()
         if not any(a['name'] == n and a['size'] == t
                    and a['state'] == 'uploaded' for a in rel['assets'])]
print('\nRESULTADO:', 'COMPLETO 4/4 ✓' if not falta else f'FALTAN: {falta}')
sys.exit(0 if not falta else 1)
