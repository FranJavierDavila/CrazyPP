#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""FIS3 · sonda viva de RED BLANDA en chromium real: malla segmentada con
instantánea base, __PP_SET_SOFT_NET conmuta en vivo, DIMS.softNet llega al
motor del monolito (mismo objeto), 0 pageerrors."""
import asyncio
import functools
import http.server
import socketserver
import sys
import threading
from pathlib import Path

from playwright.async_api import async_playwright

RAIZ = Path(__file__).resolve().parent.parent
PUBLICO = RAIZ / 'public'

ok_n = [0]
fail_n = [0]

def chk(cond, label, extra=''):
    if cond:
        ok_n[0] += 1
        print(f'  ✓ {label}' + (f' · {extra}' if extra else ''))
    else:
        fail_n[0] += 1
        print(f'  ✗ FALLO: {label}' + (f' · {extra}' if extra else ''))

class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=str(PUBLICO), **kw)
    def log_message(self, *a):
        pass

async def main():
    socketserver.TCPServer.allow_reuse_address = True
    httpd = socketserver.TCPServer(('127.0.0.1', 0), functools.partial(Handler))
    puerto = httpd.server_address[1]
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    url = f'http://127.0.0.1:{puerto}/game.html'

    pageerrors = []
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader',
                                                 '--enable-unsafe-swiftshader'])
        page = await (await browser.new_context(viewport={'width': 1280, 'height': 720})).new_page()
        page.on('pageerror', lambda e: pageerrors.append(str(e)))
        await page.goto(url, wait_until='domcontentloaded', timeout=45000)
        for _ in range(60):
            if await page.evaluate('() => !!(window.__PP_GAME || window.__game)'):
                break
            await asyncio.sleep(0.5)
        chk(bool(await page.evaluate('() => !!(window.__PP_GAME || window.__game)')), 'juego vivo', '')

        dims = await page.evaluate('() => ({ softNet: window.__ppDebug && window.__ppDebug.DIMS ? window.__ppDebug.DIMS.softNet : null })')
        chk(dims['softNet'] == 1, 'DIMS.softNet = 1 en el motor vivo', str(dims))

        hook = await page.evaluate('() => typeof window.__PP_SET_SOFT_NET')
        chk(hook == 'function', '__PP_SET_SOFT_NET disponible', str(hook))

        malla = await page.evaluate('''() => {
          const G = (window.__PP_GAME || window.__game);
          const g = G.tableGroup; if (!g) return null;
          let net = null;
          for (const m of g.children) if (m.name === 'ppTableNet') net = m;
          if (!net) return null;
          const pos = net.geometry.attributes.position;
          return { verts: pos.count, base: !!(net.userData && net.userData.redBase),
                   baseLen: net.userData && net.userData.redBase ? net.userData.redBase.length : 0,
                   z0: Array.from(pos.array).filter((v, i) => i % 3 === 2).reduce((a, b) => a + Math.abs(b), 0) };
        }''')
        chk(bool(malla), 'malla ppTableNet encontrada', str(malla)[:60])
        chk(malla and malla['verts'] == 319, 'retícula FIS3 (29×11 = 319 vértices)', str(malla and malla['verts']))
        chk(malla and malla['base'] and malla['baseLen'] == malla['verts'] * 3,
            'instantánea redBase lista', f'{malla and malla["baseLen"]} floats')
        chk(malla and malla['z0'] == 0, 'malla en reposo PLANA (coste cero)', 'Σ|z| = 0')

        # conmutar en vivo: apagar → 0 · encender → 1 (kill-switch real)
        off = await page.evaluate('() => window.__PP_SET_SOFT_NET(0)')
        on = await page.evaluate('() => window.__PP_SET_SOFT_NET(1)')
        chk(off == 0 and on == 1, 'kill-switch en vivo 0↔1', f'{off}→{on}')

        await asyncio.sleep(4)
        await browser.close()
    httpd.shutdown()
    chk(len(pageerrors) == 0, '0 pageerror', '; '.join(pageerrors[:2]))
    print(f'\nRESULTADO: {ok_n[0]} OK · {fail_n[0]} fallos')
    sys.exit(1 if fail_n[0] else 0)

asyncio.run(main())
