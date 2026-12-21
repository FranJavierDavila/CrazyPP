#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""CRAZY PING PONG · SELLO DE PARCHE 3.19.2-SUPCAD1 (patrón _sello_3191.py /
_flu1_sello_3190.py / _avt5_fix_sello_3182.py §195/§196 — bump_version
retirado, lección §174).

POR QUÉ ESTE SELLO (fase 329 · SUPCAD1 — norma del dueño: «los superpoderes
se mueren cuando termina una partida y no se pueden conservar para la
siguiente»): la revisión del hook FASE 41 (rules.onMatchStart →
_megaNormReset) descubrió que drena SOLO los 7 poderes de su era — los 9
posteriores (fenix/crono/oscuridad/prisma/onda/salva/ancla r26b/r33 ·
cripto r108 · bolaloca FASE 160) cruzaban vivos a la partida siguiente si el
rally final terminó con ventana armada (el contexto «on» no muere con la
partida: oscuridad son 20 s y el botón «Siguiente juego» del FIN1 rearranca
en el mismo tick). La cura SUPCAD1 añade UNA línea al hook: _poderesCortina()
(r258) tras _megaNormReset() — apaga los 15+1 con sus _xxxFin propios,
idempotente, punto único (menú, revanchas, cambio de modo, online anfitrión
e invitado, calibración, auto-revancha del 'over'). Física c04/c05 y árbitro
c06 INTACTOS (2cefe047).

Los 6 sellos físicos (c00 const VERSION · badge verBadge del monolito ·
sw.js CACHE · hub descargas sello+tag · PAGES-VERSION repo) + regolden del
artefacto + GOLDEN_SHA256.txt + VERSION.json. src/ congelada: c00 y 03_body
son los espejos de sello del patrón §193 (el resto de src/ NO se toca).
LECCIÓN §198: sello alineado en los tres sitios (VERSION.json · game.html ·
PAGES-VERSION.txt) para no disparar el auto-actualizador r126.

Uso: python3 scripts/_sello_3192.py <raiz_del_clon>
"""
import hashlib
import json
import subprocess
import sys
from datetime import date
from pathlib import Path

RAIZ = Path(sys.argv[1]) if len(sys.argv) > 1 else Path('/home/z/my-project')
ACTUAL = '3.19.1-AVT5'
NUEVA = '3.19.2-SUPCAD1'
TAG_VIEJO = 'v3191-avt5'
TAG_NUEVO = 'v3192-supcad1'
FASE = 329
FASE_NOMBRE = ('SUPCAD1 · fase 329 · LA NORMA DEL DUEÑO EN TODO EL REGISTRO '
               'DE PODERES: el hook onMatchStart (FASE 41) añadía '
               '_poderesCortina() tras _megaNormReset() — los 9 poderes '
               'posteriores a r25 (fenix/crono/oscuridad/prisma/onda/salva/'
               'ancla/bolaloca/cripto) cruzaban vivos a la partida siguiente '
               'si el rally final terminó con ventana armada (oscuridad 20 s; '
               'el «Siguiente juego» del FIN1 rearranca en el mismo tick). '
               'Punto único, idempotente; física y árbitro intocados '
               '(2cefe047)')

C00 = RAIZ / 'src/game/core/c00_pre_three.js'
BODY = RAIZ / 'src/game/03_body.html'
HUB = RAIZ / 'src/app/descargas/page.tsx'
SWJS = RAIZ / 'public/sw.js'
GAME = RAIZ / 'public/game.html'
SRC12 = RAIZ / 'src/game/core/c12_pingponggame.js'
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
    c00, body, hub, sw, game, pagesv, src12 = (lee(C00), lee(BODY), lee(HUB),
                                               lee(SWJS), lee(GAME),
                                               lee(PAGESV), lee(SRC12))
    vdat = json.loads(VJSON.read_text(encoding='utf-8'))

    # 0. el CONTENIDO que este sello sella debe estar presente: el parche
    #    SUPCAD1 en los DOS gemelos + el linaje vivo intacto (sonda FLU1 P1,
    #    guardia fase 326/328 del avatar_ik).
    MARCA = ('// SUPCAD1 · fase 329 · LA NORMA DEL DUEÑO EN TODO EL REGISTRO:')
    if MARCA not in game or MARCA not in src12:
        aborta('el monolito/src NO llevan el parche SUPCAD1 (¿sello antes del parche?)')
    if game.count('this._poderesCortina(); } catch (eCort)') != 2:
        aborta('la cortina no está enchufada en el hook (esperado: goHomeHall + SUPCAD1 = 2)')
    if '_flu1Sonda' not in game or "'stage_fps'" not in game:
        aborta('el monolito NO lleva la sonda FLU1 P1 (regresión)')
    avik = RAIZ / 'public/modules/avatar_ik.js'
    if '_RE_PIE_MESA' not in avik.read_text(encoding='utf-8'):
        aborta('avatar_ik.js no lleva el linaje fase 328 (¿clone equivocado?)')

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
    mod = RAIZ / 'scripts' / '_sello3192_modulo.js'
    mod.write_text(cuerpo, encoding='utf-8')
    r = subprocess.run(['node', '--check', str(mod)], capture_output=True, text=True)
    mod.unlink()
    if r.returncode != 0:
        aborta(f'node --check FALLA (monolito): {r.stderr[:400]}')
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
        f'SUPCAD1 fase 329: la norma del dueño en todo el registro de poderes — '
        f'el hook onMatchStart (FASE 41) añade _poderesCortina() tras '
        f'_megaNormReset() para que NINGUNA ventana viva de los 9 poderes '
        f'posteriores a r25 cruce al partido siguiente; física y árbitro '
        f'intocados (2cefe047); sello de parche para invalidar la caché SW '
        f'del casco (game.html en el SHELL) por _sello_3192.py — monolito '
        f'vivo parcheado in situ (src/ congelada)\n'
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
