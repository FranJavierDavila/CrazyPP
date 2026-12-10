#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
r125_rec.py — verificación de REC3 (recuperación real de contexto GL perdido
EN PLENA PARTIDA):
  A · webglcontextlost sintético con sesión XR fingida:
      preventDefault armado · _glCiega=true · bucle PAUSADO (frames no
      avanzan) · velo «Recuperando…» visible · session.end llamado ·
      restauración sintética: _glCiega=false, velo fuera, force timer
      limpiado (no se pide restore tras restaurar)
  B · pérdida + sessionend: la recarga automática (1,2 s) NAVEGA de verdad
      (la página se recarga sola = la cadena del casco ya no queda colgada)
"""
import asyncio
import json

URL = 'http://localhost:3007/game.html'

JA = """
(async () => {
  const espera = (ms) => new Promise((r) => setTimeout(r, ms));
  const G = window.__PP_GAME, C = window.__PP_CARGA;
  const r = {};
  const canvas = G.renderer.domElement;
  // sesión XR FINGIDA con end() espiado
  let finSesion = 0;
  G.renderer.xr.getSession = () => ({ end: async () => { finSesion++; } });
  G.renderer.xr.isPresenting = true;
  // espiar forceContextRestore
  let forceLlamado = 0;
  G.renderer.forceContextRestore = () => { forceLlamado++; };
  // entrar en partido (estado vivo de verdad)
  G.mode = 'survival';
  G.switchMode('match');
  await espera(2600);
  // ——— PÉRDIDA SINTÉTICA ———
  const f0 = G.renderer.info.render.frame;
  const ev = new Event('webglcontextlost', { cancelable: true });
  canvas.dispatchEvent(ev);
  await espera(120);
  r.prevent = ev.defaultPrevented;
  r.ciega = !!G._glCiega;
  r.sesionEnd = finSesion;
  r.veloVisible = C._estado().visible;
  const f1 = G.renderer.info.render.frame;
  await espera(2000);
  r.bucleParado = (G.renderer.info.render.frame - f1) <= 1;
  r.framesAntes = [f0, f1];
  // fuerza a 1,5 s sin restauración: SÍ se pide
  r.forceEnCiega = forceLlamado;
  // ——— RESTAURACIÓN SINTÉTICA ———
  canvas.dispatchEvent(new Event('webglcontextrestored'));
  await espera(150);
  r.ciegaTras = !!G._glCiega;
  r.veloTras = C._estado().visible;
  await espera(1700);                      // el force timer debió limpiarse
  r.forceTrasRestore = forceLlamado;       // no debe crecer
  r.veloCerrado = !C._estado().visible;    // el velo debió retirarse ya
  r.ok = r.prevent && r.ciega && r.sesionEnd === 1 && r.veloVisible &&
         r.bucleParado && r.forceEnCiega >= 1 && !r.ciegaTras &&
         r.veloCerrado && r.forceTrasRestore === r.forceEnCiega;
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
        # ——— A · cadena sin recarga ———
        pg = await br.new_page(viewport={'width': 800, 'height': 600})
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:80]))
        await pg.goto(URL, wait_until='domcontentloaded')
        await pg.wait_for_function('() => window.__PP_GAME', timeout=60000)
        await asyncio.sleep(5)
        a = await pg.evaluate(JA)
        a['pageerrors'] = errs[:3]
        await pg.close()
        # ——— B · pérdida + sessionend → la recarga navega de verdad ———
        pg2 = await br.new_page(viewport={'width': 800, 'height': 600})
        await pg2.goto(URL, wait_until='domcontentloaded')
        await pg2.wait_for_function('() => window.__PP_GAME', timeout=60000)
        await asyncio.sleep(5)
        await pg2.evaluate("""
        () => {
          const G = window.__PP_GAME;
          const canvas = G.renderer.domElement;
          G.renderer.xr.getSession = () => ({ end: async () => {} });
          G.renderer.xr.isPresenting = true;
          canvas.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
          // objeto PLANO: el dispatcher de three escribe event.target (un
          // Event DOM real tiene target de sólo lectura)
          G.renderer.xr.dispatchEvent({ type: 'sessionend' });
        }
        """)
        # a 1,2 s del sessionend la página debe recargarse sola:
        # esperamos a que __PP_GAME vuelva a existir (nueva carga)
        recargo = False
        try:
            await pg2.wait_for_function(
                '() => !window.__PP_GAME', timeout=5000)
            await pg2.wait_for_function('() => window.__PP_GAME', timeout=90000)
            recargo = True
        except Exception:
            recargo = False
        print(json.dumps({'A': a, 'B_recargo': recargo}, ensure_ascii=False))
        await br.close()

asyncio.run(main())
