#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
r126_rec.py — verificación INT6 completa:
  A · gl_lost sintético EN PARTIDA con sesión fingida: cadena REC3 completa
      + REC4 (cartel DOM ppRecDom + reintentador armado, sin recarga si
      restaura a tiempo) + restauración limpia (cartel DOM fuera, velo fuera)
  W · WATCHDOG REC5: sin gl_lost, con presenting y latido envejecido 4 s →
      el guardián declara la ceguera y arma la cadena él solo
  V · GATE DE VERSIÓN: PAGES-VERSION.txt simulado 99.99.99-FAKE → la página
      se AUTO-RECARGA sola (overlay ACTUALIZANDO); tras recargar muestra el
      banner rojo (una sola vez por versión)
"""
import asyncio
import json
from pathlib import Path

URL = 'http://localhost:3007/game.html'
RAIZPV = Path('/home/z/my-project')

JA = """
(async () => {
  const espera = (ms) => new Promise((r) => setTimeout(r, ms));
  const G = window.__PP_GAME, C = window.__PP_CARGA;
  const r = {};
  const canvas = G.renderer.domElement;
  let finSesion = 0;
  G.renderer.xr.getSession = () => ({ end: async () => { finSesion++; } });
  G.renderer.xr.isPresenting = true;
  let forceLlamado = 0;
  G.renderer.forceContextRestore = () => { forceLlamado++; };
  G.mode = 'survival';
  G.switchMode('match');
  await espera(2600);
  const ev = new Event('webglcontextlost', { cancelable: true });
  canvas.dispatchEvent(ev);
  await espera(120);
  r.prevent = ev.defaultPrevented;
  r.ciega = !!G._glCiega;
  r.sesionEnd = finSesion;
  r.veloVisible = C._estado().visible;
  r.cartelDom = !!document.getElementById('ppRecDom');
  r.reintentador = !!G._glReloadIv;
  const f1 = G.renderer.info.render.frame;
  await espera(2000);
  r.bucleParado = (G.renderer.info.render.frame - f1) <= 1;
  r.forceEnCiega = forceLlamado;
  canvas.dispatchEvent(new Event('webglcontextrestored'));
  await espera(150);
  r.ciegaTras = !!G._glCiega;
  await espera(1900);
  r.veloCerrado = !C._estado().visible;
  r.cartelDomFuera = !document.getElementById('ppRecDom');
  r.forceTrasRestore = forceLlamado;
  // NOTA: en restauración FINGIDA three re-inicia GL sobre un contexto que
  // nunca murió y su re-init puede fallar (el escudo lo traga) — "el render
  // sigue" NO es comprobable aquí; en el casco real restore = GL nuevo.
  // La prueba de que el bucle vive es veloCerrado (la puerta de estabilidad
  // del velo sólo cierra con animate corriendo).
  r.ok = r.prevent && r.ciega && r.sesionEnd >= 1 && r.veloVisible &&
         r.cartelDom && r.reintentador && r.bucleParado &&
         r.forceEnCiega >= 1 && !r.ciegaTras && r.veloCerrado &&
         r.cartelDomFuera && r.forceTrasRestore === r.forceEnCiega;
  return r;
})()
"""

JW = """
(async () => {
  const espera = (ms) => new Promise((r) => setTimeout(r, ms));
  const G = window.__PP_GAME;
  const r = {};
  G.renderer.xr.getSession = () => ({ end: async () => {} });
  G.renderer.xr.isPresenting = true;
  await espera(600);
  // bucle muerto REAL: el render falla cada frame → el latido (que se
  // escribe DESPUÉS del render dentro del try) deja de escribirse solo
  G.renderer.render = () => { throw new Error('render muerto (simulado)'); };
  await espera(5200);            // 3 s de latido stale + tick de 1 s + margen
  r.ciegaPorWatchdog = !!G._glCiega;
  r.cartelDom = !!document.getElementById('ppRecDom');
  r.reintentador = !!G._glReloadIv;
  r.ok = r.ciegaPorWatchdog && r.cartelDom && r.reintentador;
  return r;
})()
"""


async def main():
    from playwright.async_api import async_playwright
    async with async_playwright() as p:
        br = await p.chromium.launch(args=[
            '--enable-unsafe-swiftshader',
            '--autoplay-policy=no-user-gesture-required',
        ])
        # ——— A · cadena REC3+REC4 sin recarga ———
        pg = await br.new_page(viewport={'width': 800, 'height': 600})
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:80]))
        await pg.goto(URL, wait_until='domcontentloaded')
        await pg.wait_for_function('() => window.__PP_GAME', timeout=60000)
        await asyncio.sleep(5)
        a = await pg.evaluate(JA)
        a['pageerrors'] = errs[:3]
        await pg.close()
        # ——— W · watchdog REC5 ———
        pg2 = await br.new_page(viewport={'width': 800, 'height': 600})
        await pg2.goto(URL, wait_until='domcontentloaded')
        await pg2.wait_for_function('() => window.__PP_GAME', timeout=60000)
        await asyncio.sleep(5)
        w = await pg2.evaluate(JW)
        await pg2.close()
        # ——— V · gate de versión con auto-recarga ———
        # el fetch de PAGES-VERSION va POR el service worker (network-first):
        # las rutas de Playwright no lo interceptan — se sirve el fichero
        # fake REAL y se restaura al salir
        pv = RAIZPV / 'public' / 'PAGES-VERSION.txt'
        real = pv.read_text(encoding='utf-8')
        pv.write_text('version=99.99.99-FAKE\n', encoding='utf-8')
        pg3 = await br.new_page(viewport={'width': 800, 'height': 600})
        await pg3.goto(URL, wait_until='domcontentloaded')
        await pg3.wait_for_function('() => window.__PP_GAME', timeout=60000)
        # marcador de ventana: desaparece AL NAVEGAR (la recarga automática
        # es tan rápida que el poll de !__PP_GAME no pilla la ventana)
        await pg3.evaluate('() => { window.__ppProbeMark = 1; }')
        # la página debe recargarse sola (overlay ACTUALIZANDO → reload)
        recargo = False
        try:
            await pg3.wait_for_function('() => !window.__ppProbeMark',
                                        timeout=15000)
            await pg3.wait_for_function('() => window.__PP_GAME', timeout=90000)
            recargo = True
        except Exception:
            recargo = False
        banner = None
        overlay = None
        if recargo:
            await asyncio.sleep(4.5)   # +2,5 s del chequeo en la 2.ª carga
            banner = await pg3.evaluate(
                "!!document.getElementById('ppAvisoVer') && "
                "document.getElementById('ppAvisoVer').textContent")
            overlay = await pg3.evaluate(
                "!!document.getElementById('ppAutoVerAviso')")
        print(json.dumps({'A': a, 'W': w,
                          'V': {'recargo': recargo, 'banner': banner,
                                'overlaySegundaCarga': overlay}},
                         ensure_ascii=False))
        pv.write_text(real, encoding='utf-8')   # restaurar SIEMPRE
        await br.close()

asyncio.run(main())
