#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
r117_saca_probe3.py — CAZADOR DEL CULPABLE: envuelve ball.vel.set / pos.copy
y captura EL STACK exacto de quien congela la bola tras el toss del tutorial.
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
  const G = window.__PP_GAME, T = window.__PP_TUT;
  if (!G || !T) return { err: 'sin juego o academia' };
  const espera = (ms) => new Promise((res) => setTimeout(res, ms));
  const r = { ceros: [], copias: [] };

  // ---- envoltura de captura: el stack de CADA vel.set(0,0,0) / pos.copy ----
  const b = G.ball;
  const vset = b.vel.set.bind(b.vel);
  let capturando = false;
  b.vel.set = function (x, y, z) {
    if (capturando && x === 0 && y === 0 && z === 0 && r.ceros.length < 25) {
      const st = (new Error().stack || '').split('\n').slice(2, 5).join(' | ');
      r.ceros.push({ t: Math.round(performance.now() / 100) / 10, st: st.slice(0, 400) });
    }
    return vset(x, y, z);
  };
  const pcopy = b.pos.copy.bind(b.pos);
  b.pos.copy = function (v) {
    if (capturando && r.copias.length < 25) {
      const st = (new Error().stack || '').split('\n').slice(2, 5).join(' | ');
      r.copias.push({ t: Math.round(performance.now() / 100) / 10, st: st.slice(0, 400) });
    }
    return pcopy(v);
  };

  // ---- academia + saque del tutorial ----
  window.__pp2DPlay = true;             // física activa como en XR (active=true)
  T.start(G);
  await espera(1200);
  G.rules.state = 'serve';
  G.rules.server = 'player';
  G.resetToss();
  await espera(800);
  G.tossFromHand(G.ballHand, true);
  G.tutBolaViva = true;
  capturando = true;                    // sólo capturamos DESPUÉS del toss
  await espera(6000);
  r.trasToss = {
    y: +G.ball.pos.y.toFixed(3), vy: +G.ball.vel.y.toFixed(3),
    viva: !!G.tutBolaViva, tossed: !!G.tossed, st: G.rules.state,
  };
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
        pg.on('pageerror', lambda e: print(f'  [pageerror] {str(e)[:130]}'))
        await pg.add_init_script("try{localStorage.setItem('pp_tele','0')}catch(e){}")
        await pg.goto(URL, wait_until='domcontentloaded')
        await pg.wait_for_function('() => window.__PP_GAME && window.__PP_VERSION', timeout=60000)
        ver = await pg.evaluate('() => window.__PP_VERSION')
        print(f'· build: {ver}')
        await asyncio.sleep(4)
        r = await pg.evaluate(CONDUCE)
        print('· trasToss:', json.dumps(r.get('trasToss')))
        print(f"· vel.set(0,0,0) capturados: {len(r.get('ceros', []))}")
        for c in r.get('ceros', [])[:6]:
            print(f"  [{c['t']}s] {c['st'][:300]}")
        print(f"· pos.copy capturados: {len(r.get('copias', []))}")
        for c in r.get('copias', [])[:6]:
            print(f"  [{c['t']}s] {c['st'][:300]}")
        (RAIZ / 'download' / 'r117_saca_probe3.json').write_text(
            json.dumps(r, indent=1, ensure_ascii=False))
        await br.close()

asyncio.run(main())
