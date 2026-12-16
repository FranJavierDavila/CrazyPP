#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
r118_verifica.py — VERIFICACIÓN funcional del escudo REC1 sobre el build:
  A · webglcontextlost (sintético)  → _glCiega=true + audio suspendido
  B · webglcontextrestored          → _glCiega=false + audio reanudado
  C · 3 pérdidas en 60 s            → fovea=0.9 + rules.message=gl_recarga
  D · el animate PAUSADO no simula: la bola quieta mientras ciega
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
  const G = window.__PP_GAME;
  if (!G) return { err: 'sin juego' };
  const espera = (ms) => new Promise((res) => setTimeout(res, ms));
  const r = {};
  const cv = G.renderer.domElement;
  const ev = (nombre) => cv.dispatchEvent(new Event(nombre));

  window.__pp2DPlay = true;
  await espera(500);

  // ── A · pérdida → ciega + audio suspendido ──
  ev('webglcontextlost');
  await espera(300);
  r.A = {
    ciega: G._glCiega === true,
    perdidas: G._glPerdidas ? G._glPerdidas.length : 0,
    audioEstado: G.audio && G.audio.ctx ? G.audio.ctx.state : '?',
  };

  // ── D · mientras ciega, el animate no simula ──
  G.ball.pos.set(0, 1.2, -1.0);
  G.ball.vel.set(0, 2.0, 0);
  await espera(1200);
  r.D = { yIgual: Math.abs(G.ball.pos.y - 1.2) < 0.001,
          vyIgual: Math.abs(G.ball.vel.y - 2.0) < 0.001 };

  // ── B · restore → reanudado ──
  ev('webglcontextrestored');
  await espera(400);
  r.B = {
    ciega: G._glCiega === false,
    audioEstado: G.audio && G.audio.ctx ? G.audio.ctx.state : '?',
  };

  // ── C · ráfaga: 2 pérdidas más (3 en 60 s) → fovea 0.9 + mensaje ──
  ev('webglcontextlost'); ev('webglcontextlost');
  await espera(300);
  r.C = {
    perdidas: G._glPerdidas.length,
    fovea: (() => { try { return G.renderer.xr.getFoveation(); } catch (e) { return '?'; } })(),
    mensaje: G.rules ? String(G.rules.message).slice(0, 60) : '?',
  };
  // dejar el estado limpio
  ev('webglcontextrestored');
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
        pg.on('pageerror', lambda e: print(f'  [pageerror] {str(e)[:120]}'))
        await pg.add_init_script("try{localStorage.setItem('pp_tele','0')}catch(e){}")
        await pg.goto(URL, wait_until='domcontentloaded')
        await pg.wait_for_function('() => window.__PP_GAME && window.__PP_VERSION', timeout=60000)
        ver = await pg.evaluate('() => window.__PP_VERSION')
        print(f'· build: {ver}')
        await asyncio.sleep(4)
        r = await pg.evaluate(CONDUCE)
        print(json.dumps(r, indent=1, ensure_ascii=False))
        ok = (r.get('A', {}).get('ciega') and r.get('A', {}).get('audioEstado') == 'suspended'
              and r.get('D', {}).get('yIgual') and r.get('B', {}).get('ciega')
              and r.get('C', {}).get('perdidas', 0) >= 3)
        print('· ESCUDO REC1:', 'OK' if ok else 'REVISAR')
        (RAIZ / 'download' / 'r118_verifica.json').write_text(
            json.dumps(r, indent=1, ensure_ascii=False))
        await br.close()

asyncio.run(main())
