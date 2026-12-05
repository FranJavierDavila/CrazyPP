#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""AJUS2 · probe de la fase 217 (v3.10.15→3.10.16-AJUS2 tras las mezclas AVT4 y AVT4b
· fase 215) — CARTELA DE AJUSTES EN LA
PANELA (petición del dueño: «coge la misma que la del apartado jugar, con el
mismo botón de volver y su tamaño, y sobre esa colocas el arte de los botones»
+ «nos falta el sonido al pasar por encima de cada botón»):
  1 · 12 assets servidos byte-exactos (6 barras + 6 _on con la máscara dorada)
  2 · la cartela 3D de la fase 213 RETIRADA (showAjustesCartela no existe)
  3 · página opts → _uiCartela('Ajustes'): 6 barras 1240×150 (pitch 210) +
      Volver de SIEMPRE 300×128 a 44/28 · ids EXACTOS del despachador
  4 · lienzo pintado: arte de las barras, rótulos blancos T('cat_*') y Volver
  5 · XR FALTA (sesión falsa r170) · RAYO REAL apuntando cada barra:
      hover → SUENA (playOsc 1180→1420, foco vivo r81) + icono DORADO (máscara
      del dueño en el _on) sólo en la fila apuntada
  6 · GATILLO sobre una barra → abre SU página legada (optsSonido)
  7 · GATILLO sobre el Volver → page:main · B cierra el menú (pacto normal)
  8 · fallback progresivo: sin el arte, la rejilla legada drawMenuOpts manda
Salidas: scripts/probe_out/ajus2_*.png + resumen PASS/FAIL."""
import asyncio
import base64
import functools
import http.server
import socketserver
import sys
import threading
import time
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
SAL = RAIZ / 'scripts' / 'probe_out'
SAL.mkdir(exist_ok=True)
PUERTO = 3025
VER = '3.10.17-SHOP1'
FAKE = RAIZ / 'scripts' / 'xr_fake_session.js'

CATS = ['juego', 'sala', 'sonido', 'visual', 'rendi', 'pala']
IDS = ['page:opts' + c.capitalize() if c != 'rendi' else 'page:optsRendi'
       for c in CATS]

ASSETS = ['btn_' + c + s + '.png' for c in CATS for s in ('', '_on')]


def sirve():
    class Silencio(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    handler = functools.partial(Silencio, directory=str(RAIZ / 'public'))
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(('127.0.0.1', PUERTO), handler) as httpd:
        httpd.serve_forever()


async def main():
    hilo = threading.Thread(target=sirve, daemon=True)
    hilo.start()
    for _ in range(30):
        try:
            import socket as _s
            _s.create_connection(('127.0.0.1', PUERTO), 0.3).close()
            break
        except OSError:
            time.sleep(0.2)
    from playwright.async_api import async_playwright
    fallos = []

    def chk(ok, msg):
        print(('  ✓ ' if ok else '  ✗ ') + msg)
        if not ok:
            fallos.append(msg)

    async def captura(pg, nombre):
        b64 = await pg.evaluate("""() => {
          const cv = window.__PP_GAME.menuCanvas;
          const c2 = document.createElement('canvas');
          c2.width = cv.width; c2.height = cv.height;
          c2.getContext('2d').drawImage(cv, 0, 0);
          return c2.toDataURL('image/png');
        }""")
        (SAL / nombre).write_bytes(base64.b64decode(b64.split(',', 1)[1]))

    async with async_playwright() as p:
        b = await p.chromium.launch(args=[
            '--enable-unsafe-swiftshader',
            '--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width': 1280, 'height': 800})
        errores = []
        pg.on('pageerror', lambda e: errores.append(str(e)[:220]))
        await pg.add_init_script("localStorage.setItem('pp_lang','es');")
        await pg.add_init_script(FAKE.read_text(encoding='utf-8'))
        await pg.goto(f'http://127.0.0.1:{PUERTO}/game.html',
                      wait_until='domcontentloaded')
        await pg.wait_for_function(
            '() => window.__PP_GAME && window.__PP_VERSION', timeout=60000)
        await pg.wait_for_timeout(1600)   # precarga del arte (900 ms) + margen

        # ── 0 · versión + cartela 3D retirada ──
        ver = await pg.evaluate('() => window.__PP_VERSION')
        chk(ver == VER, f'versión {ver} = {VER}')
        r0 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          return { vieja: typeof g.showAjustesCartela,
                   chmp: typeof g.showChampCartela,
                   cvW: g.menuCanvas.width, cvH: g.menuCanvas.height };
        }""")
        chk(r0['vieja'] == 'undefined', 'cartela 3D de la fase 213 RETIRADA')
        chk(r0['chmp'] == 'function', 'cartela de campeonatos intacta (regresión)')
        chk(r0['cvW'] == 3696 and r0['cvH'] == 1400, 'lienzo virtual 3696×1400')

        # ── 1 · assets byte-exactos ──
        for n in ASSETS:
            esperado = (RAIZ / 'public/assets/ui/UI_Default/Ajustes' / n)
            r1 = await pg.evaluate("""async (n) => {
              const f = await fetch('assets/ui/UI_Default/Ajustes/' + n);
              return { s: f.status, b: (await f.arrayBuffer()).byteLength };
            }""", n)
            chk(r1['s'] == 200 and r1['b'] == esperado.stat().st_size,
                f'{n} servido ({r1["s"]}, {r1["b"]} B)')

        # ── 2 · sesión XR falsa + menú en la página opts ──
        st = await pg.evaluate("""async () => {
          const g = window.__PP_GAME;
          document.querySelectorAll('#overlay > div').forEach((d) => d.remove());
          const gl = g.renderer.getContext();
          gl.makeXRCompatible = () => Promise.resolve();
          g.renderer.xr.enabled = true;
          const ses = window.__ppFakeXR.crear(gl, { blend: 'alpha-blend' });
          window.__ppXRSession = ses;
          await g.renderer.xr.setSession(ses);
          return g.renderer.xr.isPresenting;
        }""")
        chk(st is True, 'sesión XR falsa presentando')
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          window.__ppFakeXR.mando(0, -0.9, 0.85);   // izq: fuera del arco
          window.__ppFakeXR.mando(1, 0.9, 0.85);    // der: fuera hasta apuntar
          if (!g.menuOpen) g.toggleMenu();          // abre (ancla + drawMenu)
          g.menuPage = 'opts';
          g.drawMenu();
        }""")
        await pg.wait_for_timeout(1300)   # settle de la entrada (cascada+rebote)
        r2 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const rs = g.menuRects.map((r) => ({ id: r.id, x: r.x, y: r.y,
            w: r.w, h: r.h }));
          return { modo: g._uiModo('Ajustes'), rects: rs };
        }""")
        chk(r2['modo'] is True, 'cartela AJUSTES completa (_uiModo true)')
        ids = [r['id'] for r in r2['rects']]
        chk(ids[:6] == IDS, f'ids de las 6 barras exactos: {ids[:6]}')
        chk(ids[6:] == ['page:main'], f'Volver → page:main: {ids[6:]}')
        barras = r2['rects'][:6]
        chk(all(b2['w'] == 1240 and b2['h'] == 150 for b2 in barras),
            'barras 1240×150 (arte del sprite intacto)')
        chk(all(barras[i + 1]['y'] - barras[i]['y'] == 210 for i in range(5)),
            'pitch vertical 210 · filas 170→1220')
        vol = r2['rects'][6]
        chk(vol['y'] == 28 and 280 <= vol['w'] <= 320 and vol['h'] == 128,
            f'Volver de SIEMPRE a y 28, arte 300×128 (w {vol["w"]})')

        # ── 3 · LIENZO pintado: barras + rótulos + Volver ──
        r3 = await pg.evaluate("""(rects) => {
          const cv = window.__PP_GAME.menuCanvas;
          const c = cv.getContext('2d');
          const px = (x, y) => Array.from(c.getImageData(x, y, 1, 1).data);
          const blancos = (x0, y0, w, h) => {
            const d = c.getImageData(x0, y0, w, h).data;
            let n = 0;
            for (let i = 0; i < d.length; i += 4)
              if (d[i] > 235 && d[i + 1] > 235 && d[i + 2] > 235) n++;
            return n;
          };
          const b0 = rects[0], vol = rects[6];
          const disco0 = px(Math.round(b0.x + 76), Math.round(b0.y + 74));
          const borde = px(Math.round(b0.x + 620), Math.round(b0.y + 4));
          return { disco0, borde,
            blancos: blancos(b0.x + 470, b0.y + 45, 460, 60),
            volverVivo: px(Math.round(vol.x + 60), Math.round(vol.y + 64)) };
        }""", r2['rects'])
        chk(r3['disco0'][3] > 200 and r3['disco0'][2] > r3['disco0'][0],
            'disco del icono azul pintado (arte del sprite)')
        chk(r3['blancos'] > 30,
            f'rótulo blanco T("cat_juego") horneado ({r3["blancos"]} px)')
        chk(r3['volverVivo'][3] > 200, 'art del Volver pintado en la cartela')
        await captura(pg, 'ajus2_canvas_opts.png')

        # ── 4 · XR REAL: hover SUENA + icono DORADO sólo en la apuntada ──
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          window.__spy = [];
          const orig = g.audio.playOsc.bind(g.audio);
          g.audio.playOsc = (...a) => { window.__spy.push(a); return orig(...a); };
        }""")

        async def apunta(idx, espera=500):
            await pg.evaluate("""(idx) => {
              const g = window.__PP_GAME;
              g.scene.updateMatrixWorld(true);
              const pal = g._menuPanelas.find((m) => m.userData &&
                m.userData.panela && m.userData.panela.id === 'C');
              const pd = pal.userData.panela;
              const r = g.menuRects[idx];
              // barras: centro del disco (x+76, y+74) · Volver: su centro
              const lx = (idx === 6) ? r.x + 150 : r.x + 76;
              const ly = (idx === 6) ? r.y + 64 : r.y + 74;
              const u = (lx - pd.x) / pd.w;
              const v = 1 - (ly / 1400);
              // sin global THREE en la página: el Vector3 se toma prestado
              // del propio pal.position (clone() → set → localToWorld)
              const v3 = pal.position.clone();
              v3.set((u - 0.5) * pd.anchoM, (v - 0.5) * pd.altoM, 0.004);
              const tgt = pal.localToWorld(v3);
              const org = g.rays[1].getWorldPosition(tgt.clone());
              const d = tgt.sub(org).normalize();
              window.__ppFakeXR.mando(1, Math.atan2(-d.x, -d.z),
                Math.asin(Math.max(-0.99, Math.min(0.99, d.y))));
            }""", idx)
            await pg.wait_for_timeout(espera)

        async def apunta_seguro(idx):
            # 2 intentos con re-mira (por si el rayo cae antes del settle)
            for _ in range(2):
                await apunta(idx, espera=350)
                hv2 = await pg.evaluate(
                    "() => window.__PP_GAME.menuHover[1]")
                if hv2 == idx:
                    await pg.wait_for_timeout(250)
                    return
            await apunta(idx, espera=350)

        async def dorado(idx):
            return await pg.evaluate("""(idx) => {
              const g = window.__PP_GAME;
              const c = g.menuCanvas.getContext('2d');
              const r = g.menuRects[idx];
              const d = c.getImageData(Math.round(r.x + 76),
                Math.round(r.y + 74), 1, 1).data;
              return [d[0], d[1], d[2], d[3]];
            }""", idx)

        await apunta_seguro(0)
        h0 = await pg.evaluate("() => window.__PP_GAME.menuHover.slice()")
        chk(h0[1] == 0, f'rayo XR apunta la barra 1 (menuHover {h0})')
        d0 = await dorado(0)
        d1 = await dorado(1)
        chk(d0[0] > d0[2] + 25, f'icono barra 1 DORADO al hover ({d0})')
        chk(d1[2] > d1[0] + 10, f'icono barra 2 sigue AZUL ({d1})')
        spy = await pg.evaluate("""() => window.__spy.filter((a) =>
          a[0] === 1180 && a[1] === 1420 && a[2] === 0.045 &&
          a[3] === 'sine' && a[4] === 0.075)""")
        chk(len(spy) >= 1,
            f'SONIDO AL PASAR POR ENCIMA (playOsc 1180→1420 ×{len(spy)})')
        await captura(pg, 'ajus2_canvas_hover1.png')

        await apunta_seguro(2)
        h2 = await pg.evaluate("() => window.__PP_GAME.menuHover.slice()")
        chk(h2[1] == 2, f'el rayo cambia solo a la barra 3 ({h2})')
        d2 = await dorado(2)
        d0b = await dorado(0)
        chk(d2[0] > d2[2] + 25, 'icono barra 3 DORADO (máscara del dueño)')
        chk(d0b[2] > d0b[0] + 10, 'barra 1 vuelve al azul al apartar el rayo')
        spy2 = await pg.evaluate("""() => window.__spy.filter((a) =>
          a[0] === 1180 && a[1] === 1420 && a[2] === 0.045 &&
          a[3] === 'sine' && a[4] === 0.075)""")
        chk(len(spy2) >= 2,
            f'el hover vuelve a sonar en la barra 3 (×{len(spy2)})')

        # ── 5 · GATILLO: la barra abre SU página legada ──
        await pg.evaluate("() => window.__ppFakeXR.disparaSelect()")
        await pg.wait_for_timeout(400)
        pag = await pg.evaluate("() => window.__PP_GAME.menuPage")
        chk(pag == 'optsSonido',
            f'gatillo sobre SONIDO → página legada optsSonido ({pag})')

        # ── 6 · Volver → page:main · B cierra el menú ──
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g.menuPage = 'opts';
          g.drawMenu();
        }""")
        await apunta_seguro(6)
        hv = await pg.evaluate("() => window.__PP_GAME.menuHover.slice()")
        chk(hv[1] == 6, f'rayo sobre el Volver ({hv})')
        await pg.evaluate("() => window.__ppFakeXR.disparaSelect()")
        await pg.wait_for_timeout(400)
        pag2 = await pg.evaluate("() => window.__PP_GAME.menuPage")
        chk(pag2 == 'main', f'Volver → Cartela Principal ({pag2})')
        await pg.evaluate("() => window.__PP_GAME.toggleMenu()")
        ab = await pg.evaluate("() => window.__PP_GAME.menuOpen")
        chk(ab is False, 'B/toggleMenu cierra el menú (pacto normal de página)')

        # ── 7 · fallback progresivo: sin el arte → rejilla legada ──
        leg = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const clave = 'assets/ui/UI_Default/' + 'Ajustes/btn_juego';
          const guardado = g._uiCv[clave];
          g._uiCv[clave] = null;
          g._uiModoVals['Ajustes'] = null;
          g.menuOpen = true; g.menuPage = 'opts'; g.drawMenu();
          const ids = g.menuRects.map((r) => r.id);
          // discriminador estructural: la rejilla legada pinta CONCHA
          // (page:main delante) y las mismas ids page:opts* — la cartela
          // empieza DIRECTO por la primera barra
          const legado = ids[0] === 'page:main' &&
            ids.filter((i) => i.indexOf('page:opts') === 0).length >= 6;
          const cartela = ids[0] === 'page:optsJuego';
          g._uiCv[clave] = guardado;          // restaura
          g._uiModoVals['Ajustes'] = null;
          g.drawMenu();
          return { legado, cartela, n: ids.length };
        }""")
        chk(leg['legado'] and not leg['cartela'],
            f'sin arte → rejilla legada ({leg["n"]} rects, ids opts*)')

        chk(not errores, '0 pageerrors · ' +
            (str(errores[:3]) if errores else 'limpio'))

    print()
    if fallos:
        print(f'AJUS2 fase 214 · {len(fallos)} fallos:')
        for f2 in fallos:
            print('  ✗ ' + f2)
        sys.exit(1)
    print('PASS — cartela de Ajustes = la del apartado JUGAR, arte del dueño '
          'encima, hover con sonido y máscara dorada, fallback legado intacto.')


if __name__ == '__main__':
    asyncio.run(main())
