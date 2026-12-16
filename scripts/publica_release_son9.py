#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""publica_release_son9.py — crea el release v3.11.86-SON9 (tag sobre main)
con el formato de la casa. Idempotente. Los assets los sube
completa_release_ga2.py (le pasa el tag como argv[1])."""
import json
import os

import requests

TOK = os.environ['GIT_TOKEN']
API = 'https://api.github.com/repos/FranJavierDavila/CrazyPP'
H = {'Authorization': f'Bearer {TOK}',
     'Accept': 'application/vnd.github+json'}

TAG = 'v3.11.86-SON9'
NOMBRE = 'CRAZY PING PONG 3.11.86-SON9'
CUERPO = """CRAZY PING PONG **3.11.86-SON9** · MUESTRAS REALES DEL M4A DEL DUEÑO

- **Jugar sin descargar**: https://franjavierdavila.github.io/CrazyPP/ (ábrela en el navegador del visor)
- **ZIPs**: COMPLETO (todo) · ligera (sin campeonatos) · CLOUDFLARE (estático puro) · SOLO (servicio live)
- **TROCEADO AUTOMÁTICO de `sonido_bola.m4a`** con las reglas exactas del dueño (`scripts/extract_real_sfx.py`): WAV mono 44100 Hz PCM16 · impactos con separación ≥180 ms · recorte EXACTO al ataque (cruce de −45 dBFS ~1.5–2 ms antes del pico → el sonido empieza en el milisegundo 0) · 110 ms por muestra · fade-in 0.5 ms · fade-out exponencial 20 ms · high-pass suave 110 Hz (el rumble de sala que absorbía el pico del vídeo, eliminado de raíz) · normalizado a −1.0 dBFS
- **7 impactos detectados y clasificados acústicamente** (anillo de mesa ~1240 Hz con micro lejano — Russell JASA 141 — y clic dominante 4772 Hz): `real_mesa_a/b/c` = los 3 botes de la ventana 0–18.5 s del dueño, suave/medio/fuerte por RMS · `pala_a` = golpe suave (853 Hz) · `pala_b` = remate con clic · candidatos en `assets/sfx_reales/all_candidates/` (permuta manual posible)
- **INYECTADAS en el motor**: `PP_SFX_REALES_B64` sustituye las 5 claves (fuente íntegra en `scripts/sfx_son9/base64.json`); preset **real** por defecto intacto
- **Calibración literal del dueño**: curva de pegada `0.48 + 0.52·s^0.6` · fábrica `pp_botevol` = **1.3** (motor + raíl) · jitter ±2 % · cooldown 15 ms · jamás se silencia un bote ≥0.35 m/s (atenuación suave solo en micro-ráfagas >5 botes/250 ms con v<0.35) · igualdad de volumen en toda la mesa SON8 intacta (pan por datos ±0.65, energía equal-power constante)
- **VERIFICACIÓN 2 · 3 partidas seguidas** (`test_3partidas.mjs` **23/0**): fxBus→master→techo→destination conectado tras cada reset, pool de voces a 0 en cada inicio, `tableBounce` y `paddle` EMITEN audio en las 3, voz zombi liberada, timeout por voz y tope 8/8 funcionando
- QA: arnés `test_son7_rescate.mjs` **38/0** (curva actualizada al literal SON9) + `test_son8_igualdad.mjs` **19/0** · qa_version 31/0

*v3.11.85-SON8 y anteriores siguen disponibles en Releases.*"""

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
