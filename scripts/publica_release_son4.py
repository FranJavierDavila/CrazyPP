#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""publica_release_son4.py — crea el release v3.11.81-SON4 (tag sobre main)
con el formato de la casa. Idempotente por tag. Los assets los sube después
completa_release_ga2.py (tag como argv[1])."""
import json
import os

import requests

TOK = os.environ['GIT_TOKEN']
API = 'https://api.github.com/repos/FranJavierDavila/CrazyPP'
H = {'Authorization': f'Bearer {TOK}',
     'Accept': 'application/vnd.github+json'}

TAG = 'v3.11.81-SON4'
NOMBRE = 'CRAZY PING PONG 3.11.81-SON4'
CUERPO = """CRAZY PING PONG **3.11.81-SON4**

- **Jugar sin descargar**: https://franjavierdavila.github.io/CrazyPP/ (ábrela en el navegador del visor)
- **ZIPs**: COMPLETO (todo) · ligera (sin campeonatos) · CLOUDFLARE (estático puro) · SOLO (servicio live, ~6 KB)
- **Novedad SON4 · dos peticiones del dueño en una fase**:
  1. **El bote MANDA** («casi es imperceptible, debe sonar mucho más fuerte, que se note perfectamente como en el audio de referencia, por encima de cualquier otro sonido»): auditoría de mezcla — el bote salía a pico 0.43 mientras la PALA lo dominaba por ~3 dB. Ahora: bote general +3.2 dB y el calco REAL a **+6.7 dB** (pico de salida ≈ 0.92) — el bote queda ~3 dB POR ENCIMA de cualquier otro efecto y ~11 dB sobre la música; el compresor del master hace de sidechain natural (lo que suene a la vez se mete debajo). Mismo timbre del calco (tal cual el vídeo), solo MUCHO más volumen: ni el bote más suave se pierde.
  2. **Selector mudado a AJUSTES › SONIDO** («que tiene más sentido ahí»): la fila *Sonido del bote* sale de Ajustes › Juego y vive al final de Ajustes › Sonido, tras las barras de música y efectos. Mismo ciclo ‹ › (Real / Realista / Clásico) y el bote de prueba suena al ciclar para evaluarlo sin salir del menú.
- QA del release: qa_version **29/0** · qa_peso 4 OK/0 FALLO · arnés del audio **TODO OK** (32 aserciones) · smoke del sitio 0 fallos de red, 0 pageerrors · golden `274f9ef7…` (3.255.943 B) · pre-vuelo de los 4 paquetes: CRC OK + `index.html` único (el juego)

*El sitio en vivo (Pages) sirve la 3.11.81-SON4 desde el mismo commit `56e9b65e` de main. Las anteriores (SON3, SON2B, SON2, SON1, AV3, TEL2, GA2) siguen en Releases.*"""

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
