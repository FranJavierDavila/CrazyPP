#!/usr/bin/env python3
"""SONDA FLUID3 r256 · MODO MÁXIMA FLUIDEZ + fovea limpia al nacer.

1 · NACIMIENTO LIMPIO: un save viejo con fovea 0,55 arranca con fovea 0
    (el save ya no arrastra la fovea al nacer — era 0,30 por el clamp).
2 · EL MODO: setMaxFluidez(true) → 72 Hz, escala ≤1,00, fovea ≤0,30,
    shadowMap.enabled=false, la bola fuera del mapa (castShadow false).
3 · CONGELADO: _stepUp() no sube nada; el restaurador del menú (F180)
    tampoco levanta la escala por encima del nativo.
4 · PERSISTENCIA: el save lleva maxFluidez:true y el OFF vuelve al tier
    (el mapa de sombras ON, la bola castShadow true, la tasa del tier).
5 · 0 pageerrors.

Uso: python3 scripts/probe_fluid3_r256.py  (dev :3000)
"""
import asyncio
import sys

from playwright.async_api import async_playwright

ok_n = [0]
fail_n = [0]


def chk(cond, label):
    if cond:
        ok_n[0] += 1
        print('  ✓ ' + label)
    else:
        fail_n[0] += 1
        print('  ✗ FALLO: ' + label)


async def main():
    errs = []
    async with async_playwright() as pw:
        browser = await pw.chromium.launch()
        page = await browser.new_page()
        page.on('pageerror', lambda e: errs.append(str(e)))
        await page.route('**/actualizar.html*', lambda route: route.abort())
        # 1 · el save viejo con fovea 0,55 debe nacer LIMPIO (0)
        await page.goto('http://localhost:3000/game.html', wait_until='load',
                        timeout=60000)
        await page.evaluate("""() => localStorage.setItem('ppxr_perf_v2',
            JSON.stringify({tier:'gen', auto:true, scale:1.1, fovea:0.55,
              rate:72, cal:{fps:88,when:1,round:0}, ffr:'def'}))""")
        await page.reload(wait_until='domcontentloaded')
        try:
            await page.wait_for_function(
                '() => !!window.__PP_PERF && !!window.__game && !!window.__game.ballMesh',
                timeout=45000)
        except Exception:
            pass
        await page.wait_for_timeout(2000)
        nac = await page.evaluate(
            '() => { const P = window.__PP_PERF; return { fovea: P.fovea,'
            ' rate: P.rate, maxF: P.maxFluidez }; }')
        chk(nac['fovea'] == 0, '1 · save viejo (fovea 0,55) NACE LIMPIO: fovea=%s' % nac['fovea'])
        chk(nac['maxF'] is False, '1 · el modo nace apagado por defecto')

        # 2 · el modo ON
        modo = await page.evaluate("""() => {
          const G = window.__game, P = G.perf;
          P.setMaxFluidez(true);
          return { on: P.maxFluidez, rate: P.rate, scale: P.scale,
            fovea: P.fovea, sombraMapa: G.renderer.shadowMap.enabled,
            bola: G.ballMesh.castShadow };
        }""")
        chk(modo['on'] is True, '2 · el modo se activa')
        chk(modo['rate'] == 72, '2 · tasa objetivo 72 (%s)' % modo['rate'])
        chk(modo['scale'] <= 1.0001, '2 · escala nativa ≤1,00 (%s)' % modo['scale'])
        chk(modo['fovea'] <= 0.3001, '2 · fovea techo 0,30 (%s)' % modo['fovea'])
        chk(modo['sombraMapa'] is False, '2 · MAPA DE SOMBRAS FUERA (shadowMap.enabled=false)')
        chk(modo['bola'] is False, '2 · la bola fuera del mapa de sombras')

        # 3 · congelado: _stepUp no sube; el menú no restaura por encima
        cong = await page.evaluate("""() => {
          const G = window.__game, P = G.perf;
          const s0 = { scale: P.scale, rate: P.rate, fovea: P.fovea };
          P._stepUp();                      // no debe subir NADA
          const trasStep = { scale: P.scale, rate: P.rate, fovea: P.fovea };
          G.menuOpen = true;
          if (G.menuGroup) G.menuGroup.visible = true;
          P.feed(0.5, false);               // el restaurador F180 no corre en presenting=false
          P.feed(0.016, true);              // un latido presentando con el menú "abierto"
          G.menuOpen = false;
          return { s0, trasStep,
            escalaTrasMenu: P.scale,
            iguales: JSON.stringify(s0) === JSON.stringify(trasStep) };
        }""")
        chk(cong['iguales'], '3 · _stepUp CONGELADO (no sube escala/tasa/fovea)')
        chk(cong['escalaTrasMenu'] <= 1.0001, '3 · el menú NO restaura por encima del nativo (%s)' % cong['escalaTrasMenu'])

        # 4 · persistencia + OFF
        per = await page.evaluate("""() => {
          const G = window.__game, P = G.perf;
          const guardado = JSON.parse(localStorage.getItem('ppxr_perf_v2'));
          const onOk = guardado.maxFluidez === true;
          P.setMaxFluidez(false);
          const guardado2 = JSON.parse(localStorage.getItem('ppxr_perf_v2'));
          return { onOk, off: P.maxFluidez === false,
            sombraMapa: G.renderer.shadowMap.enabled,
            bola: G.ballMesh.castShadow,
            rate: P.rate, persiste: guardado2.maxFluidez === false };
        }""")
        chk(per['onOk'], '4 · el save persiste maxFluidez:true')
        chk(per['off'] and per['persiste'], '4 · OFF se desactiva y persiste')
        chk(per['sombraMapa'] is True, '4 · OFF: el mapa de sombras VUELVE')
        # AUDIT5 (fase 267, decisión del dueño): setMaxFluidez(false) restaura
        # SOLO el pass entero que el modo apagó — la bola SIGUE fuera del mapa
        # y el 512² se queda.
        chk(per['bola'] is False, '4 · OFF: la bola SIGUE fuera del mapa (AUDIT5: sólo vuelve el pass entero)')
        chk(per['rate'] >= 72, '4 · OFF: la tasa del perfil del tier (%s)' % per['rate'])

        chk(len(errs) == 0, '5 · la sonda completa sin pageerrors (%d)' % len(errs))
        for e in errs[:3]:
            print('      · ' + e[:160])
        await browser.close()
    print('RESULTADO: %d OK · %d fallos' % (ok_n[0], fail_n[0]))
    return 1 if fail_n[0] else 0


if __name__ == '__main__':
    sys.exit(asyncio.run(main()))
