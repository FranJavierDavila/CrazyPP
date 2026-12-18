#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""AUD18 (fase 319) · VERIFICACIÓN DEL CDN EN NAVEGADOR REAL (post-deploy):
el juego SERVIDO en franjavierdavila.github.io con el audio mod vivo:
  · __PP_VERSION = 3.16.0-AUD18 · sw CACHE crazypp-v3.16.0-AUD18
  · window.__PP_AUDIO_MOD con las 7 palancas DE FÁBRICA
  · métodos AUD18 vivos (_brushLayer · _amJitter · _amMods)
  · kill-switch EN CALIENTE bidireccional sobre el juego del CDN
  · cepillado real por spin (el flujo audible del dueño) respondiendo
  · 0 pageerrors · 0 console.error
Uso: python3 scripts/aud18_cdn_live.py
"""
import asyncio
import json
import sys

from playwright.async_api import async_playwright

BASE = 'https://franjavierdavila.github.io'
ESPERADO_VERSION = '3.16.0-AUD18'
ESPERADO_AM = {'enabled': 1, 'brushMix': 0.55, 'spinThresh': 20,
               'offCFilter': 1, 'edgeWood': 0.75, 'netSplit': 0.8,
               'pitchJitter': 0.04}

PRUEBA = """(async () => {
  const g = window.__PP_GAME, A = g.audio, AM = window.__PP_AUDIO_MOD;
  const rec = [];
  const _pn = A.playNoise.bind(A), _po = A.playOsc.bind(A);
  A.playNoise = (d, f, q, g2, pn, t) => { rec.push('N ' + Number(d).toFixed(3)
    + 's / ' + Math.round(f) + ' Hz ' + (t || 'bandpass') + ' g'
    + Number(g2).toFixed(3)); return _pn(d, f, q, g2, pn, t); };
  A.playOsc = (f0, f1, d, t, g2, pn) => { rec.push('O ' + Math.round(f0) + '>'
    + Math.round(f1) + ' ' + t + ' ' + Number(d).toFixed(3) + 's g'
    + Number(g2).toFixed(3)); return _po(f0, f1, d, t, g2, pn); };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const out = {};
  out.metodos = { brush: typeof A._brushLayer, jit: typeof A._amJitter,
    mods: typeof g._amMods };
  const pm = g._amMods(); out.reuse = (g._amMods() === pm);
  g.ball.spin.set(0, 0, 45);
  await sleep(30);
  g.ball.spin.set(0, 0, 45);            // re-siembra: la física real decae
  const pm45 = g._amMods();
  rec.length = 0;
  A.paddle(0, 0.5, 0.2, 6, pm45);       // golpe con giro — cepillado vivo
  await sleep(30);
  out.cepillado = rec.slice();
  AM.enabled = 0; out.ksOn0 = (g._amMods().on === 0);
  rec.length = 0;
  g.ball.spin.set(0, 0, 45);
  A.paddle(0, 0.5, 0.2, 6, g._amMods()); // kill-switch: sin cepillado
  await sleep(30);
  out.ksRec = rec.slice();
  AM.enabled = 1; out.ksOn1 = (g._amMods().on === 1);
  return JSON.stringify(out);
})()"""

ok_n = 0
ko_n = 0


def afirma(nombre, cond, extra=''):
    global ok_n, ko_n
    if cond:
        ok_n += 1
        print(f'  ✓ {nombre}' + (f' · {extra}' if extra else ''))
    else:
        ko_n += 1
        print(f'  ✗ FALLO {nombre}' + (f' · {extra}' if extra else ''))


async def espera_game(pg, ms=45000):
    fin = asyncio.get_event_loop().time() + ms / 1000
    while asyncio.get_event_loop().time() < fin:
        try:
            listo = await pg.evaluate(
                "() => !!(window.__PP_GAME && window.__PP_GAME.ai && "
                "window.__PP_GAME.ball)")
            if listo:
                return True
        except Exception:
            pass
        await pg.wait_for_timeout(600)
    return False


async def ev(pg, js, reintentos=4):
    for _i in range(reintentos):
        try:
            return await pg.evaluate(js)
        except Exception as e:
            if 'Execution context was destroyed' not in str(e) and \
               'Target closed' not in str(e):
                raise
            await pg.wait_for_timeout(2000)
            await espera_game(pg, 45000)
    raise SystemExit('FALLO: contexto del juego no estabiliza')


async def main():
    errores, conerr = [], []
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page()
        pg.on('pageerror', lambda e: errores.append(str(e)))
        pg.on('console', lambda m: conerr.append(m.text)
              if m.type == 'error' and 'Failed to load resource' not in m.text
              else None)
        await pg.goto(f'{BASE}/CrazyPP/game.html',
                      wait_until='domcontentloaded', timeout=90_000)
        await pg.wait_for_timeout(2000)
        listo = await espera_game(pg)
        afirma('el juego del CDN arranca (__PP_GAME con IA y bola)', listo)

        ver = await ev(pg, '() => window.__PP_VERSION || null')
        afirma(f'__PP_VERSION = {ESPERADO_VERSION}', ver == ESPERADO_VERSION,
               str(ver))
        am = await ev(pg, '() => window.__PP_AUDIO_MOD || null')
        afirma('window.__PP_AUDIO_MOD con las 7 palancas DE FÁBRICA',
               am == ESPERADO_AM, str(am))

        swjs = await ev(pg,
                        "async () => (await (await fetch('sw.js?aud18=' + "
                        "Date.now())).text())"
                        ".match(/^\\s*const CACHE = '([^']+)'/m)[1]")
        afirma('sw.js CACHE = crazypp-v3.16.0-AUD18',
               swjs == 'crazypp-v3.16.0-AUD18', str(swjs))

        res = await ev(pg, PRUEBA)
        out = json.loads(res)
        afirma('métodos AUD18 vivos en el motor servido',
               out['metodos'] == {'brush': 'function', 'jit': 'function',
                                  'mods': 'function'}, str(out['metodos']))
        afirma('payload _amMods() reutilizado', out['reuse'] is True)
        cep = out['cepillado']
        afirma('CEPILLADO vivo en el CDN (band-pass del golpe con giro)',
               len(cep) >= 1 and cep[0].startswith('N ') and
               'bandpass' in cep[0] and 2500 <= int(cep[0].split(' / ')[1]
                                                    .split(' Hz')[0]) <= 6000,
               str(cep[:2]))
        afirma('kill-switch enabled=0 → payload on=0', out['ksOn0'] is True)
        afirma('kill-switch → cepillado mudo (legado)',
               out['ksRec'] == [], str(out['ksRec']))
        afirma('kill-switch enabled=1 → payload on=1 (restaurado)',
               out['ksOn1'] is True)

        await b.close()

    afirma('0 pageerrors', not errores, ' | '.join(errores[:3]))
    afirma('0 console.error', not conerr, ' | '.join(conerr[:3]))

    print(f'\nCDN AUD18 · {ok_n} OK · {ko_n} FALLO')
    raise SystemExit(1 if ko_n else 0)


if __name__ == '__main__':
    asyncio.run(main())
