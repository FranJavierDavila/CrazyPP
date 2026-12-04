#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""r175 · ENCAJE AVATAR→MARCO + RIVALES QUE RESPIRAN (encargos del dueño):
A · MARCADOR DE ENTRENAMIENTO: sin cambios de r174 (recorte limpio
    (118,104)-(1940,898), maquetación 360/342/583/670/772, total 858,
    estrellas y 200) — regresión.
B · MARCADOR DE PARTIDO: nombre largo → primer nombre (regresión r174).
C · ESCALERA: las 3 líneas de rivales al MISMO tamaño y Rival 3 DENTRO
    del bloque (baselines 132/170/208 del arte · fs 27 — antes 31).
D · MAIN: rótulos TODOS alineados a la izquierda en una x común.
E · TIENDA: el arte del dueño carga (24 bustos · 20 marcos) y los 20
    huecos interiores de los marcos quedan MEDIDOS (window.__PP_HUECOS,
    ratios 0,60-0,78) — encaje avatar→marco por marco.
F · CHIP DE PERFIL (page:perfil): el anillo de oro se dibuja ENCIMA del
    busto y el busto al radio del hueco (≈77 de 100): la banda del anillo
    es visible a r 85 (antes el avatar a r 92 tapaba la banda)."""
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


def serve():
    class H(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    with http.server.ThreadingHTTPServer(('127.0.0.1', 3064), H) as h:
        h.serve_forever()


threading.Thread(target=serve, daemon=True).start()
caps = {}
with sync_playwright() as pw:
    b = pw.chromium.launch(args=['--use-gl=swiftshader'])
    pg = b.new_page(viewport={'width': 1280, 'height': 720})
    pg.add_init_script('''try {
      localStorage.setItem('pp_player_name', 'XAVIER');
      localStorage.setItem('pp_lang', 'es');
      window.__pp2DPlay = true;
      localStorage.removeItem('pp_carrera_v1');
      localStorage.setItem('pp_perfil_v1', JSON.stringify(
        { pais: 'ES', avatar: 'robot', marco: 'oro' }));
    } catch (e) { /* */ }''')
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:150]))
    pg.goto('http://127.0.0.1:3064/game.html', wait_until='load')

    for _ in range(30):
        pg.wait_for_timeout(500)
        ok = pg.evaluate('''() => { const g = window.__PP_GAME;
          return !!(g && g._menuPanelaEscalera &&
                    g._uiCartelaLista && g._uiCartelaLista('Escalera') &&
                    g._uiCartelaLista('Main')); }''')
        if ok:
            break
    else:
        print('✗ el arte (Escalera/Main) no llegó en 15 s')
        raise SystemExit(1)

    # ---------- A · ENTRENAMIENTO: perímetro limpio + posiciones ----------
    pg.evaluate('''() => { const g = window.__PP_GAME;
      g.enterCalib();
      const txT = (k) => { try { return window.__PP_TRAIN.tx(k); }
        catch (e) { return k; } };
      g.scoreboardTrain({ modo: 'JUNTO A LA LÍNEA', racha: 0, meta: 5,
        prec: 100, sesion: 12, total: 461, stars: 3, esRally: false,
        lRacha: txT('hud_racha'), lMeta: txT('hud_meta'),
        lPrec: txT('hud_prec'), lRally: txT('hud_rally'),
        estado: 'fuera', lFuera: txT('hud_fuera'),
        lLogro: txT('hud_logro') });
      if (g.scoreboardTrainGroup) g.scoreboardTrainGroup.visible = true; }''')
    pg.wait_for_timeout(700)
    ent = pg.evaluate('''() => { const g = window.__PP_GAME;
      const p = g.scoreboardTrainGroup.children[0];
      const t = p.material.map;
      const out = {
        w: Math.round(p.geometry.parameters.width * 10000) / 10000,
        h: Math.round(p.geometry.parameters.height * 10000) / 10000,
        rep: [Math.round(t.repeat.x * 10000) / 10000,
          Math.round(t.repeat.y * 10000) / 10000],
        off: [Math.round(t.offset.x * 10000) / 10000,
          Math.round(t.offset.y * 10000) / 10000] };
      const cv = t.image;
      const c = cv.getContext('2d');
      const caja = (x, y, w, h, prueba) => {
        const d = c.getImageData(x, y, w, h).data;
        let mn = [1e9, 1e9], mx = [-1, -1], n = 0;
        for (let yy = 0; yy < h; yy++)
          for (let xx = 0; xx < w; xx++) {
            const k = (yy * w + xx) * 4;
            if (prueba(d[k], d[k+1], d[k+2], d[k+3])) {
              n++;
              const px = x + xx, py = y + yy;
              if (px < mn[0]) mn[0] = px;
              if (px > mx[0]) mx[0] = px;
              if (py < mn[1]) mn[1] = py;
              if (py > mx[1]) mx[1] = py;
            }
          }
        return n > 40 ? { n, cx: Math.round((mn[0] + mx[0]) / 2),
          cy: Math.round((mn[1] + mx[1]) / 2), maxY: mx[1] } : null;
      };
      out.modo = caja(150, 320, 950, 70, (r, g2, b2, a) =>
        a > 200 && r > 170 && g2 > 195 && b2 > 210);
      out.prec = caja(1350, 300, 520, 70, (r, g2, b2, a) =>
        a > 200 && r > 232 && g2 > 232 && b2 > 232);
      out.big = caja(380, 380, 1300, 220, (r, g2, b2, a) =>
        a > 200 && r > 232 && g2 > 232 && b2 > 232);
      out.etiq = caja(600, 620, 900, 70, (r, g2, b2, a) =>
        a > 200 && Math.abs(r - 159) < 30 && Math.abs(g2 - 179) < 30 &&
        Math.abs(b2 - 200) < 32);
      out.fuera = caja(700, 710, 700, 100, (r, g2, b2, a) =>
        a > 200 && r > 185 && g2 < 140 && b2 < 150);
      out.total = caja(1760, 800, 220, 80, (r, g2, b2, a) =>
        a > 200 && r > 232 && g2 > 232 && b2 > 232);
      out.estrellas = [0, 1, 2].map((i) => caja(
        [1637, 1721, 1803][i] - 46, 154, 92, 92, (r, g2, b2, a) =>
          a > 200 && r > 190 && g2 > 140 && b2 < 130));
      out.cap = cv.toDataURL('image/png');
      return out; }''')
    caps['entreno'] = ent.pop('cap')
    print('A entreno:', ent)
    # r180 · el recorte es POR EL ALFA (bbox del contenido: (75,164)-(...)):
    # el plano escala con el bbox real del PNG y ya no corta el neón
    if abs(ent['w'] - 2.439) > 0.02 or abs(ent['h'] - 1.085) > 0.02:
        MAL.append('el plano no escala con el bbox del alfa: %s' %
                   [ent['w'], ent['h']])
    if abs(ent['rep'][0] - 0.9429) > 0.004 or \
       abs(ent['rep'][1] - 0.8389) > 0.004 or \
       abs(ent['off'][0] - 0.0366) > 0.004 or \
       abs(ent['off'][1] - 0.0879) > 0.004:
        MAL.append('el recorte no sigue el alfa del PNG: %s %s' %
                   (ent['rep'], ent['off']))
    if not ent['modo'] or abs(ent['modo']['cy'] - 343) > 22:
        MAL.append('el modo no está más bajo (baseline 360): %s'
                   % ent['modo'])
    if not ent['prec'] or abs(ent['prec']['cy'] - 325) > 22:
        MAL.append('la precisión no está más baja (baseline 342): %s'
                   % ent['prec'])
    if not ent['big'] or abs(ent['big']['cx'] - 1034) > 70:
        MAL.append('el número gigante no centra: %s' % ent['big'])
    if not ent['etiq'] or abs(ent['etiq']['cy'] - 653) > 22:
        MAL.append('la etiqueta RACHA·META no está a 670: %s'
                   % ent['etiq'])
    if not ent['fuera'] or ent['fuera']['maxY'] > 779:
        MAL.append('FUERA no queda por encima de la banda azul: %s'
                   % ent['fuera'])
    if not ent['total'] or abs(ent['total']['cy'] - 841) > 20:
        MAL.append('el total no está alineado con «Total» (858): %s'
                   % ent['total'])
    for i, e in enumerate(ent['estrellas']):
        if not e or abs(e['cy'] - 199) > 8:
            MAL.append('la estrella %d no está en su hueco (y 200): %s'
                       % (i, e))
    pg.evaluate('''() => { const g = window.__PP_GAME;
      if (g.scoreboardTrainGroup) g.scoreboardTrainGroup.visible = false;
      g.enterHall(); }''')
    pg.wait_for_timeout(400)

    # ---------- B · MARCADOR DE PARTIDO: nombre desbordado → 1ª palabra ----------
    # (el update y la medida en el MISMO evaluate: el tick del juego
    # repinta con su estado vivo en cuanto cede el turno)
    nom = pg.evaluate('''() => { const g = window.__PP_GAME;
      g.enterCalib();
      g.scoreboardUpdate({ pName: 'XAVIER', pPais: 'ES',
        pAvatar: 'robot', pMarco: 'oro', player: 11,
        rName: 'Roko el atrevido', rPais: '', rAvatar: 'as',
        rMarco: 'bronce', ai: 8 });
      const p = g.scoreboardGroup.children.find((o) => o.material &&
        o.material.map && o.material.map.image &&
        o.material.map.image.getContext);
      const cv = p.material.map.image;
      const c = cv.getContext('2d');
      // franja derecha del nombre (x 1220-1520, filas 90-150)
      const d = c.getImageData(1180, 88, 360, 66).data;
      let mn = 1e9, mx = -1, n = 0;
      for (let yy = 0; yy < 66; yy++)
        for (let xx = 0; xx < 360; xx++) {
          const k = (yy * 360 + xx) * 4;
          if (d[k+3] > 200 && d[k] > 232 && d[k+1] > 232 && d[k+2] > 232) {
            n++;
            const px = 1180 + xx;
            if (px < mn) mn = px;
            if (px > mx) mx = px;
          }
        }
      return { n, mn, mx, ancho: n ? mx - mn : null, tope: 1503,
        cap: cv.toDataURL('image/png') }; }''')
    caps['partido'] = nom.pop('cap')
    print('B nombre largo:', nom)
    if not nom['n'] or nom['ancho'] is None:
        MAL.append('el nombre rival no se pinta')
    elif nom['ancho'] > 210:
        MAL.append('el nombre largo no se acorta a la 1ª palabra: %s' %
                   nom['ancho'])
    elif nom['mx'] is not None and nom['mx'] > nom['tope']:
        MAL.append('el nombre se sale de su franja (fin %s > %s)' %
                   (nom['mx'], nom['tope']))
    pg.evaluate('''() => { window.__PP_GAME.scoreboardGroup.visible = false;
      window.__PP_GAME.enterHall(); }''')
    pg.wait_for_timeout(300)

    # ---------- C · ESCALERA: 3 líneas iguales y Rival 3 dentro ----------
    pg.evaluate('''() => { const g = window.__PP_GAME;
      g.menuOpen = true; g.menuSec = 'match'; g.menuFxInicia('in');
      g.drawMenu();
      const i1 = (g.menuRects || []).findIndex(x => x.id === 'page:jugar');
      g.menuClick(i1, 0); g.drawMenu();
      const i2 = (g.menuRects || []).findIndex(x => x.id === 'page:escalera');
      g.menuClick(i2, 0); g.drawMenu(); g.drawMenu(); }''')
    pg.wait_for_timeout(1100)
    esc = pg.evaluate('''() => { const g = window.__PP_GAME;
      // la escalera pinta en SU LIENZO dedicado (2600×1400)
      const cv = g._menuPanelaEscalera.userData.cv;
      const c = cv.getContext('2d');
      const s = 1.09, X0 = 184, Y0 = 125;
      const blanco = (r, g2, b2, a) =>
        a > 200 && r > 232 && g2 > 205 && b2 > 165;
      const cajaF = (x, y, w, h) => {
        const W2 = Math.round(w), H2 = Math.round(h);
        const d = c.getImageData(Math.round(x), Math.round(y),
          W2, H2).data;
        let mn = [1e9, 1e9], mx = [-1, -1], n = 0;
        for (let yy = 0; yy < H2; yy++)
          for (let xx = 0; xx < W2; xx++) {
            const k = (yy * W2 + xx) * 4;
            if (blanco(d[k], d[k+1], d[k+2], d[k+3])) {
              n++;
              const px = x + xx, py = y + yy;
              if (px < mn[0]) mn[0] = px;
              if (px > mx[0]) mx[0] = px;
              if (py < mn[1]) mn[1] = py;
              if (py > mx[1]) mx[1] = py;
            }
          }
        return n > 30 ? { n, alto: mx[1] - mn[1], maxY: mx[1] } : null;
      };
      const txX = X0 + 300 * s, txW = 610 * s;
      const lineas = [];
      for (const j of [0, 1, 2]) {
        const yb = Y0 + (132 + j * 38) * s;
        lineas.push(cajaF(txX, yb - 34, txW, 44));
      }
      // fuera del panel del arte (filas 372-404 del bloque 0): sin texto
      const fuga = cajaF(txX, 372, txW, 30);
      // diagnóstico: blanco cálido en la franja amplia (filas 220-380)
      const d = c.getImageData(511, 220, 665, 160).data;
      let nG = 0;
      for (let k = 0; k < d.length; k += 4)
        if (d[k] > 232 && d[k+1] > 205 && d[k+2] > 165 && d[k+3] > 200) nG++;
      return { l0: lineas[0], l1: lineas[1], l2: lineas[2],
        fuga, nG, pag: g.menuPage,
        cap: cv.toDataURL('image/png') }; }''')
    caps['escalera'] = esc.pop('cap')
    print('C escalera:', esc)
    alturas = [esc['l0'] and esc['l0']['alto'], esc['l1'] and esc['l1']['alto'],
               esc['l2'] and esc['l2']['alto']]
    if not all(alturas):
        MAL.append('faltan líneas de rivales: %s' % alturas)
    else:
        if max(alturas) - min(alturas) > 7:
            MAL.append('las 3 líneas no tienen el mismo tamaño: %s' %
                       alturas)
    if esc['l2'] and esc['l2']['maxY'] > 370:
        MAL.append('Rival 3 se sale del panel del bloque (maxY %s)' %
                   esc['l2']['maxY'])
    if esc['fuga'] and esc['fuga']['n'] > 25:
        MAL.append('queda texto bajo el panel del bloque: %s' % esc['fuga'])

    # ---------- D · MAIN: todos alineados a la izquierda ----------
    pg.evaluate('''() => { const g = window.__PP_GAME;
      g.menuOpen = true; g.menuPage = 'main'; g.menuSec = 'match';
      g.drawMenu(); g.drawMenu(); }''')
    pg.wait_for_timeout(800)
    main = pg.evaluate('''() => { const g = window.__PP_GAME;
      const c = g.menuCanvas.getContext('2d');
      const ox = 1112;   // panela C
      const filas = [490, 638, 786, 934, 1082, 1230];
      const izdas = [];
      for (const by of filas) {
        // ventana TRAS el icono del arte (los iconos blancos acaban
        // ≈2160 y el rótulo común arranca ≈2173)
        const wx = ox + 898 + 166, wy = by + 42, ww = 520 - 196, wh = 46;
        const d = c.getImageData(wx, wy, ww, wh).data;
        let mn = 1e9, n = 0;
        for (let yy = 0; yy < wh; yy++)
          for (let xx = 0; xx < ww; xx++) {
            const k = (yy * ww + xx) * 4;
            if (d[k+3] > 200 && d[k] > 240 && d[k+1] > 240 && d[k+2] > 240) {
              n++;
              const px = wx + xx;
              if (px < mn) mn = px;
            }
          }
        izdas.push(n ? mn : null);
      }
      return { izdas, cap: g.menuCanvas.toDataURL('image/png') }; }''')
    caps['menu'] = main.pop('cap')
    print('D bordes izquierdos:', main['izdas'])
    valid = [v for v in main['izdas'] if v is not None]
    if len(valid) < 6:
        MAL.append('faltan rótulos en el Main: %s' % main['izdas'])
    elif max(valid) - min(valid) > 14:
        MAL.append('los rótulos del Main no comparten la izquierda: %s'
                   % main['izdas'])

    # ---------- E · TIENDA DE AVATARES/MARCOS: el arte del dueño ----------
    pg.evaluate('''() => { const g = window.__PP_GAME;
      const i = (g.menuRects || []).findIndex(x => x.id === 'page:perfil');
      g.menuClick(i, 0); g.drawMenu(); }''')
    pg.wait_for_timeout(700)

    # ---------- F · AVATAR GRANDE DE LA FICHA: el marco ENVUELVE ----------
    # (r177 · el avatar grande de la ficha v2 vive en (1472, 560) a r 260:
    #  mismo encaje r175 — busto al radio del hueco y dibujado ANTES del
    #  anillo. Muestreo a r 230: la banda de oro es visible.)
    chip = pg.evaluate('''() => { const g = window.__PP_GAME;
      const c = g.menuCanvas.getContext('2d');
      const W = g.menuCanvas.width;
      let izq = -1;
      for (const yy of [552, 560, 568]) {
        const fila = c.getImageData(1150, yy, W - 1150, 1).data;
        let run = 0;
        for (let x = 0; x < W - 1150; x++) {
          const k = x * 4;
          if (fila[k + 3] > 200 && fila[k] > 140 && fila[k + 1] > 90 &&
              fila[k + 2] < 180) {
            run++;
            if (run >= 3) { izq = 1150 + x - 2; break; }
          } else run = 0;
        }
        if (izq >= 0) break;
      }
      if (izq < 0) return { izq };
      const cx = izq + 260;   // radio exterior del anillo grande
      const p = (rr) => {
        const d = c.getImageData(cx + rr, 560, 1, 1).data;
        return [d[3], d[0], d[1], d[2]];
      };
      return { izq, cx, banda: p(230), banda2: p(248), hueco: p(140) }; }''')
    print('F avatar grande:', chip)
    if chip['izq'] is None or chip['izq'] < 0:
        MAL.append('no encuentro el anillo de oro del avatar grande')
    else:
        bd = chip['banda']
        if not bd or bd[0] < 200:
            MAL.append('la banda del anillo no se pinta a r 230: %s' % bd)
        elif bd[1] < 130:
            MAL.append('el busto sigue TAPANDO la banda del anillo '
                       '(píxel oscuro %s a r 230)' % bd)

    # ---------- E (continúa): perfil_edit con el arte ----------
    tienda = pg.evaluate('''() => { const g = window.__PP_GAME;
      // pestaña avatar de la tienda (petab:* tras page:perfil_edit)
      const ie = (g.menuRects || []).findIndex(
        x => x.id === 'page:perfil_edit');
      if (ie >= 0) { g.menuOpen = true; g.menuClick(ie, 0); }
      g.drawMenu();
      const i = (g.menuRects || []).findIndex(x => x.id === 'petab:avatar');
      if (i >= 0) { g.menuClick(i, 0); }
      g.drawMenu(); g.drawMenu();
      return { pag: g.menuPage,
        tab: g._peTab || null }; }''')
    pg.wait_for_timeout(1100)   # las cargas del arte arrancan en el tick siguiente
    # r178 · el grid es DINÁMICO (3×3 visible + scroll): recorrer TODAS las
    # páginas para forzar la carga del catálogo completo antes de contar
    pg.evaluate('''() => { const g = window.__PP_GAME;
      for (let i = 0; i < 9; i++) {
        const k = (g.menuRects || []).findIndex(x => x.id === 'pescdown');
        if (k < 0) break;
        g.menuClick(k, 0);
      }
      g.drawMenu(); }''')
    pg.wait_for_timeout(1100)
    tienda2 = pg.evaluate('''() => { const g = window.__PP_GAME;
      g.drawMenu();
      const res = performance.getEntriesByType('resource').map(
        (r) => r.name);
      const avs = res.filter((r) => r.includes('/Avatares/b')).length;
      const mcs = res.filter((r) => r.includes('/Marcos/m')).length;
      return { avs, mcs, cap: g.menuCanvas.toDataURL('image/png') }; }''')
    tienda.update(tienda2)
    caps['tienda'] = tienda.pop('cap')
    print('E arte cargado en la tienda:', tienda)
    if tienda['avs'] < 24:
        MAL.append('no se cargaron los 24 avatares del dueño: %d' %
                   tienda['avs'])
    # pestaña MARCOS: esperar la carga del arte antes de capturar
    # (las 20 imágenes llegan en el tick siguiente al pintado)
    pg.evaluate('''() => { const g = window.__PP_GAME;
      const i = (g.menuRects || []).findIndex(x => x.id === 'petab:marco');
      if (i >= 0) { g.menuClick(i, 0); }
      g.drawMenu(); g.drawMenu(); }''')
    # r178 · recorrer el scroll de marcos para cargar los 20 del catálogo
    pg.evaluate('''() => { const g = window.__PP_GAME;
      for (let i = 0; i < 9; i++) {
        const k = (g.menuRects || []).findIndex(x => x.id === 'pescdown');
        if (k < 0) break;
        g.menuClick(k, 0);
      }
      g.drawMenu(); }''')
    pg.wait_for_timeout(1100)
    mar = pg.evaluate('''() => { const g = window.__PP_GAME;
      g.drawMenu();
      const res = performance.getEntriesByType('resource').map(
        (r) => r.name);
      const mcs = res.filter((r) => r.includes('/Marcos/m')).length;
      const H = window.__PP_HUECOS || {};
      const vals = Object.values(H);
      return { mcs, nh: vals.length,
        hmin: vals.length ? Math.min(...vals) : null,
        hmax: vals.length ? Math.max(...vals) : null,
        cap: g.menuCanvas.toDataURL('image/png') }; }''')
    print('E2 marcos cargados:', mar['mcs'],
          '· huecos medidos:', mar['nh'],
          '(%s-%s)' % (mar['hmin'], mar['hmax']))
    if mar['mcs'] < 20:
        MAL.append('no se cargaron los 20 marcos del dueño: %d' %
                   mar['mcs'])
    if mar['nh'] < 20:
        MAL.append('no se midieron los huecos de los 20 marcos: %d' %
                   mar['nh'])
    elif mar['hmin'] < 0.58 or mar['hmax'] > 0.78:
        MAL.append('los huecos medidos fuera de rango (0,58-0,78): '
                   '%s-%s' % (mar['hmin'], mar['hmax']))
    caps['marcos'] = mar['cap']

    print('pageerrors:', errs[:3] or 'ninguno')
    if errs:
        MAL.append('pageerror: %s' % errs[0])
    b.close()

for nombre, archivo, alto in [('escalera', 'captura_escalera_r175.png', 556),
    ('entreno', 'captura_entreno_r175.png', None),
    ('partido', 'captura_partido_r175.png', None),
    ('menu', 'captura_menu_r175.png', 556),
    ('tienda', 'captura_tienda_r175.png', 556),
    ('marcos', 'captura_marcos_r175.png', 556)]:
    if caps.get(nombre):
        im = Image.open(io.BytesIO(base64.b64decode(
            caps[nombre].split(',', 1)[1])))
        if alto:
            im = im.convert('RGB').resize((int(im.size[0] * alto /
              im.size[1]), alto), Image.LANCZOS)
        else:
            im = im.convert('RGB')
        im.save(os.path.join(SALIDA, archivo), quality=90)
        print('captura:', archivo)

if MAL:
    print('\n== FALLOS ==')
    for m in MAL:
        print('✗', m)
    raise SystemExit(1)
print('\n== RESULTADO ==\n probe r175 limpio: encaje avatar→marco por hueco medido (chip, tienda y marcador) · rivales de la escalera fs 27 que respiran · arte del dueño servido y medido')
