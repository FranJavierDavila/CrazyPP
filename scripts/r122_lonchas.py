#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
r122_lonchas.py — sonda mínima del audio largo del paso de modos (la cura
r122 no debe romperlo): banco por worker completo, salto al paso de modos,
lonchas vivas, cancelables y mezcla acotada.
"""
import asyncio
import json

URL = 'http://localhost:3007/game.html'

JS = """
(async () => {
  const espera = (ms) => new Promise((r) => setTimeout(r, ms));
  const G = window.__PP_GAME, T = window.__PP_TUT;
  if (!G || !T) return { error: 'sin juego' };
  // banco completo por worker
  let banco = -1;
  for (let i = 0; i < 400; i++) {
    await espera(100);
    const A = G.audio;
    if (A._voiceCache && A._voiceCache.bufs && A._voiceCache.bufs.size >= 100) {
      banco = A._voiceCache.bufs.size; break;
    }
  }
  if (banco < 0) return { error: 'banco incompleto' };
  window.__pp2DPlay = true;
  try { G.renderer.xr.isPresenting = true; } catch (e) { /* */ }
  T.start(G);
  await espera(1200);
  // el paso de MODOS (el del audio largo) = el penúltimo
  const salto = T.qaPaso(T.STEPS - 2);
  await espera(6000);                      // narra + mezcla de lonchas
  const e1 = T.estado();
  const lonchasVivas = e1.lonchasVivas != null ? e1.lonchasVivas : null;
  // cancelar: stop y contar fuentes de voz vivas
  T.stop(G, { aJugar: true });
  await espera(700);
  const e2 = T.estado();
  return { banco, salto, estadoPaso: e1.paso, vozDur: e1.vozDur || null,
           lonchas: e1.lonchas != null ? e1.lonchas : null,
           lonchasVivas, activoTrasStop: e2.activo };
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
        await pg.goto(URL, wait_until='domcontentloaded')
        await pg.wait_for_function('() => window.__PP_GAME', timeout=60000)
        await asyncio.sleep(5)
        r = await pg.evaluate(JS)
        print(json.dumps(r, ensure_ascii=False))
        await br.close()

asyncio.run(main())
