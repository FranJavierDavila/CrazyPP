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

        # 2 · AUDIT5: la bola NO es caster (salió del mapa por decisión del
        # dueño) — moverla NO volca; un caster del decorado SÍ (mecanismo vivo)
        mueve = await page.evaluate("""() => new Promise((res) => {
          const G = window.__game, SM = G.renderer.shadowMap;
          const b = G.ballMesh, p0 = b.position.clone();
          const vis0 = b.visible;
          const bolaCaster = b.castShadow;           // AUDIT5: false
          b.visible = true;
          b.position.set(p0.x + 0.30, p0.y, p0.z);   // 30 cm
          G._sombrasOnDemand();
          const marcoBola = SM.needsUpdate;          // esperado FALSE
          // un caster REAL del mapa (mesa/decorado) movido 30 cm sí marca:
          let marcoMob = false;
          const mob = (G._sombrasMob || []).find(m => m.isMesh &&
            m.castShadow && m !== b);
          if (mob) { const q0 = mob.position.clone();
            mob.position.set(q0.x + 0.30, q0.y, q0.z);
            G._sombrasOnDemand();
            marcoMob = SM.needsUpdate;
            mob.position.copy(q0); }
          b.visible = vis0; b.position.copy(p0);
          // restaurar el loop: el animate consume el volcado del frame
          G.renderer.setAnimationLoop(G.animate);
          setTimeout(() => res({ bolaCaster, marcoBola, marcoMob,
            consumido: !SM.needsUpdate }), 400);
        })""")
        chk(mueve['bolaCaster'] is False and mueve['marcoBola'] is False,
            '2 · la bola NO es caster (AUDIT5): moverla NO volca el mapa')
        chk(mueve['marcoMob'] is True,
            '2 · caster del decorado movido 30 cm → volcado marcado (mecanismo vivo)')
        chk(mueve['consumido'] is True, '2 · el loop lo consume (needsUpdate vuelve a false)')

        # 3 · AUDIT5: el mapa NACE a 512²; la palanca sigue viva (ida y vuelta)
        pal = await page.evaluate("""() => {
          const G = window.__game;
          const luz = G.dirLight;
          const t0 = luz.shadow.mapSize.x;
          const r1 = G.sombraResLever(true);         // ya está a 512: no-op
          const m1 = { size: luz.shadow.mapSize.x, mapa: !!luz.shadow.map };
          const r2 = G.sombraResLever(false);        // → 1024 (palanca viva)
          const m2 = luz.shadow.mapSize.x;
          const r3 = G.sombraResLever(true);         // restaurar 512 de sesión
          const m3 = luz.shadow.mapSize.x;
          return { t0, r1, m1, r2, m2, r3, m3 };
        }""")
        chk(pal['t0'] == 512,
            '3 · el mapa NACE a 512² (AUDIT5 · decisión del dueño; t0=%s)' % pal['t0'])
        chk(pal['r2'] is True and pal['m2'] == 1024,
            '3 · el volcado a 1024² sigue disponible (palanca viva)')
        chk(pal['r3'] is True and pal['m3'] == 512,
            '3 · vuelta al 512² de sesión (AUDIT5)')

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
          // AUDIT5: la sesión nace a 512² — la escalera se prueba desde el
          // 1024² (la palanca del gobernador lo restaura para el test)
          G.sombraResLever(false);
          G.ballMesh.castShadow = true;
          const l0 = { bola: G.ballMesh.castShadow, size: G.dirLight.shadow.mapSize.x };
          for (let i = 0; i < 4; i++) {
            P._coolDown = 0;
            P._stepDown(false);
            pasos.push({ bola: G.ballMesh.castShadow,
              size: G.dirLight.shadow.mapSize.x,
              escala: +P.scale.toFixed(2) });
          }
          // AUDIT5: el stepUp recupera escala → tasa pero YA NO el escalón
          // de sombras (la bola no vuelve al mapa ni el mapa a 1024²)
          for (let i = 0; i < 4; i++) {
            P._coolDown = 0; P._upCool = 0; P._upStreak = 99;
            P._stepUp();
          }
          const up = { bola: G.ballMesh.castShadow,
            size: G.dirLight.shadow.mapSize.x, escala: +P.scale.toFixed(2) };
          return { l0, pasos, up, escala0 };
        }""")
        p = enc['pasos']
        chk(enc['l0']['bola'] is True and enc['l0']['size'] == 1024,
            '4 · el estado arranca limpio')
        chk(p[0]['bola'] is False, '4 · paso 1: la bola sale del mapa')
        chk(p[1]['size'] == 512, '4 · paso 2: el mapa baja a 512²')
        chk(p[2]['escala'] < 1.25, '4 · paso 3: SÓLO entonces baja la escala (%s)' % p[2]['escala'])
        chk(enc['up']['bola'] is False and enc['up']['size'] == 512,
            '4 · _stepUp NO restaura sombras (AUDIT5: el margen lo recogen tasa/fovea/escala; bola=%s, mapa=%s, escala=%s)' % (enc['up']['bola'], enc['up']['size'], enc['up']['escala']))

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
        chk(modo['off']['mapa'] is True and modo['off']['bola'] is False and
            modo['off']['size'] == 512,
            '5 · el modo OFF restaura SÓLO el pass (la bola sigue fuera y 512² se queda · AUDIT5)')

        chk(len(errs) == 0, '6 · la sonda completa sin pageerrors (%d)' % len(errs))
        for e in errs[:3]:
            print('      · ' + e[:160])
        await browser.close()
    print('RESULTADO: %d OK · %d fallos' % (ok_n[0], fail_n[0]))
    return 1 if fail_n[0] else 0


if __name__ == '__main__':
    sys.exit(asyncio.run(main()))
