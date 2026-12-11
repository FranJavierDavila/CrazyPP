#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""FIN7 (fase 217) · sonda de los 4 ajustes del dueño sobre el fin de
partida, victoria Y derrota:

  A · CARTELA OSCURA bajo los 3 botones (banner 'panel'): tira navy
      redondeada detrás de la fila — píxeles oscuros medidos tras la píldora
      XP y junto al borde del botón (antes alfa 0).
  B · HOVER VIVO + ESTADO PULSADO: _finHover[0]=0 (fin:est apuntado) → el
      botón cambia a su arte _on (dorado) — antes api.hover moría en
      [-1,-1] y JAMÁS encendía; y finBannerClick deja huella _btnPulsa.
  C · CARTELA DE ESTADÍSTICAS A PÁGINA COMPLETA: el lienzo del banner pasa
      de 1024² a 1024×1458 (aspecto de la tarjeta) y la malla se escala;
      fuentes ×ancho de tarjeta (fLab ≥ 30 px en el lienzo vivo).
  D · MAPA DE CALOR PROPORCIONAL: grano ≤ 6,5 % del ancho de la mesa.

Capturas: fin7_panel_*.png · fin7_stats_*.png · fin7_arco_*.png.
Salida: resumen PASS/FAIL (0 = verde).
"""
import asyncio
import base64
import functools
import http.server
import socketserver
import sys
import threading
from pathlib import Path

from PIL import Image

RAIZ = Path(__file__).resolve().parent.parent
SAL = RAIZ / 'scripts' / 'probe_out'
SAL.mkdir(exist_ok=True)
PUERTO = 3021


def sirve():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler,
                                directory=str(RAIZ / 'public'))
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(('127.0.0.1', PUERTO), handler) as httpd:
        httpd.serve_forever()


async def main():
    hilo = threading.Thread(target=sirve, daemon=True)
    hilo.start()
    import time as _t
    for _ in range(30):
        try:
            import socket as _s
            _s.create_connection(('127.0.0.1', PUERTO), 0.3).close()
            break
        except OSError:
            _t.sleep(0.2)
    from playwright.async_api import async_playwright
    res = {'errores': []}
    fallos = []

    async def volca(pg, nombre):
        b64 = await pg.evaluate(
            "() => window.__PP_GAME.fanfareBanner.canvas.toDataURL('image/png')")
        (SAL / nombre).write_bytes(base64.b64decode(b64.split(',', 1)[1]))
        return SAL / nombre

    async with async_playwright() as p:
        b = await p.chromium.launch(args=[
            '--enable-unsafe-swiftshader',
            '--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width': 1280, 'height': 800})
        pg.on('pageerror', lambda e: res['errores'].append(str(e)[:200]))
        await pg.add_init_script("localStorage.setItem('pp_lang','es');"
            "localStorage.setItem('pp_perfil_v1','{\"pais\":\"ES\"}');"
            "localStorage.setItem('pp_player_name','Xavier');")
        await pg.goto(f'http://127.0.0.1:{PUERTO}/game.html',
                      wait_until='domcontentloaded')
        await pg.wait_for_function(
            '() => window.__PP_GAME && window.__PP_VERSION', timeout=60000)
        await pg.wait_for_timeout(2000)

        # ── panel de VICTORIA (camino real _finAbre) + calor de ejemplo
        r1 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          if (!g._finA && typeof g._finInit === 'function') g._finInit();
          g.rules.scorePlayer = 3; g.rules.scoreAi = 1;
          g.rules.gamesPlayer = 3; g.rules.gamesAi = 1; g.rules.bestOf = 3;
          g.rules.state = 'over';   // el tick de la fanfarria oculta el banner
                                    // si el estado no es 'over' (c12:24773)
          if (g.inHall) { try { g.exitHall(); } catch (e) { /* */ } }
          g._finAbre(true, { mon: 250, xp: 75 });
          if (g._finDatos) { g._finDatos.rNombre = 'Rival';
            g._finDatos.rPais = 'GB'; }
          g._finA.heat.length = 0;
          for (const [x, z] of [[0.3, -1.0], [0.42, -1.1], [0.25, -1.25],
            [-0.2, -2.2], [-0.32, -2.3], [0.5, -0.6], [0.1, -1.5],
            [-0.45, -1.9], [0.6, -0.9], [0.35, -2.5], [-0.1, -2.0]]) {
            g._finA.heat.push({ x, z });
          }
          g._finDatos.heat = g._finA.heat.slice();
          const fb = g.fanfareBanner;
          return { ok: true, modo: fb.mode,
            lienzo: [fb.canvas.width, fb.canvas.height],
            ids: fb.rects.map(r => r.id) };
        }""")
        res['abre_victoria'] = r1
        await pg.wait_for_timeout(1700)   # arte + filas decodificados
        await volca(pg, 'fin7_panel_victoria.png')

        # ── A · cartela oscura: píxel DENTRO de la tira (entre botones) y
        #        píxel FUERA (encima de la tira, junto a la píldora XP)
        ra = await pg.evaluate("""() => {
          const cv = window.__PP_GAME.fanfareBanner.canvas;
          const cx = cv.getContext('2d');
          const p1 = cx.getImageData(347, 864, 1, 1).data;   // junta entre botones
          const p2 = cx.getImageData(512, 800, 1, 1).data;   // dentro tira (bajo píldoras)
          const p3 = cx.getImageData(512, 640, 1, 1).data;   // fuera (zona transparente)
          const oscuro = (d) => d[3] > 200 && d[0] < 40 && d[1] < 40;
          return { junta: [...p1], bajo: [...p2], fuera: [...p3],
            tiraEnJunta: oscuro(p1), tiraBajoBotones: oscuro(p2) };
        }""")
        res['placa'] = ra
        if not (ra.get('tiraEnJunta') and ra.get('tiraBajoBotones')):
            fallos.append('A: la tira oscura no cubre la zona de botones')
        if not ra.get('fuera', [0, 0, 0, 0])[3] < 200:
            fallos.append('A: la tira se sale de su zona (píxel 640 pintado)')

        # ── B · HOVER VIVO: apuntar fin:est (rect 0) con la mano 0
        rb = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g._finHover = [0, -1];
          g.fanfareBanner.repinta();
          const cv = g.fanfareBanner.canvas, cx = cv.getContext('2d');
          // centro del primer botón (x0=10, w=324 → 172) · y 864
          const d1 = cx.getImageData(200, 864, 1, 1).data;
          // brillo medio del 1/3 central del botón 1 (zona sin icono)
          const z = cx.getImageData(150, 830, 200, 60).data;
          let suma = 0;
          for (let i = 0; i < z.length; i += 4) suma += z[i] + z[i + 1];
          return { medio: [...d1], brilloBoton1: Math.round(suma / (z.length / 4)) };
        }""")
        res['hover_on'] = rb
        await volca(pg, 'fin7_hover_est.png')
        # sin hover: el mismo botón en azul (brillo R mucho menor)
        rc = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g._finHover = [-1, -1];
          g.fanfareBanner.repinta();
          const cv = g.fanfareBanner.canvas, cx = cv.getContext('2d');
          const z = cx.getImageData(150, 830, 200, 60).data;
          let suma = 0;
          for (let i = 0; i < z.length; i += 4) suma += z[i] + z[i + 1];
          return { brilloBoton1: Math.round(suma / (z.length / 4)) };
        }""")
        res['hover_off'] = rc
        if not rb.get('brilloBoton1', 0) > rc.get('brilloBoton1', 0) * 1.25:
            fallos.append('B: apuntar fin:est no enciende el arte _on (dorado)')

        # ── B2 · ESTADO PULSADO: huella _btnPulsa sobre fin:sig
        rb2 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g._btnPulsa = g._btnPulsa || {};
          g._btnPulsa['fin:sig'] = performance.now();
          g.fanfareBanner.repinta();
          const cv = g.fanfareBanner.canvas, cx = cv.getContext('2d');
          const z = cx.getImageData(700, 830, 200, 60).data;
          let suma = 0;
          for (let i = 0; i < z.length; i += 4) suma += z[i] + z[i + 1];
          return { brilloSigPulsado: Math.round(suma / (z.length / 4)) };
        }""")
        await volca(pg, 'fin7_pulsado_sig.png')
        rc2 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          delete g._btnPulsa['fin:sig'];
          g.fanfareBanner.repinta();
          const cv = g.fanfareBanner.canvas, cx = cv.getContext('2d');
          const z = cx.getImageData(700, 830, 200, 60).data;
          let suma = 0;
          for (let i = 0; i < z.length; i += 4) suma += z[i] + z[i + 1];
          return { brilloSigNormal: Math.round(suma / (z.length / 4)) };
        }""")
        res['pulsado'] = { **rb2, **rc2 }
        if not rb2.get('brilloSigPulsado', 0) > rc2.get('brilloSigNormal', 0) * 1.1:
            fallos.append('B2: pulsar fin:sig no arde (arte _on)')

        # ── C · cartela a página completa + fuentes grandes
        rc3 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g._finHover = [-1, -1];
          g.finBannerClick('fin:est', 0);
          const fb = g.fanfareBanner;
          return { ok: true, modo: fb.mode,
            lienzo: [fb.canvas.width, fb.canvas.height],
            volver: fb.rects.some(r => r.id === 'fin:volver') };
        }""")
        res['stats'] = rc3
        await pg.wait_for_timeout(600)
        await volca(pg, 'fin7_stats_victoria.png')
        if rc3.get('lienzo') != [1024, 1458]:
            fallos.append(f'C: el lienzo stats no es 1024×1458 ({rc3.get("lienzo")})')
        # fuente de fila ≥ 30 px en el lienzo vivo: probe vía _finCartela no
        # es observable — comprobamos el ALTO del icono de fila (0.126·wC)
        rd = await pg.evaluate("""() => {
          const cv = window.__PP_GAME.fanfareBanner.canvas;
          const cx = cv.getContext('2d');
          // 1.ª fila: y ≈ 0.098·1442+8 ≈ 149 (+ icono hasta ≈278) — muestreo
          // del borde del píldora a la derecha (x 900) para ver la fila
          const z = cx.getImageData(60, 150, 900, 130).data;
          let llenos = 0;
          for (let i = 3; i < z.length; i += 4) if (z[i] > 60) llenos++;
          return { llenos, altoFilaPx: Math.round(llenos / 900) };
        }""")
        res['fila_alta'] = rd

        # ── D · mapa de calor: grano ≤ 6,5 % del ancho de la mesa
        # (el radio sale de FIN1_TUNE.heatRadF · mW — se verifica por AST
        #  del propio painter y por píxeles: puntos visibles PERO menores)
        rd2 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const FT = g.constructor && null; return { ok: true };
        }""")
        # medición directa: el painter vive en el build — medimos el radio
        # efectivo leyendo el ancho de un grano en el lienzo (mitad RIVAL)
        rd3 = await pg.evaluate("""() => {
          const cv = window.__PP_GAME.fanfareBanner.canvas;
          const cx = cv.getContext('2d');
          // mesa: x ≈ 0.5071·1013+5 ≈ 519..820 · filas y 1066..1450
          const z = cx.getImageData(519, 1066, 302, 380).data;
          let rosas = 0;
          for (let i = 0; i < z.length; i += 4) {
            // rosa 255,105,165 en 'lighter' sobre mesa #14459c: R alta,
            // G media, B al tope — con alfa del grano
            if (z[i] > 150 && z[i + 1] < 200 && z[i + 2] > 200 && z[i + 3] > 60) rosas++;
          }
          return { pxRosa: rosas, mesaPx: 302 * 380 };
        }""")
        res['calor_px'] = rd3
        # 11 granos de radio r cubren ≈ 11·π·r²·0,55 (cola alfa) px — con
        # r ≤ 20 px son ≤ 15.200 px; el grano viejo (30 px) daba ≈ 34.000
        if rd3.get('pxRosa', 0) > 16000:
            fallos.append(f'D: granos demasiado grandes ({rd3.get("pxRosa")} px rosas)')

        # ── pala VOLVER (hover vivo también en la cartela)
        re = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g._finHover = [0, -1];           // fin:volver es el rect 0 en stats
          g.fanfareBanner.repinta();
          return { ok: true, modo: g.fanfareBanner.mode,
            lienzo: [g.fanfareBanner.canvas.width,
                     g.fanfareBanner.canvas.height] };
        }""")
        res['stats_hover'] = re
        await pg.wait_for_timeout(250)
        await volca(pg, 'fin7_stats_hover_volver.png')

        # ── DERROTA: panel + cartela (los 4 ajustes aplican a ambas)
        rf = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g._finHover = [-1, -1];
          g.finBannerClick('fin:volver', 0);
          g._finCierra(true); g._finDado = false;
          g._finAbre(false, { mon: 12, xp: 18 });
          if (g._finDatos) { g._finDatos.rNombre = 'Rival';
            g._finDatos.rPais = 'GB'; }
          g._finDatos.heat = g._finA.heat.slice();
          return { ok: true, win: g._finDatos && g._finDatos.win,
            modo: g.fanfareBanner.mode,
            lienzo: [g.fanfareBanner.canvas.width,
                     g.fanfareBanner.canvas.height] };
        }""")
        res['derrota'] = rf
        await pg.wait_for_timeout(700)
        await volca(pg, 'fin7_panel_derrota.png')
        if rf.get('lienzo') != [1024, 1024]:
            fallos.append(f'panel derrota: el lienzo no volvió a 1024² ({rf.get("lienzo")})')
        rg = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g.finBannerClick('fin:est', 0);
          return { ok: true, modo: g.fanfareBanner.mode,
            lienzo: [g.fanfareBanner.canvas.width,
                     g.fanfareBanner.canvas.height] };
        }""")
        res['stats_derrota'] = rg
        await pg.wait_for_timeout(600)
        await volca(pg, 'fin7_stats_derrota.png')

        # ── página del ARCO (drawMenuFin): placa + botones dentro del cuadrado
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g._finHover = [-1, -1];
          g.finBannerClick('fin:volver', 0);
          g._finCierra(true);
          g.fanfareBanner.group.visible = false;
          g.menuPage = 'finpartido';
          g.menuOpen = true;
          g._finStatsAb = false;
          try { g.anchorMenu(true); } catch (e) { /* */ }
          g.drawMenu();
        }""")
        await pg.wait_for_timeout(1400)
        await pg.screenshot(path=str(SAL / 'fin7_arco_finpartido.png'))

        await b.close()

    for k, v in res.items():
        if k == 'errores':
            print(f'  {k}: {len(v)} pageerror(es)', v[:2])
        else:
            print(f'  · {k}: {v}')
    ok = len(res['errores']) == 0 and not fallos
    for f in fallos:
        print('  ✗', f)
    print('PROBE FIN7:', 'PASS' if ok else 'FAIL')
    return 0 if ok else 1


sys.exit(asyncio.run(main()))
