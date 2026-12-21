#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""CRAZY PING PONG · SELLO DE PARCHE 3.19.0-FLU1 (patrón _avt5_fix_sello_3182.py
§195/§196 — bump_version retirado, lección §174: src/ congelada).
RE-EMISIÓN sobre 3.18.4-AVT5: durante la ronda FLU1 fase 2, la ronda AVT5
«guardia universal de mesa» (orden del dueño 20-12) entró DIRECTA en main
(085757a7) y tomó la fase 326 y el sello 3.18.4-AVT5 — colisión resuelta
hacia adelante: merge de main en w/fluidez-plan, su §198 intacto, esta
ronda pasa a §199 y fase 327, y este sello re-emite sobre SU sello.

POR QUÉ ESTE SELLO (FLU1 fase 2 · P1 de docs/PLAN-FLU1.md): el monolito lleva
la SONDA DE CADENCIA POR PRUEBA (_flu1Sonda → evento 'stage_fps' al cerrarse
la ventana testActive) — el dueño juega las pruebas en el casco y esos fps
son EL DATO que decide las palancas P2-P5. Como game.html es red-primero 8 s
no-store y con la WiFi lenta del casco el fetch cae SIEMPRE a la copia
cacheada del SW (lección §195), el CACHE nuevo (crazypp-v3.19.0-FLU1) borra
la caché vieja en activate y PRECACHEA el game.html con la sonda en install:
la sonda llega al casco INCLUSO SIN RED, y el badge V3.19.0-FLU1 deja VER
qué build corre en cada sesión de medición.

Los 6 sellos físicos (c00 const VERSION · badge verBadge del monolito ·
sw.js CACHE · hub descargas sello+tag · PAGES-VERSION repo) + regolden del
artefacto + GOLDEN_SHA256.txt. src/ congelada: c00 y 03_body son los espejos
de sello del patrón §193 (el resto de src/ NO se toca).

Uso: python3 scripts/_flu1_sello_3190.py <raiz_del_clon>
"""
import hashlib
import json
import subprocess
import sys
from datetime import date
from pathlib import Path

RAIZ = Path(sys.argv[1]) if len(sys.argv) > 1 else Path('/tmp/cpp_flu1')
ACTUAL = '3.18.4-AVT5'
NUEVA = '3.19.0-FLU1'
TAG_VIEJO = 'v3184-avt5'
TAG_NUEVO = 'v3190-flu1'
FASE = 327
FASE_NOMBRE = ('FLU1 · fase 327 · SONDA DE CADENCIA POR PRUEBA (P1 de '
               'docs/PLAN-FLU1.md): c12 _flu1Sonda mide frames/gap máx en la '
               'ventana testActive y suelta UN evento stage_fps '
               '{id,n,fpsAvg,fpsMin,ms,frames} al cerrarse (D1 + GA) — '
               'kill-switch __PP_FLU1_TUNE · sello de parche: invalida la '
               'caché SW del casco para la sesión de medición del dueño')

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

    # 1. asserts de unicidad sobre el estado actual
    if vdat.get('version') != ACTUAL:
        aborta(f"VERSION.json no está en {ACTUAL} (¿sello ya emitido?)")
    n_c00 = c00.count(f"const VERSION = '{ACTUAL}'")
    n_body = body.count(f'>V{ACTUAL}</span>')
    n_game_badge = game.count(f'>V{ACTUAL}</span>')
    n_game_const = game.count(f"const VERSION = '{ACTUAL}'")
    n_game_total = game.count(ACTUAL)
    n_sw = sw.count(f"const CACHE = 'crazypp-v{ACTUAL}'")
    n_hub_ver = hub.count(ACTUAL)
    n_hub_tag = hub.count(TAG_VIEJO)
    n_pagesv = pagesv.count(f'version={ACTUAL}')
    print(f'· sellos actuales: c00={n_c00} · badge(src)={n_body} · '
          f'monolito badge={n_game_badge} const={n_game_const} total={n_game_total} · '
          f'sw.js={n_sw} · hub={n_hub_ver}×sello + {n_hub_tag}×tag · pagesv={n_pagesv}')
    if n_c00 != 1 or n_body != 1:
        aborta(f'c00={n_c00} badge(src)={n_body} — deben ser 1 y 1')
    # monolito: badge + const = 2 (los comentarios históricos NO cuentan)
    if n_game_badge != 1 or n_game_const != 1 or n_game_total != 2:
        aborta(f'monolito: badge={n_game_badge} const={n_game_const} '
               f'total={n_game_total} — esperado 1/1/2 (badge + const)')
    if n_sw != 1:
        aborta(f'sw.js debe llevar exactamente 1 CACHE (hay {n_sw})')
    if n_hub_ver < 1 or n_hub_tag < 3:
        aborta(f'hub con menciones inesperadas: {n_hub_ver}×{ACTUAL}, {n_hub_tag}×{TAG_VIEJO}')
    if n_pagesv != 1:
        aborta(f'public/PAGES-VERSION.txt debe llevar 1 versión (hay {n_pagesv})')
    if f'crazypp-v{NUEVA}' in sw or f"VERSION = '{NUEVA}'" in game:
        aborta('los sellos ya son la versión nueva (¿bump repetido?)')
    # el parche FLU1 P1 debe estar presente (el sello sella ESE contenido)
    if '_flu1Sonda' not in game or "'stage_fps'" not in game:
        aborta('el monolito NO lleva la sonda FLU1 P1 (¿sello antes del parche?)')

    # 2. parche quirúrgico de los 6 sellos físicos
    escribe(C00, c00.replace(f"const VERSION = '{ACTUAL}'", f"const VERSION = '{NUEVA}'", 1))
    escribe(BODY, body.replace(f'>V{ACTUAL}</span>', f'>V{NUEVA}</span>', 1))
    escribe(GAME, game
            .replace(f'>V{ACTUAL}</span>', f'>V{NUEVA}</span>', 1)
            .replace(f"const VERSION = '{ACTUAL}'", f"const VERSION = '{NUEVA}'", 1))
    escribe(SWJS, sw.replace(f"const CACHE = 'crazypp-v{ACTUAL}'",
                             f"const CACHE = 'crazypp-v{NUEVA}'", 1))
    escribe(HUB, hub.replace(ACTUAL, NUEVA).replace(TAG_VIEJO, TAG_NUEVO))
    escribe(PAGESV, pagesv.replace(f'version={ACTUAL}', f'version={NUEVA}', 1))
    print(f'· sellos parcheados: c00 (1) · badge (1) · monolito badge+const (2) · '
          f'sw.js CACHE (1) · hub ({n_hub_ver}×{NUEVA} + {n_hub_tag}×{TAG_NUEVO}) · '
          f'pagesv (1)')

    # 3. node --check del módulo monolito parcheado
    game_n = lee(GAME)
    cuerpo = game_n.split('<script type="module">', 1)[1].split('</script>', 1)[0]
    mod = RAIZ / 'scripts' / '_sello3190_modulo.js'
    mod.write_text(cuerpo, encoding='utf-8')
    r = subprocess.run(['node', '--check', str(mod)], capture_output=True, text=True)
    mod.unlink()
    if r.returncode != 0:
        aborta(f'node --check FALLA: {r.stderr[:400]}')
    print(f'· node --check módulo OK ({len(cuerpo):,} B)')

    # 4. regolden del artefacto parcheado (patrón _r313_regolden)
    sha = hashlib.sha256(game_n.encode('utf-8')).hexdigest()
    tam = len(game_n.encode('utf-8'))
    vdat['version'] = NUEVA
    vdat['fase'] = FASE
    vdat['faseNombre'] = FASE_NOMBRE
    vdat['fecha'] = date.today().isoformat()
    vdat['hub'] = TAG_NUEVO
    vdat['golden'] = sha
    vdat['tamano'] = tam
    VJSON.write_text(json.dumps(vdat, ensure_ascii=False, indent=2) + '\n',
                     encoding='utf-8')
    GOLDEN.write_text(
        f'# SHA256 del game.html que produjo esta división ({NUEVA}, fase {FASE} · '
        f'FLU1 fase 2: sonda de cadencia por prueba (_flu1Sonda → stage_fps al '
        f'cerrarse la ventana testActive, P1 de docs/PLAN-FLU1.md) + sello de '
        f'parche para invalidar la caché SW del casco; re-emitido sobre '
        f'3.18.4-AVT5 (colisión de numeración con la ronda AVT5 de la guardia '
        f'universal, resuelta hacia adelante) por _flu1_sello_3190.py '
        f'(emisión del integrador) — monolito vivo parcheado in situ '
        f'(src/ congelada)\n{sha}\n',
        encoding='utf-8')
    print(f'· regolden: {sha} ({tam:,} B) · VERSION.json {ACTUAL} → {NUEVA} '
          f'(fase {FASE}, {TAG_NUEVO}) · GOLDEN_SHA256.txt refrescado')

    # 5. contra-verificación de unicidad en el estado nuevo
    for texto, esperado, nombre in (
            (lee(C00), 1, 'c00'), (lee(BODY), 1, 'badge-src'),
            (lee(SWJS), 1, 'sw.js'), (lee(PAGESV), 1, 'pagesv')):
        n = texto.count(NUEVA)
        if n != esperado:
            aborta(f'post-parche: {nombre} lleva {n}×{NUEVA} (esperado {esperado})')
    game2 = lee(GAME)
    if game2.count(NUEVA) != 2 or game2.count(ACTUAL) != 0:
        aborta(f'post-parche monolito: {game2.count(NUEVA)}×{NUEVA} / '
               f'{game2.count(ACTUAL)}×{ACTUAL} (esperado 2 / 0)')
    if f'crazypp-v{ACTUAL}' in lee(SWJS):
        aborta('post-parche: sw.js conserva el CACHE del sello viejo')
    if lee(SWJS).count('./game.html') < 1:
        aborta('post-parche: game.html debe seguir en el SHELL precacheado')
    print('· contra-verificación: OK (badge+const ×1 · CACHE nuevo · '
          'game.html en el SHELL precacheado)')


if __name__ == '__main__':
    main()
