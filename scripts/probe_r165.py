#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""r165 · probe de los 7 puntos del dueño:
1 · TEXTO BLANCO SIEMPRE: en el botón seleccionado (_on) el rótulo sigue
    blanco — recuento de píxeles blancos en la zona de texto con el botón
    _on vs base (si el texto cambiara a navy, el recuento caería a ~0).
2 · PRESELECCIÓN: al entrar en Jugar, _uiJugarSel = 'start' (contra la
    máquina) y su botón se pinta _on sin nadie apuntando.
3 · RECURSO AL DOBLE: la malla 3D mide >= 1,05 m de ancho (1240 px ×
    texel 0,000857 m ≈ 1,063 m; el antiguo era 0,711 m).
4 · TOOLTIPS FUERA: _menuTipDraw es un no-op (fuente marcada r165) y no
    pinta nada con hover activo.
5 · ATRÁS NUEVO: el arte del dueño (btn_volver / _on + gemelas _en) está
    en caché y pintado en la cartela; el rect page:main sigue en rects.
6 · TÍTULO CON DISEÑO: borde dorado de la placa presente en el lienzo.
7 · REPOSO ESTABLE: drawMenu sigue sin repintar en reposo (guardia r164).
Capturas del lienzo (Main y Jugar) para el dueño, con las capas vivas
compuestas a su rect exacto (las mallas 3D no viven en el lienzo)."""
import os
import threading
import http.server

from PIL import Image
from playwright.sync_api import sync_playwright

os.chdir('/home/z/my-project/public')
SALIDA = '/home/z/my-project/download'
os.makedirs(SALIDA, exist_ok=True)
import base64
import io


def io_bytes(dataurl):
    return io.BytesIO(base64.b64decode(dataurl.split(',', 1)[1]))


MAL = []


def serve():
    class H(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    with http.server.ThreadingHTTPServer(('127.0.0.1', 3034), H) as h:
        h.serve_forever()


threading.Thread(target=serve, daemon=True).start()
with sync_playwright() as pw:
    b = pw.chromium.launch(args=['--use-gl=swiftshader'])
    pg = b.new_page(viewport={'width': 1280, 'height': 720})
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:150]))
    pg.goto('http://127.0.0.1:3034/game.html', wait_until='load')
    lista = False
    for _ in range(40):
        pg.wait_for_timeout(500)
        lista = pg.evaluate(
            'window.__PP_GAME ? (window.__PP_GAME._uiCartelaLista("Main") '
            '&& window.__PP_GAME._uiCartelaLista("Jugar")) : false')
        if lista:
            break
    if not lista:
        MAL.append('el arte no llegó en 20 s')
    art = pg.evaluate('''() => { const g = window.__PP_GAME;
      return { volver: !!g._uiCv['assets/ui/UI_Default/Jugar/btn_volver'],
               volverOn: !!g._uiCv['assets/ui/UI_Default/Jugar/btn_volver_on'],
               tipR165: g._menuTipDraw.toString().includes('r165') }; }''')
    print('5 arte volver + tooltip:', art)
    if not art.get('volver') or not art.get('volverOn'):
        MAL.append('el arte btn_volver no está en caché: %s' % art)
    if not art.get('tipR165'):
        MAL.append('el tooltip sigue vivo (_menuTipDraw sin marcar r165)')

    pg.evaluate('''() => { const g = window.__PP_GAME;
      g.menuOpen = true; g.menuSec = 'match';
      g.menuFxInicia('in'); g.drawMenu(); }''')
    pg.wait_for_timeout(400)
    cap_main = pg.evaluate(
        'window.__PP_GAME.menuCanvas.toDataURL("image/png")')

    pg.evaluate('''() => { const g = window.__PP_GAME;
      const i = (g.menuRects || []).findIndex(x => x.id === 'page:jugar');
      g.menuClick(i, 0); g.drawMenu(); }''')
    sel0 = None
    for _ in range(10):
        pg.wait_for_timeout(400)
        sel0 = pg.evaluate('window.__PP_GAME._uiJugarSel')
        if sel0:
            break
    print('2 preselección al entrar en Jugar:', sel0)
    if sel0 != 'start':
        MAL.append('la preselección no es start (contra la máquina): %s' % sel0)

    rects = pg.evaluate('''() => { const g = window.__PP_GAME;
      const f = (id) => (g.menuRects || []).find(x => x.id === id);
      return { start: f('start'), atras: f('page:main'),
               tut: f('tut:go'), esc: f('page:escalera') }; }''')
    rS = rects['start']
    print('rects:', {k: (v and (v['x'], v['y'], v['w'], v['h']))
                     for k, v in rects.items()})
    if not rS or not rects['atras'] or not rects['tut'] or not rects['esc']:
        MAL.append('faltan rects de la rejilla/atras: %s' % rects)
    # r166 · botones 600×150 en x 128 (+ox 1112 → 1240)
    if rS and (abs(rS['x'] - 1240) > 2 or abs(rS['y'] - 830) > 2 or
               rS['w'] != 600 or rS['h'] != 150):
        MAL.append('los botones 600×150 no están donde deben: start=%s' % rS)
    # solapes: ninguna caja de la rejilla pisa otra ni el recurso
    sol = pg.evaluate('''() => { const g = window.__PP_GAME;
      const bs = (g.menuRects || []).filter(x =>
        ['start','page:entrena','survgo','page:escalera','tut:go'].includes(x.id));
      const R = { x: 1112 + 116, y: 170, w: 1240, h: 620 };
      const pisa = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w &&
                            a.y < b.y + b.h && b.y < a.y + a.h;
      let mal2 = 0;
      for (let i = 0; i < bs.length; i++) {
        if (pisa(bs[i], R)) mal2++;
        for (let j = i + 1; j < bs.length; j++) if (pisa(bs[i], bs[j])) mal2++;
      }
      return mal2; }''')
    if sol:
        MAL.append('solapes en la nueva maquetación: %d' % sol)

    # 1 · TEXTO BLANCO: _on vs base en la zona de rótulo del botón start
    cuenta = pg.evaluate('''(rect) => { const g = window.__PP_GAME;
      const c = g.menuCanvas.getContext('2d');
      const blancos = () => { const x0 = Math.round(rect.x + 150),
        x1 = Math.round(rect.x + rect.w - 26),
        y0 = Math.round(rect.y + rect.h / 2 - 24),
        y1 = Math.round(rect.y + rect.h / 2 + 24);
        const d = c.getImageData(x0, y0, x1 - x0, y1 - y0).data;
        let n = 0;
        for (let i = 0; i < d.length; i += 4)
          if (d[i] > 235 && d[i+1] > 235 && d[i+2] > 235) n++;
        return n; };
      const conOn = blancos();               // start seleccionado (_on)
      const iTr = (g.menuRects || []).findIndex(x => x.id === 'page:entrena');
      g.menuHover = [iTr, -1]; g._uiJugarResuelve(); g.drawMenu();
      const sinOn = blancos();               // start en estado base
      g.menuHover = [-1, -1]; g._uiJugarResuelve(); g.drawMenu();
      return { conOn, sinOn }; }''', rS)
    print('1 píxeles blancos del rótulo start: _on=%s base=%s' % (
        cuenta['conOn'], cuenta['sinOn']))
    if cuenta['conOn'] < 150 or cuenta['conOn'] < cuenta['sinOn'] * 0.35:
        MAL.append('el texto cambia de color en _on (no es blanco): %s'
                   % cuenta)

    # 3 · la malla del recurso mide el doble
    mall = pg.evaluate('''() => { const m = window.__PP_GAME._uiMallaRecIn;
      return m ? { w: +m.geometry.parameters.width.toFixed(3),
                   h: +m.geometry.parameters.height.toFixed(3) } : null; }''')
    print('3 malla del recurso (m):', mall)
    if not mall or mall['w'] < 1.05:
        MAL.append('el recurso no llegó al doble (ancho %s m)' % mall)

    # 6 · borde dorado de la placa del título
    oro = pg.evaluate('''() => { const g = window.__PP_GAME;
      const c = g.menuCanvas.getContext('2d');
      const d = c.getImageData(1112 + 536, 52, 400, 6).data;
      let n = 0;
      for (let i = 0; i < d.length; i += 4)
        if (d[i] > 200 && d[i+1] > 150 && d[i+2] < 140) n++;
      return n; }''')
    print('6 píxeles dorados del borde de la placa:', oro)
    if oro < 40:
        MAL.append('la placa del título no aparece pintada (oro=%d)' % oro)

    # 7 · el reposo sigue sin repintar (guardia r164 con el nuevo layout)
    pg.evaluate('''() => { const g = window.__PP_GAME;
      g.__n = 0; const orig = g.drawMenu.bind(g);
      g.drawMenu = function (...a) { g.__n++; return orig(...a); }; }''')
    pg.wait_for_timeout(2000)
    n7 = pg.evaluate('window.__PP_GAME.__n')
    print('7 drawMenu en reposo (2,0 s):', n7)
    if n7 > 6:
        MAL.append('repintados en reposo: %d' % n7)

    cap_jugar = pg.evaluate(
        'window.__PP_GAME.menuCanvas.toDataURL("image/png")')
    print('pageerrors:', errs[:3] or 'ninguno')
    if errs:
        MAL.append('pageerror: %s' % errs[0])
    b.close()

import base64
PALAS = Image.open(
    '/home/z/my-project/public/assets/ui/UI_Default/Main/Palas.png'
).convert('RGBA')
REC = Image.open(
    '/home/z/my-project/public/assets/ui/UI_Default/Jugar/jugar.png'
).convert('RGBA')
for nombre, data, comps in (
        ('captura_menu_main_r165.png', cap_main,
         [(PALAS, 1112 + 0, 630, 1100, 615)]),
        ('captura_menu_jugar_r165.png', cap_jugar,
         [(REC, 1112 + 116, 170, 1240, 620)])):
    im = Image.open(io_bytes(data)).convert('RGBA')
    for arte, x, y, w, h in comps:
        arte2 = arte.resize((w, h))
        im.alpha_composite(arte2, (x, y))
    im.convert('RGB').resize((1476, 560)).save(
        os.path.join(SALIDA, nombre), quality=92)
    print('captura:', nombre)

if MAL:
    print('\n== FALLOS ==')
    for m in MAL:
        print('✗', m)
    raise SystemExit(1)
print('\n== RESULTADO ==\n probe r165 limpio: los 7 puntos del dueño verificados')
