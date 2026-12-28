#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""CRAZY PING PONG · SELLO MAGIA3 — 3.19.23-MAGIA3 · fase 348.

MAGIA3: etapa 2 del campeonato de la Magia REDISEÑADA «LA PÓCIMA» con los
artefactos del dueño (elementos.zip · 20 ficheros · montaje según mockup.jpg).

Situación del árbol de partida (verificada por asserts — aborta si difiere):
  · monolito (game.html ×2) y sw CACHE en 3.19.22-RISA3 (RISA2/RISA3 fueron
    fixes de módulo con re-estampado de deploy, sin sello de fase).
  · gemelos (c00 const VERSION + badge 03_body) aún en 3.19.20-RISA1 — deriva
    heredada de RISA2/RISA3. Este sello la HECHA: TODO pasa a 3.19.23-MAGIA3.
  · VERSION.json en 3.19.20-RISA1 · fase 347 · golden 0f93f91d…; manifests
    reales leídos del árbol (oeste v56 · magia v36 · locura v23 · orbital v16
    · halloween v4 · valle_neon v4).
  · verificador CDN aún en RISA1 (deriva del verificador, igual de heredada):
    GOLDEN + sellos + bloque 11 MAGIA3.

Uso: python3 scripts/_sello_magia3.py   (idempotencia NO garantizada).
"""
import hashlib
import json
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
VIEJO_MONO = '3.19.22-RISA3'
VIEJO_TWIN = '3.19.20-RISA1'
NUEVA = '3.19.23-MAGIA3'
FASE = 348
FECHA = '2026-12-29'
FASE_NOMBRE = (
    'MAGIA3 · fase 348 · ETAPA 2 DE LA MAGIA REDISEÑADA «LA PÓCIMA» CON LOS '
    'ARTEFACTOS DEL DUEÑO (elementos.zip · 20 ficheros · montaje según '
    'mockup.jpg): receta de SIEMPRE 12 unidades repartidas al azar entre los 9 '
    'ingredientes (i1..i9, los que no tocan quedan a 0, contadores x/N sobre '
    'el banner receta.png) · 4 minutos de reloj con alerta sonora en los 20 s '
    'finales · GRAN CALDERO (caldero_magico.glb) que escupe la bola como '
    'BURBUJAS a la mesa de madera (mesa_madera.glb) donde bota en espera · 5 '
    'mesitas (mesita.png) al frente (~4 m) con MÁXIMO 2 frascos visibles '
    '(frasco.png + 1 ingrediente aleatorio recortado DETRÁS, ~5 s de vida) · '
    'WIZARD (wizard_receta.png) al centro marcando en su pergamino el '
    'ingrediente a coger (SOLO necesarios; puede mostrar uno YA COMPLETO → el '
    'disparo de la BARITA barita_magica.glb en la mano libre le obliga a '
    'escoger otro válido y muestra wizard_alcanzado.png 2 s) · acierto = '
    'frasco roto + ingrediente volando al caldero + humo claro + enfado.mp3 · '
    'fallo = mismo romper + humo OSCURO que dificulta la visión 5 s + risa '
    'burlona (risas.mp3, cauce RISA1) · escenario envolvente OSCURO con polvo '
    'flotando (220 motas con map, AAA-3), suelo.png tileable con viñeta y '
    'fondo.png con fundidos al negro. GLB por el cauce AAA-2: barita '
    '417.770→25.321 tris (meshopt simplify), caldero/mesa con texturas JPEG '
    '1024 — los tres ≤ 1 MB (presupuesto AAA-2 ≤ 2,5 MB). La etapa 4 «LA BOLA '
    'LOCA SE ESCAPA» queda INTACTA. Sello HECHA la deriva de gemelos heredada '
    'de RISA2/RISA3 (c00 y 03_body en 3.19.20-RISA1 → 3.19.23-MAGIA3, '
    'monolito y sw en 3.19.22-RISA3 → 3.19.23-MAGIA3) + verificador CDN '
    're-anclado (estaba en RISA1) + bloque 11 MAGIA3. Hub INTACTO. Física '
    'c04/c05 y árbitro c06 INTACTOS (2cefe047).')
GOLDEN_VIEJO_JSON = ('0f93f91d9c8156e481c834d910f07649cbc697951aef2612c2446aa'
                     '104655500')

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
        aborta('VERSION.json no está en %s con golden 0f93f91d… (¿sello ya '
               'emitido?)' % VIEJO_TWIN)
    if game.count(VIEJO_MONO) != 2:
        aborta('game.html: sello RISA3 ≠ ×2 (%d)' % game.count(VIEJO_MONO))
    if c00.count("const VERSION = '%s'" % VIEJO_TWIN) != 1:
        aborta('c00: const VERSION no está en %s (deriva ya hecha?)' % VIEJO_TWIN)
    if body.count('>V%s</span>' % VIEJO_TWIN) != 1:
        aborta('03_body: badge no está en V%s' % VIEJO_TWIN)
    if NUEVA in game or NUEVA in sw or NUEVA in c00:
        aborta('rastro de sello %s no esperado' % NUEVA)
    print('· estado OK: monolito RISA3 ×2 · gemelos RISA1 (deriva heredada de '
          'RISA2/RISA3) · VERSION.json %s' % vdat['version'])

    # 1. sellos físicos
    game = sustituye('monolito · sello de versión (×2: badge + const)',
                     game, VIEJO_MONO, NUEVA, 2)
    sw = sustituye('sw.js · CACHE', sw, CACHE_VIEJO, CACHE_NUEVO, 1)
    c00 = sustituye('c00_pre_three.js (espejo) · const VERSION — HECHA la '
                    'deriva (RISA1→MAGIA3)', c00,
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
    vdat['manifests'] = {'oeste': 56, 'magia': 36, 'locura': 23,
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

    # 4. verificador CDN al dígito + bloque 11 MAGIA3 (estaba en RISA1)
    verif = verif.replace('3.19.20-RISA1', NUEVA)
    verif = verif.replace('V3.19.20-RISA1', 'V' + NUEVA)
    verif = verif.replace('crazypp-v3.19.20-RISA1', 'crazypp-v' + NUEVA)
    verif = verif.replace(
        'GOLDEN = "0f93f91d9c8156e481c834d910f07649cbc697951aef2612c2446aa104655500"',
        'GOLDEN = "%s"' % sha)
    bloque = (
        '\nprint("11) MAGIA3 · LA PÓCIMA al dígito")\n'
        'mg = get("championships/magia/index.js", binario=True)\n'
        'chk(mg and b"class PocimaMagia" in mg, "magia servida lleva la clase '
        'PocimaMagia (MAGIA3)")\n'
        'chk(mg and b"assets/pocima/" in mg, "magia servida precarga '
        'assets/pocima/")\n'
        'chk(mg and b"_generaReceta" in mg, "magia servida lleva la receta de '
        '12 unidades")\n'
        'man = get("championships/magia/manifest.json", binario=True)\n'
        'chk(man and b\'"version": 36\' in man, "manifest de magia en v36 '
        '(MAGIA3)")\n'
        'chk(man and b"totalIng" in man and b"12" in man, "manifest receta '
        'totalIng 12")\n'
        'for f, sz in [("caldero_magico.glb", 640980), ("mesa_madera.glb", '
        '711696), ("barita_magica.glb", 941912)]:\n'
        '    g3 = get("championships/magia/assets/pocima/" + f, binario=True)\n'
        '    chk(g3 and len(g3) == sz, f + " en el CDN byte-exacto (" + '
        'str(sz) + " B)")\n'
        'i3 = get("championships/magia/assets/pocima/i3.png", binario=True)\n'
        'chk(i3 and len(i3) == 66242, "i3.png de la pócima en el CDN '
        '(66,242 B)")\n'
        'chk("crazypp-v%s" in sw.decode("utf-8", "ignore"), "CACHE crazypp-v%s '
        'al dígito MAGIA3")\n' % (NUEVA, NUEVA)
    )
    if 'bloque 11' not in verif:
        idx = verif.rfind('print("RESULTADO:')
        if idx < 0:
            aborta('verificador: no hallé el RESULTADO final')
        verif = verif[:idx] + bloque + '\n' + verif[idx:]
        verif = verif.replace(
            'print("RESULTADO:", "CDN TODO OK (%s)" if ok else "CON FALLOS")' % NUEVA,
            'print("RESULTADO:", "CDN TODO OK (%s)" if ok else "CON FALLOS")' % NUEVA)
    VERIF.write_text(verif, encoding='utf-8')
    print('· OK verificador CDN (GOLDEN + sello al dígito + bloque 11 MAGIA3)')

    # 5. GOLDEN_SHA256.txt
    cab = ('# SHA256 del game.html del linaje vivo integrado (%s, fase %d · '
           'MAGIA3 etapa 2 «LA PÓCIMA» con los artefactos del dueño · golden '
           'regenerado por _sello_magia3.py\n%s\n'
           % (NUEVA, FASE, sha))
    GOLDEN.write_text(cab, encoding='utf-8')
    print('· OK GOLDEN_SHA256.txt (%s…)' % sha[:12])

    # 6. worklog — sección propia
    sec = (
        '\nMAGIA3 (w/magia-etapa2-pocima · zcode-magia3 · 2026-12-29): encargo '
        'del dueño con elementos.zip (20 ficheros: caldero_magico.glb · '
        'mesa_madera.glb · barita_magica.glb · mesita.png · receta.png · '
        'frasco.png · i1..i9.png · wizard_receta.png · wizard_alcanzado.png · '
        'fondo.png · suelo.png · mockup.jpg): «Tenemos que rediseñar las '
        'pruebas de habilidad del campeonato de la Magia, vamos a empezar por '
        'la etapa 2, en la que debemos construir una pócima a partir de unos '
        'frascos de cristal con los 9 ingredientes que lo forman». '
        'IMPLEMENTACIÓN (módulo v36, clase PocimaMagia sustituye a '
        'RecetaGrimorio — misma clase de etapa, misma telemetría prueba=receta): '
        'receta SIEMPRE de 12 unidades entre 5-7 ingredientes de 9 (cnt/done '
        'por ingrediente, contadores x/N sobre los marcos medidos de '
        'receta.png: centro 94+105·k) · reloj 240 s con alerta sonora en los '
        '20 s finales (pitido por segundo + aviso ÚLTIMOS 20 SEGUNDOS) · bola '
        'nueva = BURBUJA en la boca del caldero → vuelo bezier → bote en '
        'espera sobre la mesa de madera (patrón hold v2.62) · 5 mesitas '
        '(mesita.png) al frente con MÁX. 2 frascos (pool de 2, vida 5 s, '
        'fade in/out, contenido 45%% anunciado · 30%% otro necesario · 25%% '
        'cualquiera de los 9) · wizard con pergamino marcando el anunciado '
        '(icono del ingrediente SOBRE el pergamino del arte; SOLO necesarios; '
        'puede mostrar uno completo = confusión del dueño → barita) · BARITA '
        'en la MANO LIBRE (patrón _freeGunApply del Oeste: gunMounts[fh], '
        'garra calibrada hacia -Z del grip, escala 0,36 m; gatillo vía '
        'serveTrigger) → rayo punta+WYSIWYG contra el plano del wizard → '
        'wizard_alcanzado.png 2 s + re-anuncio VÁLIDO · acierto: frasco roto '
        '(mismo efecto en acierto y fallo) + ingrediente volando al caldero '
        '(sprite con SU arte) + humo claro + enfado.mp3 · fallo: humo OSCURO '
        '5 s delante del jugador + risas.mp3 (cauce RISA1) · estrellas 3/2/1 '
        'por fallos · escenario OSCURO envolvente: suelo.png tileable con '
        'viñeta pintada, fondo.png con fundidos a negro en los 4 bordes, '
        'techo/laterales negros, sala y mesa de ping-pong OCULTAS (AAA-7F: '
        'ocultación CONTINUA de los hijos del room — la autocuración del '
        'núcleo re-muestra roomGroup.visible cada frame), polvo flotando (220 '
        'motas PointsMaterial con map, AAA-3) · BUG HALLADO EN VIVO por '
        'captura headless: _haloT sin inicializar → NaN en frascos/motas/glow '
        '(posiciones NaN = invisibles e incolidibles) — la sonda no lo pilló '
        'porque sobrescribía las posiciones; corregido en constructor. '
        'ASSETS OPTIMIZADOS (cauce AAA-2, scripts/magia2_opt/): barita '
        '15,9 MB·417.770 tris → 0,92 MB·25.321 tris (gltf-transform weld + '
        'simplify meshopt ratio 0.045), caldero 3,03→0,63 MB y mesa 3,24→0,69 '
        'MB (texturas PNG→JPEG 1024 embebidas, geometría intacta), '
        'fondo/wizards → webp (alpha preservada) — total assets/pocima/ 5,0 '
        'MB, los 3 GLB ≤ presupuesto 2,5 MB. QA: node --check módulo OK · '
        'PERF INVARIANTS 669/669 · probe_magia3_int.py (arnés Playwright '
        'nuevo, cauce CHAMP-MAP1: intro marcada vista + _launchingFromMap) '
        '43/43 PASS con GOLPEOS REALES (burbuja→bote→vuelo→frasco roto x2 · '
        'cortina de humo · barita · confusión · 12 entregas → erupción → 2★ · '
        'etapa persistida → mapa) + ESCAPE intacta + 0 pageerrors propios · '
        'captura visual del canvas contra el mockup del dueño (frascos con '
        'ingrediente dentro · wizard · banner x/N · caldero · suelo viñeta). '
        'SELLO 3.19.23-MAGIA3 (fase 348, scripts/_sello_magia3.py): monolito '
        '×2 + sw CACHE crazypp-v%s + PAGES-VERSION + HECHA la deriva de '
        'gemelos heredada de RISA2/RISA3 (c00 y 03_body en 3.19.20-RISA1 → '
        '3.19.23-MAGIA3) + VERSION.json al día (manifests reales: oeste 56 · '
        'magia 36 · locura 23 · orbital 16 · halloween 4 · valle_neon 4) + '
        'regolden golden %s (%s B) + verificador CDN re-anclado (estaba en '
        'RISA1, deriva heredada) con bloque 11 MAGIA3. Hub INTACTO. Física '
        'c04/c05 y árbitro c06 INTACTOS (2cefe047).\n'
        % (NUEVA, sha, '{:,}'.format(tam))
    )
    WORKLOG.write_text(worklog + sec, encoding='utf-8')
    print('· OK worklog.md (sección MAGIA3)')

    print('SELLO %s EMITIDO (fase %d · golden %s… · %s B)'
          % (NUEVA, FASE, sha[:12], '{:,}'.format(tam)))


if __name__ == '__main__':
    main()
