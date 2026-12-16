"""Captura de metrics.html (consola del dueño) — desktop, modal y mobile."""
import asyncio
import os
from playwright.async_api import async_playwright

os.makedirs('/tmp/render', exist_ok=True)
URL = 'file:///home/z/my-project/public/metrics.html'


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(headless=True)
        pg = await b.new_page(viewport={'width': 1440, 'height': 900})
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script(
            "localStorage.setItem('pp_metricas_ep', 'http://localhost:3007');"
            "localStorage.setItem('pp_metricas_k', 'tel_r');")
        await pg.goto(URL, wait_until='networkidle')
        await pg.wait_for_timeout(2500)
        print('echarts cargado:', await pg.evaluate('typeof echarts !== "undefined"'))
        print('KPIs:', await pg.evaluate(
            "['kEv','kSes','kJug','kVivo','kDur','kFps'].map(i =>"
            "document.getElementById(i).textContent)"))
        print('canvases graficas:', await pg.evaluate(
            "document.querySelectorAll('.graf canvas').length"))
        # abrir perfil de la primera fila de jugadores
        await pg.evaluate("() => { const t = document.getElementById('tJug');"
                          "const r = t && t.querySelector('tr.clic');"
                          "if (r) r.click(); }")
        await pg.wait_for_timeout(1200)
        print('modal abierto:', await pg.evaluate(
            "document.getElementById('velo').classList.contains('abierto')"))
        await pg.screenshot(path='/tmp/render/met_modal.png')
        await pg.keyboard.press('Escape')
        await pg.wait_for_timeout(300)
        await pg.screenshot(path='/tmp/render/met_desktop.png', full_page=True)
        pm = await b.new_page(viewport={'width': 375, 'height': 812})
        pm.on('pageerror', lambda e: errs.append('m:' + str(e)))
        await pm.goto(URL, wait_until='networkidle')
        await pm.wait_for_timeout(2200)
        print('overflow 375px:', await pm.evaluate(
            'document.documentElement.scrollWidth - window.innerWidth'), 'px')
        await pm.screenshot(path='/tmp/render/met_mobile.png', full_page=True)
        print('pageerrors:', errs or 'ninguno')
        await b.close()


asyncio.run(main())
