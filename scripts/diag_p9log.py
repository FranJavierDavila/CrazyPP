#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""diag_p9log.py — lee el log del paso 9 instrumentado durante un partido
de campeonato real. Uso: python3 diag_p9log.py <base> <champ>
"""
import asyncio
import json
import sys
from playwright.async_api import async_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:3143/game.html'
CHAMP = sys.argv[2] if len(sys.argv) > 2 else 'locura'


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(
            args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
        ctx = await browser.new_context(viewport={'width': 1280, 'height': 800})
        pagina = await ctx.new_page()
        await pagina.goto(BASE, wait_until='load', timeout=60000)
        await pagina.wait_for_function(
            '() => window.__PP_GAME && window.__PP_VERSION', timeout=120000)
        await pagina.wait_for_function(
            '() => window.__PP_GAME._avatGlb && '
            'Object.keys(window.__PP_GAME._avatGlb.skins||{}).length >= 10',
            timeout=60000)
        await pagina.wait_for_function(
            '() => window.__PP_GAME.champs && window.__PP_GAME.champs._idxListo',
            timeout=60000)
        await pagina.evaluate(f'''async () => {{
            window.__p9log = [];
            await window.__PP_GAME.champs.launch('{CHAMP}');
        }}''')
        await pagina.evaluate('''() => {
            const G = window.__PP_GAME;
            window.__pp2DPlay = true;
            G.inHall = false;
            if (G.menuGroup) G.menuGroup.visible = false;
            G.menuOpen = false;
            G.rules.bestOf = 3;
            G.rules.startMatch('match');
            if (G.resetToss) G.resetToss();
        }''')
        await pagina.wait_for_timeout(9000)
        res = await pagina.evaluate('''() => {
            const L = window.__p9log || [];
            const G = window.__PP_GAME;
            // resumen: primeras 3, últimas 3 y TODOS los valores distintos
            const distintos = {};
            for (const e of L) {
                const k = JSON.stringify([e.idT, e.rid, e.champTgt, e.lsSkin,
                    e.tgt, e.skinId, e.tiene, e.esG, e.esMiCtrl]);
                distintos[k] = (distintos[k] || 0) + 1;
            }
            return { total: L.length, primeros: L.slice(0, 3),
                ultimos: L.slice(-3), combinaciones: distintos,
                skinFinal: G._avatGlb.skinId, activeId: G.champs.activeId };
        }''')
        print(json.dumps(res, indent=2, ensure_ascii=False))
        await browser.close()


asyncio.run(main())
