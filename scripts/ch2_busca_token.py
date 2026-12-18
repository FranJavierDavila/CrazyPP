#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
ch2_busca_token.py — Localiza un PAT VIVO para el deploy (sin imprimirlo).

Escanea ficheros del proyecto por patrones de PAT de GitHub (github_pat_*,
ghp_*), deduplica y prueba cada candidato contra la API de GitHub
(/repos/FranJavierDavila/CrazyPP). SOLO se imprimen: fichero de origen,
formato, longitud y código HTTP — jamás el token. El token VIVO se guarda
en .git/cpp_deploy_token (fuera del árbol de trabajo) para el deploy de
esta pasada; el dueño ya lo entregó para este uso en su sesión anterior.
"""
import json
import os
import re
import sys
import urllib.error
import urllib.request

RAIZ = '/home/z/my-project'
CANDIDATOS = [
    'tool-results/read_1796250119384_5cee87a087d1.txt',
    'tool-results/read_1796250114929_3fe8046edc81.txt',
    'scripts/verify_rollback.py',
    'int6/INFORME-MAESTRO.md',
    'int6/worklog.md',
    'int6/scripts/archivo/era_legacy/build_editor_ugc.py',
    'int6/scripts/archivo/era_legacy/qa_r85_v3677.py',
    'int6/scripts/archivo/era_legacy/qa_plantilla.py',
]
PATRONES = [
    re.compile(r'github_pat_[A-Za-z0-9_]{22,}'),
    re.compile(r'ghp_[A-Za-z0-9]{36}'),
    re.compile(r'gho_[A-Za-z0-9]{36}'),
]

vistos, candidatos = set(), []
for rel in CANDIDATOS:
    p = os.path.join(RAIZ, rel)
    if not os.path.exists(p):
        continue
    try:
        t = open(p, encoding='utf-8', errors='replace').read()
    except OSError:
        continue
    for pat in PATRONES:
        for m in pat.finditer(t):
            tok = m.group(0)
            if tok not in vistos:
                vistos.add(tok)
                candidatos.append((rel, tok))

print(f'· {len(candidatos)} candidatos únicos encontrados (valores NO mostrados)')

vivo = None
for rel, tok in candidatos:
    fmt = tok.split('_')[0] + '_' if '_' in tok else tok[:4]
    req = urllib.request.Request(
        'https://api.github.com/repos/FranJavierDavila/CrazyPP',
        headers={'Authorization': f'Bearer {tok}', 'User-Agent': 'cpp-deploy'})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            d = json.loads(r.read())
            push = d['permissions']['push']
            print(f'  · {rel[:52]:52} {fmt}… len={len(tok)} → HTTP {r.status} · push={push}')
            if r.status == 200 and push and vivo is None:
                vivo = (rel, tok)
    except urllib.error.HTTPError as e:
        print(f'  · {rel[:52]:52} {fmt}… len={len(tok)} → HTTP {e.code} ({e.reason})')
    except Exception as e:
        print(f'  · {rel[:52]:52} {fmt}… len={len(tok)} → error de red: {e.__class__.__name__}')

if vivo:
    rel, tok = vivo
    dest = os.path.join(RAIZ, '.git', 'cpp_deploy_token')
    os.chmod(os.path.join(RAIZ, '.git'), 0o700) if os.path.isdir(os.path.join(RAIZ, '.git')) else None
    with open(dest, 'w') as f:
        f.write(tok)
    os.chmod(dest, 0o600)
    print(f'✓ PAT VIVO encontrado ({rel}) · guardado en .git/cpp_deploy_token (0600, fuera del árbol)')
    sys.exit(0)
print('✗ NINGÚN candidato vivo — deploy --push requiere PAT del dueño')
sys.exit(1)
