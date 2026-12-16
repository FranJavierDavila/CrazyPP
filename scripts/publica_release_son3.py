#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""publica_release_son3.py — crea el release v3.11.80-SON3 (tag sobre main)
con el formato de la casa. Idempotente por tag. Los assets los sube después
completa_release_ga2.py (tag como argv[1])."""
import json
import os

import requests

TOK = os.environ['GIT_TOKEN']
API = 'https://api.github.com/repos/FranJavierDavila/CrazyPP'
H = {'Authorization': f'Bearer {TOK}',
     'Accept': 'application/vnd.github+json'}

TAG = 'v3.11.80-SON3'
NOMBRE = 'CRAZY PING PONG 3.11.80-SON3'
CUERPO = """CRAZY PING PONG **3.11.80-SON3**

- **Jugar sin descargar**: https://franjavierdavila.github.io/CrazyPP/ (ábrela en el navegador del visor)
- **ZIPs**: COMPLETO (todo) · ligera (sin campeonatos) · CLOUDFLARE (estático puro) · SOLO (servicio live, ~6 KB)
- **Novedad SON3 · tres frentes del dueño en una fase**:
  1. **Calco EXACTO del bote** («trata de calcarlo tal cual es»): el motor ya no desafina el preset Real (antes aplicaba un barrido de tono por fuerza de ±40% — casi ningún bote sonaba como el vídeo) y los botes suaves no se pierden (volumen casi constante). Las tomas se recalcaron del vídeo por IDENTIDAD acústica — la familia cuyo anillo suena en los modos de LA MESA (854-900 Hz), 119 tomas limpias sin clipado, cola completa, sin más procesado que retirar el sub-grave inaudible. El bote suena a 1.0 ±1,5% (jitter anti-ametralladora) = **el sonido del vídeo, tal cual**. Sigue siendo el preset por defecto; Realista (modelo físico) y Clásico conservan su física de tono.
  2. **Sonido que se perdía en algunas partidas**: cazada una carrera del motor (un intercambio de contexto durante la carga dejaba los buffers mudos para toda la sesión) + **salida fresca por partida**: cada partida/entreno en VR nace con el audio re-vinculado a la salida activa del casco.
  3. **Adiós a la interface antigua del entrenamiento** («la antigua ya no debe existir»): el botón B en cualquier modalidad abre SIEMPRE la cartela ENTRENA (el arte del dueño). El hub viejo se jubiló por completo; Perfil y Extras conserva acceso por el botón icono nuevo de la cartela, y el resumen de sesión sigue apareciendo al salir con B.
- QA del release: qa_version **29/0** · qa_peso 4 OK/0 FALLO · arnés del audio **TODO OK** (32 aserciones) · smoke del sitio 240 peticiones, 0 fallos de red, 0 pageerrors · golden `7cec32da…` (3.254.560 B) · pre-vuelo de los 4 paquetes: CRC OK + `index.html` único (el juego)

*El sitio en vivo (Pages) sirve la 3.11.80-SON3 desde el mismo commit `e6ddafe2` de main. Las anteriores (SON2B, SON2, SON1, AV3, TEL2, GA2) siguen en Releases.*"""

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
