#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""r177 · VOLVER CON ARTE + FICHA MI PERFIL v2 + JUGAR ALINEADO (dueño):
A · CONCHA: el botón VOLVER es el BANNER del dueño (pala + marco dorado,
    300×128) con el texto «Volver» DENTRO del hueco derecho — sustituye
    al medallón 'atras' (el «otro icono anterior») en TODAS las cartelas.
B · FICHA MI PERFIL v2 (2.º mock): rango en la IZQUIERDA bajo el avatar
    (sigue siendo el botón wrl:open), EDITAR PERFIL abajo-izquierda y
    derecha en 4 paneles — nombre+bandera+monedas (ARTE pila) · nivel con
    barra XP + estrella (ARTE ico_XP) · stats con ARTE (palas · laurel ·
    corredor) · PANEL DE LOGROS con rejilla 2×3 (los 6 del catálogo) y
    cofre (ARTE). Los 7 iconos son PNG del dueño cargados de
    assets/ui/iconos/.
C · CARTELA JUGAR: rótulos de los 5 botones ALINEADOS A LA IZQUIERDA
    (misma pasada r174 del Main: x común del rótulo más largo) y su
    ATRÁS también con el banner + texto."""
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
    with http.server.ThreadingHTTPServer(('127.0.0.1', 3067), H) as h:
        h.serve_forever()


threading.Thread(target=serve, daemon=True).start()
caps = {}
with sync_playwright() as pw:
    b = pw.chromium.launch(args=['--use-gl=swiftshader'])
    pg = b.new_page(viewport={'width': 1280, 'height': 720})
    pg.add_init_script('''try {
      localStorage.setItem('pp_player_name', 'Xavier');
      localStorage.setItem('pp_lang', 'es');
      window.__pp2DPlay = true;
      localStorage.removeItem('pp_carrera_v1');
      localStorage.setItem('pp_perfil_v1', JSON.stringify(
        { pais: 'ES', avatar: 'robot', marco: 'oro' }));
      localStorage.setItem('ppxr_stats_v1', JSON.stringify(
        { won: 297, lost: 115, streak: 12, bestStreak: 12,
          monedas: 845, xp: 60022, elo: 2550,
          ach: { primera: true, gigante: true, maraton: true } }));
    } catch (e) { /* */ }''')
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:150]))
    pg.goto('http://127.0.0.1:3067/game.html', wait_until='load')

    for _ in range(30):
        pg.wait_for_timeout(500)
        ok = pg.evaluate('''() => {
          const g = window.__PP_GAME;
          return !!(g && g.menuRects && g._perfil); }''')
        if ok:
            break
    else:
        print('✗ el juego no arrancó en 15 s')
        raise SystemExit(1)

    # ---------- A+B · navegar a MI PERFIL: ficha v2 + concha VOLVER ----
    pg.evaluate('''() => { const g = window.__PP_GAME;
      const i = (g.menuRects || []).findIndex(x => x.id === 'page:perfil');
      g.menuClick(i, 0); g.drawMenu(); }''')
    pg.wait_for_timeout(1300)   # el arte (avatar + iconos) llega en ticks
    ficha = pg.evaluate('''() => { const g = window.__PP_GAME;
      g.drawMenu();
      const c = g.menuCanvas.getContext('2d');
      const caja = (x, y, w, h, prueba) => {
        const d = c.getImageData(x, y, w, h).data;
        let n = 0;
        for (let yy = 0; yy < h; yy++)
          for (let xx = 0; xx < w; xx++) {
            const k = (yy * w + xx) * 4;
            if (d[k+3] > 200 && prueba(d[k], d[k+1], d[k+2])) n++;
          }
        return n;
      };
      const px = (x, y) => {
        const d = c.getImageData(x, y, 1, 1).data;
        return [d[3], d[0], d[1], d[2]];
      };
      const x0 = 1192, W = 1312;
      const RX = x0 + 600, RW = W - 600;
      const dd = (g.stats && g.stats.data) || {};
      const out = { page: g.menuPage,
        live: { xp: dd.xp | 0, elo: dd.elo | 0, monedas: dd.monedas | 0,
          ach: dd.ach || {} } };
      // avatar grande: borde izquierdo del anillo en la fila 560
      let izq = -1;
      for (let x = 0; x < 600; x++) {
        const d = c.getImageData(x0 + x, 560, 1, 1).data;
        if (d[3] > 200 && d[0] > 140 && d[1] > 90 && d[2] < 180) { izq = x0 + x; break; }
      }
      out.izq = izq;
      if (izq > 0) {
        const cx = izq + 260;
        out.banda = px(cx + 230, 560);
        out.busto = caja(cx - 85, 475, 170, 170,
          (r, g2, b2) => r > 195 && g2 > 195 && b2 > 195);
      }
      out.medalla = px(x0 + 165, 930);
      out.medallaC = px(x0 + 142, 930);
      out.rangoLbl = caja(x0 + 205, 880, 250, 30,
        (r, g2, b2) => Math.abs(r - 154) < 32 && Math.abs(g2 - 167) < 32 &&
          Math.abs(b2 - 180) < 34);
      out.rangoNm = caja(x0 + 205, 920, 350, 42,
        (r, g2, b2) => r > 230 && g2 > 190 && b2 < 130);
      out.elo = caja(x0 + 205, 968, 200, 26,
        (r, g2, b2) => Math.abs(r - 107) < 32 && Math.abs(g2 - 122) < 32 &&
          Math.abs(b2 - 138) < 34);
      out.lapiz = caja(x0 + 50, 1100, 40, 40,
        (r, g2, b2) => r > 170 && g2 > 200 && b2 > 230);
      out.bandera = caja(RX + 30, 325, 80, 50,
        (r, g2, b2) => r > 170 && g2 < 90 && b2 < 90);
      out.nombre = caja(RX + 140, 330, 380, 45,
        (r, g2, b2) => r > 232 && g2 > 232 && b2 > 232);
      out.monedasArt = caja(RX + RW - 95, 320, 65, 60,
        (r, g2, b2) => r > 190 && g2 > 140 && b2 < 130);
      out.monedaCifra = caja(RX + RW - 200, 330, 88, 42,
        (r, g2, b2) => r > 200 && g2 > 170 && b2 < 130);
      out.nivelTxt = caja(RX + 30, 470, 230, 40,
        (r, g2, b2) => r > 230 && g2 > 190 && b2 < 130);
      out.barraOn = px(RX + 300, 543);
      out.barraOff = px(RX + 600, 543);
      out.xpCifra = caja(RX + RW - 360, 595, 260, 33,
        (r, g2, b2) => r > 90 && r < 170 && g2 > 190 && b2 > 240);
      out.icoXP = caja(RX + RW - 84, 574, 64, 64,
        (r, g2, b2) => r > 200 && g2 > 200 && b2 > 200);
      const cw = (RW - 40) / 3;
      out.stats = [0, 1, 2].map((i) => {
        const sx = RX + i * (cw + 20);
        return {
          icono: caja(sx + 20, 698, 64, 64,
            (r, g2, b2) => Math.max(r, g2, b2) - Math.min(r, g2, b2) > 60),
          num: caja(sx + 95, 712, 130, 40,
            (r, g2, b2) => r > 232 && g2 > 232 && b2 > 232),
          lbl: caja(sx + 95, 758, 130, 28,
            (r, g2, b2) => Math.abs(r - 154) < 34 && Math.abs(g2 - 167) < 34 &&
              Math.abs(b2 - 180) < 36),
        };
      });
      out.logrosTxt = caja(RX + 100, 855, 220, 33,
        (r, g2, b2) => r > 232 && g2 > 232 && b2 > 232);
      out.logrosSep = caja(RX + 20, 908, RW - 40, 8,
        (r, g2, b2) => b2 > 190 && g2 > 140 && r < 130);
      // r178 · LOGROS dinámico: rejilla a RX+128+(i%3)·196 / filas 1014+
      // 158 con medallones r 58 y SOLO las conseguidas (cero aros grises)
      out.meds = [0, 1, 2, 3, 4, 5].map((i) =>
        px(RX + 128 + (i % 3) * 196, 1014 + Math.floor(i / 3) * 158 - 58));
      // concha: banner VOLVER (oro) + texto blanco dentro
      out.volverOro = caja(1150, 40, 190, 76,
        (r, g2, b2) => r > 170 && g2 > 130 && b2 < 165);
      out.volverTxt = caja(1235, 58, 80, 36,
        (r, g2, b2) => r > 232 && g2 > 232 && b2 > 232);
      out.rects = (g.menuRects || []).reduce((ac, r) => {
        if (r && (r.id === 'wrl:open' || r.id === 'page:perfil_edit'))
          ac[r.id] = [r.x, r.y, r.w, r.h];
        return ac;
      }, {});
      out.cap = g.menuCanvas.toDataURL('image/png');
      return out; }''')
    caps['perfil'] = ficha.pop('cap')
    print('A ficha v2:', {k: v for k, v in ficha.items()
                          if k not in ('rects', 'live')})
    print('C rects:', ficha['rects'], '· live:', ficha['live'])
    if ficha['page'] != 'perfil':
        MAL.append('la página no es perfil: %s' % ficha['page'])
    if not ficha['izq'] or ficha['izq'] < 0:
        MAL.append('no encuentro el anillo del avatar grande en la fila 560')
    else:
        if abs(ficha['izq'] - 1212) > 14:
            MAL.append('el anillo grande no está en 1212 (r 260): %s'
                       % ficha['izq'])
        bd = ficha['banda']
        if not bd or bd[0] < 200 or bd[1] < 140:
            MAL.append('la banda del anillo no se pinta a r 230: %s' % bd)
        if ficha['busto'] < 150:
            MAL.append('no hay busto claro dentro del hueco: %s'
                       % ficha['busto'])
    me = ficha['medalla']
    if not me or me[0] < 200 or me[1] < 200 or me[2] > 140 or me[3] > 110:
        MAL.append('el anillo del rango no está (#ff5a2a): %s' % me)
    mc = ficha['medallaC']
    if not mc or mc[1] < 200 or mc[2] < 200 or mc[3] < 200:
        MAL.append('el centro de la medalla del rango no es blanco: %s' % mc)
    if ficha['rangoLbl'] < 30:
        MAL.append('la etiqueta Rango actual no se pinta: %d'
                   % ficha['rangoLbl'])
    if ficha['rangoNm'] < 40:
        MAL.append('el nombre del rango no se pinta (oro): %d'
                   % ficha['rangoNm'])
    if ficha['elo'] < 20:
        MAL.append('el ELO no se pinta: %d' % ficha['elo'])
    if ficha['lapiz'] < 12:
        MAL.append('el lápiz de EDITAR PERFIL no se pinta: %d'
                   % ficha['lapiz'])
    if ficha['bandera'] < 40:
        MAL.append('la bandera ES no se pinta: %d' % ficha['bandera'])
    if ficha['nombre'] < 60:
        MAL.append('el nombre no se pinta: %d' % ficha['nombre'])
    if ficha['monedasArt'] < 80:
        MAL.append('el ARTE de monedas no llega al panel (oro < 80): %d'
                   % ficha['monedasArt'])
    if ficha['monedaCifra'] < 20:
        MAL.append('la cifra de monedas no se pinta: %d'
                   % ficha['monedaCifra'])
    if ficha['nivelTxt'] < 40:
        MAL.append('el texto Nivel no se pinta: %d' % ficha['nivelTxt'])
    ba = ficha['barraOn']
    if not ba or ba[0] < 200 or ba[1] > 130 or ba[2] < 180 or ba[3] < 230:
        MAL.append('la barra XP no está llena de cian: %s' % ba)
    bo = ficha['barraOff']
    if bo and bo[1] < 130 and bo[2] > 180 and bo[3] > 230:
        MAL.append('la barra XP se sale del 55%% (cian al 600): %s' % bo)
    if ficha['xpCifra'] < 30:
        MAL.append('la cifra XP no se pinta: %d' % ficha['xpCifra'])
    if ficha['icoXP'] < 60:
        MAL.append('el ARTE de la estrella XP no llega: %d' % ficha['icoXP'])
    for i, s in enumerate(ficha['stats']):
        if s['icono'] < 40:
            MAL.append('el ARTE del stat %d no llega (sat < 40): %d'
                       % (i, s['icono']))
        if s['num'] < 40:
            MAL.append('el número del stat %d no se pinta: %d'
                       % (i, s['num']))
        if s['lbl'] < 25:
            MAL.append('la etiqueta del stat %d no se pinta: %d'
                       % (i, s['lbl']))
    if ficha['logrosTxt'] < 40:
        MAL.append('el título LOGROS no se pinta: %d' % ficha['logrosTxt'])
    if ficha['logrosSep'] < 60:
        MAL.append('el separador de LOGROS no se pinta: %d'
                   % ficha['logrosSep'])
    medos = [m for m in ficha['meds']
             if m and m[1] > 200 and m[2] > 170 and m[3] < 130]
    grises = [m for m in ficha['meds']
              if m and abs(m[1] - 59) < 36 and abs(m[2] - 70) < 36]
    if len(medos) != 3 or len(grises) != 0:
        MAL.append('los medallones no reflejan 3 conseguidos SIN grises '
                   '(r178: sólo las conseguidas): oro=%s gris=%s'
                   % (len(medos), len(grises)))
    if ficha['volverOro'] < 80:
        MAL.append('el BANNER de VOLVER no se pinta en la concha (oro < 80):'
                   ' %d' % ficha['volverOro'])
    if ficha['volverTxt'] < 40:
        MAL.append('el texto Volver no está dentro del banner: %d'
                   % ficha['volverTxt'])
    rW = ficha['rects'].get('wrl:open')
    rE = ficha['rects'].get('page:perfil_edit')
    if not rW or abs(rW[0] - 1187) > 14 or abs(rW[1] - 845) > 14 or \
            abs(rW[2] - 570) > 16 or abs(rW[3] - 170) > 16:
        MAL.append('el rect de wrl:open no es el panel del rango (izq): %s'
                   % rW)
    if not rE or abs(rE[0] - 1217) > 14 or abs(rE[1] - 1055) > 14 or \
            abs(rE[2] - 510) > 16 or abs(rE[3] - 128) > 16:
        MAL.append('el rect de page:perfil_edit no es el botón bajo-izq: %s'
                   % rE)
    if errs:
        MAL.append('pageerror: %s' % errs[0])

    # ---------- C · CARTELA JUGAR: rótulos a la izquierda + banner -----
    pg.evaluate('''() => { const g = window.__PP_GAME;
      const i = (g.menuRects || []).findIndex(x => x.id === 'page:main');
      if (i >= 0) { g.menuClick(i, 0); }
      g.drawMenu(); }''')
    pg.wait_for_timeout(600)
    for _ in range(10):
        pg.wait_for_timeout(500)
        listo = pg.evaluate('''() => { const g = window.__PP_GAME;
          return !!(g._uiModo && g._uiModo('Jugar') &&
                    g._uiCartelaLista && g._uiCartelaLista('Jugar')); }''')
        if listo:
            break
    pg.evaluate('''() => { const g = window.__PP_GAME;
      const i = (g.menuRects || []).findIndex(x => x.id === 'page:jugar');
      g.menuClick(i, 0); g.drawMenu(); }''')
    pg.wait_for_timeout(900)
    jugar = pg.evaluate('''() => { const g = window.__PP_GAME;
      g.drawMenu();
      const c = g.menuCanvas.getContext('2d');
      const ox = 1112;
      // bordes IZQUIERDOS de los 5 rótulos: banda DENTRO de la zona de
      // texto (tras el icono del arte, x+190) y borde RELATIVO al botón
      // (el grid de Jugar es de 2 columnas: la x común es por columna,
      // igual que el pasador r174 del Main alinea b.x+izdaX)
      const filas = [[128, 830], [744, 830], [128, 996], [744, 996],
        [436, 1162]];
      const izdas = filas.map(([bx, by]) => {
        const d = c.getImageData(ox + bx + 215, by + 30, 385, 90).data;
        for (let xx = 0; xx < 385; xx++) {
          let n = 0;
          for (let yy = 0; yy < 90; yy++) {
            const k = (yy * 385 + xx) * 4;
            if (d[k+3] > 200 && d[k] > 240 && d[k+1] > 240 &&
                d[k+2] > 240) n++;
          }
          if (n >= 2) return 215 + xx;   // borde RELATIVO al botón
        }
        return null;
      });
      // banner ATRÁS de la cartela: oro + texto dentro (0,44-110 de la C)
      const caja = (x, y, w, h, prueba) => {
        const d = c.getImageData(x, y, w, h).data;
        let n = 0;
        for (let yy = 0; yy < h; yy++)
          for (let xx = 0; xx < w; xx++) {
            const k = (yy * w + xx) * 4;
            if (d[k+3] > 200 && prueba(d[k], d[k+1], d[k+2])) n++;
          }
        return n;
      };
      const banner = caja(ox + 44, 44, 150, 62,
        (r, g2, b2) => r > 170 && g2 > 130 && b2 < 165);
      const btxt = caja(ox + 128, 60, 70, 34,
        (r, g2, b2) => r > 232 && g2 > 232 && b2 > 232);
      const rAtras = (g.menuRects || []).find((r) => r && r.id === 'page:main');
      // diagnóstico: carreras blancas (≥3 col) por botón — dónde cae el
      // texto de verdad en los botones 2 y 3
      const runs = [[128, 996], [744, 996]].map(([bx, by]) => {
        const d = c.getImageData(ox + bx, by + 30, 600, 90).data;
        const colW = [];
        for (let xx = 0; xx < 600; xx++) {
          let n = 0;
          for (let yy = 0; yy < 90; yy++) {
            const k = (yy * 600 + xx) * 4;
            if (d[k+3] > 200 && d[k] > 240 && d[k+1] > 240 && d[k+2] > 240) n++;
          }
          colW.push(n >= 2);
        }
        const rs = [];
        let en = false, ini = 0;
        for (let xx = 0; xx < 600; xx++) {
          if (colW[xx] && !en) { en = true; ini = xx; }
          else if (!colW[xx] && en) { en = false; if (rs.length < 8) rs.push(ini); }
        }
        return rs;
      });
      return { pag: g.menuPage, izdas, runs, banner, btxt,
        atrasW: rAtras ? rAtras.w : null,
        cap: g.menuCanvas.toDataURL('image/png') }; }''')
    caps['jugar'] = jugar.pop('cap')
    print('C jugar:', {k: v for k, v in jugar.items() if k != 'cap'})
    if jugar['pag'] != 'jugar':
        MAL.append('la página no es jugar: %s' % jugar['pag'])
    valid = [v for v in jugar['izdas'] if v is not None]
    if len(valid) < 5:
        MAL.append('faltan rótulos en Jugar: %s' % jugar['izdas'])
    elif max(valid) - min(valid) > 10:
        MAL.append('los rótulos de Jugar no comparten la izquierda: %s'
                   % jugar['izdas'])
    if jugar['banner'] < 80:
        MAL.append('el banner de ATRÁS no se pinta en la cartela Jugar: %d'
                   % jugar['banner'])
    if jugar['btxt'] < 30:
        MAL.append('el texto Volver no está en el banner de la cartela: %d'
                   % jugar['btxt'])
    if not jugar['atrasW'] or jugar['atrasW'] < 120:
        MAL.append('el hit del ATRÁS no creció al ancho del banner: %s'
                   % jugar['atrasW'])
    b.close()

if caps.get('perfil'):
    im = Image.open(io.BytesIO(base64.b64decode(
        caps['perfil'].split(',', 1)[1])))
    im = im.convert('RGB').resize(
        (int(im.size[0] * 556 / im.size[1]), 556), Image.LANCZOS)
    im.save(os.path.join(SALIDA, 'captura_perfil_r177.png'), quality=90)
    print('captura: captura_perfil_r177.png')
if caps.get('jugar'):
    im = Image.open(io.BytesIO(base64.b64decode(
        caps['jugar'].split(',', 1)[1])))
    im = im.convert('RGB').resize(
        (int(im.size[0] * 556 / im.size[1]), 556), Image.LANCZOS)
    im.save(os.path.join(SALIDA, 'captura_jugar_r177.png'), quality=90)
    print('captura: captura_jugar_r177.png')

if MAL:
    print('\n== FALLOS ==')
    for m in MAL:
        print('✗', m)
    raise SystemExit(1)
print('\n== RESULTADO ==\n probe r177 limpio: VOLVER = banner del dueño con texto (concha + cartelas), ficha MI PERFIL v2 al mock (rango a la izquierda, LOGROS 2×3, arte del dueño en los 7 iconos) y Jugar con rótulos a la izquierda')
