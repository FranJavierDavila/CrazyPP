#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""publica_release_son7.py — crea el release v3.11.84-SON7 (tag sobre main)
con el formato de la casa (idéntico a v3.11.76-AV3). Idempotente: si el tag
ya existe devuelve el release existente en vez de fallar. Los assets los
sube después completa_release_ga2.py (le pasa el tag como argv[1])."""
import json
import os

import requests

TOK = os.environ['GIT_TOKEN']
API = 'https://api.github.com/repos/FranJavierDavila/CrazyPP'
H = {'Authorization': f'Bearer {TOK}',
     'Accept': 'application/vnd.github+json'}

TAG = 'v3.11.84-SON7'
NOMBRE = 'CRAZY PING PONG 3.11.84-SON7'
CUERPO = """CRAZY PING PONG **3.11.84-SON7** · RESCATE CRÍTICO DE AUDIO

- **Jugar sin descargar**: https://franjavierdavila.github.io/CrazyPP/ (ábrela en el navegador del visor)
- **ZIPs**: COMPLETO (todo) · ligera (sin campeonatos) · CLOUDFLARE (estático puro) · SOLO (servicio live)
- **Rescate ① — SILENCIO ENTRE PARTIDAS (bug crítico, causa raíz probada)**: el re-bind «salida fresca» por partida cerraba el AudioContext y los pools de nodos sobrevivían al swap — los 8 StereoPanner del bus de efectos quedaban del contexto CERRADO y botes/golpeos/canto/red/fanfarria morían en silencio para siempre. Ahora los pools se resetean en cada nacimiento/adopción de contexto, `resetAudioState()` corre en los 16 inicios de partida y cada voz lleva timeout de seguridad (ninguna voz bloquea el pool jamás)
- **Rescate ② — LA MESA DEL RIVAL SUENA**: paneo estrecho `clamp(x/1.2, ±0.65)` — el viejo ±1 empujaba los extremos a UN solo oído (equal-power); sin atenuación por profundidad Z
- **Rescate ③ — TIMBRE REAL LIMPIO**: preset **Real** por defecto (el sintético Torneo deja de ser el default), el peaking de presencia de SON6 se apaga por dato, jitter ±2 % exacto (0.98-1.02), curva de pegada `0.45+0.55·v^0.6` y cargador de muestras en archivos (`assets/audio/samples/*.wav` con trim de inicio 0 ms — activable con `pp_muestras_archivo=1`, drop-in sin tocar el motor)
- **Rescate ④ — NINGÚN BOTE SE PIERDE**: guard simple — cooldown 15 ms por superficie (mesa/pala independientes), ventana rodando (>5 botes <0.35 m/s en 250 ms → ×0.75 progresivo), silencio SOLO por debajo de 0.10 m/s, **≥0.35 m/s JAMÁS se silencia**
- QA: arnés `test_son7_rescate.mjs` **38/0** (causa pre-SON7 reproducida + 3 partidas consecutivas con TODAS las voces al destination del contexto vivo) · qa_version **31/0** · smoke de Pages verde (0 fallos de red, 0 pageerrors)

*v3.11.83-SON6 y anteriores siguen disponibles en Releases.*"""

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
