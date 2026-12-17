#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
r117_saca_probe4.py — ARNÉS XR-MOCK: corre el TICK REAL de la academia en 2D
(isPresenting sobreescrito + gamepads/stick falsos) para llegar de verdad al
paso 2 (EL SAQUE), ver la DEMO del profesor y el toss del jugador — con el
cazador de stacks (vel.set(0,0,0) / pos.copy) activo desde antes de la demo.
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
  const r = { pasos: [], ceros: [], copias: [], muestras: [] };

  // ── 1 · XR MOCK: isPresenting=true + gamepads/stick falsos ──
  const xr = G.renderer.xr;
  Object.defineProperty(xr, 'isPresenting', {
    configurable: true, get: () => true,
  });
  window.__pp2DPlay = true;              // física activa (active=true)
  const btns = () => [0, 1, 2, 3, 4, 5].map((i) => ({ pressed: false, i }));
  G.sources = [{ gamepad: { buttons: btns() } }, { gamepad: { buttons: btns() } }];
  let stickMock = { x: 0, y: 0 };
  G.stickAxis = () => stickMock;
  // grips contenedores para los anclados (no habrá GLB: anclados queda [])
  try {
    if (!G.grips) {
      const T3 = window.THREE;
      G.grips = [new T3.Group(), new T3.Group()];
      G.camera.parent ? G.camera.parent.add(G.grips[0]) : G.scene.add(G.grips[0]);
      G.camera.parent ? G.camera.parent.add(G.grips[1]) : G.scene.add(G.grips[1]);
    }
  } catch (e) { /* */ }

  // ── 2 · cazador de stacks (vel.set(0,0,0) y pos.copy) ──
  const b = G.ball;
  const vset = b.vel.set.bind(b.vel);
  b.vel.set = function (x, y, z) {
    if (x === 0 && y === 0 && z === 0 && r.ceros.length < 30) {
      const st = (new Error().stack || '').split('\n').slice(2, 4).join(' | ');
      r.ceros.push({ t: Math.round(performance.now() / 100) / 10, st: st.slice(0, 340) });
    }
    return vset(x, y, z);
  };
  const pcopy = b.pos.copy.bind(b.pos);
  b.pos.copy = function (v) {
    if (r.copias.length < 30) {
      const st = (new Error().stack || '').split('\n').slice(2, 4).join(' | ');
      r.copias.push({ t: Math.round(performance.now() / 100) / 10, st: st.slice(0, 340) });
    }
    return pcopy(v);
  };

  const muestra = (et) => {
    r.muestras.push({
      et, t: Math.round(performance.now() / 100) / 10,
      y: +b.pos.y.toFixed(3), z: +b.pos.z.toFixed(3),
      vy: +b.vel.y.toFixed(2), vz: +b.vel.z.toFixed(2),
      viva: !!G.tutBolaViva, to: !!G.tossed, st: G.rules.state,
      ...(() => { try { const e = T.estado(); return { paso: e.paso, sm: e.submodo, df: e.demoFase, dt: Math.round(e.demoT * 10) / 10 }; } catch (e2) { return {}; } })(),
    });
  };

  // ── 3 · academia + caminar a paso 2 ──
  T.start(G);
  await espera(1000);
  muestra('arranque');
  const pulsa = async (idx, ms) => {   // pulsa un botón del mando 0 (hold > 1 frame a 1.2 fps)
    for (const s of G.sources) s.gamepad.buttons[idx].pressed = true;
    await espera(ms);
    for (const s of G.sources) s.gamepad.buttons[idx].pressed = false;
    await espera(ms);
  };
  T.onTrigger(); await espera(1200);    // paso 0 → 1
  muestra('paso1');
  T.onTrigger(); await espera(1500);    // subfase 0 (gatillo) → accionMandoOk
  await pulsa(1, 1600);                 // subfase 1 (grip: button 1)
  stickMock = { x: 0.9, y: 0 }; await espera(1600); stickMock = { x: 0, y: 0 };  // subfase 2 (stick)
  await espera(500);
  await pulsa(4, 1600);                 // subfase 3 (botones: button 4)
  // subfase 4 (vaivén): velocidad del paddle > 2.2 durante SWAY_META
  try {
    const pad = G.controllerPaddles[G.paddleHand];
    const tFin = performance.now() + 9000;
    while (performance.now() < tFin) {
      pad.vel.set(Math.sin(performance.now() / 120) * 3.2, 0.4, 0);
      await espera(60);
    }
    pad.vel.set(0, 0, 0);
  } catch (e) { r.errVaiven = String(e).slice(0, 100); }
  await espera(800);
  muestra('antes_paso2');
  r.pasos.push(T.estado());

  // ── 4 · DEMO del profesor: 2 ciclos (~16 s) mirando la bola ──
  await espera(22000);
  muestra('tras_demo');
  r.pasos.push(T.estado());

  // ── 5 · gatillo → PRÁCTICA + gatillo → TOSS ──
  T.onTrigger(); await espera(900);     // demo → práctica (resetToss, bola a mano)
  muestra('practica');
  T.onTrigger(); await espera(300);     // tossFromHand + viva=true
  muestra('tras_toss');
  await espera(6000);                   // el vuelo del saque del jugador
  muestra('fin_vuelo');
  r.trasToss = {
    y: +b.pos.y.toFixed(3), vy: +b.vel.y.toFixed(3),
    viva: !!G.tutBolaViva, tossed: !!G.tossed, st: G.rules.state,
  };
  r.errs = window.__PP_S2 ? window.__PP_S2.errs : [];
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
        print('· muestras:')
        for m in r.get('muestras', []):
            print(f"  [{m['t']}s] {m['et']}: y={m['y']} vy={m['vy']} z={m['z']} "
                  f"viva={m['viva']} to={m['to']} st={m['st']} "
                  f"paso={m.get('paso')} sm={m.get('sm')} df={m.get('df')} dt={m.get('dt')}")
        print('· trasToss:', json.dumps(r.get('trasToss')))
        print(f"· vel.set(0,0,0): {len(r.get('ceros', []))} capturas")
        vistos = set()
        for c in r.get('ceros', []):
            clave = c['st'][:120]
            if clave not in vistos:
                vistos.add(clave)
                print(f"  [{c['t']}s] {c['st'][:320]}")
        print(f"· pos.copy: {len(r.get('copias', []))} capturas (primeras 3):")
        for c in r.get('copias', [])[:3]:
            print(f"  [{c['t']}s] {c['st'][:320]}")
        (RAIZ / 'download' / 'r117_saca_probe4.json').write_text(
            json.dumps(r, indent=1, ensure_ascii=False))
        await br.close()

asyncio.run(main())
