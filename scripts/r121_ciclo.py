#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
r121_ciclo.py — reproduce la secuencia del dueño que congela: PARTIDO vivo
→ ACADEMIA (arranque + salto al último paso + fin) → JUGAR YA (exitCalib →
startMatch) → 90 s vigilando: contador de frames del render (¿el bucle vive
o muere?), errores JS, freeze_report y ppxr_js_error de localStorage.
"""
import asyncio
import json
from pathlib import Path

RAIZ = Path('/home/z/my-project')
URL = 'http://localhost:3007/game.html'

FIN_ACADEMIA = """
(async () => {
  const espera = (ms) => new Promise((r) => setTimeout(r, ms));
  const G = window.__PP_GAME, T = window.__PP_TUT;
  if (!G || !T) return { error: 'sin juego' };
  window.__pp2DPlay = true;
  try { G.renderer.xr.isPresenting = true; } catch (e) { /* */ }
  const estado0 = G.rules.state;
  T.start(G);
  await espera(1500);
  const salto = T.qaPaso(T.STEPS - 1);
  await espera(1200);
  // avanzar el último paso con el gatillo hasta que el guion acabe o 10 pulsos
  let pulsos = 0;
  for (let i = 0; i < 10; i++) {
    try { T.onTrigger(G.paddleHand); pulsos++; } catch (e) { /* */ }
    await espera(700);
    const e = T.estado();
    if (!e.activo) break;
  }
  const e2 = T.estado();
  // terminar como el botón JUGAR YA del dueño
  let fin = 'seguia-activa';
  if (e2.activo) { try { T.stop(G, { aJugar: true }); fin = 'stop-aJugar'; } catch (eS) { fin = 'error-stop:' + eS; } }
  else { fin = 'guion-acabo-solo'; }
  await espera(1000);
  return { estado0, salto, pulsos, fin,
           estadoTras: G.rules.state, tutV1: G.tutV1,
           calib: G.calib };
})()
"""

VIGILA = """
(async () => {
  const espera = (ms) => new Promise((r) => setTimeout(r, ms));
  const G = window.__PP_GAME;
  const M = [];
  const t0 = performance.now();
  while (performance.now() - t0 < 90000) {
    const fr = G.renderer ? G.renderer.info.render.frame : -1;
    M.push({ t: Math.round((performance.now() - t0) / 1000),
             frame: fr, estado: G.rules.state,
             latido: (window.__PP_GAME && window.__PP_GAME.renderer) ? 'ok' : 'x' });
    await espera(2000);
  }
  // ¿el contador de frames siguió subiendo hasta el final?
  const primeros = M.slice(0, 3), ultimos = M.slice(-3);
  const vivo = ultimos[ultimos.length - 1].frame > primeros[0].frame + 100;
  const errs = [];
  try {
    for (const k of ['ppxr_js_error', 'ppxr_freeze_report', 'ppxr_js_rejection']) {
      const v = localStorage.getItem(k);
      if (v) errs.push({ k, v: v.slice(0, 300) });
    }
  } catch (e) { /* */ }
  return { vivo, frames: [primeros[0].frame, ultimos[ultimos.length - 1].frame],
           estadoFinal: M[M.length - 1].estado, errores: errs,
           muestras: M.length };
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
        pg.on('pageerror', lambda e: errores.append(str(e)[:150]))
        pg.on('console', lambda m: errores.append('CONSOLE:' + m.text[:100])
              if m.type == 'error' else None)
        await pg.goto(URL, wait_until='domcontentloaded')
        await pg.wait_for_function('() => window.__PP_GAME', timeout=60000)
        await asyncio.sleep(6)
        r1 = await pg.evaluate(FIN_ACADEMIA)
        print('FIN ACADEMIA:', json.dumps(r1, ensure_ascii=False))
        r2 = await pg.evaluate(VIGILA)
        print('VIGILA 90 s:', json.dumps(r2, ensure_ascii=False))
        propios = [e for e in errores if 'favicon' not in e]
        print('pageerrors/console (%d):' % len(propios))
        for e in propios[:6]:
            print('  ·', e)
        await br.close()

asyncio.run(main())
