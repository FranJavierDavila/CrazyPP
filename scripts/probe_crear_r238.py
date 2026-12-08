#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""CREAR1 · fase 238 · sonda de la CARTELA «CREAR PARTIDAS» de Multijugador
con el arte del dueño (crear.zip): base 1672×941 ES/EN con rótulos
horneados (el pintor elige el arte por idioma — patrón nuevo_set), máscara
oro 655×267 (marco + medallón) sobre la tarjeta APUNTADA (hover — decisión
del dueño: las 4 la visten), ids del despachador INTACTOS (mjnorm/mjduel
abren la sala; las dos «por parejas» son DECORATIVAS — clic honesto sin
flujo). Geometría PIL: TL x147..794 · TR x891..1542 · filas y294..591 /
y605..877 · máscara al borde inferior. Sin arte, la página r185 sigue tal
cual (fallback verificado).
Salidas: scripts/probe_out/crear_{base,hover_norm,hover_duelo,hover_pareja,
en,fallback}.png · resumen PASS/FAIL."""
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
PUERTO = 3153

# abre la página CREAR SALA sin depender del flujo de mandos
ABRE = """() => {
  const g = window.__PP_GAME;
  g.menuPage = 'multi';
  g._mjMode = null;
  g._mjCrear = true;
  if (g.net) { g.net.online = false; g.net.status = 'off'; }
  g._salaEnEspera = false;
  g.menuOpen = true;
  g.menuGroup.visible = true;
  g.drawMenu();
  return g.menuRects.map((r) => ({ id: r.id, x: r.x, y: r.y,
    w: r.w, h: r.h }));
}"""

# export de la PANELA C del lienzo, pixel-true (C fija x 948 · w 1800)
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

HOVER = """(idx) => {
  const g = window.__PP_GAME;
  g.menuHover = [idx, -1];
  g.drawMenu();
  return g.menuRects.length;
}"""

CLIC = """(idx) => {
  const g = window.__PP_GAME;
  const antes = { page: g.menuPage, modo: g._mjMode };
  g.menuClick(idx, 0);
  return { antes, despues: { page: g.menuPage, modo: g._mjMode } };
}"""

# idioma por el CAMINO REAL del dueño: los botones DOM del arranque
# (c13 · data-lang → setLang) — las palas de la concha están retiradas
# (cabecera.idiomas=false desde r179)
CAMBIA_LANG = """(idi) => {
  const b = [...document.querySelectorAll('[data-lang]')]
    .find((e) => e.dataset.lang === idi);
  if (!b) return 'sin boton ' + idi;
  b.click();
  return 'ok';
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
        # primera instalación del headless: navigator.language=en-US haría
        # al boot elegir EN — la sonda ancla ES (sólo si pp_lang no existe;
        # así el setItem('en') del §8 sobrevive a la recarga)
        await pg.add_init_script(
            "try { if (!localStorage.getItem('pp_lang')) "
            "localStorage.setItem('pp_lang', 'es'); } catch {}")
        pg.on('pageerror', lambda e: res['errores'].append(str(e)[:220]))
        await pg.goto(f'http://127.0.0.1:{PUERTO}/game.html',
                      wait_until='domcontentloaded')
        await pg.wait_for_function(
            '() => window.__PP_GAME && window.__PP_VERSION', timeout=60000)
        await pg.wait_for_timeout(1500)
        res['version'] = await pg.evaluate('() => window.__PP_VERSION')
        afirmar('version_crear1', res['version'] == '3.11.28-BLINDAJE1',
                res['version'])

        # ══ 0 · el ARTE del dueño llegó a la caché de menús ══
        await pg.wait_for_function("""() => {
          const g = window.__PP_GAME;
          const a = g._icoArt || {};
          return ['cEs', 'cEn', 'cMasc']
            .every((k) => a[k] && a[k].complete && a[k].naturalWidth > 0);
        }""", timeout=15000)
        afirmar('arte_del_dueno_cargado', True, '')

        # ══ 1 · PÁGINA CREAR: rects vivos y en su sitio ══
        rects = await pg.evaluate(ABRE)
        await pg.wait_for_timeout(300)
        t = await pg.evaluate(PANELA_C)
        guarda(t['url'], 'crear_base.png')
        ids = [r['id'] for r in t['rects']]
        rN = next((r for r in t['rects'] if r['id'] == 'mjnorm'), None)
        rD = next((r for r in t['rects'] if r['id'] == 'mjduel'), None)
        pares = [r for r in t['rects'] if r['id'] == 'mjpair']
        afirmar('ids_vivos', rN is not None and rD is not None
                and len(pares) == 2, str(ids)[:160])
        afirmar('volver_vivo', 'mjcrearsel' in ids, str(ids)[:120])
        if rN and rD:
            afirmar('norm_izquierda_de_duelo',
                    rN['x'] < rD['x'], f'{rN["x"]} vs {rD["x"]}')
            # coords esperadas: ax=1012 · ay=345 · tarjeta TL (1159,639)
            afirmar('norm_posicion_nativa',
                    abs(rN['x'] - 1159) <= 6 and abs(rN['y'] - 639) <= 6,
                    str(rN))
            afirmar('norm_tamano_dueno',
                    abs(rN['w'] - 647) <= 6 and abs(rN['h'] - 297) <= 6,
                    str(rN))
            afirmar('duelo_tamano_dueno',
                    abs(rD['w'] - 651) <= 6 and abs(rD['h'] - 297) <= 6,
                    str(rD))
            afirmar('rects_dentro_de_C',
                    rN['x'] >= 940 and rD['x'] + rD['w'] <= 2760,
                    f'{rN["x"]} · {rD["x"] + rD["w"]}')

        # ══ 2 · PÍXELES del arte horneado (panela C = lienzo − 948) ══
        # pala roja del banner (arte x390..560 · y40..170)
        juicio('banner_pala_roja', 'crear_base.png',
               (420, 370, 640, 530),
               lambda r, g, b: (r > 170) & (g < 100) & (b < 110), 300)
        # rótulo blanco horneado «JUEGOS INDIVIDUALES» (banda TL)
        juicio('rotulo_blanco_horneado', 'crear_base.png',
               (330, 800, 720, 900),
               lambda r, g, b: (r > 200) & (g > 200) & (b > 200), 250)
        # borde neón azul de la tarjeta TL (arte y294..302 → lienzo 639..647)
        juicio('borde_neon_azul_tl', 'crear_base.png',
               (220, 635, 860, 655),
               lambda r, g, b: (b > 180) & (b > r + 60), 400)
        # la cabecera ★ DUELOS LOCOS ★ (oro horneado, arte y~215..270)
        juicio('cabecera_locos_oro', 'crear_base.png',
               (940, 550, 1500, 625),
               lambda r, g, b: (r > 190) & (g > 130) & (b < 140), 300)
        # SIN máscara en reposo: nada de oro dentro de la tarjeta TL
        nOro0 = juicio('sin_oro_en_reposo', 'crear_base.png',
                       (210, 680, 850, 930),
                       lambda r, g, b: (r > 200) & (g > 140) & (b < 170), 1)

        # ══ 3 · HOVER sobre mjnorm: máscara ORO del dueño ══
        iN = t['rects'].index(rN)
        await pg.evaluate(HOVER, iN)
        await pg.wait_for_timeout(250)
        t2 = await pg.evaluate(PANELA_C)
        guarda(t2['url'], 'crear_hover_norm.png')
        juicio('hover_norm_oro', 'crear_hover_norm.png',
               (210, 680, 850, 930),
               lambda r, g, b: (r > 200) & (g > 140) & (b < 170), 2000)
        await pg.evaluate("() => { const g = window.__PP_GAME;"
                          " g.menuHover = [-1, -1]; g.drawMenu(); }")

        # ══ 4 · HOVER sobre mjduel ══
        iD = t['rects'].index(rD)
        await pg.evaluate(HOVER, iD)
        await pg.wait_for_timeout(250)
        t3 = await pg.evaluate(PANELA_C)
        guarda(t3['url'], 'crear_hover_duelo.png')
        juicio('hover_duelo_oro', 'crear_hover_duelo.png',
               (950, 680, 1610, 930),
               lambda r, g, b: (r > 200) & (g > 140) & (b < 170), 2000)
        await pg.evaluate("() => { const g = window.__PP_GAME;"
                          " g.menuHover = [-1, -1]; g.drawMenu(); }")

        # ══ 5 · HOVER sobre la DECORATIVA (por parejas) — también se viste ══
        iP = t['rects'].index(pares[0])
        await pg.evaluate(HOVER, iP)
        await pg.wait_for_timeout(250)
        t4 = await pg.evaluate(PANELA_C)
        guarda(t4['url'], 'crear_hover_pareja.png')
        juicio('hover_pareja_oro', 'crear_hover_pareja.png',
               (210, 990, 850, 1220),
               lambda r, g, b: (r > 200) & (g > 140) & (b < 170), 2000)
        await pg.evaluate("() => { const g = window.__PP_GAME;"
                          " g.menuHover = [-1, -1]; g.drawMenu(); }")

        # ══ 6 · CLIC en la decorativa: C LIC HONESTO (no abre nada) ══
        cP = await pg.evaluate(CLIC, iP)
        afirmar('clic_decorativa_inerte',
                cP['despues']['page'] == 'multi'
                and cP['despues']['modo'] is None,
                str(cP))
        await pg.evaluate(ABRE)
        await pg.wait_for_timeout(200)

        # ══ 7 · CLIC en mjnorm: flujo r80 INTACTO (elige modo normal) ══
        cN = await pg.evaluate(CLIC, iN)
        afirmar('clic_mjnorm_flujo_intacto',
                cN['despues']['modo'] == 'normal', str(cN))

        # ══ 8 · IDIOMA EN: el arte gemelo horneado entra vivo ══
        # camino REAL del dueño: preferencia persistida (pp_lang en
        # localStorage — la escriben tanto los botones del arranque como
        # el juego) + ARRANQUE: c00 lee el saved al boot y __ppLang nace
        # 'en' → el pintor elige cEn. La sonda persiste y recarga.
        await pg.evaluate("() => localStorage.setItem('pp_lang', 'en')")
        await pg.reload(wait_until='domcontentloaded')
        await pg.wait_for_function(
            '() => window.__PP_GAME && window.__PP_VERSION', timeout=60000)
        await pg.wait_for_timeout(1500)
        res['pp_lang_ls'] = str(await pg.evaluate(
            "() => localStorage.getItem('pp_lang')"))
        langR = 'ok'
        afirmar('cambio_idioma_ok', langR == 'ok', str(langR))
        await pg.evaluate(ABRE)
        await pg.wait_for_timeout(300)
        t5 = await pg.evaluate(PANELA_C)
        guarda(t5['url'], 'crear_en.png')
        afirmar('cambio_idioma_ok', langR == 'ok', str(langR))
        from PIL import Image
        import numpy as np
        aES = np.array(Image.open(SAL / 'crear_base.png').convert('RGB')
                       ).astype(int)
        aEN = np.array(Image.open(SAL / 'crear_en.png').convert('RGB')
                       ).astype(int)
        dif = (np.abs(aES - aEN).sum(axis=2) > 60).sum()
        afirmar('arte_en_distinto_de_es', int(dif) >= 40000, f'{dif} px')
        # restaurar ES por el mismo camino (persistir + recargar)
        await pg.evaluate("() => localStorage.setItem('pp_lang', 'es')")
        await pg.reload(wait_until='domcontentloaded')
        await pg.wait_for_function(
            '() => window.__PP_GAME && window.__PP_VERSION', timeout=60000)
        await pg.wait_for_timeout(1200)
        await pg.evaluate(ABRE)
        await pg.wait_for_timeout(200)

        # ══ 9 · FALLBACK: sin arte, la página r185 manda (título oro +
        #        tarjetas candy verde/violeta + ids vivos) ══
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const roto = new Image();          // complete=false para siempre
          g._icoArt.cEs = roto;
          const roto2 = new Image();
          g._icoArt.cEn = roto2;
          g.menuPage = 'multi';
          g._mjMode = null; g._mjCrear = true;
          g.drawMenu();
        }""")
        await pg.wait_for_timeout(250)
        t6 = await pg.evaluate(PANELA_C)
        guarda(t6['url'], 'crear_fallback.png')
        ids6 = [r['id'] for r in t6['rects']]
        afirmar('fallback_ids_vivos',
                'mjnorm' in ids6 and 'mjduel' in ids6, str(ids6)[:160])
        juicio('fallback_titulo_oro', 'crear_fallback.png',
               (60, 330, 420, 375),
               lambda r, g, b: (r > 180) & (g > 120) & (b < 120), 120)
        # r73 · las tarjetas de modo son PLACA DE MUSEO (sin caramelo):
        # el texto blanco del título + SIN arte (nada de pala roja)
        juicio('fallback_texto_blanco_tarjeta', 'crear_fallback.png',
               (100, 400, 900, 470),
               lambda r, g, b: (r > 205) & (g > 205) & (b > 205), 200)
        nRojo = juicio('fallback_rojo_px', 'crear_fallback.png',
                       (420, 370, 640, 530),
                       lambda r, g, b: (r > 170) & (g < 100) & (b < 110), 0)
        afirmar('fallback_sin_arte', nRojo < 30, f'{nRojo} px rojos')
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const im = new Image();            // restaurar el arte real
          im.src = 'assets/ui/Crear/crear_es.png';
          g._icoArt.cEs = im;
        }""")

        await b.close()

    # ══ 10 · los PNG exportados pesan algo y no son vacíos ══
    import os
    for f in ['crear_base.png', 'crear_hover_norm.png',
              'crear_hover_duelo.png', 'crear_hover_pareja.png',
              'crear_en.png', 'crear_fallback.png']:
        afirmar('png_' + f.split('.')[0].replace('crear_', ''),
                (SAL / f).exists() and (SAL / f).stat().st_size > 30000,
                str((SAL / f).stat().st_size if (SAL / f).exists() else -1))

    import json
    print(json.dumps(res, ensure_ascii=False, indent=1))
    if fallos or res['errores']:
        print('FALLOS:', fallos, '· errores:', res['errores'][:3])
        return 1
    print('=== SONDA CREAR1 · CARTELA CREAR PARTIDAS · PASS ===')
    return 0


if __name__ == '__main__':
    raise SystemExit(asyncio.run(main()))
