#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""SALIR1 · fase 236 · sonda de la CARTELA DE SALIDA con el arte del dueño:
los tres prompts que comparten _vestPrompt (hallask = menú del botón B en
partido · salirask = confirmación «¿SALIR A LA WEB?» · dueloask = duelo
pendiente) deben pintar salir_modal.png (insignia horneada + dos bandas),
el título en la banda grande, la pregunta en la pequeña y las DOS
RESPUESTAS con los botones del dueño btn_salir (SÍ, izquierda) y btn_menu
(NO, derecha), cada uno con su estado _on al apuntar. Sin arte, el PROMPT
caramelo r68 sigue tal cual (fallback verificado).
Salidas: scripts/probe_out/salir_{hallask,salirask,dueloask}.png ·
salir_hallask_hover.png · salir_fallback.png · resumen PASS/FAIL."""
import asyncio
import base64
import functools
import http.server
import socketserver
import threading
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
SAL = RAIZ / 'scripts' / 'probe_out'
SAL.mkdir(exist_ok=True)
PUERTO = 3152

# abre un prompt SIN depender del flujo de mandos: página + repintado
ABRE = """(pagina) => {
  const g = window.__PP_GAME;
  g.menuPage = pagina;
  g.menuOpen = true;
  g.menuGroup.visible = true;
  g.drawMenu();
  return g.menuRects.map((r) => ({ id: r.id, x: r.x, y: r.y,
    w: r.w, h: r.h }));
}"""

# export de la PANELA C del lienzo (donde viven los prompts), pixel-true
# (CONFIG_MENUS no es global en el bundle: panela C fija x 948 · w 1800)
PANELA_C = """() => {
  const g = window.__PP_GAME;
  const cv = document.createElement('canvas');
  cv.width = 1800; cv.height = g.menuCanvas.height;
  cv.getContext('2d').drawImage(g.menuCanvas, 948, 0, 1800,
    g.menuCanvas.height, 0, 0, 1800, g.menuCanvas.height);
  return { url: cv.toDataURL('image/png'),
           rects: g.menuRects.map((r) => ({ id: r.id, x: r.x, y: r.y,
             w: r.w, h: r.h })) };
}"""

# ¿el hover cambia el arte del botón? (comparar píxel del botón SÍ)
HOVER_ON = """(idx) => {
  const g = window.__PP_GAME;
  const antes = g._icoArt.sMenu.complete &&
    g._icoArt.sMenu.naturalWidth > 0;
  g.menuHover = [idx, -1];
  g.drawMenu();
  return { sMenuOn: antes && g._icoArt.sMenuOn.complete &&
    g._icoArt.sMenuOn.naturalWidth > 0 };
}"""


def sirve():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler,
                                directory=str(RAIZ / 'public'))
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(('127.0.0.1', PUERTO), handler) as httpd:
        httpd.serve_forever()


def guarda(dataurl, nombre):
    (SAL / nombre).write_bytes(
        base64.b64decode(dataurl.split(',', 1)[1]))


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

    # ── juicios de píxeles sobre el PNG de la panela C ──
    # (x,y) de panela C en coords de panela = lienzo − 948
    def juicio(nombre, png, region, pred, minimo):
        from PIL import Image
        import numpy as np
        im = np.array(Image.open(SAL / png).convert('RGB')).astype(int)
        x0, y0, x1, y1 = region
        z = im[y0:y1, x0:x1]
        r, g, b = z[:, :, 0], z[:, :, 1], z[:, :, 2]
        n = int(pred(r, g, b).sum())
        afirmar(nombre, n >= minimo, f'{n} px < {minimo}')
        return n

    async with async_playwright() as p:
        b = await p.chromium.launch(args=[
            '--enable-unsafe-swiftshader',
            '--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width': 1280, 'height': 800})
        pg.on('pageerror', lambda e: res['errores'].append(str(e)[:220]))
        await pg.goto(f'http://127.0.0.1:{PUERTO}/game.html',
                      wait_until='domcontentloaded')
        await pg.wait_for_function(
            '() => window.__PP_GAME && window.__PP_VERSION', timeout=60000)
        await pg.wait_for_timeout(1500)
        res['version'] = await pg.evaluate('() => window.__PP_VERSION')
        afirmar('version_salir1', res['version'] == '3.11.28-BLINDAJE1',
                res['version'])

        # ══ 0 · el ARTE del dueño llegó a la caché de menús ══
        await pg.wait_for_function("""() => {
          const g = window.__PP_GAME;
          const a = g._icoArt || {};
          return ['sModal', 'sSalir', 'sSalirOn', 'sMenu', 'sMenuOn']
            .every((k) => a[k] && a[k].complete && a[k].naturalWidth > 0);
        }""", timeout=15000)
        afirmar('arte_del_dueno_cargado', True, '')

        # ══ 1 · HALLASK (menú del botón B en partido) ══
        rects = await pg.evaluate(ABRE, 'hallask')
        await pg.wait_for_timeout(300)
        t = await pg.evaluate(PANELA_C)
        guarda(t['url'], 'salir_hallask.png')
        rSi = next((r for r in t['rects'] if r['id'] == 'hallask_si'), None)
        rNo = next((r for r in t['rects'] if r['id'] == 'hallask_no'), None)
        afirmar('hallask_ids_vivos',
                rSi is not None and rNo is not None, str(rects)[:120])
        if rSi and rNo:
            # SÍ a la IZQUIERDA de NO, ambos dentro de la panela C
            # (lienzo: C vive en x 948..2748) — rects nativos SIN mapear
            afirmar('hallask_si_izquierda',
                    rSi['x'] < rNo['x'] and rSi['x'] >= 940 and
                    rNo['x'] + rNo['w'] <= 2760,
                    f'si {rSi} · no {rNo}')
            afirmar('hallask_botones_tamano_dueno',
                    abs(rSi['w'] - 710) <= 8 and abs(rSi['h'] - 166) <= 8,
                    str(rSi))
        # píxeles: banda grande (título ORO con contorno), banda pequeña
        # (texto blanco), botón azul reposo a la izquierda
        # coords de panela: arte en ax=1098-948=150 · ay=170 · k=1.171875
        # banda grande lienzo y 654..812 · banda pequeña y 840..941
        juicio('hallask_titulo_oro', 'salir_hallask.png',
               (200, 660, 1600, 808),
               lambda r, g, b: (r > 190) & (g > 130) & (g < 225) & (b < 140),
               900)
        juicio('hallask_pregunta_blanca', 'salir_hallask.png',
               (400, 848, 1400, 935),
               lambda r, g, b: (r > 190) & (g > 190) & (b > 190),
               400)
        juicio('hallask_btn_si_azul', 'salir_hallask.png',
               (200, 1060, 880, 1205),
               lambda r, g, b: (b > 110) & (b < 200) & (r < 60) & (g > 30)
               & (g < 110),
               2000)
        juicio('hallask_btn_no_azul', 'salir_hallask.png',
               (925, 1060, 1600, 1205),
               lambda r, g, b: (b > 110) & (b < 200) & (r < 60) & (g > 30)
               & (g < 110),
               2000)
        # textos de los botones (blanco sobre la barra)
        juicio('hallask_rotulo_si', 'salir_hallask.png',
               (330, 1090, 820, 1180),
               lambda r, g, b: (r > 205) & (g > 205) & (b > 205),
               250)

        # ══ 2 · HOVER sobre el SÍ: el botón viste su estado _on (ORO) ══
        idxSi = t['rects'].index(rSi)
        h = await pg.evaluate(HOVER_ON, idxSi)
        await pg.wait_for_timeout(200)
        t2 = await pg.evaluate(PANELA_C)
        guarda(t2['url'], 'salir_hallask_hover.png')
        juicio('hallask_hover_btn_oro', 'salir_hallask_hover.png',
               (200, 1060, 880, 1205),
               lambda r, g, b: (r > 190) & (g > 110) & (g < 210) & (b < 110),
               2000)
        # restaurar hover neutro
        await pg.evaluate("() => { const g = window.__PP_GAME;"
                          " g.menuHover = [-1, -1]; g.drawMenu(); }")

        # ══ 3 · SALIRASK (confirmación «¿SALIR A LA WEB?») ══
        await pg.evaluate(ABRE, 'salirask')
        await pg.wait_for_timeout(250)
        t3 = await pg.evaluate(PANELA_C)
        guarda(t3['url'], 'salir_salirask.png')
        ids3 = {r['id'] for r in t3['rects']}
        afirmar('salirask_ids_vivos',
                'salirweb_si' in ids3 and 'salirweb_no' in ids3,
                str(sorted(ids3))[:160])
        juicio('salirask_titulo_oro', 'salir_salirask.png',
               (200, 660, 1600, 808),
               lambda r, g, b: (r > 190) & (g > 130) & (g < 225) & (b < 140),
               700)
        juicio('salirask_pregunta_blanca', 'salir_salirask.png',
               (300, 848, 1500, 935),
               lambda r, g, b: (r > 190) & (g > 190) & (b > 190),
               300)

        # ══ 4 · DUELOASK (diseño común, sólo cambia el texto) ══
        await pg.evaluate(ABRE, 'dueloask')
        await pg.wait_for_timeout(250)
        t4 = await pg.evaluate(PANELA_C)
        guarda(t4['url'], 'salir_dueloask.png')
        ids4 = {r['id'] for r in t4['rects']}
        afirmar('dueloask_ids_vivos',
                'dueloask_si' in ids4 and 'dueloask_no' in ids4,
                str(sorted(ids4))[:160])
        juicio('dueloask_titulo_oro', 'salir_dueloask.png',
               (200, 660, 1600, 808),
               lambda r, g, b: (r > 190) & (g > 130) & (g < 225) & (b < 140),
               700)
        juicio('dueloask_pregunta_blanca', 'salir_dueloask.png',
               (300, 848, 1500, 935),
               lambda r, g, b: (r > 190) & (g > 190) & (b > 190),
               300)

        # ══ 5 · FALLBACK: sin arte, el PROMPT caramelo r68 manda ══
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const roto = new Image();          // complete=false para siempre
          g._icoArt.sModal = roto;
          g.menuPage = 'hallask';
          g.drawMenu();
        }""")
        await pg.wait_for_timeout(250)
        t5 = await pg.evaluate(PANELA_C)
        guarda(t5['url'], 'salir_fallback.png')
        juicio('fallback_caramelo_verde', 'salir_fallback.png',
               (300, 640, 1500, 800),
               lambda r, g, b: (g > 130) & (r < 140) & (b < 140),
               800)
        afirmar('fallback_ids_vivos',
                any(r['id'] == 'hallask_si' for r in t5['rects']), '')
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const im = new Image();            // restaurar el arte real
          im.src = 'assets/ui/Salir/salir_modal.png';
          g._icoArt.sModal = im;
        }""")

        await b.close()

    # ══ 6 · los PNG exportados pesan algo y no son vacíos ══
    import os
    for f in ['salir_hallask.png', 'salir_hallask_hover.png',
              'salir_salirask.png', 'salir_dueloask.png',
              'salir_fallback.png']:
        afirmar('png_' + f.split('.')[0].replace('salir_', ''),
                (SAL / f).exists() and (SAL / f).stat().st_size > 30000,
                str((SAL / f).stat().st_size if (SAL / f).exists() else -1))

    import json
    print(json.dumps(res, ensure_ascii=False, indent=1))
    if fallos or res['errores']:
        print('FALLOS:', fallos, '· errores:', res['errores'][:3])
        return 1
    print('=== SONDA SALIR1 · CARTELA DE SALIDA · PASS ===')
    return 0


if __name__ == '__main__':
    raise SystemExit(asyncio.run(main()))
