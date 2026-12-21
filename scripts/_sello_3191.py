#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""CRAZY PING PONG · SELLO DE PARCHE 3.19.1-AVT5 (patrón _flu1_sello_3190.py /
_avt5_fix_sello_3182.py §195/§196 — bump_version retirado, lección §174).

POR QUÉ ESTE SELLO (fase 328 · bug grave del dueño 21-12: «los rivales
aparecen más alejados de la mesa, golpean la bola desde lejos y no existe
contacto real entre pala y bola»): la fase 325 clavó la raíz del avatar a
0.85 m del borde (CUERPO_MARGEN_MESA_M) en TODOS los caminos y la fase 326
añadió una guardia cuyo empuje nunca llegó a disparar (profundidad medida
contra el borde LEJANO) — la cadera dejó de seguir a la pala y el gap
mano↔pala llegó a 0.70 m en rally y 0.86 m en el espejo (probe_contacto_329,
baseline medido). La fase 329 revierte el margen duro, restaura la persecución de
alcance, clampar los PIES del mocap hueso a hueso en la guardia (medición de
profundidad corregida: depthIn = halfLength − side·(z − cZS)), exime
shoulder/clav de la familia torso (son del brazo) y vuelve el VR-track al
mild 0.34. modules/avatar_ik.js está en el SHELL precacheado del SW: el
CACHE nuevo (crazypp-v3.19.1-AVT5) borra la caché vieja en activate y
precachea el módulo ARREGLADO — llega al casco incluso sin red (lección
§195). Física c04/c05 intocada (2cefe047) — el golpe bola-pala, la ecuación
compartida y el árbitro no cambian ni un byte.

Los 6 sellos físicos (c00 const VERSION · badge verBadge del monolito ·
sw.js CACHE · hub descargas sello+tag · PAGES-VERSION repo) + regolden del
artefacto + GOLDEN_SHA256.txt. src/ congelada: c00 y 03_body son los espejos
de sello del patrón §193 (el resto de src/ NO se toca).

Uso: python3 scripts/_sello_3191.py <raiz_del_clon>
"""
import hashlib
import json
import subprocess
import sys
from datetime import date
from pathlib import Path

RAIZ = Path(sys.argv[1]) if len(sys.argv) > 1 else Path('/tmp/cpp_flu1')
ACTUAL = '3.19.0-FLU1'
NUEVA = '3.19.1-AVT5'
TAG_VIEJO = 'v3190-flu1'
TAG_NUEVO = 'v3191-avt5'
FASE = 328
FASE_NOMBRE = ('AVT5 · fase 328 · CONTACTO REAL DEL RIVAL (bug grave del '
               'dueño 21-12: rivales lejos de la mesa + pala sin contacto '
               'visual): avatar_ik revierte el margen duro 0.85 de fase 325 '
               'y la persecución de alcance vuelve a ACERCAR la cadera a la '
               'pala en todos los caminos (VR-track mild 0.34); la regla del '
               'dueño «ningún pie bajo la losa» se sostiene ahora con CLAMP '
               'DE PIES hueso a hueso en la guardia universal (corrección '
               'stateless post-mocap, profundidad medida desde el borde '
               'PROPIO — el empuje de raíz de fase 326 jamás disparó: medía '
               'contra el borde lejano); hombros/clavículas eximidos de la '
               'familia torso (son del brazo). Física c04/c05 y árbitro '
               'intactos (2cefe047) · sello de parche para llevar el módulo '
               'arreglado al casco (avatar_ik en el SHELL del SW)')

C00 = RAIZ / 'src/game/core/c00_pre_three.js'
BODY = RAIZ / 'src/game/03_body.html'
HUB = RAIZ / 'src/app/descargas/page.tsx'
SWJS = RAIZ / 'public/sw.js'
GAME = RAIZ / 'public/game.html'
VJSON = RAIZ / 'src/game/VERSION.json'
GOLDEN = RAIZ / 'src/game/GOLDEN_SHA256.txt'
PAGESV = RAIZ / 'public/PAGES-VERSION.txt'
AVIK = RAIZ / 'public/modules/avatar_ik.js'


def aborta(msg):
    sys.exit('ABORTA (nada escrito): ' + msg)


def lee(p):
    return p.read_text(encoding='utf-8')


def escribe(p, t):
    p.write_text(t, encoding='utf-8')


def main():
    c00, body, hub, sw, game, pagesv = (lee(C00), lee(BODY), lee(HUB),
                                        lee(SWJS), lee(GAME), lee(PAGESV))
    avik = lee(AVIK)
    vdat = json.loads(VJSON.read_text(encoding='utf-8'))

    # 0. el CONTENIDO que este sello sella debe estar presente: el módulo
    #    corregido fase 329 (clamp de pies + suelos restaurados) y la sonda
    #    FLU1 P1 intacta en el monolito.
    if '_RE_PIE_MESA' not in avik or '__piesBones' not in avik:
        aborta('avatar_ik.js NO lleva el fix fase 329 (¿sello antes del parche?)')
    if 'CUERPO_MARGEN_MESA_M = 0.85' in avik:
        aborta('avatar_ik.js conserva el margen duro 0.85 (parche no aplicado)')
    if '_flu1Sonda' not in game or "'stage_fps'" not in game:
        aborta('el monolito NO lleva la sonda FLU1 P1 (regresión)')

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
    if './modules/avatar_ik.js' not in sw:
        aborta('sw.js no precachea modules/avatar_ik.js (el fix no llegaría al casco)')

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

    # 3. node --check del módulo monolito parcheado + del módulo avatar_ik
    game_n = lee(GAME)
    cuerpo = game_n.split('<script type="module">', 1)[1].split('</script>', 1)[0]
    mod = RAIZ / 'scripts' / '_sello3191_modulo.js'
    mod.write_text(cuerpo, encoding='utf-8')
    r = subprocess.run(['node', '--check', str(mod)], capture_output=True, text=True)
    mod.unlink()
    if r.returncode != 0:
        aborta(f'node --check FALLA (monolito): {r.stderr[:400]}')
    print(f'· node --check módulo OK ({len(cuerpo):,} B)')
    mod2 = RAIZ / 'scripts' / '_sello3191_avik.mjs'
    mod2.write_text(lee(AVIK), encoding='utf-8')
    r2 = subprocess.run(['node', '--check', str(mod2)], capture_output=True, text=True)
    mod2.unlink()
    if r2.returncode != 0:
        aborta(f'node --check FALLA (avatar_ik): {r2.stderr[:400]}')
    print('· node --check avatar_ik OK')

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
        f'AVT5 fase 328: contacto real del rival — reversión del margen duro '
        f'0.85 (fase 325), persecución de alcance restaurada, clamp de PIES '
        f'en la guardia universal (profundidad corregida) y VR-track mild '
        f'0.34; física y árbitro intocados (2cefe047); sello de parche para '
        f'invalidar la caché SW del casco (avatar_ik en el SHELL) por '
        f'_sello_3191.py — monolito vivo parcheado in situ (src/ congelada)\n'
        f'{sha}\n',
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
