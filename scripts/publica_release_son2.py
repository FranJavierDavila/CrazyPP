#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""publica_release_son2.py — crea el release v3.11.78-SON2 (tag sobre main)
con el formato de la casa. Idempotente por tag. Los assets los sube después
completa_release_ga2.py (tag como argv[1])."""
import json
import os

import requests

TOK = os.environ['GIT_TOKEN']
API = 'https://api.github.com/repos/FranJavierDavila/CrazyPP'
H = {'Authorization': f'Bearer {TOK}',
     'Accept': 'application/vnd.github+json'}

TAG = 'v3.11.78-SON2'
NOMBRE = 'CRAZY PING PONG 3.11.78-SON2'
CUERPO = """CRAZY PING PONG **3.11.78-SON2**

- **Jugar sin descargar**: https://franjavierdavila.github.io/CrazyPP/ (ábrela en el navegador del visor)
- **ZIPs**: COMPLETO (todo) · ligera (sin campeonatos) · CLOUDFLARE (estático puro) · SOLO (servicio live, ~6 KB)
- **Novedad SON2**: SELECTOR DE SONIDO DEL BOTE en Ajustes › Juego (petición del dueño) — cicla entre **Real (tu vídeo de referencia)** · **Realista (modelo físico)** · **Clásico**, con bote de prueba al cambiar y sonido EN VIVO sin reiniciar. El preset **Real** (por defecto) replica EXACTAMENTE el bote del vídeo de referencia del dueño: firma acústica real detectada sobre 2.537 golpes (ataque seco + anillo del tablero ~868-880 Hz con cola ~100 ms), 3 tomas naturales limpias de 190 ms, sólo se retiró el rumble de sala (highpass 70 Hz). La 3.11.77-SON1 (modelo físico) sigue disponible como segunda opción y el «Clásico» recupera el sonido de siempre.
- QA del release: qa_version **29/0** · qa_peso 4 OK/0 FALLO · arnés del audio `scripts/_son2_smoke.mjs` **32/32** (12 claves, cabeceras WAV byte a byte, presets y respaldos) · smoke del sitio 238 peticiones, 0 fallos de red, 0 pageerrors · golden `4d8fde51…` (3.253.565 B) · pre-vuelo de los 4 paquetes: CRC OK + `index.html` único (el juego)

*El sitio en vivo (Pages) sirve la 3.11.78-SON2 desde el mismo commit `b3042545` de main. Las anteriores (SON1, AV3, TEL2, GA2) siguen en Releases.*"""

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
