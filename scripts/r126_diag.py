#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Diagnóstico del gate de versión: qué fetch ve la página y qué overlays hay."""
import asyncio
from pathlib import Path

URL = 'http://localhost:3007/game.html'
RAIZ = Path('/home/z/my-project')


async def main():
    from playwright.async_api import async_playwright
    pv = RAIZ / 'public' / 'PAGES-VERSION.txt'
    real = pv.read_text(encoding='utf-8')
    pv.write_text('version=99.99.99-FAKE\n', encoding='utf-8')
    try:
        async with async_playwright() as p:
            br = await p.chromium.launch(args=['--enable-unsafe-swiftshader'])
            pg = await br.new_page(viewport={'width': 800, 'height': 600})
            msgs = []
            pg.on('console', lambda m: msgs.append(m.text[:90]))
            await pg.goto(URL, wait_until='domcontentloaded')
            await pg.wait_for_function('() => window.__PP_GAME', timeout=60000)
            await asyncio.sleep(6)
            out = await pg.evaluate("""
            (async () => {
              const t = await fetch('PAGES-VERSION.txt?cb=' + Date.now(),
                                    { cache: 'no-store' })
                .then((r) => r.text()).catch((e) => 'ERR:' + e);
              return {
                fetchTxt: String(t).slice(0, 60),
                overlay: !!document.getElementById('ppAutoVerAviso'),
                overlayTxt: (document.getElementById('ppAutoVerAviso') || {})
                  .textContent || null,
                banner: !!document.getElementById('ppAvisoVer'),
                ver: window.__PP_VERSION,
                swCtrl: !!(navigator.serviceWorker &&
                           navigator.serviceWorker.controller),
              };
            })()
            """)
            print({'diag': out, 'consola': msgs[:6]})
            await br.close()
    finally:
        pv.write_text(real, encoding='utf-8')

asyncio.run(main())
