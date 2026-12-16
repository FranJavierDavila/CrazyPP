#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""publica_release_tell2.py — crea el release v3.11.75-TEL2 (tag sobre main)
con el formato de la casa (idéntico a v3.11.52-GA2). Idempotente: si el tag
ya existe devuelve el release existente en vez de fallar."""
import json
import os

import requests

TOK = os.environ['GIT_TOKEN']
API = 'https://api.github.com/repos/FranJavierDavila/CrazyPP'
H = {'Authorization': f'Bearer {TOK}',
     'Accept': 'application/vnd.github+json'}

TAG = 'v3.11.75-TEL2'
NOMBRE = 'CRAZY PING PONG 3.11.75-TEL2'
CUERPO = """CRAZY PING PONG **3.11.75-TEL2**

- **Jugar sin descargar**: https://franjavierdavila.github.io/CrazyPP/ (ábrela en el navegador del visor)
- **ZIPs**: COMPLETO (todo, ~480 MB) · ligera (sin campeonatos, ~146 MB) · CLOUDFLARE (estático puro, ~281 MB) · SOLO (servicio live, ~1.9 MB)
- **Novedad TEL**: Telémetro propio (MIT) — colector Bun+SQLite self-hosted (`mini-services/telemetria`) + consola del dueño `metrics.html` en Pages: 6 KPIs, 5 gráficas ECharts, perfiles de jugadores con monedas y champ_rank, retención D1/D7/D30, SQL solo-SELECT
- QA del release: smoke de Pages verde (0 fallos de red, 0 pageerrors) · tel_probe 33/33 · puente juego→colector E2E verde · paquetes con index.html único (el juego)

*v3.11.52-GA2 sigue disponible en Releases para quien necesite la línea GA.*"""

# ¿existe ya el tag/release?
r = requests.get(f'{API}/releases/tags/{TAG}', headers=H, timeout=(15, 60))
if r.status_code == 200:
    rel = r.json()
    print('ya existe:', rel['name'], '· id', rel['id'])
else:
    r = requests.post(f'{API}/releases', headers=H, timeout=(15, 60), json={
        'tag_name': TAG,
        'target_commitish': 'main',
        'name': NOMBRE,
        'body': CUERPO,
        'draft': False,
        'prerelease': False,
        'make_latest': 'true',
    })
    r.raise_for_status()
    rel = r.json()
    print('creado:', rel['name'], '· tag', rel['tag_name'],
          '· commit', rel['target_commitish'])
print(json.dumps({k: rel[k] for k in ('tag_name', 'name', 'draft',
                                     'prerelease')}, ensure_ascii=False))
