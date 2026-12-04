#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""BTN1 · fase 219 · sonda de ESTADOS DE LOS BOTONES del fin + CARTELA DE
ESTADÍSTICAS re-maquetada (informe del dueño: «los botones de volver y los
tres botones inferiores no cambian de estado al seleccionarlos · la cartela
de estadísticas sigue mal, muy apelotonada, hacer algo más grande y ojo que
el diseño está montando sobre el botón volver»).

Camino REAL (como probe_fin7_r218): partido contra la CPU a bestOf 3 → over
→ _finAbre. AFIRMACIONES nuevas sobre el LIENZO 1024² del banner:
  · HOVER de los 3 botones: con g._finHover=[idx,-1] + repinta() el arte del
    botón pasa de AZUL (normal) a NARANJA (_on) — canal r > b
  · volver en modo panel → stats: la pala también responde al apuntado
    (arte volverOn naranja) y VUELVE a azul al quitar el hover
  · SIN SOLAPE: el rect 'fin:volver' (y+h) queda POR ENCIMA del anillo de la
    1.ª fila (primer renglón cian bajo el volver ≥ +5 px de hueco)
  · MÁS GRANDE: mesh.scale ×1,3 SOLO en modo stats (y ×1 en panel/fanf)
  · re-maquetación: título en el renglón de la pala, 5 filas sin pisarse
    (hueco real entre anillos), píldora «Zonas» y mesa dentro de la tarjeta
Salidas: scripts/probe_out/btn1_*.png + resumen PASS/FAIL."""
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
PUERTO = 3119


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


def hay_blancos(im, x0, y0, x1, y1, paso=2, umbral=215):
    n = 0
    for y in range(y0, y1, paso):
        for x in range(x0, x1, paso):
            r, g, b = im.getpixel((x, y))
            if r > umbral and g > umbral and b > umbral:
                n += 1
    return n


def primer_cian(im, x0, x1, y0, y1):
    """Primer renglón con anillo cian de icono (≥4 px azul brillante)."""
    for y in range(y0, y1):
        n = 0
        for x in range(x0, x1, 2):
            r, g, b = im.getpixel((x, y))
            if b > 150 and g > 110 and b - r > 50:
                n += 1
                if n >= 4:
                    return y
    return None


def parche(im, fx, fy, rect):
    """Color medio de un parche del ARTE del botón (evita rótulo y rim):
    (fx,fy) en fracciones del arte 512×128 mapeado al rect dibujado."""
    px = int(rect['x'] + 5 + (rect['w'] - 10) * fx)
    py = int(rect['y'] + 3 + (rect['h'] - 6) * fy)
    rs = gs = bs = n = 0
    for yy in range(py - 3, py + 4):
        for xx in range(px - 5, px + 6):
            r, g, b = im.getpixel((xx, yy))
            rs += r; gs += g; bs += b; n += 1
    return (rs / n, gs / n, bs / n)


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
        await pg.wait_for_timeout(2500)
        res['version'] = await pg.evaluate('() => window.__PP_VERSION')
        afirmar('version_btn1', res['version'] == '3.10.19-SETF1',
                res['version'])

        # ── 1 · partido máquina bestOf 3 → over → panel del fin
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          window.__pp2DPlay = true;
          if (g.inHall) { try { g.exitHall(); } catch (e) { /* */ } }
          try { g.closeMenu(); } catch (e) { /* */ }
          g.mode = 'match';
          g.rules.mode = 'match';
          g.rules.startMatch('match');
          g.rules.bestOf = 3;
          g.resetToss();
        }""")
        await pg.wait_for_timeout(1200)
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g.rules.scorePlayer = 3; g.rules.scoreAi = 10;
          g.rules.applyPoint('ai', 'out');
        }""")
        await pg.wait_for_timeout(400)
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          for (let i = 0; i < 6; i++) g.processIntents(g.rules.update(0.5));
        }""")
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g.rules.scorePlayer = 3; g.rules.scoreAi = 10;
          g.rules.applyPoint('ai', 'out');
        }""")
        await pg.wait_for_timeout(400)
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          for (let i = 0; i < 6; i++) g.processIntents(g.rules.update(0.5));
        }""")
        await pg.evaluate(
            "() => { const g = window.__PP_GAME;"
            " for (let i = 0; i < 6; i++) g._finVigila(0.5); }")
        await pg.wait_for_timeout(900)
        rfin = await pg.evaluate("""() => {
          const g = window.__PP_GAME, fb = g.fanfareBanner;
          const ids = (fb.rects || []).map(r => r.id);
          return { state: g.rules.state, modo: fb.mode,
            vis: !!fb.group.visible,
            est: ids.includes('fin:est'), menu: ids.includes('fin:menu'),
            sig: ids.includes('fin:sig'),
            scale: fb.mesh.scale.x };
        }""")
        afirmar('over_y_panel', rfin.get('state') == 'over' and
                rfin.get('modo') == 'panel' and rfin.get('vis'), str(rfin))
        afirmar('scale_panel_1', rfin.get('scale') == 1, str(rfin.get('scale')))

        # ── 2 · HOVER de los 3 botones: azul → naranja (arte _on) y vuelta
        # muestreo del CUERPO del arte en (0.32, 0.20) — lejos del rótulo
        # blanco y del rim; medidas del arte: azul (11,105,176) · naranja
        # (187,105,10) · siguiente normal (181,82,2) · siguiente _on g+23
        im = await lienzo(pg)
        im.save(SAL / 'btn1_panel_normal.png')
        rects_h = await pg.evaluate("""() => {
          const rs = window.__PP_GAME.fanfareBanner.rects || [];
          return rs.filter(r => r.id === 'fin:est' || r.id === 'fin:menu' ||
            r.id === 'fin:sig')
            .map(r => ({ id: r.id, x: r.x, y: r.y, w: r.w, h: r.h }));
        }""")
        azul_ok = True
        detalle_h = []
        for rh in rects_h:
            m = parche(im, 0.32, 0.20, rh)
            detalle_h.append(f"{rh['id']}=({m[0]:.0f},{m[1]:.0f},{m[2]:.0f})")
            if rh['id'] == 'fin:sig':
                # Siguiente Juego: NARANJA OSCURO en reposo (mockup FIN2)
                if not (m[0] > m[2] + 60 and m[1] < 100):
                    azul_ok = False
            elif not (m[2] > m[0] + 60):   # est/menu azul normal
                azul_ok = False
        afirmar('botones_reposo_ok', azul_ok, ' · '.join(detalle_h))

        # hover por mando 0 sobre CADA botón → repinta → naranja (r > b)
        naranja_ok = True
        detalle_n = []
        for i, rh in enumerate(rects_h):
            await pg.evaluate("""(idx) => {
              const g = window.__PP_GAME;
              g._finHover = [idx, -1];
              g.fanfareBanner.repinta();
            }""", i)
            imH = await lienzo(pg)
            m = parche(imH, 0.32, 0.20, rh)
            detalle_n.append(f"{rh['id']}=({m[0]:.0f},{m[1]:.0f},{m[2]:.0f})")
            if not (m[0] > m[2] + 60 and m[0] > 140):   # naranja _on
                naranja_ok = False
            elif rh['id'] == 'fin:sig' and not (m[1] > 95):
                naranja_ok = False    # _on del siguiente es MÁS claro (g 105)
            if i == 0:
                imH.save(SAL / 'btn1_panel_hover_est.png')
            elif i == 1:
                imH.save(SAL / 'btn1_panel_hover_menu.png')
            else:
                imH.save(SAL / 'btn1_panel_hover_sig.png')
        afirmar('hover_3_botones_naranja', naranja_ok, ' · '.join(detalle_n))

        # sin hover → vuelve al azul
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g._finHover = [-1, -1];
          g.fanfareBanner.repinta();
        }""")
        imN = await lienzo(pg)
        mN = parche(imN, 0.32, 0.20, rects_h[0])
        afirmar('hover_fuera_vuelve_azul', mN[2] > mN[0] + 60,
                f'({mN[0]:.0f},{mN[1]:.0f},{mN[2]:.0f})')

        # ── 3 · ESTADÍSTICAS: volver con hover naranja · sin solape · ×1,3
        rst = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g.finBannerClick('fin:est', 0);
          const fb = g.fanfareBanner;
          const v = fb.rects.find(r => r.id === 'fin:volver') || {};
          return { modo: fb.mode, volver: v,
            scale: fb.mesh.scale.x,
            n: fb.rects.length };
        }""")
        afirmar('stats_abre_scale13',
                rst.get('modo') == 'stats' and rst.get('scale') == 1.3,
                str(rst.get('modo')) + ' scale=' + str(rst.get('scale')))
        vrect = rst.get('volver') or {}
        afirmar('stats_rect_volver',
                vrect.get('h', 0) > 0 and vrect.get('y', 0) > 0,
                str(vrect))
        await pg.wait_for_timeout(1500)   # filas_est.png decodificando

        # volver SIN hover: cuerpo azul-gris (b ≥ r); CON hover: naranja
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g._finHover = [-1, -1];
          g.fanfareBanner.repinta();
        }""")
        imS = await lienzo(pg)
        imS.save(SAL / 'btn1_stats_normal.png')
        vx = int(vrect['x'] + vrect['w'] * 0.72)
        vy = int(vrect['y'] + vrect['h'] * 0.5)
        pxV = imS.getpixel((vx, vy))
        afirmar('volver_azul_normal', pxV[2] >= pxV[0], f'({vx},{vy})={pxV}')
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const i = g.fanfareBanner.rects.findIndex(r => r.id === 'fin:volver');
          g._finHover = [i, -1];
          g.fanfareBanner.repinta();
        }""")
        imSH = await lienzo(pg)
        imSH.save(SAL / 'btn1_stats_hover_volver.png')
        pxVH = imSH.getpixel((vx, vy))
        afirmar('volver_hover_naranja',
                pxVH[0] > pxVH[2] and pxVH[0] > 110, f'({vx},{vy})={pxVH}')

        # SIN SOLAPE: el anillo de la 1.ª fila nace DEBAJO del volver —
        # escanear desde el borde inferior del rect volver (el propio borde
        # del pala-panel es azulado y confundiría un escaneo por encima)
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g._finHover = [-1, -1];
          g.fanfareBanner.repinta();
        }""")
        imS2 = await lienzo(pg)
        vbot = int(vrect['y'] + vrect['h'])
        ic_top = primer_cian(imS2, 200, 285, vbot + 2, vbot + 160)
        afirmar('sin_solape_volver_fila1',
                ic_top is not None and ic_top >= vbot + 5,
                f'volver_bottom={vbot} · fila1_top={ic_top}')
        # hueco real ENTRE filas (filas dejan de pisarse): los BORDES de las
        # píldoras de fila (trazo azul claro del arte, x 400..700 — sin
        # título ni textos blancos ni anillos) dan los tops de cada fila;
        # paso 98,8 px · borde a borde ≥ 85 px
        tops = []
        yscan = vbot + 2
        while yscan < 400:
            n = 0
            for x in range(400, 700, 4):
                r, g2, b3 = imS2.getpixel((x, yscan))
                if (b3 > 140 and b3 - r > 40 and 80 < g2 < 210 and r < 185):
                    n += 1
            if n >= 8:
                if not tops or yscan - tops[-1] > 20:
                    tops.append(yscan)
                yscan += 6
            else:
                yscan += 1
        # la lista mezcla trazos superiores e inferiores de cada píldora:
        # [top1, bot1, top2, bot2, …] → PASO entre tops ∈ [85,115] y RESPIRO
        # entre el borde inferior de una y el top de la siguiente ∈ [25,60]
        diffs = [tops[j] - tops[i] for i in range(len(tops))
                 for j in range(i + 1, len(tops))]
        paso_ok = any(85 <= d2 <= 115 for d2 in diffs)
        aire_ok = any(25 <= d2 <= 60 for d2 in diffs)
        afirmar('filas_respiran', paso_ok and aire_ok,
                f'tops_píldoras={tops}')
        # título: blancos en el renglón de la pala (y volver centro ±22)
        vcy = int(vrect['y'] + vrect['h'] * 0.5)
        n_tit = hay_blancos(imS2, 420, vcy - 24, 760, vcy + 24)
        afirmar('titulo_renglon_volver', n_tit > 12, f'blancos={n_tit}')
        # píldora «Zonas» + mesa dentro de la tarjeta: trazos claros en franja
        # inferior (y 900..1010) con contenido (la mesa azul #14459c)
        azules_mesa = 0
        for y in range(910, 1010, 4):
            for x in range(520, 750, 6):
                r, g2, b3 = imS2.getpixel((x, y))
                if 120 < b3 < 200 and r < 70 and 50 < g2 < 120:
                    azules_mesa += 1
        afirmar('mesa_en_tarjeta', azules_mesa > 20, f'azules={azules_mesa}')
        await pg.screenshot(path=str(SAL / 'btn1_escena_stats.png'))

        # ── 4 · VOLVER al panel: modo panel y escala de vuelta a ×1
        rv = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g.finBannerClick('fin:volver', 0);
          return { modo: g.fanfareBanner.mode,
            scale: g.fanfareBanner.mesh.scale.x };
        }""")
        afirmar('volver_panel_scale1',
                rv.get('modo') == 'panel' and rv.get('scale') == 1, str(rv))

        await b.close()

    print('\n═══ RESUMEN BTN1 · fase 219 ═══')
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
