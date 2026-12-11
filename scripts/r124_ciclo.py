#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
r124_ciclo.py — ciclo completo con el velo (r124): boot → precarga →
partida⇄supervivencia (con velo) → academia completa → 90 s vigilado.
Verde = vivo, frames avanzando, 0 pageerrors, velos retirados al final.
"""
import asyncio
import json

URL = 'http://localhost:3007/game.html'


async def main():
    from playwright.async_api import async_playwright
    async with async_playwright() as p:
        br = await p.chromium.launch(args=[
            '--enable-unsafe-swiftshader',
            '--autoplay-policy=no-user-gesture-required',
        ])
        pg = await br.new_page(viewport={'width': 800, 'height': 600})
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:90]))
        await pg.goto(URL, wait_until='domcontentloaded')
        await pg.wait_for_function('() => window.__PP_GAME', timeout=60000)
        await asyncio.sleep(5)
        # partido ⇄ supervivencia (cada uno con velo + cuerpo diferido)
        r1 = await pg.evaluate("""
        (async () => {
          const espera = (ms) => new Promise((r) => setTimeout(r, ms));
          const G = window.__PP_GAME, C = window.__PP_CARGA, T = window.__PP_TUT;
          const f0 = G.renderer.info.render.frame;
          G.mode = 'match'; G.switchMode('survival');
          await espera(3000);
          G.switchMode('match');
          await espera(3000);
          const fin = { ciclos: true, veloVisible: C._estado().visible,
                        frames: [f0, G.renderer.info.render.frame] };
          // academia completa (el guion corre solo; salta con B simulado)
          T.start(G);
          await espera(1500);
          for (let i = 0; i < 10 && T.estado().activo; i++) {
            try { T.qaPaso(T.STEPS - 1); } catch (eQ) { /* */ }
            await espera(2000);
            try { T.stop(G, { aJugar: true }); break; } catch (eS) { /* */ }
          }
          await espera(1200);
          fin.estadoFinal = G.rules ? (G.rules.phase || G.mode) : G.mode;
          fin.academiaActiva = !!T.estado().activo;
          return fin;
        })()
        """)
        # vigilancia 90 s: vivo, frames, velo retirado, 0 errores
        v = await pg.evaluate("""
        (async () => {
          const espera = (ms) => new Promise((r) => setTimeout(r, ms));
          const G = window.__PP_GAME, C = window.__PP_CARGA;
          const f0 = G.renderer.info.render.frame;
          let veloVisto = false;
          for (let i = 0; i < 45; i++) {
            await espera(2000);
            if (C._estado().visible) veloVisto = true;
          }
          return { vivo: true, frames: [f0, G.renderer.info.render.frame],
                   veloColgado: veloVisto };
        })()
        """)
        await asyncio.sleep(1)
        res = {'transiciones': r1, 'vigila': v, 'errores': errs[:3]}
        print(json.dumps(res, ensure_ascii=False))
        await br.close()

asyncio.run(main())
