#!/usr/bin/env python3
"""
CRAZY PING PONG · Builder de ZIPs de release PARAMETRIZADO (r176, reconstruido
en fase 190). Lee la identidad de src/game/VERSION.json — adiós releases
congeladas. Construye los 4 ZIP que espera deploy_pages.py --release:
  · crazypp-v<slug>-COMPLETO.zip   (juego + TV + vendor + PWA + live-service
                                    + extras-nextjs + campeonatos)
  · crazypp-v<slug>-ligera.zip     (lo mismo SIN campeonatos)
  · crazypp-v<slug>-CLOUDFLARE.zip (estático puro: sin TS/package.json)
  · crazypp-live-service-SOLO.zip  (solo el relay, ~6 KB, GitHub → Railway)
Salida: download/ del repo y copia en public/descargas/ (el release las busca ahí).
"""
import hashlib
import json
import os as _os
import re as _re
import shutil
import subprocess
import sys
from datetime import date
from pathlib import Path

RAIZ = Path(_os.environ.get('CPP_RAIZ') or '/home/z/my-project/CrazyPP')
PUB = RAIZ / 'public'
SRC_LS = RAIZ / 'scripts' / 'release-v36210'   # live-service portable (era, estable)
STAGE = RAIZ / 'scripts' / 'staging-release'
DL = RAIZ / 'download'
DESC = PUB / 'descargas'

vdat = json.loads((RAIZ / 'src/game/VERSION.json').read_text(encoding='utf-8'))
VER = vdat['version']                       # 3.7.3-REST1
FASE = vdat['fase']
SLUG = vdat['hub']                          # v373-rest1 (el sello del hub manda)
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


# ── 0. Verificación de identidad de la versión ────────────────────
game_src = (PUB / 'game.html').read_text(encoding='utf-8')
if f"const VERSION = '{VER}'" not in game_src:
    sys.exit(f'FALLO: public/game.html no es la {VER} (VERSION distinta)')
hub = (RAIZ / 'src/app/descargas/page.tsx').read_text(encoding='utf-8')
for nombre in (f'v{SLUG[1:]}-COMPLETO.zip', f'v{SLUG[1:]}-ligera.zip', f'v{SLUG[1:]}-CLOUDFLARE.zip'):
    if nombre not in hub:
        sys.exit(f'FALLO: el hub /descargas no apunta al paquete {nombre}')
if not (PUB / 'championships/sdk/champ_sdk.js').exists():
    sys.exit('FALLO: falta championships/sdk/champ_sdk.js (SDK de campeonatos)')
print(f'· Identidad verificada: game.html {VER} · hub {SLUG} · fase {FASE}')

# ── 1. Staging limpio ─────────────────────────────────────────────
if STAGE.exists():
    shutil.rmtree(STAGE)
STAGE.mkdir(parents=True)

print('· Copiando web del juego (index/tv/assets/vendor)...')
shutil.copy2(PUB / 'game.html', STAGE / 'index.html')
shutil.copy2(PUB / 'tv.html', STAGE / 'tv.html')
shutil.copytree(PUB / 'assets', STAGE / 'assets')
shutil.copytree(PUB / 'championships', STAGE / 'championships')
shutil.copytree(PUB / 'vendor', STAGE / 'vendor')
# MOD90 (v3.8.0) · los 3 MOTORES ES: sin ellos el juego no arranca — van
# en COMPLETO, ligera y CLOUDFLARE (el SOLO es solo el relay).
if not (PUB / 'modules').exists():
    sys.exit('FALLO: falta public/modules/ (regenera con build_game.py --escribir)')
for _mo in ('physics_engine.js', 'audio_engine.js', 'net_engine.js',
            'avatar_ik.js'):   # AVT2 · avatar skinned (opcional pero empaquetado)
    if not (PUB / 'modules' / _mo).exists():
        sys.exit(f'FALLO: falta public/modules/{_mo}')
shutil.copytree(PUB / 'modules', STAGE / 'modules')

print('· Copiando PWA (manifest + sw + iconos)...')
shutil.copy2(PUB / 'manifest.webmanifest', STAGE / 'manifest.webmanifest')
shutil.copy2(PUB / 'sw.js', STAGE / 'sw.js')
for _ic in ('logo-192.png', 'logo-512.png', 'logo-maskable-512.png'):
    if (PUB / _ic).exists():
        shutil.copy2(PUB / _ic, STAGE / _ic)
_vsw = VER  # sw.js lleva const CACHE = 'crazypp-v<versión completa>'
if not _re.search(r"const CACHE = 'crazypp-v" + _re.escape(_vsw) + "'",
                  (STAGE / 'sw.js').read_text(encoding='utf-8')):
    sys.exit(f'FALLO: sw.js del stage no lleva const CACHE = crazypp-v{_vsw}')
print(f"  PWA OK: manifest + sw.js (CACHE crazypp-v{_vsw}) + iconos")

intro = STAGE / 'assets' / 'intro.mp4'
if intro.exists():
    print(f'  intro oficial OK: {intro.stat().st_size} B, sha256={sha256(intro)[:16]}…')

print('· Copiando live-service portable...')
LS = STAGE / 'live-service'
(LS / 'tools').mkdir(parents=True)
shutil.copy2(SRC_LS / 'server.mjs', LS / 'server.mjs')
shutil.copy2(SRC_LS / 'package.json', LS / 'package.json')
shutil.copy2(SRC_LS / 'LEEME-live-service.md', LS / 'LEEME.md')
shutil.copy2(SRC_LS / 'mock_host.mjs', LS / 'tools' / 'mock_host.mjs')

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
    '                            (cubre accesos que no pasan por el gateway).\n',
    encoding='utf-8')

print('· Copiando LEEME principal...')
shutil.copy2(SRC_LS / 'LEEME-DESPLIEGUE.txt', STAGE / 'LEEME-DESPLIEGUE.txt')
shutil.copy2(SRC_LS / 'CHULETA-DIRECTO.txt', STAGE / 'CHULETA-DIRECTO.txt')

# ── 2. VERSION.txt con hashes reales ─────────────────────────────
print('· Generando VERSION.txt...')
ficheros = {
    'index.html': sha256(STAGE / 'index.html'),
    'tv.html': sha256(STAGE / 'tv.html'),
    'live-service/server.mjs': sha256(LS / 'server.mjs'),
    'championships/sdk/champ_sdk.js': sha256(STAGE / 'championships/sdk/champ_sdk.js'),
    'vendor/socket.io.min.js': sha256(STAGE / 'vendor' / 'socket.io.min.js'),
    'modules/physics_engine.js': sha256(STAGE / 'modules' / 'physics_engine.js'),   # MOD90
    'modules/audio_engine.js': sha256(STAGE / 'modules' / 'audio_engine.js'),       # MOD90
    'modules/net_engine.js': sha256(STAGE / 'modules' / 'net_engine.js'),           # MOD90
    'modules/avatar_ik.js': sha256(STAGE / 'modules' / 'avatar_ik.js'),             # AVT2
}
if (STAGE / 'assets' / 'avatares' / 'basico.glb').exists():
    ficheros['assets/avatares/basico.glb'] = sha256(STAGE / 'assets' / 'avatares' / 'basico.glb')   # AVT2
if intro.exists():
    ficheros['assets/intro.mp4'] = sha256(intro)
(STAGE / 'VERSION.txt').write_text(
    'CRAZY PING PONG · FICHA DE VERSIÓN\n'
    '==================================\n'
    f'Versión : {VER} (fase {FASE} · {vdat.get("faseNombre", "")})\n'
    f'Fecha   : {FECHA}\n'
    'Paquete : autohospedable (index + tv + assets + vendor + modules/\n'
    '  [motores ES de MOD90] + PWA + live-service + campeonatos SDK6).\n'
    '  IMPORTANTE MOD90: subir TAMBIÉN la carpeta modules/ — el juego\n'
    '  ya no es un único fichero autocontenido.\n'
    'Hashes SHA256 (verificación de integridad):\n' +
    ''.join(f'  {k:64s} {v}\n' for k, v in ficheros.items()),
    encoding='utf-8')

# ── 3. ZIPs ───────────────────────────────────────────────────────
DL.mkdir(exist_ok=True)
DESC.mkdir(parents=True, exist_ok=True)
zip_c = DL / f'crazypp-{SLUG}-COMPLETO.zip'
if zip_c.exists():
    zip_c.unlink()
print('· Comprimiendo paquete COMPLETO (campeonatos incluidos)...')
run(f'cd "{STAGE}" && zip -r -q -X "{zip_c}" .')

champ = STAGE / 'championships'
tmp_champ = RAIZ / 'scripts' / 'staging-champs-bak'
if tmp_champ.exists():
    shutil.rmtree(tmp_champ)
shutil.move(str(champ), str(tmp_champ))
champ.mkdir()
(champ / 'PON-AQUI-LOS-CAMPEONATOS.txt').write_text(
    'Esta carpeta va vacía en el paquete ligero.\n'
    'El juego funciona igual (Partido, Entrenamiento, Supervivencia y P2P);\n'
    'solo faltarán los campeonatos extra. Copia aquí la carpeta championships/\n'
    'del paquete COMPLETO para tenerlos.\n', encoding='utf-8')
zip_l = DL / f'crazypp-{SLUG}-ligera.zip'
if zip_l.exists():
    zip_l.unlink()
print('· Comprimiendo paquete LIGERA (sin campeonatos)...')
sh_ac = STAGE / 'assets' / 'championships'
tmp_ac = RAIZ / 'scripts' / 'staging-assets-champs-bak'
if tmp_ac.exists():
    shutil.rmtree(tmp_ac)
if sh_ac.exists():
    shutil.move(str(sh_ac), str(tmp_ac))
run(f'cd "{STAGE}" && zip -r -q -X "{zip_l}" .')
shutil.rmtree(champ)
shutil.move(str(tmp_champ), str(champ))    # staging queda íntegro otra vez
if tmp_ac.exists():
    shutil.move(str(tmp_ac), str(sh_ac))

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
    'Contenido: index.html (el juego con el SDK de campeonatos), tv.html\n'
    '(CRAZY TV), assets/, championships/ (5 campeonatos + sdk/champ_sdk.js),\n'
    'modules/ (los 3 motores ES de MOD90 — ¡OBLIGATORIOS para arrancar!),\n'
    'vendor/, PWA y VERSION.txt.\n\n'
    '¿Y el relay (live-service)?\n'
    '  Cloudflare Pages solo acepta ficheros estáticos en subida directa\n'
    '  y rechaza paquetes con TypeScript o package.json. El relay NO va\n'
    '  aquí: descárgalo del paquete COMPLETO (carpeta live-service/) o\n'
    '  del mini-zip live-service-SOLO, y súbelo a Railway/Render con\n'
    '  «npm install && npm start».\n',
    encoding='utf-8')
zip_cf = DL / f'crazypp-{SLUG}-CLOUDFLARE.zip'
if zip_cf.exists():
    zip_cf.unlink()
print('· Comprimiendo paquete CLOUDFLARE (estático puro)...')
run(f'cd "{CF_STAGE}" && zip -r -q -X "{zip_cf}" .')
resid = run(
    f'cd "{CF_STAGE}" && find . \\( -name "*.ts" -o -name "*.tsx" '
    f'-o -name "package.json" -o -name "tsconfig*" \\) -print')
if resid.strip():
    sys.exit(f'FALLO: el paquete Cloudflare contiene ficheros prohibidos:\n{resid}')
print('  Chequeo anti-TypeScript/package.json: limpio')

zip_sr = DL / 'crazypp-live-service-SOLO.zip'
if zip_sr.exists():
    zip_sr.unlink()
print('· Comprimiendo mini-zip SOLO-RELAY (live-service, ~6 KB)...')
run(f'cd "{STAGE}" && zip -r -q -X "{zip_sr}" live-service')

# ── 4. Verificación de integridad + copia a public/descargas ─────
for z in (zip_c, zip_l, zip_cf, zip_sr):
    out = run(f'unzip -t "{z}" | tail -1')
    print(f'  {z.name}: {out.strip()}')
    shutil.copy2(z, DESC / z.name)
n_menciones = run(
    f'unzip -p "{zip_c}" extras-nextjs/descargas/page.tsx | grep -c "{VER}" || true')
print(f'  page.tsx dentro del COMPLETO: {(n_menciones.strip() or "0")} menciones {VER}')
print(f'· 4 ZIPs listos en download/ y public/descargas/ ({SLUG})')
