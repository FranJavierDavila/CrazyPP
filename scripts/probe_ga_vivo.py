#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""GA2 · sonda EN VIVO del puente GameAnalytics con las CLAVES REALES del build.

A diferencia de probe_ga_r127.py (hermética: claves de mentira + red de GA
bloqueada), esta sonda arranca el juego desde public/ SIN override de
localStorage — las claves que viajan son las del build (window.PP_GA) — y
PERMITE el tráfico a api.gameanalytics.com (todo lo demás externo sigue
bloqueado). Afirma:

  · __PP_TELE.st.ga === 'on' (puente inicializado con las claves del build)
  · la petición init a api.gameanalytics.com/v2/<game_key>/init responde 200
    (claves VÁLIDAS: un game key falso da 401/403)
  · al menos UN lote de eventos responde 200 (batching del SDK a 10 s:
    session_start + crazypp:ciclo:boot:2d salen en el primer lote)
  · 0 pageerrors

Salidas: scripts/probe_out/ga_vivo_resumen.txt + resumen PASS/FAIL.
"""
import asyncio
import http.server
import socketserver
import threading
import sys
from pathlib import Path

RAIZ = Path('/home/z/my-project')
PUBLIC = RAIZ / 'public'
PORT = 3013
OUT = RAIZ / 'scripts' / 'probe_out' / 'ga_vivo_resumen.txt'
GA_API = 'api.gameanalytics.com'


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=str(PUBLIC), **kw)

    def log_message(self, *a):  # silencio
        pass


def serve():
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(('127.0.0.1', PORT), Handler) as httpd:
        httpd.serve_forever()


async def main():
    resultados = []

    def chk(cond, etiqueta):
        resultados.append((bool(cond), etiqueta))
        print(('  ✓ ' if cond else '  ✗ FALLO ') + etiqueta)

    threading.Thread(target=serve, daemon=True).start()
    await asyncio.sleep(0.4)

    from playwright.async_api import async_playwright
    ga_peticiones = []          # (url, status, cuerpo)
    pageerrors = []

    async with async_playwright() as p:
        browser = await p.chromium.launch(args=[
            '--enable-unsafe-swiftshader',
            '--autoplay-policy=no-user-gesture-required',
        ])
        page = await browser.new_page(viewport={'width': 1280, 'height': 800})
        page.on('pageerror', lambda e: pageerrors.append(str(e)))

        async def captura(resp):
            try:
                if GA_API in resp.url:
                    cuerpo = await resp.text()
                    ga_peticiones.append((resp.url, resp.status, cuerpo))
            except Exception:
                ga_peticiones.append((getattr(resp, 'url', '?'),
                                      getattr(resp, 'status', 0), ''))

        page.on('response', lambda r: asyncio.ensure_future(captura(r)))

        async def ruta(route):
            url = route.request.url
            if GA_API in url:
                return await route.continue_()
            if url.startswith(f'http://127.0.0.1:{PORT}') or url.startswith(f'http://localhost:{PORT}'):
                return await route.continue_()
            return await route.abort()   # todo lo demás externo, fuera

        await page.route('**/*', ruta)
        await page.goto(f'http://127.0.0.1:{PORT}/game.html',
                        wait_until='domcontentloaded', timeout=45000)

        # el juego y el puente deben quedar 'on' con las claves del build
        st_ga = None
        for _ in range(90):          # hasta ~90 s
            await asyncio.sleep(1)
            try:
                st_ga = await page.evaluate(
                    "(window.__PP_TELE && window.__PP_TELE.st) ? window.__PP_TELE.st.ga : undefined")
                juego = await page.evaluate("!!window.__PP_GAME")
                if juego and st_ga == 'on':
                    break
            except Exception:
                pass
        chk(st_ga == 'on',
            f"puente GA 'on' con claves del build (st.ga={st_ga!r})")

        # espera a que el SDK dispare init y el primer lote de eventos (10 s)
        for _ in range(40):
            await asyncio.sleep(1)
            if any('/events' in u for u, _, _ in ga_peticiones):
                break

        await browser.close()

    inits = [(u, s, b) for u, s, b in ga_peticiones if '/init' in u]
    events = [(u, s, b) for u, s, b in ga_peticiones if '/events' in u]
    chk(len(inits) >= 1, f"petición init a GA enviada ({len(inits)})")
    chk(all(s in (200, 201) for _, s, _ in inits),
        f"init aceptado 200/201 (estados: {[s for _, s, _ in inits]})")
    chk(len(events) >= 1, f"lote de eventos enviado ({len(events)})")
    chk(all(s == 200 for _, s, _ in events),
        f"eventos responde 200 (estados: {[s for _, s, _ in events]})")
    chk(not pageerrors, f"0 pageerrors ({len(pageerrors)}: {pageerrors[:2]})")

    pas = sum(1 for c, _ in resultados if c)
    fal = len(resultados) - pas
    with open(OUT, 'w', encoding='utf-8') as f:
        f.write('GA2 · sonda EN VIVO GameAnalytics (claves reales del build)\n'
                f"PASS: {pas} · FAIL: {fal}\n\n")
        for u, s, b in ga_peticiones:
            f.write(f'[{s}] {u[:110]}\n')
        if events:
            f.write('\ncuerpo de la respuesta de eventos (1.ª):\n')
            f.write((events[0][2] or '')[:400] + '\n')
        f.write('\n')
        for c, e in resultados:
            f.write(('✓ ' if c else '✗ ') + e + '\n')
    print(f"\nSONDA VIVO: PASS {pas} · FAIL {fal} → {OUT.name}")
    return 0 if fal == 0 else 1


if __name__ == '__main__':
    sys.exit(asyncio.run(main()))
