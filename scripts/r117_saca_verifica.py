#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
r117_saca_verifica.py — VERIFICACIÓN del fix SAC1:
  A · bola EN VUELO (vel≠0) con tutBolaViva=false → DEBE SEGUIR su vuelo
      (cae por gravedad) — JAMÁS queda colgada en el aire (el bug del dueño).
  B · bola QUIETA (vel≈0) con tutBolaViva=false → DEBE quedar dormida
      (el fix r66 del goteo de micro-botes intacto).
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
  const r = {};

  window.__pp2DPlay = true;              // física activa como en XR
  T.start(G);
  T.tick = () => {};                     // el guion NO toca la bola: sólo el núcleo
  await espera(1000);

  // ── A · bola en vuelo + viva=false a mitad de vuelo (LEJOS de la pala:
  //      el carry 2D captura la bola que sube junto al mando y ensucia el arco) ──
  G.rules.state = 'point';
  G.resetToss();
  await espera(400);
  G.tutBolaViva = true;
  G.ball.pos.set(0.6, 1.2, -3.0);        // aire libre: tras la mesa, sin pala
  G.ball.vel.set(0, 2.0, 0);
  await espera(250);                     // ya sube
  r.alFlip = { y: +G.ball.pos.y.toFixed(3), vy: +G.ball.vel.y.toFixed(2) };
  G.tutBolaViva = false;                 // EL FLIP: la guion apaga el flag EN VUELO
  const fr = [];
  const t0 = performance.now();
  while (performance.now() - t0 < 14000) {
    await espera(150);
    fr.push({ y: +G.ball.pos.y.toFixed(3), vy: +G.ball.vel.y.toFixed(2) });
  }
  r.A_muestras = fr;
  r.A_yMax = Math.max(...fr.map((f) => f.y));
  r.A_yMin = Math.min(...fr.map((f) => f.y));
  r.A_vyMin = Math.min(...fr.map((f) => f.vy));
  r.A_subioYBajo = r.A_yMax > r.alFlip.y + 0.3 && r.A_yMin < r.alFlip.y - 0.1;
  r.A_colgada = fr.every((f) => Math.abs(f.y - r.alFlip.y) < 0.004 &&
                            Math.abs(f.vy) < 0.02);

  // ── B · bola quieta dormida (regresión r66) ──
  G.rules.state = 'point';
  G.resetToss();
  G.tutBolaViva = false;
  G.ball.vel.set(0, 0, 0); G.ball.spin.set(0, 0, 0);
  G.ball.pos.set(0, 0.905, -1.2);        // flotando quieta sobre la mesa
  await espera(1200);
  r.B_quedaDormida = Math.abs(G.ball.pos.y - 0.905) < 0.02 &&
    Math.abs(G.ball.vel.y) < 0.01;
  r.B_y = +G.ball.pos.y.toFixed(3);
  r.B_vy = +G.ball.vel.y.toFixed(3);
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
        print(f"· A flip en y={r['alFlip']['y']} vy={r['alFlip']['vy']}")
        print(f"· A arco completo: yMax={r['A_yMax']} yMin={r['A_yMin']} vyMin={r['A_vyMin']} "
              f"subioYBajo={r['A_subioYBajo']} colgada={r['A_colgada']} → "
              f"{'FIX OK' if (r['A_subioYBajo'] and not r['A_colgada']) else 'FALLO'}")
        print(f"· B quieta dormida: {r['B_quedaDormida']} (y={r['B_y']} vy={r['B_vy']}) "
              f"→ {'OK' if r['B_quedaDormida'] else 'FALLO'}")
        (RAIZ / 'download' / 'r117_saca_verifica.json').write_text(
            json.dumps(r, indent=1, ensure_ascii=False))
        await br.close()

asyncio.run(main())
