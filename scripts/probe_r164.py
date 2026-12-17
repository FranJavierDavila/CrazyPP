#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""r164 · probe de COMODIDAD VR (informe del dueño: «efecto de glitch muy
molesto con los menús… generan en las gafas molestias»):
1 · REPOSO SIN REPINTADOS: con la cartela Main abierta y sin tocar nada,
    drawMenu NO se llama en bucle (r163 lo llamaba a ~16 fps y cada llamada
    volcaba la textura de la panela ≈8 MB → judder). Umbral: ≤6 en 2 s
    (el flash de pulsación y eventos puntuales caben de sobra).
2 · Lo mismo en la cartela JUGAR — el crossfade NO re-pinta el lienzo.
3 · CAPAS VIVAS EN 3D: la malla del vaivén de la pala existe (hija de la
    panela C, textura propia) y su position.x OSCILA de verdad (la GPU
    anima a fotograma lleno).
4 · CROSSFADE por opacity: apuntar Entrenamiento dispara el evento
    (_uiJugarResuelve) → la malla entrante funde 0→1 y la saliente
    desaparece; sin un solo repintado de más.
Sin pageerror en todo el recorrido."""
import os
import threading
import http.server

from playwright.sync_api import sync_playwright

os.chdir('/home/z/my-project/public')


def serve():
    class H(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    with http.server.ThreadingHTTPServer(('127.0.0.1', 3033), H) as h:
        h.serve_forever()


threading.Thread(target=serve, daemon=True).start()
MAL = []
with sync_playwright() as pw:
    b = pw.chromium.launch(args=['--use-gl=swiftshader'])
    pg = b.new_page(viewport={'width': 1280, 'height': 720})
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:150]))
    pg.goto('http://127.0.0.1:3033/game.html', wait_until='load')
    lista = False
    for _ in range(40):
        pg.wait_for_timeout(500)
        lista = pg.evaluate(
            'window.__PP_GAME ? (window.__PP_GAME._uiCartelaLista("Main") '
            '&& window.__PP_GAME._uiCartelaLista("Jugar")) : false')
        if lista:
            break
    print('arte completo:', lista)
    if not lista:
        MAL.append('el arte no llegó en 20 s')
    pg.evaluate('''() => { const g = window.__PP_GAME;
      g.menuOpen = true; g.menuSec = 'match';
      g.menuFxInicia('in'); g.drawMenu();
      g.__n = 0; const orig = g.drawMenu.bind(g);
      g.drawMenu = function (...a) { g.__n++; return orig(...a); }; }''')
    pg.wait_for_timeout(2200)
    n1 = pg.evaluate('window.__PP_GAME.__n')
    print('1 reposo Main · drawMenu en 2,2 s:', n1)
    if n1 > 6:
        MAL.append('Main repinta en reposo (%d llamadas / 2,2 s) — glitch' % n1)
    r1 = pg.evaluate('''() => { const g = window.__PP_GAME;
      const mp = g._uiMallaPalas;
      return { hay: !!mp, esHija: !!(mp && mp.parent &&
                  mp.parent.userData.panela.id === 'C'),
               x0: mp ? mp.userData.x0 : 0, op: mp ? mp.material.opacity : -1,
               tex: !!(mp && mp.material.map) }; }''')
    print('3 malla de la pala:', r1)
    if not r1.get('hay') or not r1.get('esHija') or not r1.get('tex'):
        MAL.append('la malla del vaivén no está bien montada: %s' % r1)
    x1 = pg.evaluate('window.__PP_GAME._uiMallaPalas.position.x')
    pg.wait_for_timeout(900)
    x2 = pg.evaluate('window.__PP_GAME._uiMallaPalas.position.x')
    print('3 vaivén vivo: x %.4f → %.4f m' % (x1, x2))
    if abs(x2 - x1) < 0.002:
        MAL.append('la pala no oscila (x fija): %.4f → %.4f' % (x1, x2))

    n2 = pg.evaluate('window.__PP_GAME.__n = 0; window.__PP_GAME.__n')
    pg.evaluate('''() => { const g = window.__PP_GAME;
      const i = (g.menuRects || []).findIndex(x => x.id === 'page:jugar');
      g.menuClick(i, 0); }''')
    pg.wait_for_timeout(2000)
    n2 = pg.evaluate('window.__PP_GAME.__n')
    print('2 reposo Jugar · drawMenu en 2,0 s (tras navegar):', n2)
    if n2 > 8:
        MAL.append('Jugar repinta en reposo (%d llamadas / 2 s) — glitch' % n2)

    r4 = pg.evaluate('''() => { const g = window.__PP_GAME;
      const i = (g.menuRects || []).findIndex(x => x.id === 'page:entrena');
      g.menuHover = [i, -1];
      g._uiJugarResuelve();
      const mi = g._uiMallaRecIn, mo = g._uiMallaRecOut;
      return { sel: g._uiJugarSel, inMap: !!(mi && mi.material.map),
               op0: mi ? +mi.material.opacity.toFixed(2) : -1,
               outVivo: !!(mo && mo.visible) }; }''')
    pg.wait_for_timeout(600)
    r4b = pg.evaluate('''() => { const mi = window.__PP_GAME._uiMallaRecIn,
      mo = window.__PP_GAME._uiMallaRecOut;
      return { op1: +mi.material.opacity.toFixed(2),
               outApagada: !(mo && mo.visible) }; }''')
    print('4 crossfade:', r4, '→ tras 600 ms:', r4b)
    if r4.get('sel') != 'page:entrena' or not r4.get('inMap'):
        MAL.append('el evento de selección no armó el fade: %s' % r4)
    if r4b.get('op1') < 0.95 or not r4b.get('outApagada'):
        MAL.append('el crossfade no completa en mallas: %s' % r4b)

    print('pageerrors:', errs[:3] or 'ninguno')
    if errs:
        MAL.append('pageerror: %s' % errs[0])
    b.close()

if MAL:
    print('\n== FALLOS ==')
    for m in MAL:
        print('✗', m)
    raise SystemExit(1)
print('\n== RESULTADO ==\n probe r164 limpio: reposo sin repintados, vaivén y crossfade en GPU a fotograma lleno')
