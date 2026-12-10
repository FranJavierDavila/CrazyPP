#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
r122_raf_gaps.py — mide los BLOQUEOS del hilo principal durante la carga
del banco de voz (el juego auto-inicia el audio; sin kick). Muestrea los
huecos de requestAnimationFrame hasta que el banco quede en caché (máx 30 s).
Informe: hueco máximo, lista de huecos ≥100 ms, piezas decodificadas.
Ráfaga (antes): hueco máximo de SEGUNDOS. Escalonada (ahora): < ~60 ms.
"""
import asyncio
import json
import sys

URL = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:3007/game.html'

JS = """
(async () => {
  const espera = (ms) => new Promise((r) => setTimeout(r, ms));
  const G = window.__PP_GAME;
  if (!G || !G.audio) return { error: 'sin audio' };
  const huecos = [];
  let ult = performance.now();
  let vivo = true;
  const muestrea = () => {
    if (!vivo) return;
    const ahora = performance.now();
    const g = ahora - ult;
    if (g > 70) huecos.push(Math.round(g));
    ult = ahora;
    requestAnimationFrame(muestrea);
  };
  requestAnimationFrame(muestrea);
  const t0 = performance.now();
  let piezasMax = 0, listo = -1;
  for (let i = 0; i < 300; i++) {
    await espera(100);
    const A = G.audio;
    const vb = (A.vb && A.vb.size) || 0;
    if (vb > piezasMax) piezasMax = vb;
    if (listo < 0 && A._voiceCache && A._voiceCache.bufs &&
        A._voiceCache.bufs.size >= 100) {
      listo = Math.round(performance.now() - t0);
      break;
    }
  }
  vivo = false;
  huecos.sort((a, b) => b - a);
  return { huecoMax: huecos[0] || 0,
           huecos100: huecos.filter((h) => h >= 100).slice(0, 8),
           piezas: piezasMax, listoMs: listo };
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
        await pg.wait_for_function('() => window.__PP_GAME', timeout=170000)
        await asyncio.sleep(4)
        r = await pg.evaluate(JS)
        print(json.dumps(r, ensure_ascii=False))
        await br.close()

asyncio.run(main())
