#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""publica_release_av3.py — crea el release v3.11.76-AV3 (tag sobre main)
con el formato de la casa (idéntico a v3.11.75-TEL2 y v3.11.52-GA2).
Idempotente: si el tag ya existe devuelve el release existente en vez de
fallar. Los assets los sube después completa_release_ga2.py (parametrizado
por VERSION.json, le pasa el tag como argv[1])."""
import json
import os

import requests

TOK = os.environ['GIT_TOKEN']
API = 'https://api.github.com/repos/FranJavierDavila/CrazyPP'
H = {'Authorization': f'Bearer {TOK}',
     'Accept': 'application/vnd.github+json'}

TAG = 'v3.11.76-AV3'
NOMBRE = 'CRAZY PING PONG 3.11.76-AV3'
CUERPO = """CRAZY PING PONG **3.11.76-AV3**

- **Jugar sin descargar**: https://franjavierdavila.github.io/CrazyPP/ (ábrela en el navegador del visor)
- **ZIPs**: COMPLETO (todo, ~475 MB) · ligera (sin campeonatos, ~156 MB) · CLOUDFLARE (estático puro, ~285 MB) · SOLO (servicio live, ~1.8 MB)
- **Novedad AV3**: Avatares 3D completos — mocap 15 clips (Cascadeur 30 FPS) con retargeting b_female · módulo de cinemática inversa `avatar_ik.js` · constructor de avatares `constructor_avatares.html` con tienda av3d nativa de catálogo dinámico · Tracking VR de 3 puntos con avatar en red · red av3 (`net_engine.js`) · sincronización del saque IA y gate Nuevo Set
- QA del release: qa_version **31/0** (golden re-sellado en fase 288b: el build reproduce byte-exacto `01229d0d…`) · tel_probe verde · 4 paquetes con `index.html` único (el juego) y CRC verificado

*v3.11.75-TEL2 y v3.11.52-GA2 siguen disponibles en Releases para quien necesite las líneas anteriores.*"""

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
