#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
r119_verifica_en.py — VERIFICACIÓN de punta a punta del fix VOZ3:
arranque en EN → fetch del banco servido → decodifica tutv0a/tutok y mide
duraciones (deben = tomas inglesas 2.76/0.87 s) + consola sin errores.
"""
import asyncio
import json
import sys
from pathlib import Path

RAIZ = Path('/home/z/my-project')
URL = sys.argv[1] if len(sys.argv) > 1 and not sys.argv[1].startswith('--') \
    else 'http://localhost:3007/game.html'

CONDUCE = r"""
(async () => {
  const espera = (ms) => new Promise((r) => setTimeout(r, ms));
  const r = { lang: localStorage.getItem('pp_lang') };
  for (let i = 0; i < 30; i++) {
    if (window.__PP_GAME && window.__PP_GAME.audio && window.__PP_GAME.audio.vb) break;
    await espera(500);
  }
  const A = window.__PP_GAME && window.__PP_GAME.audio;
  r.bancoListo = !!(A && A.vb && A.vb.size);
  r.fragmentos = A && A.vb ? A.vb.size : 0;
  // decodificar tutv0a del banco SERVIDO en un contexto fresco y medir
  try {
    const resp = await fetch('assets/audio/voz_en.json');
    const banco = await resp.json();
    const Ctor = window.AudioContext || window.webkitAudioContext;
    const ctx = new Ctor();
    const durs = {};
    for (const k of ['tutv0a', 'tutok', 'tutv8c']) {
      const bin = atob(banco[k]);
      const ab = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) ab[i] = bin.charCodeAt(i);
      const buf = await ctx.decodeAudioData(ab.buffer);
      durs[k] = Math.round(buf.duration * 100) / 100;
    }
    r.duraciones = durs;
    ctx.close();
  } catch (e) { r.errDecod = String(e).slice(0, 80); }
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
        pg.on('pageerror', lambda e: errores.append(str(e)[:80]))
        pg.on('console', lambda m: errores.append(m.text[:80])
              if m.type == 'error' else None)
        await pg.add_init_script(
            "try{localStorage.setItem('pp_tele','0');"
            "localStorage.setItem('pp_lang','en')}catch(e){}")
        await pg.goto(URL, wait_until='domcontentloaded')
        await pg.wait_for_function('() => window.__PP_GAME', timeout=60000)
        await asyncio.sleep(6)
        r = await pg.evaluate(CONDUCE)
        r['errores'] = [e for e in errores if 'favicon' not in e][:5]
        print(json.dumps(r, indent=1, ensure_ascii=False))
        esperada = {'tutv0a': 2.76, 'tutok': 0.87, 'tutv8c': 7.21}
        ok = (r.get('bancoListo') and r.get('fragmentos') == 112
              and all(abs(r.get('duraciones', {}).get(k, 0) - v) < 0.15
                      for k, v in esperada.items()))
        print('· BANCO EN = TOMAS INGLESESAS:', 'OK' if ok else 'REVISAR')
        (RAIZ / 'download' / 'r119_verifica.json').write_text(
            json.dumps(r, indent=1, ensure_ascii=False))
        await br.close()

asyncio.run(main())
