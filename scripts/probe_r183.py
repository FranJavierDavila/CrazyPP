#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""r183 · BOTÓN VOLVER nuevo (dos estados) + ICO_XP del perfil:
· ARTE NUEVO 300×128 (pala roja grande a la izquierda + barra azul;
  el _on cambia la barra a naranja): los 4 ficheros (normal/_on × es/en)
  sustituidos y ico_XP.png actualizado (256×256).
· TEXTO «Volver» DENTRO de la barra, centrado en la ventana libre
  MEDIDA (art x 150..267, centro vertical de la barra y 57.5) con
  fuente AUTOAJUSTADA: sin pisar la pala/flecha y sin tocar bordes.
Verifica sobre el canvas (cartela Jugar): geometría del texto, hueco
respecto a la flecha, barra azul en reposo y naranja en hover, y el
ico_XP cargado en la ficha MI PERFIL. Guarda recortes en download/."""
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
    with http.server.ThreadingHTTPServer(('127.0.0.1', 3088), H) as h:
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
    pg.goto('http://127.0.0.1:3088/game.html', wait_until='load')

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

    click = lambda i: pg.evaluate('''(i) => { const g = window.__PP_GAME;
      g.menuClick(i, 0); g.drawMenu(); return g.menuPage; }''', i)
    find = lambda id_: pg.evaluate('''(id) => { const g = window.__PP_GAME;
      return (g.menuRects||[]).findIndex(r => r && r.id === id); }''', id_)

    # medición del banner VOLVER sobre el canvas: bbox del texto (blanco),
    # barra azul/naranja y huecos respecto a la pala y a los bordes
    MIDE = '''() => {
      const g = window.__PP_GAME;
      g.drawMenu();
      const c = g.menuCanvas.getContext('2d');
      const rA = (g.menuRects || []).find(r => r && r.id === 'page:main');
      if (!rA) return { sin: 'rect page:main' };
      const x0 = rA.x, y0 = rA.y, w = rA.w, h = rA.h;
      // ventana libre del arte (r183): fracciones 0.50..0.89 del ancho;
      // banda vertical de la barra: art y 19..96 de 128
      const vI = x0 + w * 0.50, vF = x0 + w * 0.89;
      const bT = y0 + h * 19 / 128, bB = y0 + h * 96 / 128;
      const d = c.getImageData(x0, y0, Math.ceil(w), Math.ceil(h)).data;
      const W = Math.ceil(w);
      const px = (xx, yy) => { const k = (yy * W + xx) * 4;
        return [d[k], d[k+1], d[k+2], d[k+3]]; };
      let mn = null, mx = null, myn = null, myx = null, nBlanco = 0;
      for (let yy = 0; yy < h; yy++) {
        const yAbs = y0 + yy;
        for (let xx = 0; xx < w; xx++) {
          const [r, gg, bb, aa] = px(xx, yy);
          if (aa < 200) continue;
          const enVent = (x0 + xx) >= vI && (x0 + xx) <= vF;
          const enBanda = yAbs >= bT && yAbs <= bB;
          if (r > 235 && gg > 235 && bb > 235) {
            if (enVent && enBanda) {
              nBlanco++;
              if (mn === null || xx < mn) mn = xx;
              if (mx === null || xx > mx) mx = xx;
              if (myn === null || yAbs < myn) myn = yAbs;
              if (myx === null || yAbs > myx) myx = yAbs;
            }
          }
        }
      }
      // barra: fracción azul (reposo) o naranja (hover) en la ventana
      let azul = 0, naranja = 0, nOpaco = 0;
      for (let yy = Math.floor(19 * h / 128); yy < Math.floor(96 * h / 128); yy++)
        for (let xx = Math.floor(w * 0.55); xx < Math.floor(w * 0.85); xx++) {
          const [r, gg, bb, aa] = px(xx, yy);
          if (aa < 200) continue;
          nOpaco++;
          if (bb > 70 && bb > r + 25 && gg > r) azul++;
          if (r > 170 && gg > 90 && gg < 200 && bb < 120) naranja++;
        }
      return { rA: [x0, y0, w, h], texto: [mn === null ? null : x0 + mn,
        mx === null ? null : x0 + mx, myn, myx, nBlanco],
        azul: nOpaco ? azul / nOpaco : 0,
        naranja: nOpaco ? naranja / nOpaco : 0,
        arteOk: !!(g._icoArt && g._icoArt.volver &&
          g._icoArt.volver.complete && g._icoArt.volver.naturalWidth &&
          g._icoArt.volverOn && g._icoArt.volverOn.complete &&
          g._icoArt.volverOn.naturalWidth),
        cap: g.menuCanvas.toDataURL('image/png') }; }'''

    # ---------- CARTELA JUGAR: el banner en reposo ----------------------
    click(find('page:jugar'))
    for _ in range(10):
        pg.wait_for_timeout(400)
        listo = pg.evaluate('''() => { const g = window.__PP_GAME;
          return !!(g._uiModo && g._uiModo('Jugar') &&
                    g._uiCartelaLista && g._uiCartelaLista('Jugar')); }''')
        if listo:
            break
    reposo = pg.evaluate(MIDE)
    caps['reposo'] = reposo.pop('cap')
    print('r183 reposo:', reposo)
    if not reposo.get('arteOk'):
        MAL.append('el arte del volver (2 estados) no está cargado')
    if reposo.get('azul', 0) < 0.25:
        MAL.append('la barra azul del arte nuevo no se pinta: %.2f'
                   % reposo.get('azul', 0))
    if reposo.get('naranja', 0) > 0.10:
        MAL.append('en reposo no debe haber barra naranja: %.2f'
                   % reposo.get('naranja', 0))
    txt = reposo.get('texto') or [None] * 5
    mn, mx, myn, myx, nB = txt
    if reposo.get('rA'):
        x0, y0, w, h = reposo['rA']
        vI, vF = x0 + w * 0.50, x0 + w * 0.89
        bT, bB = y0 + h * 19 / 128, y0 + h * 96 / 128
        if nB < 30:
            MAL.append('el texto Volver no aparece en la barra (%d px)' % nB)
        else:
            if mn < vI + 3:
                MAL.append('el texto invade la zona de la pala/flecha '
                           '(mn %.1f < %.1f)' % (mn, vI + 3))
            if mx > vF - 3:
                MAL.append('el texto toca el canto derecho (mx %.1f > %.1f)'
                           % (mx, vF - 3))
            if myn < bT + 2 or myx > bB - 2:
                MAL.append('el texto sale de la banda vertical de la barra '
                           '(y %.0f..%.0f fuera de %.0f..%.0f)'
                           % (myn, myx, bT, bB))
            centro = (mn + mx) / 2
            if abs(centro - (vI + vF) / 2) > 8:
                MAL.append('el texto no está centrado en la ventana libre '
                           '(centro %.1f vs %.1f)' % (centro, (vI + vF) / 2))
            # franja entre flecha y ventana: NINGÚN blanco (no solape)
            franja = pg.evaluate('''([xa, xb, yt, yb]) => {
              const g = window.__PP_GAME;
              const c = g.menuCanvas.getContext('2d');
              const d = c.getImageData(xa, yt, xb - xa, yb - yt).data;
              let n = 0;
              for (let i = 0; i < d.length; i += 4)
                if (d[i+3] > 200 && d[i] > 235 && d[i+1] > 235 &&
                    d[i+2] > 235) n++;
              return n; }''',
              [round(x0 + w * 0.42), round(vI - 1), round(bT),
               round(bB) + 1])
            if franja > 4:
                MAL.append('texto o arte blanco en la franja pala→ventana '
                           '(%d px)' % franja)

    # ---------- HOVER: barra naranja + texto sigue dentro ---------------
    idx = find('page:main')
    pg.evaluate('''(i) => { const g = window.__PP_GAME;
      g.menuHover = [i]; g.drawMenu(); return true; }''', idx)
    encima = pg.evaluate(MIDE)
    caps['hover'] = encima.pop('cap')
    print('r183 hover:', encima)
    if encima.get('naranja', 0) < 0.25:
        MAL.append('en hover la barra naranja no se pinta: %.2f'
                   % encima.get('naranja', 0))
    txtH = encima.get('texto') or [None] * 5
    mnH, mxH, mynH, myxH, nBH = txtH
    if encima.get('rA') and nBH is not None:
        x0, y0, w, h = encima['rA']
        vI, vF = x0 + w * 0.50, x0 + w * 0.89
        bT, bB = y0 + h * 19 / 128, y0 + h * 96 / 128
        if nBH < 30:
            MAL.append('en hover falta el texto Volver (%d px)' % nBH)
        else:
            if mnH < vI + 3 or mxH > vF - 3:
                MAL.append('en hover el texto se sale de la ventana libre '
                           '(%.1f..%.1f de %.1f..%.1f)' % (mnH, mxH, vI, vF))
            if mynH < bT + 2 or myxH > bB - 2:
                MAL.append('en hover el texto sale de la banda (%.0f..%.0f '
                           'de %.0f..%.0f)' % (mynH, myxH, bT, bB))
    pg.evaluate('''() => { const g = window.__PP_GAME;
      g.menuHover = []; g.drawMenu(); return true; }''')

    # ---------- MI PERFIL: ico_XP cargado y pintado ---------------------
    click(find('page:main'))          # de la cartela Jugar al menú principal
    for _ in range(10):
        pg.wait_for_timeout(300)
        if pg.evaluate("() => window.__PP_GAME.menuPage") == 'main':
            break
    click(find('page:perfil'))
    for _ in range(10):
        pg.wait_for_timeout(300)
        if pg.evaluate("() => window.__PP_GAME.menuPage") == 'perfil':
            break
    perfil = pg.evaluate('''() => { const g = window.__PP_GAME;
      g.drawMenu();
      const pc = (typeof CONFIG_MENUS !== 'undefined') ?
        CONFIG_MENUS.arco.panelas[1] : null;
      return { pag: g.menuPage, dim: [g.menuCanvas.width, g.menuCanvas.height],
        pc: pc ? [pc.x, pc.w] : null,
        xpOk: !!(g._icoArt && g._icoArt.xp && g._icoArt.xp.complete &&
                 g._icoArt.xp.naturalWidth),
        cap: g.menuCanvas.toDataURL('image/png') }; }''')
    caps['perfil'] = perfil.pop('cap')
    caps['perfil_dim'] = perfil.get('dim')
    caps['perfil_pc'] = perfil.get('pc')
    print('r183 perfil:', perfil)
    if perfil['pag'] != 'perfil':
        MAL.append('no abre MI PERFIL: %s' % perfil['pag'])
    if not perfil['xpOk']:
        MAL.append('ico_XP no está cargado en la ficha MI PERFIL')
    if errs:
        MAL.append('pageerror: %s' % errs[0])
    b.close()

# ---------- recortes para inspección visual ----------------------------
def crop(tag, caja, zoom=2):
    if tag not in caps:
        return
    im = Image.open(io.BytesIO(base64.b64decode(caps[tag].split(',')[1])))
    x0, y0, x1, y1 = caja
    rec = im.crop((x0, y0, x1, y1))
    rec = rec.resize((rec.width * zoom, rec.height * zoom), Image.NEAREST)
    rec.save(os.path.join(SALIDA, 'r183_%s.png' % tag))

crop('reposo', (1130, 10, 1400, 130), 2)
crop('hover', (1130, 10, 1400, 130), 2)
# icono XP: pintado en arte('xp', RX+RW-52, 606, 64) con RX=pC.x+80,
# RW=pC.w-160 → centro x = pC.x+pC.w-132; panela C medida en c02:
# x 1112 · w 1472 (CONFIG_MENUS no es global en el bundle)
_pc = caps.get('perfil_pc') or [1112, 1472]
_dim = caps.get('perfil_dim') or [3696, 1400]
_cx = _pc[0] + _pc[1] - 132
crop('perfil', (max(0, _cx - 200), 470, min(_dim[0], _cx + 200), 760), 2)
print('CONSEGUIDO' if not MAL else 'FALLOS: %d' % len(MAL))
for m in MAL:
    print('  ✗', m)
raise SystemExit(0 if not MAL else 1)
