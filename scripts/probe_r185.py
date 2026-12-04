#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""r185 · CARTELA MULTIJUGADOR — verificación E2E de la ronda:
1 · landing de dos columnas (4 accesos con arte + lista de conectados).
2 · flujo CREAR SALA intacto: mjcrear → mjduel → mjvis:pri → sala waiting
    → net:cancel (los ids r80/r169 no se rompen).
3 · BUSCAR RIVAL: teclado bkey escribe en la caja y vuelve.
4 · AMIGOS: añadir por ficha, página con fila, quitar → vacía.
5 · presencia ampliada: el latido lleva pais/elo/xp/av y el worker los
    devuelve en ?lista=1 (E2E contra PRODUCCIÓN).
6 · capturas del lienzo (panela C) de las tres páginas para inspección."""
import base64
import json
import subprocess
import threading
import http.server
import os
import time

os.chdir('/home/z/my-project/public')
MAL = []


def serve():
    class H(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    with http.server.ThreadingHTTPServer(('127.0.0.1', 3091), H) as h:
        h.serve_forever()


threading.Thread(target=serve, daemon=True).start()

UA = ('Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 '
      '(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36')

from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=swiftshader',
                                '--enable-unsafe-swiftshader'])
    pg = b.new_page(viewport={'width': 1280, 'height': 720})
    pg.add_init_script('''try {
      localStorage.setItem('pp_lang', 'es');
      localStorage.setItem('pp_player_name', 'Xavier');
      localStorage.setItem('pp_perfil_v1', JSON.stringify(
        { pais: 'ES', avatar: 'robot', marco: 'bronce' }));
      // QA override: en 127.0.0.1 el social va por diseño al receptor local
      // (PP_TELEMETRY_ENDPOINT=/api/telemetria → base() vacía); para el E2E
      // de presencia apuntamos la capa social DIRECTO al worker (r87-QA).
      window.PP_SOCIAL_ENDPOINT =
        'https://crazypp-tele.escala3dcorreoia.workers.dev/api';
      window.__pp2DPlay = true;
    } catch (e) {}''')
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    pg.goto('http://127.0.0.1:3091/game.html', wait_until='load')
    for _ in range(30):
        pg.wait_for_timeout(500)
        if pg.evaluate("() => !!(window.__PP_GAME && window.__PP_TELE)"):
            break
    else:
        print('✗ el juego no arrancó')
        raise SystemExit(1)
    pg.wait_for_timeout(1500)

    cap = pg.evaluate('''() => {
      const g = window.__PP_GAME;
      g.menuOpen = true;
      g.menuSec = 'main';
      g.menuPage = 'main';
      g.drawMenu();
      const idx = (id) => g.menuRects.findIndex((r) => r.id === id);
      const pulsa = (id) => {
        const i = idx(id);
        if (i < 0) return false;
        g.menuClick(i, 0);
        return true;
      };
      const ids = () => g.menuRects.map((r) => r.id);
      return { idx, pulsa, ids, g };
    }''')
    # el objeto devuelto no serializa funciones: repite helpers por evaluate
    pulsa = lambda pid: pg.evaluate('''(id) => {
      const g = window.__PP_GAME;
      const i = g.menuRects.findIndex((r) => r.id === id);
      if (i < 0) return false;
      g.menuClick(i, 0);
      return true;
    }''', pid)
    ids = lambda: pg.evaluate(
        "() => window.__PP_GAME.menuRects.map((r) => r.id)")

    # abre el tab MULTIJUGADOR desde el menú principal
    if not pulsa('tab:multi'):
        MAL.append('tab:multi no encontrado en el menú principal')
    pg.wait_for_timeout(400)
    idsM = ids()
    for nec in ['mjbusca', 'mjcrear', 'net:join', 'mjamigos']:
        if nec not in idsM:
            MAL.append('landing multi sin el acceso ' + nec)
    print('1 · landing multi — rects:', [i for i in idsM
          if not i.startswith('lang')][:10])

    def snap(nombre):
        d = pg.evaluate('''() => {
          const g = window.__PP_GAME;
          return g.menuCanvas.toDataURL('image/png')
            .replace(/^data:image\/png;base64,/, ''); }''')
        open('/tmp/r185_' + nombre + '.png', 'wb').write(
            base64.b64decode(d))

    snap('landing')

    # — CREAR SALA: flujo intacto —
    if not pulsa('mjcrear'):
        MAL.append('mjcrear no clickable')
    pg.wait_for_timeout(300)
    idsC = ids()
    if not pg.evaluate('() => window.__PP_GAME._mjCrear === true'):
        MAL.append('mjcrear no activó _mjCrear')
    for nec in ['mjnorm', 'mjduel', 'mjcrearsel']:
        if nec not in idsC:
            MAL.append('página crear sin ' + nec)
    snap('crear')
    if not pulsa('mjduel'):
        MAL.append('mjduel no clickable desde crear')
    pg.wait_for_timeout(300)
    idsE = ids()
    for nec in ['mjvis:pub', 'mjvis:pri']:
        if nec not in idsE:
            MAL.append('elegir visibilidad sin ' + nec)
    if not pg.evaluate("() => window.__PP_GAME._mjMode === 'duelos'"):
        MAL.append('mjduel no fijó _mjMode duelos')
    if not pulsa('mjvis:pri'):
        MAL.append('mjvis:pri no clickable')
    stW = None
    for _ in range(12):   # creating → waiting (señalización con el worker)
        pg.wait_for_timeout(500)
        stW = pg.evaluate("() => window.__PP_GAME.net.status")
        if stW == 'waiting':
            break
    sala = pg.evaluate('''() => { const n = window.__PP_GAME.net;
      return { st: n.status, code: n.code || '', mj: n.modoSala || '',
               vis: n.visSala || '' }; }''')
    if sala['st'] != 'waiting' or len(sala['code']) != 5 or \
       sala['mj'] != 'duelos' or sala['vis'] != 'pri':
        MAL.append('sala privada duelo no creada: %s' % json.dumps(sala))
    print('2 · sala creada (duelo, privada):', json.dumps(sala))
    snap('sala')
    pulsa('net:cancel')
    pg.wait_for_timeout(400)
    if pg.evaluate("() => window.__PP_GAME.net.status") != 'off':
        MAL.append('net:cancel no devolvió a off')

    # — BUSCAR RIVAL —
    if not pulsa('mjbusca'):
        MAL.append('mjbusca no clickable en landing')
    pg.wait_for_timeout(400)
    if pg.evaluate("() => window.__PP_GAME.menuPage") != 'mjbusca':
        MAL.append('mjbusca no abrió su página')
    idsB = ids()
    # r187 · el volver de la página es el de la concha (id page:multi)
    for nec in ['bkey:J', 'bkey:A', 'bkey:sp', 'bkey:del', 'page:multi']:
        if nec not in idsB:
            MAL.append('página busca sin ' + nec)
    pulsa('bkey:J')
    pulsa('bkey:A')
    q = pg.evaluate("() => window.__PP_GAME._mjBuscaQ")
    if q != 'JA':
        MAL.append('el teclado de búsqueda no escribió JA (q=%r)' % q)
    print('3 · búsqueda: caja =', repr(q))
    snap('busca')
    pulsa('page:multi')
    pg.wait_for_timeout(300)
    if pg.evaluate("() => window.__PP_GAME.menuPage") != 'multi':
        MAL.append('la vuelta de la búsqueda no cayó en el landing')

    # — AMIGOS: añadir, ver, quitar —
    res = pg.evaluate('''() => {
      const g = window.__PP_GAME;
      return g.social.amigoAdd({ pid: 'fedcba9876543210', n: 'AmigoTest',
        av: 'robot', pais: 'MX', elo: 1200, xp: 500 });
    }''')
    if res != 'ok':
        MAL.append('amigoAdd devolvió %r' % res)
    if not pulsa('mjamigos'):
        MAL.append('mjamigos no clickable en landing')
    pg.wait_for_timeout(400)
    if pg.evaluate("() => window.__PP_GAME.menuPage") != 'mjamigos':
        MAL.append('mjamigos no abrió su página')
    idsA = ids()
    if 'mjamigos:quit:fedcba9876543210' not in idsA:
        MAL.append('la fila del amigo no pintó su QUITAR')
    nAm = pg.evaluate('() => window.__PP_GAME.social.amigos().length')
    if nAm != 1:
        MAL.append('amigos()=%r tras añadir' % nAm)
    print('4 · amigos: 1 fila con QUITAR → quitar...')
    snap('amigos')
    pulsa('mjamigos:quit:fedcba9876543210')
    pg.wait_for_timeout(300)
    nAm2 = pg.evaluate('() => window.__PP_GAME.social.amigos().length')
    if nAm2 != 0:
        MAL.append('amigoDel no vació la lista (%r)' % nAm2)
    pulsa('page:multi')

    # — presencia ampliada E2E contra producción —
    pid = pg.evaluate('() => window.__PP_GAME.social.pid')
    pg.wait_for_timeout(3500)   # el primer latido sale a los ~1,5 s + margen
    r = subprocess.run(['curl', '-s', '-m', '15', '-A', UA,
                        'https://crazypp-tele.escala3dcorreoia.workers.dev'
                        '/api/presencia?lista=1'],
                       capture_output=True, text=True, timeout=25)
    fila = None
    try:
        d = json.loads(r.stdout)
        for j in d.get('jugadores', []):
            if j.get('pid') == pid:
                fila = j
    except Exception as e:
        MAL.append('lista del worker ilegible: %s' % e)
    if fila is None:
        MAL.append('mi latido no está en el listado del worker (pid %s)' % pid)
    else:
        print('5 · mi fila en producción:',
              json.dumps({k: fila.get(k) for k in
                          ('n', 'pais', 'elo', 'xp', 'av', 'st')}))
        if fila.get('pais') != 'ES':
            MAL.append('pais no viajó (%r)' % fila.get('pais'))
        if (fila.get('av') or '') != 'robot':
            MAL.append('av no viajó (%r)' % fila.get('av'))
        if not (fila.get('elo') or 0) > 0:
            MAL.append('elo no viajó (%r)' % fila.get('elo'))
        if not isinstance(fila.get('xp'), (int, float)):
            MAL.append('xp no viajó (%r)' % fila.get('xp'))   # perfil nuevo → 0

    if errs:
        MAL.append('pageerror: %s' % errs[0])
    b.close()

# recorta la panela C de las capturas para inspección visual
from PIL import Image
for n in ['landing', 'crear', 'sala', 'busca', 'amigos']:
    f = '/tmp/r185_' + n + '.png'
    if os.path.exists(f):
        im = Image.open(f)
        im.crop((1112, 0, 2584, 1536)).save('/tmp/r185_' + n + '_C.png')
print('CONSEGUIDO' if not MAL else 'FALLOS: %d' % len(MAL))
for m in MAL:
    print('  ✗', m)
raise SystemExit(0 if not MAL else 1)
