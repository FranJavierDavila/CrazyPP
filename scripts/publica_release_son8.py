#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""publica_release_son8.py — crea el release v3.11.85-SON8 (tag sobre main)
con el formato de la casa. Idempotente: si el tag ya existe devuelve el
release existente en vez de fallar. Los assets los sube completa_release_ga2.py
(le pasa el tag como argv[1])."""
import json
import os

import requests

TOK = os.environ['GIT_TOKEN']
API = 'https://api.github.com/repos/FranJavierDavila/CrazyPP'
H = {'Authorization': f'Bearer {TOK}',
     'Accept': 'application/vnd.github+json'}

TAG = 'v3.11.85-SON8'
NOMBRE = 'CRAZY PING PONG 3.11.85-SON8'
CUERPO = """CRAZY PING PONG **3.11.85-SON8** · IGUALDAD DE VOLUMEN EN TODA LA MESA

- **Jugar sin descargar**: https://franjavierdavila.github.io/CrazyPP/ (ábrela en el navegador del visor)
- **ZIPs**: COMPLETO (todo) · ligera (sin campeonatos) · CLOUDFLARE (estático puro) · SOLO (servicio live)
- **La zona del rival suena prácticamente IGUAL de fuerte que la nuestra** (petición expresa del dueño): la energía del equal-power es constante en toda la mesa (0 dB de diferencia entre lados — demostrado en arnés), la ganancia a igual velocidad es EXACTAMENTE la misma en ambos lados (bote y golpeo verificados) y la profundidad Z del rival no toca jamás ganancia ni pan
- **Pan por DATOS**: CONFIG_AUDIO.sfx.pan {divisor: 1.2, techo: 0.65} — único camino del paneo (_panDe) para los 11 sitios de audio de mesa (despacho de botes/canto/red, 7 llamadas de pala, swish del vuelo de la bola y 2 efectos); ajuste fino sin tocar el motor (techo más bajo = aún más uniformidad)
- **Cero audio 3D**: sin PositionalAudio, sin AudioListener, sin rolloff por distancia en ningún punto del juego (verificado estáticamente) — los 3 restos del mapeo viejo x/2.5 a ±1 (que empujaban a UN solo oído) quedaron eliminados
- Hereda el rescate completo de SON7: reset de pools en cada inicio de partida (sin silencio entre partidas), preset Real limpio, guard simple que nunca silencia botes ≥0.35 m/s
- QA: arnés `test_son8_igualdad.mjs` **19/0** + regresión `test_son7_rescate.mjs` **38/0** · qa_version **31/0** · qa_peso 0 fallos

*v3.11.84-SON7 y anteriores siguen disponibles en Releases.*"""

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
