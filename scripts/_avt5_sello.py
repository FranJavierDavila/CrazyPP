#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""CRAZY PING PONG · SELLO AVT5 (bump manual de la era DOBLE PISTA, patrón
_xr1_sello.py §180/§15690).

bump_version.py está RETIRADO en esta era (lección §174/r113: su paso 4
build_game.py --escribir regeneraría el monolito desde fuentes obsoletas y
DESTRUIRÍA las capas monolito-only PAL1/FLU1/CH1/SA1/AI_STYLE/SON18/AUD18/
RAY1/AVT5). Camino legítimo del integrador: parche manual de los 5 sellos
físicos + monolito in situ + regolden del artefacto (patrón _r313_regolden),
con asserts de unicidad antes de tocar y contra-verificación después.

Uso: python3 scripts/_avt5_sello.py
"""
import hashlib
import json
import sys
from datetime import date
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
ACTUAL = '3.17.0-XR1'
NUEVA = '3.18.0-AVT5'
TAG_VIEJO = 'v3170-xr1'
TAG_NUEVO = 'v3180-avt5'
FASE = 323
FASE_NOMBRE = ('AVT5 · AVATARES 3D EN TIENDA + PERFIL + CAMPEONATOS (10 GLB DEL '
               'DUEÑO · MÁQUINA DE SERIE + IA POR DEFECTO · CANDADOS CHAMP '
               'JUGADO/GANADO · CORONACIÓN · 7ª PESTAÑA MI PERFIL · CANAL NET AV3)')

C00 = RAIZ / 'src/game/core/c00_pre_three.js'
BODY = RAIZ / 'src/game/03_body.html'
HUB = RAIZ / 'src/app/descargas/page.tsx'
SWJS = RAIZ / 'public/sw.js'
GAME = RAIZ / 'public/game.html'
VJSON = RAIZ / 'src/game/VERSION.json'
GOLDEN = RAIZ / 'src/game/GOLDEN_SHA256.txt'
PAGESV = RAIZ / 'public/PAGES-VERSION.txt'


def aborta(msg):
    sys.exit('ABORTA (nada escrito): ' + msg)


def lee(p):
    return p.read_text(encoding='utf-8')


def escribe(p, t):
    p.write_text(t, encoding='utf-8')


def main():
    c00, body, hub, sw, game, pagesv = (lee(C00), lee(BODY), lee(HUB),
                                        lee(SWJS), lee(GAME), lee(PAGESV))
    vdat = json.loads(VJSON.read_text(encoding='utf-8'))

    # 1. asserts de unicidad sobre el estado actual (nada de edits a mano)
    if vdat.get('version') != ACTUAL:
        aborta(f"VERSION.json no está en {ACTUAL} (¿sello ya emitido?)")
    n_c00 = c00.count(f"const VERSION = '{ACTUAL}'")
    n_body = body.count(f'>V{ACTUAL}</span>')
    n_game = game.count(ACTUAL)
    n_sw = sw.count(f"const CACHE = 'crazypp-v{ACTUAL}'")
    n_hub_ver = hub.count(ACTUAL)
    n_hub_tag = hub.count(TAG_VIEJO)
    n_pagesv = pagesv.count(f'version={ACTUAL}')
    print(f'· sellos actuales: c00={n_c00} · badge={n_body} · monolito={n_game} · '
          f'sw.js={n_sw} · hub={n_hub_ver}×sello + {n_hub_tag}×tag · pagesv={n_pagesv}')
    if n_c00 != 1:
        aborta(f'c00 debe llevar exactamente 1 const VERSION (hay {n_c00})')
    if n_body != 1:
        aborta(f'badge debe llevar exactamente 1 V{ACTUAL} (hay {n_body})')
    if n_game != 2:
        aborta(f'el monolito debe llevar exactamente 2 menciones (hay {n_game})')
    if n_sw != 1:
        aborta(f'sw.js debe llevar exactamente 1 CACHE (hay {n_sw})')
    if n_hub_ver < 1 or n_hub_tag < 3:
        aborta(f'hub con menciones inesperadas: {n_hub_ver}×{ACTUAL}, {n_hub_tag}×{TAG_VIEJO}')
    if n_pagesv != 1:
        aborta(f'public/PAGES-VERSION.txt debe llevar 1 versión (hay {n_pagesv})')
    # re-entrante
    if f"const VERSION = '{NUEVA}'" in c00 or f'>V{NUEVA}</span>' in body \
            or f"const CACHE = 'crazypp-v{NUEVA}'" in sw:
        aborta('los sellos ya son la versión nueva (¿bump repetido?)')

    # 2. parche de los 6 sellos físicos (5 clásicos + pagesv)
    escribe(C00, c00.replace(f"const VERSION = '{ACTUAL}'", f"const VERSION = '{NUEVA}'", 1))
    escribe(BODY, body.replace(f'>V{ACTUAL}</span>', f'>V{NUEVA}</span>', 1))
    escribe(GAME, game.replace(ACTUAL, NUEVA))
    escribe(SWJS, sw.replace(f"const CACHE = 'crazypp-v{ACTUAL}'",
                             f"const CACHE = 'crazypp-v{NUEVA}'", 1))
    escribe(HUB, hub.replace(ACTUAL, NUEVA).replace(TAG_VIEJO, TAG_NUEVO))
    escribe(PAGESV, pagesv.replace(f'version={ACTUAL}', f'version={NUEVA}', 1))
    print(f'· sellos parcheados: c00 (1) · badge (1) · monolito ({n_game}) · '
          f'sw.js CACHE (1) · hub ({n_hub_ver}×{NUEVA} + {n_hub_tag}×{TAG_NUEVO}) · pagesv (1)')

    # 3. regolden del artefacto parcheado (patrón _r313_regolden)
    game_n = lee(GAME)
    sha = hashlib.sha256(game_n.encode('utf-8')).hexdigest()
    tam = len(game_n.encode('utf-8'))
    vdat['version'] = NUEVA
    vdat['fase'] = FASE
    vdat['faseNombre'] = FASE_NOMBRE
    vdat['fecha'] = date.today().isoformat()
    vdat['hub'] = TAG_NUEVO
    vdat['golden'] = sha
    vdat['tamano'] = tam
    VJSON.write_text(json.dumps(vdat, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    GOLDEN.write_text(
        f'# SHA256 del game.html que produjo esta división ({NUEVA}, fase {FASE} · '
        f'AVT5 · avatares 3D tienda/perfil/campeonatos; golden refrescado por '
        f'_avt5_sello.py (emisión del integrador al desplegar) — monolito vivo '
        f'parcheado in situ (src/ congelada, ver worklog)\n{sha}\n', encoding='utf-8')
    print(f'· regolden: {sha} ({tam:,} B) · VERSION.json {ACTUAL} → {NUEVA} '
          f'(fase {FASE}, {TAG_NUEVO}) · GOLDEN_SHA256.txt refrescado')

    # 4. contra-verificación de unicidad en el estado nuevo
    for texto, esperado, nombre in (
            (lee(C00), 1, 'c00'), (lee(BODY), 1, 'badge'),
            (lee(GAME), 2, 'monolito'), (lee(SWJS), 1, 'sw.js'),
            (lee(PAGESV), 1, 'pagesv')):
        n = texto.count(NUEVA)
        if n != esperado:
            aborta(f'post-parche: {nombre} lleva {n}×{NUEVA} (esperado {esperado})')
    if lee(GAME).count(ACTUAL) != 0:
        aborta('post-parche: el monolito conserva menciones del sello viejo')
    print('· contra-verificación de unicidad: OK (0 menciones del sello viejo)')


if __name__ == '__main__':
    main()
