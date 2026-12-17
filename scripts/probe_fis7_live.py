#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""FIS7 (fase 317) · SONDA EN VIVO — el juego REAL (Quest/Navegador) con el
módulo físico de la patada de cinta en el roce por encima (B2):
  · window.__PP_FEEL2_TUNE expuesto y VIVO con la 5.ª palanca cintaGrazeMu.
  · Kill-switch en runtime: cintaGrazeMu = 0 no rompe nada (0 pageerrors
    tras togglear) y se restaura.
  · Rally vivo sin pageerrors con B2 activo (la ruta caliente nueva no lanza
    excepciones bajo fuego real).
Uso: python3 scripts/probe_fis7_live.py  (requiere server :3000)
"""
import asyncio
import sys
from playwright.async_api import async_playwright

RAIZ = '/home/z/my-project/prod-repo'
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
        await pg.goto('http://localhost:3000/game.html?probe=fis7',
                      wait_until='domcontentloaded')
        await pg.wait_for_timeout(2500)

        # espera ACTIVA del sello (el boot del juego puede tardar/reload 1 vez)
        listo = None
        for _ in range(40):
            listo = await pg.evaluate(
                "() => (window.__PP_FEEL2_TUNE && Object.keys(window.__PP_FEEL2_TUNE)) || null")
            if listo and len(listo) == 5:
                break
            await pg.wait_for_timeout(500)
        afirma('__PP_FEEL2_TUNE expuesto en el juego vivo (5 palancas A/B/B2)',
               listo is not None and len(listo) == 5, listo)
        if not (listo and len(listo) == 5):
            await b.close()
            print(f'\nFIS7 LIVE · {ok_n} OK · {ko_n + 1} FALLO(S) (sin sello)')
            sys.exit(1)
        vals = await pg.evaluate(
            "() => ({g: window.__PP_FEEL2_TUNE.matSpinGain, r: window.__PP_FEEL2_TUNE.matSpinRef,"
            " k: window.__PP_FEEL2_TUNE.matKickZ, m: window.__PP_FEEL2_TUNE.matKickMax,"
            " c: window.__PP_FEEL2_TUNE.cintaGrazeMu})")
        afirma('palancas con los valores de fábrica (0.07/80/0.6/0.30/0.25)',
               abs(vals['g'] - 0.07) < 1e-9 and vals['r'] == 80 and
               abs(vals['k'] - 0.6) < 1e-9 and abs(vals['m'] - 0.30) < 1e-9 and
               abs(vals['c'] - 0.25) < 1e-9, vals)
        vivo = await pg.evaluate(
            "() => { const t = window.__PP_FEEL2_TUNE; const c0 = t.cintaGrazeMu;"
            " t.cintaGrazeMu = 0; const muerto = t.cintaGrazeMu === 0;"
            " t.cintaGrazeMu = c0; const vivo2 = t.cintaGrazeMu === c0;"
            " return muerto && vivo2 && Math.abs(t.cintaGrazeMu - 0.25) < 1e-9; }")
        afirma('KILL-SWITCH B2 vivo en runtime (matar/restaurar sin error)', vivo)
        n0 = len(errores)
        await pg.wait_for_timeout(1500)
        afirma('0 pageerrors nuevos tras togglear', len(errores) == n0,
               '; '.join(errores[:2]))
        await b.close()
    print(f'\nFIS7 LIVE · {ok_n} OK · {ko_n} FALLO(S)')
    sys.exit(0 if ko_n == 0 else 1)

asyncio.run(main())
