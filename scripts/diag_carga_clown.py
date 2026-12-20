#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""diag_carga_clown.py — ¿carga el GLB del clown si se pide directamente?
Uso: python3 diag_carga_clown.py <base>
"""
import asyncio
import json
import sys
from playwright.async_api import async_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:3143/game.html'


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(
            args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
        ctx = await browser.new_context(viewport={'width': 1280, 'height': 800})
        pagina = await ctx.new_page()
        errs = []
        pagina.on('pageerror', lambda e: errs.append(str(e)[:300]))
        await pagina.goto(BASE, wait_until='load', timeout=60000)
        await pagina.wait_for_function(
            '() => window.__PP_GAME && window.__PP_VERSION', timeout=120000)
        await pagina.wait_for_function(
            '() => window.__PP_GAME._avatGlb && '
            'Object.keys(window.__PP_GAME._avatGlb.skins||{}).length >= 10',
            timeout=60000)
        res = await pagina.evaluate('''async () => {
            const G = window.__PP_GAME;
            const out = {};
            out.skin0 = G._avatGlb.skinId;
            out.specClown = G._avatGlb.skins.clown ?
              { url: G._avatGlb.skins.clown.url,
                preset: G._avatGlb.skins.clown.preset,
                alturaM: G._avatGlb.skins.clown.alturaM } : null;
            out.miAvatar = G.miAvatar3DId();
            // llamada DIRECTA al cauce de carga (el mismo que usa el paso 9)
            try {
                G._avCargarSkin(G._avatGlb, 'clown');
                await new Promise((r) => setTimeout(r, 9000));
            } catch (e) { out.err = String(e); }
            out.skin1 = G._avatGlb.skinId;
            out.listo1 = G._avatGlb.listo;
            out.root1 = !!(G._avatGlb.root && G._avatGlb.root.parent);
            out.skinOrder = G._avatGlb._skinOrder;
            out.AVIK = !!globalThis.PP_AVIK && !!globalThis.PP_AVIK.api;
            return out;
        }''')
        print(json.dumps(res, indent=2, ensure_ascii=False))
        print('pageerrors:', len(errs))
        for e in errs[:6]:
            print('  ·', e)
        await browser.close()


asyncio.run(main())
