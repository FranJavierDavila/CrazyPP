#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""r168 · MARCADOR NUEVO (probe del encargo del dueño):
1 · ARTE: el marcador pinta marcador.png (borde neón azul detectado) en
    el lienzo 2048×512 del panel de TODAS las partidas.
2 · JUGADOR (izquierda): su marco+avatar en el hueco del arte, SU nombre
    y SU bandera (perfil pp_perfil_v1 + pp_player_name), puntos debajo.
3 · RIVAL (derecha) contra la máquina: marco básico+avatar ROBOT.
    En multijugador: la ficha compartida del humano (_hallPeer nm/pv/av/
    mc — parámetros que viajan en el hello2) se pinta en el panel rojo.
4 · CENTRO: «SET 1 / 3» + pucks de juegos y TEMPORIZADOR de partida
    (mm:ss) que TICA solo (la zona cambia sin tocar nada).
5 · MENSAJES: rules.message vive en la banda inferior del arte.
6 · SUPERVIVENCIA: rally a la izquierda, RÉCORD a la derecha, título.
Captura: el lienzo del marcador en download/captura_marcador_r168.png."""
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
    with http.server.ThreadingHTTPServer(('127.0.0.1', 3047), H) as h:
        h.serve_forever()


threading.Thread(target=serve, daemon=True).start()
with sync_playwright() as pw:
    b = pw.chromium.launch(args=['--use-gl=swiftshader'])
    pg = b.new_page(viewport={'width': 1280, 'height': 720})
    pg.add_init_script('''try {
      localStorage.setItem('pp_player_name', 'XAVIER');
      localStorage.setItem('pp_perfil_v1', JSON.stringify(
        { pais: 'ES', avatar: 'zorro', marco: 'oro' }));
    } catch (e) { /* */ }''')
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:150]))
    pg.goto('http://127.0.0.1:3047/game.html', wait_until='load')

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

    # 2-5 · composición completa contra la CPU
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
      return {
        arteNeon: cuenta(178, 190, 210, 240,
          (r, g2, b2) => b2 > 140 && b2 > r + 30 && g2 > 90),
        avatarZorro: blob(296, 160, 44, 40),
        avatarRobot: blob(1679, 160, 44, 40),
        nombrePx: cuenta(446, 96, 700, 142,
          (r, g2, b2, a) => a > 200 && r > 220 && g2 > 220 && b2 > 220),
        nombreRivalPx: cuenta(1300, 96, 1508, 142,
          (r, g2, b2, a) => a > 200 && r > 220 && g2 > 220 && b2 > 220),
        puntosPx: cuenta(480, 170, 720, 315,
          (r, g2, b2, a) => a > 200 && r > 230 && g2 > 230 && b2 > 230),
        setsPx: cuenta(850, 84, 1110, 148,
          (r, g2, b2, a) => a > 200 && r > 220 && g2 > 220 && b2 > 220),
        timerPx: cuenta(1000, 205, 1160, 280,
          (r, g2, b2, a) => a > 200 && r > 200 && g2 > 210 && b2 > 220),
        bandaPx: cuenta(320, 372, 1690, 424,
          (r, g2, b2, a) => a > 200 && r > 220 && g2 > 220 && b2 > 220),
        nombreD: g.rules ? (g._perfil ? g._perfil.pais : '?') : '?',
      };
    }''')
    print('2-5 composición CPU:', st)
    if st['arteNeon'] < 30:
        MAL.append('el arte marcador.png no está pintado (neón azul: %d)'
                   % st['arteNeon'])
    if st['avatarZorro'][3] < 300 or st['avatarZorro'][0] < st['avatarZorro'][2]:
        MAL.append('el avatar del jugador (zorro) no se pinta: %s'
                   % st['avatarZorro'])
    if st['avatarRobot'][3] < 300:
        MAL.append('el avatar ROBOT del rival no se pinta: %s'
                   % st['avatarRobot'])
    if st['nombrePx'] < 60:
        MAL.append('el nombre del jugador no se pinta: %d' % st['nombrePx'])
    if st['nombreRivalPx'] < 40:
        MAL.append('el nombre del rival no se pinta: %d' % st['nombreRivalPx'])
    if st['puntosPx'] < 200:
        MAL.append('los puntos no se pintan: %d' % st['puntosPx'])
    if st['setsPx'] < 40:
        MAL.append('los sets no se pintan: %d' % st['setsPx'])
    if st['timerPx'] < 30:
        MAL.append('el temporizador no se pinta: %d' % st['timerPx'])
    if st['bandaPx'] < 100:
        MAL.append('el mensaje no vive en la banda: %d' % st['bandaPx'])

    # 4 · el temporizador TICA (la zona cambia sola)
    t1 = pg.evaluate('''() => {
      const g = window.__PP_GAME;
      const m = g.scoreboardGroup.children.find(
        (c) => c.material && c.material.map && c.material.map.image &&
               c.material.map.image.width === 2048);
      const d = m.material.map.image.getContext('2d')
        .getImageData(1000, 205, 160, 75).data;
      let h = 0;
      for (let i = 0; i < d.length; i += 4) h = (h * 31 + d[i]) | 0;
      return h; }''')
    pg.wait_for_timeout(1600)
    t2 = pg.evaluate('''() => {
      const g = window.__PP_GAME;
      const m = g.scoreboardGroup.children.find(
        (c) => c.material && c.material.map && c.material.map.image &&
               c.material.map.image.width === 2048);
      const d = m.material.map.image.getContext('2d')
        .getImageData(1000, 205, 160, 75).data;
      let h = 0;
      for (let i = 0; i < d.length; i += 4) h = (h * 31 + d[i]) | 0;
      return h; }''')
    print('4 timer hash antes/después 1,6 s:', t1, t2)
    if t1 == t2:
        MAL.append('el temporizador no avanza solo')

    # 3 · multijugador: la ficha compartida del rival humano se pinta
    pg.evaluate('''() => { const g = window.__PP_GAME;
      g._hallPeer = { nm: 'LUIS', pv: 'GB', av: 'ninja', mc: 'neon',
        w: 0, bs: 0, st: 0, el: 1500, hv: '', a: [], bl: [], ms: [],
        nv: 9 };
      g.rules.oppLabel = 'rival'; g.net.online = true;
      g.rules.scorePlayer = 7; g.rules.scoreAi = 5;
      g.rules.bestOf = 3; g.rules.gameNo = 2;
      g.rules.gamesPlayer = 1; g.rules.gamesAi = 0; }''')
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
        banderaGB: cuenta(1520, 94, 1586, 138,
          (r, g2, b2, a) => a > 200 && b2 > 110 && b2 > r + 40),
        avatarNinja: cuenta(1660, 150, 1745, 240,
          (r, g2, b2, a) => a > 200 && r < 90 && g2 < 110 && b2 < 130),
        nombreLuis: cuenta(1240, 96, 1508, 142,
          (r, g2, b2, a) => a > 200 && r > 220 && g2 > 220 && b2 > 220),
        marcosNeon: cuenta(1598, 195, 1805, 205,
          (r, g2, b2, a) => a > 200 && g2 > 190 && r < 130),
        puntos: cuenta(1280, 170, 1530, 315,
          (r, g2, b2, a) => a > 200 && r > 230 && g2 > 230 && b2 > 230),
        setsTxt: cuenta(850, 84, 1110, 148,
          (r, g2, b2, a) => a > 200 && r > 220 && g2 > 220 && b2 > 220),
      }; }''')
    print('3 multijugador (LUIS · GB · ninja · neón):', mp)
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
    if mp['setsTxt'] < 40:
        MAL.append('el SET 2 / 3 no se pinta: %d' % mp['setsTxt'])

    # captura AHORA (multijugador: el caso más completo)
    cap = pg.evaluate('''() => {
      const g = window.__PP_GAME;
      const m = g.scoreboardGroup.children.find(
        (c) => c.material && c.material.map && c.material.map.image &&
               c.material.map.image.width === 2048);
      return m.material.map.image.toDataURL('image/png'); }''')
    im = Image.open(io.BytesIO(base64.b64decode(cap.split(',', 1)[1])))
    fondoC = Image.new('RGB', im.size, (10, 13, 18))
    fondoC.paste(im, (0, 0), im)
    fondoC.save(os.path.join(SALIDA, 'captura_marcador_r168.png'))
    print('captura: captura_marcador_r168.png')

    # 6 · SUPERVIVENCIA
    pg.evaluate('''() => { const g = window.__PP_GAME;
      g.rules.oppLabel = 'cpu'; g.net.online = false;
      g.mode = 'survival'; g.rules.rallyHits = 12;
      g.survivalBest = 23; g._hallPeer = null; }''')
    pg.wait_for_timeout(700)
    sv = pg.evaluate('''() => {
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
        titulo: cuenta(840, 100, 1120, 155,
          (r, g2, b2, a) => a > 200 && r > 220 && g2 > 220 && b2 > 220),
        record: cuenta(1280, 170, 1530, 315,
          (r, g2, b2, a) => a > 200 && r > 230 && g2 > 230 && b2 > 230),
      }; }''')
    print('6 supervivencia:', sv)
    if sv['titulo'] < 30 or sv['record'] < 100:
        MAL.append('supervivencia sin título/récord: %s' % sv)

    print('pageerrors:', errs[:3] or 'ninguno')
    if errs:
        MAL.append('pageerror: %s' % errs[0])
    b.close()

if MAL:
    print('\n== FALLOS ==')
    for m in MAL:
        print('✗', m)
    raise SystemExit(1)
print('\n== RESULTADO ==\n probe r168 limpio: arte + jugador + rival (robot y humano compartido) + sets + temporizador vivo + mensajes + supervivencia')
