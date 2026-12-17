#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""r166 · LA CARTELA MANDA (probe de los 5 puntos del dueño):
1 · CONFINAMIENTO: las palas viven SOLO en Main y el recurso SOLO en
    Jugar — al navegar a otra cartela, al entrar en Escalera/Entrena o al
    cerrar el menú (modo lanzado), TODAS las mallas se ocultan; al abrir
    la cartela se re-invocan (crossfade re-armado, 1 recurso a la vez).
2 · SIN CORTES: los 5 rótulos de Jugar (es y en) miden, con la fuente
    VIVA del entorno, dentro de la zona de texto (tx escalado + sangre
    30 px) al font calculado por el painter — y nada se pinta fuera del
    botón (franja limpia a la derecha del tutorial).
3 · CARTELAS NUEVAS: page:escalera y page:entrena pintan su cartela
    (título con placa dorada + volver page:jugar) y el volver regresa a
    Jugar.
4 · REPOSO: drawMenu sigue sin repintar en bucle (guardia r164).
Capturas: Jugar (botones 600×150) y Escalera (cartela nueva)."""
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
    with http.server.ThreadingHTTPServer(('127.0.0.1', 3036), H) as h:
        h.serve_forever()


threading.Thread(target=serve, daemon=True).start()
with sync_playwright() as pw:
    b = pw.chromium.launch(args=['--use-gl=swiftshader'])
    pg = b.new_page(viewport={'width': 1280, 'height': 720})
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:150]))
    pg.goto('http://127.0.0.1:3036/game.html', wait_until='load')
    lista = False
    for _ in range(40):
        pg.wait_for_timeout(500)
        lista = pg.evaluate(
            'window.__PP_GAME ? (window.__PP_GAME._uiCartelaLista("Main") '
            '&& window.__PP_GAME._uiCartelaLista("Jugar") '
            '&& window.__PP_GAME._uiCartelaLista("Escalera") '
            '&& window.__PP_GAME._uiCartelaLista("Entrena")) : false')
        if lista:
            break
    if not lista:
        MAL.append('el arte no llegó en 20 s (Main/Jugar/Escalera/Entrena)')

    pg.evaluate('''() => { const g = window.__PP_GAME;
      g.menuOpen = true; g.menuSec = 'match';
      g.menuFxInicia('in'); g.drawMenu(); }''')
    pg.wait_for_timeout(900)

    # 1 · CONFINAMIENTO de las mallas vivas
    conf = pg.evaluate('''async () => { const g = window.__PP_GAME;
      const est = () => ({
        palas: !!(g._uiMallaPalas && g._uiMallaPalas.visible),
        rec: !!(g._uiMallaRecIn && g._uiMallaRecIn.visible),
        opRec: g._uiMallaRecIn ? +g._uiMallaRecIn.material.opacity.toFixed(2)
               : -1 });
      const nav = (id) => {
        const i = (g.menuRects || []).findIndex(x => x.id === id);
        g.menuClick(i, 0); g.drawMenu(); };
      const fuera = {};
      await new Promise(r2 => setTimeout(r2, 900));
      fuera.main = est();                       // palas VIVAS en Main
      nav('page:jugar');
      await new Promise(r2 => setTimeout(r2, 900));
      fuera.jugar = est();                      // palas MUERTAS, rec VIVO
      nav('page:escalera');
      await new Promise(r2 => setTimeout(r2, 900));
      fuera.escalera = est();                   // TODO muerto
      g.menuOpen = false; g._uiVivasTick(performance.now());
      fuera.cerrado = est();                    // TODO muerto (modo lanzado)
      g.menuOpen = true; g.menuPage = 'main'; g.drawMenu();
      await new Promise(r2 => setTimeout(r2, 900));
      fuera.reabierto = est();                  // palas de nuevo VIVAS
      return fuera; }''')
    print('1 confinamiento:', conf)
    if not conf['main']['palas']:
        MAL.append('las palas no viven en Main: %s' % conf['main'])
    if conf['jugar']['palas'] or not conf['jugar']['rec']:
        MAL.append('en Jugar las palas siguen vivas o el recurso no: %s'
                   % conf['jugar'])
    if conf['escalera']['palas'] or conf['escalera']['rec']:
        MAL.append('los recursos vivos se salen de su cartela (Escalera): %s'
                   % conf['escalera'])
    if conf['cerrado']['palas'] or conf['cerrado']['rec']:
        MAL.append('al cerrar el menú los recursos siguen vivos: %s'
                   % conf['cerrado'])
    if not conf['reabierto']['palas']:
        MAL.append('al reabrir Main las palas no vuelven: %s'
                   % conf['reabierto'])

    # a Jugar para las pruebas de maquetación y navegación
    pg.evaluate('''() => { const g = window.__PP_GAME;
      const i = (g.menuRects || []).findIndex(x => x.id === 'page:jugar');
      g.menuClick(i, 0); g.drawMenu(); }''')
    pg.wait_for_timeout(900)

    # 2 · SIN CORTES: el rótulo cabe (fuente viva) y no se pinta fuera
    cortes = pg.evaluate('''() => { const g = window.__PP_GAME;
      const cv = document.createElement('canvas');
      const c2 = cv.getContext('2d');
      const es = { jug_maquina: 'JUGAR CONTRA LA MÁQUINA',
        jug_entrena: 'ENTRENAMIENTO', sec_surv: 'SUPERVIVENCIA',
        jug_escalera: 'ESCALERA DE CAMPEONATO', tut_hub: 'TUTORIAL' };
      const en = { jug_maquina: 'PLAY AGAINST THE MACHINE',
        jug_entrena: 'TRAINING', sec_surv: 'SURVIVAL',
        jug_escalera: 'CHAMPIONSHIP LADDER', tut_hub: 'TUTORIAL' };
      const mide = (lbl, w) => {
        const kE = w / 520;
        let f = Math.min(40 * kE, 40 * kE);
        const tx = Math.round(150 * kE), txMax = w - tx - 30;
        c2.font = '800 ' + f + 'px system-ui, sans-serif';
        while (f > 16 && c2.measureText(lbl).width > txMax) {
          f -= 2;
          c2.font = '800 ' + f + 'px system-ui, sans-serif';
        }
        return Math.round(c2.measureText(lbl).width - txMax); };
      const r = {};
      for (const k of Object.keys(es)) {
        r['es:' + k] = mide(es[k], 600);      // <=0: cabe con sangre
        r['en:' + k] = mide(en[k], 600);
      }
      return r; }''')
    peores = {k: v for k, v in cortes.items() if v > 0}
    print('2 margen sobrante por rótulo (≤0 cabe):', cortes)
    if peores:
        MAL.append('rótulos sin sitio (px de desborde): %s' % peores)
    fuera = pg.evaluate('''() => { const g = window.__PP_GAME;
      const c = g.menuCanvas.getContext('2d');
      const f2 = (id) => (g.menuRects || []).find(x => x.id === id);
      const rT = f2('tut:go');
      const d = c.getImageData(Math.round(rT.x + rT.w + 3),
        Math.round(rT.y + rT.h / 2 - 34), 24, 68).data;
      let n = 0;
      for (let i = 0; i < d.length; i += 4)
        if (d[i] > 225 && d[i+1] > 225 && d[i+2] > 225) n++;
      return n; }''')
    print('2 píxeles claros fuera del botón tutorial:', fuera)
    if fuera > 12:
        MAL.append('el rótulo del tutorial se pinta fuera del botón: %d px'
                   % fuera)

    # 3 · CARTELAS NUEVAS: escalera y entrena + volver
    cap_jugar = pg.evaluate(
        'window.__PP_GAME.menuCanvas.toDataURL("image/png")')
    for pag, nom in (('page:escalera', 'Escalera'),
                     ('page:entrena', 'Entrena')):
        pg.evaluate('''(pag2) => { const g = window.__PP_GAME;
          const i = (g.menuRects || []).findIndex(x => x.id === pag2);
          g.menuClick(i, 0); g.drawMenu(); }''', pag)
        # r166 · en headless (software GL ~1 fps) el tick tarda un par de
        # fotogramas de reloj en ocultar: sondeo hasta 4 s (en el visor
        # real es el siguiente fotograma, 72-90 Hz).
        # r167 · Entrena tiene RECURSO PROPIO: allí se sondea palas fuera
        # Y su recurso VIVO (el crossfade tarda en headless).
        if nom == 'Entrena':
            for _ in range(10):
                pg.wait_for_timeout(500)
                ok2 = pg.evaluate('''() => { const g = window.__PP_GAME;
                  return !(g._uiMallaPalas && g._uiMallaPalas.visible) &&
                    !!(g._uiMallaRecIn && g._uiMallaRecIn.visible); }''')
                if ok2:
                    break
        else:
            for _ in range(8):
                pg.wait_for_timeout(500)
                ok2 = pg.evaluate('''() => { const g = window.__PP_GAME;
                  return !(g._uiMallaRecIn && g._uiMallaRecIn.visible) &&
                    !(g._uiMallaPalas && g._uiMallaPalas.visible); }''')
                if ok2:
                    break
        pg.wait_for_timeout(200)
        st = pg.evaluate('''(nom2) => { const g = window.__PP_GAME;
          const c = g.menuCanvas.getContext('2d');
          const atras = (g.menuRects || []).find(x => x.id === 'page:jugar');
          let oro = 0;
          const franja = [];
          if (atras) {
            const d = c.getImageData(1112 + 536, 52, 400, 6).data;
            for (let i = 0; i < d.length; i += 4)
              if (d[i] > 200 && d[i+1] > 150 && d[i+2] < 140) oro++;
            const d2 = c.getImageData(1200, 53, 1400, 1).data;
            for (let x = 0; x < 1400; x += 100)
              franja.push([x + 1200, d2[x*4], d2[x*4+1], d2[x*4+2]]);
          }
          return { pag: g.menuPage, atras: !!atras, oro, franja,
            palas: !!(g._uiMallaPalas && g._uiMallaPalas.visible),
            rec: !!(g._uiMallaRecIn && g._uiMallaRecIn.visible) }; }''', nom)
        print('3 cartela %s:' % nom, st['pag'], 'atras', st['atras'],
              'oro', st['oro'], 'rec', st['rec'])
        print('   franja y=53:', st['franja'][:7])
        if st['pag'] != pag.split(':')[1]:
            MAL.append('la página %s no navegó: %s' % (pag, st['pag']))
        if not st['atras'] or st['oro'] < 40:
            MAL.append('la cartela %s sin título/volver: %s' % (nom, st))
        # r167 · Entrena tiene RECURSO PROPIO: rec True es lo correcto allí
        rec_ok = st['rec'] if nom == 'Entrena' else not st['rec']
        if st['palas'] or not rec_ok:
            MAL.append('recursos vivos fuera de su cartela en %s' % nom)
        if nom == 'Escalera':
            cap_esc = pg.evaluate(
                'window.__PP_GAME.menuCanvas.toDataURL("image/png")')
        pg.evaluate('''() => { const g = window.__PP_GAME;
          const i = (g.menuRects || []).findIndex(x => x.id === 'page:jugar');
          g.menuClick(i, 0); g.drawMenu(); }''')
        pg.wait_for_timeout(300)
        vuelve = pg.evaluate('window.__PP_GAME.menuPage')
        if vuelve != 'jugar':
            MAL.append('el volver de %s no regresa a Jugar: %s' % (nom, vuelve))

    # 4 · reposo sin repintar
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
    '/home/z/my-project/public/assets/ui/UI_Default/Jugar/jugar.png'
).convert('RGBA')
for nombre, data, comps in (
        ('captura_menu_jugar_r166.png', cap_jugar,
         [(REC, 1112 + 116, 170, 1240, 620)]),
        ('captura_menu_escalera_r166.png', cap_esc, [])):
    im = Image.open(io_bytes(data)).convert('RGBA')
    for arte, x, y, w, h in comps:
        im.alpha_composite(arte.resize((w, h)), (x, y))
    im.convert('RGB').resize((1476, 560)).save(
        os.path.join(SALIDA, nombre), quality=92)
    print('captura:', nombre)

if MAL:
    print('\n== FALLOS ==')
    for m in MAL:
        print('✗', m)
    raise SystemExit(1)
print('\n== RESULTADO ==\n probe r166 limpio: confinamiento, sin cortes, cartelas nuevas y reposo verificados')
