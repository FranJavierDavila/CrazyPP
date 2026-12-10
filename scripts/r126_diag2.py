#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Diagnóstico 2: el camino yaFue (2.ª carga) — banner sí, sin bucle."""
import asyncio
from pathlib import Path

URL = 'http://localhost:3007/game.html'
RAIZ = Path('/home/z/my-project')

INIT = "sessionStorage.setItem('ppAutoVer', '99.99.99-FAKE');"


async def main():
    from playwright.async_api import async_playwright
    pv = RAIZ / 'public' / 'PAGES-VERSION.txt'
    real = pv.read_text(encoding='utf-8')
    pv.write_text('version=99.99.99-FAKE\n', encoding='utf-8')
    try:
        async with async_playwright() as p:
            br = await p.chromium.launch(args=['--enable-unsafe-swiftshader'])
            ctx = await br.new_context(viewport={'width': 800, 'height': 600})
            await ctx.add_init_script(INIT)
            pg = await ctx.new_page()
            await pg.goto(URL, wait_until='domcontentloaded')
            await pg.wait_for_function('() => window.__PP_GAME', timeout=60000)
            await asyncio.sleep(6)
            out = await pg.evaluate("""
            () => ({
              banner: !!document.getElementById('ppAvisoVer'),
              bannerTxt: (document.getElementById('ppAvisoVer') || {})
                .textContent || null,
              overlay: !!document.getElementById('ppAutoVerAviso'),
              ss: sessionStorage.getItem('ppAutoVer'),
              ver: window.__PP_VERSION,
            })
            """)
            print({'yaFue': out})
            await br.close()
    finally:
        pv.write_text(real, encoding='utf-8')

asyncio.run(main())
