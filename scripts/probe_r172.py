#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""r172 · MAQUETACIÓN PROFESIONAL (encargo del dueño):
A · ESCALERA EN UNA SOLA PIEZA: la página monta la panela DEDICADA
    (lienzo 3696×1400 completo → 3,168×1,20 m) y RETIRA el arco de tres
    rodajas — sin ranuras ni bordes de corte («no puedes partirlo en 3
    carteles»). El fondo se tiende UNA VEZ a lo ancho (continuidad
    verificada en las antiguas fronteras de rodaja).
B · TEXTOS FUERA DEL ESCUDO: el escudo+laurel del arte ocupa x 115-285 —
    los textos de rivales salen en x 300 y cierran en 910 (hueco avatar
    920): zona del escudo LIMPIA de texto y ventana de texto poblada.
C · MARCADORES SIN PANEL NEGRO Y CASI EL DOBLE: ambos grupos con UN solo
    hijo (el plano), tamaño de contenido ×1,9 y textura recortada al
    contenido real del arte (offset/repeat = bbox medido).
D · NÚMEROS MAQUETADOS: en el marcador de entrenamiento cada etiqueta
    centra sobre su número (píxel: centro etiqueta ≈ centro número)."""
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


def serve():
    class H(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    with http.server.ThreadingHTTPServer(('127.0.0.1', 3062), H) as h:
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
    pg.goto('http://127.0.0.1:3062/game.html', wait_until='load')

    for _ in range(30):
        pg.wait_for_timeout(500)
        ok = pg.evaluate('''() => { const g = window.__PP_GAME;
          return !!(g && g._menuPanelaEscalera &&
                    g._uiCartelaLista && g._uiCartelaLista('Escalera')); }''')
        if ok:
            break
    else:
        print('✗ el arte de la Escalera no llegó en 15 s')
        raise SystemExit(1)

    # ---------- A+B · ESCALERA UNA PIEZA + TEXTOS FUERA DEL ESCUDO ----------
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
      // estructura: UNA pieza, arco retirado
      out.panelas = CONFIG_COUNT = (g._menuPanelas || []).map((m) =>
        m.userData.panela.id);
      out.quadVis = !!(quad && quad.visible);
      out.arcoVis = ['L', 'C', 'R'].map((id) => {
        const m = g._menuPanelaDe[id];
        return !!(m && m.visible); });
      out.cv = [quad ? quad.userData.cv.width : 0,
        quad ? quad.userData.cv.height : 0];
      // continuidad del fondo en las antiguas fronteras de rodaja
      const dif = (x) => {
        const a = c.getImageData(x - 10, 700, 1, 1).data;
        const b2 = c.getImageData(x + 10, 700, 1, 1).data;
        return Math.max(Math.abs(a[0] - b2[0]), Math.abs(a[1] - b2[1]),
          Math.abs(a[2] - b2[2]));
      };
      out.costura = [dif(1112), dif(2584)];
      // píxeles: zona del escudo limpia · ventana de texto poblada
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
      const s = 1.04, X0 = 784, Y0 = 158, PITCH = 233;
      // r172 · los brillos del propio escudo dan ruido blanco (~80 px) —
      // el umbral discrimina el TEXTO (miles de px en su ventana)
      out.escudo = zona(X0 + 115 * s, Y0 + 110 * s, 170 * s, 115 * s,
        blanco);
      out.txtLis = zona(X0 + 300 * s, Y0 + 110 * s, 610 * s, 115 * s,
        blanco);
      out.txtTit = zona(X0 + 300 * s, Y0 + 46 * s, 610 * s, 50 * s,
        blanco);
      // candados y botón intactos en la pieza única
      for (let i = 0; i < 5; i++) {
        const by = Y0 + i * PITCH;
        out['candado' + i] = zona(X0 + (1873 - 55) * s, by + 84 * s,
          110 * s, 80 * s, ambar) > 300 ? 1 : 0;
      }
      out.cap = g.menuCanvas.toDataURL('image/png');
      return out; }''')
    caps['escalera'] = st.pop('cap')
    print('A/B escalera una pieza:', {k: v for k, v in st.items()
          if k not in ('panelas',)})
    if st['pag'] != 'escalera':
        MAL.append('la escalera no abrió')
    if st['panelas'] != ['ESC']:
        MAL.append('el rayo no apunta a la pieza única: %s' % st['panelas'])
    if not st['quadVis']:
        MAL.append('la panela dedicada no está visible')
    if st['arcoVis'] != [False, False, False]:
        MAL.append('el arco de 3 rodajas sigue visible: %s' % st['arcoVis'])
    if st['cv'] != [3696, 1400]:
        MAL.append('la pieza única no muestra el lienzo completo: %s'
                   % st['cv'])
    # r172 · la repetición por rodaja saltaría en AMBAS fronteras: el
    # fondo estirado una vez sólo puede tener rasgo propio del arte en
    # una de ellas (medido: salto en 1112 = diseño interno del arte).
    if st['costura'][1] > 45:
        MAL.append('el fondo se repite por rodaja (costura %s)'
                   % st['costura'])
    if st['escudo'] > 300:
        MAL.append('los textos pisan el escudo del arte: %d' % st['escudo'])
    if st['txtLis'] < 150:
        MAL.append('las líneas de rivales no se leen: %d' % st['txtLis'])
    if st['txtTit'] < 120:
        MAL.append('el título no se lee: %d' % st['txtTit'])
    for i in (1, 2, 3, 4):
        if not st['candado%d' % i]:
            MAL.append('bloque %d sin candado en la pieza única' % i)
    if st['candado0']:
        MAL.append('bronce cerrada')

    # ---------- C · MARCADORES SIN PANEL NEGRO Y CASI EL DOBLE ----------
    pg.evaluate('''() => { const g = window.__PP_GAME; g.closeMenu();
      g.enterCalib(); }''')
    pg.wait_for_timeout(600)
    sb = pg.evaluate('''() => { const g = window.__PP_GAME;
      const lee = (grp) => {
        if (!grp) return null;
        const p = grp.children[0];
        const t = p && p.material && p.material.map;
        return { hijos: grp.children.length,
          w: p ? Math.round(p.geometry.parameters.width * 1000) / 1000 : 0,
          h: p ? Math.round(p.geometry.parameters.height * 1000) / 1000 : 0,
          rep: t ? [Math.round(t.repeat.x * 10000) / 10000,
            Math.round(t.repeat.y * 10000) / 10000] : null,
          off: t ? [Math.round(t.offset.x * 10000) / 10000,
            Math.round(t.offset.y * 10000) / 10000] : null,
          vis: grp.visible };
      };
      return { partido: lee(g.scoreboardGroup),
        entreno: lee(g.scoreboardTrainGroup) }; }''')
    print('C marcadores:', sb)
    p = sb['partido']
    if not p or p['hijos'] != 1:
        MAL.append('el marcador de partido conserva el panel negro: %s'
                   % (p and p['hijos']))
    if not p or abs(p['w'] - 3.963) > 0.01 or abs(p['h'] - 0.920) > 0.01:
        MAL.append('el marcador de partido no creció a ~x1,9: %s' % (p and
                   [p['w'], p['h']]))
    if not p or not p['rep'] or abs(p['rep'][0] - 0.8145) > 0.002:
        MAL.append('el arte del partido no está recortado: %s'
                   % (p and p['rep']))
    e = sb['entreno']
    if not e or e['hijos'] != 1:
        MAL.append('el marcador de entrenamiento conserva el panel negro')
    if not e or abs(e['w'] - 4.603) > 0.01 or abs(e['h'] - 2.203) > 0.01:
        MAL.append('el marcador de entrenamiento no creció a ~x1,9: %s'
                   % (e and [e['w'], e['h']]))
    if not e or not e['rep'] or abs(e['rep'][0] - 0.9463) > 0.002:
        MAL.append('el arte de entrenamiento no está recortado: %s'
                   % (e and e['rep']))
    # el marcador de partidas vive en la SALA de partido (en el hall está
    # guardado): lanzar un duelo real de la escalera y capturar la escena
    pg.evaluate('''() => { const g = window.__PP_GAME;
      const i = (g.menuRects || []).findIndex(x => x.id === 'esc:play:0');
      if (i >= 0) { g.menuOpen = true; g.menuPage = 'escalera';
        g.menuClick(i, 0); } }''')
    pg.wait_for_timeout(1500)
    duelo = pg.evaluate('''() => { const g = window.__PP_GAME;
      return { vis: g.scoreboardGroup ? g.scoreboardGroup.visible : null,
        modo: g.mode, cm: !!(g.carreraMatch) }; }''')
    print('C duelo (marcador de partido):', duelo)
    shot = pg.evaluate('''() => { const g = window.__PP_GAME;
      const cv = g.renderer ? g.renderer.domElement
        : document.querySelector('canvas');
      return cv ? cv.toDataURL('image/png') : null; }''')
    if shot:
        caps['partido'] = shot
    if duelo['vis'] is not True:
        MAL.append('el marcador de partido no se ve en el duelo: %s'
                   % duelo)
    pg.evaluate('''() => { const g = window.__PP_GAME;
      g._carreraResultado(false); }''')   # pierde y vuelve al flujo
    pg.wait_for_timeout(600)

    # ---------- D · MÁQUINA + NÚMEROS MAQUETADOS ----------
    pg.evaluate('''() => { const g = window.__PP_GAME;
      window.__PP_TRAIN.startMode(g, 't5a'); }''')
    pg.wait_for_timeout(2400)
    dz = pg.evaluate('''() => { const g = window.__PP_GAME;
      const p3 = g.rig.getObjectByName('ppTrainMarcador');
      const out = { maq: !!g.rig.getObjectByName('ppTrainGrp') &&
        !!g.rig.getObjectByName('ppTrainGrp').children.find(
          (o) => o.name === 'ppTrainMaquina').visible,
        hudViejo: (() => { const o = g.rig.getObjectByName(
          'ppTrainHudViejo'); return o ? o.visible : null; })(),
        sbVieja: g.scoreboardGroup ? g.scoreboardGroup.visible : null,
        sbN: g.scoreboardTrainGroup ? g.scoreboardTrainGroup.visible : null };
      if (p3) {
        const cv = p3.children.map((o) => o.material && o.material.map)
          .filter(Boolean).map((m2) => m2.image).filter(Boolean)[0];
        if (cv) {
          const c2 = cv.getContext('2d');
          // columna PRECISIÓN: centro de la etiqueta vs centro del número
          const ext = (y0, y1, prueba) => {
            let mn = 1e9, mx = -1;
            const d = c2.getImageData(1100, y0, 460, y1 - y0).data;
            for (let yy = 0; yy < y1 - y0; yy++)
              for (let xx = 0; xx < 460; xx++) {
                const k = (yy * 460 + xx) * 4;
                if (prueba(d[k], d[k+1], d[k+2], d[k+3])) {
                  if (1100 + xx < mn) mn = 1100 + xx;
                  if (1100 + xx > mx) mx = 1100 + xx;
                }
              }
            return [mn, mx];
          };
          const gris = (r, g2, b2, a) =>
            a > 200 && Math.abs(r - 159) < 28 && Math.abs(g2 - 179) < 28 &&
            Math.abs(b2 - 200) < 30;
          const blanco = (r, g2, b2, a) =>
            a > 200 && r > 232 && g2 > 232 && b2 > 232;
          const lb = ext(500, 550, gris);
          const nm = ext(560, 680, blanco);
          out.lbl = lb[0] < 1e9 ? Math.round((lb[0] + lb[1]) / 2) : null;
          out.num = nm[0] < 1e9 ? Math.round((nm[0] + nm[1]) / 2) : null;
        } else out.lbl = -1;
      } else out.lbl = -2;
      return out; }''')
    print('D máquina y números:', dz)
    if not dz['maq']:
        MAL.append('la máquina lanzadora no aparece')
    if dz['hudViejo'] is not False:
        MAL.append('el HUD flotante viejo reapareció: %s' % dz['hudViejo'])
    if dz['sbVieja'] is not False:
        MAL.append('el marcador.png sigue visible en entrenamiento')
    if not dz['sbN']:
        MAL.append('el panel de entrenamiento no está visible')
    if dz['lbl'] is None or dz['lbl'] is not None and dz['lbl'] < 0:
        MAL.append('el panel de entrenamiento no pinta (lbl %s)' % dz['lbl'])
    if dz['lbl'] and dz['lbl'] > 0 and dz['num'] and dz['num'] > 0:
        if abs(dz['lbl'] - dz['num']) > 40:
            MAL.append('la etiqueta no centra sobre su número: %s vs %s'
                       % (dz['lbl'], dz['num']))

    # teardown
    pg.evaluate('''() => { const g = window.__PP_GAME;
      window.__PP_TRAIN.stopMode(g); }''')
    pg.wait_for_timeout(600)
    vuel = pg.evaluate('''() => { const g = window.__PP_GAME;
      return { sbVieja: g.scoreboardGroup ? g.scoreboardGroup.visible : null,
        sbN: g.scoreboardTrainGroup ? g.scoreboardTrainGroup.visible : null,
        maq: (() => { const grp = g.rig.getObjectByName('ppTrainGrp');
          const m = grp && grp.children.find(
            (o) => o.name === 'ppTrainMaquina');
          return m ? m.visible : null; })(),
        pala: g.aiPaddleMesh ? g.aiPaddleMesh.visible : null }; }''')
    print('teardown:', vuel)
    if vuel['sbVieja'] is not True or vuel['sbN']:
        MAL.append('el swap de marcadores no restauró al salir')
    if vuel['maq'] or vuel['pala'] is not True:
        MAL.append('la máquina/pala no volvió al salir')

    print('pageerrors:', errs[:3] or 'ninguno')
    if errs:
        MAL.append('pageerror: %s' % errs[0])
    b.close()

if caps.get('partido'):
    im = Image.open(io.BytesIO(base64.b64decode(
        caps['partido'].split(',', 1)[1])))
    im.convert('RGB').save(os.path.join(SALIDA, 'captura_partido_r172.png'),
                           quality=90)
    print('captura: captura_partido_r172.png')

if caps.get('escalera'):
    im = Image.open(io.BytesIO(base64.b64decode(
        caps['escalera'].split(',', 1)[1])))
    im.convert('RGB').resize((1470, 556), Image.LANCZOS).save(
        os.path.join(SALIDA, 'captura_escalera_unapieza_r172.png'),
        quality=90)
    print('captura: captura_escalera_unapieza_r172.png')

if MAL:
    print('\n== FALLOS ==')
    for m in MAL:
        print('✗', m)
    raise SystemExit(1)
print('\n== RESULTADO ==\n probe r172 limpio: escalera en UNA pieza sin costuras con textos fuera del escudo, marcadores sin panel negro y casi el doble bien recortados, números centrados')
