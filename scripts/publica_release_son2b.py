#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""publica_release_son2b.py — crea el release v3.11.79-SON2B (tag sobre main)
con el formato de la casa. Idempotente por tag. Los assets los sube después
completa_release_ga2.py (tag como argv[1])."""
import json
import os

import requests

TOK = os.environ['GIT_TOKEN']
API = 'https://api.github.com/repos/FranJavierDavila/CrazyPP'
H = {'Authorization': f'Bearer {TOK}',
     'Accept': 'application/vnd.github+json'}

TAG = 'v3.11.79-SON2B'
NOMBRE = 'CRAZY PING PONG 3.11.79-SON2B'
CUERPO = """CRAZY PING PONG **3.11.79-SON2B**

- **Jugar sin descargar**: https://franjavierdavila.github.io/CrazyPP/ (ábrela en el navegador del visor)
- **ZIPs**: COMPLETO (todo) · ligera (sin campeonatos) · CLOUDFLARE (estático puro) · SOLO (servicio live, ~6 KB)
- **Novedad SON2B · RESCATE DEL SONIDO DEL BOTE** (reporte del dueño: «ahora no se escucha ningún sonido de bote»): diagnóstico en navegador REAL contra el sitio vivo — el despliegue funcionaba (12/12 muestras, render a peak 0.90, motor end-to-end OK, ataque de las tomas reales incluso más fuerte que el modelo físico), así que el silencio era del DISPOSITIVO: caché PWA mezclada tras el update o la patología conocida de la Quest («running pero mudo» al mudar la salida al casco — los AudioBuffers de las muestras nacían en el contexto ANTERIOR). **Blindaje del motor**: re-decodificación de las muestras en el contexto ACTIVO si cambia (_sfxBufsCtx, por el _wire único), guarda anti-buffer degenerado en _playReal, umbral fallido → síntesis audible y aviso por consola de las claves que fallaron. Además el byte del service worker cambia: al recargar, el dispositivo instala caché nueva y purga la vieja. El selector de la SON2 (Ajustes › Juego › Sonido del bote: Real / Realista / Clásico) sigue intacto con **Real** por defecto.
- QA del release: qa_version **29/0** · qa_peso 4 OK/0 FALLO · arnés del audio `scripts/_son2_smoke.mjs` **TODO OK** (32 aserciones) · smoke del sitio 221 peticiones, 0 fallos de red, 0 pageerrors · golden `a6c6315d…` (3.253.567 B) · pre-vuelo de los 4 paquetes: CRC OK + `index.html` único (el juego)

*El sitio en vivo (Pages) sirve la 3.11.79-SON2B desde el mismo commit `d349523c` de main. Las anteriores (SON2, SON1, AV3, TEL2, GA2) siguen en Releases.*"""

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
