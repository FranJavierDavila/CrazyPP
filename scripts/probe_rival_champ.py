#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
probe_rival_champ.py — FLUJO REAL DE CAMPEONATO (lo que faltó en fase 324):
launch() del ChampLoader (cauce real) + partido en marcha (__pp2DPlay +
rules.startMatch como los arneses de la casa) y VERIFICAR el skin del rival
3D: Locura→clown · Magia→wizard · Oeste→forajido. Sin champ: LS usuario y
MÁQUINA de serie (comportamiento de serie intacto).

Espera CONDICIONAL del skin (polling — los GLB pesan hasta 13 MB y el
parse/bind en CPU emulada tarda; el guard de carga única _skinReq garantiza
que la carga en vuelo se completa).

Contratos que demuestra:
  A. champs.launch(id) activa activeId y _champManActivo() devuelve el
     manifest del champ (rival.id correcto) — patrón r97.
  B. _avRivalId('player') con champ activo → id del catálogo correcto.
  C. En partido en marcha, el paso 9 viste al rival con el avatar del champ
     (el GLB se descarga y se monta: _avatGlb.skinId == esperado).
  D. El champ manda sobre pp_avatar_skin (LS) — prioridad del espec.
  E. Sin champ: LS usuario / MÁQUINA de serie (no roto).
  F. _rivStyleCalc/_estiloFisicoActivo/_estiloActivo no lanzan con champ.
Uso: python3 probe_rival_champ.py <base> <etiqueta>
"""
import asyncio
import json
import sys
from playwright.async_api import async_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:3143/game.html'
ETIQUETA = sys.argv[2] if len(sys.argv) > 2 else 'RIVAL-CHAMP'

CASOS = [('locura', 'clown'), ('magia', 'wizard'), ('oeste', 'forajido')]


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
        # catálogo v2 (10 skins) + índice de campeonatos cargado
        await pagina.wait_for_function(
            '() => window.__PP_GAME._avatGlb && '
            'Object.keys(window.__PP_GAME._avatGlb.skins||{}).length >= 10',
            timeout=60000)
        await pagina.wait_for_function(
            '() => window.__PP_GAME.champs && window.__PP_GAME.champs._idxListo',
            timeout=60000)
        print(f'{ETIQUETA}: listo · entries champs='
              f'{await pagina.evaluate("() => window.__PP_GAME.champs.entries.length")}')

        res = {'casos': {}}

        async def partido_y_esperar_skin(esperado, timeout_ms=30000):
            """Lanza el partido por el cauce real y espera el skin con polling."""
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
            try:
                await pagina.wait_for_function(
                    f'() => window.__PP_GAME._avatGlb && '
                    f'window.__PP_GAME._avatGlb.skinId === "{esperado}"',
                    timeout=timeout_ms)
                return {'skinId': esperado, 'montado': True}
            except Exception:
                st = await pagina.evaluate(
                    '''() => ({ skinId: window.__PP_GAME._avatGlb ? window.__PP_GAME._avatGlb.skinId : null,
                               skinReq: window.__PP_GAME._avatGlb ? window.__PP_GAME._avatGlb._skinReq : null,
                               state: window.__PP_GAME.rules.state })''')
                return {'skinId': st['skinId'], 'montado': False,
                        '_skinReq': st['skinReq'], 'state': st['state']}

        # E0 · SIN champ: MÁQUINA de serie (sin LS) — comportamiento de serie
        await pagina.evaluate('''() => {
            const G = window.__PP_GAME;
            G.champs.leaveAll ? G.champs.leaveAll() : 0;
            localStorage.removeItem('pp_avatar_skin');
        }''')
        st = await partido_y_esperar_skin('maquina', 20000)
        res['casos']['sin_champ_sinLS'] = st
        print(f'{ETIQUETA}: [sin champ, sin LS] skinId={st["skinId"]} '
              f'montado={st.get("montado")}')

        for champ, esperado in CASOS:
            # D: LS puesto A PROPÓSITO — el champ debe mandar sobre él
            await pagina.evaluate(
                "() => localStorage.setItem('pp_avatar_skin', 'female')")
            ok_launch = await pagina.evaluate(
                f'''async () => {{
                    try {{
                        await window.__PP_GAME.champs.launch('{champ}');
                        return 'ok';
                    }} catch (eL) {{ return 'LANZA ' + eL.message; }}
                }}''')
            # A + B + F · contratos con el champ activo (partido aún sin iniciar)
            contratos = await pagina.evaluate('''() => {
                const G = window.__PP_GAME;
                const man = G._champManActivo ? G._champManActivo() : null;
                let rivStyle = null, estiloFis = null, estiloAct = null;
                try { rivStyle = JSON.stringify(G._rivStyleCalc ? G._rivStyleCalc() : null); } catch (e1) { rivStyle = 'LANZA ' + e1.message; }
                try { estiloFis = G._estiloFisicoActivo ? G._estiloFisicoActivo() : null; } catch (e2) { estiloFis = 'LANZA ' + e2.message; }
                try { estiloAct = G._estiloActivo ? G._estiloActivo() : null; } catch (e3) { estiloAct = 'LANZA ' + e3.message; }
                return {
                    activeId: G.champs.activeId,
                    manRival: man && man.rival ? man.rival.id : null,
                    rivalIdPlayer: G._avRivalId ? G._avRivalId('player') : null,
                    rivStyle: rivStyle,
                    estiloFis: estiloFis,
                    estiloAct: estiloAct ? (estiloAct.id || String(estiloAct)) : null,
                };
            }''')
            # C · partido en marcha por el cauce real → paso 9 viste al rival
            st2 = await partido_y_esperar_skin(esperado, 30000)
            res['casos'][champ] = {'launch': ok_launch, 'contratos': contratos,
                                   'partido': st2}
            print(f'{ETIQUETA}: [{champ}] launch={ok_launch} · man.rival='
                  f'{contratos["manRival"]} · _avRivalId(player)='
                  f'{contratos["rivalIdPlayer"]} · skinId={st2["skinId"]} '
                  f'montado={st2.get("montado")}')

        # E1 · SIN champ con LS 'female' → el usuario manda fuera de campeonato
        await pagina.evaluate('''() => {
            const G = window.__PP_GAME;
            G.champs.leaveAll ? G.champs.leaveAll() : 0;
            localStorage.setItem('pp_avatar_skin', 'female');
        }''')
        st3 = await partido_y_esperar_skin('female', 25000)
        res['casos']['sin_champ_conLS'] = st3
        print(f'{ETIQUETA}: [sin champ, LS female] skinId={st3["skinId"]} '
              f'montado={st3.get("montado")}')

        res['pageerrors'] = errs[:10]
        print('pageerrors:', len(errs), errs[:4] or '')

        # veredicto
        ok = True
        for champ, esperado in CASOS:
            c = res['casos'][champ]
            if (c['launch'] != 'ok' or c['contratos']['activeId'] != champ
                    or c['contratos']['manRival'] != esperado
                    or c['contratos']['rivalIdPlayer'] != esperado
                    or c['partido']['skinId'] != esperado
                    or not c['partido'].get('montado')):
                ok = False
                print(f'  ✗ [{champ}] esperado {esperado}: {c}')
        sc = res['casos']['sin_champ_sinLS']
        if sc['skinId'] != 'maquina':
            ok = False
            print(f'  ✗ sin champ sin LS: {sc}')
        sl = res['casos']['sin_champ_conLS']
        if sl['skinId'] != 'female':
            ok = False
            print(f'  ✗ sin champ con LS female: {sl}')
        print(f'PROBE RIVAL-CHAMP [{ETIQUETA}]:', 'PASS' if ok else 'FALLO')
        await browser.close()
        if not ok:
            sys.exit(1)


asyncio.run(main())
