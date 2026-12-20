#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
probe_confirma_rotura.py — REPRODUCE «ENTRAR EN JUGAR» REAL (partido en
marcha, activo=true vía __pp2DPlay como los arneses de la casa) y demuestra
el TypeError por frame del paso 9 AVT5 (_avRivalId/_av3ChampSkin ausentes).
Uso: python3 probe_confirma_rotura.py <base> <etiqueta>
"""
import asyncio
import sys
import time
from playwright.async_api import async_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:3141/game.html'
ETIQUETA = sys.argv[2] if len(sys.argv) > 2 else 'AVT5'


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
        ctx = await browser.new_context(viewport={'width': 1280, 'height': 800})
        pagina = await ctx.new_page()
        pageerrors = []
        pagina.on('pageerror', lambda e: pageerrors.append(str(e)[:300]))

        await pagina.goto(BASE, wait_until='load', timeout=60000)
        await pagina.wait_for_function('() => window.__PP_GAME && window.__PP_VERSION',
                                       timeout=120000)
        print(f'{ETIQUETA}: listo · inHall={await pagina.evaluate("() => !!window.__PP_GAME.inHall")}')

        # ENTRAR EN JUGAR — el cauce real de partida en marcha (2D test de
        # la casa: window.__pp2DPlay=true activa el tick como en VR)
        await pagina.evaluate('''() => {
            const G = window.__PP_GAME;
            window.__pp2DPlay = true;
            G.inHall = false;                    // el menú JUGAR saca del hall
            if (G.menuGroup) G.menuGroup.visible = false;
            G.menuOpen = false;
            G.rules.bestOf = 3;
            G.rules.startMatch('match');
            if (G.resetToss) G.resetToss();
        }''')
        print(f'{ETIQUETA}: partido EN MARCHA (cauce real)')
        await pagina.wait_for_timeout(4000)
        st = await pagina.evaluate('''() => {
            const G = window.__PP_GAME;
            return { state: G.rules.state,
                     presenting: G.renderer.xr.isPresenting,
                     enHall: !!G.inHall,
                     skinId: G._avatGlb ? G._avatGlb.skinId : null };
        }''')
        print(f'{ETIQUETA}: estado a los 4 s: {st}')
        print(f'{ETIQUETA}: PAGEERRORS ({len(pageerrors)}):')
        vistos = set()
        for e in pageerrors[:12]:
            marca = e[:120]
            if marca in vistos:
                continue
            vistos.add(marca)
            print('   ·', e[:240])
        await browser.close()
        print(f'\nVEREDICTO [{ETIQUETA}]:',
              'ROTURA CONFIRMADA (TypeError por frame)'
              if pageerrors else 'sin errores')


if __name__ == '__main__':
    asyncio.run(main())
