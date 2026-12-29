#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""CRAZY PING PONG · SELLO POC6 — 3.19.28-POC6 · fase 353.

POC6: ronda 6 del casco sobre «LA PÓCIMA» + DUELO DE MAGIA (encargo del
dueño tras probar 3.19.27-POC5): 1) subida del conjunto wizard+recetario+
temporizador hasta la línea roja (wizLiftY 0.90) · 2) frascos e ingredientes
SIEMPRE de frente (billboard) · 3) números x/N ENCIMA de cada cuadrado ·
4) ingrediente cazado vuela a SU HUECO del recetario (destello+campanilla) ·
5) completado = TAPADO + copias al caldero con estela de color + SACUDIDA ·
6) pergamino siempre por delante (renderOrder) · 7) ritmo (vuelo 0.85 ·
burbuja 0.3 · reciclaje 0.08 · pre-burbuja al golpear · bola GOLPEABLE en el
vuelo caldero→mesa) · 8) DUELO DE MAGIA 66/33 (maldicion.png → velo morado →
amenaza.png → vórtice energia.png: 5 disparos, retroceso+deriva+achique,
explosión morada / pantalla violeta + robo con animación caldero→hueco).

Uso: python3 scripts/_sello_poc6.py   (idempotencia NO garantizada).
"""
import hashlib
import json
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
VIEJO = '3.19.27-POC5'
NUEVA = '3.19.28-POC6'
FASE = 353
FECHA = '2026-12-29'
FASE_NOMBRE = (
    'POC6 · fase 353 · RONDA 6 DEL CASCO sobre «LA PÓCIMA» + DUELO DE MAGIA '
    '(encargo del dueño tras probar 3.19.27-POC5): 1) SUBIDA DEL CONJUNTO '
    'wizard+recetario+temporizador (RECETA.wizLiftY 0.90 m — la base del '
    'wizard cae en la línea roja discontinua de la captura; el rect de '
    'impacto de la barita 0.98..2.92 y el anclaje del pergamino suben con '
    'él; la proyección del recetario sigue sobre la cabeza) · 2) FRASCOS DE '
    'CRISTAL E INGREDIENTES SIEMPRE DE FRENTE: billboard por frame (guiñada '
    'hacia la cámara — visión frontal desde cualquier postura) · 3) NÚMEROS '
    'x/N ENCIMA de cada cuadrado (plaquita propia y 136..172, centros PIL '
    '94+104.44k — el número ya no tapa el ingrediente) · 4) INGREDIENTE '
    'CAZADO vuela a SU HUECO del recetario (no al caldero) y al llegar '
    'DESAPARECE con DESTELLO + campanilla · 5) INGREDIENTE COMPLETADO queda '
    'TAPADO (tapa de madera con sello verde pintada en el recetario) y desde '
    'su hueco salen TANTAS COPIAS como unidades conseguidas en parábola '
    'hacia el caldero con ESTELA DEL COLOR del ingrediente (ING_COLORES) — '
    'cada llegada SACUDE el caldero (0.6 s visible) · 6) PERGAMINO: el icono '
    'del anunciado SIEMPRE por delante (renderOrder 2/3/4 explícito) · 7) '
    'RITMO: vuelo burbuja→mesa 1.25→0.85 s, burbuja 0.5→0.3 s, reciclaje '
    '0.35→0.08 s; PRE-BURBUJA al golpear (la siguiente bola entra en vuelo '
    'DIRECTO — cero tiempo muerto) y bola GOLPEABLE EN TODO MOMENTO (el '
    'vuelo se barrido contra la pala: contacta → física libre con el impulso '
    'del núcleo, misma dirección y módulo 4.3..9.5) · 8) DUELO DE MAGIA (el '
    'sumun de la etapa): disparar al wizard lo enfada el 66 % (RECETA.'
    'duelProb) — su pergamino muestra maldicion.png, tiembla, su imagen se '
    'desvanece con VELO MORADO (poofs + opacidad) y aparece amenaza.png '
    'lanzando el VÓRTICE energia.png desde la PIEDRA del báculo (0.32, '
    'wizY+0.50): avanza LENTO (0.85 m/s) CRECIENDO y GIRANDO rápido siempre '
    'de cara (Sprite + rotación en plano), con halo pulsante y estela propia; '
    'sólo se frena a DISPAROS DE BARITA (RECETA.duelN 5): cada impacto lo '
    'RETROCEDE (duelPush 1.15 m), lo desvía LATERAL aleatorio (duelLateral '
    '0.85), lo achica y lo PAUSA 0.3 s (duelCd) con contador n/5 en el '
    'recetario; 5 impactos = EXPLOSIÓN MORADA (12 fragmentos con gravedad + '
    'anillo + 3 poofs + sonido por capas) · si ALCANZA la cara (duelReach '
    '0.62): PANTALLA VIOLETA un instante (velo pegado a la cámara) y NOS '
    'ROBA un ingrediente — sale del caldero, LEVITA grande 2 s, vuela a su '
    'hueco y pone su contador A CERO (vuelve a frascos y pergamino) · el 33 '
    '% restante sólo cambia el pergamino (comportamiento anterior) · al '
    'terminar, velo de vuelta y wizard_receta.png · el duelo PAUSA la '
    'recolección (sin frascos nuevos ni puntuación) · mensajes del duelo en '
    'el RECETARIO (píldora ámbar bajo el reloj — el HUD está oculto desde '
    'MAGIA3b) · cartel de normas es/en actualizado. QA: node --check módulo '
    'OK · PERF INVARIANTS 685/685 · sonda local _poc6_sonda_local.py 65/65 '
    'PASS con navegador real (0 pageerrors propios · 0 404 propios): subida '
    'del conjunto al dígito (wizard 1.97/base 1.02 · recetario 3.32 · '
    'pergamino 2.50 · rect 0.98..2.92 · proyección sobre la cabeza), '
    'billboard exacto hacia la cámara, plaquita oscura ENCIMA (mancha '
    'medida) y banda vieja limpia, vuelo al hueco con destello, tapa marrón '
    'con sello pintada en el banner, 2 copias del hueco al caldero con '
    'estela del color + sacudida, cfg del manifest fusionada (0.85/0.3/'
    '0.08), pre-burbuja → vuelo directo, bola golpeable en vuelo con '
    'dirección del swing preservada (dot 1.0 · 4.3..9.5), duelo completo '
    '(furia→calavera→amenaza→vórtice 0.32/2.47/−7.35 escala 0.34 · avance '
    '0.425 m en 0.5 s · giro 8.5 rad/s · 5 impactos con retroceso+stun+'
    'explosión 12 fragmentos · retorno a wizRec opacidad 1 · 33 % sólo '
    'cambia · robo con levita 2 s → hueco → done 0 · violeta un instante · '
    'recolección en pausa durante el duelo) y regresión POC4/5 (jarR 0.42 · '
    'jarYOff 0.30 · benchZ −0.52 · calderoZ −1.45 · ignoreWalls · barita en '
    'la mano libre · sin curvas). Manifiesto magia v41 (wizLiftY + 8 duel* '
    'tunables). Energia.png optimizada (2.00→0.36 MB, límite 1.5). Sello '
    '3.19.28-POC6. Etapas 1/3/4/5 del campeonato INTACTAS. Hub INTACTO. '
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


BLOQUE15_NUEVO = (
    'print("15) POC6 · ronda 6 del casco al dígito")\n'
    'mg = get("championships/magia/index.js", binario=True)\n'
    'chk(mg and b"POC6" in mg, "magia servida lleva el parche POC6")\n'
    'chk(mg and b"this._wizY = 1.07 + LIFT" in mg, "conjunto wizard+recetario SUBIDO '
    '(línea roja) POC6")\n'
    'chk(mg and b"_billboardJar" in mg, "frascos e ingredientes SIEMPRE de frente '
    'POC6")\n'
    'chk(mg and b"cx - 31, 136, 62, 34" in mg, "números x/N ENCIMA de cada cuadrado '
    'POC6")\n'
    'chk(mg and b"_slotPos" in mg, "ingrediente cazado vuela a SU HUECO del '
    'recetario POC6")\n'
    'chk(mg and b"_celebraIng" in mg, "completado = TAPADO + copias al caldero con '
    'estela POC6")\n'
    'chk(mg and b"_sacudida" in mg, "SACUDIDA del caldero POC6")\n'
    'chk(mg and b"_duelStart" in mg and b"_vorticeOn" in mg, "DUELO DE MAGIA: furia '
    '+ vórtice energia.png POC6")\n'
    'chk(mg and b"_robaIngrediente" in mg and b"_violetaStep" in mg, "pantalla '
    'violeta + ROBO de ingrediente con animación POC6")\n'
    'chk(mg and b"duelProb" in mg, "66/33 de enfado tunable POC6")\n'
    'man = get("championships/magia/manifest.json", binario=True)\n'
    'chk(man and b\'"version": 41\' in man, "manifest de magia en v41 (POC6)")\n'
    'chk(man and b\'"wizLiftY": 0.9\' in man, "manifest receta wizLiftY 0.90 (subida '
    'del conjunto POC6)")\n'
    'chk(man and b\'"flightT": 0.85\' in man, "manifest receta flightT 0.85 (ritmo '
    'POC6)")\n'
    'chk(man and b\'"spawnDelay": 0.08\' in man, "manifest receta spawnDelay 0.08 '
    '(cadencia POC6)")\n'
    'chk(man and b\'"duelProb": 0.66\' in man, "manifest receta duelProb 0.66 '
    '(POC6)")\n'
    'am = get("championships/magia/assets/pocima/amenaza.png", binario=True)\n'
    'en = get("championships/magia/assets/pocima/energia.png", binario=True)\n'
    'mal = get("championships/magia/assets/pocima/maldicion.png", binario=True)\n'
    'chk(am and en and mal and am[:4] == b"\\x89PNG" and en[:4] == b"\\x89PNG" and '
    'mal[:4] == b"\\x89PNG", "assets del duelo servidos (amenaza · energia · '
    'maldicion) POC6")\n'
    'chk("crazypp-v%s" in sw.decode("utf-8", "ignore"), "CACHE crazypp-v%s al dígito '
    'POC6")\n\n' % (NUEVA, NUEVA)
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
    vdat['manifests'] = {'oeste': 56, 'magia': 41, 'locura': 23,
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

    # 4. verificador CDN al dígito: sello + GOLDEN + bloque 15 POC6
    verif = verif.replace(VIEJO, NUEVA)
    verif = verif.replace('V' + VIEJO, 'V' + NUEVA)
    verif = verif.replace('crazypp-v' + VIEJO, 'crazypp-v' + NUEVA)
    if gold_viejo and ('GOLDEN = "%s"' % gold_viejo) in verif:
        verif = verif.replace('GOLDEN = "%s"' % gold_viejo, 'GOLDEN = "%s"' % sha)
        print('· OK verificador · GOLDEN re-anclado al sha real del árbol')
    verif = verif.replace('b\'"version": 40\'', 'b\'"version": 41\'')
    verif = verif.replace('manifest de magia en v40', 'manifest de magia en v41')
    i0 = verif.find('print("14) POC5')
    i1 = verif.find('print("RESULTADO:')
    if i0 < 0 or i1 < 0 or i1 <= i0:
        aborta('verificador: bloque 14 POC5 no hallado')
    verif = verif[:i0] + BLOQUE15_NUEVO + verif[i1:]
    VERIF.write_text(verif, encoding='utf-8')
    print('· OK verificador CDN (GOLDEN + sello al dígito + bloque 15 POC6)')

    # 5. GOLDEN_SHA256.txt
    cab = ('# SHA256 del game.html del linaje vivo integrado (%s, fase %d · '
           'POC6 ronda 6 del casco sobre LA PÓCIMA + DUELO DE MAGIA · golden '
           'regenerado por _sello_poc6.py\n%s\n' % (NUEVA, FASE, sha))
    GOLDEN.write_text(cab, encoding='utf-8')
    print('· OK GOLDEN_SHA256.txt (%s…)' % sha[:12])

    # 6. worklog — sección propia
    sec = ('\n## 3.19.28-POC6 · fase 353 · ronda 6 del casco — «LA PÓCIMA» + '
           'DUELO DE MAGIA (%s)\n\n' % FECHA
           + FASE_NOMBRE + '\n\n')
    WORKLOG.write_text(worklog + sec, encoding='utf-8')
    print('· OK worklog (sección POC6)')


if __name__ == '__main__':
    main()
