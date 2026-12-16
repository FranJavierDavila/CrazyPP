"""Captura el dashboard en desktop y mobile + errores de consola JS."""
import asyncio
from playwright.async_api import async_playwright

HTML = 'file:///home/z/my-project/download/ga_dashboard.html'


async def shot(page, path, alto_full=True):
    if alto_full:
        await page.screenshot(path=path, full_page=True)
    else:
        await page.screenshot(path=path)
    print('✓', path)


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        # desktop
        pg = await browser.new_page(viewport={'width': 1440, 'height': 900})
        errores = []
        pg.on('console', lambda m: errores.append(m.text)
              if m.type == 'error' else None)
        pg.on('pageerror', lambda e: errores.append(str(e)))
        await pg.goto(HTML, wait_until='networkidle')
        await pg.wait_for_timeout(900)
        n_charts = await pg.evaluate(
            'document.querySelectorAll("canvas").length')
        print('canvas renderizados:', n_charts)
        await shot(pg, '/tmp/render/ga_desktop.png')
        # mobile
        pm = await browser.new_page(viewport={'width': 375, 'height': 812})
        await pm.goto(HTML, wait_until='networkidle')
        await pm.wait_for_timeout(900)
        scroll = await pm.evaluate(
            'document.documentElement.scrollWidth - window.innerWidth')
        print('desbordamiento horizontal (375px):', scroll, 'px')
        await shot(pm, '/tmp/render/ga_mobile.png')
        await browser.close()
        print('errores de consola:', errores if errores else 'ninguno')


import os
os.makedirs('/tmp/render', exist_ok=True)
asyncio.run(main())
