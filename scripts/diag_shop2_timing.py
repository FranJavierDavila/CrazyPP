#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""SHOP2 · DIAGNÓSTICO temporal: muestrea cada 500 ms el estado interno de
la tienda (promos cargadas, malla nacida, ticks, alarmas) para ver CUÁNDO
nace la malla y por qué la sonda r233 la leyó nula."""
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
          // contador de ticks de la tienda (hook liviano)
          g.__tickN = 0;
          const oT = g._shopTick.bind(g);
          g._shopTick = (a) => { g.__tickN++; return oT(a); };
        }""")
        print('t(s) · menu page · shop.ok · promos · malla · texCache · '
              'ticks · alarmas · cicloIdx')
        for i in range(20):
            st = await pg.evaluate("""() => {
              const g = window.__PP_GAME;
              const SH = g.constructor.SHOP;
              const k = SH.base + 'promo_default';
              return {
                open: g.menuOpen, page: g.menuPage,
                ok: !!(g._shopImgs && g._shopImgs.ok),
                lis: (g._shopPromoLis || []).length,
                img: !!g._uiCv[k],
                malla: !!g._shopMallaP,
                tex: !!g._uiVivaTex(SH.base + 'promo_default'),
                ticks: g.__tickN, alarmas: g.__alarmaN || 0,
                idx: g._shopPromoIdx
              };
            }""")
            print(f'{(i * 0.5 + 1.5):5.1f} · {st["open"]} {st["page"]:7s} · '
                  f'{st["ok"]} · {st["lis"]} · {st["img"]} · '
                  f'malla={st["malla"]} tex={st["tex"]} · '
                  f'ticks={st["ticks"]} · al={st["alarmas"]} · idx={st["idx"]}')
            await pg.wait_for_timeout(500)
        await b.close()


if __name__ == '__main__':
    asyncio.run(main())
