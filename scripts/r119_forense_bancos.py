#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
r119_forense_bancos.py — FORENSE DE CONTENIDO de los bancos de voz.
El dueño: «en inglés solo se escucha castellano» + «te has cargado audios
de varios pasos». El selector de banco es correcto por código (_voiceBank
→ banks[TLang()]), así que la sospecha es el CONTENIDO empaquetado en r114
(VOZ2): ¿los slots EN llevan las tomas EN CASTELLANO? ¿hay clips vacíos
(pasos mudos)?

Salida: comparación por MD5 y tamaño de cada clip ES vs EN, contra el banco
EN pre-VOZ2 sacado del historial git.
"""
import hashlib
import json
import subprocess
from pathlib import Path

RAIZ = Path('/home/z/my-project')
P_ES = RAIZ / 'public/assets/audio/voz_es.json'
P_EN = RAIZ / 'public/assets/audio/voz_en.json'

es = json.loads(P_ES.read_text())
en = json.loads(P_EN.read_text())


def md5(b64):
    return hashlib.md5(hashlib.sha1(b64.encode()).hexdigest().encode()).hexdigest()[:10]


claves = sorted(set(es) | set(en))
iguales, vacios, solo_es, solo_en = [], [], [], []
for k in claves:
    v_es, v_en = es.get(k), en.get(k)
    if v_es is None:
        solo_en.append(k)
        continue
    if v_en is None:
        solo_es.append(k)
        continue
    if len(v_es) < 600 or len(v_en) < 600:   # <~450 B de opus ≈ mudo
        vacios.append((k, len(v_es), len(v_en)))
    if md5(v_es) == md5(v_en):
        iguales.append((k, len(v_es)))

print(f'claves ES={len(es)} EN={len(en)} unión={len(claves)}')
print(f'\n== A · CLIPS IDÉNTICOS ES==EN (sospecha de tomas castellanas en EN): {len(iguales)}')
for k, n in iguales:
    print(f'   {k}  ({n} B)')
print(f'\n== B · CLIPS VACÍOS/MUDOS (<600 B base64): {len(vacios)}')
for k, a, b in vacios:
    print(f'   {k}  ES={a} B  EN={b} B')
print(f'\n== C · SOLO EN UN BANCO: solo_es={len(solo_es)} solo_en={len(solo_en)}')
for k in solo_es[:8]:
    print(f'   solo ES: {k}')
for k in solo_en[:8]:
    print(f'   solo EN: {k}')

# ── historia git: el banco EN pre-VOZ2 ──
log = subprocess.run(
    ['git', 'log', '--oneline', '--follow', '--', 'public/assets/audio/voz_en.json'],
    capture_output=True, text=True, cwd=RAIZ).stdout.strip().splitlines()
print(f'\n== D · HISTORIA de voz_en.json ({len(log)} commits):')
for l in log[:6]:
    print(f'   {l}')
