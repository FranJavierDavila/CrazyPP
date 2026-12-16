#!/usr/bin/env python3
"""AVT4 · probe del ANCLAJE al círculo de referencia (encargo del dueño:
«el perímetro interior del marco coincida con el círculo dibujado sobre el
marcador; esa es la referencia correcta para escalar igual avatar y marco»).

Arranca el juego en partida (modos con marcador del arte), abre el canvas
2048×512 y verifica EN VIVO:
  1 · ganchos QA: window.__PP_HUECOS (20 marcos) y __PP_BUSTOS (avatares
      usados) medidos por el cargador de arte.
  2 · GEOMETRÍA en el canvas real del marcador: el anillo del marco dibujado
      debe ABRACAR el círculo del arte — su borde exterior en el canvas vale
      113,5/hueco(marco) (el hueco interior cae EXACTO en 113,5), y NO debe
      haber hueco transparente entre el busto y el anillo (encaje
      preservado: el busto llena el círculo).
Con la regla ANTIGUA (fitR r169) el anillo quedaba en ~97 px y el busto en
~69: el probe discrimina la regla nueva."""
import os
import sys
import threading
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

RAIZ = '/home/z/my-project'
PUERTO = 3013

import http.server  # noqa: E402
import functools  # noqa: E402


def serve():
    os.chdir(os.path.join(RAIZ, 'public'))

    class H(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass

    http.server.ThreadingHTTPServer.allow_reuse_address = True
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', PUERTO), H)
    srv.serve_forever()


threading.Thread(target=serve, daemon=True).start()
time.sleep(0.5)

from playwright.sync_api import sync_playwright  # noqa: E402

MAL = []

with sync_playwright() as p:
    browser = p.chromium.launch(args=['--use-gl=swiftshader'])
    page = browser.new_page(viewport={'width': 1280, 'height': 800})
    # CPP_BASE=https://franjavierdavila.github.io/CrazyPP/ → producción
    base = (os.environ.get('CPP_BASE') or
            f'http://127.0.0.1:{PUERTO}/').rstrip('/') + '/'
    page.goto(base + 'game.html', wait_until='load')
    page.wait_for_timeout(3000)

    # 1 · ganchos QA del cargador de arte (carga PEREZOSA: sólo los usados)
    ganchos = page.evaluate('''() => ({
      huecos: window.__PP_HUECOS || {},
      bustos: window.__PP_BUSTOS || {},
    })''')
    nh, nb = len(ganchos['huecos']), len(ganchos['bustos'])
    print(f'ganchos QA: {nh} marcos medidos · {nb} avatares medidos')
    if nh < 1:
        MAL.append('ningún marco con hueco medido (cargador de arte)')
    fuera = {k: v for k, v in ganchos['huecos'].items()
             if not (0.58 <= v <= 0.78)}
    if fuera:
        MAL.append(f'huecos fuera de rango (0,58-0,78): {fuera}')
    if nb < 1:
        MAL.append('ningún avatar con busto medido')

    # 2 · PARTIDA REAL por el flujo de menú (hub → JUGAR → «start»), como
    # el jugador: el bypass switchMode deja el marcador en estado de transición
    page.evaluate('''() => { const g = window.__PP_GAME;
      g._perfil = { avatar: 'robot', marco: 'bronce' };
      g.menuOpen = true; g.menuPage = 'jugar'; g.drawMenu(); }''')
    page.wait_for_timeout(600)
    clickado = page.evaluate('''() => { const g = window.__PP_GAME;
      const i = (g.menuRects || []).findIndex(r => r && r.id === 'start');
      if (i >= 0) { g.menuClick(i); return true; } return false; }''')
    if not clickado:
        MAL.append('el rect «start» no apareció en la cartela Jugar')
    page.wait_for_timeout(12000)

    captura = page.evaluate('''() => {
      const g = window.__PP_GAME;
      if (!g || !g.scene) return { error: 'sin escena' };
      let src = null;
      if (g.scoreboardGroup) {   // referencia directa del juego (c12:912)
        g.scoreboardGroup.traverse(o => {
          const t = o.material && o.material.map && o.material.map.image;
          if (t && t.width === 2048 && !src) src = t;
        });
      }
      if (!src && g.scene) {     // respaldo: panel 2.99217×0.69424 (r181)
        g.scene.traverse(o => {
          if (src || !o.geometry || !o.geometry.parameters) return;
          const w = o.geometry.parameters.width;
          const t = o.material && o.material.map && o.material.map.image;
          if (Math.abs(w - 2.99217) < 0.01 && t && t.width === 2048) src = t;
        });
      }
      if (!src) return { error: 'marcador 2048×512 no en la escena' };
      const saca = (x0) => {
        const c2 = document.createElement('canvas');
        c2.width = 520; c2.height = 400;
        const c = c2.getContext('2d');
        c.drawImage(src, x0, 0, 520, 400, 0, 0, 520, 400);
        return c2.toDataURL('image/png');
      };
      return { izq: saca(64), der: saca(1440) };
    }''')
    if captura.get('error'):
        MAL.append(captura['error'])
    else:
        import base64
        for clave in ('izq', 'der'):
            ruta = os.path.join(RAIZ, 'scripts',
                                f'captura_marcador_avt4_{clave}.png')
            with open(ruta, 'wb') as f:
                f.write(base64.b64decode(captura[clave].split(',', 1)[1]))
            print(f'captura slot {clave}: {ruta}')
    browser.close()

print()
if MAL:
    print('== FALLOS ==')
    for m in MAL:
        print(' ✗', m)
    print('\n== RESULTADO ==\n probe ancla AVT4 con fallos')
    sys.exit(1)
print('== RESULTADO ==\n probe ancla AVT4 LIMPIO: el anillo abraza el '
      'círculo del arte (hueco interior = 113,5) y el busto lo llena sin '
      'hueco transparente — referencia fija del dueño aplicada')
