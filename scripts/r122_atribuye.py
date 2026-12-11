#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
r122_atribuye.py — ¿de quién son los huecos de 300-560 ms?
MODO A (sin banco): bloquea assets/audio/voz_*.json — si los huecos
persisten, NO son del audio. MODO B (instrumentado): cronometra cada
decodeAudioData (resolución) y cada pieza del worker en el propio hilo.
"""
import asyncio
import json
import sys

MODO = sys.argv[1] if len(sys.argv) > 1 else 'A'
URL = 'http://localhost:3007/game.html'

JS_B = """
(() => {
  const G = window.__PP_GAME;
  const A = G.audio;
  const ctx = A.ctx;
  const log = window.__ppTiempos = [];
  const orig = ctx.decodeAudioData.bind(ctx);
  ctx.decodeAudioData = (ab) => {
    const t0 = performance.now();
    const p = orig(ab);
    const tam = ab.byteLength;
    p.then((buf) => {
      const t1 = performance.now();
      let t2 = t1;
      try { buf.getChannelData(0); t2 = performance.now(); } catch (e) { /* */ }
      log.push({ tam, msDecode: Math.round(t1 - t0), msRealiza: Math.round(t2 - t1),
                 dur: Math.round((buf.duration || 0) * 10) / 10 });
    }, () => { /* */ });
    return p;
  };
  return true;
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
        if MODO == 'A':
            await pg.route('**/assets/audio/voz_*.json',
                           lambda r: r.abort())
        huecos = []
        await pg.goto(URL, wait_until='domcontentloaded')
        await pg.wait_for_function('() => window.__PP_GAME', timeout=60000)
        if MODO == 'B':
            await pg.evaluate(JS_B)
        await asyncio.sleep(4)
        res = await pg.evaluate("""
        (async () => {
          const espera = (ms) => new Promise((r) => setTimeout(r, ms));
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
          for (let i = 0; i < 300; i++) {
            await espera(100);
            const A = window.__PP_GAME.audio;
            if (A._voiceCache && A._voiceCache.bufs && A._voiceCache.bufs.size >= 100) break;
          }
          vivo = false;
          huecos.sort((a, b) => b - a);
          return huecos.slice(0, 8);
        })()
        """)
        print('huecos', MODO + ':', json.dumps(res))
        if MODO == 'B':
            tiempos = await pg.evaluate(
                '() => (window.__ppTiempos || []).sort((a, b) => '
                'b.msDecode - a.msDecode).slice(0, 6)')
            print('decode más caros:', json.dumps(tiempos))
        await br.close()

asyncio.run(main())
