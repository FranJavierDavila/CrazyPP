#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""r171 · TRES FRENTES del encargo del dueño:
A · ESCALERA A LEGIBLE: la cartela monta el ARCO COMPLETO (L+C+R) y los
    bloques crecen a ~2129×266 (art 2048×256 ×1.04, 8:1 intacto) — el
    título centra en el arco y la lista de rivales pasa a UNA LÍNEA POR
    RIVAL a fs ~31 (vs 21). Verifica montaje, textos grandes, candados,
    botón y rects en la geometría nueva.
B · REGLA DEL CAMPO PROPIO: en entrenamiento, una devolución que bota en
    NUESTRO campo es FALLO (antes sólo se marcaba y podía puntuar).
    Bote en campo rival = válido como siempre.
C · MÁQUINA LANZADORA: en los modos de entrenamiento la pala rival se
    apaga y el robot (ppTrainMaquina) aparece; teardown lo devuelve.
D · MARCADOR DE ENTRENAMIENTO: durante una prueba el panel es
    marcador_entrenamiento.png (el marcador.png se retira) y las
    estrellitas del arte se tapan con estrella.png según la precisión."""
import base64
import io
import os
import threading
import http.server

from PIL import Image
from playwright.sync_api import sync_playwright

os.chdir('/home/z/my-project/public')
SALIDA = '/home/z/my-project/download'
MAL = []

# geometría r171 de la escalera (lienzo 3696×1400, arco completo)
X0, Y0, KS = 184, 125, 1.09
PITCH = 246.16


def serve():
    class H(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    with http.server.ThreadingHTTPServer(('127.0.0.1', 3057), H) as h:
        h.serve_forever()


threading.Thread(target=serve, daemon=True).start()
caps = {}
with sync_playwright() as pw:
    b = pw.chromium.launch(args=['--use-gl=swiftshader'])
    pg = b.new_page(viewport={'width': 1280, 'height': 720})
    pg.add_init_script('''try {
      localStorage.setItem('pp_player_name', 'XAVIER');
      localStorage.setItem('pp_lang', 'es');
      // r171 · el bucle per-frame (animate) está EN PAUSA sin visor
      // (v2.30): __pp2DPlay lo reactiva para las pruebas headless — así
      // el swap del marcador y el tick del entrenamiento corren de verdad
      window.__pp2DPlay = true;
      localStorage.removeItem('pp_carrera_v1');
      localStorage.setItem('pp_perfil_v1', JSON.stringify(
        { pais: 'ES', avatar: 'zorro', marco: 'oro' }));
    } catch (e) { /* */ }''')
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:150]))
    pg.goto('http://127.0.0.1:3057/game.html', wait_until='load')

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

    # ---------- A · ESCALERA en el arco completo ----------
    pg.evaluate('''() => { const g = window.__PP_GAME;
      g.menuOpen = true; g.menuSec = 'match'; g.menuFxInicia('in');
      g.drawMenu();
      const i1 = (g.menuRects || []).findIndex(x => x.id === 'page:jugar');
      g.menuClick(i1, 0); g.drawMenu();
      const i2 = (g.menuRects || []).findIndex(x => x.id === 'page:escalera');
      g.menuClick(i2, 0); g.drawMenu();
      g.drawMenu(); }''')
    pg.wait_for_timeout(1200)
    st = pg.evaluate('''([x0, y0, ks, pitch]) => {
      const g = window.__PP_GAME;
      const c = g.menuCanvas.getContext('2d');
      const W = c.canvas.width, H = c.canvas.height;
      const ambar = (r, g2, b2, a) =>
        a > 100 && r > 140 && g2 > 90 && b2 < 140 && r > b2 + 40;
      const blanco = (r, g2, b2, a) =>
        a > 200 && r > 228 && g2 > 228 && b2 > 228;
      const zona = (x, y, w, h, prueba) => {
        const d = c.getImageData(Math.round(x), Math.round(y),
          Math.round(w), Math.round(h)).data;
        let n = 0;
        for (let k = 0; k < d.length; k += 4)
          if (prueba(d[k], d[k+1], d[k+2], d[k+3])) n++;
        return n;
      };
      const out = { cv: [W, H],
        ids: (g.menuRects || []).map(r2 => r2.id), pag: g.menuPage };
      // candado del arte a escala 1.04 (art 1873,160)
      for (let i = 0; i < 5; i++) {
        const by = y0 + i * pitch;
        out['candado' + i] = zona(x0 + (1873 - 55) * ks, by + 84 * ks,
          110 * ks, 80 * ks, ambar);
      }
      // título centrado en el arco (placa con borde dorado en y ~54-146)
      out.titOro = zona(1848 - 200, 60, 400, 30, ambar);
      // textos del panel claro del bloque 0: título + 3 líneas de rivales
      out.txtTit = zona(x0 + 230 * ks, y0 + 50 * ks, 760 * ks, 46 * ks, blanco);
      out.txtLis = 0;
      for (let j = 0; j < 3; j++) {
        out.txtLis += zona(x0 + 230 * ks, y0 + (112 + j * 38) * ks,
          760 * ks, 34 * ks, (r, g2, b2, a) =>
            a > 200 && r > 232 && g2 > 205 && b2 > 165);
      }
      out.cap = g.menuCanvas.toDataURL('image/png');
      return out;
    }''', [X0, Y0, KS, PITCH])
    caps['escalera'] = st.pop('cap')
    print('A escalera arco completo:', {k: v for k, v in st.items()
          if k not in ('ids',)})
    if st['cv'][0] != 3696 or st['cv'][1] != 1400:
        MAL.append('la cartela no pinta el lienzo completo: %s' % st['cv'])
    if st['pag'] != 'escalera' or 'esc:play:0' not in st['ids']:
        MAL.append('la escalera no abrió con su botón (pag %s)' % st['pag'])
    for i in (1, 2, 3, 4):
        if st['candado%d' % i] < 500:
            MAL.append('bloque %d sin candado (arco completo): %d'
                       % (i, st['candado%d' % i]))
    if st['candado0'] > 500:
        MAL.append('bronce cerrada: %d' % st['candado0'])
    if st['txtTit'] < 120:
        MAL.append('el título de la carrera no creció: %d' % st['txtTit'])
    if st['txtLis'] < 150:
        MAL.append('las líneas de rivales no se leen (fs grande): %d'
                   % st['txtLis'])

    # ---------- B · REGLA DEL CAMPO PROPIO (juez de entrenamiento) ----------
    if errs:
        print('pageerrors tras escalera:', errs[:2])
    pg.evaluate('''() => { const g = window.__PP_GAME;
      g.closeMenu(); }''')
    pg.wait_for_timeout(300)
    jz = pg.evaluate('''() => { const g = window.__PP_GAME;
      const T2 = window.__PP_TRAIN;
      g.enterCalib();
      T2.startMode(g, 't5a');
      const hud0 = T2.hudData();
      // GOLPE VÁLIDO: la bola del juez se marca viva con un golpe del
      // jugador y el bote en el CAMPO RIVAL puntúa como siempre
      g.events.push({ type: 'paddle', who: 'player',
        pos: g.ball.pos.clone() });
      T2.tick(0.016);
      g.events.push({ type: 'table', side: 'ai',
        pos: g.ball.pos.clone() });
      T2.tick(0.016);
      const hudBien = T2.hudData();
      // GOLPE ILEGAL: nueva bola viva que bota en NUESTRO campo → FALLO
      g.events.push({ type: 'paddle', who: 'player',
        pos: g.ball.pos.clone() });
      T2.tick(0.016);
      g.events.push({ type: 'table', side: 'player',
        pos: g.ball.pos.clone() });
      T2.tick(0.016);
      const hudMal = T2.hudData();
      return { hud0, hudBien, hudMal,
        maq: !!g.rig.getObjectByName('ppTrainGrp') }; }''')
    print('B juez: inicial', jz['hud0'], '· tras bote rival', jz['hudBien'],
          '· tras bote propio', jz['hudMal'])
    if jz['hudBien']['racha'] != 1:
        MAL.append('el bote en campo rival dejó de puntuar: %s'
                   % jz['hudBien'])
    if jz['hudMal']['racha'] != 0:
        MAL.append('el bote en campo propio NO cortó la racha: %s'
                   % jz['hudMal'])
    if jz['hudMal']['estrellas'] >= 3:
        MAL.append('el fallo propio no contó para la precisión: %s'
                   % jz['hudMal'])

    # ---------- C · MÁQUINA LANZADORA + D · MARCADOR ----------
    maq = pg.evaluate('''() => { const g = window.__PP_GAME;
      const T2 = window.__PP_TRAIN;
      const grpT = g.rig.getObjectByName('ppTrainGrp');
      const maq = grpT && grpT.children.find((o) =>
        o.name === 'ppTrainMaquina');
      const out = {
        maqVisible: !!(maq && maq.visible),
        palaRival: g.aiPaddleMesh ? g.aiPaddleMesh.visible : null,
        sbN: !!(g.scoreboardTrainGroup && g.scoreboardTrainGroup.visible),
        sbVieja: g.scoreboardGroup ? g.scoreboardGroup.visible : null,
        // r171-b · el HUD flotante viejo (marco dorado con racha/objetivo)
        // se RETIRA: su información vive en marcador_entrenamiento
        hudViejo: (() => { const o = g.rig.getObjectByName('ppTrainHudViejo');
          return o ? o.visible : 'sin nombre'; })() };
      // el canvas del panel de entrenamiento: prueba de pintado real
      const p3 = g.rig.getObjectByName('ppTrainMarcador');
      if (p3) {
        const cv = p3.children.map((o) => o.material && o.material.map)
          .filter(Boolean).map((m2) => m2.image).filter(Boolean)[0];
        if (cv) {
          const c2 = cv.getContext('2d');
          const d = c2.getImageData(1180, 496, 320, 60).data;
          let n = 0;
          for (let k = 0; k < d.length; k += 4)
            if (d[k] > 120 && d[k+1] > 150 && d[k+2] > 170) n++;
          out.precLbl = n;
          // estrellas tapadas (oro relleno ≫ el trazo del arte)
          const d2 = c2.getImageData(1594, 138, 296, 110).data;
          let oro = 0;
          for (let k = 0; k < d2.length; k += 4)
            if (d2[k] > 200 && d2[k+1] > 150 && d2[k+2] < 130) oro++;
          out.oro = oro;
        } else out.precLbl = -1;
      } else out.precLbl = -2;
      return out; }''')
    print('C/D máquina y marcador:', maq)
    if not maq['maqVisible']:
        MAL.append('la máquina lanzadora no aparece en el modo')
    if maq['palaRival'] is not False:
        MAL.append('la pala rival sigue visible en entrenamiento: %s'
                   % maq['palaRival'])
    if not maq['sbN']:
        MAL.append('el panel de entrenamiento no está visible')
    if maq['sbVieja'] is not False:
        MAL.append('el marcador.png sigue visible en entrenamiento')
    if maq['hudViejo'] is not False:
        MAL.append('el HUD flotante viejo sigue visible: %s' % maq['hudViejo'])
    if maq['precLbl'] is not None and maq['precLbl'] < 0:
        MAL.append('el panel de entrenamiento no pinta (prec %s)'
                   % maq['precLbl'])
    if maq.get('oro') is not None and maq['oro'] < 3000:
        MAL.append('las estrellitas no se tapan con estrella.png: %s'
                   % maq.get('oro'))

    # teardown: todo vuelve
    vuel = pg.evaluate('''() => { const g = window.__PP_GAME;
      window.__PP_TRAIN.stopMode(g);
      const grpT = g.rig.getObjectByName('ppTrainGrp');
      const maq = grpT && grpT.children.find((o) =>
        o.name === 'ppTrainMaquina');
      return { maqVisible: !!(maq && maq.visible),
        palaRival: g.aiPaddleMesh ? g.aiPaddleMesh.visible : null,
        sbVieja: g.scoreboardGroup ? g.scoreboardGroup.visible : null,
        sbN: g.scoreboardTrainGroup ? g.scoreboardTrainGroup.visible : null }; }''')
    pg.wait_for_timeout(500)   # el restore del marcador es per-frame
    vuel2 = pg.evaluate('''() => { const g = window.__PP_GAME;
      return { sbVieja: g.scoreboardGroup ? g.scoreboardGroup.visible : null,
        sbN: g.scoreboardTrainGroup ? g.scoreboardTrainGroup.visible : null }; }''')
    print('teardown (tras 1 frame):', vuel2)
    if vuel2['sbVieja'] is not True:
        MAL.append('el marcador de partidas no volvió al salir')
    if vuel2['sbN']:
        MAL.append('el panel de entrenamiento quedó visible al salir')
    if vuel['maqVisible']:
        MAL.append('la máquina no se recogió al salir')
    if vuel['palaRival'] is not True:
        MAL.append('la pala rival no volvió: %s' % vuel['palaRival'])

    print('pageerrors:', errs[:3] or 'ninguno')
    if errs:
        MAL.append('pageerror: %s' % errs[0])
    b.close()

# captura del arco completo (escalera)
if caps.get('escalera'):
    im = Image.open(io.BytesIO(base64.b64decode(
        caps['escalera'].split(',', 1)[1])))
    im.convert('RGB').resize((1470, 556), Image.LANCZOS).save(
        os.path.join(SALIDA, 'captura_escalera_arco_r171.png'), quality=90)
    print('captura: captura_escalera_arco_r171.png')

if MAL:
    print('\n== FALLOS ==')
    for m in MAL:
        print('✗', m)
    raise SystemExit(1)
print('\n== RESULTADO ==\n probe r171 limpio: arco completo con textos legibles, bote propio = fallo, máquina lanzadora en escena y marcador de entrenamiento con estrellas de precisión')
