#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""r169 · MAQUETACIÓN FINA del marcador (revisión del dueño):
1 · ARTE ACTUALIZADO: círculos de neón — el avatar+marco quedan ENCAJADOS
    (el busto no se sale del anillo: anillo interior ~110, busto ≤106).
2 · PUNTOS: centrados en el hueco libre (566/1452) y ELEVADOS (baseline
    298) — no tocan la línea inferior (~338): franja y 300-337 limpia.
3 · NOMBRE+BANDERA: dentro de su franja (y 80-146), la bandera no cruza
    el borde derecho (azul ≤745) ni el anillo del rival (rojo ≤1571).
4 · TIEMPO: baseline centrada con la cara del reloj (cy 224) — el texto
    vive en y ~186-260, centrado respecto al icono.
5 · MENSAJE: bloque centrado en la banda (362-420) — texto y ~368-412,
    sin pegarse a la línea inferior.
6 · SAQUE: los circulitos del arte se rellenan de oro al sacar.
7 · REGRESIÓN de composición (identidad compartida, sets, supervivencia).
Captura en download/captura_marcador_r169.png."""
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
    with http.server.ThreadingHTTPServer(('127.0.0.1', 3049), H) as h:
        h.serve_forever()


threading.Thread(target=serve, daemon=True).start()
with sync_playwright() as pw:
    b = pw.chromium.launch(args=['--use-gl=swiftshader'])
    pg = b.new_page(viewport={'width': 1280, 'height': 720})
    pg.add_init_script('''try {
      localStorage.setItem('pp_player_name', 'XAVIER');
      localStorage.setItem('pp_perfil_v1', JSON.stringify(
        { pais: 'ES', avatar: 'robot', marco: 'oro' }));
    } catch (e) { /* */ }''')
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:150]))
    pg.goto('http://127.0.0.1:3049/game.html', wait_until='load')

    def listo(n=30):
        for _ in range(n):
            pg.wait_for_timeout(500)
            st = pg.evaluate('''() => {
              const g = window.__PP_GAME;
              if (!g || !g.scoreboardGroup) return false;
              const m = g.scoreboardGroup.children.find(
                (c) => c.material && c.material.map &&
                       c.material.map.image &&
                       c.material.map.image.width === 2048);
              return !!m; }''')
            if st:
                return True
        return False

    if not listo():
        MAL.append('el marcador 2048 no existe')
    pg.evaluate('''() => { const g = window.__PP_GAME;
      try { g.switchMode('match'); } catch (e) { /* */ }
      g.menuOpen = false; }''')
    pg.wait_for_timeout(2500)

    st = pg.evaluate('''() => {
      const g = window.__PP_GAME;
      const m = g.scoreboardGroup.children.find(
        (c) => c.material && c.material.map && c.material.map.image &&
               c.material.map.image.width === 2048);
      const cv = m.material.map.image;
      const c2 = cv.getContext('2d');
      const cuenta = (x0, y0, x1, y1, prueba) => {
        const d = c2.getImageData(x0, y0, x1 - x0, y1 - y0).data;
        let n = 0;
        for (let i = 0; i < d.length; i += 4)
          if (prueba(d[i], d[i + 1], d[i + 2], d[i + 3])) n++;
        return n;
      };
      const blob = (x, y, w, h) => {
        const d = c2.getImageData(x, y, w, h).data;
        let rs = 0, gs = 0, bs = 0, n = 0;
        for (let i = 0; i < d.length; i += 4) {
          if (d[i + 3] < 200) continue;
          rs += d[i]; gs += d[i + 1]; bs += d[i + 2]; n++;
        }
        return n ? [Math.round(rs / n), Math.round(gs / n),
                    Math.round(bs / n), n] : [0, 0, 0, 0];
      };
      // el anillo del arte (interior ~110): muestra un punto SOBRE el
      // trazo y otro FUERA (entre busto y anillo no debe haber busto)
      const fueraAnillo = blob(314, 68, 8, 8);   // sobre el anillo (arriba)
      return {
        arteNeon: cuenta(178, 190, 210, 240,
          (r, g2, b2) => b2 > 140 && b2 > r + 30 && g2 > 90),
        avatarZorro: blob(296, 166, 40, 36),
        avatarRobot: blob(1682, 166, 40, 36),
        // encajado: bajo el anillo (y 300-312, x=314) NO hay color del
        // busto (naranja): el busto termina antes del anillo
        escapeAbajo: cuenta(290, 296, 340, 314,
          (r, g2, b2) => r > 150 && r > b2 + 60),
        // puntos elevados: nada de blanco en y 302-338 (zona bajo cifra)
        bajoPuntos: cuenta(470, 302, 660, 338,
          (r, g2, b2, a) => a > 200 && r > 230 && g2 > 230 && b2 > 230),
        puntosPx: cuenta(470, 170, 660, 300,
          (r, g2, b2, a) => a > 200 && r > 230 && g2 > 230 && b2 > 230),
        // nombre dentro de franja: nada de blanco por ENCIMA (y 62-80)
        // ni por DEBAJO (y 148-166) de la franja en x 442-700
        nombreFueraArriba: cuenta(442, 62, 700, 80,
          (r, g2, b2, a) => a > 200 && r > 220 && g2 > 220 && b2 > 220),
        nombreFueraAbajo: cuenta(442, 148, 700, 166,
          (r, g2, b2, a) => a > 200 && r > 220 && g2 > 220 && b2 > 220),
        nombrePx: cuenta(442, 84, 700, 146,
          (r, g2, b2, a) => a > 200 && r > 220 && g2 > 220 && b2 > 220),
        banderaES: cuenta(600, 96, 745, 134,
          (r, g2, b2, a) => a > 200 && r > 140 && g2 > 90 && b2 < 110),
        // tiempo centrado con el reloj (cy 224): texto en y 186-258
        timerPx: cuenta(1000, 186, 1160, 258,
          (r, g2, b2, a) => a > 200 && r > 200 && g2 > 210 && b2 > 220),
        timerBajo: cuenta(1000, 262, 1160, 292,
          (r, g2, b2, a) => a > 200 && r > 200 && g2 > 210 && b2 > 220),
        // mensaje centrado: texto en y 366-412; contacto real con la
        // línea inferior solo si cruza y 419+ (los descendentes de g/j/p/y
        // llegan a ~418 con 3 px de aire sobre el borde 421 — correcto)
        bandaPx: cuenta(320, 366, 1690, 412,
          (r, g2, b2, a) => a > 200 && r > 220 && g2 > 220 && b2 > 220),
        bandaBajo: cuenta(320, 419, 1690, 424,
          (r, g2, b2, a) => a > 200 && r > 220 && g2 > 220 && b2 > 220),
      };
    }''')
    print('1-5 maquetación:', st)
    if st['arteNeon'] < 30:
        MAL.append('el arte marcador.png no está pintado (%d)' % st['arteNeon'])
    # r174 · el avatar es ARTE del dueño: el robot b0 es azul-blanco
    # (el test del zorro naranja procedural queda sustituido)
    if st['avatarZorro'][3] < 300 or st['avatarZorro'][2] <= st['avatarZorro'][0]:
        MAL.append('el avatar del jugador (robot) no se pinta: %s'
                   % st['avatarZorro'])
    if st['avatarRobot'][3] < 300:
        MAL.append('el avatar ROBOT del rival no se pinta: %s'
                   % st['avatarRobot'])
    if st['escapeAbajo'] > 6:
        MAL.append('el busto SE SALE del anillo por abajo: %d px'
                   % st['escapeAbajo'])
    if st['bajoPuntos'] > 4:
        MAL.append('los puntos llegan demasiado abajo (tocan línea): %d'
                   % st['bajoPuntos'])
    if st['puntosPx'] < 200:
        MAL.append('los puntos no se pintan: %d' % st['puntosPx'])
    if st['nombreFueraArriba'] > 4 or st['nombreFueraAbajo'] > 4:
        MAL.append('el nombre corta las líneas de su franja: arriba %d '
                   'abajo %d' % (st['nombreFueraArriba'],
                                 st['nombreFueraAbajo']))
    if st['nombrePx'] < 60:
        MAL.append('el nombre del jugador no se pinta: %d' % st['nombrePx'])
    if st['banderaES'] < 40:
        MAL.append('la bandera ES no se pinta: %d' % st['banderaES'])
    if st['timerPx'] < 30:
        MAL.append('el temporizador no se pinta: %d' % st['timerPx'])
    if st['timerBajo'] > 4:
        MAL.append('el tiempo no está centrado con el reloj (bajo): %d'
                   % st['timerBajo'])
    if st['bandaPx'] < 100:
        MAL.append('el mensaje no vive en la banda: %d' % st['bandaPx'])
    if st['bandaBajo'] > 4:
        MAL.append('el mensaje pega con la línea inferior: %d'
                   % st['bandaBajo'])

    # 6 · saque: circulito azul del arte relleno de oro (jugador saca)
    saca = pg.evaluate('''() => {
      const g = window.__PP_GAME;
      const m = g.scoreboardGroup.children.find(
        (c) => c.material && c.material.map && c.material.map.image &&
               c.material.map.image.width === 2048);
      const d = m.material.map.image.getContext('2d')
        .getImageData(706, 211, 34, 34).data;
      let n = 0;
      for (let i = 0; i < d.length; i += 4)
        if (d[i] > 190 && d[i + 1] > 140 && d[i + 2] < 130) n++;
      return n; }''')
    print('6 saque (oro en el circulito azul):', saca)
    if saca < 60:
        MAL.append('el indicador de saque no se rellena: %d' % saca)

    # 7 · multijugador: ficha compartida + saque del rival
    pg.evaluate('''() => { const g = window.__PP_GAME;
      g._hallPeer = { nm: 'LUIS', pv: 'GB', av: 'ninja', mc: 'neon',
        w: 0, bs: 0, st: 0, el: 1500, hv: '', a: [], bl: [], ms: [],
        nv: 9 };
      g.rules.oppLabel = 'rival'; g.net.online = true;
      g.rules.scorePlayer = 7; g.rules.scoreAi = 5;
      g.rules.bestOf = 3; g.rules.gameNo = 2;
      g.rules.gamesPlayer = 1; g.rules.gamesAi = 0;
      g.rules.server = 'ai'; }''')
    pg.wait_for_timeout(900)
    mp = pg.evaluate('''() => {
      const g = window.__PP_GAME;
      const m = g.scoreboardGroup.children.find(
        (c) => c.material && c.material.map && c.material.map.image &&
               c.material.map.image.width === 2048);
      const c2 = m.material.map.image.getContext('2d');
      const cuenta = (x0, y0, x1, y1, prueba) => {
        const d = c2.getImageData(x0, y0, x1 - x0, y1 - y0).data;
        let n = 0;
        for (let i = 0; i < d.length; i += 4)
          if (prueba(d[i], d[i + 1], d[i + 2], d[i + 3])) n++;
        return n;
      };
      return {
        banderaGB: cuenta(1515, 96, 1571, 134,
          (r, g2, b2, a) => a > 200 && b2 > 110 && b2 > r + 40),
        avatarNinja: cuenta(1660, 150, 1745, 240,
          (r, g2, b2, a) => a > 200 && r < 90 && g2 < 110 && b2 < 130),
        nombreLuis: cuenta(1240, 84, 1503, 146,
          (r, g2, b2, a) => a > 200 && r > 220 && g2 > 220 && b2 > 220),
        marcosNeon: cuenta(1595, 180, 1614, 188,
          (r, g2, b2, a) => a > 200) +
          cuenta(1786, 180, 1805, 188,
          (r, g2, b2, a) => a > 200),
        puntos: cuenta(1360, 170, 1550, 300,
          (r, g2, b2, a) => a > 200 && r > 230 && g2 > 230 && b2 > 230),
        saqueRojo: cuenta(1278, 211, 1312, 245,
          (r, g2, b2, a) => a > 200 && r > 190 && g2 > 140 && b2 < 130),
      }; }''')
    print('7 multijugador (LUIS · GB · ninja · neón):', mp)
    if mp['banderaGB'] < 40:
        MAL.append('la bandera del rival humano no se pinta: %d'
                   % mp['banderaGB'])
    if mp['avatarNinja'] < 60:
        MAL.append('el avatar del rival humano no se pinta: %d'
                   % mp['avatarNinja'])
    if mp['nombreLuis'] < 40:
        MAL.append('el nombre compartido LUIS no se pinta: %d'
                   % mp['nombreLuis'])
    if mp['marcosNeon'] < 8:
        MAL.append('el marco del rival humano no se pinta: %d'
                   % mp['marcosNeon'])
    if mp['puntos'] < 200:
        MAL.append('los puntos 7-5 no se pintan: %d' % mp['puntos'])
    if mp['saqueRojo'] < 60:
        MAL.append('el saque del rival no se marca: %d' % mp['saqueRojo'])

    # captura (multijugador: el caso más completo)
    cap = pg.evaluate('''() => {
      const g = window.__PP_GAME;
      const m = g.scoreboardGroup.children.find(
        (c) => c.material && c.material.map && c.material.map.image &&
               c.material.map.image.width === 2048);
      return m.material.map.image.toDataURL('image/png'); }''')
    im = Image.open(io.BytesIO(base64.b64decode(cap.split(',', 1)[1])))
    fondoC = Image.new('RGB', im.size, (10, 13, 18))
    fondoC.paste(im, (0, 0), im)
    fondoC.save(os.path.join(SALIDA, 'captura_marcador_r169.png'))
    print('captura: captura_marcador_r169.png')

    print('pageerrors:', errs[:3] or 'ninguno')
    if errs:
        MAL.append('pageerror: %s' % errs[0])
    b.close()

if MAL:
    print('\n== FALLOS ==')
    for m in MAL:
        print('✗', m)
    raise SystemExit(1)
print('\n== RESULTADO ==\n probe r169 limpio: encaje en anillos, puntos elevados, franja de nombre limpia, tiempo y mensaje centrados, saque dorado')
