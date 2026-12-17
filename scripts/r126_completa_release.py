#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Completa los assets de la release v3.11.50-INT6 (la 1.ª pasada murió por
un timeout de red a mitad de subida). Idempotente: salta los ya subidos."""
import glob
import os
import sys
import time

import requests

TOK = os.environ['GIT_TOKEN']
API = 'https://api.github.com/repos/FranJavierDavila/CrazyPP'
H = {'Authorization': f'Bearer {TOK}',
     'Accept': 'application/vnd.github+json'}
TAG = sys.argv[1] if len(sys.argv) > 1 else 'v3.11.50-INT6'

r = requests.get(f'{API}/releases/tags/{TAG}', headers=H, timeout=(15, 60))
r.raise_for_status()
rel = r.json()
print('release:', rel['name'], '· id:', rel['id'])
up_url = rel['upload_url'].split('{')[0]
existe = {a['name'] for a in rel['assets'] if a['state'] == 'uploaded'}
print('ya subidos:', sorted(existe))

zips = sorted(glob.glob('/home/z/my-project/public/descargas/'
                        'crazypp-v31150-int6-*.zip'))
solo = '/home/z/my-project/public/descargas/crazypp-live-service-SOLO.zip'
if os.path.exists(solo):
    zips.append(solo)

for z in zips:
    nombre = os.path.basename(z)
    if nombre in existe:
        print('· salto (ya está):', nombre)
        continue
    tam = os.path.getsize(z)
    print('· subiendo', nombre, f'({tam:,} B)…', flush=True)
    with open(z, 'rb') as fh:
        ru = requests.post(
            f'{up_url}?name={nombre}',
            headers={'Authorization': f'Bearer {TOK}',
                     'Content-Type': 'application/zip',
                     'Content-Length': str(tam)},
            data=fh, timeout=(30, 1800))
    if ru.status_code in (200, 201):
        print('  ✓ subido')
    else:
        # puede ser 422 por un asset a medio subir en la pasada anterior:
        # borrarlo y reintentar una vez
        print('  ! status', ru.status_code, ru.text[:120])
        rd = requests.get(f'{API}/releases/{rel["id"]}/assets',
                          headers=H, timeout=(15, 60))
        for a in rd.json():
            if a['name'] == nombre:
                requests.delete(f'{API}/releases/assets/{a["id"]}',
                                headers=H, timeout=(15, 60))
                print('  · asset borrado, reintentando…')
        with open(z, 'rb') as fh:
            ru2 = requests.post(
                f'{up_url}?name={nombre}',
                headers={'Authorization': f'Bearer {TOK}',
                         'Content-Type': 'application/zip',
                         'Content-Length': str(tam)},
                data=fh, timeout=(30, 1800))
        print('  ✓' if ru2.status_code in (200, 201)
              else f'  ✗ {ru2.status_code}', flush=True)
        if ru2.status_code not in (200, 201):
            sys.exit(1)
    time.sleep(1)

rf = requests.get(f'{API}/releases/tags/{TAG}', headers=H, timeout=(15, 60))
rf.raise_for_status()
final = [a['name'] for a in rf.json()['assets'] if a['state'] == 'uploaded']
print('FINAL:', len(final), 'assets:', sorted(final))
