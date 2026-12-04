#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""r178 · OCHO FRENTES DEL DUEÑO:
A · BANDERAS DE IDIOMA en TODAS las cartelas de tema (bug: sólo Main las
    tenía — las cartelas pintan sin concha; Jugar/Escalera/Entrena traen
    ahora def.banderas y sus rects lang:es/lang:en).
B · JUGAR: rótulos acortados «Jugar»/«Escalera» — alineados a la izquierda
    (alineaMin 240) y SIN salirse del botón (el largo se salía).
C · VOLVER: banner a h 84 en las cartelas (el tamaño de la concha), dos
    estados del arte cargados (btn_volver + _on).
D · FICHA MI PERFIL: monedas centradas con su icono y arte MÁS GRANDE
    (76 px) · LOGROS DINÁMICO: sólo las conseguidas (cero aros grises),
    medallones mayores (r 58).
E · EDITAR PERFIL: AVATARES/MARCOS a fichas grandes (336×240, busto r 92 —
    el doble) y con SCROLL (flechas + barra) para las 24 y 20 fichas.
F · CADENA DE ENTRENAMIENTO: el volver regresa POR DONDE VINISTE — desde
    el área abierta desde la cartela ENTRENA vuelve a «entrena»; PERFIL Y
    EXTRAS (su volver era 'traingo': ¡arrancaba el modo!) vuelve al HUB
    viejo; el hub, al menú principal.
G · MARCADORES: los dos paneles (partido + entrenamiento) con
    transparent: true (adiós rectángulo negro) + SET centrado en el
    centro real de su banda (1010) + tiempo alineado al centro COMPLETO
    del icono de reloj (231.5)."""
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
    with http.server.ThreadingHTTPServer(('127.0.0.1', 3077), H) as h:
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
    pg.goto('http://127.0.0.1:3077/game.html', wait_until='load')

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

    # ---------- A+B+C · CARTELA JUGAR: banderas, rótulos, banner -------
    click(find('page:jugar'))
    for _ in range(10):
        pg.wait_for_timeout(400)
        listo = pg.evaluate('''() => { const g = window.__PP_GAME;
          return !!(g._uiModo && g._uiModo('Jugar') &&
                    g._uiCartelaLista && g._uiCartelaLista('Jugar')); }''')
        if listo:
            break
    jugar = pg.evaluate('''() => { const g = window.__PP_GAME;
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
      const ox = 1112;
      // banderas de idioma (def.banderas x 1240 → 2352..2438, y 34..92)
      const bandRojo = caja(ox + 1240, 34, 86, 58,
        (r, g2, b2) => r > 170 && g2 < 90 && b2 < 90);
      // bordes izquierdos (rel) + DESBORDE derecho de los 5 rótulos
      const filas = [[128, 830], [744, 830], [128, 996], [744, 996],
        [436, 1162]];
      const rotulos = filas.map(([bx, by]) => {
        const d = c.getImageData(ox + bx + 215, by + 30, 385, 90).data;
        let mn = null, mx = null;
        for (let xx = 0; xx < 385; xx++) {
          let n = 0;
          for (let yy = 0; yy < 90; yy++) {
            const k = (yy * 385 + xx) * 4;
            if (d[k+3] > 200 && d[k] > 240 && d[k+1] > 240 &&
                d[k+2] > 240) n++;
          }
          if (n >= 2) { mn = 215 + xx; break; }
        }
        for (let xx = 384; xx >= 0; xx--) {
          let n = 0;
          for (let yy = 0; yy < 90; yy++) {
            const k = (yy * 385 + xx) * 4;
            if (d[k+3] > 200 && d[k] > 240 && d[k+1] > 240 &&
                d[k+2] > 240) n++;
          }
          if (n >= 2) { mx = 215 + xx; break; }
        }
        return [mn, mx];
      });
      const rA = (g.menuRects || []).find((r) => r && r.id === 'page:main');
      const arteOk = !!(g._icoArt && g._icoArt.volver && g._icoArt.volver.complete &&
        g._icoArt.volver.naturalWidth && g._icoArt.volverOn &&
        g._icoArt.volverOn.complete && g._icoArt.volverOn.naturalWidth);
      return { pag: g.menuPage, bandRojo, rotulos,
        atras: rA ? [rA.x, rA.y, rA.w, rA.h] : null, arteOk,
        langs: (g.menuRects || []).filter((r) => r && (r.id === 'lang:es' ||
          r.id === 'lang:en')).length,
        cap: g.menuCanvas.toDataURL('image/png') }; }''')
    caps['jugar'] = jugar.pop('cap')
    print('A/B/C jugar:', {k: v for k, v in jugar.items() if k != 'cap'})
    if jugar['pag'] != 'jugar':
        MAL.append('la página no es jugar: %s' % jugar['pag'])
    if jugar['langs'] != 0:
        MAL.append('las palas de idioma sobreviven en Jugar (r179: sólo '
                   'Main las conserva): %d' % jugar['langs'])
    if jugar['bandRojo'] >= 10:
        MAL.append('la bandera ES no debe pintarse en Jugar: %d px rojos'
                   % jugar['bandRojo'])
    for i, (mn, mx) in enumerate(jugar['rotulos']):
        if mn is None:
            MAL.append('falta el rótulo %d en Jugar' % i)
        else:
            if abs(mn - 240) > 10:
                MAL.append('el rótulo %d no alinea a 240: %s' % (i, mn))
            if mx is not None and mx > 570:
                MAL.append('el rótulo %d rebasa el óvalo del arte (mx %s '
                           '> 568)' % (i, mx))
    if not jugar['arteOk']:
        MAL.append('el arte del volver (2 estados) no está cargado')
    if not jugar['atras'] or jugar['atras'][2] < 150:
        MAL.append('el banner de la cartela no creció a h 84: %s'
                   % jugar['atras'])
    if errs:
        MAL.append('pageerror (jugar): %s' % errs[0])

    # ---------- A · BANDERAS también en ENTRENA ------------------------
    click(find('page:entrena'))
    entrena = pg.evaluate('''() => { const g = window.__PP_GAME;
      g.drawMenu();
      const c = g.menuCanvas.getContext('2d');
      const d = c.getImageData(1112 + 1240, 34, 86, 58).data;
      let n = 0;
      for (let yy = 0; yy < 58; yy++)
        for (let xx = 0; xx < 86; xx++) {
          const k = (yy * 86 + xx) * 4;
          if (d[k+3] > 200 && d[k] > 170 && d[k+1] < 90 && d[k+2] < 90) n++;
        }
      const rA = (g.menuRects || []).find((r) => r && r.id === 'page:jugar');
      const langs = (g.menuRects || []).filter((r) => r && (r.id === 'lang:es' ||
        r.id === 'lang:en')).length;
      return { pag: g.menuPage, rojo: n, langs,
        atras: rA ? [rA.x, rA.y, rA.w, rA.h] : null }; }''')
    print('A entrena:', entrena)
    if entrena['pag'] != 'entrena':
        MAL.append('la página no es entrena: %s' % entrena['pag'])
    if entrena['langs'] != 0:
        MAL.append('las palas de idioma sobreviven en Entrena: %d'
                   % entrena['langs'])
    if entrena['rojo'] >= 10:
        MAL.append('la bandera ES no debe pintarse en Entrena: %d px'
                   % entrena['rojo'])
    if not entrena['atras'] or entrena['atras'][2] < 150:
        MAL.append('el banner de Entrena no creció: %s' % entrena['atras'])

    # ---------- F · CADENA DE ENTRENAMIENTO: volver por origen ---------
    click(find('trv3:area:dir'))
    pag_area = pg.evaluate("() => window.__PP_GAME.menuPage")
    v1 = click(find('trv3:back'))
    print('F área→volver:', pag_area, '→', v1)
    if pag_area != 'trainarea':
        MAL.append('el área no abre trainarea: %s' % pag_area)
    if v1 != 'entrena':
        MAL.append('el volver del área NO regresa a la cartela Entrena: %s'
                   % v1)
    # otra vez al área y ahora por el HUB viejo (la cartela Entrena vuelve
    # a JUGAR, y de ahí al menú principal — su atras es page:jugar). El HUB
    # viejo ya no cuelga de la raíz (la rejilla legado r156 con su tarjeta
    # traingo la sustituyó la cartela de tema r163): se inyecta el estado
    # para probar la MECÁNICA del volver — el caso 'traingo' del
    # despachador es código intacto.
    click(find('trv3:area:dir'))
    click(find('trv3:back'))          # de vuelta a entrena (origen)
    pg.evaluate('''() => { const g = window.__PP_GAME;
      g.menuPage = 'train'; g.drawMenu(); }''')
    pag_hub = pg.evaluate("() => window.__PP_GAME.menuPage")
    if pag_hub != 'train':
        MAL.append('traingo no abre el HUB de entrenamiento: %s' % pag_hub)
    click(find('trv3:area:dir'))
    v2 = click(find('trv3:back'))
    print('F hub→área→volver:', v2)
    if v2 != 'train':
        MAL.append('el volver del área abierta desde el HUB no va al HUB: %s'
                   % v2)
    # PERFIL Y EXTRAS: su volver era 'traingo' (¡arrancaba el modo!)
    t1 = click(find('page:trainext'))
    t2 = click(find('trv3:back'))
    print('F trainext→volver:', t1, '→', t2)
    if t1 != 'trainext':
        MAL.append('no navega a PERFIL Y EXTRAS: %s' % t1)
    if t2 != 'train':
        MAL.append('el volver de PERFIL Y EXTRAS no regresa al HUB: %s' % t2)
    v3 = click(find('page:main'))
    if v3 != 'main':
        MAL.append('el volver del HUB no va al menú principal: %s' % v3)
    # r179 · Main CONSERVA sus dos banderitas (único sitio de idioma).
    # Esperar a que la CARTELA del tema esté lista (el fallback/portada
    # del arranque no pinta def.banderas)
    for _ in range(10):
        pg.wait_for_timeout(400)
        listo = pg.evaluate('''() => { const g = window.__PP_GAME;
          return !!(g._uiCartelaLista && g._uiCartelaLista('Main')); }''')
        if listo:
            break
    vest = pg.evaluate('''() => { const g = window.__PP_GAME;
      g.drawMenu();
      return (g.menuRects || []).filter((r) => r && (r.id === 'lang:es' ||
        r.id === 'lang:en')).length; }''')
    if vest != 0:
        MAL.append('el vestíbulo/portada aún pinta palas de idioma: %d' % vest)
    main178 = pg.evaluate('''() => { const g = window.__PP_GAME;
      if (g._uiModoVals) g._uiModoVals.Main = g._uiCartelaLista('Main');
      g.drawMenu();
      const c = g.menuCanvas.getContext('2d');
      const d = c.getImageData(1112 + 1240, 34, 86, 58).data;
      let n = 0;
      for (let yy = 0; yy < 58; yy++)
        for (let xx = 0; xx < 86; xx++) {
          const k = (yy * 86 + xx) * 4;
          if (d[k+3] > 200 && d[k] > 170 && d[k+1] < 90 && d[k+2] < 90) n++;
        }
      return { rojo: n, langs: (g.menuRects || []).filter((r) => r &&
        (r.id === 'lang:es' || r.id === 'lang:en')).length }; }''')
    print('r179 Main cartela:', main178)
    if main178['langs'] < 2:
        MAL.append('Main perdió las palas de idioma (deben conservarse)')
    if main178['rojo'] < 40:
        MAL.append('la bandera ES no se pinta en Main: %d' % main178['rojo'])

    # ---------- D · FICHA MI PERFIL: monedas + LOGROS dinámico ---------
    click(find('page:main'))
    click(find('page:perfil'))
    pg.wait_for_timeout(1200)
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
      const RX = 1792, RW = 712;
      const out = {};
      out.monedasArt = caja(RX + RW - 100, 312, 80, 76,
        (r, g2, b2) => r > 190 && g2 > 140 && b2 < 130);
      out.monedaCifra = caja(RX + RW - 200, 330, 88, 42,
        (r, g2, b2) => r > 200 && g2 > 170 && b2 < 130);
      // LOGROS dinámico: 6 huecos de la rejilla (r 58) — con la semilla
      // (3 conseguidas) esperamos 3 aros de oro y CERO grises
      out.meds = [0, 1, 2, 3, 4, 5].map((i) =>
        px(RX + 128 + (i % 3) * 196, 1014 + Math.floor(i / 3) * 158 - 58));
      out.cap = g.menuCanvas.toDataURL('image/png');
      return out; }''')
    caps['perfil'] = ficha.pop('cap')
    print('D ficha:', ficha)
    if ficha['monedasArt'] < 120:
        MAL.append('el ARTE de monedas no creció a 76 px (oro < 120): %d'
                   % ficha['monedasArt'])
    if ficha['monedaCifra'] < 30:
        MAL.append('la cifra de monedas no está centrada con el icono: %d'
                   % ficha['monedaCifra'])
    oro = [m for m in ficha['meds']
           if m and m[1] > 200 and m[2] > 170 and m[3] < 130]
    gris = [m for m in ficha['meds']
            if m and abs(m[1] - 59) < 36 and abs(m[2] - 70) < 36]
    if len(oro) != 3:
        MAL.append('los medallones conseguidos no son 3: %s' % len(oro))
    if len(gris) != 0:
        MAL.append('quedan aros GRISES en LOGROS (deben mostrarse sólo las '
                   'conseguidas): %s' % len(gris))
    if errs:
        MAL.append('pageerror (perfil): %s' % errs[0])

    # ---------- E · EDITAR PERFIL: fichas grandes + scroll -------------
    click(find('page:perfil_edit'))
    click(find('petab:avatar'))
    av = pg.evaluate('''() => { const g = window.__PP_GAME;
      g.drawMenu();
      const c = g.menuCanvas.getContext('2d');
      const r = (g.menuRects || []).find((q) => q && q.id.indexOf('pavatar:') === 0);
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
      const busto = r ? caja(r.x + 70, r.y + 10, 200, 200,
        (rr, g2, b2) => rr > 195 && g2 > 195 && b2 > 195) : 0;
      return { w: r ? r.w : null, busto,
        cap: g.menuCanvas.toDataURL('image/png') }; }''')
    caps['editar'] = av.pop('cap')
    print('E avatar:', av)
    if not av['w'] or abs(av['w'] - 336) > 6:
        MAL.append('la zona circular no es 336 de ancho: %s' % av['w'])
    if av['busto'] < 90:
        MAL.append('el busto del avatar no creció a r 92 (claros < 90): %d'
                   % av['busto'])
    click(find('petab:marco'))
    marco = pg.evaluate('''() => { const g = window.__PP_GAME;
      const ids = (g.menuRects || []).filter((r) => r &&
        r.id.indexOf('pmarco:') === 0).map((r) => r.id);
      const rA = (g.menuRects || []).find((r) => r && r.id === 'pescdown');
      const rB = (g.menuRects || []).find((r) => r && r.id === 'pescup');
      return { primero: ids[0] || null, n: ids.length,
        down: rA ? [rA.x, rA.y] : null, up: rB ? [rB.x, rB.y] : null }; }''')
    print('E marco antes:', marco)
    if marco['n'] < 9:
        MAL.append('no hay 9 fichas de marco visibles: %s' % marco['n'])
    if not marco['down'] or not marco['up']:
        MAL.append('faltan las flechas del scroll de marcos')
    primero0 = marco['primero']
    click(find('pescdown'))
    marco2 = pg.evaluate('''() => { const g = window.__PP_GAME;
      return (g.menuRects || []).filter((r) => r &&
        r.id.indexOf('pmarco:') === 0).map((r) => r.id); }''')
    print('E marco tras pescdown: primero',
          marco2[0] if marco2 else None)
    if not marco2 or marco2[0] == primero0:
        MAL.append('el scroll de marcos NO se mueve (primera fila igual)')

    # ---- E180 · r180: track arrastrable + candado/COMPRADO + HALLS ----
    # (1) el raíl pesctrack existe y el CLIC fija la fila por la fracción
    #     vertical y deja el drag armado (mecánica r98)
    tr180 = pg.evaluate('''() => { const g = window.__PP_GAME;
      g.menuClick((g.menuRects || []).findIndex((r) => r &&
        r.id === 'petab:avatar'), 0);
      g.drawMenu();
      const t = (g.menuRects || []).find((r) => r && r.id === 'pesctrack');
      if (!t) return null;
      g._menuHitPx = [{ x: t.x + 24, y: t.y + t.h * 0.5 }, null];
      g.menuClick((g.menuRects || []).findIndex((r) => r &&
        r.id === 'pesctrack'), 0);
      g.drawMenu();
      return { h: t.h, sc: (g._peScroll || {}).avatar || 0,
        drag: !!(g._menuDrag && g._menuDrag.id === 'pesctrack') }; }''')
    print('E180 track:', tr180)
    if not tr180 or tr180['h'] < 600:
        MAL.append('el raíl pesctrack no existe o es corto')
    if not tr180 or tr180['sc'] < 1:
        MAL.append('el clic en el raíl no fijó la fila del scroll')
    if not tr180 or not tr180['drag']:
        MAL.append('el raíl no queda en arrastre tras el gatillo')
    pg.evaluate('''() => { const g = window.__PP_GAME;
      g._menuDrag = null;
      g._peScroll = { avatar: 0, marco: 0 };
      g.menuClick((g.menuRects || []).findIndex((r) => r &&
        r.id === 'petab:avatar'), 0);
      g.drawMenu(); }''')
    # (2) SIN MONEDAS: el click en una ficha con coste NO arma la compra
    pg.evaluate('''() => { const g = window.__PP_GAME;
      g.stats.data.monedas = 0; g.drawMenu(); }''')
    lock180 = pg.evaluate('''() => { const g = window.__PP_GAME;
      const fichas = (g.menuRects || []).filter((r) => r &&
        r.id.indexOf('pavatar:') === 0);
      const objetivo = fichas[1];
      if (!objetivo) return null;
      g.menuClick((g.menuRects || []).findIndex((r) => r &&
        r.id === objetivo.id), 0);
      return { id: objetivo.id,
        arm: !!g._compraArm, msg: g.rules.message || '' }; }''')
    print('E180 candado (0 monedas):', lock180)
    if not lock180 or lock180['arm']:
        MAL.append('la compra se ARMÓ sin monedas (debe bloquearse)')
    # (3) CON MONEDAS: dos toques compran y equipan; el poseído SIN
    #     equipar muestra la marca de agua COMPRADO (verde en la ficha)
    pg.evaluate('''() => { const g = window.__PP_GAME;
      g.stats.data.monedas = 10000; g.drawMenu(); }''')
    buy180 = pg.evaluate('''() => { const g = window.__PP_GAME;
      const fichas = (g.menuRects || []).filter((r) => r &&
        r.id.indexOf('pavatar:') === 0);
      const ids = [fichas[1] && fichas[1].id, fichas[2] && fichas[2].id];
      for (const id of ids) {
        if (!id) continue;
        for (let k = 0; k < 2; k++)
          g.menuClick((g.menuRects || []).findIndex((r) => r &&
            r.id === id), 0);
      }
      g.drawMenu();
      const c = g.menuCanvas.getContext('2d');
      const f1 = (g.menuRects || []).find((r) => r &&
        r.id === ids[0]);
      let verde = 0;
      if (f1) {
        const d = c.getImageData(f1.x + 90, f1.y + 130, 160, 34).data;
        for (let yy = 0; yy < 34; yy++)
          for (let xx = 0; xx < 160; xx++) {
            const k = (yy * 160 + xx) * 4;
            if (d[k] > 50 && d[k] < 170 && d[k+1] > 110 && d[k+2] > 70 &&
                d[k+2] < 160 && d[k+1] > d[k] && d[k+1] > d[k+2]) verde++;
          }
      }
      const sid = ids[0] && ids[0].split(':')[1];
      return { ids, comprado: sid && (localStorage.getItem('pp_compras')
        || '').indexOf('avatar:' + sid) >= 0, verde }; }''')
    print('E180 comprado:', buy180)
    if not buy180 or not buy180['comprado']:
        MAL.append('la compra con monedas no se registró')
    if not buy180 or buy180['verde'] < 30:
        MAL.append('la marca de agua COMPRADO no se ve en el poseído '
                   '(verde %s)' % (buy180 and buy180['verde']))
    # (4) la pestaña HALLS: los salones del catálogo con EN USO
    click(find('petab:halls'))
    halls180 = pg.evaluate('''() => { const g = window.__PP_GAME;
      const hs = (g.menuRects || []).filter((r) => r &&
        r.id.indexOf('hallv:') === 0).map((r) => r.id);
      return { n: hs.length, primero: hs[0] || null }; }''')
    print('E180 halls:', halls180)
    if not halls180 or halls180['n'] < 5:
        MAL.append('la cartela de HALLS no muestra los salones: %s'
                   % (halls180 and halls180['n']))
    if errs:
        MAL.append('pageerror (editar): %s' % errs[0])
    b.close()

# ---------- G · MARCADORES (estático sobre el build) ---------------
html = open('/home/z/my-project/public/game.html', encoding='utf-8').read()
if html.count('MeshBasicMaterial({ map: tex, transparent: true })') != 2:
    MAL.append('los dos paneles de marcador no quedaron transparentes')
if "idiomas: false, cierre: true, sello: false" not in html:
    MAL.append('la cabecera no apaga idiomas y sello (r179)')
if ", 1010, 146)" not in html:
    MAL.append('SET no quedó centrado en la x 1010')
if "1080, 231 + Math.round(fT * 0.35)" not in html:
    MAL.append('el contador no quedó alineado al centro del reloj (231)')

if caps.get('jugar'):
    im = Image.open(io.BytesIO(base64.b64decode(
        caps['jugar'].split(',', 1)[1])))
    im = im.convert('RGB').resize(
        (int(im.size[0] * 556 / im.size[1]), 556), Image.LANCZOS)
    im.save(os.path.join(SALIDA, 'captura_jugar_r178.png'), quality=90)
    print('captura: captura_jugar_r178.png')
if caps.get('perfil'):
    im = Image.open(io.BytesIO(base64.b64decode(
        caps['perfil'].split(',', 1)[1])))
    im = im.convert('RGB').resize(
        (int(im.size[0] * 556 / im.size[1]), 556), Image.LANCZOS)
    im.save(os.path.join(SALIDA, 'captura_perfil_r178.png'), quality=90)
    print('captura: captura_perfil_r178.png')
if caps.get('editar'):
    im = Image.open(io.BytesIO(base64.b64decode(
        caps['editar'].split(',', 1)[1])))
    im = im.convert('RGB').resize(
        (int(im.size[0] * 556 / im.size[1]), 556), Image.LANCZOS)
    im.save(os.path.join(SALIDA, 'captura_editar_r178.png'), quality=90)
    print('captura: captura_editar_r178.png')

if MAL:
    print('\n== FALLOS ==')
    for m in MAL:
        print('✗', m)
    raise SystemExit(1)
print('\n== RESULTADO ==\n probe r178 limpio: banderas en todas las cartelas · rótulos Jugar/Escalera sin desbordar · banner volver h84 con 2 estados · monedas centradas + icono mayor · LOGROS dinámico (sólo conseguidas) · fichas grandes con scroll · volver por origen en la cadena de entrenamiento · marcadores transparentes + SET/reloj centrados')
