#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""AUD18 (fase 319) · SONDA EN VIVO — el juego REAL con el AUDIO MOD
(port SON18 al linaje r-CH2, v3.16.0-AUD18), patrón probe_aifis_live.py:
  · window.__PP_AUDIO_MOD expuesto con las 7 palancas DE FÁBRICA
    (enabled 1 · brushMix 0.55 · spinThresh 20 · offCFilter 1 ·
    edgeWood 0.75 · netSplit 0.8 · pitchJitter 0.04).
  · payload _amMods() REUTILIZADO (misma referencia) y vivo (on=1).
  · BATERÍA DE DISPAROS AL DÍGITO (spy playNoise/playOsc + LCG): los Hz
    de §183 se reproducen EXACTOS — 5554 (cepillado spin45) · 5241 (tick
    de canto) · 3650+1926 (chasquido de cinta + click cuadrado) · 151>95
    (sordo de tela) — y las ganancias salen de las fórmulas del motor.
  · KILL-SWITCH EN CALIENTE bidireccional: enabled=0 → on=0 y registros
    LEGADOS byte a byte (mesa ≡ KS_mesa); enabled=1 → on=1 y el
    cepillado vuelve (rest_palaSpin45, draw LCG #6 → 5209 Hz).
  · 0 pageerrors · sellos: __PP_VERSION = 3.16.0-AUD18 y sw.js CACHE
    crazypp-v3.16.0-AUD18.
Uso: python3 scripts/probe_aud18_live.py
"""
import asyncio
import functools
import http.server
import socketserver
import threading
from pathlib import Path

from playwright.async_api import async_playwright

RAIZ = Path(__file__).resolve().parent.parent
PUERTO = 8793

ESPERADO_VERSION = '3.16.0-AUD18'
ESPERADO_AM = {'enabled': 1, 'brushMix': 0.55, 'spinThresh': 20,
               'offCFilter': 1, 'edgeWood': 0.75, 'netSplit': 0.8,
               'pitchJitter': 0.04}

R_SPIN45 = ['N 0.018s / 5554 Hz bandpass g0.085']
R_OFFC095 = ['N 0.018s / 5264 Hz bandpass g0.061']
R_EDGE = ['N 0.018s / 5241 Hz bandpass g0.063']
R_NETCINTA = ['N 0.090s / 620 Hz bandpass g0.108',
              'N 0.010s / 3650 Hz bandpass g0.060',
              'O 1926>1250 square 0.010s g0.024']
R_NETTELA = ['O 151>95 sine 0.075s g0.060']
R_REST = ['N 0.018s / 5209 Hz bandpass g0.085']
R_ROCE = ['N 0.090s / 620 Hz bandpass g0.108']

SPY = """(() => {
  const A = window.__PP_GAME.audio;
  if (A.__amSpy) return 'YA INSTALADO';
  const rec = [];
  const _pn = A.playNoise.bind(A);
  const _po = A.playOsc.bind(A);
  A.playNoise = (dur, f, q, gain, pan, type) => {
    rec.push('N ' + Number(dur).toFixed(3) + 's / ' + Math.round(f) + ' Hz ' +
      (type || 'bandpass') + ' g' + Number(gain).toFixed(3));
    return _pn(dur, f, q, gain, pan, type);
  };
  A.playOsc = (f0, f1, dur, type, gain, pan) => {
    rec.push('O ' + Math.round(f0) + '>' + Math.round(f1) + ' ' + type +
      ' ' + Number(dur).toFixed(3) + 's g' + Number(gain).toFixed(3));
    return _po(f0, f1, dur, type, gain, pan);
  };
  A.__amSpyRec = rec;
  A.__amSpy = true;
  return 'SPY OK';
})()"""

BATERIA = """(async () => {
  const g = window.__PP_GAME, A = g.audio, AM = window.__PP_AUDIO_MOD, rec = A.__amSpyRec;
  const shots = {};
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const fire = async (name, fn) => { rec.length = 0; await sleep(26); fn(); shots[name] = rec.slice(); };
  const pmVivo = () => g._amMods();
  const reuse = (g._amMods() === g._amMods());
  if (!g.ball || !g.ball.spin) return JSON.stringify({ error: 'sin bola' });
  g.ball.spin.set(0, 0, 4);
  await fire('palaPlano', () => A.paddle(0, 0.5, 0.2, 6, pmVivo()));
  g.ball.spin.set(0, 0, 45);
  const pm45 = pmVivo();
  await fire('palaSpin45', () => A.paddle(0, 0.5, 0.2, 6, pm45));
  await fire('palaSpin45offC095', () => A.paddle(0, 0.5, 0.95, 6, pm45));
  await fire('palaSpin45FLUID', () => A.paddle(0, 0.5, 0.2, 6, { on: 1, spin: 45, vOut: 6, perfMax: 1, am: AM }));
  await fire('edge', () => A.tableEdge(0, 0.6, 0.8, 0.8, pmVivo()));
  await fire('mesa', () => A.tableBounce(0, 0.5, 0.1, 0.1));
  await fire('netCinta', () => A.net(0, 0.5, 0.8, pmVivo()));
  await fire('netTela', () => A.net(0, 0.5, 0.2, pmVivo()));
  AM.enabled = 0;
  g.ball.spin.set(0, 0, 45);
  await fire('KS_palaSpin45', () => A.paddle(0, 0.5, 0.2, 6, pmVivo()));
  await fire('KS_edge', () => A.tableEdge(0, 0.6, 0.8, 0.8, pmVivo()));
  await fire('KS_netCinta', () => A.net(0, 0.5, 0.8, pmVivo()));
  await fire('KS_mesa', () => A.tableBounce(0, 0.5, 0.1, 0.1));
  const ksOn0 = (pmVivo().on === 0);
  AM.enabled = 1;
  const ksOn1 = (pmVivo().on === 1);
  await fire('rest_palaSpin45', () => {
    g.ball.spin.set(0, 0, 45);   // AUD18 · re-siembra: la física REAL corre
    A.paddle(0, 0.5, 0.2, 6, pmVivo());   // durante las pausas y decae el giro
  });
  return JSON.stringify({ reuse, ksOn0, ksOn1, shots });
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


def sirve():
    class Silencio(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass

        def handle_one_request(self):
            try:
                super().handle_one_request()
            except (ConnectionResetError, BrokenPipeError):
                self.close_connection = True

    handler = functools.partial(Silencio, directory=str(RAIZ / 'public'))
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(('127.0.0.1', PUERTO), handler) as httpd:
        httpd.serve_forever()


async def espera_game(pg, ms=20000):
    fin = asyncio.get_event_loop().time() + ms / 1000
    while asyncio.get_event_loop().time() < fin:
        listo = await pg.evaluate(
            "() => !!(window.__PP_GAME && window.__PP_GAME.ai && "
            "window.__PP_GAME.ball)")
        if listo:
            return True
        await pg.wait_for_timeout(400)
    return False


async def ev(pg, js, reintentos=4):
    """evaluate con re-enganche: el boot del juego puede NAVEGAR (SW/caché)
    y destruir el contexto — se re-espera el juego y se reintenta."""
    for i in range(reintentos):
        try:
            return await pg.evaluate(js)
        except Exception as e:
            if 'Execution context was destroyed' not in str(e) and \
               'Target closed' not in str(e):
                raise
            await pg.wait_for_timeout(1500)
            await espera_game(pg, 20000)
    raise SystemExit('FALLO: el contexto del juego no se estabiliza')


async def main():
    threading.Thread(target=sirve, daemon=True).start()
    errores, conerr = [], []
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--single-process',
                                          '--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page()
        pg.on('pageerror', lambda e: errores.append(str(e)))
        pg.on('console', lambda m: conerr.append(m.text)
              if m.type == 'error' and 'Failed to load resource' not in m.text
              else None)
        await pg.goto(f'http://127.0.0.1:{PUERTO}/game.html?probe=aud18',
                      wait_until='domcontentloaded')
        await pg.wait_for_timeout(1000)
        listo = await espera_game(pg)
        afirma('el juego vivo arranca (__PP_GAME con IA y bola)', listo)

        # ---------- A · exposición de fábrica ----------
        am = await ev(pg, '() => window.__PP_AUDIO_MOD || null')
        afirma('window.__PP_AUDIO_MOD expuesto (7 palancas de fábrica)',
               am == ESPERADO_AM, str(am))

        metodos = await ev(pg,
            '() => { const A = window.__PP_GAME.audio;'
            ' return { brush: typeof A._brushLayer, jit: typeof A._amJitter,'
            ' mods: typeof window.__PP_GAME._amMods }; }')
        afirma('métodos AUD18 vivos en el motor (_brushLayer · _amJitter · _amMods)',
               metodos == {'brush': 'function', 'jit': 'function',
                           'mods': 'function'}, str(metodos))

        # ---------- B · payload reutilizado ----------
        reuse = await ev(pg,
            '() => window.__PP_GAME._amMods() === window.__PP_GAME._amMods()')
        afirma('payload _amMods() REUTILIZADO (misma referencia)', bool(reuse))

        # ---------- C · batería al dígito ----------
        spy = await ev(pg, SPY)
        afirma('spy de síntesis instalado', spy == 'SPY OK', spy)
        res = await ev(pg, BATERIA)
        import json as _json
        bat = _json.loads(res)
        if 'error' in bat:
            afirma('batería ejecutada', False, bat['error'])
            raise SystemExit(1)
        shots = bat['shots']
        afirma('payload REUTILIZADO en la batería', bat['reuse'] is True)
        afirma('palaPlano (spin 4 < 20) → sin cepillado []',
               shots.get('palaPlano') == [], str(shots.get('palaPlano')))
        afirma('palaSpin45 → cepillado §183 AL DÍGITO', shots.get('palaSpin45') == R_SPIN45,
               str(shots.get('palaSpin45')))
        afirma('palaSpin45offC095 → cepillado ATENUADO (5264 Hz · g0.063)',
               shots.get('palaSpin45offC095') == R_OFFC095,
               str(shots.get('palaSpin45offC095')))
        afirma('palaSpin45FLUID (Máxima Fluidez) → capas extra saltadas []',
               shots.get('palaSpin45FLUID') == [], str(shots.get('palaSpin45FLUID')))
        afirma('canto edge → tick seco §183 AL DÍGITO (5241 Hz)',
               shots.get('edge') == R_EDGE, str(shots.get('edge')))
        afirma('mesa → legado (cuerpo grave 210>150)',
               shots.get('mesa') == ['O 210>150 sine 0.050s g0.036'],
               str(shots.get('mesa')))
        afirma('red cinta → roce legado + chasquido §183 (3650 Hz) + click (1926)',
               shots.get('netCinta') == R_NETCINTA, str(shots.get('netCinta')))
        afirma('red tela → sordo §183 AL DÍGITO (151>95)',
               shots.get('netTela') == R_NETTELA, str(shots.get('netTela')))

        # ---------- D · kill-switch bidireccional ----------
        afirma('KS · enabled=0 → payload on=0', bat['ksOn0'] is True)
        afirma('KS · pala spin45 → LEGADO mudo (sin cepillado, muestra OK)',
               shots.get('KS_palaSpin45') == [], str(shots.get('KS_palaSpin45')))
        afirma('KS · canto → LEGADO sin tick', shots.get('KS_edge') == [],
               str(shots.get('KS_edge')))
        afirma('KS · red cinta → SOLO el roce legado', shots.get('KS_netCinta') == R_ROCE,
               str(shots.get('KS_netCinta')))
        afirma('KS · mesa ≡ mesa byte a byte', shots.get('KS_mesa') == shots.get('mesa'),
               str(shots.get('KS_mesa')))
        afirma('KS · enabled=1 → payload on=1 (restaurado)', bat['ksOn1'] is True)
        afirma('restauración · cepillado vuelve (draw LCG #6 → 5209 Hz)',
               shots.get('rest_palaSpin45') == R_REST, str(shots.get('rest_palaSpin45')))

        # ---------- E · sellos ----------
        ver = await ev(pg, '() => window.__PP_VERSION || null')
        afirma(f'__PP_VERSION = {ESPERADO_VERSION}', ver == ESPERADO_VERSION, str(ver))
        swjs = await ev(pg,
            "async () => (await (await fetch('sw.js')).text())"
            ".match(/^\\s*const CACHE = '([^']+)'/m)[1]")
        afirma('sw.js CACHE = crazypp-v3.16.0-AUD18',
               swjs == 'crazypp-v3.16.0-AUD18', str(swjs))

        await b.close()

    afirma('0 pageerrors', not errores, ' | '.join(errores[:3]))
    afirma('0 console.error', not conerr, ' | '.join(conerr[:3]))

    print(f'\nSONDA AUD18 · {ok_n} OK · {ko_n} FALLO')
    raise SystemExit(1 if ko_n else 0)


if __name__ == '__main__':
    asyncio.run(main())
