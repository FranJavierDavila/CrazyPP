#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""r187 · caza de la PLACA FANTOMA (cristal vacío ~x2500-2960, y150-260):
instrumenta el contexto 2D (fillRect/roundRect/fill) y registra las
llamadas que pintan en esa ventana durante drawMenu de la página mjbusca."""
import threading
import http.server
import os
import json

os.chdir('/home/z/my-project/public')

def serve():
    class H(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    with http.server.ThreadingHTTPServer(('127.0.0.1', 3093), H) as h:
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
      window.__pp2DPlay = true;
    } catch (e) {}''')
    pg.goto('http://127.0.0.1:3093/game.html', wait_until='load')
    for _ in range(30):
        pg.wait_for_timeout(500)
        if pg.evaluate("() => !!(window.__PP_GAME && window.__PP_TELE)"):
            break
    pg.wait_for_timeout(1200)
    out = pg.evaluate('''() => {
      const g = window.__PP_GAME;
      g.menuPage = 'mjbusca';
      g.menuOpen = true;
      g.menuSec = 'main';
      const cv = g.menuCanvas;
      const ctxProto = CanvasRenderingContext2D.prototype;
      const log = [];
      const enVentana = (x, y, w, h) =>
        (x == null || (x < 3100 && x + (w || 0) > 2300)) &&
        (y == null || (y < 320 && y + (h || 0) > 80));
      for (const m of ['fillRect', 'strokeRect', 'roundRect', 'rect',
                       'fillText', 'drawImage']) {
        const orig = ctxProto[m];
        ctxProto[m] = function (a, b, c2, d, ...rest) {
          try {
            if (enVentana(a, b, c2, d)) {
              log.push({ m, a: Math.round(a), b: Math.round(b),
                         c: c2 == null ? null : Math.round(c2),
                         d: d == null ? null : Math.round(d),
                         fill: this.fillStyle && String(this.fillStyle)
                           .slice(0, 42) });
            }
          } catch (e) {}
          return orig.call(this, a, b, c2, d, ...rest);
        };
      }
      g._menuConchaPintada = false;
      g.drawMenu();
      for (const m of ['fillRect', 'strokeRect', 'roundRect', 'rect',
                       'fillText', 'drawImage']) {
        const orig = Object.getPrototypeOf(ctxProto[m]);
        delete ctxProto[m];
      }
      return log.slice(0, 40);
    }''')
    for e in out:
        print(json.dumps(e))
    b.close()
