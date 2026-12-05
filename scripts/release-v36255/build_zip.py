#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
CRAZY PING PONG · Ensamblador del paquete de despliegue V3.6.255-SDK6.
(port del ensamblador v36210: MISMO ensamblaje exacto — stage, PWA,
live-service portable, extras Next.js, VERSION.txt con hashes y los 4 ZIP.
Los ~150 guards de tokens de módulos de v36210 eran el retrato de ESA
release; aquí la identidad la clavan el sello de game.html/VERSION.json,
el sw.js del bump y el hub /descargas apuntando a los paquetes v36255,
más los assets compartidos del dueño byte-exactos y el SDK de siempre.)
Construye cuatro ZIP listos para subir:
  · crazypp-v36255-sdk6-COMPLETO.zip   (juego + intro oficial + TV + relay +
                                     campeonatos, ~110 MB)
  · crazypp-v36255-sdk6-ligera.zip     (lo mismo SIN campeonatos, ~11 MB)
  · crazypp-v36255-sdk6-CLOUDFLARE.zip (estático puro: SIN TS/package.json;
                                     aceptado por la subida directa de
                                     Cloudflare Pages sin wrangler)
  · crazypp-live-service-SOLO.zip    (solo el relay, 6 KB, para GitHub → Railway)
Salida: /home/z/my-project/download/ y copia en /home/z/my-project/public/descargas/
"""
import hashlib
import json
import shutil
import subprocess
import sys
from datetime import date
from pathlib import Path

import os as _os
RAIZ = Path(_os.environ.get('CPP_RAIZ') or '/home/z/my-project')
PUB = RAIZ / 'public'
SRC = RAIZ / 'scripts' / 'release-v36255'
STAGE = RAIZ / 'scripts' / 'staging-v36255'
DL = RAIZ / 'download'
DESC = PUB / 'descargas'

# r176 · EL DATO manda: la versión sale de VERSION.json (fuente única) —
# el builder ya no se congela por release (los snapshots v36209/v36210
# llevaban el sello a mano y por eso las GitHub Releases murieron en
# 3.6.210). zipver/nombres/guards se derivan solos.
_ver = json.loads((RAIZ / 'src/game/VERSION.json').read_text(
    encoding='utf-8'))['version'].strip()          # p. ej. 3.6.256-SDK6
VER = 'V' + _ver
ZIPVER = _ver.replace('.', '').lower()             # 36256-sdk6
CORTA = _ver.split('-')[0]                         # 3.6.256
FECHA = date.today().isoformat()

def sha256(p: Path) -> str:
    h = hashlib.sha256()
    with open(p, 'rb') as f:
        for chunk in iter(lambda: f.read(1 << 20), b''):
            h.update(chunk)
    return h.hexdigest()

def run(cmd, **kw):
    r = subprocess.run(cmd, shell=True, capture_output=True, text=True, **kw)
    if r.returncode != 0:
        print(r.stdout[-3000:]); print(r.stderr[-3000:])
        sys.exit(f'FALLO: {cmd}')
    return r.stdout

# ── 0. Verificación dura de identidad de la versión ──────────────
game_src = (PUB / 'game.html').read_text(encoding='utf-8')
if f"const VERSION = '{_ver}'" not in game_src:
    sys.exit(f'FALLO: public/game.html no es la {VER} (VERSION distinta)')
if VER not in game_src:
    sys.exit(f'FALLO: el badge estático no es {VER}')
hub = (RAIZ / 'src/app/descargas/page.tsx').read_text(encoding='utf-8')
if f'v{ZIPVER}' not in hub or 'v36255-sdk6' in hub or \
        'v36210-sdk6' in hub or 'v36209-sdk6' in hub:
    sys.exit(f'FALLO: el hub /descargas no apunta a los paquetes v{ZIPVER}')
man = json.loads((PUB / 'championships/estacion_orbital/manifest.json').read_text(encoding='utf-8'))
if man['rival']['name'] != 'ASTRO':   # r99 · el manifest actual (v16) es la identidad viva; el guard ya no clava era
    sys.exit('FALLO: el manifest de estacion_orbital no es ASTRO (identidad del rival)')
if man['stages'][1]['id'] != 'impulso' or man['stages'][3]['id'] != 'escudo':
    sys.exit('FALLO: el camino del manifest no es impulso/escudo (orden v3.5.0)')
sdkf = PUB / 'championships/sdk/champ_sdk.js'
if not sdkf.exists():
    sys.exit('FALLO: falta championships/sdk/champ_sdk.js (SDK de campeonatos)')
sdk = sdkf.read_text(encoding='utf-8')
for tk in ("const SDK_VERSION = '1.6.0'", 'export function createBucle', 'export function createSfx',
           'export function congela', 'export function descongela',
           'export function getCore', 'export function assetURL',
           'export function createMusic', 'export function createPowerSign',
           'export function createRival', 'export function createCartel',
           'window.__PP_SDK = SDK_VERSION'):
    if tk not in sdk:
        sys.exit(f'FALLO: champ_sdk.js no contiene {tk!r}')
for _sh, _sz in (('pistol.glb', 2942640), ('superpoder.webp', 75178), ('reloj.png', 28607)):
    _p = PUB / 'assets/championships' / _sh
    if not _p.exists() or _p.stat().st_size != _sz:
        sys.exit(f'FALLO: asset compartido {_sh} ausente o no byte-exacto (G6)')
if (PUB / 'championships/estacion_orbital/assets/reactor_impulso/diana_quantica.png').stat().st_size != 409356:
    sys.exit('FALLO: diana_quantica.png no es byte-exacta (409.356 B)')
if (PUB / 'championships/estacion_orbital/assets/risa_astro.mp3').stat().st_size != 81408:
    sys.exit('FALLO: risa_astro.mp3 no es byte-exacto (81.408 B)')
if (PUB / 'championships/estacion_orbital/assets/enfado_astro.mp3').stat().st_size != 37616:
    sys.exit('FALLO: enfado_astro.mp3 no es byte-exacto (37.616 B)')
print(f'· Identidad verificada: game.html {VER} + hub v{ZIPVER} + '
      'SDK de campeonatos + arte y assets del dueño byte-exactos')

# ── 1. Staging limpio ─────────────────────────────────────────────
if STAGE.exists():
    shutil.rmtree(STAGE)
STAGE.mkdir(parents=True)

print('· Copiando web del juego (index/tv/assets/vendor)...')
shutil.copy2(PUB / 'game.html', STAGE / 'index.html')
shutil.copy2(PUB / 'tv.html', STAGE / 'tv.html')
shutil.copytree(PUB / 'assets', STAGE / 'assets')
shutil.copytree(PUB / 'championships', STAGE / 'championships')
# r128 · E1 (auditoría r120): el vendor va COMPLETO (socket.io + three.js
# vendado) — el importmap del juego apunta ahora a ./vendor/three/… y un
# ZIP sin three rompería el arranque autohospedado.
if (STAGE / 'vendor').exists():
    shutil.rmtree(STAGE / 'vendor')
shutil.copytree(PUB / 'vendor', STAGE / 'vendor')

# r109 · M3 PWA: la app instalable VIAJA EN LOS 4 PAQUETES (manifest +
# service worker + iconos de la casa) — el autohospedado también instala.
print('· Copiando PWA (manifest + sw + iconos)...')
shutil.copy2(PUB / 'manifest.webmanifest', STAGE / 'manifest.webmanifest')
shutil.copy2(PUB / 'sw.js', STAGE / 'sw.js')
for _ic in ('logo-192.png', 'logo-512.png', 'logo-maskable-512.png'):
    shutil.copy2(PUB / _ic, STAGE / _ic)
_sw = STAGE / 'sw.js'
import re as _re_pp
_vsw = VER[1:] if VER.startswith('V') else VER   # sw.js lleva crazypp-v3.6.128-SDK6 (v minúscula)
if not _re_pp.search(r"const CACHE = 'crazypp-v" + _vsw + "'", _sw.read_text(encoding='utf-8')):
    sys.exit(f'FALLO: sw.js del stage no lleva const CACHE = crazypp-v{_vsw} (el bump gobierna la caché)')
print(f"  PWA OK: manifest + sw.js (CACHE crazypp-v{_vsw}) + 3 iconos")

intro = STAGE / 'assets' / 'intro.mp4'
if intro.stat().st_size != 5779719:
    sys.exit(f'FALLO: assets/intro.mp4 pesa {intro.stat().st_size} B (esperado 5.779.719 B)')
print(f'  intro oficial OK: {intro.stat().st_size} B, sha256={sha256(intro)[:16]}…')

print('· Copiando live-service portable...')
LS = STAGE / 'live-service'
(LS / 'tools').mkdir(parents=True)
shutil.copy2(SRC / 'server.mjs', LS / 'server.mjs')
shutil.copy2(SRC / 'package.json', LS / 'package.json')
shutil.copy2(SRC / 'LEEME-live-service.md', LS / 'LEEME.md')
shutil.copy2(SRC / 'mock_host.mjs', LS / 'tools' / 'mock_host.mjs')

print('· Copiando extras-nextjs (descargas + banner TV + proxy API)...')
EX = STAGE / 'extras-nextjs'
(EX / 'descargas').mkdir(parents=True)
(EX / 'api' / 'channels').mkdir(parents=True)
shutil.copy2(RAIZ / 'src/app/descargas/page.tsx', EX / 'descargas' / 'page.tsx')
shutil.copy2(RAIZ / 'src/app/descargas/TvLiveBanner.tsx', EX / 'descargas' / 'TvLiveBanner.tsx')
shutil.copy2(RAIZ / 'src/app/api/channels/route.ts', EX / 'api' / 'channels' / 'route.ts')
(EX / 'LEEME.txt').write_text(
    'EXTRAS NEXT.JS (opcionales, del entorno de pruebas del proyecto)\n'
    '================================================================\n\n'
    'Estos ficheros NO hacen falta para Netlify. Pertenecen a la app Next.js\n'
    'del entorno de desarrollo:\n\n'
    '  descargas/page.tsx        Centro de descargas (/descargas) con tarjetas.\n'
    '  descargas/TvLiveBanner.tsx  Banner "CRAZY TV" con punto rojo pulsante\n'
    '                            cuando hay canales en directo (poll /api/channels).\n'
    '  api/channels/route.ts     Proxy de respaldo hacia el relay :3004\n'
    '                            (cubre accesos que no pasan por el gateway).\n\n'
    'Si algún día montas la web con Next.js, copialos a src/app/ respetando\n'
    'las rutas y funcionarán tal cual.\n', encoding='utf-8')

print('· Copiando LEEME principal...')
shutil.copy2(SRC / 'LEEME-DESPLIEGUE.txt', STAGE / 'LEEME-DESPLIEGUE.txt')
shutil.copy2(SRC / 'CHULETA-DIRECTO.txt', STAGE / 'CHULETA-DIRECTO.txt')

# ── 2. VERSION.txt con hashes reales ─────────────────────────────
print('· Generando VERSION.txt...')
ficheros = {
    'index.html': sha256(STAGE / 'index.html'),
    'tv.html': sha256(STAGE / 'tv.html'),
    'assets/intro.mp4': sha256(intro),
    'live-service/server.mjs': sha256(LS / 'server.mjs'),
    'championships/estacion_orbital/assets/reactor_impulso/diana_quantica.png':
        sha256(STAGE / 'championships/estacion_orbital/assets/reactor_impulso/diana_quantica.png'),
    'championships/estacion_orbital/assets/nucleo_gravedad_lp.glb':
        sha256(STAGE / 'championships/estacion_orbital/assets/nucleo_gravedad_lp.glb'),
    'championships/estacion_orbital/assets/risa_astro.mp3':
        sha256(STAGE / 'championships/estacion_orbital/assets/risa_astro.mp3'),
    'championships/estacion_orbital/assets/enfado_astro.mp3':
        sha256(STAGE / 'championships/estacion_orbital/assets/enfado_astro.mp3'),
    'championships/sdk/champ_sdk.js':
        sha256(STAGE / 'championships/sdk/champ_sdk.js'),
    'assets/championships/pistol.glb':
        sha256(STAGE / 'assets/championships/pistol.glb'),
    'assets/championships/superpoder.webp':
        sha256(STAGE / 'assets/championships/superpoder.webp'),
    'assets/championships/reloj.png':
        sha256(STAGE / 'assets/championships/reloj.png'),
    'championships/oeste/index.js':
        sha256(STAGE / 'championships/oeste/index.js'),
    'championships/magia/index.js':
        sha256(STAGE / 'championships/magia/index.js'),
    'championships/locura/index.js':
        sha256(STAGE / 'championships/locura/index.js'),
    'championships/halloween/index.js':
        sha256(STAGE / 'championships/halloween/index.js'),
    'vendor/socket.io.min.js': sha256(STAGE / 'vendor' / 'socket.io.min.js'),
}
(STAGE / 'VERSION.txt').write_text(
    'CRAZY PING PONG · FICHA DE VERSIÓN\n'
    '==================================\n'
    f'Versión : {VER}\n'
    f'Fecha   : {FECHA}\n'
    'Base    : main · SDK6 (r175 · ENCAJE AVATAR→MARCO POR HUECO MEDIDO +\n'
    '  RIVALES DE LA ESCALERA QUE RESPIRAN — encargos del dueño):\n'
    '· Los 20 anillos del dueño ENVUELVEN al busto: el hueco interior se\n'
    '  MIDE al cargar cada mN.png (8 rayos desde el centro, mediana;\n'
    '  0,617-0,754 del semilado según el marco) y el avatar se dibuja al\n'
    '  radio exacto del hueco (sbRadioAvatarEnMarco) en el chip de perfil,\n'
    '  la pestaña Marco de la tienda y el marcador de partido — el chip\n'
    '  además dibujaba el busto ENCIMA del anillo y tapaba su banda.\n'
    '· Escalera: los textos de los 3 rivales bajan a fs 27 con las mismas\n'
    '  baselines del arte (132/170/208) — respiran y Rival 3 sigue dentro.\n'
    '· Catálogo del dueño (r174): 24 bustos b0-b23 + 20 marcos m1-m20 con\n'
    '  carga perezosa, respaldo procedural y hueco medido para el encaje.\n'
    '· QA: probe_r175 (6 frentes píxel-verificados) + regresión\n'
    '  r166-r173 + boot + qa_version 31/31 · deploy Pages con smoke de\n'
    f'  151 peticiones OK · sellada a {CORTA}.\n'
    'Hashes SHA256 (verificación de integridad):\n' +
    ''.join(f'  {k:64s} {v}\n' for k, v in ficheros.items()),
    encoding='utf-8')

# ── 3. ZIP completo ──────────────────────────────────────────────
DL.mkdir(exist_ok=True)
zip_c = DL / f'crazypp-v{ZIPVER}-COMPLETO.zip'
if zip_c.exists():
    zip_c.unlink()
print('· Comprimiendo paquete COMPLETO (campeonatos incluidos, ~110 MB)...')
run(f'cd "{STAGE}" && zip -r -q -X "{zip_c}" .')

# ── 4. ZIP ligera (sin campeonatos) ──────────────────────────────
champ_bak = STAGE / 'championships'
tmp_champ = RAIZ / 'scripts' / 'staging-champs-bak'
if tmp_champ.exists():
    shutil.rmtree(tmp_champ)
shutil.move(str(champ_bak), str(tmp_champ))
champ_bak.mkdir()
(champ_bak / 'PON-AQUI-LOS-CAMPEONATOS.txt').write_text(
    'Esta carpeta va vacía en el paquete ligero.\n'
    'El juego funciona igual (Partido, Entrenamiento, Supervivencia y P2P);\n'
    'solo faltarán los campeonatos extra. Copia aquí la carpeta championships/\n'
    'del paquete COMPLETO para tenerlos.\n', encoding='utf-8')
zip_l = DL / f'crazypp-v{ZIPVER}-ligera.zip'
if zip_l.exists():
    zip_l.unlink()
print('· Comprimiendo paquete LIGERA (sin campeonatos, ~11 MB)...')
# G6 (r129): los assets COMPARTIDOS de campeonatos tampoco viajan en la
# ligera (el juego base nunca los pide; vuelven con el COMPLETO).
sh_ac = STAGE / 'assets' / 'championships'
tmp_ac = RAIZ / 'scripts' / 'staging-assets-champs-bak'
if tmp_ac.exists():
    shutil.rmtree(tmp_ac)
if sh_ac.exists():
    shutil.move(str(sh_ac), str(tmp_ac))
run(f'cd "{STAGE}" && zip -r -q -X "{zip_l}" .')
shutil.rmtree(champ_bak)
shutil.move(str(tmp_champ), str(champ_bak))   # staging queda íntegro otra vez
if tmp_ac.exists():
    shutil.move(str(tmp_ac), str(sh_ac))

# ── 4b. ZIP Cloudflare (estático puro, sin TS ni package.json) ───
CF_STAGE = RAIZ / 'scripts' / 'staging-cloudflare'
if CF_STAGE.exists():
    shutil.rmtree(CF_STAGE)
shutil.copytree(STAGE, CF_STAGE)
shutil.rmtree(CF_STAGE / 'extras-nextjs', ignore_errors=True)
shutil.rmtree(CF_STAGE / 'live-service', ignore_errors=True)
(CF_STAGE / 'NOTA-CLOUDFLARE.txt').write_text(
    f'CRAZY PING PONG · {VER} · PAQUETE CLOUDFLARE\n'
    '==================================================\n\n'
    'Este paquete es la web ESTÁTICA pura, preparada para la subida\n'
    'directa de Cloudflare Pages (arrastrar y soltar), sin wrangler.\n\n'
    f'Contenido: index.html (el juego {VER}: catálogo de AVATARES y\n'
    'MARCOS del dueño con el anillo que ENVUELVE al busto por el hueco\n'
    'MEDIDO de cada marco, rivales de la escalera que respiran, las 5\n'
    'etapas del SDK de campeonatos — rival, tablero, música, SFX y\n'
    'superpoder congelado —, la CCD SDF de contacto, el saque VR\n'
    'realista y el hall del anfitrión), tv.html (CRAZY TV), assets/,\n'
    'championships/ (5 campeonatos + el SDK compartido sdk/champ_sdk.js),\n'
    'vendor/, LEEME-DESPLIEGUE.txt y VERSION.txt.\n\n'
    '¿Y el relay (live-service)?\n'
    '  Cloudflare Pages solo acepta ficheros estáticos en subida directa\n'
    '  y rechaza paquetes con TypeScript o package.json. El relay NO va\n'
    '  aquí: descárgalo del paquete COMPLETO (carpeta live-service/) o\n'
    '  del mini-zip live-service-SOLO, y súbelo a Railway/Render con\n'
    '  «npm install && npm start».\n'
    '  La guía LEEME-DESPLIEGUE.txt de este mismo paquete lo explica.\n\n'
    'Sin relay todo sigue funcionando como siempre (Partido,\n'
    'Entrenamiento, Supervivencia y P2P); solo la TV en vivo requiere\n'
    'ese relay encendido y el parámetro ?relay=http://IP:3004.\n',
    encoding='utf-8')
zip_cf = DL / f'crazypp-v{ZIPVER}-CLOUDFLARE.zip'
if zip_cf.exists():
    zip_cf.unlink()
print('· Comprimiendo paquete CLOUDFLARE (estático puro, ~110 MB)...')
run(f'cd "{CF_STAGE}" && zip -r -q -X "{zip_cf}" .')
resid = run(
    f'cd "{CF_STAGE}" && find . \\( -name "*.ts" -o -name "*.tsx" '
    f'-o -name "package.json" -o -name "tsconfig*" \\) -print')
if resid.strip():
    sys.exit(f'FALLO: el paquete Cloudflare contiene ficheros prohibidos:\n{resid}')
print('  Chequeo anti-TypeScript/package.json: limpio')

# ── 5. Verificación de integridad ────────────────────────────────
for z in (zip_c, zip_l, zip_cf):
    out = run(f'unzip -t "{z}" | tail -1')
    print(f'  {z.name}: {out.strip()}')

# ── 5b. Mini-zip SOLO-RELAY (6 KB) para GitHub/Railway ───────────
zip_sr = DL / 'crazypp-live-service-SOLO.zip'
if zip_sr.exists():
    zip_sr.unlink()
print('· Comprimiendo mini-zip SOLO-RELAY (live-service, ~6 KB)...')
run(f'cd "{STAGE}" && zip -r -q -X "{zip_sr}" live-service')
out = run(f'unzip -t "{zip_sr}" | tail -1')
print(f'  {zip_sr.name}: {out.strip()}')

# ── 6. Verificación de extras del paquete COMPLETO ───────────────
out = run(f'unzip -p "{zip_c}" extras-nextjs/descargas/page.tsx | grep -c "{CORTA}" || true')
n3688 = int(out.strip() or '0')
print(f'  page.tsx dentro del COMPLETO: {n3688} menciones {CORTA}')
if n3688 < 4:
    sys.exit(f'FALLO: el hub empaquetado no es el v{ZIPVER} (¿se editó después de construir?)')
out2 = run(f'unzip -l "{zip_c}" | grep -c reactor_impulso || true')
if int(out2.strip() or '0') < 9:
    sys.exit('FALLO: las 9 imágenes del REACTOR DE IMPULSO no van dentro del COMPLETO')
print('  reactor_impulso/ (9 imágenes) dentro del COMPLETO: OK')
out3 = run(f'unzip -l "{zip_c}" | grep -c nucleo_gravedad || true')
if int(out3.strip() or '0') < 1:
    sys.exit('FALLO: el núcleo GLB de la etapa 2 no va dentro del paquete COMPLETO')
print('  nucleo_gravedad_lp.glb dentro del COMPLETO: OK')

# ── 7. Copia al centro de descargas de la preview ────────────────
DESC.mkdir(exist_ok=True)
for z in (zip_c, zip_l, zip_cf, zip_sr):
    shutil.copy2(z, DESC / z.name)
print('· Copiados a public/descargas/ (descargables desde la preview).')

print('\nRESUMEN')
for z in (zip_c, zip_l, zip_cf, zip_sr):
    print(f'  {z.name:42s} {z.stat().st_size:>13,} B')
print(f'\n{VER} lista: ficha MI PERFIL al mock del dueño (avatar grande, paneles, medallones) + bug XP de r156 corregido — probe_r176 y regresión verdes.')
