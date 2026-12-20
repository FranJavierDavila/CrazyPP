#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""CRAZY PING PONG · SELLO DE PARCHE 3.18.1-AVT5 (patrón _avt5_sello.py §193 /
_xr1_sello.py §180 — bump_version retirado, lección §174: src/ congelada).

POR QUÉ ESTE SELLO (informe del dueño 20-12: «seguimos con el problema de que
al entrar en jugar la imagen se congela y nos saca fuera»): el FIX de fase 324
está en producción (CDN al dígito, golden 380ed12b) y TODA la batería emulada
pasa limpio (2D · VR fake · cartela real · CPU ×6) — la única explicación
consistente es que el casco sigue sirviendo el game.html VIEJO de su caché
SW: game.html es red-primero con límite 8 s y NO-STORE, así que con una red
lenta (>0.4 MB/s para 3.3 MB) el fetch no llega y cae SIEMPRE a la copia
cacheada VIEJA — y como el CACHE del SW no cambió, esa copia vieja jamás se
renueva. El badge además es idéntico (V3.18.0-AVT5) en ambas builds: el dueño
no puede distinguir qué build corre. CURA DETERMINISTA: sello de parche
3.18.1-AVT5 — el CACHE nuevo (crazypp-v3.18.1-AVT5) borra la caché vieja en
activate y PRECACHEA el game.html ARREGLADO en el install (SHELL): el fix
llega al casco INCLUSO con la red muerta, y el badge V3.18.1-AVT5 deja VER
qué build corre.

Los 6 sellos físicos (c00 const VERSION · badge verBadge del monolito ·
sw.js CACHE · hub descargas sello+tag · PAGES-VERSION repo) + regolden.
El comentario histórico del fix (game.html «Rotura del dueño (3.18.0-AVT5…)»)
NO se toca: la rotura FUE en 3.18.0 — por eso el parche es quirúrgico (badge
y const VERSION exactos) y no un replace global.

Uso: python3 scripts/_avt5_fix_sello_3181.py
"""
import hashlib
import json
import subprocess
import sys
from datetime import date
from pathlib import Path

RAIZ = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parent.parent
ACTUAL = '3.18.0-AVT5'
NUEVA = '3.18.1-AVT5'
TAG_VIEJO = 'v3180-avt5'
TAG_NUEVO = 'v3181-avt5'
FASE = 324
FASE_NOMBRE = ('AVT5 · FIX «al entrar en jugar se bloquea y sale a la web '
               'principal» (los 7 helpers del espec que faltaban · _av3Libre '
               'GANADO=gratis) — sello de parche: invalida la caché SW del '
               'casco y precachea el game.html arreglado')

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
    if n_game_badge != 1 or n_game_const != 1 or n_game_total != 3:
        aborta(f'monolito: badge={n_game_badge} const={n_game_const} '
               f'total={n_game_total} — esperado 1/1/3 (badge + const + '
               f'comentario histórico del fix, que NO se toca)')
    if n_sw != 1:
        aborta(f'sw.js debe llevar exactamente 1 CACHE (hay {n_sw})')
    if n_hub_ver < 1 or n_hub_tag < 3:
        aborta(f'hub con menciones inesperadas: {n_hub_ver}×{ACTUAL}, {n_hub_tag}×{TAG_VIEJO}')
    if n_pagesv != 1:
        aborta(f'public/PAGES-VERSION.txt debe llevar 1 versión (hay {n_pagesv})')
    if f'crazypp-v{NUEVA}' in sw or f"VERSION = '{NUEVA}'" in game:
        aborta('los sellos ya son la versión nueva (¿bump repetido?)')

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
    print(f'· sellos parcheados: c00 (1) · badge (1) · monolito badge+const (2, '
          f'comentario histórico intacto) · sw.js CACHE (1) · hub '
          f'({n_hub_ver}×{NUEVA} + {n_hub_tag}×{TAG_NUEVO}) · pagesv (1)')

    # 3. node --check del módulo monolito parcheado
    game_n = lee(GAME)
    cuerpo = game_n.split('<script type="module">', 1)[1].split('</script>', 1)[0]
    mod = RAIZ / 'scripts' / '_sello3181_modulo.js'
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
        f'FIX jugar (7 helpers AVT5) + sello de parche para invalidar la caché '
        f'SW del casco; golden refrescado por _avt5_fix_sello_3181.py (emisión '
        f'del integrador) — monolito vivo parcheado in situ (src/ congelada)\n{sha}\n',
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
    if game2.count(NUEVA) != 2 or game2.count(ACTUAL) != 1:
        aborta(f'post-parche monolito: {game2.count(NUEVA)}×{NUEVA} / '
               f'{game2.count(ACTUAL)}×{ACTUAL} (esperado 2 / 1 comentario histórico)')
    if f'crazypp-v{ACTUAL}' in lee(SWJS):
        aborta('post-parche: sw.js conserva el CACHE del sello viejo')
    if lee(SWJS).count('./game.html') < 1:
        aborta('post-parche: game.html debe seguir en el SHELL precacheado')
    print('· contra-verificación: OK (badge+const ×1 · comentario histórico '
          '×1 · CACHE nuevo · game.html en el SHELL)')


if __name__ == '__main__':
    main()
