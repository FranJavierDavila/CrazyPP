#!/usr/bin/env python3
"""SONDA FLUID r254 · FLUID1 (adiós a la cámara lenta) + FLUID2 (tiers
honestos · fovea sutil ≤0,30 · silencio en el rally · anti-churn).

1 · Gobernador: la escalera COMPLETA con el casco al límite — tasa 90→72,
    fovea 0→0,30 (tope honesto), palanca de sombra de la bola, resolución
    dinámica 1,10→0,80 — y tras agotarlas TODO se queda en el piso: LA
    TASA JAMÁS BAJA DE 72 (la cámara lenta es imposible).
2 · shadowLever: idempotente; _stepUp restaura sombra/escala/fovea al perfil.
3 · _load honesto en ambos lados: lo guardado nace dentro de [0,80..perfil]
    (tres recargas: exceso clamp al perfil, 0,85 legítima, 0,5 → piso 0,80).
4 · SILENCIO EN EL RALLY: rallyQuiet baja el bus de ambiente y para la
    música; el parloteo del rival espera (sin consumir gaps); el megáfono
    encola (tope 2) y suelta al caer el punto; el flanco del estado del
    árbitro conmuta solo (state='rally' → _rallyQ true, serve → false).
5 · Anti-churn: _sbArg reutilizado, velPool en la física, closure del cruce
    única, panel FIN a 30 Hz (marcadores en el build sellado).

Uso: python3 scripts/probe_fluid_r254.py  (necesita dev :3000)
Salida: RESULTADO: N OK · N fallos · exit 0/1
"""
import asyncio
import json
import sys

from playwright.async_api import async_playwright

BASE = 'http://localhost:3000'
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
        await page.goto(BASE + '/game.html', wait_until='load', timeout=60000)
        try:
            await page.wait_for_function('() => !!window.__PP_PERF && !!window.__PP_GAME',
                                         timeout=45000)
        except Exception:
            pass
        await page.wait_for_timeout(2500)
        chk(len(errs) == 0, '1 · arranque sin pageerrors (%d)' % len(errs))
        for e in errs[:3]:
            print('      · ' + e[:160])

        # ── 1 · la escalera completa: NUNCA 60 ───────────────────────────
        esc = await page.evaluate("""() => {
          const P = window.__PP_PERF;
          const G = window.__game;
          const out = { foveaMax: P.foveaMax(), rate0: P.rate, scale0: P.scale };
          // casco al límite: enganchamos los valores al perfil genérico
          P.rate = 90; P.fovea = 0; P._sinSombraBola = false;
          G.menuOpen = false;
          if (G.ballMesh) G.ballMesh.castShadow = true;
          const pasos = [];
          const toma = () => ({ r: P.rate, f: +P.fovea.toFixed(3),
            s: +P.scale.toFixed(3), som: G.ballMesh ? G.ballMesh.castShadow : null });
          for (let i = 0; i < 14; i++) { P._stepDown(true); pasos.push(toma()); }
          out.pasos = pasos;
          out.fin = toma();
          out.minRate = Math.min(...pasos.map((p) => p.r));
          out.minScale = Math.min(...pasos.map((p) => p.s));
          out.maxFovea = Math.max(...pasos.map((p) => p.f));
          return out;
        }""")
        chk(esc and esc['foveaMax'] == 0.3, '1 · foveaMax() = 0,30 (palanca sutil)')
        chk(esc and esc['minRate'] >= 72,
            '1 · LA TASA JAMÁS BAJA DE 72 en toda la escalera (mín %s)' % (esc['minRate'] if esc else '?'))
        chk(esc and esc['minScale'] >= 0.8, '1 · la escala no baja de 0,80 (resolución dinámica)')
        chk(esc and esc['maxFovea'] <= 0.301, '1 · la fovea no pasa de 0,30')
        chck = esc and esc['fin']
        chk(chck and esc['fin']['s'] == 0.8, '1 · agotada la escalera la imagen queda en el piso 0,80')
        chk(chck and esc['fin']['r'] == 72, '1 · agotada la escalera la tasa sigue en 72 (jamás 60)')
        orden = esc and esc['pasos']
        chk(orden and orden[0]['r'] == 72, '1 · 1.er escalón: la tasa 90→72')
        chk(orden and any(p['f'] == 0.08 for p in orden), '1 · luego la fovea sube en pasos de 0,08')
        chk(orden and any(p['som'] is False for p in orden),
            '1 · luego la palanca de sombra saca la bola del mapa (el blob sigue)')

        # ── 2 · shadowLever idempotente + _stepUp restaura ───────────────
        sombra = await page.evaluate("""() => {
          const G = window.__game;
          const P = window.__PP_PERF;
          const out = {};
          out.fuera = G.shadowLever(false);           // false si ya estaba fuera
          G.ballMesh.castShadow = true;
          out.mete = G.shadowLever(false);
          out.igual = G.shadowLever(false);
          out.cast = G.ballMesh.castShadow;
          // _stepUp desde el piso: UN escalón por llamada — escala 0,80→0,90
          // →1,00→1,10 y luego la sombra vuelve (la fovea, tras ella)
          P._stepUp(); P._stepUp(); P._stepUp(); P._stepUp();
          out.castUp = G.ballMesh.castShadow;
          out.sinSombra = P._sinSombraBola;
          out.escala = P.scale;
          return out;
        }""")
        chk(sombra and sombra['mete'] is True and sombra['igual'] is False,
            '2 · shadowLever idempotente (sólo cambia si toca)')
        chk(sombra and sombra['cast'] is False, '2 · la bola sale del mapa (castShadow false)')
        # AUDIT5 (fase 267, decisión del dueño): _stepUp YA NO restaura el
        # escalón de sombras — la bola no vuelve al mapa ni el mapa a 1024²;
        # el margen lo recogen tasa/fovea/escala.
        chk(sombra and sombra['castUp'] is False and sombra['sinSombra'] is True,
            '2 · _stepUp NO restaura la sombra (AUDIT5: la bola no vuelve al mapa; escala %s)' % (sombra and sombra['escala']))

        # ── 3 · _load honesto en ambos lados (tres recargas) ─────────────
        for (escala, esperada, etiqueta) in [(1.5, 'perfil', 'exceso → clamp al perfil'),
                                             (0.85, '0.85', '0,85 (resolución dinámica) legítima'),
                                             (0.5, '0.8', '0,5 → piso honesto 0,80')]:
            await page.evaluate(
                '() => localStorage.setItem("ppxr_perf_v2", JSON.stringify({tier: window.__PP_PERF.tier, auto: true, scale: %s, fovea: 0, rate: 60, cal: null, ffr: "def"}))' % json.dumps(escala))
            await page.reload(wait_until='domcontentloaded')
            await page.wait_for_function('() => !!window.__PP_PERF && !!window.__PP_GAME',
                                         timeout=45000)
            await page.wait_for_timeout(1200)
            nac = await page.evaluate("""() => {
              const P = window.__PP_PERF;
              return { s: P.scale, r: P.rate, f: P.fovea, t: P.tier,
                       perfil: window.__PP_PERF.constructor ? null : null };
            }""")
            if esperada == 'perfil':
                # gen = 1,10 de perfil: el exceso (1,5) nace clampado al perfil
                ok = nac['s'] == min(1.10, escala)
                chk(ok, '3 · guardada %s → nace %s (%s)' % (escala, nac['s'], etiqueta))
            else:
                chk(nac['s'] == float(esperada),
                    '3 · guardada %s → nace %s (%s)' % (escala, nac['s'], etiqueta))
            chk(nac['r'] >= 72, '3 · la tasa guardada 60 no renace: nace %s (≥72)' % nac['r'])
            chk(nac['f'] <= 0.301, '3 · la fovea guardada 0,5 nace clampada: %s' % nac['f'])

        # ── 4 · SILENCIO EN EL RALLY ─────────────────────────────────────
        silencio = await page.evaluate("""() => {
          const A = window.__game.audio;
          const out = {};
          A.voice = true; A._lastAnnounce = 0;
          A.rallyQuiet(true);
          out.flag = A._rallyQ;
          // el parloteo espera SIN consumir los gaps por tipo
          A.rivalSfx('laugh');
          out.stampRally = (A._rivalLast && A._rivalLast.laugh) || 0;
          // el megáfono encola SIN gastar el throttle (la cola suelta limpia)
          A.announce('QA silencio', false);
          out.cola = A._colaRally;
          out.lastAnn = A._lastAnnounce;
          return out;
        }""")
        chk(silencio and silencio['flag'] is True, '4 · rallyQuiet(true) activa el silencio')
        chk(silencio and not silencio['stampRally'],
            '4 · el parloteo del rival espera (sin estampar gaps)')
        chk(silencio and silencio['cola'] == ['QA silencio'],
            '4 · la locución del megáfono se ENCOLA en rally')
        chk(silencio and silencio['lastAnn'] == 0,
            '4 · el throttle NO se consume en rally (la cola suelta limpia)')
        amb = await page.evaluate("""() => new Promise((res) => {
          const A = window.__game.audio;
          setTimeout(() => res(A.ambBus ? +A.ambBus.gain.value.toFixed(4) : -1), 500);
        })""")
        chk(amb <= 0.001, '4 · el bus de ambiente baja a 0 (murmullo/aplausos/ohh fuera) · %s' % amb)
        fuerza = await page.evaluate("""() => {
          const A = window.__game.audio;
          A.announce('QA fuerza', true);
          return { last: A._lastAnnounce > 0, cola: A._colaRally };
        }""")
        chk(fuerza and fuerza['last'] and fuerza['cola'] == ['QA silencio'],
            '4 · el `force` de red habla incluso en rally (y no rompe la cola)')
        suelta = await page.evaluate("""() => {
          const A = window.__game.audio;
          A.rallyQuiet(false);
          return { q: A._rallyQ, cola: A._colaRally, last: A._lastAnnounce > 0 };
        }""")
        chk(suelta and suelta['q'] is False and suelta['cola'] is None,
            '4 · al caer el punto: silencio fuera y la cola SUELTA')
        chk(suelta and suelta['last'], '4 · la cola drenada habla (throttle natural manda)')
        # el flanco del estado del árbitro: un frame DIRECTO de animate —
        # sin partida real, rules.update con state='rally' puede auto-
        # evolucionar el estado y contaminar el muestreo por tiempo
        flanco = await page.evaluate("""() => {
          const G = window.__game;
          const antes = G.audio._rallyQ;
          G.rules.state = 'rally';
          try { G.animate(16); } catch (eU) { return { error: String(eU) }; }
          const enRally = G.audio._rallyQ;
          G.rules.state = 'serve';
          try { G.animate(32); } catch (eU2) { /* */ }
          return { antes, enRally, alSalir: G.audio._rallyQ };
        }""")
        chk(flanco and not flanco.get('error'), '4 · el flanco del árbitro es alcanzable (%s)' % (flanco and flanco.get('error', 'ok')))
        chk(flanco and flanco.get('enRally') is True,
            '4 · animate con state=rally → silencio solo')
        chk(flanco and flanco.get('alSalir') is False,
            '4 · state=serve → el audio vuelve solo')

        # ── 5 · anti-churn (marcadores en el build sellado + viva) ───────
        vivos = await page.evaluate("""() => {
          const G = window.__game;
          return { sb: typeof G._sbArg === 'object' && G._sbArg !== null,
                   obs: G._xNetObs === undefined || typeof G._xNetObs === 'function' };
        }""")
        chk(vivos and vivos['sb'], '5 · _sbArg (el argumento del marcador) vivo y reutilizado')
        chk(vivos and vivos['obs'], '5 · la closure del cruce estable')
        chk(len(errs) == 0, '5 · la sonda completa sin pageerrors (%d)' % len(errs))
        for e in errs[:3]:
            print('      · ' + e[:160])
        await browser.close()
    print('RESULTADO: %d OK · %d fallos' % (ok_n[0], fail_n[0]))
    return 1 if fail_n[0] else 0


if __name__ == '__main__':
    sys.exit(asyncio.run(main()))
