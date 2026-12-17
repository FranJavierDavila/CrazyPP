#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
r119_verifica_tut1.py — verificación de la ronda TUT1 en 2D:
1 · speakPlan del plan de MODOS (6 clips, ~65 s) ahora ACEPTADO + coste
    real de la mezcla sincrónica en el hilo principal (ms).
2 · _voiceDur ≈ 65 s (la locución compuesta completa).
3 · consola sin errores de página.
"""
import asyncio
import json
from pathlib import Path

RAIZ = Path('/home/z/my-project')
URL = 'http://localhost:3007/game.html'

CONDUCE = r"""
(async () => {
  const espera = (ms) => new Promise((r) => setTimeout(r, ms));
  for (let i = 0; i < 40; i++) {
    if (window.__PP_GAME && window.__PP_GAME.audio && window.__PP_GAME.audio.vb
        && window.__PP_GAME.audio.vb.size > 100) break;
    await espera(500);
  }
  const A = window.__PP_GAME && window.__PP_GAME.audio;
  const r = { banco: A && A.vb ? A.vb.size : 0 };
  const plan = ['tutv8a', 'tutv8b', 'tutv8c', 'tutv9a', 'tutv9c', 'tutv9b']
    .map((k) => ({ k, gap: 0.32 }));
  if (A && A.speakPlan) {
    const t0 = performance.now();
    r.aceptado = A.speakPlan(plan);
    r.mezclaMs = Math.round((performance.now() - t0) * 10) / 10;
    r.vozDur = Math.round((A._voiceDur || 0) * 10) / 10;
    r.lonchas = A._vozSlices ? A._vozSlices.length : 0;
    await new Promise((res) => setTimeout(res, 1500));
    r.lonchasVivasTras1s5 = A._vozSlices ? A._vozSlices.length : 0;
    try { A.callaVoz && A.callaVoz(); } catch (e) { /* */ }
    r.lonchasTrasCalla = A._vozSlices ? A._vozSlices.length : 0;
  }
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
        pg = await br.new_page(viewport={'width': 1280, 'height': 800})
        errores = []
        pg.on('pageerror', lambda e: errores.append(str(e)[:70]))
        await pg.goto(URL, wait_until='domcontentloaded')
        await pg.wait_for_function('() => window.__PP_GAME', timeout=60000)
        await asyncio.sleep(5)
        r = await pg.evaluate(CONDUCE)
        r['errores'] = [e for e in errores if 'favicon' not in e][:4]
        print(json.dumps(r, indent=1, ensure_ascii=False))
        ok = r.get('aceptado') and r.get('mezclaMs', 9999) < 150 \
            and r.get('vozDur', 0) > 30 and r.get('lonchas', 0) >= 3 \
            and r.get('lonchasVivasTras1s5', 0) >= 3 \
            and r.get('lonchasTrasCalla', 0) == 0
        print('· PLAN DE MODOS EN LONCHAS: OK (%s lonchas, mezcla %s ms)'
              % (r.get('lonchas'), r.get('mezclaMs'))
              if ok else '· REVISAR: lonchas, plan o mezcla fuera de rango')
        (RAIZ / 'download' / 'r119_verifica_tut1.json').write_text(
            json.dumps(r, indent=1, ensure_ascii=False))
        await br.close()

asyncio.run(main())
