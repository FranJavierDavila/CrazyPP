#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""CRAZY PING PONG · SELLO POC3 — 3.19.25-POC3 · fase 350.

POC3: ronda 3 del casco sobre «LA PÓCIMA» (informe del dueño tras probar
3.19.24-MAGIA3B): 1) mesa/caldero cerca del jugador (~30 cm) · 2) VFX del
disparo AAA (cometa+estela+fogonazo+anillo+chispas) · 3) disparo por el EJE
de la garra · 4) frascos más atrás · 5) fondo.png VISIBLE (bug del fundido
clampeado que pintaba el mural negro) · 6) CRONO dedicado grande y cerca ·
7) bote a gravedad real (sin cámara lenta) · 8) parábola del caldero mayor.

Uso: python3 scripts/_sello_poc3.py   (idempotencia NO garantizada).
"""
import hashlib
import json
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
VIEJO = '3.19.24-MAGIA3B'
NUEVA = '3.19.25-POC3'
FASE = 350
FECHA = '2026-12-29'
FASE_NOMBRE = (
    'POC3 · fase 350 · RONDA 3 DEL CASCO sobre «LA PÓCIMA» (informe del dueño '
    'tras probar 3.19.24-MAGIA3B) — 8 correcciones: 1) MESA/CALDERO CERCA del '
    'jugador: mesita de madera a benchZ −0.52 (borde frontal ~30 cm) y '
    'caldero a calderoZ −1.45 pegado a ella · 2) VFX DEL DISPARO AAA: cometa '
    'viajero a 13,5 m/s (núcleo blanco + doble halo aditivo) con estela de 12 '
    'fantasmas, fogonazo en 2 capas en la boca, anillo de impacto expandiéndose '
    'y 12 chispas con gravedad (pools recirculados, 0 allocs por frame) · '
    '3) DISPARO POR EL EJE DE LA GARRA: la dirección usaba el quaternion del '
    'grip en vez del del ROOT de la barita (que lleva su rotación de encaje '
    '±90°/180°) — ahora rayo desde el quaternion mundial del root, 20 cm por '
    'delante de la garra; respaldo por la montura del mando libre · '
    '4) FRASCOS MÁS ATRÁS en las mesitas (z −0.13 dentro de la huella) · '
    '5) fondo.png VISIBLE — CAUSA ENCONTRADA tras 2 rondas: las 4 bandas de '
    'fundido del mural hacían fillRect sobre el CANVAS ENTERO con gradiente '
    'clampeado (fuera de la banda el gradiente acaba en rgba(4,4,7,1) opaco) → '
    'el mural quedaba negro sólido sobre el vacío negro; ahora cada banda '
    'pinta SÓLO su franja · 6) CRONO DEDICADO: píldora de 1,3 m a 2,6 m del '
    'jugador sobre el caldero, dígitos de 104 px + barra de tiempo restante, '
    'rojo pulsante (repintado por frame) en los 20 s finales — el reloj del '
    'recetario a 5 m/14 px era ilegible en el casco · 7) BOTE A GRAVEDAD REAL '
    '(sin cámara lenta): el periodo del bote en espera era 0,95 s FIJO; ahora '
    'T = 2·√(2H/g) ≈ 0,65 s con H=0,52 y g=9,81 (la fórmula 4H·p·(1-p) ya es '
    'la parábola exacta) + golpeo vivo (salida 5,0 m/s · 2,8 m/s arriba) + '
    'minReturnSpeed 2,6→3,6 · 8) PARÁBOLA DEL CALDERO MUCHO MAYOR: vuelo '
    'burbuja→mesa flightT 0,8→1,25 s con control bezier +1,35 m (pico real '
    '~1,5 m sobre la mesa, antes +0,42). QA: node --check módulo OK · PERF '
    'INVARIANTS 670/670 · sonda local _poc3_sonda_local.py 37/37 PASS con '
    'navegador real (0 pageerrors propios) · manifiesto magia v38 (los valores '
    'nuevos de receta TAMBIÉN en el manifest: se fusiona en caliente sobre '
    'RECETA). La etapa 4 «LA BOLA LOCA SE ESCAPA» INTACTA. Hub INTACTO. '
    'Física c04/c05 y árbitro c06 INTACTOS (2cefe047).')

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
    vdat['manifests'] = {'oeste': 56, 'magia': 38, 'locura': 23,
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

    # 4. verificador CDN al dígito + bloque 13 POC3
    verif = verif.replace(VIEJO, NUEVA)
    verif = verif.replace('V' + VIEJO, 'V' + NUEVA)
    verif = verif.replace('crazypp-v' + VIEJO, 'crazypp-v' + NUEVA)
    if gold_viejo and ('GOLDEN = "%s"' % gold_viejo) in verif:
        verif = verif.replace('GOLDEN = "%s"' % gold_viejo, 'GOLDEN = "%s"' % sha)
        print('· OK verificador · GOLDEN re-anclado al sha real del árbol')
    verif = verif.replace('b\'"version": 37\'', 'b\'"version": 38\'')
    verif = verif.replace('manifest de magia en v37', 'manifest de magia en v38')
    bloque = (
        '\nprint("13) POC3 · ronda 3 del casco al dígito")\n'
        'mg = get("championships/magia/index.js", binario=True)\n'
        'chk(mg and b"POC3" in mg, "magia servida lleva el parche POC3")\n'
        'chk(mg and b"_wandSparks" in mg, "VFX del disparo AAA '
        '(cometa+anillo+chispas) POC3")\n'
        'chk(mg and b"_mountRay" in mg, "rayo por el EJE de la garra POC3")\n'
        'chk(mg and b"cronoMesh" in mg, "CRONO dedicado grande y cerca POC3")\n'
        'chk(mg and b"banda(0, 0, 190, 384" in mg, "fundido del mural por '
        'BANDAS (fondo.png visible) POC3")\n'
        'man = get("championships/magia/manifest.json", binario=True)\n'
        'chk(man and b\'"benchZ": -0.52\' in man, "manifest receta benchZ -0.52 '
        '(mesa ~30 cm POC3)")\n'
        'chk(man and b\'"calderoZ": -1.45\' in man, "manifest receta calderoZ '
        '-1.45 (POC3)")\n'
        'chk(man and b\'"flightArc": 1.35\' in man, "manifest receta flightArc '
        '1.35 (parábola grande POC3)")\n'
        'chk("crazypp-v%s" in sw.decode("utf-8", "ignore"), "CACHE crazypp-v%s '
        'al dígito POC3")\n' % (NUEVA, NUEVA)
    )
    if 'bloque 13' not in verif:
        idx = verif.rfind('print("RESULTADO:')
        if idx < 0:
            aborta('verificador: no hallé el RESULTADO final')
        verif = verif[:idx] + bloque + '\n' + verif[idx:]
    VERIF.write_text(verif, encoding='utf-8')
    print('· OK verificador CDN (GOLDEN + sello al dígito + bloque 13 POC3)')

    # 5. GOLDEN_SHA256.txt
    cab = ('# SHA256 del game.html del linaje vivo integrado (%s, fase %d · '
           'POC3 ronda 3 del casco sobre LA PÓCIMA · golden regenerado por '
           '_sello_poc3.py\n%s\n' % (NUEVA, FASE, sha))
    GOLDEN.write_text(cab, encoding='utf-8')
    print('· OK GOLDEN_SHA256.txt (%s…)' % sha[:12])

    # 6. worklog — sección propia
    _worklog()

    print('SELLO %s EMITIDO (fase %d · golden %s… · %s B)'
          % (NUEVA, FASE, sha[:12], '{:,}'.format(tam)))


def _worklog():
    worklog = lee(WORKLOG)
    if 'POC3 (w/pocima-ronda3' in worklog:
        print('· worklog ya tiene la sección POC3 (sin cambios)')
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
        '\nPOC3 (w/pocima-ronda3 · zcode-magia3 · 2026-12-29): ronda 3 del '
        'casco del dueño tras probar 3.19.24-MAGIA3B — 8 correcciones: «la '
        'mesa (mesita) está a unos 30 cm, mesa y caldero más cerca del '
        'jugador… el VFX del disparo de magia es muy pobre… el disparo sale en '
        'una dirección completamente errónea, debe salir por donde apunta la '
        'barita… los frascos más atrás en las mesitas… el fondo.png sigue sin '
        'verse… el crono sigue sin verse… la bola rebota en cámara lenta… el '
        'parabolón de la bola que sale del caldero tiene que ser mucho '
        'mayor». DIAGNÓSTICOS CLAVE: (a) el fondo.png era INVISIBLE por un BUG '
        'de canvas — las 4 bandas de fundido hacían fillRect sobre el CANVAS '
        'ENTERO con un gradiente lineal que se CLAMPEA al color opaco fuera '
        'de su banda → el mural quedaba negro sólido sobre el vacío negro '
        '(2 rondas sin verlo); cada banda pinta ahora SÓLO su franja. (b) el '
        'disparo desviado: _wandRay usaba el quaternion del GRIP mientras la '
        'garra apunta al -Z del ROOT (que lleva su rotación de encaje '
        '±90°/180°) → rayo desde el quaternion mundial del root. (c) el crono '
        'del recetario queda a 5 m con ~14 px de texto: CRONO DEDICADO '
        '(píldora 1,3 m a 2,6 m, dígitos 104 px, barra de tiempo, pulso rojo '
        'por frame en los 20 s). (d) la cámara lenta: el bote en espera tenía '
        'periodo 0,95 s FIJO → T=2·√(2H/g)≈0,65 s real (g=9,81) + golpeo vivo '
        '(5,0 m/s) + minReturnSpeed 3,6. PARCHES (módulo v38 + manifest '
        'receta): mesa benchZ −1.15→−0.52 (~30 cm del jugador) y caldero '
        '−2.15→−1.45 (los valores NUEVOS también en el manifest, que se '
        'fusiona en caliente sobre RECETA y los sobrescribía — causa del '
        'fallo silencioso detectado en sonda); VFX AAA del disparo: cometa '
        'viajero 13,5 m/s (núcleo blanco + halo interior e9ddff + halo '
        'violeta 8b5cf6), estela de 12 fantasmas recirculados, fogonazo 2 '
        'capas en la boca, anillo de impacto expandiéndose ×7,5/s y 12 '
        'chispas con gravedad 6,5 (todo pools, 0 allocs por frame, '
        '_boltStep con FX siempre activos); frascos z +0.07→−0.13 (más atrás '
        'en la mesita); parábola del caldero flightT 0,8→1,25 + control '
        'bezier flightArc +1,35 (pico real ~1,5 m, antes +0,42). QA: node '
        '--check módulo OK · PERF INVARIANTS 670/670 · sonda local nueva '
        'scripts/_poc3_sonda_local.py 37/37 PASS con navegador REAL: mural '
        'NO negro sólido (banda central 88%% brillante) · crono visible/grande '
        '/cerca con dígitos · benchZ −0.52 · calderoZ −1.45 · frasco atrás '
        '−0.13 · rayo del root (dir.x −1 con root a 90°, antes 0,0,−1) · '
        'cometa mode 1→2 con anillo+chispas y apagado a mode 0 · bote pico '
        '1,34 con T teórico 0,651 · parábola pico 1,503/arco 1,35/vuelo '
        '1,25 s · zona muerta + reciclaje 0,35 s · cristales+humos+cortina · '
        'sala previa oculta + HUD off + recetario — 0 pageerrors propios '
        '(404s = /api/clubs y shop png del entorno dev, preexistentes). '
        'SELLO 3.19.25-POC3 (fase 350, scripts/_sello_poc3.py): monolito ×2 '
        '+ sw CACHE crazypp-v3.19.25-POC3 + PAGES-VERSION + gemelos '
        'c00/03_body (sin deriva, árbol en MAGIA3B) + VERSION.json al día '
        '(manifests reales: oeste 56 · magia 38 · locura 23 · orbital 16 · '
        'halloween 4 · valle_neon 4) + regolden golden %s (%s B) + '
        'verificador CDN re-anclado con bloque 13 POC3 · banda central del '
        'mural al 88%% de brillo (fondo.png VISIBLE). Hub INTACTO. '
        'Física c04/c05 y árbitro c06 INTACTOS (2cefe047).\n'
        % (sha, '{:,}'.format(tam))
    )
    WORKLOG.write_text(worklog + sec, encoding='utf-8')
    print('· OK worklog.md (sección POC3)')

    print('SELLO %s EMITIDO (fase %d · golden %s… · %s B)'
          % (NUEVA, FASE, sha[:12], '{:,}'.format(tam)))


if __name__ == '__main__':
    main()
