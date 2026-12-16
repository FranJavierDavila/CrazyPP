#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""publica_release_son1.py — crea el release v3.11.77-SON1 (tag sobre main)
con el formato de la casa (idéntico a v3.11.76-AV3, v3.11.75-TEL2 y
v3.11.52-GA2). Idempotente: si el tag ya existe devuelve el release
existente en vez de fallar. Los assets los sube después
completa_release_ga2.py (parametrizado por VERSION.json, tag como argv[1])."""
import json
import os

import requests

TOK = os.environ['GIT_TOKEN']
API = 'https://api.github.com/repos/FranJavierDavila/CrazyPP'
H = {'Authorization': f'Bearer {TOK}',
     'Accept': 'application/vnd.github+json'}

TAG = 'v3.11.77-SON1'
NOMBRE = 'CRAZY PING PONG 3.11.77-SON1'
CUERPO = """CRAZY PING PONG **3.11.77-SON1**

- **Jugar sin descargar**: https://franjavierdavila.github.io/CrazyPP/ (ábrela en el navegador del visor)
- **ZIPs**: COMPLETO (todo) · ligera (sin campeonatos) · CLOUDFLARE (estático puro) · SOLO (servicio live, ~1.8 MB)
- **Novedad SON1**: Realismo del sonido de la pelota (petición del dueño, referencia: bote real en vídeo) — modelo físico v2 de las muestras SFX: clic de contacto <1 ms + modos no armónicos de la cáscara hueca de 40 mm (~2.5-4.8 kHz con beating y decaimiento 25-35 ms) + cuerpo de madera de la mesa (175-490 Hz) + golpe grave de peso. 3 variantes de mesa y 2 de pala POR FUERZA DE IMPACTO: un bote sueno suena grave y mate; un smash hace dominar la cáscara y sube el tono. El motor (`audio_engine.js`) carga 8 muestras y elige la variante según la fuerza de cada golpe (`_bufVariante`, umbrales 0.34/0.67). El canto metálico, la red y el suelo también re-hechas con el mismo modelo.
- QA del release: qa_version **29/0** (los 2 checks en vivo omitidos: sin servidores locales en el sandbox) · qa_peso 4 OK/0 FALLO · arnés del audio `scripts/_son1_smoke.mjs` **28/28** (claves, cabeceras WAV byte a byte, umbrales de variante) · smoke del sitio 238 peticiones, 0 fallos de red, 0 pageerrors · golden `77ede8ef…` (3.250.098 B) · pre-vuelo de los 4 paquetes: CRC OK + `index.html` único (el juego)

*El sitio en vivo (Pages) ya sirve la 3.11.77-SON1 desde el mismo commit `5288eac0` de main.*"""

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
