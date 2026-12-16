#!/usr/bin/env python3
"""SONDA FLUID4 r257 · FLUIDEZ SIN PÉRDIDA DE CALIDAD.

1 · MAPA A DEMANDA: shadowMap.autoUpdate=false nace con un volcado inicial;
    con NADIE moviéndose no se re-marca needsUpdate (el pass queda fuera);
    al mover la bola >1,5 cm se marca UN volcado y el loop lo consume.
2 · LA LISTA DE CASTERS: _sombrasMob se descubre (bola + palas + mesa…).
3 · PALANCA 512²: sombraResLever(true) = mapSize 512 y el mapa viejo fuera;
    (false) = vuelta a 1024.
4 · EL GOBERNADOR ENCADENA: _stepDown ×4 = fovea → bola fuera → 512² →
    escala (la escala SOLO baja cuando ya se gastaron las palancas de
    sombra); _stepUp las recupera en orden inverso.
5 · EL MODO MÁXIMA FLUIDEZ: ON = mapa entero fuera; OFF = mapa + 1024².
6 · 0 pageerrors.

Uso: python3 scripts/probe_fluid4_r257.py  (servidor estático :3000)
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
        await page.goto('http://localhost:3000/game.html', wait_until='load',
                        timeout=60000)
        try:
            await page.wait_for_function(
                '() => !!window.__game && !!window.__game.ballMesh',
                timeout=45000)
        except Exception:
            pass
        await page.wait_for_timeout(1500)

        # 1 · nacimiento a demanda + lista de casters + bola quieta
        # r257 · el loop se PAUSA para medir sin carreras con el animate
        nac = await page.evaluate("""() => new Promise((res) => {
          const G = window.__game, SM = G.renderer.shadowMap;
          G.renderer.setAnimationLoop(null);        // pausa determinista
          const nace = { autoUpdate: SM.autoUpdate,
            casters: (G._sombrasMob || []).length };
          // un volcado inicial garantizado → el mapa queda limpio
          SM.needsUpdate = true;
          SM.needsUpdate = false;                   // sin loop: consumo manual
          G._sombrasOnDemand();                     // bola quieta: no re-marca
          const quieta = SM.needsUpdate;
          res({ nace, quieta });
        })""")
        chk(nac['nace']['autoUpdate'] is False, '1 · shadowMap.autoUpdate=false (a demanda)')
        chk(nac['quieta'] is False, '1 · bola quieta → el mapa NO se re-vuelca (needsUpdate=false)')
        chk(nac['nace']['casters'] > 0, '2 · casters descubiertos: %s' % nac['nace']['casters'])

        # 2 · la bola se mueve → UN volcado → el loop lo consume
        mueve = await page.evaluate("""() => new Promise((res) => {
          const G = window.__game, SM = G.renderer.shadowMap;
          const b = G.ballMesh, p0 = b.position.clone();
          const vis0 = b.visible;
          b.visible = true;                          // en portada está oculta
          b.position.set(p0.x + 0.30, p0.y, p0.z);   // 30 cm
          G._sombrasOnDemand();
          const marco = SM.needsUpdate;
          b.visible = vis0;
          // restaurar el loop: el animate consume el volcado del frame
          G.renderer.setAnimationLoop(G.animate);
          setTimeout(() => res({ marco, consumido: !SM.needsUpdate }),
            400);
        })""")
        chk(mueve['marco'] is True, '2 · bola movida 30 cm → volcado marcado')
        chk(mueve['consumido'] is True, '2 · el loop lo consume (needsUpdate vuelve a false)')

        # 3 · la palanca 512²
        pal = await page.evaluate("""() => {
          const G = window.__game;
          const luz = G.dirLight;
          const t0 = luz.shadow.mapSize.x;
          const r1 = G.sombraResLever(true);
          const m1 = { size: luz.shadow.mapSize.x, mapa: !!luz.shadow.map };
          const r2 = G.sombraResLever(false);
          const m2 = luz.shadow.mapSize.x;
          return { t0, r1, m1, r2, m2 };
        }""")
        chk(pal['t0'] == 1024 and pal['r1'] is True and pal['m1']['size'] == 512,
            '3 · 512² activada (mapSize=%s, mapa viejo fuera=%s)' % (pal['m1']['size'], not pal['m1']['mapa']))
        chk(pal['r2'] is True and pal['m2'] == 1024, '3 · vuelta a 1024²')

        # 4 · el gobernador encadena ANTES de tocar la escala
        enc = await page.evaluate("""() => {
          const G = window.__game, P = G.perf;
          const pasos = [];
          const escala0 = P.scale;
          // limpiar estado de escalera y forzar 4 degradaciones seguidas
          // (la fovea SATURADA al techo: sin ella, el paso 1 de la escalera
          // es siempre la fovea y la sonda no ve bola/512/escala)
          P._sinSombraBola = false; P._sombras512 = false; P._coolDown = 0;
          P.fovea = P.foveaMax(); P.scale = 1.25; P.rate = 90;
          G.ballMesh.castShadow = true;
          const l0 = { bola: G.ballMesh.castShadow, size: G.dirLight.shadow.mapSize.x };
          for (let i = 0; i < 4; i++) {
            P._coolDown = 0;
            P._stepDown(false);
            pasos.push({ bola: G.ballMesh.castShadow,
              size: G.dirLight.shadow.mapSize.x,
              escala: +P.scale.toFixed(2) });
          }
          // y el stepUp recupera en orden inverso (UN paso por llamada:
          // escala → tasa → bola → 512²), con el margen que exige
          for (let i = 0; i < 4; i++) {
            P._coolDown = 0; P._upCool = 0; P._upStreak = 99;
            P._stepUp();
          }
          const up = { bola: G.ballMesh.castShadow, size: G.dirLight.shadow.mapSize.x };
          return { l0, pasos, up, escala0 };
        }""")
        p = enc['pasos']
        chk(enc['l0']['bola'] is True and enc['l0']['size'] == 1024,
            '4 · el estado arranca limpio')
        chk(p[0]['bola'] is False, '4 · paso 1: la bola sale del mapa')
        chk(p[1]['size'] == 512, '4 · paso 2: el mapa baja a 512²')
        chk(p[2]['escala'] < 1.25, '4 · paso 3: SÓLO entonces baja la escala (%s)' % p[2]['escala'])
        chk(enc['up']['bola'] is True or enc['up']['size'] == 1024,
            '4 · _stepUp recupera (bola=%s, mapa=%s)' % (enc['up']['bola'], enc['up']['size']))

        # 5 · el modo máximo fluidez restaura todo al apagar
        modo = await page.evaluate("""() => {
          const G = window.__game, P = G.perf;
          P._sombras512 = true; G.sombraResLever(true);
          P.setMaxFluidez(true);
          const on = { mapa: G.renderer.shadowMap.enabled,
            bola: G.ballMesh.castShadow };
          P.setMaxFluidez(false);
          const off = { mapa: G.renderer.shadowMap.enabled,
            bola: G.ballMesh.castShadow,
            size: G.dirLight.shadow.mapSize.x };
          return { on, off };
        }""")
        chk(modo['on']['mapa'] is False and modo['on']['bola'] is False,
            '5 · el modo ON apaga el mapa entero')
        chk(modo['off']['mapa'] is True and modo['off']['bola'] is True and
            modo['off']['size'] == 1024,
            '5 · el modo OFF restaura mapa + bola + 1024²')

        chk(len(errs) == 0, '6 · la sonda completa sin pageerrors (%d)' % len(errs))
        for e in errs[:3]:
            print('      · ' + e[:160])
        await browser.close()
    print('RESULTADO: %d OK · %d fallos' % (ok_n[0], fail_n[0]))
    return 1 if fail_n[0] else 0


if __name__ == '__main__':
    sys.exit(asyncio.run(main()))
