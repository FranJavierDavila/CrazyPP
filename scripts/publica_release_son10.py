#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""publica_release_son10.py — crea el release v3.11.87-SON10 (tag sobre
main) con el formato de la casa. Idempotente. Los assets los sube
completa_release_ga2.py (le pasa el tag como argv[1])."""
import json
import os

import requests

TOK = os.environ['GIT_TOKEN']
API = 'https://api.github.com/repos/FranJavierDavila/CrazyPP'
H = {'Authorization': f'Bearer {TOK}',
     'Accept': 'application/vnd.github+json'}

TAG = 'v3.11.87-SON10'
NOMBRE = 'CRAZY PING PONG 3.11.87-SON10'
CUERPO = """CRAZY PING PONG **3.11.87-SON10** · VARIANTE «ORIGINAL (TU GRABACIÓN)» calcada al m4a

- **Jugar sin descargar**: https://franjavierdavila.github.io/CrazyPP/ (ábrela en el navegador del visor)
- **ZIPs**: COMPLETO (todo) · ligera (sin campeonatos) · CLOUDFLARE (estático puro) · SOLO (servicio live)
- **NUEVA VARIANTE «Original (tu grabación)» — CALCADA al archivo `sonido_bola.m4a`**: extracción FIEL (`_son10_extrae_fiel.py`) con high-pass suave **50 Hz** (el 110 de SON9 quitaba el thump), recorte de **165 ms CON el rebote interno del impacto (~20 ms tras el pico, la envolvente rebota de −26 a −12 dB) y la cola completa hasta fundirse con la sala** (los 110 ms de SON9 cortaban el carácter → sonaba «pista de tenis»), fade-out lineal 30 ms, pico −1.0 dBFS
- **TONO FIJO en el motor** (SON10): con la variante Original, `playbackRate` = 1.0 SIEMPRE — ni tono por velocidad ni jitter: el timbre suena TAL CUAL al archivo; la fuerza la lleva el VOLUMEN con la curva de pegada 0.48+0.52·s^0.6
- **DEFAULT del juego**: al abrir, el bote suena con la Original; las otras cuatro siguen seleccionables en Ajustes › Sonido
- **NOMBRES POR MATERIAL en Ajustes** (pensado para asignar sonidos a mesas/bolas futuras): Original (tu grabación) · Madera de torneo · Salón real (vídeo) · Metálico (modelo físico) · MDF clásico
- **7 candidatos fiels** en `assets/sfx_reales/all_candidates_fiel/` (permuta manual posible) + metadatos `scripts/sfx_son10/seleccion.json`
- QA: arnés `test_son10.mjs` **10/0** (decodificación 165 ms, tono fijo, selección por fuerza, nombres) · `test_3partidas.mjs` **23/0** · `test_son7_rescate.mjs` **38/0** · `test_son8_igualdad.mjs` **19/0** · qa_version 31/0 · qa_peso 0 fallos

*v3.11.86-SON9 y anteriores siguen disponibles en Releases.*"""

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
