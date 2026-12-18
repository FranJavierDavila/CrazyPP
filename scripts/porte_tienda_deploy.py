#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
porte_tienda_deploy.py — Ensambla el deploy 3.11.12-TND1 (3.11.11-ICO2 + LA
TIENDA de FASE 205 portada desde avt2-fase201/1a26221) y crea el commit en
refs/heads/pages con plumbing (GIT_INDEX_FILE + write-tree + commit-tree),
encadenado sobre el commit SERVIDO actual (origin/pages = 6df61b9), sin tocar
jamás el working tree.

Base del sitio: árbol EXACTO servido ahora mismo (git archive origin/pages)
→ todo lo que no es tienda queda BYTE-IDENTICO al vivo (mínima superficie
de cambio). Cambios aplicados:
  · game.html           ← porte (build 2,878,447 B) + las 2 reescrituras
                          (/vendor/… y /tv.html absolutas→relativas)
  · assets/externos/shop.png + assets/ui/UI_Default/Tienda/{fondo,fondo_en,
    mascara}.png        ← arte del dueño (re-encoding final de f7e7bc8)
  · sw.js               ← CACHE bump 'crazypp-v3.11.11-ICO2'→'…-TND1'
  · index.html          ← title + verBadge + línea de deploy
  · PAGES-VERSION.txt   ← sello del deploy

Uso:
  python3 scripts/porte_tienda_deploy.py           # ensambla + commit local
  GIT_TOKEN=… python3 scripts/porte_tienda_deploy.py --push   # + push
"""
import datetime
import hashlib
import os
import subprocess
import sys

SITE = '/tmp/porte/site'
PORTADO = '/home/z/porte_ico2/public/game.html'
ASSETS = {
    '/home/z/porte_ico2/public/assets/externos/shop.png':
        'assets/externos/shop.png',
    '/home/z/porte_ico2/public/assets/ui/UI_Default/Tienda/fondo.png':
        'assets/ui/UI_Default/Tienda/fondo.png',
    '/home/z/porte_ico2/public/assets/ui/UI_Default/Tienda/fondo_en.png':
        'assets/ui/UI_Default/Tienda/fondo_en.png',
    '/home/z/porte_ico2/public/assets/ui/UI_Default/Tienda/mascara.png':
        'assets/ui/UI_Default/Tienda/mascara.png',
}
VERSION = '3.11.12-TND1'
PADRE = '6df61b98b272993d37e02db7e9cf39ea584201e5'   # origin/pages vivo
FUENTE = 'e71f33f0c'          # árbol fuente ICO2 del que parte el porte
PORTE_DESDE = 'avt2-fase201/1a26221 (FASE 205 · LA TIENDA)'
REPO = '/home/z/my-project'


def out(argv, cwd=REPO, env=None):
    r = subprocess.run(argv, cwd=cwd, env=env, check=True,
                       stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    return r.stdout.decode().strip()


def sha256(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for chunk in iter(lambda: f.read(1 << 20), b''):
            h.update(chunk)
    return h.hexdigest()


def main():
    push = '--push' in sys.argv
    ahora = datetime.datetime.now()

    # ── 1 · game.html portado + 2 reescrituras (contadas y asertadas) ──
    with open(PORTADO, encoding='utf-8') as f:
        g = f.read()
    for sello in ('src="/vendor/socket.io.min.js"', 'href="/tv.html"'):
        n = g.count(sello)
        if n != 1:
            sys.exit(f'✗ reescritura {sello!r}: {n} apariciones (esperaba 1)')
    g = g.replace('src="/vendor/socket.io.min.js"',
                  'src="vendor/socket.io.min.js"')
    g = g.replace('href="/tv.html"', 'href="tv.html"')
    if 'zcode-site.js' in g or 'localhost:3' in g:
        sys.exit('✗ el portado arrastra rastros del sandbox de preview')
    dest = os.path.join(SITE, 'game.html')
    with open(dest, 'w', encoding='utf-8') as f:
        f.write(g)
    game_sha = sha256(dest)

    # ── 2 · assets de la TIENDA ──
    for src, rel in ASSETS.items():
        d = os.path.join(SITE, rel)
        os.makedirs(os.path.dirname(d), exist_ok=True)
        with open(src, 'rb') as a, open(d, 'wb') as b:
            b.write(a.read())

    # ── 3 · sw.js: bump de la caché PWA (fuerza refetch a los instalados) ──
    sw = os.path.join(SITE, 'sw.js')
    with open(sw, encoding='utf-8') as f:
        s = f.read()
    vieja = "const CACHE = 'crazypp-v3.11.11-ICO2';"
    nueva = "const CACHE = 'crazypp-v3.11.12-TND1';"
    if nueva in s:
        print('  · sw.js: caché ya parcheada (re-ejecución)')
    elif s.count(vieja) == 1:
        with open(sw, 'w', encoding='utf-8') as f:
            f.write(s.replace(vieja, nueva))
    else:
        sys.exit('✗ sw.js: la línea CACHE no está donde se esperaba')

    # ── 4 · index.html: título + badge + línea de deploy ──
    idx = os.path.join(SITE, 'index.html')
    with open(idx, encoding='utf-8') as f:
        i = f.read()
    pares = [
        ('<title>CRAZY PING PONG · 3.11.11-ICO2</title>',
         '<title>CRAZY PING PONG · ' + VERSION + '</title>'),
        ('<span id="verBadge">V3.11.11-ICO2</span>',
         '<span id="verBadge">V' + VERSION + '</span>'),
        (' · 05-12-2026 23:32 · game a9943db97bec</p>',
         ' · ' + ahora.strftime('%d-%m-%Y %H:%M') + ' · game '
         + game_sha[:12] + '</p>'),
    ]
    marcadores = [
        '<title>CRAZY PING PONG · ' + VERSION + '</title>',
        '<span id="verBadge">V' + VERSION + '</span>',
    ]
    if all(m in i for m in marcadores):
        # re-ejecución: refresca SÓLO la línea de deploy (fecha+game cambian)
        import re as _re
        repl = (r'\g<1>' + ahora.strftime('%d-%m-%Y %H:%M')
                + ' · game ' + game_sha[:12] + '</p>')
        i2, n = _re.subn(
            r'(rama <code>pages</code> · ).*?( · game [0-9a-f]{12}</p>)',
            repl, i)
        if n == 1:
            i = i2
            print('  · index.html: badge ya parcheado; línea deploy '
                  'refrescada (re-ejecución)')
        else:
            print('  · index.html: badge ya parcheado (re-ejecución)')
    else:
        for viejo, nuevo in pares:
            if i.count(viejo) != 1:
                sys.exit('✗ index.html: patrón no único: ' + viejo[:60])
            i = i.replace(viejo, nuevo)
    with open(idx, 'w', encoding='utf-8') as f:
        f.write(i)

    # ── 5 · PAGES-VERSION.txt ──
    with open(os.path.join(SITE, 'PAGES-VERSION.txt'), 'w',
              encoding='utf-8') as f:
        f.write(
            'version=' + VERSION + '\n'
            'fuente_commit=e71f33f0cf3dd82d668982fd7ce3323b399e56a3\n'
            'porte=FASE 205 LA TIENDA desde avt2-fase201 1a26221'
            ' (chunks c00/c02/c12, base ICO2 byte-exacta)\n'
            'game_sha256=' + game_sha + '\n'
            'reescrituras=2\n'
            'fecha=' + ahora.strftime('%Y-%m-%dT%H:%M:%S') + '\n'
            'url=https://franjavierdavila.github.io/CrazyPP/\n')

    # ── 6 · commit con plumbing — HUÉRFANO SIEMPRE (lección deploy_pages.py
    #    r39: el builder de Pages clona la rama; historial encadenado =
    #    «Page build failed». Cada deploy nace raíz y contiene el árbol
    #    COMPLETO del sitio, como los deploys 3.11.11-ICO2 y anteriores) ──
    idx_f = '/tmp/porte/index.pages'
    if os.path.exists(idx_f):
        os.remove(idx_f)
    env = dict(os.environ, GIT_INDEX_FILE=idx_f)
    out(['git', 'read-tree', '--empty'], env=env)
    out(['git', '-c', 'core.fileMode=false',
         '--git-dir', os.path.join(REPO, '.git'), '--work-tree', SITE,
         'add', '-f', '--all', '--', '.'], env=env, cwd=SITE)
    tree = out(['git', 'write-tree'], env=env)
    nsite = int(subprocess.run(['find', '.', '-type', 'f'], cwd=SITE,
                               stdout=subprocess.PIPE).stdout.decode().count('\n'))
    ntree = int(out(['git', 'ls-tree', '-r', '--name-only', tree]).count('\n')) + 1
    if nsite != ntree:
        sys.exit(f'✗ tree {ntree} ficheros ≠ sitio {nsite}')
    msg = ('deploy pages: ' + VERSION
           + ' · fuente ' + FUENTE + ' (porte ' + PORTE_DESDE
           + ') · game ' + game_sha[:12] + ' (+2 reescrituras) · '
           + ahora.strftime('%Y-%m-%d %H:%M'))
    commit = out(['git', 'commit-tree', tree, '-m', msg], env=env)
    out(['git', 'update-ref', 'refs/heads/pages', commit])
    print('tree     ' + tree)
    print('commit   ' + commit + f' ({ntree} ficheros · huérfano)')
    print('game     ' + game_sha[:12] + ' · ' + str(os.path.getsize(dest))
          + ' B')
    print('sustituye a ' + PADRE[:12] + ' (3.11.11-ICO2 servido)')
    print('mensaje  ' + msg)

    # ── 7 · push opcional con GIT_TOKEN (nunca se escribe en fichero) ──
    if push:
        t = os.environ.get('GIT_TOKEN', '').strip()
        if not t:
            sys.exit('✗ GIT_TOKEN no está en el entorno.')
        url = 'https://FranJavierDavila:' + t + '@github.com/' \
              'FranJavierDavila/CrazyPP'
        # commit huérfano ⇒ tip nuevo ⇒ push normal (la rama avanza)
        out(['git', 'push', url, 'refs/heads/pages:refs/heads/pages'])
        print('push OK → origin/pages')
    else:
        print('(sin --push: commit local listo en refs/heads/pages)')


if __name__ == '__main__':
    main()
