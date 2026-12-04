#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""r176 · LA CARTELA DE MI PERFIL AL MOCK DEL DUEÑO:
A · LA FICHA: título (concha), avatar+marco GRANDE a la izquierda
    (r 270 en x0+280, 692), columna derecha en 4 paneles —
    bandera+nombre (+chip de monedas) · nivel con barra XP CIAN y
    cifra a la derecha · rango con medalla (el PANEL COMPLETO es el
    botón wrl:open — el ranking mundial sigue viviendo sólo aquí) ·
    fila de 3 stats con icono (trofeo·trofeo·llama).
B · FILA INFERIOR: los 4 medallones de logros (3 conseguidos +
    1 gris) y el botón EDITAR PERFIL con lápiz.
C · HIT-TEST: los rects de wrl:open y page:perfil_edit en su sitio
    (panela C, x0 1192 · W 1312)."""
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
    with http.server.ThreadingHTTPServer(('127.0.0.1', 3066), H) as h:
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
    pg.goto('http://127.0.0.1:3066/game.html', wait_until='load')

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

    # ---------- A · navegar a MI PERFIL y capturar la ficha ----------
    pg.evaluate('''() => { const g = window.__PP_GAME;
      const i = (g.menuRects || []).findIndex(x => x.id === 'page:perfil');
      g.menuClick(i, 0); g.drawMenu(); }''')
    pg.wait_for_timeout(1100)   # el arte del avatar/marco llega en el tick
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
          ach: dd.ach || {}, nv: nivelDe2(dd.xp | 0) } };
      function nivelDe2(x) {   // espejo de la curva (diagnóstico)
        const p = (n) => Math.round(150 + 62 * Math.pow(n - 1, 1.35));
        let n = 1, t = 0;
        while (n < 200 && t + p(n) <= x) { t += p(n); n++; }
        return { n, fr: t + p(n) > 0 ? Math.round((x - t) / p(n) * 1000) / 1000 : 0 };
      }
      // avatar+marco grande: borde izquierdo del anillo en la fila 692
      let izq = -1;
      for (let x = 0; x < 600; x++) {
        const d = c.getImageData(x0 + x, 692, 1, 1).data;
        if (d[3] > 200 && d[0] > 140 && d[1] > 90 && d[2] < 180) { izq = x0 + x; break; }
      }
      out.izq = izq;
      if (izq > 0) {
        const cx = izq + 270;
        out.cx = cx;
        out.banda = px(cx + 240, 692);   // banda del anillo visible
        out.busto = caja(cx - 90, 602, 180, 180,
          (r, g2, b2) => r > 195 && g2 > 195 && b2 > 195);
      }
      out.bandera = caja(RX + 30, 350, 80, 50,
        (r, g2, b2) => r > 170 && g2 < 90 && b2 < 90);
      out.nombre = caja(RX + 140, 355, 380, 45,
        (r, g2, b2) => r > 232 && g2 > 232 && b2 > 232);
      out.moneda = caja(RX + RW - 82, 352, 52, 46,
        (r, g2, b2) => r > 200 && g2 > 170 && b2 < 130);
      out.nivelTxt = caja(RX + 30, 500, 230, 40,
        (r, g2, b2) => r > 230 && g2 > 190 && b2 < 130);
      out.barraOn = px(RX + 300, 574);
      out.barraOff = px(RX + 600, 574);
      out.xpCifra = caja(RX + RW - 260, 640, 230, 30,
        (r, g2, b2) => r > 90 && r < 170 && g2 > 190 && b2 > 240);
      out.medalla = px(RX + 167, 818);
      out.medallaC = px(RX + 144, 818);
      out.rangoLbl = caja(RX + 208, 770, 250, 30,
        (r, g2, b2) => Math.abs(r - 154) < 32 && Math.abs(g2 - 167) < 32 &&
          Math.abs(b2 - 180) < 34);
      out.rangoNm = caja(RX + 208, 815, 350, 45,
        (r, g2, b2) => r > 230 && g2 > 190 && b2 < 130);
      out.elo = caja(RX + 208, 870, 200, 26,
        (r, g2, b2) => Math.abs(r - 107) < 32 && Math.abs(g2 - 122) < 32 &&
          Math.abs(b2 - 138) < 34);
      const cw = (RW - 40) / 3;
      out.stats = [0, 1, 2].map((i) => {
        const sx = RX + i * (cw + 20);
        return {
          icono: caja(sx + 20, 985, 62, 52,
            (r, g2, b2) => r > 190 && g2 > 130 && b2 < 160),
          num: caja(sx + 95, 985, 130, 42,
            (r, g2, b2) => r > 232 && g2 > 232 && b2 > 232),
          lbl: caja(sx + 95, 1038, 130, 28,
            (r, g2, b2) => Math.abs(r - 154) < 34 && Math.abs(g2 - 167) < 34 &&
              Math.abs(b2 - 180) < 36),
        };
      });
      out.meds = [0, 1, 2, 3].map((i) => px(x0 + 86 + i * 152, 1121));
      out.lapiz = caja(x0 + W - 430 + 30, 1152, 44, 42,
        (r, g2, b2) => r > 170 && g2 > 200 && b2 > 230);
      out.rects = (g.menuRects || []).reduce((ac, r) => {
        if (r && (r.id === 'wrl:open' || r.id === 'page:perfil_edit'))
          ac[r.id] = [r.x, r.y, r.w, r.h];
        return ac;
      }, {});
      out.cap = g.menuCanvas.toDataURL('image/png');
      return out; }''')
    caps['perfil'] = ficha.pop('cap')
    print('A ficha:', {k: v for k, v in ficha.items() if k != 'rects'})
    print('C rects:', ficha['rects'])
    if ficha['page'] != 'perfil':
        MAL.append('la página no es perfil: %s' % ficha['page'])
    if not ficha['izq'] or ficha['izq'] < 0:
        MAL.append('no encuentro el anillo del avatar grande en la fila 692')
    else:
        if abs(ficha['izq'] - 1202) > 14:
            MAL.append('el anillo grande no está en x0+10 (1202): %s'
                       % ficha['izq'])
        bd = ficha['banda']
        if not bd or bd[0] < 200:
            MAL.append('la banda del anillo grande no se pinta a r 240: %s'
                       % bd)
        bu = ficha['busto']
        if bu is None or bu < 150:
            MAL.append('no hay busto claro dentro del hueco '
                       '(blancos %s < 150): %s' % (bu, ficha.get('live')))
    if ficha['bandera'] < 40:
        MAL.append('la bandera ES no se pinta en el panel del nombre: %d'
                   % ficha['bandera'])
    if ficha['nombre'] < 60:
        MAL.append('el nombre no se pinta (blanco): %d' % ficha['nombre'])
    mo = ficha['moneda']
    if mo < 80:
        MAL.append('el chip de monedas no está (oro a la derecha): %d' % mo)
    if ficha['nivelTxt'] < 40:
        MAL.append('el texto Nivel no se pinta (oro): %d' % ficha['nivelTxt'])
    ba = ficha['barraOn']
    if not ba or ba[0] < 200 or ba[1] > 130 or ba[2] < 180 or ba[3] < 230:
        MAL.append('la barra XP no está llena de cian al 55%%: %s' % ba)
    bo = ficha['barraOff']
    lv = ficha.get('live') or {}
    lv_fr = (lv.get('nv') or {}).get('fr', 0) if isinstance(
        lv.get('nv'), dict) else 0
    if bo and lv_fr < 0.9 and bo[1] < 130 and bo[2] > 180 and bo[3] > 230:
        MAL.append('la barra XP se sale del %d%% (cian al 600, fr %s): %s'
                   % (55, lv_fr, bo))
    if ficha['xpCifra'] < 30:
        MAL.append('la cifra XP no se pinta (cian claro): %d'
                   % ficha['xpCifra'])
    me = ficha['medalla']
    if not me or me[0] < 200 or me[1] < 60 or me[2] > 130:
        MAL.append('el anillo del rango no está (#ff5a2a Maestro): %s' % me)
    mc = ficha['medallaC']
    if not mc or mc[0] < 200 or mc[1] < 200 or mc[2] < 200:
        MAL.append('el centro de la medalla no es blanco: %s' % mc)
    if ficha['rangoLbl'] < 30:
        MAL.append('la etiqueta Rango actual no se pinta: %d'
                   % ficha['rangoLbl'])
    if ficha['rangoNm'] < 40:
        MAL.append('el nombre del rango no se pinta (oro): %d'
                   % ficha['rangoNm'])
    st = ficha['stats']
    for i, s in enumerate(st):
        if s['icono'] < 25:
            MAL.append('el icono del stat %d no se pinta: %d'
                       % (i, s['icono']))
        if s['num'] < 40:
            MAL.append('el número del stat %d no se pinta: %d'
                       % (i, s['num']))
        if s['lbl'] < 25:
            MAL.append('la etiqueta del stat %d no se pinta: %d'
                       % (i, s['lbl']))
    medos = [m for m in ficha['meds']
             if m and m[1] > 200 and m[2] > 170 and m[3] < 130]
    grises = [m for m in ficha['meds']
              if m and abs(m[1] - 59) < 36 and abs(m[2] - 70) < 36]
    if len(medos) != 3 or len(grises) != 1:
        MAL.append('los medallones no reflejan 3 conseguidos + 1 gris: '
                   'oro=%s gris=%s · live=%s' % (len(medos), len(grises),
                                                 ficha.get('live')))
    if ficha['lapiz'] < 15:
        MAL.append('el lápiz de EDITAR PERFIL no se pinta: %d'
                   % ficha['lapiz'])
    rW = ficha['rects'].get('wrl:open')
    rE = ficha['rects'].get('page:perfil_edit')
    if not rW or abs(rW[0] - 1787) > 14 or abs(rW[1] - 717) > 14 or \
            abs(rW[2] - 722) > 16 or abs(rW[3] - 201) > 16:
        MAL.append('el rect de wrl:open no es el panel del rango: %s' % rW)
    if not rE or abs(rE[0] - 2067) > 14 or abs(rE[1] - 1107) > 14 or \
            abs(rE[2] - 440) > 16 or abs(rE[3] - 124) > 16:
        MAL.append('el rect de page:perfil_edit no es el botón bajo: %s'
                   % rE)
    if errs:
        MAL.append('pageerror: %s' % errs[0])
    b.close()

if caps.get('perfil'):
    im = Image.open(io.BytesIO(base64.b64decode(
        caps['perfil'].split(',', 1)[1])))
    im = im.convert('RGB').resize(
        (int(im.size[0] * 556 / im.size[1]), 556), Image.LANCZOS)
    im.save(os.path.join(SALIDA, 'captura_perfil_r176.png'), quality=90)
    print('captura: captura_perfil_r176.png')

if MAL:
    print('\n== FALLOS ==')
    for m in MAL:
        print('✗', m)
    raise SystemExit(1)
print('\n== RESULTADO ==\n probe r176 limpio: la ficha MI PERFIL replica el mock del dueño — avatar+marco grande, bandera+nombre+monedas, nivel con barra XP cian, rango con medalla (panel = wrl:open), stats con icono, 4 medallones y EDITAR PERFIL con lápiz')
