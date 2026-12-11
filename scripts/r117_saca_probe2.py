#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
r117_saca_probe2.py — v2 por FRAME (rAF): tras el toss del tutorial registra
CADA frame: pos/vel de la bola + gates (state/tossed/viva/menu/inHall/netStart/
setGate) para distinguir (a) alguien pone vel a cero cada frame vs
(b) la integración se salta la bola (vel queda pero pos no cambia).
"""
import asyncio
import json
import sys
from pathlib import Path

RAIZ = Path('/home/z/my-project')
URL = sys.argv[1] if len(sys.argv) > 1 and not sys.argv[1].startswith('--') \
    else 'http://localhost:3007/game.html'

INSTRUMENTO = r"""
(() => {
  if (window.__PP_S2) return;
  const S = window.__PP_S2 = { frames: [], t0: performance.now(), errs: [],
                               raf: 0, hook: null };
  window.addEventListener('error', (e) => S.errs.push(String(e.message).slice(0, 140)));
})();
"""

CONDUCE = r"""
(async () => {
  const G = window.__PP_GAME, T = window.__PP_TUT;
  const S = window.__PP_S2;
  if (!G || !T) return { err: 'sin juego o academia' };
  const espera = (ms) => new Promise((res) => setTimeout(res, ms));
  const r = { fases: {} };

  // muestreo POR FRAME de rAF (cada frame pintado del juego)
  S.hook = () => {
    S.raf++;
    const b = G.ball;
    if (!b) return;
    S.frames.push({
      n: S.raf,
      y: +b.pos.y.toFixed(3), z: +b.pos.z.toFixed(3),
      vy: +b.vel.y.toFixed(2), vz: +b.vel.z.toFixed(2),
      viva: !!G.tutBolaViva, st: G.rules ? G.rules.state : '?',
      to: !!G.tossed, gate: G._setGateFase, menu: !!G.menuOpen,
      hall: !!G.inHall, ns: !!G._netStart,
    });
    if (S.frames.length > 3000) S.frames.shift();
  };
  const preRender = G.renderer ? G.renderer : null;
  // engancha al final del ciclo de render del juego vía requestAnimationFrame
  // propio (mismo loop: se dispara una vez por frame pintado)
  const rafLoop = () => { S.hook(); requestAnimationFrame(rafLoop); };
  requestAnimationFrame(rafLoop);

  // ---------- academia arrancada (tutV1) ----------
  T.start(G);
  await espera(1200);
  r.paso = T.estado().paso;

  // ---------- secuencia EXACTA del saque del tutorial (c13 práctica) ----------
  G.rules.state = 'serve';
  G.rules.server = 'player';
  G.resetToss();
  await espera(800);
  const nPre = S.raf;
  G.tossFromHand(G.ballHand, true);
  G.tutBolaViva = true;
  r.momentoToss = nPre;
  await espera(6000);
  r.framesTotales = S.raf;
  r.errs = S.errs;
  return r;
})()
"""

ANALIZA = r"""
(() => {
  const S = window.__PP_S2;
  const fr = S.frames;
  // desde 3 frames antes del momentoToss: la vida del toss frame a frame
  const idx = fr.findIndex((f) => f.n >= (window.__PP_S2.momento || 1e9));
  const cola = fr.slice(-140);
  return {
    ultimos40: cola.slice(-40),
    vyNoCero: cola.filter((f) => Math.abs(f.vy) > 0.05).length,
    yCambia: cola.length > 1 ? Math.max(...cola.map((f) => f.y)) - Math.min(...cola.map((f) => f.y)) : 0,
    stDistinto: [...new Set(cola.map((f) => f.st))],
    vivaDistinto: [...new Set(cola.map((f) => f.viva))],
    tossedDistinto: [...new Set(cola.map((f) => f.to))],
  };
})()
"""


async def main():
    from playwright.async_api import async_playwright
    async with async_playwright() as p:
        b = await p.chromium.launch(args=[
            '--enable-unsafe-swiftshader',
            '--autoplay-policy=no-user-gesture-required',
        ])
        pg = await b.new_page(viewport={'width': 1280, 'height': 800})
        pg.on('pageerror', lambda e: print(f'  [pageerror] {str(e)[:130]}'))
        await pg.add_init_script("try{localStorage.setItem('pp_tele','0')}catch(e){}")
        await pg.add_init_script(INSTRUMENTO)
        await pg.goto(URL, wait_until='domcontentloaded')
        await pg.wait_for_function('() => window.__PP_GAME && window.__PP_VERSION', timeout=60000)
        ver = await pg.evaluate('() => window.__PP_VERSION')
        print(f'· build: {ver}')
        await asyncio.sleep(4)
        r = await pg.evaluate(CONDUCE)
        print(f'· paso={r.get("paso")} framesTotales={r.get("framesTotales")} errs={r.get("errs")}')
        a = await pg.evaluate(ANALIZA)
        print(json.dumps(a, indent=1, ensure_ascii=False)[:2400])
        (RAIZ / 'download' / 'r117_saca_probe2.json').write_text(
            json.dumps({'build': ver, 'run': r, 'analisis': a}, indent=1, ensure_ascii=False))
        await b.close()

asyncio.run(main())
