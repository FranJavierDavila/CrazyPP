#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
probe_contratos_fix.py — batería de contratos del fix AVT5 (fase 324):
  A. los 7 métodos existen y responden
  B. _av3Libre(clown) NO lanza y respeta el candado (campeonato)
  C. _champJugado: false sin registros · true con pp_arcade_stage
  D. _av3Comprable: clown false → tras «jugado» true · maquina true
  E. _av3dGana: otorga ×1 (idempotente), persiste en pp_av3d_ganados
  F. _avRivalId: mapa de identidades (outlaw→forajido, zombie→zombi,
     clown→clown, wizard→wizard, player→'' y champ activo manda)
  G. _av3ChampSkin: '' si no está en catálogo; el id si lo está
  H. _av3dLockTxt con clave i18n viva
Uso: python3 probe_contratos_fix.py <base> <etiqueta>
"""
import asyncio
import json
import sys
from playwright.async_api import async_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:3143/game.html'
ETIQUETA = sys.argv[2] if len(sys.argv) > 2 else 'FIX'


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
        ctx = await browser.new_context(viewport={'width': 1280, 'height': 800})
        pagina = await ctx.new_page()
        errs = []
        pagina.on('pageerror', lambda e: errs.append(str(e)[:200]))
        await pagina.goto(BASE, wait_until='load', timeout=60000)
        await pagina.wait_for_function('() => window.__PP_GAME && window.__PP_VERSION',
                                       timeout=120000)
        # esperar el catálogo v2 (10 skins) para probar los contratos reales
        await pagina.wait_for_function(
            '() => window.__PP_GAME._avatGlb && '
            'Object.keys(window.__PP_GAME._avatGlb.skins||{}).length >= 10',
            timeout=30000)
        res = await pagina.evaluate('''async () => {
            const G = window.__PP_GAME;
            const out = {};
            // A
            out.existencias = ['_avRivalId', '_av3ChampSkin', '_av3dGanados',
                '_champJugado', '_av3dGana', '_av3Comprable', '_av3dLockTxt']
                .map((n) => typeof G[n]).join(',');
            // B
            const clown = (G._av3Lista() || []).find((s) => s.id === 'clown');
            out.clownCampeonato = clown ? clown.campeonato || null : null;
            try { out.libreClownSinNada = G._av3Libre(clown); }
            catch (e) { out.libreClownSinNada = 'LANZA ' + e.message; }
            // C
            out.champJugadoLocuraLimpio = G._champJugado('locura');
            localStorage.setItem('pp_arcade_stage', '2');
            out.champJugadoLocuraConStage = G._champJugado('locura');
            localStorage.removeItem('pp_arcade_stage');
            out.champJugadoOesteLimpio = G._champJugado('oeste');
            // D
            out.comprableClownSinJugar = G._av3Comprable(clown);
            localStorage.setItem('pp_arcade_wins', '3');
            out.comprableClownJugado = G._av3Comprable(clown);
            localStorage.removeItem('pp_arcade_wins');
            const maquina = (G._av3Lista() || []).find((s) => s.id === 'maquina');
            out.comprableMaquina = G._av3Comprable(maquina);
            // E
            localStorage.removeItem('pp_av3d_ganados');
            out.ganaClown1 = G._av3dGana('clown');
            out.ganaClown2 = G._av3dGana('clown');
            out.ganadosGuardados = localStorage.getItem('pp_av3d_ganados');
            out.libreClownGanado = G._av3Libre(clown);
            localStorage.removeItem('pp_av3d_ganados');
            // F
            out.rivalId = {
                clown: G._avRivalId('clown'), wizard: G._avRivalId('wizard'),
                outlaw: G._avRivalId('outlaw'), zombie: G._avRivalId('zombie'),
                player: G._avRivalId('player'),
                halloween_rival: G._avRivalId('halloween_rival'),
                estacion: G._avRivalId('estacion_orbital_rival'),
            };
            // G
            out.champSkin = { clown: G._av3ChampSkin('clown'),
                fantasma: G._av3ChampSkin('noexiste'),
                vacio: G._av3ChampSkin('') };
            // H
            out.lockTxt = G._av3dLockTxt('locura');
            return out;
        }''')
        print(json.dumps(res, indent=2, ensure_ascii=False))
        print(f'{ETIQUETA}: pageerrors ({len(errs)}):', errs[:5] or 'ninguno')
        # veredicto
        ok = (res['existencias'] == 'function,function,function,function,function,function,function'
              and res['libreClownSinNada'] is False
              and res['champJugadoLocuraLimpio'] is False
              and res['champJugadoLocuraConStage'] is True
              and res['comprableClownSinJugar'] is False
              and res['comprableClownJugado'] is True
              and res['comprableMaquina'] is True
              and res['ganaClown1'] is True and res['ganaClown2'] is False
              and res['libreClownGanado'] is True
              and res['rivalId']['outlaw'] == 'forajido'
              and res['rivalId']['zombie'] == 'zombi'
              and res['rivalId']['clown'] == 'clown'
              and res['rivalId']['wizard'] == 'wizard'
              and res['champSkin']['clown'] == 'clown'
              and res['champSkin']['fantasma'] == ''
              and 'Campeonato' in res['lockTxt'] or 'Locura' in res['lockTxt'])
        print(f'PROBE CONTRATOS [{ETIQUETA}]:', 'PASS' if ok else 'REVISAR')
        await browser.close()


if __name__ == '__main__':
    asyncio.run(main())
