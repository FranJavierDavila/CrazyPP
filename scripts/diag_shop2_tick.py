#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""SHOP2 · DIAGNÓSTICO 2: registra cada llamada real de _shopTick con su
`ahora`, el latN calculado y si dispara alarma — más el FPS real del bucle."""
import asyncio
import functools
import http.server
import socketserver
import threading
import time
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
PUERTO = 3027
FAKE = RAIZ / 'scripts' / 'xr_fake_session.js'


def sirve():
    class Silencio(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    handler = functools.partial(Silencio, directory=str(RAIZ / 'public'))
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(('127.0.0.1', PUERTO), handler) as httpd:
        httpd.serve_forever()


async def main():
    hilo = threading.Thread(target=sirve, daemon=True)
    hilo.start()
    for _ in range(30):
        try:
            import socket as _s
            _s.create_connection(('127.0.0.1', PUERTO), 0.3).close()
            break
        except OSError:
            time.sleep(0.2)
    from playwright.async_api import async_playwright
    async with async_playwright() as p:
        b = await p.chromium.launch(args=[
            '--enable-unsafe-swiftshader',
            '--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width': 1280, 'height': 800})
        await pg.add_init_script(
            "window.__PP_KEEP_FRAMEBUFFER = true;"
            "localStorage.setItem('pp_lang','es');")
        await pg.add_init_script(FAKE.read_text(encoding='utf-8'))
        await pg.goto(f'http://127.0.0.1:{PUERTO}/game.html',
                      wait_until='domcontentloaded')
        await pg.wait_for_function(
            '() => window.__PP_GAME && window.__PP_VERSION', timeout=60000)
        await pg.wait_for_timeout(1500)
        await pg.evaluate("""async () => {
          const g = window.__PP_GAME;
          document.querySelectorAll('#overlay > div').forEach((d) => d.remove());
          if (!g.menuOpen) g.toggleMenu();
          g.__log = [];
          const oT = g._shopTick.bind(g);
          const oA = g._shopAlarma.bind(g);
          g._shopAlarma = () => {
            g.__log.push(['A', Math.round(performance.now())]);
            return oA();
          };
          g._shopTick = (a) => {
            const SH = g.constructor.SHOP;
            const latN = Math.floor(a / SH.latMs);
            g.__log.push(['T', Math.round(a), latN,
              g._shopLatN, g.menuPage]);
            return oT(a);
          };
        }""")
        await pg.wait_for_timeout(9000)
        log = await pg.evaluate('() => window.__PP_GAME.__log')
        ticks = [e for e in log if e[0] == 'T']
        alarmas = [e for e in log if e[0] == 'A']
        print(f'ticks={len(ticks)} · alarmas={len(alarmas)}')
        if ticks:
            print('primer tick :', ticks[0])
            print('último tick :', ticks[-1])
            paso = [ticks[i + 1][1] - ticks[i][1] for i in
                    range(len(ticks) - 1)]
            print('paso medio entre ticks:', round(sum(paso) / len(paso), 1),
                  'ms · máx', max(paso))
        latNs = sorted(set(t[2] for t in ticks))
        print('latN vistos :', latNs)
        print('alarmas     :', alarmas[:12])
        for t in ticks[-8:]:
            print('  tick', t)
        await b.close()


if __name__ == '__main__':
    asyncio.run(main())
