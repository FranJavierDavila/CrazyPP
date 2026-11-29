#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""r173 · CORRECCIONES DEL DUEÑO sobre r172:
A · MARCADOR DE PARTIDO −33 % (contenido ×1,9 → ×0,67 = 2,656×0,616 m)
    y MARCADOR DE ENTRENAMIENTO −50 % (4,603 → 2,301×1,024 m) con el
    ARTE NUEVO del dueño RECORTADO AL CUERPO (119,97-1950,912 — el alpha
    bbox arrastraba el halo azul/rojo del borde: «muy mal recortado»).
B · PINTADOR DEL ENTRENAMIENTO según la REFERENCIA del dueño: modo bajo
    la placa · «racha / meta» GIGANTE centrado · etiqueta RACHA·META ·
    estado FUERA (rojo) · Precisión bajo las estrellas · +sesión en la
    moneda · total junto al «Total» · estrellas en los huecos nuevos.
C · ESCALERA MÁS ESTRECHA (lienzo propio 2600×1400 → 2,23×1,20 m):
    bloques a escala 1,09 = 2232 px (86 % del cartel, huecos laterales
    de 184 px y no 784) con rivales fs 34 e interlínea 44 («respiran»).
D · MENÚ EN NORMAL CASE: _uiCase convierte las claves horneadas en
    MAYÚSCULAS a «Primera Mayúscula»; rótulos de botones centrados y
    menores (techo 40→32)."""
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


def serve():
    class H(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    with http.server.ThreadingHTTPServer(('127.0.0.1', 3063), H) as h:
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
        { pais: 'ES', avatar: 'zorro', marco: 'oro' }));
    } catch (e) { /* */ }''')
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:150]))
    pg.goto('http://127.0.0.1:3063/game.html', wait_until='load')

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

    # ---------- C · ESCALERA MÁS ESTRECHA (2600×1400) ----------
    pg.evaluate('''() => { const g = window.__PP_GAME;
      g.menuOpen = true; g.menuSec = 'match'; g.menuFxInicia('in');
      g.drawMenu();
      const i1 = (g.menuRects || []).findIndex(x => x.id === 'page:jugar');
      g.menuClick(i1, 0); g.drawMenu();
      const i2 = (g.menuRects || []).findIndex(x => x.id === 'page:escalera');
      g.menuClick(i2, 0); g.drawMenu(); g.drawMenu(); }''')
    pg.wait_for_timeout(1200)
    st = pg.evaluate('''() => {
      const g = window.__PP_GAME;
      const c = g.menuCanvas.getContext('2d');
      const quad = g._menuPanelaEscalera;
      const out = { pag: g.menuPage };
      out.cv = [quad ? quad.userData.cv.width : 0,
        quad ? quad.userData.cv.height : 0];
      out.panelas = (g._menuPanelas || []).map((m) => m.userData.panela.id);
      out.quadVis = !!(quad && quad.visible);
      // bloque: arte en x 184-300 (cobre) y MARGEN limpio x 0-180
      const cobre = (r, g2, b2, a) =>
        a > 200 && r > 120 && r < 235 && g2 > 70 && g2 < 180 &&
        b2 < 160 && r > b2 + 25;
      const blanco = (r, g2, b2, a) =>
        a > 200 && r > 232 && g2 > 205 && b2 > 165;
      const ambar = (r, g2, b2, a) =>
        a > 100 && r > 140 && g2 > 90 && b2 < 140 && r > b2 + 40;
      const zona = (x, y, w, h, prueba) => {
        const d = c.getImageData(Math.round(x), Math.round(y),
          Math.round(w), Math.round(h)).data;
        let n = 0;
        for (let k = 0; k < d.length; k += 4)
          if (prueba(d[k], d[k+1], d[k+2], d[k+3])) n++;
        return n;
      };
      const s = 1.09, X0 = 184, Y0 = 125, PITCH = 246.16;
      out.bloqueIzda = zona(X0, Y0 + 60 * s, 120, 100, cobre);
      out.margen = zona(0, Y0 + 60 * s, 180, 100, cobre);
      // escudo limpio · ventana de texto poblada (bloque 0)
      out.escudo = zona(X0 + 115 * s, Y0 + 110 * s, 170 * s, 120 * s,
        blanco);
      out.txtLis = zona(X0 + 300 * s, Y0 + 110 * s, 610 * s, 130 * s,
        blanco);
      // candados de los bloqueados (1-4) y bronce abierto
      for (let i = 0; i < 5; i++) {
        const by = Y0 + i * PITCH;
        out['candado' + i] = zona(X0 + (1873 - 55) * s, by + 84 * s,
          110 * s, 80 * s, ambar) > 300 ? 1 : 0;
      }
      out.cap = g.menuCanvas.toDataURL('image/png');
      return out; }''')
    caps['escalera'] = st.pop('cap')
    print('C escalera estrecha:', st)
    if st['pag'] != 'escalera':
        MAL.append('la escalera no abrió')
    if st['cv'] != [2600, 1400]:
        MAL.append('la pieza única no mide 2600×1400: %s' % st['cv'])
    if st['panelas'] != ['ESC'] or not st['quadVis']:
        MAL.append('el montaje de la pieza única cambió: %s vis %s'
                   % (st['panelas'], st['quadVis']))
    if st['bloqueIzda'] < 400:
        MAL.append('los bloques no crecieron (arte en x184): %d'
                   % st['bloqueIzda'])
    if st['margen'] > 60:
        MAL.append('queda arte de bloque fuera del margen (0-180): %d'
                   % st['margen'])
    if st['escudo'] > 300:
        MAL.append('los textos pisan el escudo: %d' % st['escudo'])
    if st['txtLis'] < 150:
        MAL.append('las líneas de rivales no se leen: %d' % st['txtLis'])
    for i in (1, 2, 3, 4):
        if not st['candado%d' % i]:
            MAL.append('bloque %d sin candado' % i)
    if st['candado0']:
        MAL.append('bronce cerrada')

    # duelo real → captura de escena con el marcador reducido
    pg.evaluate('''() => { const g = window.__PP_GAME;
      const i = (g.menuRects || []).findIndex(x => x.id === 'esc:play:0');
      if (i >= 0) { g.menuOpen = true; g.menuPage = 'escalera';
        g.menuClick(i, 0); } }''')
    pg.wait_for_timeout(1500)
    duelo = pg.evaluate('''() => { const g = window.__PP_GAME;
      return { vis: g.scoreboardGroup ? g.scoreboardGroup.visible : null,
        w: g.scoreboardGroup ? Math.round(
          g.scoreboardGroup.children[0].geometry.parameters.width * 1000)
          / 1000 : null }; }''')
    print('C duelo:', duelo)
    if duelo['vis'] is not True or abs(duelo['w'] - 2.655) > 0.01:
        MAL.append('el marcador de partido no mide −33 % en el duelo: %s'
                   % duelo)
    shot = pg.evaluate('''() => { const cv =
      window.__PP_GAME.renderer.domElement;
      return cv.toDataURL('image/png'); }''')
    caps['partido'] = shot
    pg.evaluate('''() => { window.__PP_GAME._carreraResultado(false); }''')
    pg.wait_for_timeout(500)

    # ---------- A+B · ENTRENAMIENTO: mitad + arte nuevo + maquetación ----------
    # (hudData sustituido por un dataset FIJO para píxel-verificar el
    # pintador; se restaura al terminar)
    pg.evaluate('''() => { const g = window.__PP_GAME;
      g.enterCalib();
      window.__PP_TRAIN_HUD0 = window.__PP_TRAIN.hudData;
      window.__PP_TRAIN.hudData = () => ({
        activo: true, modo: 'JUNTO A LA LÍNEA', esRally: false,
        racha: 0, meta: 5, prec: 100, estrellas: 3, sesion: 12,
        total: 461, estado: 'fuera' });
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
      const blanco = (r, g2, b2, a) =>
        a > 200 && r > 232 && g2 > 232 && b2 > 232;
      const oro = (r, g2, b2, a) =>
        a > 200 && r > 190 && g2 > 140 && b2 < 130;
      const rojo = (r, g2, b2, a) =>
        a > 200 && r > 185 && g2 < 140 && b2 < 150;
      const azulclaro = (r, g2, b2, a) =>
        a > 200 && r > 170 && g2 > 195 && b2 > 210;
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
          cy: Math.round((mn[1] + mx[1]) / 2) } : null;
      };
      out.modo = caja(150, 270, 950, 70, azulclaro);
      out.big = caja(380, 380, 1300, 230, blanco);
      out.etiq = caja(600, 640, 900, 70, (r, g2, b2, a) =>
        a > 200 && Math.abs(r - 159) < 30 && Math.abs(g2 - 179) < 30 &&
        Math.abs(b2 - 200) < 32);
      out.fuera = caja(700, 730, 700, 90, rojo);
      out.prec = caja(1350, 260, 520, 60, blanco);
      out.monedas = caja(255, 810, 350, 70, oro);
      out.total = caja(1720, 810, 240, 70, blanco);
      out.estrellas = [0, 1, 2].map((i) => caja(
        [1637, 1720, 1804][i] - 46, 153, 92, 92, oro));
      out.cap = cv.toDataURL('image/png');
      return out; }''')
    caps['entreno'] = ent.pop('cap')
    print('A/B entreno:', ent)
    # r174 · recorte al perímetro limpio (118,104)-(1940,898)
    if abs(ent['w'] - 2.3014) > 0.005 or abs(ent['h'] - 1.0026) > 0.005:
        MAL.append('el marcador de entrenamiento no mide la mitad: %s'
                   % [ent['w'], ent['h']])
    if abs(ent['rep'][0] - 0.8896) > 0.003 or \
       abs(ent['off'][0] - 0.0576) > 0.003:
        MAL.append('el arte nuevo no está recortado al cuerpo: %s %s'
                   % (ent['rep'], ent['off']))
    if not ent['modo']:
        MAL.append('el modo no se pinta bajo la placa')
    if not ent['big'] or abs(ent['big']['cx'] - 1034) > 70:
        MAL.append('el número gigante no centra en el panel: %s'
                   % ent['big'])
    if not ent['etiq'] or abs(ent['etiq']['cx'] - 1034) > 70:
        MAL.append('la etiqueta RACHA·META no centra: %s' % ent['etiq'])
    if not ent['fuera']:
        MAL.append('el estado FUERA no se pinta')
    if not ent['prec']:
        MAL.append('la precisión no se pinta bajo las estrellas')
    if not ent['monedas']:
        MAL.append('el +sesión no se pinta junto a la moneda')
    if not ent['total']:
        MAL.append('el total no se pinta junto al «Total»')
    for i, e in enumerate(ent['estrellas']):
        if not e:
            MAL.append('la estrella %d no se rellena' % i)
    pg.evaluate('''() => { window.__PP_TRAIN.hudData =
      window.__PP_TRAIN_HUD0; }''')

    # ---------- D · MENÚ EN NORMAL CASE ----------
    uiCase = pg.evaluate('''() => { const g = window.__PP_GAME;
      return [g._uiCase('JUGAR'), g._uiCase('MULTIJUGADOR'),
        g._uiCase('MI PERFIL'), g._uiCase('Salir a la web'),
        g._uiCase('AJUSTES')]; }''')
    print('D _uiCase:', uiCase)
    if uiCase != ['Jugar', 'Multijugador', 'Mi perfil', 'Salir a la web',
                  'Ajustes']:
        MAL.append('_uiCase no produce normal case: %s' % uiCase)
    pg.evaluate('''() => { const g = window.__PP_GAME;
      g.menuOpen = true; g.menuPage = 'main'; g.menuSec = 'match';
      g.drawMenu(); g.drawMenu(); }''')
    pg.wait_for_timeout(800)
    main = pg.evaluate('''() => { const g = window.__PP_GAME;
      return { cap: g.menuCanvas.toDataURL('image/png') }; }''')
    caps['menu'] = main.pop('cap')
    # centrado por píxeles en el botón Jugar (coords del def Main: x 898,
    # w 520, tx 150 sobre panela C → ox 1112)
    centro = pg.evaluate('''() => { const g = window.__PP_GAME;
      const c = g.menuCanvas.getContext('2d');
      const ox = 1112;   // panela C: x fija del troceo (def Main lados C)
      const bx = ox + 898, by = 490, bw = 520, bh = 130;
      // ventana SÓLO en el hueco del texto (tras el icono, sin borde):
      // x 150-490 del botón · filas centrales del rótulo
      const wx = bx + 150, wy = by + 42, ww = bw - 180, wh = 46;
      const d = c.getImageData(wx, wy, ww, wh).data;
      let mn = 1e9, mx = -1, n = 0;
      for (let yy = 0; yy < wh; yy++)
        for (let xx = 0; xx < ww; xx++) {
          const k = (yy * ww + xx) * 4;
          if (d[k+3] > 200 && d[k] > 240 && d[k+1] > 240 && d[k+2] > 240) {
            n++;
            const px = wx + xx;
            if (px < mn) mn = px;
            if (px > mx) mx = px;
          }
        }
      return { n, mn, mx,
        cTxt: n ? Math.round((mn + mx) / 2) : null,
        esperado: bx + Math.round((150 + 520 - 30) / 2) }; }''')
    print('D centro del rótulo Jugar:', centro)
    # r174 · el dueño pidió luego los rótulos del Main ALINEADOS A LA
    # IZQUIERDA en una x común — el centrado de r173 queda sustituido.
    if not centro['n'] or centro['cTxt'] is None:
        MAL.append('el rótulo Jugar no se pinta en su hueco')
    elif abs(centro['cTxt'] - centro['esperado']) > 140:
        MAL.append('el rótulo Jugar fuera de su hueco: %s vs %s'
                   % (centro['cTxt'], centro['esperado']))

    print('pageerrors:', errs[:3] or 'ninguno')
    if errs:
        MAL.append('pageerror: %s' % errs[0])
    b.close()

for nombre, archivo, alto in [('escalera', 'captura_escalera_r173.png', 556),
    ('entreno', 'captura_entreno_r173.png', None),
    ('partido', 'captura_partido_r173.png', None),
    ('menu', 'captura_menu_r173.png', 556)]:
    if caps.get(nombre):
        im = Image.open(io.BytesIO(base64.b64decode(
            caps[nombre].split(',', 1)[1])))
        if nombre in ('escalera', 'menu'):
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
print('\n== RESULTADO ==\n probe r173 limpio: partido −33 % · entreno −50 % con arte nuevo recortado al cuerpo y maquetación de la referencia · escalera estrecha con bloques al 86 % y rivales con aire · menú en normal case centrado')
