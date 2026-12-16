#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""limpia_releases.py — SON14 · fase 303 · LIMPIEZA DE RELEASES ANTIGUOS
(petición del dueño: «si te quedas sin espacio haz limpieza de todas las
releases salvo las de esta week»). Borra cada release creado ANTES del
lunes de la semana en curso (00:00 UTC); conserva todos los de esta semana.
Los tags de git se quedan (poco peso, referencias de historia intactas).
"""
import datetime as dt
import os
import sys

import requests

TOK = os.environ['GIT_TOKEN']
API = 'https://api.github.com/repos/FranJavierDavila/CrazyPP'
H = {'Authorization': f'Bearer {TOK}', 'Accept': 'application/vnd.github+json'}

# lunes de esta semana (UTC)
HOY = dt.datetime.now(dt.timezone.utc)
LUNES = (HOY - dt.timedelta(days=HOY.weekday())).replace(
    hour=0, minute=0, second=0, microsecond=0)
print(f'· límite: conservar releases creados desde {LUNES.isoformat()} '
      '(lunes de esta semana)')


def todas():
    out, pag = [], 1
    while True:
        r = requests.get(f'{API}/releases', headers=H, timeout=(15, 60),
                         params={'per_page': 100, 'page': pag})
        r.raise_for_status()
        lote = r.json()
        out += lote
        if len(lote) < 100:
            return out
        pag += 1


rels = todas()
print(f'· total releases: {len(rels)}')
viejos = [r for r in rels if dt.datetime.fromisoformat(
    r['created_at'].replace('Z', '+00:00')) < LUNES]
print(f'· a borrar (anteriores a esta semana): {len(viejos)}')
for r in viejos:
    rr = requests.delete(f"{API}/releases/{r['id']}", headers=H,
                         timeout=(15, 60))
    estado = '✓' if rr.status_code in (204, 404) else f'✗ {rr.status_code}'
    print(f'  {estado} {r["tag_name"]} ({r["created_at"][:10]})')
    if rr.status_code not in (204, 404):
        sys.exit(f'ABORTA: no se pudo borrar {r["tag_name"]}')
quedan = sorted((r['tag_name'], r['created_at'][:10]) for r in rels
                if r not in viejos)
print(f'· quedan {len(quedan)} releases de esta semana:')
for t, f in quedan:
    print(f'  · {t} ({f})')
