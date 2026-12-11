#!/usr/bin/env python3
"""SONDA r258c4 · CAPTURAS DE PANTALLA de las cartelas clave.

El volcado de rects no ve arte pintado sin hit. Capturo el render REAL de:
main, multi (landing), elegir modo, opts, perfil, champs → JPEG en
/tmp/render/ para inspección visual.

Uso: python3 scripts/shots_cartelas_r258.py  (:3000)
"""
import asyncio
import sys

from playwright.async_api import async_playwright

ESTADOS = [
    ('main', """() => { const G=window.__game; G.menuOpen=true;
        G.menuPage='main'; G._menuConchaPintada=false; G.menuHover=[];
        G.drawMenu(); }"""),
    ('multi', """() => { const G=window.__game; G.menuOpen=true;
        G.menuPage='multi'; G._menuConchaPintada=false; G.menuHover=[];
        G._mjMode=null; G._mjCrear=null; G._salaEnEspera=false;
        G.net.status='off'; G.net.online=false; G.net.role=null;
        G.drawMenu(); }"""),
    ('elegir', """() => { const G=window.__game; G.menuOpen=true;
        G.menuPage='multi'; G._menuConchaPintada=false; G.menuHover=[];
        G._mjMode=null; G._mjCrear=true; G._salaEnEspera=false;
        G.net.status='off'; G.net.online=false; G.net.role=null;
        G.drawMenu(); }"""),
    ('opts', """() => { const G=window.__game; G.menuOpen=true;
        G.menuPage='opts'; G._menuConchaPintada=false; G.menuHover=[];
        G.drawMenu(); }"""),
    ('perfil', """() => { const G=window.__game; G.menuOpen=true;
        G.menuPage='perfil'; G._menuConchaPintada=false; G.menuHover=[];
        G.drawMenu(); }"""),
    ('champs', """() => { const G=window.__game; G.menuOpen=true;
        G.menuPage='champuno'; G._menuConchaPintada=false; G.menuHover=[];
        G.drawMenu(); }"""),
]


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
        await page.wait_for_timeout(4000)   # da tiempo a la precarga de arte

        import os
        os.makedirs('/tmp/render', exist_ok=True)
        for nombre, js in ESTADOS:
            try:
                await page.evaluate(js)
            except Exception as e:
                print('· %s: EXCEPTION %s' % (nombre, str(e)[:120]))
                continue
            await page.wait_for_timeout(700)
            await page.screenshot(
                path='/tmp/render/%s.jpg' % nombre,
                quality=62, type='jpeg')
            print('· captura %s ok' % nombre)
        print('pageerrors: %d' % len(errs))
        await browser.close()


if __name__ == '__main__':
    sys.exit(asyncio.run(main()))
