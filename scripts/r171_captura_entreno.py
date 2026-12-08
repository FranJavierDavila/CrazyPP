#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""r171 · captura de la escena de entrenamiento para el dueño: modo t5a
con la MÁQUINA LANZADORA en pista (pala rival apagada) y el panel
marcador_entrenamiento.png con las estrellas de precisión. Guarda el
render 3D completo + recorte del marcador en download/."""
import base64
import io
import os
import threading
import http.server

from PIL import Image
from playwright.sync_api import sync_playwright

os.chdir('/home/z/my-project/public')
SALIDA = '/home/z/my-project/download'


def serve():
    class H(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    with http.server.ThreadingHTTPServer(('127.0.0.1', 3058), H) as h:
        h.serve_forever()


threading.Thread(target=serve, daemon=True).start()
with sync_playwright() as pw:
    b = pw.chromium.launch(args=['--use-gl=swiftshader'])
    pg = b.new_page(viewport={'width': 1280, 'height': 720})
    pg.add_init_script('''try {
      localStorage.setItem('pp_player_name', 'XAVIER');
      localStorage.setItem('pp_lang', 'es');
      window.__pp2DPlay = true;
      localStorage.setItem('pp_perfil_v1', JSON.stringify(
        { pais: 'ES', avatar: 'zorro', marco: 'oro' }));
    } catch (e) { /* */ }''')
    pg.goto('http://127.0.0.1:3058/game.html', wait_until='load')
    for _ in range(30):
        pg.wait_for_timeout(500)
        ok = pg.evaluate('''() => {
          const g = window.__PP_GAME;
          return !!(g && g.rig && window.__PP_TRAIN &&
                    window.__PP_TRAIN.startMode); }''')
        if ok:
            break
    else:
        print('✗ el juego no arrancó en 15 s')
        raise SystemExit(1)
    pg.evaluate('''() => { const g = window.__PP_GAME;
      g.enterCalib(); }''')
    pg.wait_for_timeout(400)
    pg.evaluate('''() => { const g = window.__PP_GAME;
      window.__PP_TRAIN.startMode(g, 't5a'); }''')
    pg.wait_for_timeout(2600)   # deja que la máquina lance y el panel pinte
    shot = pg.evaluate('''() => {
      const g = window.__PP_GAME;
      const cv = g.renderer ? g.renderer.domElement
        : document.querySelector('canvas');
      return cv ? cv.toDataURL('image/png') : null; }''')
    b.close()

if shot:
    im = Image.open(io.BytesIO(base64.b64decode(shot.split(',', 1)[1])))
    im.convert('RGB').save(os.path.join(SALIDA, 'captura_entreno_r172.png'),
                           quality=92)
    print('captura: captura_entreno_r172.png', im.size)
else:
    print('✗ sin render 3D')
    raise SystemExit(1)
