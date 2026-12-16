#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
r120_intercambio.py — forense del paso EL INTERCAMBIO (índice 3):
entra directo con qaPaso(3), saca por el camino del tutorial (onTrigger)
y muestrea 20 s: rfFase, rfVueltas, bola (pos/vel viva), pala del rival
(raqPos), botes del saque. Reporta transiciones y si la bola muere en
vuelo o el rival no se mueve.
"""
import asyncio
import json
from pathlib import Path

RAIZ = Path('/home/z/my-project')
URL = 'http://localhost:3007/game.html'

CONDUCE = r"""
(async () => {
  const espera = (ms) => new Promise((r) => setTimeout(r, ms));
  const G = window.__PP_GAME;
  const T = window.__PP_TUT;
  if (!G || !T) return { error: 'sin juego' };
  window.__pp2DPlay = true;
  T.start(G);
  // el tick del tutorial exige XR presentándose (guard _tick) — en la sonda
  // 2D lo forzamos para que la máquina del guion corra de verdad
  try { G.renderer.xr.isPresenting = true; } catch (e) { /* */ }
  await espera(1500);
  const salto = T.qaPaso ? T.qaPaso(3) : false;
  await espera(800);
  const MUESTREO = [];
  let servido = 0;
  let GOLPE = false;
  let GOLPE2 = false;
  const t0 = performance.now();
  while (performance.now() - t0 < 60000) {
    const e = T.estado();
    const b = G.ball;
    const m = {
      t: Math.round((performance.now() - t0) / 100) / 10,
      fase: e.rfFase, vueltas: null, viva: e.bolaViva,
      rfT: e.rfT, fb: e.farBounced,
      tossed: !!G.tossed,
      bx: b ? Math.round(b.pos.x * 100) / 100 : null,
      by: b ? Math.round(b.pos.y * 100) / 100 : null,
      bz: b ? Math.round(b.pos.z * 100) / 100 : null,
      vy: b ? Math.round(b.vel.y * 10) / 10 : null,
      vz: b ? Math.round(b.vel.z * 10) / 10 : null,
      rq: e.raqPos ? e.raqPos.map((v) => Math.round(v * 100) / 100) : null,
      rqModo: e.raqModo,
    };
    MUESTREO.push(m);
    if (e.rfFase === 'saque' && !G.tossed && servido < 1) {
      T.onTrigger(G.paddleHand); servido++;
      MUESTREO.push({ t: m.t, ev: 'SAQUE(pulso gatillo)' });
    }
    // PRUEBA DIRECTA DE LA MÁQUINA (sin física): bola recién botada en la
    // franja cercana del rival (z=-1.55, la puerta vieja jamás la veía)
    if (servido === 1 && !GOLPE && b && e.rfFase === 'vuelo') {
      GOLPE = true;
      b.pos.set(0, 0.78, -1.55);
      b.vel.set(0.2, 2.2, -0.4);
      MUESTREO.push({ t: m.t, ev: 'BOLA COLOCADA post-bote (0,0.78,-1.55) vy=2.2' });
    }
    // segundo empujón: vy<1.1 (el frenado que dispara la devolución)
    if (GOLPE && !GOLPE2 && b && b.pos.y > 1.0) {
      GOLPE2 = true;
      b.vel.y = 1.0;
      MUESTREO.push({ t: m.t, ev: 'FRENADO (vy=1.0) — debe armar la devolución' });
    }
    await espera(200);
  }
  const evs = [];
  let prev = null, prevFb = null, prevModo = null;
  for (const m of MUESTREO) {
    if (m.fase !== undefined && m.fase !== prev) { evs.push(m); prev = m.fase; }
    if (m.fb !== undefined && m.fb !== prevFb) { evs.push(m); prevFb = m.fb; }
    if (m.rqModo !== undefined && m.rqModo !== prevModo) {
      evs.push(m); prevModo = m.rqModo;
    }
    if (m.ev) evs.push(m);
  }
  return { salto, servido, eventos: evs, fin: MUESTREO[MUESTREO.length - 1],
           ultimas: MUESTREO.slice(-8),
           muestras: MUESTREO.length };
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
        pg.on('pageerror', lambda e: errores.append(str(e)[:90]))
        await pg.goto(URL, wait_until='domcontentloaded')
        await pg.wait_for_function('() => window.__PP_GAME', timeout=60000)
        await asyncio.sleep(5)
        r = await pg.evaluate(CONDUCE)
        r['errores'] = [e for e in errores if 'favicon' not in e][:4]
        print(json.dumps(r, indent=1, ensure_ascii=False))
        (RAIZ / 'download' / 'r120_intercambio.json').write_text(
            json.dumps(r, indent=1, ensure_ascii=False))
        await br.close()

asyncio.run(main())
