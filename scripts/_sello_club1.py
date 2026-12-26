#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""CRAZY PING PONG · SELLO CLUB1 v2 — RE-ESTAMPADO TRAS EL REBASE (patrón _sello_club1.py).

CLUB1 · fase 338 · EL CLUB REAL DEL DUEÑO COMO ESCENARIO SOCIAL DEL HALL.

Situación: durante la ventana sin GIT_TOKEN, main avanzó a 3.19.10-MAGIA2
(otra ronda en paralelo, fase 337). El sello 3.19.10-CLUB1 quedó tomado.
Norma aplicada: el bloque que ya está en main conserva su posición y su
sello; CLUB1 toma el siguiente dígito → 3.19.11-CLUB1, fase 338.

Entradas (estado verificado del árbol rebaseado):
  · game.html     : '3.19.10-MAGIA2' ×2 (badge + const VERSION) — MAGIA2
  · sw.js         : CACHE 'crazypp-v3.19.10-MAGIA2-aaa7e' — MAGIA2
  · espejos/verificador/PAGES-VERSION/VERSION.json/GOLDEN: '3.19.10-CLUB1'
  · golden viejo CLUB1: 04cbe74a…

Uso: python3 scripts/_sello_club1.py   (idempotencia NO garantizada:
aborta si el estado no es el esperado).
"""
import hashlib
import json
import re
import sys
from pathlib import Path

RAIZ = Path('/home/z/my-project/work/CrazyPP')
VIEJA_MAGIA = '3.19.10-MAGIA2'
VIEJA_CLUB = '3.19.10-CLUB1'
NUEVA = '3.19.11-CLUB1'
TAG_NUEVO = 'v31911-club1'
FASE = 338
FECHA = '2026-12-27'
FASE_NOMBRE = ('CLUB1 · fase 338 · EL CLUB REAL DEL DUEÑO COMO ESCENARIO '
               'SOCIAL DEL HALL (CLUB.glb optimizado AAA-7: 47,9 MB → '
               '2,84 MB meshopt+KTX2; carga por createOptimizedGLTFLoader + '
               'prepareBakedArenaScene con kill-switch __PP_CLUB_TUNE; '
               'caja del hall oculta y placas interactivas reubicadas sobre '
               'el club; pantallas encendidas con canvas de la casa y '
               'orientación honesta; presets IBL+acústica «club»; '
               're-estampado tras el rebase sobre MAGIA2)')
GOLDEN_VIEJO = ('04cbe74aac524ed5304aa440d02c75336e30942e1614ffc29023d2ef8'
                'f0f5c2e')

C00 = RAIZ / 'src/game/core/c00_pre_three.js'
BODY = RAIZ / 'src/game/03_body.html'
SWJS = RAIZ / 'public/sw.js'
GAME = RAIZ / 'public/game.html'
VJSON = RAIZ / 'src/game/VERSION.json'
GOLDEN = RAIZ / 'src/game/GOLDEN_SHA256.txt'
PAGESV = RAIZ / 'public/PAGES-VERSION.txt'
VERIF = RAIZ / 'scripts/avt5_verifica_cdn.py'
WORKLOG = RAIZ / 'worklog.md'
PIZARRA = RAIZ / 'AGENTES.md'
CACHE_VIEJO = "const CACHE = 'crazypp-v3.19.10-MAGIA2-aaa7e'"
CACHE_NUEVO = "const CACHE = 'crazypp-v3.19.11-CLUB1'"


def aborta(msg):
    sys.exit('ABORTA (nada escrito): ' + msg)


def lee(p):
    return p.read_text(encoding='utf-8')


def sustituye(nombre, txt, viejo, nuevo, esperado=1):
    n = txt.count(viejo)
    if n != esperado:
        aborta('%s: %d ocurrencias de %r (esperaba %d)'
               % (nombre, n, viejo[:60], esperado))
    print('· OK %s (%d)' % (nombre, n))
    return txt.replace(viejo, nuevo)


def main():
    game, sw, c00, body = (lee(GAME), lee(SWJS), lee(C00), lee(BODY))
    pagesv, verif, worklog, pizarra = (lee(PAGESV), lee(VERIF), lee(WORKLOG),
                                       lee(PIZARRA))
    vdat = json.loads(VJSON.read_text(encoding='utf-8'))

    # 0. asserts de estado
    if vdat.get('version') != VIEJA_CLUB or vdat.get('golden') != GOLDEN_VIEJO:
        aborta('VERSION.json no está en %s con golden 04cbe74a… (¿re-estampado '
               'ya emitido?)' % VIEJA_CLUB)
    if game.count(VIEJA_MAGIA) != 2:
        aborta('game.html: sello MAGIA2 ≠ ×2 (%d)' % game.count(VIEJA_MAGIA))
    if game.count(VIEJA_CLUB) or game.count(NUEVA):
        aborta('game.html: rastro de sello CLUB1 no esperado')
    print('· estado OK: game MAGIA2 ×2 · VERSION.json %s · golden viejo %s…'
          % (vdat['version'], GOLDEN_VIEJO[:8]))

    # 1. sellos físicos: game ×2 (MAGIA2→CLUB1), sw CACHE (sufijo -aaa7e fuera)
    game = sustituye('monolito · sello de versión (×2)', game,
                     VIEJA_MAGIA, NUEVA, 2)
    sw = sustituye('sw.js · CACHE', sw, CACHE_VIEJO, CACHE_NUEVO, 1)
    c00 = sustituye('c00_pre_three.js (espejo) · const VERSION', c00,
                    "const VERSION = '%s'" % VIEJA_CLUB,
                    "const VERSION = '%s'" % NUEVA, 1)
    body = sustituye('03_body.html (espejo) · badge', body,
                     '>V%s</span>' % VIEJA_CLUB, '>V%s</span>' % NUEVA, 1)
    pagesv = sustituye('PAGES-VERSION.txt · version=', pagesv,
                       'version=%s' % VIEJA_CLUB,
                       'version=%s' % NUEVA, 1)

    # 2. regolden del artefacto sellado
    b = game.encode('utf-8')
    sha = hashlib.sha256(b).hexdigest()
    tam = len(b)
    print('· game.html sellado: %s B · sha %s…' % (f'{tam:,}', sha[:12]))

    # 3. VERSION.json
    vdat['version'] = NUEVA
    vdat['fase'] = FASE
    vdat['faseNombre'] = FASE_NOMBRE
    vdat['fecha'] = FECHA
    vdat['hub'] = TAG_NUEVO
    vdat['tamano'] = tam
    vdat['golden'] = sha
    vdat['nota'] = vdat.get('nota', '').replace(
        'CLUB1 (fase 337 ·', 'CLUB1 (fase 338 ·')
    if not vdat['nota'].startswith('CLUB1 (fase 338'):
        aborta('VERSION.json: nota CLUB1 no encontrada')

    # 4. verificador CDN al nuevo dígito (ya llevaba bloque 9 de CLUB1)
    if 'CLUB1 · escenario social' not in verif:
        aborta('verificador: bloque 9 CLUB1 no encontrado')
    n_cache = verif.count('crazypp-v' + VIEJA_CLUB)
    if n_cache < 1:
        aborta('verificador: CACHE CLUB1 viejo no encontrado')
    verif = verif.replace('crazypp-v' + VIEJA_CLUB, 'crazypp-v' + NUEVA)
    verif = verif.replace('V' + VIEJA_CLUB, 'V' + NUEVA)
    verif = verif.replace(VIEJA_CLUB, NUEVA)
    verif = verif.replace(GOLDEN_VIEJO, sha)
    if 'GOLDEN = "%s"' % sha not in verif:
        aborta('verificador: GOLDEN nuevo no quedó')

    # 5. GOLDEN_SHA256.txt (cabecera CLUB1, golden nuevo)
    if GOLDEN_VIEJO not in lee(GOLDEN):
        aborta('GOLDEN_SHA256.txt no lleva el golden viejo CLUB1')
    cab_vieja = ('# SHA256 del game.html que produjo esta división (%s, '
                 'fase 337 · CLUB1' % VIEJA_CLUB)
    cab_nueva = ('# SHA256 del game.html del linaje vivo integrado (%s, '
                 'fase 338 · CLUB1 el club real del dueño como escenario '
                 'social del Hall, re-estampado sobre el tip MAGIA2 %s tras '
                 'el rebase de w/club-social · golden regenerado por '
                 '_sello_club1.py' % (NUEVA, VIEJA_MAGIA))
    golden_txt = lee(GOLDEN)
    i = golden_txt.find('# SHA256')
    j = golden_txt.find('\n', i)
    golden_txt = cab_nueva + '\n' + golden_txt[j + 1:]
    golden_txt = golden_txt.replace(GOLDEN_VIEJO, sha)

    # 6. worklog §212 (solo la sección CLUB1 — MAGIA2 §211 intocada)
    k = worklog.find('## §212')
    if k < 0:
        aborta('worklog: sección §212 no encontrada')
    seccion = worklog[k:]
    seccion_vieja = seccion
    seccion = seccion.replace('## §212 · CLUB1 · fase 337 ·',
                              '## §212 · CLUB1 · fase 338 ·', 1)
    seccion = sustituye('worklog §212 · sello', seccion,
                        'SELLO DE PARCHE %s' % VIEJA_CLUB,
                        'SELLO DE PARCHE %s' % NUEVA, 1)
    seccion = sustituye('worklog §212 · sw CACHE', seccion,
                        'sw CACHE crazypp-v%s' % VIEJA_CLUB,
                        'sw CACHE crazypp-v%s' % NUEVA, 1)
    seccion = sustituye('worklog §212 · regolden', seccion,
                        'VERSION.json fase 337 · regolden golden 04cbe74a '
                        '(3,474,842 B)',
                        'VERSION.json fase %d · regolden golden %s (%s B)'
                        % (FASE, sha, f'{tam:,}'), 1)
    seccion = seccion.replace(
        'verificador CDN al dígito con aserciones CLUB1 (bloque 9).',
        'verificador CDN al dígito con aserciones CLUB1 (bloque 9). '
        'RE-ESTAMPADO (27-12): el tip de main avanzó a %s (otra ronda en '
        'paralelo, fase 337) durante la ventana sin GIT_TOKEN — w/club-social '
        'rebaseado sobre 1775eff (conflictos de sello resueltos por la norma: '
        'MAGIA2 conserva posición y sello, CLUB1 después — worklog §211 '
        'intacto, sección propia renumerada §203→§212) y sello re-emitido a '
        '%s, fase 338.' % (VIEJA_MAGIA, NUEVA), 1)
    if seccion == seccion_vieja:
        aborta('worklog §212: ninguna sustitución aplicada')
    worklog = worklog[:k] + seccion

    # 7. pizarra AGENTES.md (fila + cierre de ronda)
    pizarra = sustituye(
        'pizarra · fila CLUB1',
        pizarra,
        '| Escenario social: CLUB del dueño como arena del Hall '
        '(CLUB1 · fase 337) | w/club-social | zcode-club | trabajando |',
        '| Escenario social: CLUB del dueño como arena del Hall '
        '(CLUB1 · fase 338) | w/club-social | zcode-club | PR abierto |', 1)
    pizarra = sustituye(
        'pizarra · cierre CLUB1 · sello',
        pizarra,
        '%s (fase 337, _sello_club1.py, patrón _sello_gana1.py): c00 +'
        % VIEJA_CLUB,
        '%s (fase 338, _sello_club1.py v2 tras el rebase sobre el tip MAGIA2 '
        '1775eff — conflicto de sello/fase resuelto por la norma: MAGIA2 '
        'conserva 3.19.10, CLUB1 toma el siguiente dígito): c00 +'
        % NUEVA, 1)
    pizarra = sustituye('pizarra · cierre CLUB1 · sw CACHE', pizarra,
                        'sw CACHE crazypp-v%s' % VIEJA_CLUB,
                        'sw CACHE crazypp-v%s' % NUEVA, 1)
    pizarra = sustituye('pizarra · cierre CLUB1 · regolden', pizarra,
                        'VERSION.json fase 337 + regolden golden 04cbe74a '
                        '(3,474,842 B)',
                        'VERSION.json fase %d + regolden golden %s (%s B)'
                        % (FASE, sha, f'{tam:,}'), 1)

    # 8. escritura ÚNICA al final
    for p, t in ((VERIF, verif), (GAME, game), (SWJS, sw), (C00, c00),
                 (BODY, body), (PAGESV, pagesv), (GOLDEN, golden_txt),
                 (WORKLOG, worklog), (PIZARRA, pizarra)):
        p.write_text(t, encoding='utf-8')
    VJSON.write_text(json.dumps(vdat, ensure_ascii=False, indent=2) + '\n',
                     encoding='utf-8')

    # 9. contra-verificación
    g2 = lee(GAME)
    assert g2.count(NUEVA) == 2, 'sello nuevo no quedó ×2 en el monolito'
    assert g2.count(VIEJA_MAGIA) == 0, 'quedó sello MAGIA2 en el monolito'
    assert CACHE_NUEVO in lee(SWJS), 'CACHE nuevo no quedó en sw.js'
    c2 = lee(C00)
    assert "const VERSION = '%s'" % NUEVA in c2
    assert '>V%s</span>' % NUEVA in lee(BODY)
    assert 'version=%s' % NUEVA in lee(PAGESV)
    v2 = json.loads(VJSON.read_text(encoding='utf-8'))
    assert v2['golden'] == sha and v2['version'] == NUEVA and v2['fase'] == FASE
    assert sha in lee(GOLDEN), 'golden no quedó en GOLDEN_SHA256.txt'
    v3 = lee(VERIF)
    assert 'crazypp-v' + NUEVA in v3 and sha in v3
    assert v3.count('3.19.10-') == 0, 'quedan sellos viejos en el verificador'
    w2 = lee(WORKLOG)
    assert w2.count('SELLO DE PARCHE %s' % NUEVA) == 1
    assert w2.count('fase 337') >= 1 and '## §211' not in w2[:100000]
    p2 = lee(PIZARRA)
    assert NUEVA in p2 and 'PR abierto' in p2
    print('SELLO %s emitido · golden %s… (%s B) · sw %s'
          % (NUEVA, sha[:12], f'{tam:,}', 'crazypp-v' + NUEVA))


if __name__ == '__main__':
    main()
