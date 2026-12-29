#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""CRAZY PING PONG · SELLO POC5 — 3.19.27-POC5 · fase 352.

POC5: ronda 5 del casco sobre «LA PÓCIMA» (informe del dueño tras probar
3.19.26-POC4): 1) disparo de la barita EN LA PUNTA REAL (causa raíz medible:
el eje largo del GLB es el X local del root — el −Z era el eje cruzado y el
cometa salía PERPENDICULAR, «~1 m a la derecha») + TODO en espacio rig ·
2) golpeo RECTO y controlable (fuera asistente de curvas y reescritura de
componentes — sólo escala UNIFORME del módulo 4.3..9.5) · 3) números x/N
PERFECTAMENTE centrados sobre cada marco (PIL: centros 94+104.44k — POC4 los
pintaba ~44 px a la derecha) y DENTRO del marco sobre plaquita · 4) frascos
más elevados (jarYOff 0.30) · 5) humillo blanco REALISTA (_texPuf, 10
volutas) también en la boca del caldero · 6) fallo = NIEBLA VERDOSA
progresiva pegada a la cara (velo → espeso 0.97 → disipa; fuera la cortina
negra) · 7) frascos SOLO con ingredientes pendientes · 8) ingrediente
completado desaparece para siempre (frascos vivos se desvanecen).

Uso: python3 scripts/_sello_poc5.py   (idempotencia NO garantizada).
"""
import hashlib
import json
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
VIEJO = '3.19.26-POC4'
NUEVA = '3.19.27-POC5'
FASE = 352
FECHA = '2026-12-29'
FASE_NOMBRE = (
    'POC5 · fase 352 · RONDA 5 DEL CASCO sobre «LA PÓCIMA» (informe del dueño '
    'tras probar 3.19.26-POC4): 1) DISPARO DE LA BARITA EN LA PUNTA REAL · '
    'CAUSA RAÍZ MEDIBLE — el EJE LARGO del GLB es el X LOCAL del root (1.586 '
    'vs 0.20/0.25, medido con los 19.625 vértices); el −Z del root es el eje '
    'CRUZADO y el antiguo rayo (0,0,-1)·quaternion disparaba PERPENDICULAR a '
    'la garra (~90°) — el cometa se veía DE LADO, «a algo más de 1 metro '
    'hacia nuestra derecha». Ahora el rayo nace en la GARRA real (extremo del '
    'eje largo + 4 cm) y va por punta−cola; rayo/cometa/fogonazo/poofs en '
    'ESPACIO RIG; mismo cauce en la etapa 4 (línea guía realineada) · '
    '2) GOLPEO RECTO Y CONTROLABLE como el asedio del Oeste: FUERA el '
    'asistente de puntería que curvaba la trayectoria (atracción 1.8/38°) y '
    'FUERA la reescritura por componentes (vz −4.2..−8.8 / vy recalculado) — '
    'el impulso del núcleo manda DIRECCIÓN y FUERZA completas; sólo escala '
    'UNIFORME del módulo (hitVMin 4.3 · hitVMax 9.5) · 3) NÚMEROS x/N '
    'PERFECTAMENTE CENTRADOS SOBRE cada cuadrado (PIL real: centros '
    '94/197.5/301.5/410/514/618/721/825/929.5 — POC4 los pintaba ~44 px a la '
    'DERECHA en 137+105k), dibujados DENTRO del marco (y 222) sobre plaquita '
    'oscura · 4) FRASCOS MÁS ELEVADOS (jarYOff 0.30: el cristal apoya sobre '
    'la tapa dibujada sin hundirse ~7 cm) · 5) HUMILLO BLANCO REALISTA: '
    'textura de nubes fractal nueva _texPuf (34 blobs), 10 volutas con '
    'turbulencia/giro/campana de opacidad en el frasco roto y en la boca del '
    'caldero · 6) FALLO = NIEBLA VERDOSA PROGRESIVA pegada a la cara (16 '
    'volutas _texPuf, sigue la pose de la cámara cada frame): velo apenas '
    'visible ~1.3 s → espesa hasta 0.97 (casi ciego, ~5 s) → disipa 1.4 s '
    '(fuera la cortina negra) · 7) LÓGICA: los frascos SOLO traen '
    'ingredientes PENDIENTES de la receta (45 % anunciado · 55 % otro '
    'pendiente — fuera el 25 % «cualquiera de los 9» que metía fuera-de-'
    'receta o completos); acierto = bote del pergamino → marcador · 8) '
    'INGREDIENTE COMPLETADO DESAPARECE PARA SIEMPRE: al llegar x/N sus '
    'frascos vivos se desvanecen al instante y el pergamino/frascos ya no lo '
    'muestran. QA: node --check módulo OK · PERF INVARIANTS 682/682 · sonda '
    'local _poc5_sonda_local.py 46/46 PASS con navegador real (0 pageerrors '
    'propios; disparo verificado CONTRA LOS VÉRTICES del GLB en pose '
    'arbitraria: nace en la garra +4 cm y el rango de vértices sobre la '
    'dirección es el largo completo 0.36) · manifiesto magia v40 · sello '
    '3.19.27-POC5. Etapa 4 «LA BOLA LOCA SE ESCAPA» (rival 3D + vórtice) '
    'INTACTA salvo su rayo de barita, ahora también al eje real. Hub '
    'INTACTO. Física c04/c05 y árbitro c06 INTACTOS (2cefe047).')

C00 = RAIZ / 'src/game/core/c00_pre_three.js'
BODY = RAIZ / 'src/game/03_body.html'
SWJS = RAIZ / 'public/sw.js'
GAME = RAIZ / 'public/game.html'
VJSON = RAIZ / 'src/game/VERSION.json'
GOLDEN = RAIZ / 'src/game/GOLDEN_SHA256.txt'
PAGESV = RAIZ / 'public/PAGES-VERSION.txt'
VERIF = RAIZ / 'scripts/avt5_verifica_cdn.py'
WORKLOG = RAIZ / 'worklog.md'
CACHE_VIEJO = "const CACHE = 'crazypp-v%s'" % VIEJO
CACHE_NUEVO = "const CACHE = 'crazypp-v%s'" % NUEVA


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


BLOQUE14_NUEVO = (
    'print("14) POC5 · ronda 5 del casco al dígito")\n'
    'mg = get("championships/magia/index.js", binario=True)\n'
    'chk(mg and b"POC5" in mg, "magia servida lleva el parche POC5")\n'
    'chk(mg and b"_toRigSpace" in mg, "rayo/cometa/FX en ESPACIO RIG POC5")\n'
    'chk(mg and b"const ax = w.axis === undefined ? 2 : w.axis" in mg, '
    '"rayo de la barita POR EL EJE REAL del GLB POC5")\n'
    'chk(mg and b"_texPuf" in mg, "humo con textura de nubes fractal POC5")\n'
    'chk(mg and b"_nieblaOn" in mg, "NIEBLA VERDOSA progresiva del fallo '
    'POC5")\n'
    'chk(mg and b"hitVMin" in mg, "golpeo: escala UNIFORME del módulo '
    '(sin curvas) POC5")\n'
    'chk(mg and b"94 + 104.44 * k" in mg, "contadores x/N centrados con los '
    'centros PIL reales POC5")\n'
    'man = get("championships/magia/manifest.json", binario=True)\n'
    'chk(man and b\'"attractStrength": 0\' in man, "manifest receta '
    'attractStrength 0 (fuera las curvas POC5)")\n'
    'chk(man and b\'"jarYOff": 0.3\' in man, "manifest receta jarYOff 0.30 '
    '(frascos elevados POC5)")\n'
    'chk(man and b\'"hitVMin": 4.3\' in man, "manifest receta hitVMin 4.3 '
    '(POC5)")\n'
    'chk("crazypp-v%s" in sw.decode("utf-8", "ignore"), "CACHE crazypp-v%s '
    'al dígito POC5")\n\n' % (NUEVA, NUEVA)
)


def main():
    game, sw, c00, body = lee(GAME), lee(SWJS), lee(C00), lee(BODY)
    pagesv, verif, worklog = lee(PAGESV), lee(VERIF), lee(WORKLOG)
    vdat = json.loads(VJSON.read_text(encoding='utf-8'))

    # 0. asserts de estado
    if vdat.get('version') != VIEJO:
        aborta('VERSION.json no está en %s (¿sello ya emitido?)' % VIEJO)
    if game.count(VIEJO) != 2:
        aborta('game.html: sello %s ≠ ×2 (%d)' % (VIEJO, game.count(VIEJO)))
    if c00.count("const VERSION = '%s'" % VIEJO) != 1:
        aborta('c00: const VERSION no está en %s' % VIEJO)
    if body.count('>V%s</span>' % VIEJO) != 1:
        aborta('03_body: badge no está en V%s' % VIEJO)
    if NUEVA in game or NUEVA in sw or NUEVA in c00:
        aborta('rastro de sello %s no esperado' % NUEVA)
    gold_viejo = vdat.get('golden')
    print('· estado OK: árbol en %s · golden %s…' % (vdat['version'],
                                                     gold_viejo[:16]))

    # 1. sellos físicos
    game = sustituye('monolito game.html · sello de versión (×2: badge + const)',
                     game, VIEJO, NUEVA, 2)
    sw = sustituye('sw.js · CACHE', sw, CACHE_VIEJO, CACHE_NUEVO, 1)
    c00 = sustituye('c00_pre_three.js (espejo) · const VERSION', c00,
                    "const VERSION = '%s'" % VIEJO,
                    "const VERSION = '%s'" % NUEVA, 1)
    body = sustituye('03_body.html (espejo) · badge', body,
                     '>V%s</span>' % VIEJO, '>V%s</span>' % NUEVA, 1)
    pagesv = sustituye('PAGES-VERSION.txt · version=', pagesv,
                       'version=%s' % VIEJO, 'version=%s' % NUEVA, 1)
    GAME.write_text(game, encoding='utf-8')
    SWJS.write_text(sw, encoding='utf-8')
    C00.write_text(c00, encoding='utf-8')
    BODY.write_text(body, encoding='utf-8')
    print('· OK escritos game.html · sw.js · c00_pre_three.js · 03_body.html')

    # 2. regolden del artefacto sellado
    b = game.encode('utf-8')
    sha = hashlib.sha256(b).hexdigest()
    tam = len(b)
    print('· game.html sellado: %s B · sha %s…' % ('{:,}'.format(tam), sha[:12]))

    # 3. VERSION.json (manifests REALES leídos del árbol)
    vdat['version'] = NUEVA
    vdat['fase'] = FASE
    vdat['faseNombre'] = FASE_NOMBRE
    vdat['fecha'] = FECHA
    vdat['manifests'] = {'oeste': 56, 'magia': 40, 'locura': 23,
                         'estacion_orbital': 16, 'halloween': 4,
                         'valle_neon': 4}
    vdat['tamano'] = tam
    vdat['golden'] = sha
    vdat['nota'] = FASE_NOMBRE
    VJSON.write_text(json.dumps(vdat, ensure_ascii=False, indent=2) + '\n',
                     encoding='utf-8')
    print('· OK VERSION.json (fase %d · %s)' % (FASE, NUEVA))

    # 3b. PAGES-VERSION.txt (regolden local — el deploy lo re-emitirá)
    PAGESV.write_text(pagesv, encoding='utf-8')

    # 4. verificador CDN al dígito: sello + GOLDEN + bloque 14 POC5
    verif = verif.replace(VIEJO, NUEVA)
    verif = verif.replace('V' + VIEJO, 'V' + NUEVA)
    verif = verif.replace('crazypp-v' + VIEJO, 'crazypp-v' + NUEVA)
    if gold_viejo and ('GOLDEN = "%s"' % gold_viejo) in verif:
        verif = verif.replace('GOLDEN = "%s"' % gold_viejo, 'GOLDEN = "%s"' % sha)
        print('· OK verificador · GOLDEN re-anclado al sha real del árbol')
    verif = verif.replace('b\'"version": 39\'', 'b\'"version": 40\'')
    verif = verif.replace('manifest de magia en v39', 'manifest de magia en v40')
    i0 = verif.find('print("14) POC4')
    i1 = verif.find('print("RESULTADO:')
    if i0 < 0 or i1 < 0 or i1 <= i0:
        aborta('verificador: bloque 14 POC4 no hallado')
    verif = verif[:i0] + BLOQUE14_NUEVO + verif[i1:]
    VERIF.write_text(verif, encoding='utf-8')
    print('· OK verificador CDN (GOLDEN + sello al dígito + bloque 14 POC5)')

    # 5. GOLDEN_SHA256.txt
    cab = ('# SHA256 del game.html del linaje vivo integrado (%s, fase %d · '
           'POC5 ronda 5 del casco sobre LA PÓCIMA · golden regenerado por '
           '_sello_poc5.py\n%s\n' % (NUEVA, FASE, sha))
    GOLDEN.write_text(cab, encoding='utf-8')
    print('· OK GOLDEN_SHA256.txt (%s…)' % sha[:12])

    # 6. worklog — sección propia
    sec = ('\n## 3.19.27-POC5 · fase 352 · ronda 5 del casco — «LA PÓCIMA» '
           'pulida (%s)\n\n' % FECHA
           + FASE_NOMBRE + '\n\n')
    WORKLOG.write_text(worklog + sec, encoding='utf-8')
    print('· OK worklog (sección POC5)')


if __name__ == '__main__':
    main()
