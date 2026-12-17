#!/usr/bin/env python3
"""SONDA r258c4b · CAPTURAS con el ABRIDOR CANÓNICO del juego.

El menú es un grupo 3D: hay que nacerlo como el flujo real (menuFxInicia
'in' + anchorMenu(true) + drawMenu) para que se vea en el render.

Uso: python3 scripts/shots_cartelas_r258b.py  (:3000)
"""
import asyncio
import os
import sys

from playwright.async_api import async_playwright

ESTADOS = [
    ('main', 'main'),
    ('multi', 'multi'),
    ('elegir', 'multi'),     # + _mjCrear
    ('opts', 'opts'),
    ('perfil', 'perfil'),
    ('champs', 'champuno'),
]
EXTRA = {
    'elegir': "G._mjCrear=true;",
}


async def main():
    async with async_playwright() as pw:
        browser = await pw.chromium.launch()
        page = await browser.new_page(viewport={'width': 1480,
                                                'height': 820})
        errs = []
        page.on('pageerror', lambda e: errs.append(str(e)))
        await page.route('**/actualizar.html*',
                         lambda route: route.abort())
        await page.goto('http://localhost:3000/game.html',
                        wait_until='load', timeout=60000)
        try:
            await page.wait_for_function(
                '() => !!window.__game && !!window.__game.menuGroup',
                timeout=45000)
        except Exception:
            pass
        await page.wait_for_timeout(4000)

        os.makedirs('/tmp/render', exist_ok=True)
        for nombre, pag in ESTADOS:
            js = """(pag) => {
              const G = window.__game;
              G._finCierra && G._finCierra(true);
              G.menuPage = pag; G.menuSec = '';
              G.menuOpen = true; G.menuPin = true;
              G.menuHover = [-1, -1];
              G._mjMode = null; G._mjCrear = null;
              G._salaEnEspera = false;
              G.net.status = 'off'; G.net.online = false; G.net.role = null;
              %s
              G.menuFxInicia('in');
              G.anchorMenu(true);
              G.drawMenu();
            }""" % EXTRA.get(nombre, '')
            try:
                await page.evaluate(js, pag)
            except Exception as e:
                print('· %s: EXCEPTION %s' % (nombre, str(e)[:120]))
                continue
            await page.wait_for_timeout(900)
            await page.screenshot(path='/tmp/render/b_%s.jpg' % nombre,
                                  quality=62, type='jpeg')
            print('· captura %s ok' % nombre)
        print('pageerrors: %d' % len(errs))
        await browser.close()


if __name__ == '__main__':
    sys.exit(asyncio.run(main()))
