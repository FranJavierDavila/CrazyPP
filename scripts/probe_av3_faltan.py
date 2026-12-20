#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
probe_av3_faltan.py — ¿existen de verdad los métodos que el paso AVT5 llama?
Prueba directa contra un árbol local: typeof de cada método + el guard real
del paso 9 (¿se ejecuta? ¿lanza?) + una invocación manual de _av3Libre con
un spec del catálogo (con campo campeonato).
Uso: python3 probe_av3_faltan.py <base> <etiqueta>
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
        errs = []
        pagina.on('pageerror', lambda e: errs.append(str(e)[:300]))
        pagina.on('console', lambda m: errs.append(f'[{m.type}] {m.text[:240]}')
                  if m.type == 'error' and 'Failed to load resource' not in (m.text or '') else None)

        await pagina.goto(BASE, wait_until='load', timeout=60000)
        await pagina.wait_for_function('() => window.__PP_GAME && window.__PP_VERSION',
                                       timeout=120000)
        print(f'{ETIQUETA}: listo')
        res = await pagina.evaluate('''() => {
            const G = window.__PP_GAME;
            const nombres = ['_avRivalId', '_av3ChampSkin', '_av3dGanados',
                             '_champJugado', '_av3Libre', '_av3Lista',
                             'miAvatar3DId', '_comprado', '_avat', '_avatGlb'];
            const out = { tipos: {}, avatGlbListo: null, skinsN: 0 };
            for (const n of nombres) out.tipos[n] = typeof G[n];
            try {
                out.avatGlbListo = G._avatGlb ? G._avatGlb.listo : null;
                out.skinsN = G._avatGlb ? Object.keys(G._avatGlb.skins || {}).length : 0;
            } catch (e) { out.errGlb = String(e); }
            // _av3Libre con un spec del catálogo (con campeonato) — el cauce
            // que recorre el paso 9 en cuanto el catálogo v2 está cargado
            try {
                const lista = G._av3Lista();
                const conChamp = lista.find((s) => s.campeonato);
                out.specConChamp = conChamp ? { id: conChamp.id,
                    campeonato: conChamp.campeonato } : null;
                if (conChamp) {
                    try { out.libreConChamp = G._av3Libre(conChamp); }
                    catch (eLibre) { out.libreConChamp = 'LANZA: ' + String(eLibre.message || eLibre); }
                }
                try { out.miAvatar3DId = G.miAvatar3DId(); }
                catch (eMio) { out.miAvatar3DId = 'LANZA: ' + String(eMio.message || eMio); }
            } catch (eL) { out.errLista = String(eL.message || eL); }
            return out;
        }''')
        import json
        print(json.dumps(res, indent=2, ensure_ascii=False))
        print(f'{ETIQUETA}: pageerrors/errores ({len(errs)}):')
        for e in errs[:10]:
            print('   ', e)
        await browser.close()


if __name__ == '__main__':
    asyncio.run(main())
