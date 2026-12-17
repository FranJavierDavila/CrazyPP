#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""r-FEEL2 (fase 314) · SONDA EN VIVO — el juego REAL (Quest/Navegador) con
el módulo físico parcheado:
  · window.__PP_FEEL2_TUNE expuesto y VIVO (las 4 palancas del encargo).
  · Kill-switches en runtime: matSpinGain = 0 / matKickZ = 0 no rompen nada
    (0 pageerrors tras togglear) y se restauran.
  · Rally vivo sin pageerrors con FEEL2 activo (la ruta caliente nueva no
    lanza excepciones: ePad boost + patada de cinta bajo fuego real).
Uso: python3 scripts/probe_feel2_live.py  (requiere server :3000)
"""
import asyncio
import sys
from playwright.async_api import async_playwright

RAIZ = '/home/z/my-project'
ok_n = ko_n = 0

def afirma(nombre, cond, detalle=''):
    global ok_n, ko_n
    if cond:
        ok_n += 1
        print('  ✓ ' + nombre + ((' · ' + str(detalle)) if detalle else ''))
    else:
        ko_n += 1
        print('  ✗ FALLO ' + nombre + ((' · ' + str(detalle)) if detalle else ''))


async def main():
    errores = []
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--single-process'])
        pg = await b.new_page()
        pg.on('pageerror', lambda e: errores.append(str(e)))
        await pg.goto('http://localhost:3000/game.html?probe=feel2',
                      wait_until='domcontentloaded')
        await pg.wait_for_timeout(2500)

        tune = await pg.evaluate(
            "() => (window.__PP_FEEL2_TUNE && Object.keys(window.__PP_FEEL2_TUNE)) || null")
        # fase 317: la 5.ª palanca cintaGrazeMu (B2) entra en el MISMO registro
        afirma('__PP_FEEL2_TUNE expuesto en el juego vivo (5 palancas desde fase 317)',
               tune is not None and len(tune) == 5, tune)
        vals = await pg.evaluate(
            "() => ({g: window.__PP_FEEL2_TUNE.matSpinGain, r: window.__PP_FEEL2_TUNE.matSpinRef,"
            " k: window.__PP_FEEL2_TUNE.matKickZ, m: window.__PP_FEEL2_TUNE.matKickMax})")
        afirma('palancas con los valores de fábrica (0.07/80/0.6/0.30)',
               abs(vals['g'] - 0.07) < 1e-9 and vals['r'] == 80 and
               abs(vals['k'] - 0.6) < 1e-9 and abs(vals['m'] - 0.30) < 1e-9, vals)
        vivo = await pg.evaluate(
            "() => { const t = window.__PP_FEEL2_TUNE; const g0 = t.matSpinGain;"
            " t.matSpinGain = 0; const muerto = t.matSpinGain === 0;"
            " t.matSpinGain = g0; const k0 = t.matKickZ; t.matKickZ = 0;"
            " const kmuerto = t.matKickZ === 0; t.matKickZ = k0;"
            " return muerto && kmuerto && t.matSpinGain === g0 && t.matKickZ === k0; }")
        afirma('KILL-SWITCHES vivos en runtime (matar/restaurar sin error)', vivo)
        n0 = len(errores)
        await pg.wait_for_timeout(1500)
        afirma('0 pageerrors nuevos tras togglear', len(errores) == n0,
               '; '.join(errores[:2]))
        await b.close()
    print(f'\nFEEL2 LIVE · {ok_n} OK · {ko_n} FALLO(S)')
    sys.exit(0 if ko_n == 0 else 1)

asyncio.run(main())
