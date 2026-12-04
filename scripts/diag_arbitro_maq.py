#!/usr/bin/env python3
"""DIAG · por qué rules.update no avanza en la sonda headless.
Llama al árbitro a mano (dt forzado) y separa motor vs gate del bucle."""
import asyncio
import http.server
import socketserver
import threading
import functools
import sys
from pathlib import Path

RAIZ = Path('/home/z/my-project')
PUERTO = 3019


def sirve():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler,
                                directory=str(RAIZ / 'public'))
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(('127.0.0.1', PUERTO), handler) as httpd:
        httpd.serve_forever()


async def main():
    hilo = threading.Thread(target=sirve, daemon=True)
    hilo.start()
    import time as _t
    for _ in range(30):
        try:
            import socket as _s
            _s.create_connection(('127.0.0.1', PUERTO), 0.3).close()
            break
        except OSError:
            _t.sleep(0.2)
    from playwright.async_api import async_playwright
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--enable-unsafe-swiftshader',
            '--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width': 1280, 'height': 800})
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        await pg.add_init_script("localStorage.setItem('pp_lang','es');")
        await pg.goto(f'http://127.0.0.1:{PUERTO}/game.html',
                      wait_until='domcontentloaded')
        await pg.wait_for_function(
            '() => window.__PP_GAME && window.__PP_VERSION', timeout=60000)
        await pg.wait_for_timeout(1500)
        d = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const out = {};
          out.presenting = g.renderer.xr.isPresenting;
          out.online = !!(g.net && g.net.online);
          out.pp2DPlay = window.__pp2DPlay;
          out.calib = !!g.calib;
          out.freezeT = g.freezeT | 0;
          out.state = g.rules.state;
          out.stateTimer = g.rules.stateTimer;
          // arranque + punto para la CPU
          if (g.inHall) { try { g.exitHall(); } catch (e) { /* */ } }
          g.mode = 'match'; g.rules.mode = 'match';
          g.rules.startMatch('match'); g.rules.bestOf = 3;
          g.resetToss();
          g.rules.scorePlayer = 3; g.rules.scoreAi = 10;
          const i1 = g.rules.applyPoint('ai', 'out');
          out.stateTrasPunto = g.rules.state;
          out.intentsPunto = JSON.stringify(i1);
          // árbitro a mano: 6 pasos de 0,5 s (pausa 2,2 s)
          const pasos = [];
          for (let i = 0; i < 6; i++) {
            const its = g.rules.update(0.5);
            g.processIntents(its);
            pasos.push(g.rules.state + '/' +
              (g.rules.gamesAi | 0) + '/' + (g.rules.gamesPlayer | 0));
          }
          out.pasosMano = pasos;
          out.stateFinal = g.rules.state;
          out.bannerVisible = !!(g.fanfareBanner &&
            g.fanfareBanner.group.visible);
          out.finPend = g._finPend ? Math.round(g._finPend.t * 10) / 10 : null;
          // ¿corre el bucle? dt del animate: mira lastTime dos frames
          const t0 = g.lastTime;
          return new Promise((rv) => setTimeout(() => {
            out.dtbucle = g.lastTime - t0;
            rv(out);
          }, 500));
        }""")
        for k, v in d.items():
            print(f'  {k}: {v}')
        print('  pageerrors:', len(errs), errs[:2])
        await b.close()


sys.exit(asyncio.run(main()))
