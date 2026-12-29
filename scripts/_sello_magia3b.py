#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""CRAZY PING PONG · SELLO MAGIA3B — 3.19.24-MAGIA3B · fase 349.

MAGIA3b: los 12 detalles del casco sobre «LA PÓCIMA» (informe del dueño tras
probar 3.19.23-MAGIA3): escenario infinito sin paredes · fondo.png frontal ·
mesitas sin solapar · sala previa oculta (mapa/rival/vórtice/ranking/cartel) ·
sin cartel superior · reloj grande en el recetario · bote sobre la mesa de
madera (sin mesa fantasma del motor) · caldero/mesita alineados al suelo ·
barita que dispara (cauce directo selectstart) · cristales + sonido de cristal
roto · humos realistas (claro rápido / cortina oscura 5 s) · reciclaje
instantáneo de bolas (zona muerta + 0,35 s de recambio).

Uso: python3 scripts/_sello_magia3b.py   (idempotencia NO garantizada).
"""
import hashlib
import json
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
VIEJO = '3.19.23-MAGIA3'
NUEVA = '3.19.24-MAGIA3B'
FASE = 349
FECHA = '2026-12-29'
FASE_NOMBRE = (
    'MAGIA3b · fase 349 · LOS 12 DETALLES DEL CASCO sobre «LA PÓCIMA» '
    '(informe del dueño tras probar 3.19.23-MAGIA3): 1) escenario infinito '
    'sin techo ni paredes (suelo 20×16 m con fundido a negro ANTES del borde) '
    '· 2) fondo.png mural 13×4,875 m en el frontal (z −7.5, desocultado al '
    'retirar el mapa de la sala previa) · 3) 5 mesitas en fila única lado a '
    'lado SIN solaparse (paso 1.75 > ancho 1.6, misma profundidad z −3.5) · '
    '4) sala previa OCULTA durante la prueba (mapa del camino, mago MC con su '
    'esfera/vórtice, ranking, cartel y trofeo — restaurados en stop(), voz '
    'del mago intacta) · 5) sin CARTEL SUPERIOR (HUD de la prueba oculto; la '
    'información vive en el recetario) · 6) TEMPORIZADOR GRANDE y visible en '
    'el recetario (píldora oscura, rojo en los 20 s finales, contadores x/N '
    'en la banda superior del pergamino medida con PIL) · 7) sin mesa de '
    'ping-pong fantasma: la bola bota sobre la MESITA DE MADERA con top 0.80 '
    '(por encima del plano real 0.76 del motor — su colisión jamás alcanza a '
    'la bola) y la bola que cae en la huella de la mesa real se pierde AL '
    'INSTANTE (zona muerta) · 8) mesa de madera más pequeña (ancho ≤1.08 m '
    'medido del GLB, escala no uniforme sin bajar el top), alineada al suelo '
    '(base y=0.004) y algo más alejada (z −1.15); caldero más pequeño '
    '(0.92 m) y más alejado (z −2.15), base pegada al suelo · 9) BARITA que '
    'DISPARA: cauce directo selectstart del mando libre además de '
    'serveTrigger + proyectil grande con estela, fogonazo, háptica y sonido '
    'en capas · 10) frascos de CRISTAL: revientan en 14 trozos con gravedad, '
    'giro y desvanecido + sonido de cristal roto (pings 1.5-4 kHz + ruido '
    'bandpass alto) · 11) humos realistas: humo CLARO de acierto que se '
    'disipa rápido y cortina OSCURA de fallo con 12 volutas que crecen, '
    'giran y turban 5 s completos (rugido grave al abrirse) · 12) dinamismo: '
    'bola perdida desaparece AL INSTANTE (zona muerta, suelo, tras las '
    'mesitas, bordes, 2.2 s máx) y nueva burbuja en 0.35 s. QA: node --check '
    'módulo OK · PERF INVARIANTS 669/669 · sonda local _magia3b_sonda_local.py '
    '29/29 PASS con navegador real (0 pageerrors propios) · frasco apoyado en '
    'la tapa DIBUJADA de la mesita (banda mesita.png medida con PIL y≈76/384) '
    '· manifiesto magia v37. La etapa 4 «LA BOLA LOCA SE ESCAPA» INTACTA. '
    'Hub INTACTO. Física c04/c05 y árbitro c06 INTACTOS (2cefe047).')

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
    vdat['manifests'] = {'oeste': 56, 'magia': 37, 'locura': 23,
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

    # 4. verificador CDN al dígito + bloque 12 MAGIA3B
    verif = verif.replace(VIEJO, NUEVA)
    verif = verif.replace('V' + VIEJO, 'V' + NUEVA)
    verif = verif.replace('crazypp-v' + VIEJO, 'crazypp-v' + NUEVA)
    if gold_viejo and ('GOLDEN = "%s"' % gold_viejo) in verif:
        verif = verif.replace('GOLDEN = "%s"' % gold_viejo, 'GOLDEN = "%s"' % sha)
        print('· OK verificador · GOLDEN re-anclado al sha real del árbol')
    verif = verif.replace('b\'"version": 36\'', 'b\'"version": 37\'')
    verif = verif.replace('manifest de magia en v36', 'manifest de magia en v37')
    bloque = (
        '\nprint("12) MAGIA3B · los 12 detalles del casco al dígito")\n'
        'mg = get("championships/magia/index.js", binario=True)\n'
        'chk(mg and b"MAGIA3b" in mg, "magia servida lleva el parche MAGIA3b")\n'
        'chk(mg and b"sinSalaPrevia" in mg, "sala previa oculta '
        '(mapa/rival/vórtice) MAGIA3b")\n'
        'chk(mg and b"_muerta" in mg, "zona muerta de la mesa real oculta '
        'MAGIA3b")\n'
        'chk(mg and b"_texCristal" in mg, "cristales del frasco roto '
        'MAGIA3b")\n'
        'chk(mg and b"benchZ" in mg, "bote sobre la mesa de madera (benchZ) '
        'MAGIA3b")\n'
        'man = get("championships/magia/manifest.json", binario=True)\n'
        'chk(man and b\'"benchTopY": 0.8\' in man, "manifest receta benchTopY '
        '0.8 (MAGIA3b)")\n'
        'chk(man and b\'"spawnDelay": 0.35\' in man, "manifest receta '
        'spawnDelay 0.35 (reciclaje rápido MAGIA3b)")\n'
        'chk("crazypp-v%s" in sw.decode("utf-8", "ignore"), "CACHE crazypp-v%s '
        'al dígito MAGIA3B")\n' % (NUEVA, NUEVA)
    )
    if 'bloque 12' not in verif:
        idx = verif.rfind('print("RESULTADO:')
        if idx < 0:
            aborta('verificador: no hallé el RESULTADO final')
        verif = verif[:idx] + bloque + '\n' + verif[idx:]
    VERIF.write_text(verif, encoding='utf-8')
    print('· OK verificador CDN (GOLDEN + sello al dígito + bloque 12 MAGIA3B)')

    # 5. GOLDEN_SHA256.txt
    cab = ('# SHA256 del game.html del linaje vivo integrado (%s, fase %d · '
           'MAGIA3b los 12 detalles del casco · golden regenerado por '
           '_sello_magia3b.py\n%s\n' % (NUEVA, FASE, sha))
    GOLDEN.write_text(cab, encoding='utf-8')
    print('· OK GOLDEN_SHA256.txt (%s…)' % sha[:12])

    # 6. worklog — sección propia
    sec = (
        '\nMAGIA3B (w/magia3-detalles · zcode-magia3 · 2026-12-29): los 12 '
        'detalles del casco del dueño tras probar 3.19.23-MAGIA3: «el '
        'escenario debe ser más amplio y no mostrar las paredes… no se está '
        'viendo el fondo.png… las mesas no deben tocarse… el mapa, el rival y '
        'el vórtice original de la sala previa no se muestran… el cartel '
        'superior desaparece… no veo el temporizador… no existe mesa de ping '
        'pong… la mesita de madera debe ser más pequeña, alineada con el '
        'suelo y algo más alejada… el caldero un poco más alejado y pequeño… '
        'la barita aunque pulsemos el gatillo no dispara nada… las botellas '
        'deben romperse en trocitos de cristal y sonar como cristal roto… el '
        'humo debe ser más realista… las bolas que se pierden desaparecen al '
        'instante para dar lugar a otra bola». PARCHES (módulo v37 + '
        'manifest): (1) SIN techo ni laterales y suelo 20×16 con viñeta a '
        'negro ANTES del borde (escenario infinito, sin cortes); (2) fondo.png '
        'mural 13×4.875 a z −7.5 — estaba DESOCULTO pero tapado por el mapa '
        'frontal de la sala previa; (3) mesitas x ±3.5/±1.75/0, z −3.5 única, '
        'paso 1.75 > ancho 1.6; (4) sala previa fuera: sinSalaPrevia → '
        'startPrueba NO muestra mapa/rival/esfera/ranking/cartel y el nivel '
        'los re-oculta POR FRAME (step + _ocultaSala, patrón AAA-7F), '
        'restaurados en stop(), la voz del mago sigue (rivalEmocion); (5) '
        'hudGroup oculto (sin cartel superior; los msg quedan sin hueco a '
        'propósito — el recetario manda); (6) reloj GRANDE en píldora dentro '
        'del banner (recetario) + contadores x/N a la banda superior del '
        'pergamino (banda 0..94 medida con PIL — antes caían sobre los '
        'marcos); (7) FÍSICA DE LA MESA FANTASMA CURADA DE RAÍZ: la mesa real '
        'del motor (tableCenterZ −1.6 · halfLength 1.37 · top 0.76) bota la '
        'bola aunque su malla esté oculta — la mesa de madera sube su top a '
        '0.80 (por encima del plano real: collideTable jamás la alcanza) y la '
        'huella de la mesa real se vuelve ZONA MUERTA (_muerta → bola perdida '
        'AL INSTANTE); (8) mesa de madera medida del GLB (alto 0.80, ancho '
        '≤1.08 con escala no uniforme SIN bajar el top), caldero 0.92 m a z '
        '−2.15, ambos con base y=0.004 (antes el suelo flotaba a y=0.015 y '
        'los GLB quedaban hundidos); (9) BARITA: cauce DIRECTO selectstart '
        'del mando libre además de serveTrigger + disparo perceptible '
        '(proyectil 0.16-0.24 con pulso, estela por el pool de poofs, '
        'fogonazo, háptica, osc sawtooth 1500→320 + sine + ruido); (10) '
        'cristales: pool de 14 esquirlas con textura propia (canvas), gravedad '
        '5.5, giro y fade + _sndCristal (5 pings sine 1.5-4 kHz escalonados + '
        'triángulo grave + playNoise bandpass 3.6/5.2 kHz); (11) humo claro de '
        'acierto (8 volutas 0.75-1.05 s que suben, crecen y se disipan) y '
        'cortina oscura de fallo 4×3 volutas que CRECEN (×0.55→1.3 s0), GIRAN '
        '(rotation ±0.9 rad/s) y TURBAN (turbulencia por voluta) 5 s '
        'completos con rugido grave; (12) reciclaje instantáneo: _checkLost '
        'con zona muerta + suelo y<0.035 + tras las mesitas z<−4.15 + bordes '
        '±4.6 + vuelo máx 2.2 s + stuck 2 s y spawnDelay 0.35 (antes 0.55/6). '
        'Frasco APOYADO en la tapa dibujada de la mesita (mesaTopY 0.48 de la '
        'banda superior del arte medida con PIL, antes flotaba a 0.64). QA: '
        'node --check módulo OK · PERF INVARIANTS 669/669 · sonda local nueva '
        'scripts/_magia3b_sonda_local.py 29/29 PASS con navegador REAL y el '
        'camino de usuario de CHAMP-MAP1 (selectStage → to_wall → playing): '
        'escenario sin paredes · fondo 13 m · mesitas sin solapar · mapa/'
        'rival/esfera/ranking/HUD ocultos · recetario+reloj · top madera 0.80 '
        '· bases al suelo · burbuja→bote en espera sobre la madera (x0 z−1.15 '
        'y>0.8) · barita dispara (bolt vivo) · cristales+humo claro al '
        'acertar · cortina al fallar · zona muerta · perdida instantánea · '
        'recambio 0.35 s — 0 pageerrors propios. SELLO 3.19.24-MAGIA3B (fase '
        '349, scripts/_sello_magia3b.py): monolito ×2 + sw CACHE '
        'crazypp-v3.19.24-MAGIA3B + PAGES-VERSION + gemelos c00/03_body (sin '
        'deriva, árbol en MAGIA3) + VERSION.json al día (manifests reales: '
        'oeste 56 · magia 37 · locura 23 · orbital 16 · halloween 4 · '
        'valle_neon 4) + regolden golden %s (%s B) + verificador CDN '
        're-anclado con bloque 12 MAGIA3B. Hub INTACTO. Física c04/c05 y '
        'árbitro c06 INTACTOS (2cefe047).\n'
        % (sha, '{:,}'.format(tam))
    )
    WORKLOG.write_text(worklog + sec, encoding='utf-8')
    print('· OK worklog.md (sección MAGIA3B)')

    print('SELLO %s EMITIDO (fase %d · golden %s… · %s B)'
          % (NUEVA, FASE, sha[:12], '{:,}'.format(tam)))


if __name__ == '__main__':
    main()
