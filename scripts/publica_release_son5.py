#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""publica_release_son4.py — crea el release v3.11.81-SON5 (tag sobre main)
con el formato de la casa. Idempotente por tag. Los assets los sube después
completa_release_ga2.py (tag como argv[1])."""
import json
import os

import requests

TOK = os.environ['GIT_TOKEN']
API = 'https://api.github.com/repos/FranJavierDavila/CrazyPP'
H = {'Authorization': f'Bearer {TOK}',
     'Accept': 'application/vnd.github+json'}

TAG = 'v3.11.82-SON5'
NOMBRE = 'CRAZY PING PONG 3.11.82-SON5'
CUERPO = """CRAZY PING PONG **3.11.82-SON5**

- **Jugar sin descargar**: https://franjavierdavila.github.io/CrazyPP/ (ábrela en el navegador del visor)
- **ZIPs**: COMPLETO (todo) · ligera (sin campeonatos) · CLOUDFLARE (estático puro) · SOLO (servicio live, ~6 KB)
- **Novedad SON5 · el bote, con base científica** (estudio leído antes de implementar, como pidió el dueño):
  1. **Preset nuevo TORNEO (por defecto)** — síntesis modal del impacto calibrada con los papers: click Hertziano de 0.8-1.4 ms con la energía ~11 kHz que exhiben TODOS los botes reales (Gossard et al. 2024, arXiv:2409.11760 — Sony AI/Tübingen), modos de la cáscara hueca de la bola 5.4-8.1 kHz (Russell, JASA 141) y el anillo de LA MESA 710-960 Hz (los modos medidos de la mesa del propio dueño), cola física por fuerza (T60 90/75/60 ms), compresión de picos tipo mastering y normalización por ENERGÍA AUDIBLE. Sonido de bote de laboratorio: secante, con cuerpo y dinámica suave/media/fuerte.
  2. **Real re-normalizado** (mismo timbre del vídeo del dueño — ahora sí audible): su pico lo absorbía el rumble sub-100 Hz de la sala (el Quest casi no reproduce ese sub-grave).
  3. **Slider de CALIBRACIÓN DE VOLUMEN del bote** en Ajustes › Sonido, bajo el selector: 0.3×-2.5× con bote de prueba al pulsar −/+ — se calibra sin salir del menú.
  4. **Ningún bote mudo**: el anti-ametralladora ya no silencia — atenúa (×0.5/×0.75) como en la realidad (botes dobles, esquina+canto y rallies rápidos suenan siempre).
- QA del release: qa_version **29/0** · qa_peso 4 OK/0 FALLO · arnés del audio **TODO OK** (39 aserciones) · golden `b355a0ba…` (3.259.753 B) · pre-vuelo de los 4 paquetes: CRC OK + `index.html` único (el juego)

*El sitio en vivo (Pages) sirve la 3.11.82-SON5 desde el mismo commit `fe0cf08d` de main. Las anteriores (SON4, SON3, SON2B, SON2, SON1, AV3, TEL2, GA2) siguen en Releases.*"""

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
