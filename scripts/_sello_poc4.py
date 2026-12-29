#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""CRAZY PING PONG · SELLO POC4 — 3.19.26-POC4 · fase 351.

POC4: ronda 4 del casco sobre «LA PÓCIMA» (informe del dueño tras probar
3.19.25-POC3) — «Debemos dejar la etapa 2 solucionada y correcta de una vez
por todas»: 1) wizard SOBRE LA PARED DEL FONDO (mockup) · 2) sin crono
duplicado (reloj único sobre la receta) · 3) números x/N bajados y
centrados · 4) varita SIEMPRE en la mano libre (_wandSync · recolocación al
cambiar la pala · gatillo por 2 espacios) · 5) lógica del pergamino exacta
(acierto = humillo blanco pequeño + ingrediente al caldero con puff blanco;
fallo = cortina negra 5 s) · 6) golpeo como el asedio del Oeste (el impulso
del núcleo manda) + asistente de puntería fuerte · 8) SIN muros invisibles
(ball.ignoreWalls · frascos laterales x ±3.5 alcanzables · sin rebote de
mesita en la columna del frasco · jarR 0.42).

Uso: python3 scripts/_sello_poc4.py   (idempotencia NO garantizada).
"""
import hashlib
import json
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
VIEJO = '3.19.25-POC3'
NUEVA = '3.19.26-POC4'
FASE = 351
FECHA = '2026-12-29'
FASE_NOMBRE = (
    'POC4 · fase 351 · RONDA 4 DEL CASCO sobre «LA PÓCIMA» (informe del dueño '
    'tras probar 3.19.25-POC3) — «dejar la etapa 2 solucionada de una vez por '
    'todas»: 1) WIZARD SOBRE LA PARED DEL FONDO (mockup): sprite montado EN '
    'el mural (z −7.42, 1.73×1.9 m) con el icono del ingrediente en SU '
    'pergamino; recetario a y 2.42 para no taparle la cabeza · 2) SIN CRONO '
    'DUPLICADO: fuera la píldora de POC3 — reloj ÚNICO sobre la receta '
    '(píldora 320 px, dígitos 54 px, pulso rojo en los 20 s) · 3) NÚMEROS '
    'x/N BAJADOS y CENTRADOS: banda limpia del pergamino medida con PIL '
    '(canvas y 147..176, centros de marco 137+105k) — antes quedaban sobre '
    'el borde rasgado (cortados) y desplazados a la izquierda · 4) VARITA '
    'SIEMPRE EN LA MANO LIBRE: _wandSync por frame — al CAMBIAR LA PALA DE '
    'MANO la barita se recoloca a la otra mano al instante (antes se quedaba '
    'con la pala y la otra mano vacía), reintento espaciado si el GLB/XR '
    'llegan tarde y gatillo por DOS espacios (targetRay+grip) además de '
    'serveTrigger · 5) LÓGICA DEL PERGAMINO EXACTA: el mago SIEMPRE marca un '
    'ingrediente pendiente (fuera la «confusión» que hacía que romper el '
    'bote del pergamino diera FALLO); acierto = humillo blanco pequeño y el '
    'ingrediente entra en el caldero con puff blanco; fallo = cortina negra '
    'que tapa la visión 5 s · 6) GOLPEO COMO EL ASEDIO DEL OESTE: fuera el '
    'lanzamiento fijo (vz −5.0/vy +2.8) — el impulso del núcleo (velocidad '
    'real de la pala) manda dirección y fuerza, acotado al arco de los '
    'frascos (vz −4.2..−8.8, lift 2.2..4.3, smash 9.5) + ASISTENTE DE '
    'PUNTERÍA fuerte (atracción 0.5→1.8, ángulo 20→38°) + jarR 0.36→0.42 · '
    '8) SIN MUROS INVISIBLES — FRASCOS LATERALES ALCANZABLES: la sala del '
    'core rebota en roomHalfX ±3.05 y los frascos viven en x ±3.5 (el mismo '
    'bug que el Oeste curó con ball.ignoreWalls) → la prueba juega SIN muros '
    'de sala (restaurado al salir), sin los topes propios ±5.5/z −9, pérdida '
    '|x| 4.6→5.2 y SIN rebote de la tapa de mesita en la columna del frasco. '
    'QA: node --check módulo OK · PERF INVARIANTS 672/672 · sonda local '
    '_poc4_sonda_local.py 45/45 PASS con navegador real (0 pageerrors '
    'propios) · arnés OLA3 7 OK + 3 fallos PREEXISTENTES del entorno (boot '
    'headless, 404s de UI dev, banco de voz externo) · manifiesto magia v39. '
    'La etapa 4 «LA BOLA LOCA SE ESCAPA» INTACTA. Hub INTACTO. Física c04/c05 '
    'y árbitro c06 INTACTOS (2cefe047).')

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


def main():
    solo_worklog = '--solo-worklog' in sys.argv
    if solo_worklog:
        _worklog()
        return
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
    vdat['manifests'] = {'oeste': 56, 'magia': 39, 'locura': 23,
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

    # 4. verificador CDN al dígito + bloque 14 POC4 (y cura del check del
    #    crono de POC3 — la píldora se RETIRA en POC4 por orden del dueño)
    verif = verif.replace(VIEJO, NUEVA)
    verif = verif.replace('V' + VIEJO, 'V' + NUEVA)
    verif = verif.replace('crazypp-v' + VIEJO, 'crazypp-v' + NUEVA)
    verif = verif.replace('CDN TODO OK (%s)' % VIEJO, 'CDN TODO OK (%s)' % NUEVA)
    if gold_viejo and ('GOLDEN = "%s"' % gold_viejo) in verif:
        verif = verif.replace('GOLDEN = "%s"' % gold_viejo, 'GOLDEN = "%s"' % sha)
        print('· OK verificador · GOLDEN re-anclado al sha real del árbol')
    verif = verif.replace('b\'"version": 38\'', 'b\'"version": 39\'')
    verif = verif.replace('manifest de magia en v38', 'manifest de magia en v39')
    verif = verif.replace(
        'chk(mg and b"cronoMesh" in mg, "CRONO dedicado grande y cerca POC3")',
        'chk(mg and b"cronoMesh" not in mg, "SIN crono duplicado (POC4 lo '
        'retira por orden del dueño)")')
    bloque = (
        '\nprint("14) POC4 · ronda 4 del casco al dígito")\n'
        'mg = get("championships/magia/index.js", binario=True)\n'
        'chk(mg and b"POC4" in mg, "magia servida lleva el parche POC4")\n'
        'chk(mg and b"_wandSync" in mg, "barita recolocada al cambiar la pala '
        'de mano POC4")\n'
        'chk(mg and b"-7.42" in mg, "wizard SOBRE LA PARED DEL FONDO (z -7.42) '
        'POC4")\n'
        'chk(mg and b"ignoreWalls" in mg, "sin muros invisibles '
        '(ball.ignoreWalls) POC4")\n'
        'chk(mg and b"_jarZone" in mg, "columna del frasco sin rebote de '
        'mesita POC4")\n'
        'chk(mg and b"137 + 105 * k" in mg, "contadores x/N centrados y '
        'bajados POC4")\n'
        'man = get("championships/magia/manifest.json", binario=True)\n'
        'chk(man and b\'"jarR": 0.42\' in man, "manifest receta jarR 0.42 '
        '(frascos alcanzables POC4)")\n'
        'chk(man and b\'"attractStrength": 1.8\' in man, "manifest receta '
        'attractStrength 1.8 (asistente como el Oeste POC4)")\n'
        'chk(man and b\'"attractMaxAngle": 38\' in man, "manifest receta '
        'attractMaxAngle 38 (POC4)")\n'
        'chk("crazypp-v%s" in sw.decode("utf-8", "ignore"), "CACHE crazypp-v%s '
        'al dígito POC4")\n' % (NUEVA, NUEVA)
    )
    if 'bloque 14' not in verif:
        idx = verif.rfind('print("RESULTADO:')
        if idx < 0:
            aborta('verificador: no hallé el RESULTADO final')
        verif = verif[:idx] + bloque + '\n' + verif[idx:]
    VERIF.write_text(verif, encoding='utf-8')
    print('· OK verificador CDN (GOLDEN + sello al dígito + bloque 14 POC4)')

    # 5. GOLDEN_SHA256.txt
    cab = ('# SHA256 del game.html del linaje vivo integrado (%s, fase %d · '
           'POC4 ronda 4 del casco sobre LA PÓCIMA · golden regenerado por '
           '_sello_poc4.py\n%s\n' % (NUEVA, FASE, sha))
    GOLDEN.write_text(cab, encoding='utf-8')
    print('· OK GOLDEN_SHA256.txt (%s…)' % sha[:12])

    # 6. worklog — sección propia
    _worklog()

    print('SELLO %s EMITIDO (fase %d · golden %s… · %s B)'
          % (NUEVA, FASE, sha[:12], '{:,}'.format(tam)))


def _worklog():
    worklog = lee(WORKLOG)
    if 'POC4 (w/pocima-ronda4' in worklog:
        print('· worklog ya tiene la sección POC4 (sin cambios)')
        return
    sha = None
    tam = 0
    try:
        vdat = json.loads(VJSON.read_text(encoding='utf-8'))
        sha = vdat.get('golden')
        tam = vdat.get('tamano') or 0
    except Exception:
        pass
    if not sha:
        sys.exit('ABORTA worklog: no hay golden en VERSION.json')
    sec = (
        '\nPOC4 (w/pocima-ronda4 · zcode-magia3 · 2026-12-29): ronda 4 del '
        'casco del dueño tras probar 3.19.25-POC3 — «Debemos dejar la etapa 2 '
        'solucionada y correcta de una vez por todas» + «la bola choca en '
        'unas paredes invisibles que impiden golpear los botes de las partes '
        'más alejadas de izquierda y derecha». 9 CURAS: (1) WIZARD SOBRE LA '
        'PARED DEL FONDO — el sprite flotaba entre las mesitas (z −4.78); '
        'ahora se monta EN el mural fondo.png (z −7.42, 1.73×1.9 m, mockup), '
        'el recetario sube a y 2.42 para no proyectarse sobre él y el icono '
        'del anunciado vive en SU pergamino; el impacto de la barita se juzga '
        'contra el plano del muro. (2) SIN CRONO DUPLICADO — fuera la píldora '
        'dedicada de POC3 (cronoMesh/cronoCv retirados): reloj ÚNICO sobre la '
        'receta, agrandado (píldora 320 px, dígitos 54 px, pulso rojo en los '
        '20 s). (3) NÚMEROS x/N BAJADOS Y CENTRADOS — quedaban sobre el '
        'borde rasgado del pergamino («cortados por la propia receta») y '
        'desplazados 42 px a la izquierda de cada marco: banda limpia medida '
        'con PIL (canvas y 147..176, centros 137+105k) → y 132→160, font '
        '30→28. (4) VARITA SIEMPRE EN LA MANO LIBRE Y DISPARA — el montaje '
        'era de UNA vez al empezar: al cambiar la pala de mano la barita se '
        'quedaba en la mano vieja (junto a la pala) y la otra vacía; ahora '
        '_wandSync() por frame (recolocación instantánea al cambiar de mano, '
        'reintento espaciado de 350 ms si el GLB/XR llegan tarde) y gatillo '
        'por DOS espacios (targetRay + grip) además de serveTrigger; '
        'también _wandSync es tolerante a raíces sin montura (pruebas). '
        '(5) LÓGICA DEL PERGAMINO EXACTA — la «confusión» (anunciar un '
        'ingrediente YA COMPLETO) hacía que romper el bote del pergamino '
        'diera FALLO con humo negro: fuera; el mago SIEMPRE marca un '
        'ingrediente pendiente → romper el bote marcado = ACIERTO '
        '(humillo blanco pequeño + ingrediente volando al caldero con puff '
        'BLANCO en la boca) y otro bote = cortina negra 5 s; textos de las '
        'normas (es/en) actualizados a la regla nueva. (6) GOLPEO COMO EL '
        'ASEDIO DEL OESTE — el lanzamiento FIJO (vz −5.0 · vy +2.8) ignoraba '
        'el swing: ahora el impulso del núcleo (velocidad real de la pala) '
        'manda dirección y fuerza, acotado al arco que llega a los frascos '
        '(vz −4.2..−8.8 · lift acompañado 2.2..4.3 · smash 9.5 · llegada '
        'medida y 0.726 en el plano de los frascos) + ASISTENTE DE PUNTERÍA '
        'fuerte (atracción 0.5→1.8 · ángulo 20→38° · jarR 0.36→0.42) '
        '(8) SIN MUROS INVISIBLES — FRASCOS LATERALES ALCANZABLES: el core '
        'rebota la bola en las paredes de sala (roomHalfX ±3.05 — el mismo '
        'bug que el asedio del Oeste curó con ball.ignoreWalls) y los '
        'frascos viven en x ±3.5 → la prueba juega con ball.ignoreWalls=true '
        '(restaurado en stop), sin los topes propios ±5.5/z −9 (fuera los '
        'rebotes en el vacío), pérdida |x| 4.6→5.2 y SIN rebote de la tapa '
        'de las mesitas en la columna del frasco (_jarZone: la bola puede '
        'bucear hasta él). QA: node --check módulo OK · PERF INVARIANTS '
        '672/672 · sonda local nueva scripts/_poc4_sonda_local.py 45/45 PASS '
        'con navegador REAL (0 pageerrors propios): wizard en el muro '
        '(z −7.42 · 1.73×1.9 · icono en su pergamino · recetario y 2.42 con '
        'proyección 1.886 < 1.911) · sin cronoMesh/cronoCv · reloj único con '
        'dígitos · contadores en la banda nueva (89 px verdes) y banda vieja '
        'limpia · barita en la mano libre y RECOCADA al cambiar la pala '
        '(nunca con la pala) · gatillo por 2 espacios · cometa al muro con '
        'anillo+chispas+wizard_alcanzado y re-anuncio válido · pergamino '
        'jamás completo · acierto/fallo exactos con humo blanco pequeño y '
        'puff blanco en el caldero · swing lateral conservado · arco '
        'acotado · jarR 0.42 · asistente 1.8/38° · la bola CRUZA x ±3.05 · '
        '|x|>5.2 pierde · buceo en la columna del frasco · tapa fuera de la '
        'columna intacta · regresión POC3 completa (benchZ −0.52 · calderoZ '
        '−1.45 · mural visible · bote 0.65 s · parábola 1.25 s/+1.35 · sala '
        'oculta). Arnés OLA3: 7 OK + 3 fallos PREEXISTENTES del entorno '
        '(boot headless · 404s de UI dev · banco de voz externo). SELLO '
        '3.19.26-POC4 (fase 351, scripts/_sello_poc4.py): monolito ×2 + sw '
        'CACHE crazypp-v3.19.26-POC4 + PAGES-VERSION + gemelos c00/03_body '
        '(sin deriva, árbol en POC3) + VERSION.json al día (manifests '
        'reales: oeste 56 · magia 39 · locura 23 · orbital 16 · halloween 4 '
        '· valle_neon 4) + regolden golden %s (%s B) + verificador CDN '
        're-anclado con bloque 14 POC4 (y cura del check cronoMesh de POC3). '
        'Hub INTACTO. Física c04/c05 y árbitro c06 INTACTOS (2cefe047).\n'
        % (sha, '{:,}'.format(tam))
    )
    WORKLOG.write_text(worklog + sec, encoding='utf-8')
    print('· OK worklog.md (sección POC4)')

    print('SELLO %s EMITIDO (fase %d · golden %s… · %s B)'
          % (NUEVA, FASE, sha[:12], '{:,}'.format(tam)))


if __name__ == '__main__':
    main()
