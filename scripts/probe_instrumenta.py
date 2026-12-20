#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
probe_instrumenta.py — instrumenta _avatarTick en vivo: ¿se llama? ¿lanza
el paso 9? ¿qué freezeT/menuFrozen hay? Uso:
  python3 probe_instrumenta.py <base> <etiqueta>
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
        pagina.on('pageerror', lambda e: pageerrors.append(str(e)[:260]))
        await pagina.goto(BASE, wait_until='load', timeout=60000)
        await pagina.wait_for_function('() => window.__PP_GAME && window.__PP_VERSION',
                                       timeout=120000)

        # instrumentar ANTES de entrar en jugar
        await pagina.evaluate('''() => {
            const G = window.__PP_GAME;
            const orig = G._avatarTick.bind(G);
            window.__tick = { n: 0, err: null, stack: '' };
            G._avatarTick = function (dt) {
                window.__tick.n++;
                try { return orig(dt); }
                catch (e) {
                    window.__tick.err = String(e.message || e);
                    window.__tick.stack = String(e.stack || '').slice(0, 400);
                    throw e;
                }
            };
        }''')

        await pagina.evaluate('''() => {
            const G = window.__PP_GAME;
            window.__pp2DPlay = true;
            G.inHall = false;
            G.menuOpen = false;
            if (G.menuGroup) G.menuGroup.visible = false;
            G.rules.bestOf = 3;
            G.rules.startMatch('match');
            if (G.resetToss) G.resetToss();
        }''')
        print(f'{ETIQUETA}: partido en marcha (instrumentado)')
        await pagina.wait_for_timeout(5000)
        st = await pagina.evaluate('''() => {
            const G = window.__PP_GAME;
            return { tick: window.__tick,
                     freezeT: G.freezeT,
                     state: G.rules.state,
                     presenting: G.renderer.xr.isPresenting,
                     avatGlbListo: G._avatGlb ? !!G._avatGlb.listo : null,
                     glbRoot: G._avatGlb ? !!G._avatGlb.root : null,
                     vrMirror: !!G._avVrMirror,
                     peerAv: G._peerAvatar3DId || null };
        }''')
        print(f'{ETIQUETA}: {st}')
        print(f'{ETIQUETA}: pageerrors ({len(pageerrors)}):')
        for e in pageerrors[:8]:
            print('   ·', e)
        await browser.close()


if __name__ == '__main__':
    asyncio.run(main())
