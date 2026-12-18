#!/usr/bin/env python3
"""
CRAZY PING PONG · ENSAMBLADOR DEL JUEGO (fase 1 de modularización P0).
Reconstruye public/game.html a partir de src/game/ (wrappers + 14 subsistemas
en core/). Es el ÚNICO camino legítimo para cambiar el juego: se edita el
subsistema en src/game/core/, se ejecuta este script y game.html se regenera.

Uso:
  python3 scripts/build_game.py            # ensaya y compara con el SHA dorado
  python3 scripts/build_game.py --escribir # escribe public/game.html

Garantías:
  · Orden fijo de piezas (ORDER) — un fichero nuevo en core/ NO entra solo.
  · Token de identidad en la primera línea de cada pieza.
  · Si el resultado coincide con src/game/GOLDEN_SHA256.txt → «BYTE-EXACTO».
  · Sin --escribir no toca public/ (ensayo seguro).

FASE 2 (build de inserción): los subsistemas de core/ son MÓDULOS ES reales
(bloques de import generados marcados con DEPS-FASE2 + prefijos export).
Al ensamblar, este script aplica la transformación inversa sobre las piezas
core/: quita los bloques marcados y los prefijos `export ` de columna 0, de
modo que game.html sale BYTE-EXACTO con el mismo ámbito compartido de
siempre. Generación: node scripts/mod_fase2_generar.mjs · grafo:
scripts/mod_fase2_analizar.mjs (src/game/DEPS.json / DEPENDENCIAS.md).
Nota: `export ` en columna 0 dentro de core/ queda RESERVADO al generador.
"""
import hashlib
import json
import os
import re
import sys
from pathlib import Path

RAIZ = Path(os.environ.get('CPP_RAIZ') or '/home/z/my-project')   # r109-b: el default vuelve al REPO VIVO (el fósil upload/ de la era r127 está eliminado) · CPP_RAIZ para clones
SRC = RAIZ / 'src' / 'game'
GAME = RAIZ / 'public' / 'game.html'
GOLDEN = SRC / 'GOLDEN_SHA256.txt'

# ── fase 2: marcas del bloque de imports generado y prefijos export ──
MARK_INI = b'DEPS-FASE2-INICIO'
MARK_FIN = b'DEPS-FASE2-FIN'
RE_EXPORT = re.compile(rb'^export (?=(?:async function\b|function\b|class\b|const\b|let\b|var\b))')
RE_EXPORT_GUARDA = re.compile(rb'(?m)^export (?=(?:async function\b|function\b|class\b|const\b|let\b|var\b))')

def pieza_pura(datos: bytes) -> bytes:
    """Transformación inversa del generador: bloque DEPS fuera + export fuera."""
    lineas = datos.split(b'\n')
    fuera, saltando = [], False
    for l in lineas:
        if MARK_INI in l:
            saltando = True
            continue
        if MARK_FIN in l:
            saltando = False
            continue
        if not saltando:
            fuera.append(RE_EXPORT.sub(b'', l))
    return b'\n'.join(fuera)

# Orden EXACTO de piezas. (fichero, token requerido en su 1.ª línea)
# MOD90 (v3.8.0): los tres MOTORES (c03 audio · c04+c05 física · c09+c09b
# red) ya NO se ensamblan inline: viven en src/game/modules/ (artefactos de
# scripts/gen_mod90.py), se copian a public/modules/ y cargan como módulos
# ES ANTES del monolito (05a). El shim 05b los puentea al único ámbito
# compartido justo tras c02 (mismo timing relativo de la config). Los
# ficheros core/ de esos subsistemas siguen existiendo como WRAPPERS
# solo-Node (SOLO_NODE: reexportan el módulo para los arneses ESM).
ORDER = [
    ('00_head.html',        b'<!DOCTYPE html>'),
    ('01_vendor.html',      b'socket.io.min.js'),
    ('02_importmap.html',   b'importmap'),
    ('03_body.html',        None),                   # marcado de portada
    ('04_boot.html',        b'<script>'),
    ('05a_modules.html',    b'MOD90'),                # carga ordenada de los 3 motores
    ('05_module_open.html', b'type="module"'),
    # ── núcleo del juego (el <script type="module"> vive entre open/close) ──
    ('core/c00_pre_three.js',           b'/* ===='),
    ('core/c01_modelos_3d.js',          b"import * as THREE"),
    ('core/c02_cfg_escena.js',          b'const DIMS'),
    ('05b_mod_shim.js',     b'/* MOD90'),             # shim de los motores al ámbito compartido
    ('core/c06_logros_stats_ia_rival.js', b'const ACHIEVEMENTS'),
    ('core/c07_escena_sala.js',         b'function createRoom'),
    ('core/c08_hall_hud.js',            b'const HALL = {'),
    ('core/c09c_red_social.js',         b'class RedSocial'),
    ('core/c10_menu_saque.js',          b'const MENU_LOGO_SRC'),
    ('core/c11_champloader.js',         b'class ChampLoader'),
    ('core/c12_pingponggame.js',        b'class PingPongGame'),
    ('core/c13_ui_arranque.js',         b'function renderPlayBtn'),
    ('core/c14_carga.js',               b'c14 (VELO DE CARGA'),
    ('06_module_close.html', b'</script>'),
    ('07_tail.html',        b'<script>'),
]

# MOD90 · wrappers SOLO-NODE en core/ (reexportan los módulos para los
# arneses ESM — test_fisica, test_r130, etc. importan sus rutas de
# siempre). Excluidos del ensamblado a propósito.
SOLO_NODE = {
    'core/c03_audio_voz.js', 'core/c04_fisica_ccd.js',
    'core/c05_colisiones_ia_golpeo.js', 'core/c09_red_netlink.js',
    'core/c09b_red_nucleo.js',
}
MODS_SRC = SRC / 'modules'
MODS_PUB = RAIZ / 'public' / 'modules'
MODS_FICHEROS = ('physics_engine.js', 'audio_engine.js', 'net_engine.js',
                 'net_server.js',  # v2 · cliente ligero para servidor autoritativo
                 'avatar_ik.js',   # AVT2 · módulo OPCIONAL del avatar skinned
                 'voz_worker.js')  # r122 · banco de voz fuera del hilo principal

def main() -> None:
    escribir = '--escribir' in sys.argv

    # 1. existen TODAS las piezas y ninguna sobra en core/
    faltan = [n for n, _ in ORDER if not (SRC / n).exists()]
    if faltan:
        sys.exit('FALLO: piezas que faltan:\n  ' + '\n  '.join(faltan))
    en_orden = {n for n, _ in ORDER}
    sobran = [p.name for p in (SRC / 'core').glob('*.js')
              if f'core/{p.name}' not in en_orden and f'core/{p.name}' not in SOLO_NODE]
    if sobran:
        sys.exit('FALLO: ficheros en core/ fuera del ORDER (añádelos a ORDER o bórralos):\n  '
                 + '\n  '.join(sobran))
    # MOD90 · los 3 módulos existen y llevan su identidad en la 1.ª línea
    for mf in MODS_FICHEROS:
        mp = MODS_SRC / mf
        if not mp.exists():
            sys.exit(f'FALLO: falta src/game/modules/{mf} (regenera con scripts/gen_mod90.py)')
        if b'MOD90' not in mp.read_bytes().split(b'\n', 1)[0] and \
           b'MOD90' not in mp.read_bytes()[:800]:
            sys.exit(f'FALLO de identidad: src/game/modules/{mf} no lleva el sello MOD90')

    # 1b. guard de VERSIÓN ÚNICA: los sellos físicos casan con VERSION.json.
    #     La única fuente de verdad de la versión es src/game/VERSION.json y
    #     el único camino para cambiarla es scripts/bump_version.py.
    vjson = SRC / 'VERSION.json'
    if vjson.exists():
        try:
            vdat = json.loads(vjson.read_text(encoding='utf-8'))
            vver = vdat.get('version')
            if vver:
                c00txt = (SRC / 'core/c00_pre_three.js').read_text(encoding='utf-8')
                if c00txt.count(f"const VERSION = '{vver}'") != 1:
                    sys.exit(f'FALLO de versión única: c00_pre_three.js no lleva '
                             f"const VERSION = '{vver}' (VERSION.json). Camino legítimo: "
                             f'python3 scripts/bump_version.py <nueva-versión>')
                bodytxt = (SRC / '03_body.html').read_text(encoding='utf-8')
                if bodytxt.count(f'>V{vver}</span>') != 1:
                    sys.exit(f'FALLO de versión única: el badge #verBadge de 03_body.html '
                             f'no es V{vver}. Camino legítimo: python3 scripts/bump_version.py')
        except json.JSONDecodeError as e:
            sys.exit(f'FALLO: VERSION.json no es JSON válido: {e}')

    # 1c. r126 · PAGES-VERSION.txt: el aviso r98 de versión nueva compara su
    #     sello contra este fichero — SIN él la red de actualización entera
    #     era código muerto (el fetch fallaba y el banner jamás apareció:
    #     el dueño llevaba rondas probando builds viejos del casco).
    if vjson.exists() and vdat.get('version'):
        (RAIZ / 'public' / 'PAGES-VERSION.txt').write_text(
            f"version={vdat['version']}\n", encoding='utf-8')

    # 2. tokens de identidad
    fallos_tok = []
    for nombre, tok in ORDER:
        primera = (SRC / nombre).read_bytes().split(b'\n', 1)[0]
        if tok is not None and tok not in primera:
            fallos_tok.append(f'{nombre}: 1.ª línea sin {tok!r} → {primera[:70]!r}')
    if fallos_tok:
        sys.exit('FALLO de identidad de piezas:\n  ' + '\n  '.join(fallos_tok))

    # 3. ensamblar (fase 2: las piezas core/ pasan por la transformación inversa)
    #    (MOD90: 05a/05b y los wrappers SOLO_NODE se leen como piezas brutas
    #    — solo core/ en ORDER recibe pieza_pura, igual que siempre)
    datos = b''.join(
        pieza_pura((SRC / n).read_bytes()) if n.startswith('core/') else (SRC / n).read_bytes()
        for n, _ in ORDER
    )
    if MARK_INI in datos or MARK_FIN in datos:
        sys.exit('FALLO: restos de bloque DEPS-FASE2 en el ensamblado (marcas desequilibradas)')
    if RE_EXPORT_GUARDA.search(datos):
        sys.exit('FALLO: restos de prefijo export en columna 0 dentro del ensamblado')
    sha = hashlib.sha256(datos).hexdigest()
    print(f'· ensamblado: {len(datos):,} B · sha256 {sha[:16]}…')

    dorado = GOLDEN.read_text(encoding='utf-8').strip().splitlines()
    dorado_sha = next(l.strip() for l in dorado if l and not l.startswith('#'))
    if sha == dorado_sha:
        print('✓ BYTE-EXACTO contra el golden (GOLDEN_SHA256.txt)')
    else:
        print(f'! DIFIERE del golden {dorado_sha[:16]}… (cambio legítimo si editaste src/)')

    # MOD90 · módulos a public/modules/ (escritura atómica, r29) o
    # verificación byte-exacto en ensayo.
    mod_diff = []
    for mf in MODS_FICHEROS:
        fuente = (MODS_SRC / mf).read_bytes()
        destino = MODS_PUB / mf
        if not destino.exists() or destino.read_bytes() != fuente:
            mod_diff.append(mf)
            if escribir:
                MODS_PUB.mkdir(parents=True, exist_ok=True)
                tmp_m = destino.with_name(destino.name + '.tmp')
                tmp_m.write_bytes(fuente)
                os.replace(tmp_m, destino)
    if escribir and mod_diff:
        print(f'✓ public/modules/ ACTUALIZADO ({len(mod_diff)}: ' + ', '.join(mod_diff) + ')')
    elif mod_diff:
        print(f'! public/modules/ DIFIERE de src/game/modules/ ({len(mod_diff)}). '
              'Para aplicar: python3 scripts/build_game.py --escribir')
    else:
        print('✓ public/modules/ sincronizado con src/game/modules/')

    actual = GAME.read_bytes()
    if datos == actual:
        print('✓ public/game.html ya está sincronizado con src/')
        return
    if not escribir:
        print(f'! public/game.html DIFIERE de lo ensamblado ({len(actual):,} B en disco).')
        print('  Ensayo sin escribir. Para aplicar: python3 scripts/build_game.py --escribir')
        sys.exit(1)
    # r29 · el mount del repo NO trunca al sobrescribir (el O_TRUNC no se
    # honra en el filesystem de red): si el build nuevo es MÁS PEQUEÑO que
    # el anterior, quedaban bytes viejos en la cola (build HÍBRIDO — pasó
    # en el bump del 3.6.125: los assets Piper pesan menos que espeak).
    # Escritura ATÓMICA: temp + os.replace (patrón deploy_pages.py).
    tmp = GAME.with_name(GAME.name + '.tmp')
    tmp.write_bytes(datos)
    os.replace(tmp, GAME)
    print(f'✓ public/game.html REGENERADO ({len(datos):,} B)')

if __name__ == '__main__':
    main()
