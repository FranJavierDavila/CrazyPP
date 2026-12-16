#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""r249 · SHOP5 · SONDA EN (proceso SEPARADO — lección r246/EPIPE):
arranque directo en inglés y verificación de los tres encargos:
  · mini-cartela alineada arriba (hit page:tienda con y=-6)
  · conmutador en Ajustes › Visuales con rótulo EN
  · 0 pageerrors
Captura r249_main_en.png en scripts/probe_out/."""
import asyncio
import functools
import http.server
import socketserver
import sys
import threading
import time
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
SAL = RAIZ / 'scripts' / 'probe_out'
PUERTO = 8756
FAKE = RAIZ / 'scripts' / 'xr_fake_session.js'

ok_n = 0
ko_n = 0


def afirma(nombre, cond, extra=''):
    global ok_n, ko_n
    if cond:
        ok_n += 1
        print(f'  ✓ {nombre}' + (f' · {extra}' if extra else ''))
    else:
        ko_n += 1
        print(f'  ✗ FALLO {nombre}' + (f' · {extra}' if extra else ''))


def sirve():
    class Silencio(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass

        def handle_one_request(self):
            try:
                super().handle_one_request()
            except (ConnectionResetError, BrokenPipeError):
                self.close_connection = True

    handler = functools.partial(Silencio, directory=str(RAIZ / 'public'))
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(('127.0.0.1', PUERTO), handler) as httpd:
        httpd.serve_forever()


async def main():
    SAL.mkdir(parents=True, exist_ok=True)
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
        pg = await b.new_page(viewport={'width': 2200, 'height': 840})
        await pg.add_init_script(
            "window.__PP_KEEP_FRAMEBUFFER = true;"
            "localStorage.setItem('pp_lang','en');")
        await pg.add_init_script(FAKE.read_text(encoding='utf-8'))
        errores = []
        pg.on('pageerror', lambda e: errores.append(str(e)))
        await pg.goto(f'http://127.0.0.1:{PUERTO}/game.html',
                      wait_until='domcontentloaded')
        await pg.wait_for_function(
            '() => window.__PP_GAME && window.__PP_VERSION', timeout=90000)
        await pg.wait_for_timeout(900)
        await pg.evaluate("""async () => {
          const g = window.__PP_GAME;
          document.querySelectorAll('#overlay > div').forEach((d) => d.remove());
          if (!g.menuOpen) g.toggleMenu();
        }""")
        try:
            await pg.wait_for_function(
                '() => window.__PP_GAME && window.__PP_GAME._shopImgs && '
                'window.__PP_GAME._shopImgs.ok', timeout=60000)
        except Exception:
            pass
        await pg.wait_for_timeout(1500)
        await pg.screenshot(path=str(SAL / 'r249_main_en.png'))
        print('  · captura r249_main_en.png')
        enHit = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const hit = g.menuRects.find((r) => r.id === 'page:tienda');
          return { hit: !!hit, y: hit ? hit.y : null,
            on: g.shopSalonOn === true };
        }""")
        afirma('EN·mini-cartela alineada arriba (y=-6)',
               enHit['hit'] and enHit['y'] == -6)
        afirma('EN·conmutador por defecto SÍ', enHit['on'])
        await pg.evaluate("(p) => { const g = window.__PP_GAME;"
                          " g.menuPage = p; g.drawMenu(); }", 'optsVisual')
        await pg.wait_for_timeout(700)
        filaEn = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const i = g.menuRects.findIndex((r) => r.id === 'shopSalon');
          return { has: i >= 0, et: i >= 0 ? (g.menuRects[i].et || '') : '' };
        }""")
        afirma('EN·fila del conmutador presente',
               bool(filaEn['has']), filaEn['et'])
        if errores:
            print('· PAGEERRORS:', errores[:5])
        afirma('EN·0 pageerrors', not errores)
        print(f'\nR249 SONDA EN · {ok_n} OK · {ko_n} FALLOS')
        import os as _os
        _os._exit(0 if ko_n == 0 else 1)


if __name__ == '__main__':
    asyncio.run(main())
