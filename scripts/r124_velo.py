#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
r124_velo.py — verificación del VELO DE CARGA (r124):
1. boot listo (precarga del boot corrió: __PP_TUT.precarga existe)
2. cambio de modo (entrada de partida): el velo DOM aparece OPACO y se
   auto-cierra con frames estables (~2 s)
3. academia: velo aparece y se retira limpio
4. hueco máximo de rAF durante las transiciones
"""
import asyncio
import json

URL = 'http://localhost:3007/game.html'

JS = """
(async () => {
  const espera = (ms) => new Promise((r) => setTimeout(r, ms));
  const G = window.__PP_GAME, C = window.__PP_CARGA, T = window.__PP_TUT;
  if (!G || !C || !T) return { error: 'sin módulos' };
  const r = { precarga: typeof T.precarga === 'function' };
  // huecos de rAF durante las transiciones
  const huecos = [];
  let ult = performance.now();
  let vivo = true;
  const m = () => {
    if (!vivo) return;
    const ahora = performance.now();
    const g = ahora - ult;
    if (g > 70) huecos.push(Math.round(g));
    ult = ahora;
    requestAnimationFrame(m);
  };
  requestAnimationFrame(m);
  // ——— 1 · entrada de partida (switchMode) ———
  G.mode = 'survival';                 // fuerza el cambio
  G.switchMode('match');
  const t0 = performance.now();
  let vistoMs = -1;
  for (let i = 0; i < 60; i++) {
    await espera(50);
    const dom = document.getElementById('pp-velo-carga');
    if (vistoMs < 0 && dom && dom.style.visibility !== 'hidden' &&
        parseFloat(dom.style.opacity || '1') > 0.5) vistoMs = performance.now() - t0;
    if (vistoMs >= 0 && dom && dom.style.visibility === 'hidden') break;
  }
  r.partida = { veloMs: Math.round(vistoMs), estado: C._estado() };
  await espera(800);
  // ——— 2 · academia ———
  const t1 = performance.now();
  T.start(G);
  let vistoA = -1, cerroA = false;
  for (let i = 0; i < 80; i++) {
    await espera(50);
    const dom = document.getElementById('pp-velo-carga');
    const op = dom ? parseFloat(dom.style.opacity || '1') : 1;
    if (vistoA < 0 && dom && dom.style.visibility !== 'hidden' && op > 0.5)
      vistoA = performance.now() - t1;
    if (vistoA >= 0 && dom && (dom.style.visibility === 'hidden' || op < 0.05)) {
      cerroA = true; break;
    }
  }
  r.academia = { veloMs: Math.round(vistoA), cerro: cerroA };
  try { T.stop(G, { aJugar: true }); } catch (eSt) { /* */ }
  await espera(600);
  vivo = false;
  huecos.sort((a, b) => b - a);
  r.huecoMax = huecos[0] || 0;
  r.huecos = huecos.slice(0, 6);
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
        pg = await br.new_page(viewport={'width': 800, 'height': 600})
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:80]))
        await pg.goto(URL, wait_until='domcontentloaded')
        await pg.wait_for_function('() => window.__PP_GAME', timeout=60000)
        await asyncio.sleep(5)
        r = await pg.evaluate(JS)
        r['pageerrors'] = errs[:3]
        print(json.dumps(r, ensure_ascii=False))
        await br.close()

asyncio.run(main())
