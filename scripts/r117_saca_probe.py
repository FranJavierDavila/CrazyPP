#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
r117_saca_probe.py — REPRO del bug del dueño: «en el tutorial, al sacar, la
bola se queda congelada en el aire» (tras los audios VOZ2/GL1/GAT1 de hoy).

Conduce en 2D la MISMA secuencia que c13 ejecuta al sacar (paso 2 práctica):
  resetToss → (gatillo) tossFromHand(ballHand, true) + tutBolaViva = true
y también el lanzamiento cinemático de la DEMO del profesor (fase 1 → 2:
velocidad + tutBolaViva tras un periodo de bola dormida).

Muestrea por frame: pos/vel de la bola, tutBolaViva, _setGateFase, menuOpen,
rules.state, tossed — y reporta VENTANAS DE CONGELACIÓN (pos estática con
bolaViva=true o vel=0 sostenido).

Salida: informe en stdout + download/r117_saca_probe.json.
Uso: python3 scripts/r117_saca_probe.py [url]
"""
import asyncio
import json
import sys
import time
from pathlib import Path

RAIZ = Path('/home/z/my-project')
URL = sys.argv[1] if len(sys.argv) > 1 and not sys.argv[1].startswith('--') \
    else 'http://localhost:3007/game.html'

INSTRUMENTO = r"""
(() => {
  if (window.__PP_SACA) return;
  const S = window.__PP_SACA = { frames: [], t0: performance.now(), errs: [] };
  const muestrea = () => {
    const G = window.__PP_GAME;
    if (!G || !G.ball) return;
    const b = G.ball;
    S.frames.push({
      t: Math.round((performance.now() - S.t0) * 10) / 10,
      x: +b.pos.x.toFixed(4), y: +b.pos.y.toFixed(4), z: +b.pos.z.toFixed(4),
      vx: +b.vel.x.toFixed(3), vy: +b.vel.y.toFixed(3), vz: +b.vel.z.toFixed(3),
      viva: !!G.tutBolaViva, gate: G._setGateFase, menu: !!G.menuOpen,
      st: G.rules ? G.rules.state : '?', tossed: !!G.tossed,
      tut: !!G.tutV1,
    });
    if (S.frames.length > 6000) S.frames.shift();
  };
  setInterval(muestrea, 16);
  window.addEventListener('error', (e) => S.errs.push(String(e.message).slice(0, 140)));
})();
"""

CONDUCE = r"""
(async () => {
  const G = window.__PP_GAME, T = window.__PP_TUT;
  if (!G || !T) return { err: 'sin juego o academia' };
  const r = { fases: {} };
  const espera = (ms) => new Promise((res) => setTimeout(res, ms));
  const S = window.__PP_SACA;

  // ---------- FASE 1 · academia ARRANCADA (tutV1) ----------
  T.start(G);
  await espera(1200);
  r.fases.arranque = { tutV1: !!G.tutV1, paso: T.estado().paso };

  // ---------- FASE 2 · saque del JUGADOR como en c13 paso 2 práctica ----------
  // exactamente lo que hace el dispatch del gatillo (c13 ~6975):
  G.rules.state = 'serve';
  G.rules.server = 'player';
  G.resetToss();
  await espera(700);
  G.tossFromHand(G.ballHand, true);      // lanzamiento asistido del núcleo
  G.rules.message = 'hint_hit';
  G.tutBolaViva = true;                  // la bola queda viva (como c13)
  S.frames.push({ t: -1, marca: 'TOSS_JUGADOR' });
  await espera(3500);
  const fr = S.frames;
  const post = fr.slice(-200).filter((f) => f.marca === undefined);
  r.fases.tossJugador = {
    muestras: post.length,
    vyMax: Math.max(...post.map((f) => f.vy)),
    yMax: Math.max(...post.map((f) => f.y)),
    yUlt: post[post.length - 1] ? post[post.length - 1].y : null,
    vyUlt: post[post.length - 1] ? post[post.length - 1].vy : null,
    vivaUlt: post[post.length - 1] ? post[post.length - 1].viva : null,
    gateUlt: post[post.length - 1] ? post[post.length - 1].gate : null,
  };

  // ---------- FASE 3 · DEMO del profesor (fase 1→2 de tickDemoSaque) ----------
  // bola dormida (cinemática) 1.5 s, luego vel + viva = el golpe del profesor
  G.tutBolaViva = false;
  G.ball.vel.set(0, 0, 0);
  const C = 0, TY = 0.76;                 // aprox: centro de mesa / altura tapa
  G.ball.pos.set(0.1, TY + 0.34, -(2.6 - 0.16));
  await espera(1500);
  let v = { x: -0.02, y: 2.6, z: 2.6 };   // el fallback de c13 si el solver falla
  try {
    const s = G.__ppSolver ? G.__ppSolver() : null;   // no existe: usamos fallback
    if (s) v = s;
  } catch (e) { /* fallback */ }
  G.ball.vel.set(v.x, v.y, v.z);
  G.tutBolaViva = true;
  S.frames.push({ t: -1, marca: 'SAQUE_DEMO' });
  await espera(3000);
  const post2 = S.frames.slice(-180).filter((f) => f.marca === undefined);
  r.fases.saqueDemo = {
    vyMax: Math.max(...post2.map((f) => f.vy)),
    yMax: Math.max(...post2.map((f) => f.y)),
    yUlt: post2[post2.length - 1] ? post2[post2.length - 1].y : null,
    vyUlt: post2[post2.length - 1] ? post2[post2.length - 1].vy : null,
    vivaUlt: post2[post2.length - 1] ? post2[post2.length - 1].viva : null,
  };

  r.errs = S.errs;
  return r;
})()
"""

CONGELADAS = r"""
(() => {
  // ventanas de congelación: ≥25 muestras (~400 ms) con pos casi constante
  const S = window.__PP_SACA;
  const fr = S.frames.filter((f) => f.marca === undefined && f.tut === true);
  const vent = [];
  let ini = null, ult = null;
  const casi = (a, b) => Math.abs(a - b) < 0.0015;
  for (const f of fr) {
    if (ini === null) { ini = f; ult = f; continue; }
    if (casi(f.x, ini.x) && casi(f.y, ini.y) && casi(f.z, ini.z)) { ult = f; }
    else {
      if (ult && (ult.t - ini.t) > 400) vent.push({ t0: ini.t, t1: ult.t, y: ini.y, viva: ini.viva, gate: ini.gate, st: ini.st });
      ini = f; ult = f;
    }
  }
  if (ini && ult && (ult.t - ini.t) > 400) vent.push({ t0: ini.t, t1: ult.t, y: ini.y, viva: ini.viva, gate: ini.gate, st: ini.st });
  return { total: fr.length, congeladas: vent.slice(0, 12), marcas: S.frames.filter((f) => f.marca).map((f) => f.marca) };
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
        print(f'· build: {ver} · {URL}')
        await asyncio.sleep(4)   # banco de voz + sala
        r = await pg.evaluate(CONDUCE)
        print(json.dumps(r, indent=1, ensure_ascii=False)[:1800])
        c = await pg.evaluate(CONGELADAS)
        print('· congelación:', json.dumps(c, ensure_ascii=False)[:900])
        out = RAIZ / 'download' / 'r117_saca_probe.json'
        out.write_text(json.dumps({'build': ver, 'fases': r, 'congelacion': c},
                                  indent=1, ensure_ascii=False))
        print(f'· guardado: {out}')
        await b.close()

asyncio.run(main())
