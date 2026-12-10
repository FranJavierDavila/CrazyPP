#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
r119_release_upload.py — Sube los ZIPs de la release v3.11.43-VOZ3 con
timeout largo y 3 reintentos por fichero (el deploy_pages murió dos veces
en el write de 273 MB). Menor a mayor. Idempotente: salta los ya presentes.
"""
import json
import os
import time
from pathlib import Path

import requests

# El token NUNCA se escribe en el código (GitHub Push Protection lo bloquea
# y la regla de la casa es no almacenar credenciales): llega por entorno.
TOKEN = os.environ.get('GT')
if not TOKEN:
    raise SystemExit('export GT=<token> antes de lanzar este script')
RAIZ = Path('/home/z/my-project')
TAG = "v3.11.44-TUT1"
REPO = 'FranJavierDavila/CrazyPP'
H = {'Authorization': f'Bearer {TOKEN}',
     'Accept': 'application/vnd.github+json'}

r = requests.get(f'https://api.github.com/repos/{REPO}/releases/tags/{TAG}',
                 headers=H, timeout=60)
rel = r.json()
rel_id = rel['id']
presentes = {a['name'] for a in rel.get('assets', [])}
print(f'release {TAG} id={rel_id} · ya presentes: {presentes or "ninguno"}')

FICHEROS = ['crazypp-live-service-SOLO.zip',
            'crazypp-v31144-tut1-ligera.zip',
            'crazypp-v31144-tut1-CLOUDFLARE.zip',
            'crazypp-v31144-tut1-COMPLETO.zip']

for nombre in FICHEROS:
    if nombre in presentes:
        print(f'· {nombre}: ya está, salto')
        continue
    p = RAIZ / 'download' / nombre
    if not p.exists():
        p = RAIZ / 'public/descargas' / nombre
    mb = p.stat().st_size / 1048576
    ok = False
    for intento in range(1, 4):
        try:
            t0 = time.time()
            with p.open('rb') as f:
                sub = requests.post(
                    f'https://uploads.github.com/repos/{REPO}/releases/{rel_id}/assets',
                    params={'name': nombre},
                    headers={**H, 'Content-Type': 'application/zip'},
                    data=f, timeout=(30, 1200))
            sub.raise_for_status()
            print(f'· {nombre}: SUBIDO ({mb:.1f} MB en {time.time()-t0:.0f} s)')
            ok = True
            break
        except Exception as e:
            print(f'· {nombre}: intento {intento} falló: {str(e)[:70]}')
            time.sleep(20)
    if not ok:
        print(f'✗ {nombre}: 3 intentos fallidos — queda pendiente')

final = requests.get(f'https://api.github.com/repos/{REPO}/releases/tags/{TAG}',
                     headers=H, timeout=60).json()
print('\nASSETS FINALES:', [a['name'] for a in final.get('assets', [])])
