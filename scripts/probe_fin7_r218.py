#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""FIN7 · fase 218 · sonda de LA CARTELA ENMARCADA del fin de partida
(mockup correcto.png del dueño: «un fondo de cartela enmarcando tanto los
diseños como los botones y el marcador … con el resumen y los nombres y
banderas de los dos jugadores»).

Camino REAL (como probe_fin_maquina): partido contra la CPU a bestOf 3 →
over → _finAbre. AFIRMACIONES nuevas sobre el LIENZO 1024² del banner:
  · fondo cartela #00062e + borde #55acff (muestreo de píxeles)
  · BARRA DEL MARCADOR 682..785 con borde claro y contenido blanco
    (nombres + marcador), banderas ES pintadas (perfil pais=ES)
  · RESUMEN +monedas/+XP como texto (fila y 850..880 con blancos)
  · los 3 rects de botones en la fila baja nueva (y 930, x0 25)
  · EL MARCADOR DE MESA SE OCULTA con el panel abierto y VUELVE al cerrar
  · ESTADÍSTICAS → cartela enmarcada sobre el mismo lienzo · VOLVER → panel
Salidas: scripts/probe_out/fin7_*.png + resumen PASS/FAIL."""
import asyncio
import base64
import functools
import http.server
import io
import socketserver
import threading
from pathlib import Path

from PIL import Image

RAIZ = Path(__file__).resolve().parent.parent
SAL = RAIZ / 'scripts' / 'probe_out'
SAL.mkdir(exist_ok=True)
PUERTO = 3019


def sirve():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler,
                                directory=str(RAIZ / 'public'))
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(('127.0.0.1', PUERTO), handler) as httpd:
        httpd.serve_forever()


async def lienzo(pg):
    b64 = await pg.evaluate(
        "() => window.__PP_GAME.fanfareBanner.canvas.toDataURL('image/png')")
    return Image.open(io.BytesIO(
        base64.b64decode(b64.split(',', 1)[1]))).convert('RGB')


def punto(im, x, y):
    return im.getpixel((x, y))


def hay_blancos(im, x0, y0, x1, y1, paso=2, umbral=215):
    n = 0
    for y in range(y0, y1, paso):
        for x in range(x0, x1, paso):
            r, g, b = im.getpixel((x, y))
            if r > umbral and g > umbral and b > umbral:
                n += 1
    return n


async def main():
    hilo = threading.Thread(target=sirve, daemon=True)
    hilo.start()
    import socket as _s
    import time as _t
    for _ in range(30):
        try:
            _s.create_connection(('127.0.0.1', PUERTO), 0.3).close()
            break
        except OSError:
            _t.sleep(0.2)
    from playwright.async_api import async_playwright
    res = {'errores': []}
    fallos = []

    def afirmar(nombre, cond, detalle=''):
        res[nombre] = 'PASS' if cond else f'FAIL {detalle}'
        if not cond:
            fallos.append(nombre)

    async with async_playwright() as p:
        b = await p.chromium.launch(args=[
            '--enable-unsafe-swiftshader',
            '--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width': 1280, 'height': 800})
        pg.on('pageerror', lambda e: res['errores'].append(str(e)[:220]))
        await pg.add_init_script("localStorage.setItem('pp_lang','es');"
            "localStorage.setItem('pp_perfil_v1','{\"pais\":\"ES\"}');"
            "localStorage.setItem('pp_player_name','Xavier');")
        await pg.goto(f'http://127.0.0.1:{PUERTO}/game.html',
                      wait_until='domcontentloaded')
        await pg.wait_for_function(
            '() => window.__PP_GAME && window.__PP_VERSION', timeout=60000)
        await pg.wait_for_timeout(2000)
        res['version'] = await pg.evaluate('() => window.__PP_VERSION')

        # ── 1 · arranque del partido máquina (camino de la revancha local)
        r1 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          window.__pp2DPlay = true;
          if (g.inHall) { try { g.exitHall(); } catch (e) { /* */ } }
          try { g.closeMenu(); } catch (e) { /* */ }
          g.mode = 'match';
          g.rules.mode = 'match';
          g.rules.startMatch('match');
          g.rules.bestOf = 3;
          g.resetToss();
          return { ok: true, state: g.rules.state };
        }""")
        afirmar('arranque', r1.get('ok'), str(r1))
        await pg.wait_for_timeout(1200)

        # ── 2 · dos juegos para la CPU → serieAcabada → 'over' → panel
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g.rules.scorePlayer = 3; g.rules.scoreAi = 10;
          g.rules.applyPoint('ai', 'out');
        }""")
        await pg.wait_for_timeout(500)
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          for (let i = 0; i < 6; i++) {
            g.processIntents(g.rules.update(0.5));
          }
        }""")
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g.rules.scorePlayer = 3; g.rules.scoreAi = 10;
          g.rules.applyPoint('ai', 'out');
        }""")
        await pg.wait_for_timeout(500)
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          for (let i = 0; i < 6; i++) {
            g.processIntents(g.rules.update(0.5));
          }
        }""")
        # aceleración honesta: el MISMO _finVigila a dt de máquina
        await pg.evaluate("() => { const g = window.__PP_GAME;"
                          " for (let i = 0; i < 6; i++) g._finVigila(0.5); }")
        await pg.wait_for_timeout(900)
        rfin = await pg.evaluate("""() => {
          const g = window.__PP_GAME, fb = g.fanfareBanner;
          const ids = (fb.rects || []).map(r => r.id);
          return { state: g.rules.state, modo: fb.mode,
            vis: !!fb.group.visible, abierta: !!g.menuOpen,
            est: ids.includes('fin:est'), menu: ids.includes('fin:menu'),
            sig: ids.includes('fin:sig'),
            sbVisible: !!(g.scoreboardGroup && g.scoreboardGroup.visible),
            sbFlag: !!g._sbOcultoFin,
            datos: g._finDatos ? { win: g._finDatos.win,
              sp: g._finDatos.sp, sa: g._finDatos.sa,
              mon: g._finDatos.mon, xp: g._finDatos.xp,
              pNombre: g._finDatos.pNombre, rNombre: g._finDatos.rNombre,
              pPais: g._finDatos.pPais } : null };
        }""")
        res['panel'] = rfin
        afirmar('over_y_panel', rfin.get('state') == 'over' and
                rfin.get('modo') == 'panel' and rfin.get('vis') and
                not rfin.get('abierta'), str(rfin))
        afirmar('rects_3_botones',
                rfin.get('est') and rfin.get('menu') and rfin.get('sig'))
        afirmar('marcador_mesa_oculto',
                rfin.get('sbVisible') is False and rfin.get('sbFlag') is True,
                str(rfin))

        # ── 3 · píxeles del LIENZO: fondo cartela + borde + barra + textos
        im = await lienzo(pg)
        im.save(SAL / 'fin7_banner_panel.png')
        await pg.screenshot(path=str(SAL / 'fin7_escena.png'))
        borde_top = punto(im, 512, 3)
        borde_ok = (borde_top[2] > 200 and borde_top[1] > 120 and
                    borde_top[0] < 140)
        afirmar('borde_cartela', borde_ok, f'px(512,3)={borde_top}')
        fondo = punto(im, 20, 870)
        fondo_ok = fondo[0] < 22 and fondo[2] < 70 and fondo[2] > 25
        afirmar('fondo_cartela', fondo_ok, f'px(20,870)={fondo}')
        barra_borde = None
        for yb in range(678, 688):
            pb = punto(im, 512, yb)
            if pb[2] > 150 and pb[1] > 70 and pb[2] > pb[1]:
                barra_borde = pb
                break
        afirmar('barra_borde', barra_borde is not None,
                f'escaneo y 678..687 sin trazo claro')
        n_score = hay_blancos(im, 400, 700, 630, 770)
        afirmar('marcador_texto', n_score > 30, f'blancos={n_score}')
        n_nombres = (hay_blancos(im, 190, 705, 420, 765) +
                     hay_blancos(im, 610, 705, 840, 765))
        afirmar('nombres_texto', n_nombres > 25, f'blancos={n_nombres}')
        n_premios = hay_blancos(im, 330, 845, 820, 885)
        afirmar('premios_texto', n_premios > 20, f'blancos={n_premios}')
        # bandera ES pintada a la izquierda de la barra (rojo/amarillo)
        rojo = 0
        for y in range(700, 765, 3):
            for x in range(90, 170, 3):
                r, g, b2 = im.getpixel((x, y))
                if r > 130 and g < 110 and b2 < 110:
                    rojo += 1
        afirmar('bandera_es', rojo > 8, f'rojos={rojo}')
        # rects en la fila nueva (x0 25 · y 930)
        rrect = await pg.evaluate("""() => {
          const rs = window.__PP_GAME.fanfareBanner.rects || [];
          const e = rs.find(r => r.id === 'fin:est') || {};
          return { x: e.x, y: e.y, w: e.w, h: e.h, n: rs.length };
        }""")
        afirmar('rects_fila_nueva',
                rrect.get('y') == 927 and rrect.get('x') == 20 and
                rrect.get('w') == 322, str(rrect))

        # ── 4 · ESTADÍSTICAS → cartela enmarcada · VOLVER → panel
        rst = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g.finBannerClick('fin:est', 0);
          return { modo: g.fanfareBanner.mode,
            volver: g.fanfareBanner.rects.some(r => r.id === 'fin:volver'),
            sbVisible: !!(g.scoreboardGroup && g.scoreboardGroup.visible) };
        }""")
        afirmar('stats_abre', rst.get('modo') == 'stats' and
                rst.get('volver') and rst.get('sbVisible') is False,
                str(rst))
        # v3.10.18-BTN1 · espera HONESTA: filas_est.png va por demanda y su
        # onload repinta; con 1500 ms fijos la captura podía caer con las
        # píldoras provisionales (sin iconos) → 19/19 inestable
        await pg.wait_for_function(
            "() => { const g = window.__PP_GAME;"
            " return !!g._filasImg && g._filasImg.complete; }", timeout=15000)
        await pg.wait_for_timeout(700)    # margen del onload → repinta
        im2 = await lienzo(pg)
        im2.save(SAL / 'fin7_banner_stats.png')
        # la tarjeta de estadísticas lleva su propio fondo/borde
        # (cartFondo rgba(6,16,38) · borde rgba(73,144,232) lw 3 en el
        # borde izquierdo xC≈158) — trazo claro en x 155..162
        card = None
        for xc in range(152, 166):
            pc = punto(im2, xc, 500)
            if pc[2] > 140 and pc[1] > 70 and pc[2] > pc[1]:
                card = pc
                break
        afirmar('stats_cartela_borde', card is not None,
                'escaneo x 152..165 sin trazo claro')
        # los iconos circulares de las 5 franjas horneadas (filas_est.png)
        n_iconos = 0
        for yf in range(100, 560, 10):
            for xf in range(180, 300, 6):
                r, g2, b3 = im2.getpixel((xf, yf))
                if r + g2 + b3 > 240 and b3 > 70:
                    n_iconos += 1
        afirmar('stats_iconos_franjas', n_iconos > 40,
                f'píxeles de icono={n_iconos}')
        rv = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g.finBannerClick('fin:volver', 0);
          return { modo: g.fanfareBanner.mode };
        }""")
        afirmar('volver_panel', rv.get('modo') == 'panel', str(rv))

        # ── 5 · SIGUIENTE → revancha limpia · MARCADOR DE MESA DE VUELTA
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g.finBannerClick('fin:sig', 0);
        }""")
        await pg.wait_for_timeout(1200)
        rsig = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          return { state: g.rules.state,
            banner: g.fanfareBanner.group.visible ? 'visible' : 'oculto',
            sbVisible: !!(g.scoreboardGroup && g.scoreboardGroup.visible),
            sbFlag: !!g._sbOcultoFin };
        }""")
        res['tras_siguiente'] = rsig
        afirmar('siguiente_restaura_marcador',
                rsig.get('sbVisible') is True and
                rsig.get('sbFlag') is False and
                rsig.get('banner') == 'oculto', str(rsig))
        await b.close()

    print('\n═══ RESUMEN FIN7 · fase 218 ═══')
    for k, v in res.items():
        if k == 'errores':
            print(f'  {k}: {len(v)} pageerror(es)', v[:3])
        else:
            print(f'  · {k}: {v}')
    ok = (not fallos) and len(res['errores']) == 0
    print('RESULTADO:', 'PASS' if ok else f'FAIL {fallos}')
    return 0 if ok else 1


if __name__ == '__main__':
    raise SystemExit(asyncio.run(main()))
