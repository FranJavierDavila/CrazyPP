#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""GA2 · sonda de PRODUCCIÓN: el juego EN VIVO de GitHub Pages inicializa
GameAnalytics con las claves reales y GA acepta sus eventos.

Carga https://franjavierdavila.github.io/CrazyPP/game.html (sin override de
localStorage), deja pasar SOLO el tráfico al origen en vivo y a
api.gameanalytics.com, y afirma: st.ga==='on' · init 200/201 · eventos 200 ·
0 pageerrors. Salida: scripts/probe_out/ga_prod_resumen.txt.
"""
import asyncio
import sys

OUT = '/home/z/my-project/scripts/probe_out/ga_prod_resumen.txt'
URL = 'https://franjavierdavila.github.io/CrazyPP/game.html'
GA_API = 'api.gameanalytics.com'
ORIGEN = 'franjavierdavila.github.io'


async def main():
    resultados = []

    def chk(cond, etiqueta):
        resultados.append((bool(cond), etiqueta))
        print(('  ✓ ' if cond else '  ✗ FALLO ') + etiqueta)

    from playwright.async_api import async_playwright
    ga_peticiones = []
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
                    ga_peticiones.append((resp.url, resp.status, cuerpo[:200]))
            except Exception:
                ga_peticiones.append((getattr(resp, 'url', '?'),
                                      getattr(resp, 'status', 0), ''))

        page.on('response', lambda r: asyncio.ensure_future(captura(r)))

        async def ruta(route):
            url = route.request.url
            if GA_API in url or ORIGEN in url:
                return await route.continue_()
            return await route.abort()

        await page.route('**/*', ruta)
        await page.goto(URL, wait_until='domcontentloaded', timeout=60000)

        st_ga = None
        for _ in range(90):
            await asyncio.sleep(1)
            try:
                st_ga = await page.evaluate(
                    "(window.__PP_TELE && window.__PP_TELE.st) ? window.__PP_TELE.st.ga : undefined")
                juego = await page.evaluate("!!window.__PP_GAME")
                if juego and st_ga == 'on':
                    break
            except Exception:
                pass
        chk(st_ga == 'on', f"puente GA 'on' EN PRODUCCIÓN (st.ga={st_ga!r})")

        for _ in range(40):
            await asyncio.sleep(1)
            if any('/events' in u for u, _, _ in ga_peticiones):
                break
        await browser.close()

    inits = [(u, s, b) for u, s, b in ga_peticiones if '/init' in u]
    events = [(u, s, b) for u, s, b in ga_peticiones if '/events' in u]
    chk(len(inits) >= 1, f"init enviado desde producción ({len(inits)})")
    chk(all(s in (200, 201) for _, s, _ in inits),
        f"init aceptado (estados: {[s for _, s, _ in inits]})")
    chk(len(events) >= 1, f"lote de eventos enviado ({len(events)})")
    chk(all(s == 200 for _, s, _ in events),
        f"eventos aceptados (estados: {[s for _, s, _ in events]})")
    chk(not pageerrors, f"0 pageerrors ({pageerrors[:2]})")

    pas = sum(1 for c, _ in resultados if c)
    fal = len(resultados) - pas
    with open(OUT, 'w', encoding='utf-8') as f:
        f.write('GA2 · sonda de PRODUCCIÓN (game.html EN VIVO de GitHub Pages)\n'
                f"PASS: {pas} · FAIL: {fal}\n\n")
        for u, s, b in ga_peticiones:
            f.write(f'[{s}] {u[:110]}\n')
        f.write('\n')
        for c, e in resultados:
            f.write(('✓ ' if c else '✗ ') + e + '\n')
    print(f"\nSONDA PROD: PASS {pas} · FAIL {fal}")
    return 0 if fal == 0 else 1


if __name__ == '__main__':
    sys.exit(asyncio.run(main()))
