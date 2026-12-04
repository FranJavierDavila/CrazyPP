#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""r170 · CARTELA DE LA ESCALERA (encargo del dueño):
1 · ESTADO INICIAL: bronce _open con botón JUGAR; las otras 4 _close con
    candado visible y SIN botón (candados verificados OFFLINE sobre la
    captura asentada — la animación de apertura escala el render y las
    medidas en-vivo durante el fx salen falsas).
2 · BRONCE 2/3: tapas verdes EXACTAS sobre los huecos 1 y 2, hueco 3
    limpio, botón sigue en bronce.
3 · BRONCE 3/3 (pre-corona): bronce → _close con rosetón icono_victoria
    EXACTO sobre el candado; plata se abre con botón.
4 · CORONADA: los 5 bloques _open (ningún candado), 5 botones, sin
    rosetones.
5 · CLICK: esc:play:<i> lanza el duelo con el PRIMER rival pendiente
    (carreraMatch) y cierra el menú; ganar marca el rival (done); con la
    corona, revancha en división inferior.
Los estados con estado cambiado se miden en UN evaluate (set + drawMenu
+ medición consciente del mapa _menuMap). Captura compuesta en
download/captura_escalera_r170.png."""
import base64
import io
import json
import os
import threading
import http.server

from PIL import Image
from playwright.sync_api import sync_playwright

os.chdir('/home/z/my-project/public')
SALIDA = '/home/z/my-project/download'
os.makedirs(SALIDA, exist_ok=True)
MAL = []
# geometría r171 (arco completo L+C+R)
OX, SANG, Y0, BH, GAP, KS = 184, 0, 125, 279.04, -32.88, 1.09

CUERPO = '''
  if (stJson) localStorage.setItem('pp_carrera_v1', stJson);
  else localStorage.removeItem('pp_carrera_v1');
  g.drawMenu();
  const c = g.menuCanvas.getContext('2d');
  const mm = g._menuMap || { s: 1, dx: 0, dy: 0 };
  const L = (x) => Math.round(x * mm.s + mm.dx);
  const ox = 184, sang = 0, y0 = 125, bh = 279.04, gap = -32.88,
    ks = 1.09;   // r173 · cartel estrecho
  const ambar = (r, g2, b2, a) =>
    a > 100 && r > 140 && g2 > 90 && b2 < 140 && r > b2 + 40;
  const verde = (r, g2, b2, a) =>
    a > 120 && g2 > 140 && g2 > r + 35 && g2 > b2 + 40;
  const gris = (r, g2, b2, a) =>
    a > 150 && Math.abs(r - g2) < 18 && Math.abs(g2 - b2) < 18 &&
    r > 120 && r < 215;
  const zona = (ax, ay, i, w, h, prueba) => {
    const x = L(ox + sang + (ax - w / 2) * ks);
    const y = L(y0 + i * (bh + gap) + (ay - h / 2) * ks);
    const d = c.getImageData(x, y, Math.max(1, Math.round(w * ks * mm.s)),
                             Math.max(1, Math.round(h * ks * mm.s))).data;
    let n = 0;
    for (let k = 0; k < d.length; k += 4)
      if (prueba(d[k], d[k+1], d[k+2], d[k+3])) n++;
    return n;
  };
  const out = { ids: (g.menuRects || []).map(r2 => r2.id),
    pag: g.menuPage };
  for (let i = 0; i < 5; i++) {
    out['candado' + i] = zona(1873, 160, i, 110, 80, ambar);
    out['gris' + i] = zona(1873, 90, i, 120, 90, gris);
    out['victoria' + i] = zona(1873, 150, i, 100, 90, verde);
    out['tapa1_' + i] = zona(1025, 105, i, 110, 110, verde);
    out['tapa2_' + i] = zona(1197, 105, i, 110, 110, verde);
    out['tapa3_' + i] = zona(1370, 105, i, 110, 110, verde);
  }
  for (let i = 0; i < 5; i++) {
    const r2 = (g.menuRects || []).find(x => x.id === 'esc:play:' + i);
    let n = 0;
    if (r2) {
      const d = c.getImageData(Math.round(r2.x + r2.w * 0.15),
        Math.round(r2.y + r2.h * 0.25), Math.round(r2.w * 0.7),
        Math.round(r2.h * 0.5)).data;
      for (let k = 0; k < d.length; k += 4)
        if (d[k] > 150 && d[k+1] > 100 && d[k+2] < 150 &&
            d[k] > d[k+2] + 40) n++;
    }
    out['btn' + i] = n;
  }
  return out;'''


def serve():
    class H(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    with http.server.ThreadingHTTPServer(('127.0.0.1', 3056), H) as h:
        h.serve_forever()


threading.Thread(target=serve, daemon=True).start()
caps = {}
with sync_playwright() as pw:
    b = pw.chromium.launch(args=['--use-gl=swiftshader'])
    pg = b.new_page(viewport={'width': 1280, 'height': 720})
    pg.add_init_script('''try {
      localStorage.setItem('pp_player_name', 'XAVIER');
      localStorage.setItem('pp_lang', 'es');
      localStorage.removeItem('pp_carrera_v1');
      localStorage.setItem('pp_perfil_v1', JSON.stringify(
        { pais: 'ES', avatar: 'zorro', marco: 'oro' }));
    } catch (e) { /* */ }''')
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:150]))
    pg.goto('http://127.0.0.1:3056/game.html', wait_until='load')

    for _ in range(30):
        pg.wait_for_timeout(500)
        ok = pg.evaluate('''() => { const g = window.__PP_GAME;
          return !!(g && g._uiCartelaLista &&
                    g._uiCartelaLista('Escalera')); }''')
        if ok:
            break
    else:
        print('✗ el arte de la Escalera no llegó en 15 s')
        raise SystemExit(1)

    # navegación: abre la cartela una sola vez y deja el render asentado
    pg.evaluate('''() => { const g = window.__PP_GAME;
      g.menuOpen = true; g.menuSec = 'match'; g.menuFxInicia('in');
      g.drawMenu();
      const i1 = (g.menuRects || []).findIndex(x => x.id === 'page:jugar');
      g.menuClick(i1, 0); g.drawMenu();
      const i2 = (g.menuRects || []).findIndex(x => x.id === 'page:escalera');
      g.menuClick(i2, 0); g.drawMenu(); }''')
    pg.wait_for_timeout(400)
    pg.evaluate("(() => { const g = window.__PP_GAME; g.drawMenu(); })()")
    pg.wait_for_timeout(1200)

    # captura del ESTADO INICIAL (render asentado — se verifica offline)
    cap0 = pg.evaluate('''() => { const g = window.__PP_GAME;
      return { ids: (g.menuRects || []).map(r2 => r2.id),
        pag: g.menuPage,
        cap: g.menuCanvas.toDataURL('image/png') }; }''')
    caps['inicial'] = cap0['cap']
    print('1 estado inicial: pag', cap0['pag'], '· ids', cap0['ids'])
    if cap0['pag'] != 'escalera':
        MAL.append('la página no es escalera: %s' % cap0['pag'])
    if 'esc:play:0' not in cap0['ids']:
        MAL.append('falta el botón JUGAR del bloque bronce')
    for i in (1, 2, 3, 4):
        if 'esc:play:' + str(i) in cap0['ids']:
            MAL.append('botón JUGAR en bloque bloqueado %d' % i)

    # 2 · BRONCE 2/3 (tapas exactas)
    st = pg.evaluate('(stJson) => { const g = window.__PP_GAME;' + CUERPO +
                     ' }', json.dumps({'div': 0, 'done': {'roko': True,
                      'marta': True}, 'rec': {}, 'crowned': False}))
    print('2 bronce 2/3: tapas', [st['tapa1_0'], st['tapa2_0'], st['tapa3_0']])
    if st['tapa1_0'] < 300 or st['tapa2_0'] < 300:
        MAL.append('las tapas de rivales vencidos no aparecen: %d/%d'
                   % (st['tapa1_0'], st['tapa2_0']))
    if st['tapa3_0'] > 40:
        MAL.append('tapado el rival 3 SIN estar vencido: %d' % st['tapa3_0'])
    if 'esc:play:0' not in st['ids']:
        MAL.append('el botón de bronce desapareció con 2/3')

    # 3 · BRONCE 3/3 pre-corona
    st = pg.evaluate('(stJson) => { const g = window.__PP_GAME;' + CUERPO +
                     ' }', json.dumps(
        {'div': 1, 'done': {'roko': True, 'marta': True, 'paco': True},
         'rec': {}, 'crowned': False}))
    print('3 bronce superada: victoria0', st['victoria0'], '· candado0',
          st['candado0'])
    if st['victoria0'] < 300:
        MAL.append('el rosetón de victoria no tapa el candado: %d'
                   % st['victoria0'])
    if st['gris0'] > 200:
        # r171 · el ARCO GRIS del candado (y≈55-130 del arte) es lo que
        # asoma si el rosetón no tapa entero: el rosetón no tiene gris
        MAL.append('bronce superada muestra el arco del candado: %d'
                   % st['gris0'])
    if 'esc:play:0' in st['ids']:
        MAL.append('se permite JUGAR en la carrera ya superada')
    if 'esc:play:1' not in st['ids']:
        MAL.append('plata no se desbloqueó al superar bronce')
    if st['btn1'] < 1500:
        MAL.append('el botón de plata no se pinta: %d' % st['btn1'])

    # 4 · CORONADA: todo abierto
    st = pg.evaluate('(stJson) => { const g = window.__PP_GAME;' + CUERPO +
                     ' }', json.dumps(
        {'div': 4,
         'done': {r: True for r in
                  ['roko', 'marta', 'paco', 'lulu', 'paola', 'fede',
                   'carla', 'oscar', 'tomas', 'vera', 'gus', 'nina',
                   'rayo', 'muro', 'leyenda']},
         'rec': {}, 'crowned': True}))
    caps['coronada'] = pg.evaluate(
        "window.__PP_GAME.menuCanvas.toDataURL('image/png')")
    print('4 coronada: candados',
          [st['candado%d' % i] for i in range(5)],
          '· botones', [st['btn%d' % i] for i in range(5)])
    for i in range(5):
        if st['candado%d' % i] > 500:
            MAL.append('coronada: bloque %d sigue cerrado' % i)
        if st['victoria%d' % i] > 40:
            MAL.append('coronada: rosetón residual en bloque %d' % i)
        if 'esc:play:' + str(i) not in st['ids']:
            MAL.append('coronada: falta el botón del bloque %d' % i)

    # 5 · CLICK: duelo con el primer rival + victoria + revancha coronada
    pg.evaluate('''() => { const g = window.__PP_GAME;
      localStorage.setItem('pp_carrera_v1', JSON.stringify(
        { div: 1, done: { roko: true, marta: true, paco: true },
          rec: {}, crowned: false }));
      g.drawMenu(); }''')
    pg.wait_for_timeout(300)
    duel = pg.evaluate('''() => { const g = window.__PP_GAME;
      const i = (g.menuRects || []).findIndex(x => x.id === 'esc:play:1');
      if (i < 0) return { err: 'sin rect esc:play:1' };
      g.menuClick(i, 0);
      return { cm: g.carreraMatch && { div: g.carreraMatch.div,
          rId: g.carreraMatch.rId },
        menu: g.menuOpen, modo: g.mode }; }''')
    print('5 click JUGAR (plata):', duel)
    if duel.get('err'):
        MAL.append(duel['err'])
    elif not duel.get('cm') or duel['cm'].get('rId') != 'lulu':
        MAL.append('el duelo no arranca con el PRIMER rival pendiente '
                   '(lulu): %s' % duel.get('cm'))
    elif duel.get('menu'):
        MAL.append('el menú no se cerró al lanzar el duelo')
    win = pg.evaluate('''() => { const g = window.__PP_GAME;
      g._carreraResultado(true);
      return JSON.parse(localStorage.getItem('pp_carrera_v1') || '{}'); }''')
    print('   tras ganar:', win.get('done'), '· div', win.get('div'))
    if not win.get('done', {}).get('lulu'):
        MAL.append('ganar no marcó al rival lulu')
    rev = pg.evaluate('''() => { const g = window.__PP_GAME;
      localStorage.setItem('pp_carrera_v1', JSON.stringify(
        { div: 4, done: { roko: true, marta: true, paco: true, lulu: true,
          paola: true, fede: true, carla: true, oscar: true, tomas: true,
          vera: true, gus: true, nina: true, rayo: true, muro: true,
          leyenda: true }, rec: { roko: { w: 2, l: 1 } }, crowned: true }));
      g._escalaJugar(0);
      return g.carreraMatch && { div: g.carreraMatch.div,
        rId: g.carreraMatch.rId }; }''')
    print('   revancha coronada (div 0):', rev)
    if not rev or rev.get('rId') != 'roko':
        MAL.append('con la corona no se permite revancha en div 0: %s' % rev)

    print('pageerrors:', errs[:3] or 'ninguno')
    if errs:
        MAL.append('pageerror: %s' % errs[0])
    b.close()

# verificación OFFLINE del estado inicial: candados de las 4 carreras
# bloqueadas sobre el SNAPSHOT asentado (inmune al fx de apertura)
if 'inicial' in caps:
    im1 = Image.open(io.BytesIO(base64.b64decode(
        caps['inicial'].split(',', 1)[1]))).convert('RGBA')
    px1 = im1.load()
    W1 = im1.size[0]
    # mapa: si el canvas es la rodaja de la panela (1472), x = lienzo-1112
    dx1 = -1112 if W1 == 1472 else 0
    ks = 1.09

    def ambar(r, g, b, a):
        return a > 100 and r > 140 and g > 90 and b < 140 and r > b + 40

    cand = []
    for i in range(5):
        by = Y0 + i * (BH + GAP)
        n = 0
        x0 = round(OX + SANG + (1873 - 55) * ks) + dx1
        y0b = round(Y0 + i * (BH + GAP) + 84 * ks)
        for yy in range(y0b, y0b + max(1, round(56 * ks))):
            for xx in range(x0, x0 + max(1, round(77 * ks))):
                r, g, b, a = px1[xx, yy]
                if ambar(r, g, b, a):
                    n += 1
        cand.append(n)
    print('1 estado inicial · candados offline:', cand)
    if cand[0] > 500:
        MAL.append('bronce NO está abierta (candado %d)' % cand[0])
    for i in (1, 2, 3, 4):
        if cand[i] < 500:
            MAL.append('bloque %d sin candado (debe estar bloqueado): %d'
                       % (i, cand[i]))

# captura compuesta (los 3 estados apilados)
if caps:
    filas = []
    for nombre in ('inicial', 'coronada'):
        im = Image.open(io.BytesIO(base64.b64decode(
            caps[nombre].split(',', 1)[1])))
        filas.append(im)
    ancho = min(f.width for f in filas)
    filas = [f.resize((ancho, int(f.height * ancho / f.width)),
                      Image.LANCZOS) for f in filas]
    hoja = Image.new('RGB', (ancho, sum(f.height + 14 for f in filas)),
                     (16, 20, 26))
    y = 0
    for f in filas:
        hoja.paste(f, (0, y))
        y += f.height + 14
    hoja.save(os.path.join(SALIDA, 'captura_escalera_r170.png'), quality=90)
    print('captura: captura_escalera_r170.png')

if MAL:
    print('\n== FALLOS ==')
    for m in MAL:
        print('✗', m)
    raise SystemExit(1)
print('\n== RESULTADO ==\n probe r170 limpio: bloques con estado vivo, tapas y victoria exactas, JUGAR lanza el duelo con el primer rival, corona abre todo')
