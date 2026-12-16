"""Captura del dashboard del Telémetro en desktop y mobile + pageerrors."""
import asyncio
import os
from playwright.async_api import async_playwright

os.makedirs('/tmp/render', exist_ok=True)


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(headless=True)
        pg = await b.new_page(viewport={'width': 1440, 'height': 900})
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('file:///home/z/my-project/download/dashboard_telemetria.html',
                      wait_until='networkidle')
        await pg.wait_for_timeout(900)
        print('canvas:', await pg.evaluate(
            'document.querySelectorAll("canvas").length'))
        await pg.screenshot(path='/tmp/render/tel_desktop.png', full_page=True)
        pm = await b.new_page(viewport={'width': 375, 'height': 812})
        await pm.goto('file:///home/z/my-project/download/dashboard_telemetria.html',
                      wait_until='networkidle')
        await pm.wait_for_timeout(900)
        print('overflow 375px:', await pm.evaluate(
            'document.documentElement.scrollWidth - window.innerWidth'), 'px')
        await pm.screenshot(path='/tmp/render/tel_mobile.png', full_page=True)
        print('pageerrors:', errs or 'ninguno')
        await b.close()


asyncio.run(main())
