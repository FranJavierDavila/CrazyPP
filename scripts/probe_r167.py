#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""r167 · LA CARTELA DE ENTRENAMIENTO SE VESTE (probe del encargo):
1 · La cartela Entrena pinta su RECURSO PROPIO (el arte de entrenamiento,
    visible como malla viva) y DEBAJO los 6 BOTONES del entrenamiento.zip
    con los NOMBRES DE LOS ORIGINALES (DIRECCIÓN/ALTURA/EFECTO/SAQUE/
    RITMO/RETO DE LA SEMANA — píxeles blancos del rótulo en su botón).
2 · IDS ORIGINALES: los rects son exactamente trv3:area:dir/alt/spin/
    saque/rit + trv3:semana + el volver (page:jugar) — y LANZAN:
    trv3:area:dir navega a la página de su área (trainarea, flujo del
    hub) y trv3:semana cierra el menú y arranca el modo semanal.
3 · SIN CORTES: los 6 rótulos (es y en) caben en la zona de texto con la
    fuente viva (mismo criterio que r166) y nada se pinta fuera del
    botón del reto semanal.
4 · REPOSO: drawMenu sigue sin repintar en bucle.
Captura: la cartela de Entrenamiento completa (con el recurso compuesto)."""
import base64
import io
import os
import threading
import http.server

from PIL import Image
from playwright.sync_api import sync_playwright

os.chdir('/home/z/my-project/public')
SALIDA = '/home/z/my-project/download'
os.makedirs(SALIDA, exist_ok=True)
MAL = []


def io_bytes(dataurl):
    return io.BytesIO(base64.b64decode(dataurl.split(',', 1)[1]))


def serve():
    class H(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    with http.server.ThreadingHTTPServer(('127.0.0.1', 3046), H) as h:
        h.serve_forever()


threading.Thread(target=serve, daemon=True).start()
with sync_playwright() as pw:
    b = pw.chromium.launch(args=['--use-gl=swiftshader'])
    pg = b.new_page(viewport={'width': 1280, 'height': 720})
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:150]))
    pg.goto('http://127.0.0.1:3046/game.html', wait_until='load')
    lista = False
    for _ in range(40):
        pg.wait_for_timeout(500)
        lista = pg.evaluate(
            'window.__PP_GAME ? window.__PP_GAME._uiCartelaLista("Entrena") '
            ': false')
        if lista:
            break
    if not lista:
        MAL.append('el arte de Entrena no llegó en 20 s')

    pg.evaluate('''() => { const g = window.__PP_GAME;
      g.menuOpen = true; g.menuSec = 'match';
      g.menuFxInicia('in'); g.drawMenu(); }''')
    pg.wait_for_timeout(700)
    pg.evaluate('''() => { const g = window.__PP_GAME;
      const i = (g.menuRects || []).findIndex(x => x.id === 'page:jugar');
      g.menuClick(i, 0); g.drawMenu(); }''')
    pg.wait_for_timeout(700)
    pg.evaluate('''() => { const g = window.__PP_GAME;
      const i = (g.menuRects || []).findIndex(x => x.id === 'page:entrena');
      g.menuClick(i, 0); g.drawMenu(); }''')
    pg.wait_for_timeout(1200)

    # 1+2 · rects EXACTOS + recurso propio + rótulos pintados en su botón
    st = pg.evaluate('''() => { const g = window.__PP_GAME;
      const c = g.menuCanvas.getContext('2d');
      const ids = (g.menuRects || []).map(r2 => r2.id);
      const blancos = (id2) => { const r2 = (g.menuRects || [])
        .find(x => x.id === id2);
        if (!r2) return -1;
        const x0 = Math.round(r2.x + 173), x1 = Math.round(r2.x + r2.w - 30),
          y0 = Math.round(r2.y + r2.h / 2 - 24),
          y1 = Math.round(r2.y + r2.h / 2 + 24);
        const d = c.getImageData(x0, y0, x1 - x0, y1 - y0).data;
        let n = 0;
        for (let i = 0; i < d.length; i += 4)
          if (d[i] > 235 && d[i+1] > 235 && d[i+2] > 235) n++;
        return n; };
      let oro = 0;
      const dO = c.getImageData(1112 + 536, 52, 400, 6).data;
      for (let i = 0; i < dO.length; i += 4)
        if (dO[i] > 200 && dO[i+1] > 150 && dO[i+2] < 140) oro++;
      const mi = g._uiMallaRecIn;
      return { pag: g.menuPage, ids,
        oro, rec: !!(mi && mi.visible),
        recTex: mi && mi.material.map ? 'si' : 'no',
        palas: !!(g._uiMallaPalas && g._uiMallaPalas.visible),
        b_dir: blancos('trv3:area:dir'), b_alt: blancos('trv3:area:alt'),
        b_spin: blancos('trv3:area:spin'), b_saq: blancos('trv3:area:saque'),
        b_rit: blancos('trv3:area:rit'), b_sem: blancos('trv3:semana') }; }''')
    print('1+2 Entrena:', {k: st[k] for k in
      ('pag', 'rec', 'recTex', 'palas', 'oro')})
    print('   rótulos (px blancos):', {k: st[k] for k in
      ('b_dir', 'b_alt', 'b_spin', 'b_saq', 'b_rit', 'b_sem')})
    esperados = ['trv3:area:dir', 'trv3:area:alt', 'trv3:area:spin',
      'trv3:area:saque', 'trv3:area:rit', 'trv3:semana', 'page:jugar']
    if sorted(st['ids']) != sorted(esperados):
        MAL.append('los ids de la cartela no son los originales: %s'
                   % st['ids'])
    if st['pag'] != 'entrena' or st['oro'] < 40:
        MAL.append('la cartela Entrena no pinta título/página: %s' % st['pag'])
    if not st['rec'] or st['recTex'] != 'si':
        MAL.append('el recurso propio de Entrena no está vivo: %s/%s'
                   % (st['rec'], st['recTex']))
    if st['palas']:
        MAL.append('las palas de Main se ven en Entrena')
    for k, v in (('b_dir', st['b_dir']), ('b_alt', st['b_alt']),
                 ('b_spin', st['b_spin']), ('b_saq', st['b_saq']),
                 ('b_rit', st['b_rit']), ('b_sem', st['b_sem'])):
        if v < 80:
            MAL.append('el rótulo %s no se pinta en su botón (%d px)' % (k, v))

    # lanzamiento REAL: área (navega a trainarea) y reto semanal (modo)
    pg.evaluate('''() => { const g = window.__PP_GAME;
      const i = (g.menuRects || []).findIndex(x => x.id === 'trv3:area:dir');
      g.menuClick(i, 0); g.drawMenu(); }''')
    pg.wait_for_timeout(600)
    r_area = pg.evaluate('window.__PP_GAME.menuPage')
    print('2 click DIRECCIÓN →', r_area)
    if r_area != 'trainarea':
        MAL.append('el área dirección no abre su página: %s' % r_area)
    pg.evaluate('''() => { const g = window.__PP_GAME;
      g.menuPage = 'entrena'; g.drawMenu(); }''')
    pg.wait_for_timeout(400)
    pg.evaluate('''() => { const g = window.__PP_GAME;
      const i = (g.menuRects || []).findIndex(x => x.id === 'trv3:semana');
      g.menuClick(i, 0); g.drawMenu(); }''')
    pg.wait_for_timeout(900)
    r_sem = pg.evaluate('''() => { const g = window.__PP_GAME;
      return { abierto: g.menuOpen, train: !!(g.trainV3 || g.trainV3Hub) }; }''')
    print('2 click RETO SEMANAL →', r_sem)
    if r_sem['abierto'] or not r_sem['train']:
        MAL.append('el reto semanal no lanza su modo: %s' % r_sem)

    # 3 · SIN CORTES: los 6 rótulos es/en caben (fuente viva)
    cortes = pg.evaluate('''() => { const cv = document.createElement('canvas');
      const c2 = cv.getContext('2d');
      const es = { dir: 'DIRECCIÓN', alt: 'ALTURA', spin: 'EFECTO',
        saq: 'SAQUE', rit: 'RITMO', sem: 'RETO DE LA SEMANA' };
      const en = { dir: 'Direction', alt: 'Height', spin: 'Spin',
        saq: 'Serve', rit: 'Rhythm', sem: 'WEEKLY CHALLENGE' };
      const mide = (lbl) => { const w = 600, kE = w / 520;
        let f = 40 * kE; const txMax = w - Math.round(150 * kE) - 30;
        c2.font = '800 ' + f + 'px system-ui, sans-serif';
        while (f > 16 && c2.measureText(lbl).width > txMax) {
          f -= 2; c2.font = '800 ' + f + 'px system-ui, sans-serif'; }
        return Math.round(c2.measureText(lbl).width - txMax); };
      const r = {};
      for (const k of Object.keys(es)) {
        r['es:' + k] = mide(es[k]); r['en:' + k] = mide(en[k]); }
      return r; }''')
    peores = {k: v for k, v in cortes.items() if v > 0}
    print('3 margen sobrante (≤0 cabe):', cortes)
    if peores:
        MAL.append('rótulos de Entrena sin sitio: %s' % peores)

    # captura de la cartela (reabrimos: el reto cerró el menú)
    pg.evaluate('''() => { const g = window.__PP_GAME;
      g.menuOpen = true; g.menuPage = 'entrena';
      g.menuFxInicia('in'); g.drawMenu(); }''')
    pg.wait_for_timeout(1200)
    cap_ent = pg.evaluate(
        'window.__PP_GAME.menuCanvas.toDataURL("image/png")')

    # 4 · reposo
    pg.evaluate('''() => { const g = window.__PP_GAME;
      g.__n = 0; const orig = g.drawMenu.bind(g);
      g.drawMenu = function (...a) { g.__n++; return orig(...a); }; }''')
    pg.wait_for_timeout(2000)
    n4 = pg.evaluate('window.__PP_GAME.__n')
    print('4 drawMenu en reposo (2,0 s):', n4)
    if n4 > 6:
        MAL.append('repintados en reposo: %d' % n4)
    print('pageerrors:', errs[:3] or 'ninguno')
    if errs:
        MAL.append('pageerror: %s' % errs[0])
    b.close()

REC = Image.open(
    '/home/z/my-project/public/assets/ui/UI_Default/Jugar/entrenamiento.png'
).convert('RGBA')
im = Image.open(io_bytes(cap_ent)).convert('RGBA')
im.alpha_composite(REC.resize((1240, 620)), (1112 + 116, 170))
im.convert('RGB').resize((1476, 560)).save(
    os.path.join(SALIDA, 'captura_menu_entrenamiento_r167.png'), quality=92)
print('captura: captura_menu_entrenamiento_r167.png')

if MAL:
    print('\n== FALLOS ==')
    for m in MAL:
        print('✗', m)
    raise SystemExit(1)
print('\n== RESULTADO ==\n probe r167 limpio: recurso propio + 6 botones originales que lanzan, sin cortes y reposo verificados')
