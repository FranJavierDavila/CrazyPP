#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""diag_paso9.py — diagnóstico en vivo del paso 9 del tick con champ activo.
Envuelve _avCargarSkin y _avRivalId/_av3ChampSkin para registrar llamadas
reales durante 8 s de partida con launch('locura').
Uso: python3 diag_paso9.py <base>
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
        pagina.on('console', lambda m: errs.append(f'[c:{m.type}] {m.text[:200]}')
                  if m.type == 'error' else None)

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

        # hook de instrumentación
        await pagina.evaluate('''() => {
            const G = window.__PP_GAME;
            G.__diag = { cargarSkin: [], rivalId: [], champSkin: [], paso9: [] };
            const cs0 = G._avCargarSkin.bind(G);
            G._avCargarSkin = function (ctrl, id) {
                G.__diag.cargarSkin.push({ id, skinId: ctrl && ctrl.skinId,
                    tieneSkins: !!(ctrl && ctrl.skins && ctrl.skins[id]) });
                return cs0(ctrl, id);
            };
            const av0 = G._avRivalId.bind(G);
            G._avRivalId = function (idT) {
                const r = av0(idT);
                if (G.__diag.rivalId.length < 30)
                    G.__diag.rivalId.push({ idT, r });
                return r;
            };
            const cs1 = G._av3ChampSkin.bind(G);
            G._av3ChampSkin = function (rid) {
                const r = cs1(rid);
                if (G.__diag.champSkin.length < 30)
                    G.__diag.champSkin.push({ rid, r });
                return r;
            };
        }''')

        await pagina.evaluate('''async () => {
            const G = window.__PP_GAME;
            await G.champs.launch('locura');
        }''')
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
        await pagina.wait_for_timeout(8000)
        res = await pagina.evaluate('''() => {
            const G = window.__PP_GAME;
            const avGlb = G._avatGlb;
            let idT_late = null;
            try {
                const man = G._champManActivo();
                idT_late = { activeId: G.champs.activeId,
                             rival: man && man.rival ? man.rival.id : null,
                             avRival: G._avRivalId('player'),
                             champSkin: G._av3ChampSkin('clown'),
                             skinsTieneClown: !!(avGlb && avGlb.skins && avGlb.skins.clown),
                             skinId: avGlb ? avGlb.skinId : null,
                             listo: avGlb ? avGlb.listo : null,
                             peerAv: G._peerAvatar3DId,
                             vrMirror: G._avVrMirror,
                             netOnline: G.net ? G.net.online : null,
                             xrPresenting: G.renderer.xr.isPresenting,
                             pp2DPlay: window.__pp2DPlay,
                             inHall: G.inHall };
            } catch (e) { idT_late = { err: String(e) }; }
            return { diag: G.__diag, estado: idT_late };
        }''')
        print(json.dumps(res, indent=2, ensure_ascii=False))
        print('pageerrors/consola:', len(errs))
        for e in errs[:8]:
            print('  ·', e)
        await browser.close()


asyncio.run(main())
