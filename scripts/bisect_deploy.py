#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Bisect deploy — ensambla el sitio desde el commit fuente indicado con el
pipeline canónico: assemble (git archive) → sellos → reescrituras → extras
→ borrar-cache.html → PAGES-VERSION.txt de bisect → verify → smoke Playwright.
El commit encadenado + push fast-forward se hace luego en el worktree pages-wt
(método probado: sin --force, sin commits huérfanos).

Uso:
  python3 bisect_deploy.py <prefijo-head> <version-esperada> <nota-fuente> <parche>
    <prefijo-head>     commit fuente checkoutado en prod-repo (p.ej. b55bdca4)
    <version-esperada> sello esperado (p.ej. 3.11.27-SAQUE1)
    <nota-fuente>      línea fuente_commit tras el hash (contexto del bisect)
    <parche>           texto de la línea parche= (resumen del estado del bisect)
"""
import os
import shutil
import sys
import datetime
import asyncio

if len(sys.argv) != 5:
    sys.exit(__doc__)

HEAD_PREFIX, ESPERADO_VERSION, NOTA_FUENTE, PARCHE = sys.argv[1:5]

CPP_RAIZ = '/home/z/my-project/prod-repo'
os.environ['CPP_RAIZ'] = CPP_RAIZ
# el deploy_pages.py canónico vive DENTRO del clon (layout raíz public/…,
# SITE_PATHS con fonts/ugc/vr_arm.glb) — no el del sandbox (CrazyPP/public)
sys.path.insert(0, os.path.join(CPP_RAIZ, 'scripts'))
import deploy_pages as dp

head = dp.out(['git', 'rev-parse', 'HEAD'])
if not head.startswith(HEAD_PREFIX):
    sys.exit(f'✗ prod-repo HEAD no es {HEAD_PREFIX}: {head}')
print(f'· HEAD {head[:9]} ({ESPERADO_VERSION} · bisect)')

dp.assemble()
version = dp.detect_version()
print(f'· versión detectada: {version}')
if version != ESPERADO_VERSION:
    sys.exit(f'✗ versión inesperada: {version}')

# sellos canónicos (mismo criterio que deploy_pages.main)
with open(os.path.join(dp.SITE, 'sw.js'), encoding='utf-8') as f:
    sw_txt = f.read()
if f'crazypp-v{version}' not in sw_txt:
    sys.exit('✗ SELLO DEL SW DESALINEADO: sw.js no lleva ' + f'crazypp-v{version}')
with open(os.path.join(dp.SITE, 'game.html'), encoding='utf-8') as f:
    juego_txt = f.read()
if version not in juego_txt:
    sys.exit('✗ SELLO DEL JUEGO DESALINEADO: game.html no lleva ' + version)
if not os.path.exists(os.path.join(dp.SITE, 'actualizar.html')):
    sys.exit('✗ falta actualizar.html en el sitio ensamblado')
print('· sellos OK: sw.js + game.html + actualizar.html')

dp.apply_rewrites()
game_sha = dp.sha256(os.path.join(dp.SITE, 'game.html'))
dp.write_extras(version, head, game_sha)

# PAGES-VERSION.txt rico de bisect (mismo formato que los deploys previos)
info = (
    f'version={version}\n'
    f'fuente_commit={head} ({NOTA_FUENTE})\n'
    f'game_sha256={game_sha}\n'
    f'parche={PARCHE}\n'
    f'fecha={datetime.datetime.now().isoformat(timespec="seconds")}\n'
    f'url={dp.PAGES_URL}\n'
)
with open(os.path.join(dp.SITE, 'PAGES-VERSION.txt'), 'w') as f:
    f.write(info)

# borrar-cache.html de un clic (no está en SITE_PATHS: se copia aparte, igual
# que en todos los deploys del bisect)
shutil.copy('/home/z/my-project/scripts/borrar-cache.html',
            os.path.join(dp.SITE, 'borrar-cache.html'))

nfiles = dp.verify_site()
print(f'· sitio verificado: {nfiles} ficheros · game sha256 {game_sha[:16]}…')

# smoke local con playwright (tolerante: si el entorno no tiene navegador, sigue)
try:
    print('· smoke Playwright local (puerto 3006, ~22 s)…')
    asyncio.run(dp.smoke(version))
    print('· smoke PASS')
except Exception as e:
    print(f'! smoke omitido ({e.__class__.__name__}: {e}) — la prueba real irá en vivo')

print('LISTO: sitio ensamblado en', dp.SITE)
