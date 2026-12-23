#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""CRAZY PING PONG · SELLO GANA1 (bump manual de la era DOBLE PISTA, patrón
_sello_f335.py §180/§15690).

bump_version.py está RETIRADO en esta era (lección §174/r113: su paso 4
build_game.py --escribir regeneraría el monolito desde fuentes obsoletas y
DESTRUIRÍA las capas monolito-only PAL1/FLU1/CH1/…/F335/GANA1). Camino
legítimo del integrador: parche manual de los sellos físicos + regolden
del artefacto, con asserts de unicidad antes de tocar y contra-verificación
después.

GANA1 · fase 336 · SECCIÓN GANANCIAS EN LA TIENDA + TOPE DIARIO ACTIVO
(desbloqueadores permanente y temporal — spec cerrada del dueño; TODO
converge en topeActivo() = base 400 + Σ permanentes + Σ vigentes).

Uso: python3 scripts/_sello_gana1.py
"""
import hashlib
import json
import re
import sys
from datetime import date
from pathlib import Path

RAIZ = Path('/tmp/cpp_fix')
ACTUAL = '3.19.8-F335'
NUEVA = '3.19.9-GANA1'
TAG_NUEVO = 'v3199-gana1'
FASE = 336
FASE_NOMBRE = ('GANA1 · fase 336 · SECCIÓN GANANCIAS EN LA TIENDA '
               '(desbloqueadores de ganancias: permanente + potenciador '
               'temporal; tope diario ACTIVO derivado — topeActivo() = '
               'base 400 + Σ permanentes + Σ potenciadores vigentes)')

C00 = RAIZ / 'src/game/core/c00_pre_three.js'
BODY = RAIZ / 'src/game/03_body.html'
SWJS = RAIZ / 'public/sw.js'
GAME = RAIZ / 'public/game.html'
VJSON = RAIZ / 'src/game/VERSION.json'
GOLDEN = RAIZ / 'src/game/GOLDEN_SHA256.txt'
PAGESV = RAIZ / 'public/PAGES-VERSION.txt'
VERIF = RAIZ / 'scripts/avt5_verifica_cdn.py'
CACHE_VIEJO = "const CACHE = 'crazypp-v3.19.8-F335-voz2'"
CACHE_NUEVO = "const CACHE = 'crazypp-v3.19.9-GANA1'"

NOTA_GANA1 = (
    'GANA1 (fase 336 · encargo del dueño: sección GANANCIAS de la tienda '
    'con las DOS variantes del desbloqueador): (1) TABLA c02 '
    'DESBLOQUEADORES_GANANCIAS data-driven (una fila = un producto): '
    'gan_perma permanente +200/día (1200), gan_pot7 potenciador +300/día '
    'por 7 días (600), gan_techo a VISTA (futuro:true, próximamente). '
    '(2) GameStats: estado desbloqueos {perm, boosts{fin YYYY-MM-DD}}, '
    'purga de caducados al iniciar sesión y en la rueda diaria de cobra() '
    '(las monedas ya ganadas jamás se tocan), y topeActivo() DERIVADO — '
    'cobra() recorta contra él (sigue siendo el ÚNICO punto de cobro), '
    'ecoHoy() expone tope/base/extra y TODOS los contadores lo ven al '
    'instante (ECONOMÍA, tiles hoy X/N, aviso FIN, megáfono). (3) TIENDA: '
    'montadas.gana → sub-cartela GANANCIAS (cabecera con el estado del día '
    '+ chip TOPE DIARIO pintado; tarjetas anchas con efecto real, tipo y '
    'caducidad honesta); entradas: el hit RECARGAR MONEDAS abre la sección '
    'y la CTA nueva de MI PERFIL › ECONOMÍA (con desglose del tope). '
    '(4) Compra por el cauce r85 íntegro (modal, FX de vuelo, '
    '_compraConcreta) + _gananciaAplica (perm o boost; re-compra = '
    'EXTENSIÓN desde hoy, no apila). ARNÉS gana1_arnes.mjs 23/0 (piezas '
    'reales del monolito) + SONDA probe_gana1.py 18/18 en vivo (compra '
    'real con FX, tope 400→600→900, fin=HOY+7, CTA, RECARGAR, 0 '
    'pageerrors). Golden re-estampado (patrón _r313).')


def aborta(msg):
    sys.exit('ABORTA (nada escrito): ' + msg)


def lee(p):
    return p.read_text(encoding='utf-8')


def escribe(p, t):
    p.write_text(t, encoding='utf-8')


def sustituye_una(nombre, txt, viejo, nuevo, esperado=1):
    n = txt.count(viejo)
    if n != esperado:
        aborta('%s: %d ocurrencias (esperaba %d)' % (nombre, n, esperado))
    print('· OK %s (%d)' % (nombre, n))
    return txt.replace(viejo, nuevo)


def main():
    c00, body, sw, game, pagesv, verif = (lee(C00), lee(BODY), lee(SWJS),
                                          lee(GAME), lee(PAGESV),
                                          lee(VERIF))
    vdat = json.loads(VJSON.read_text(encoding='utf-8'))
    sha_viejo = vdat.get('golden', '')

    # 1. asserts sobre el estado actual (nada de edits a mano)
    if vdat.get('version') != ACTUAL:
        aborta('VERSION.json no está en %s (¿sello ya emitido?)' % ACTUAL)
    print('· sellos actuales: game=%d · sw=%d · pagesv=%d'
          % (game.count(ACTUAL), sw.count(ACTUAL), pagesv.count(ACTUAL)))

    # 2. parche de sellos físicos (re-entrante: si el monolito ya está
    #    sellado por una ejecución anterior abortada, sigue sin tocarlo)
    if game.count(NUEVA) == 2 and game.count(ACTUAL) == 0:
        print('· monolito ya sellado (re-entrada idempotente)')
    else:
        game = sustituye_una('monolito · sello de versión', game,
                             ACTUAL, NUEVA, esperado=2)
    sw = sustituye_una('sw.js · CACHE', sw, CACHE_VIEJO, CACHE_NUEVO, 1)
    c00 = sustituye_una('c00_pre_three.js (espejo) · const VERSION', c00,
                        "const VERSION = '%s'" % ACTUAL,
                        "const VERSION = '%s'" % NUEVA, 1)
    body = sustituye_una('03_body.html (espejo) · badge', body,
                         '>V%s</span>' % ACTUAL, '>V%s</span>' % NUEVA, 1)
    pagesv = sustituye_una('PAGES-VERSION.txt · version=', pagesv,
                           'version=%s' % ACTUAL, 'version=%s' % NUEVA, 1)

    # 3. regolden del artefacto sellado (el sha se calcula sobre el HTML
    #    YA sellado; la escritura del monolito va al final, con todo)
    b = game.encode('utf-8')
    sha = hashlib.sha256(b).hexdigest()
    tam = len(b)
    print('· game.html sellado: %s B · sha %s…' % (f'{tam:,}', sha[:12]))

    vdat['version'] = NUEVA
    vdat['fase'] = FASE
    vdat['faseNombre'] = FASE_NOMBRE
    vdat['fecha'] = date.today().isoformat()
    vdat['hub'] = TAG_NUEVO
    vdat['tamano'] = tam
    vdat['golden'] = sha
    vdat['nota'] = NOTA_GANA1

    # 4. verificador CDN al nuevo dígito + aserciones GANA1
    #    (orden IMPORTANTE: primero los compuestos, al final el global)
    n_cache = verif.count('crazypp-v3.19.8-F335-voz2')
    if n_cache < 1:
        aborta('verificador: CACHE viejo no encontrado')
    verif = verif.replace('crazypp-v3.19.8-F335-voz2', 'crazypp-v' + NUEVA)
    n_badge = verif.count('V3.19.8-F335')
    if n_badge < 1:
        aborta('verificador: badge portada no encontrado')
    verif = verif.replace('V3.19.8-F335', 'V' + NUEVA)
    n_resto = verif.count(ACTUAL)
    print('· verificador: sellos restantes a actualizar = %d' % n_resto)
    verif = verif.replace(ACTUAL, NUEVA)
    m = re.search(r'GOLDEN = "([0-9a-f]{64})"', verif)
    if not m or m.group(1) != sha_viejo:
        aborta('verificador: GOLDEN no casó con VERSION.json')
    verif = verif.replace(sha_viejo, sha)
    verif = verif.replace(
        ' 7) VOZ del rival: cableado risa/enfado en los 3 champs + assets al byte',
        ' 7) VOZ del rival: cableado risa/enfado en los 3 champs + assets al byte\n'
        ' 8) GANA1: sección GANANCIAS + topeActivo() servidos al dígito')
    marc_result = ('print("RESULTADO:", "CDN TODO OK (%s)" if ok else '
                   '"CON FALLOS")' % NUEVA)
    bloque_gana = (
        'print("8) GANA1 · economía de ganancias")\n'
        'chk("const DESBLOQUEADORES_GANANCIAS = [" in g_html,\n'
        '    "tabla DESBLOQUEADORES_GANANCIAS en c02 (data-driven)")\n'
        'chk("topeActivo()" in g_html, "topeActivo() en GameStats (el único número)")\n'
        'chk("this.topeActivo() - (E.total | 0)" in g_html,\n'
        '    "cobra() recorta contra el tope ACTIVO")\n'
        'chk("this._ganPurgaBoosts(hoy)" in g_html,\n'
        '    "la rueda diaria de cobra() purga potenciadores caducados")\n'
        'chk("gana: \'ganancia\'" in g_html,\n'
        '    "la sección GANANCIAS está montada en la tienda")\n'
        'chk("tienda_t_gana:" in g_html, "i18n ES del título GANANCIAS")\n'
        'chk("gan_compra_ok:" in g_html, "i18n del mensaje de compra")\n'
        'chk("desbloqueos: { perm: [], boosts: [] }" in g_html,\n'
        '    "estado de desbloqueos en GameStats")\n'
        'chk("_gananciaAplica(def)" in g_html,\n'
        '    "_gananciaAplica aplica el desbloqueador comprado")\n'
        'chk("tienda_gana" in g_html, "la página tienda_gana está cableada")\n\n'
        + marc_result)
    if marc_result not in verif:
        aborta('verificador: línea RESULTADO no encontrada ya sellada')
    verif = verif.replace(marc_result, bloque_gana)

    # 5. escritura ÚNICA al final (nada a medias: o todo o nada)
    escribe(VERIF, verif)
    escribe(GAME, game)
    escribe(SWJS, sw)
    escribe(C00, c00)
    escribe(BODY, body)
    escribe(PAGESV, pagesv)
    escribe(VJSON, json.dumps(vdat, ensure_ascii=False, indent=2) + '\n')

    g = lee(GOLDEN)
    if sha_viejo not in g:
        aborta('GOLDEN_SHA256.txt no lleva el golden viejo')
    g = g.replace(sha_viejo, sha)
    g = g.replace('_sello_f335.py', '_sello_gana1.py')
    g = g.replace(
        '(3.19.8-F335, fase 335 · F335 · salas de campeonato + voz completa '
        'del rival + arranque sin crash; golden refrescado',
        '(' + NUEVA + ', fase 336 · GANA1 · sección GANANCIAS en la tienda '
        '(desbloqueadores permanente + temporal) + tope diario ACTIVO '
        'derivado; golden refrescado')
    escribe(GOLDEN, g)

    # 6. contra-verificación (nada de estados a medias)
    assert lee(GAME).count(NUEVA) == 2, 'sello nuevo no quedó ×2 en el monolito'
    assert CACHE_NUEVO in lee(SWJS), 'CACHE nuevo no quedó en sw.js'
    v2 = json.loads(VJSON.read_text(encoding='utf-8'))
    assert v2['golden'] == sha and v2['version'] == NUEVA
    assert sha in lee(GOLDEN), 'golden no quedó en GOLDEN_SHA256.txt'
    v3 = lee(VERIF)
    assert 'GANA1 · economía' in v3, 'aserciones GANA1 no quedaron'
    assert ('crazypp-v' + NUEVA) in v3, 'CACHE no quedó en verificador'
    assert sha in v3, 'golden nuevo no quedó en verificador'
    assert v3.count(ACTUAL) == 0, 'quedan sellos viejos en el verificador'
    print('SELLO %s emitido · golden %s… (%s B) · sw %s'
          % (NUEVA, sha[:12], f'{tam:,}', 'crazypp-v' + NUEVA))


if __name__ == '__main__':
    main()
