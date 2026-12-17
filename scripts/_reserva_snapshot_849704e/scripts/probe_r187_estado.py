#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""r187 · ESTADO BASE de los paneles que reporta el dueño:
captura el lienzo del menú en: landing multi, buscar, crear-sel, amigos,
nombre (banda volver fino), unir código, opciones-pala y sala en EN
(claves mj_pri_t/mj_pub_t crudas). Guarda /tmp/r187_*.png + prueba T()."""
import base64
import json
import os
import threading
import http.server

os.chdir('/home/z/my-project/public')

def serve():
    class H(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    with http.server.ThreadingHTTPServer(('127.0.0.1', 3092), H) as h:
        h.serve_forever()

threading.Thread(target=serve, daemon=True).start()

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
      window.PP_SOCIAL_ENDPOINT =
        'https://crazypp-tele.escala3dcorreoia.workers.dev/api';
      window.__pp2DPlay = true;
    } catch (e) {}''')
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:150]))
    pg.goto('http://127.0.0.1:3092/game.html', wait_until='load')
    for _ in range(30):
        pg.wait_for_timeout(500)
        if pg.evaluate("() => !!(window.__PP_GAME && window.__PP_TELE)"):
            break
    else:
        raise SystemExit('✗ el juego no arrancó')
    pg.wait_for_timeout(1500)

    pulsa = lambda pid: pg.evaluate('''(id) => {
      const g = window.__PP_GAME;
      const i = g.menuRects.findIndex((r) => r.id === id);
      if (i < 0) return false;
      g.menuClick(i, 0);
      return true;
    }''', pid)
    ids = lambda: pg.evaluate(
        "() => window.__PP_GAME.menuRects.map((r) => r.id)")

    def snap(nombre):
        d = pg.evaluate('''() => {
          const g = window.__PP_GAME;
          return g.menuCanvas.toDataURL('image/png')
            .replace(/^data:image\\/png;base64,/, ''); }''')
        open('/tmp/r187_' + nombre + '.png', 'wb').write(base64.b64decode(d))
        print('  · captura', nombre)

    pg.evaluate("() => { const g = window.__PP_GAME; g.menuOpen = true; g.menuSec = 'main'; g.menuPage = 'main'; g.drawMenu(); }")
    pg.wait_for_timeout(300)
    pulsa('tab:multi')
    pg.wait_for_timeout(400)
    snap('1_landing_multi')

    pulsa('mjbusca')
    pg.wait_for_timeout(300)
    snap('2_buscar')
    pulsa('page:multi')
    pg.wait_for_timeout(250)

    pulsa('mjcrear')
    pg.wait_for_timeout(300)
    snap('3_crear_sel')
    pulsa('mjcrearsel')
    pg.wait_for_timeout(250)
    pulsa('tab:multi')
    pg.wait_for_timeout(250)

    pulsa('mjamigos')
    pg.wait_for_timeout(300)
    snap('4_amigos')
    pulsa('page:multi')
    pg.wait_for_timeout(250)

    # página NOMBRE (banda volver fino + filaN nkey:cancel)
    pg.evaluate("() => { const g = window.__PP_GAME; g.menuPage = 'main'; g.drawMenu(); }")
    pg.wait_for_timeout(250)
    i_n = [i for i in ids() if 'nombre' in i or i == 'page:name']
    print('  ids nombre:', i_n[:4])
    if i_n and pulsa(i_n[0]):
        pg.wait_for_timeout(300)
        snap('5_nombre')
        pulsa('tab:main')
        pg.wait_for_timeout(250)

    # UNIR POR CÓDIGO (banda volver fino + filaN key:cancel)
    pg.evaluate("() => { const g = window.__PP_GAME; g.menuPage = 'multi'; g.drawMenu(); }")
    pg.wait_for_timeout(250)
    i_j = [i for i in ids() if 'join' in i or 'codigo' in i]
    print('  ids join:', i_j[:4])
    if i_j and pulsa(i_j[0]):
        pg.wait_for_timeout(300)
        snap('6_unir')
        pulsa('tab:main')
        pg.wait_for_timeout(250)

    # OPCIONES · categoría con banda volver fino (opts pala / agarres)
    pg.evaluate("() => { const g = window.__PP_GAME; g.menuPage = 'main'; g.drawMenu(); }")
    pg.wait_for_timeout(250)
    i_o = [i for i in ids() if 'opts' in i]
    print('  ids opts:', i_o[:6])
    if i_o and pulsa(i_o[0]):
        pg.wait_for_timeout(250)
        i2 = [i for i in ids() if 'pala' in i]
        if i2 and pulsa(i2[0]):
            pg.wait_for_timeout(300)
            snap('7_opts_pala')

    # sala en EN: claves crudas mj_pri_t/mj_pub_t
    brk = pg.evaluate('''() => {
      const v = window.__PP_GAME.T ? window.__PP_GAME.T('mj_pri_t')
        : 'T no exportada al juego';
      return v; }''')
    print('T(mj_pri_t) desde el juego →', repr(brk))
    print('pageerrors:', errs[:3])
    b.close()
print('ESTADO BASE capturado en /tmp/r187_*.png')
