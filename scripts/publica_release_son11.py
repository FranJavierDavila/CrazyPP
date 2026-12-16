#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""publica_release_son11.py — crea el release v3.11.88-SON11 (tag sobre
main) con el formato de la casa. Los assets los sube completa_release_ga2.py."""
import json
import os

import requests

TOK = os.environ['GIT_TOKEN']
API = 'https://api.github.com/repos/FranJavierDavila/CrazyPP'
H = {'Authorization': f'Bearer {TOK}',
     'Accept': 'application/vnd.github+json'}

TAG = 'v3.11.88-SON11'
NOMBRE = 'CRAZY PING PONG 3.11.88-SON11'
CUERPO = """CRAZY PING PONG **3.11.88-SON11** · PALA REAL + SAQUE CON GOLPE + PAR MUY DISTINTO

- **Jugar sin descargar**: https://franjavierdavila.github.io/CrazyPP/ (ábrela en el navegador del visor)
- **ZIPs**: COMPLETO (todo) · ligera (sin campeonatos) · CLOUDFLARE (estático puro) · SOLO (servicio live)
- **PALA CREÍBLE — golpes REALES de `golpeos.mp3`**: 41 golpes detectados por pico instantáneo (transitorios secos de 2–4 kHz); elegidos los 2 centrales representativos (#19 suave · 3102 Hz, #13 fuerte · 3464 Hz — los >5.6 kHz eran toques de borde), extraídos con la regla fiel (HP 50, cola relativa −35 dB, fade 30 ms, −1 dBFS) y **sustituidos** en las claves pala_a/b
- **TONO DE PALA ESTRECHO 0.96–1.06**: el tono por velocidad (0.84–1.34) deformaba el timbre — un golpe de pala real apenas cambia de tono; la fuerza la lleva el volumen
- **SAQUE CON GOLPE DE VERDAD**: el saque era un soplido de ruido a 650 Hz («el golpe del saque no se escucha») — ahora golpea con la muestra real de pala (tono fijo, fuerza media) con fallback al ruido
- **UN PAR DE VARIANTES MUY DISTINTAS** (Ajustes › Sonido, 7 en total):
  · **Cemento (mesa exterior)** — derivada FIEL de tu grabación ×0.62 (pitch abajo) + low-pass 900 Hz: dura y sorda, tono fijo
  · **Cristal (bola de vidrio)** — síntesis en runtime (0 KB en el HTML): click + 3 modos agudos largos con shimmer, la cola cristalina más distinta de todas
- QA: arnés `test_son11.mjs` **14/0** · `test_son10.mjs` **10/0** · `test_3partidas.mjs` **23/0** · `test_son7_rescate.mjs` **38/0** · `test_son8_igualdad.mjs` **19/0** · qa_version 31/0 · qa_peso 0 fallos

*v3.11.87-SON10 y anteriores siguen disponibles en Releases.*"""

r = requests.get(f'{API}/releases/tags/{TAG}', headers=H, timeout=(15, 60))
if r.status_code == 200:
    rel = r.json()
    print('ya existe:', rel['name'], '· id', rel['id'])
else:
    r = requests.post(f'{API}/releases', headers=H, timeout=(15, 60), json={
        'tag_name': TAG, 'target_commitish': 'main', 'name': NOMBRE,
        'body': CUERPO, 'draft': False, 'prerelease': False,
        'make_latest': 'true'})
    r.raise_for_status()
    rel = r.json()
    print('creado:', rel['name'], '· tag', rel['tag_name'])
print(json.dumps({k: rel[k] for k in ('tag_name', 'name', 'draft',
                                     'prerelease')}, ensure_ascii=False))
