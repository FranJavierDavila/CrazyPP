#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""CRAZY PING PONG · SELLO RISA1 — 3.19.20-RISA1 · fase 347.

RISA1: risas del rival en Magia/Oeste (informe del dueño: «no escuchamos
las risas del rival cuando perdemos un punto») + «puntoperdido.mp3» al
punto del jugador en TODOS los campeonatos (encargo del dueño).

Situación del árbol de partida (verificada por asserts — aborta si difiere):
  · main avanzó en paralelo durante la investigación: CHAMP-MAP1 (fase
    indocumentada, dígito 3.19.19) — sus rondas paralelas NO re-estamparon
    los gemelos: monolito/sw/PAGES-VERSION quedaron en 3.19.19-CHAMP-MAP1
    mientras c00/03_body/VERSION.json seguían en 3.19.11-CLUB1 (deriva de
    gemelos heredada de CLUB2-1..7 y CHAMP-MAP1).
  · Este sello HECHA la deriva: TODO pasa a 3.19.20-RISA1 (monolito ×2, sw
    CACHE, c00 espejo, badge 03_body espejo, PAGES-VERSION) + VERSION.json
    al día (fase 347 = 338 CLUB1 documentada + 7 dígitos CLUB2-1..7 +
    3.19.18 no documentada + CHAMP-MAP1; los manifests reales se leen del
    árbol: oeste v56 · magia v35 · locura v23 · orbital v16 · halloween
    v4 · valle_neon v4) + regolden + verificador CDN al dígito con bloque
    10 RISA1. Hub INTACTO (el re-anclaje 3×sello+3×tag es de rondas de
    Release, como F332).

Uso: python3 scripts/_sello_risa1.py   (idempotencia NO garantizada).
"""
import hashlib
import json
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
VIEJO_MONO = '3.19.19-CHAMP-MAP1'
VIEJO_TWIN = '3.19.11-CLUB1'
NUEVA = '3.19.20-RISA1'
FASE = 347
FECHA = '2026-12-27'
FASE_NOMBRE = (
    'RISA1 · fase 347 · RISAS DEL RIVAL EN MAGIA/OESTE + «PUNTOPERDIDO.MP3» '
    'EN TODOS LOS CAMPEONATOS (informe del dueño: «en los campeonatos de '
    'magia y Oeste no escuchamos las risas del rival cuando perdemos un '
    'punto» — auditoría: los archivos risas.mp3 NUNCA se perdieron, están '
    'en el árbol y en el CDN byte a byte; la cadena núcleo→norma r57→módulo '
    '→SDK estaba viva headless 12/12 — las causas del silencio en el casco '
    'eran (a) el SDK createSfx NO re-decodificaba un AudioBuffer tras la '
    'reconstrucción del AudioContext de la Quest (tryFreshRunning): buffer '
    'de ctx muerto = silencio PERMANENTE de ese archivo hasta recargar — '
    'curado con caché por ctx + suelta-y-re-decodifica al fallo del disparo '
    '(patrón _rivalBufs.ctx del núcleo); (b) el anti-spam de 3,2 s de las '
    'risas se tragaba la risa del PUNTO tras la risa del aviso de superpoder '
    '(Oeste ríe al anunciar el poder) o del cierre de prueba (Magia) — la '
    'risa del punto ahora LIMPIA el sello y SIEMPRE suena. Encargo 2: '
    '«para todos los campeonatos cuando el rival pierde un punto debe '
    'soltar el sonido puntoperdido.mp3» — nuevo one-shot por ARCHIVO en el '
    'motor (puntoPerdido, patrón _playRivalBuffer con caché por ctx y '
    'throttle 1,6 s) disparado por el núcleo (gemelo c12+monolito) al '
    'cerrar un punto del campeonato activo a favor del jugador; MP3 del '
    'dueño (43,0 KB · 1,34 s · 256 kbps) en assets/puntoperdido.mp3. '
    'Sello HECHA la deriva de gemelos heredada de CLUB2/CHAMP-MAP1 (c00 y '
    '03_body en 3.19.11-CLUB1 → 3.19.20-RISA1, monolito y sw en '
    '3.19.19-CHAMP-MAP1 → 3.19.20-RISA1). Hub INTACTO. Física c04/c05 y '
    'árbitro c06 INTACTOS (2cefe047).')
GOLDEN_VIEJO_JSON = ('eeea3fe94da0a344a25d4598a1a31d121f77736cbfa23263796e591'
                     'fa1dd2fdb')

C00 = RAIZ / 'src/game/core/c00_pre_three.js'
BODY = RAIZ / 'src/game/03_body.html'
SWJS = RAIZ / 'public/sw.js'
GAME = RAIZ / 'public/game.html'
VJSON = RAIZ / 'src/game/VERSION.json'
GOLDEN = RAIZ / 'src/game/GOLDEN_SHA256.txt'
PAGESV = RAIZ / 'public/PAGES-VERSION.txt'
VERIF = RAIZ / 'scripts/avt5_verifica_cdn.py'
WORKLOG = RAIZ / 'worklog.md'
CACHE_VIEJO = "const CACHE = 'crazypp-v%s'" % VIEJO_MONO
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
    game, sw, c00, body = (lee(GAME), lee(SWJS), lee(C00), lee(BODY))
    pagesv, verif, worklog = lee(PAGESV), lee(VERIF), lee(WORKLOG)
    vdat = json.loads(VJSON.read_text(encoding='utf-8'))

    # 0. asserts de estado
    if vdat.get('version') != VIEJO_TWIN or vdat.get('golden') != GOLDEN_VIEJO_JSON:
        aborta('VERSION.json no está en %s con golden eeea3fe9… (¿sello ya '
               'emitido?)' % VIEJO_TWIN)
    if game.count(VIEJO_MONO) != 2:
        aborta('game.html: sello CHAMP-MAP1 ≠ ×2 (%d)' % game.count(VIEJO_MONO))
    if c00.count("const VERSION = '%s'" % VIEJO_TWIN) != 1:
        aborta('c00: const VERSION no está en %s (deriva ya hecha?)' % VIEJO_TWIN)
    if body.count('>V%s</span>' % VIEJO_TWIN) != 1:
        aborta('03_body: badge no está en V%s' % VIEJO_TWIN)
    if NUEVA in game or NUEVA in sw or NUEVA in c00:
        aborta('rastro de sello %s no esperado' % NUEVA)
    print('· estado OK: monolito CHAMP-MAP1 ×2 · gemelos CLUB1 (deriva '
          'documentada) · VERSION.json %s' % vdat['version'])

    # 1. sellos físicos
    game = sustituye('monolito · sello de versión (×2: badge + const)',
                     game, VIEJO_MONO, NUEVA, 2)
    sw = sustituye('sw.js · CACHE', sw, CACHE_VIEJO, CACHE_NUEVO, 1)
    c00 = sustituye('c00_pre_three.js (espejo) · const VERSION — HECHA la '
                    'deriva (CLUB1→RISA1)', c00,
                    "const VERSION = '%s'" % VIEJO_TWIN,
                    "const VERSION = '%s'" % NUEVA, 1)
    body = sustituye('03_body.html (espejo) · badge — HECHA la deriva',
                     body, '>V%s</span>' % VIEJO_TWIN,
                     '>V%s</span>' % NUEVA, 1)
    pagesv = sustituye('PAGES-VERSION.txt · version=', pagesv,
                       'version=%s' % VIEJO_MONO,
                       'version=%s' % NUEVA, 1)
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
    vdat['manifests'] = {'oeste': 56, 'magia': 35, 'locura': 23,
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

    # 4. verificador CDN al dígito + bloque 10 RISA1
    verif = verif.replace("GOLDEN = \"eeea3fe94da0a344a25d4598a1a31d121f77736c"
                          "bfa23263796e591fa1dd2fdb\"",
                          "GOLDEN = \"%s\"" % sha)
    verif = verif.replace('3.19.11-CLUB1', NUEVA)
    verif = verif.replace('V3.19.11-CLUB1', 'V' + NUEVA)
    verif = verif.replace('crazypp-v3.19.11-CLUB1', 'crazypp-v' + NUEVA)
    bloque = (
        '\nprint("10) RISA1 · puntoperdido + sello al dígito")\n'
        'r10 = http_get(U("assets/puntoperdido.mp3"))\n'
        'chk(r10 and len(r10) == 43008, "puntoperdido.mp3 en el CDN (43,008 B '
        'byte-exacto del dueño)")\n'
        'chk(b"puntoPerdido" in gh, "puntoPerdido() dentro del game.html '
        'servido")\n'
        'ae = http_get(U("modules/audio_engine.js"))\n'
        'chk(ae and b"puntoPerdido" in ae, "audio_engine servido lleva '
        'puntoPerdido()")\n'
        'sk = http_get(U("championships/sdk/champ_sdk.js"))\n'
        'chk(sk and b"bufCtx" in sk, "champ_sdk servido lleva el guard RISA1 '
        'de ctx (bufCtx)")\n'
        'mg = http_get(U("championships/magia/index.js"))\n'
        'chk(mg and b"_lastLaugh = 0" in mg, "magia servida lleva el sello '
        'RISA1 de la risa del punto")\n'
        'oe = http_get(U("championships/oeste/index.js"))\n'
        'chk(oe and b"_playLaugh(0.75, true)" in oe, "oeste servido lleva la '
        'risa del punto siempre audible")\n'
        'chk("crazypp-v%s" in sw.decode("utf-8", "ignore"), "CACHE crazypp-v%s '
        'al dígito RISA1")\n' % (NUEVA, NUEVA)
    )
    if 'bloque 10' not in verif:
        # inserta el bloque ANTES del resumen final (última línea print)
        idx = verif.rfind('print("')
        if idx < 0:
            aborta('verificador: no hallé el resumen final')
        verif = verif[:idx] + bloque + '\n' + verif[idx:]
    VERIF.write_text(verif, encoding='utf-8')
    print('· OK verificador CDN (GOLDEN + sello al dígito + bloque 10 RISA1)')

    # 5. GOLDEN_SHA256.txt
    cab = ('# SHA256 del game.html del linaje vivo integrado (%s, fase %d · '
           'RISA1 risas del rival en Magia/Oeste + puntoperdido.mp3 en todos '
           'los campeonatos · golden regenerado por _sello_risa1.py\n%s\n'
           % (NUEVA, FASE, sha))
    GOLDEN.write_text(cab, encoding='utf-8')
    print('· OK GOLDEN_SHA256.txt (%s…)' % sha[:12])

    # 6. worklog — sección propia
    sec = (
        '\nRISA1 (w/risas-puntoperdido · zcode-audio · 2026-12-27): informe '
        'del dueño sobre el staging: «en los campeonatos de magia y Oeste no '
        'escuchamos las risas del rival cuando perdemos un punto. Los '
        'archivos de risas de cada uno de esos rivales estaban subidos, si '
        'los has perdido los subimos otra vez. Para todos los campeonatos '
        'cuando el rival pierde un punto debe soltar el sonido '
        'puntoperdido.mp3». AUDITORÍA PRIMERO (sin inventar): los archivos '
        'NUNCA se perdieron — championships/magia/assets/risas.mp3 (31,916 B '
        'ID3) y championships/oeste/assets/risas.mp3 (114,240 B MPEG) en el '
        'árbol y en el CDN staging byte a byte (200 OK), + enfado.mp3 de '
        'ambos también servidos. La cadena núcleo (rivalEmocion r57) → '
        'norma → módulo → SDK play("risas.mp3") está VIVA headless: sonda '
        'scripts/sonda_risas_magia_oeste.py 12/12 PASS en el tip (estado '
        'laughing · play intentado · disparo REAL con buffer 1,94 s magia / '
        '2,86 s oeste · cadena laughing→victory · 2.º punto también ríe). '
        'CAUSAS DEL SILENCIO EN EL CASCO CURADAS: (a) SDK createSfx sin '
        're-decodificación tras la reconstrucción del AudioContext de la '
        'Quest (tryFreshRunning del núcleo: ctx nacido suspendido dentro de '
        'la sesión XR / watchdog / re-bind VR) — un buffer decodificado por '
        'un ctx muerto puede fallar al dispararse en el vivo y pedir() jamás '
        'lo re-pedía (bufs[name] existía): silencio PERMANENTE de ese '
        'archivo hasta recargar; cura: bufCtx por nombre + suelta-y-re-decod'
        'ifica si el ctx cambió o si el disparo falla con buffer en mano '
        '(patrón _rivalBufs.ctx del núcleo) — público/championships/sdk/'
        'champ_sdk.js (los campeonatos no tienen gemelo src). (b) ANTI-SPAM: '
        'el aviso de superpoder del Oeste ríe (_playLaugh 0,9) y el cierre '
        'de prueba del Magia también — su sello de 3,2 s se tragaba la risa '
        'del punto perdido justo después (el poder ESTORBA el golpeo: el '
        'punto muere dentro de la ventana); cura: la risa del PUNTO limpia '
        'el sello (oeste _playLaugh(vol, esPunto) con esPunto=true desde '
        'rivalEmocion · magia _lastLaugh=0 en rivalEmocion laughing) y '
        'SIEMPRE suena. ENCARGO 2: nuevo one-shot por ARCHIVO en el motor '
        'de audio (puntoPerdido, patrón _playRivalBuffer: caché POR ctx con '
        're-decodificación, throttle 1,6 s, gain 0,9 por el bus de efectos) '
        'disparado por el núcleo al cerrar un punto del campeonato activo a '
        'FAVOR del jugador (winner player) — gemelo c12_pingponggame.js + '
        'monolito game.html (doctrina AUD18-A, parche idéntico) — con el '
        'MP3 del dueño en assets/puntoperdido.mp3 (43,008 B · 1,344 s · 256 '
        'kbps · MPEG ff fb d4, subido a upload/ por el dueño el 26-12). QA: '
        'node --check audio_engine + champ_sdk + c12 + magia + oeste OK · '
        'sonda risas 16/16 PASS tras el parche (ahora con la aserción '
        'tiene()) · sonda AUD18-unif regression TODO PASS · sonda '
        'puntoperdido nueva (magia+oeste): punto del jugador → fetch+decode '
        '+ disparo REAL 1,34 s en ambos. SELLO 3.19.20-RISA1 (fase 347, '
        'scripts/_sello_risa1.py): monolito ×2 + sw CACHE crazypp-v%s + '
        'PAGES-VERSION + HECHA la deriva de gemelos heredada de '
        'CLUB2-1..7/CHAMP-MAP1 (c00 y 03_body estaban en 3.19.11-CLUB1 '
        'mientras monolito/sw iban en 3.19.19-CHAMP-MAP1) + VERSION.json '
        'al día (manifests reales: oeste 56 · magia 35 · locura 23 · '
        'orbital 16 · halloween 4 · valle_neon 4) + regolden golden %s '
        '(%s B) + verificador CDN al dígito con bloque 10 RISA1. Hub '
        'INTACTO (el re-anclaje 3×sello+3×tag es de rondas de Release, '
        'patrón F332). Física c04/c05 y árbitro c06 INTACTOS (2cefe047).\n'
        % (NUEVA, sha, '{:,}'.format(tam))
    )
    WORKLOG.write_text(worklog + sec, encoding='utf-8')
    print('· OK worklog.md (sección RISA1)')

    print('SELLO %s EMITIDO (fase %d · golden %s… · %s B)'
          % (NUEVA, FASE, sha[:12], '{:,}'.format(tam)))


if __name__ == '__main__':
    main()
