#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""AUD334-b · SONDA VEREDICTO de la voz del rival (risa + enfado por ARCHIVO).

Fase 334 — informe del dueño: «todos los rivales deben tener sonidos de
risas... añadir sonidos de enfados... sólo lo escucho en Locura».

Reproduce la carrera REAL del punto (la del FIX AUD18) en los 3 campeonatos
activos y AFIRMA, por duración del buffer arrancado (discrimina la risa del
BSO y de cualquier otro buffer):
  A. RISA por archivo al FALLAR el punto (winner 'ai' → laughing):
     locura 2.16 s · magia 1.97 s · oeste 2.86 s (±0.15).
  B. ENFADO por archivo al GANAR el punto (winner 'player' → angry):
     locura 1.49 s · magia 1.67 s · oeste 1.23 s (±0.15).
  C. La voz NO se silencia con arcMute=1: la ganancia del nodo en el
     src.start() es la del volumen pedido (no 0.0001) — el ignoraMute por
     llamada del SDK y el cauce del núcleo (locura) a prueba.

Uso: python3 scripts/probe_aud334_voz2.py
"""
import asyncio
import functools
import http.server
import socketserver
import threading
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
PUERTO = 3151

# duraciones objetivo (s) — del fichero mp3 de cada campeonato
DUR_RISA = {'locura': 2.16, 'magia': 1.97, 'oeste': 2.86}
DUR_ENFADO = {'locura': 1.49, 'magia': 1.67, 'oeste': 1.23}
CHAMPS = [('locura', '__PP_LOCURA'), ('magia', '__PP_MAGIA'),
          ('oeste', '__PP_OESTE')]


def sirve():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler,
                                directory=str(RAIZ / 'public'))
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(('127.0.0.1', PUERTO), handler) as httpd:
        httpd.serve_forever()


JS_INSTR = """() => {
  const A = window.__game.audio;
  window.__AUD = { durs: [], gains: [] };
  const origBS = A.ctx.createBufferSource.bind(A.ctx);
  A.ctx.createBufferSource = (...a) => {
    const s = origBS(...a);
    const os = s.start.bind(s);
    s.start = (...b) => {
      try {
        window.__AUD.durs.push(s.buffer ? +s.buffer.duration.toFixed(2) : null);
        // ganancia VIVA en el start() — el SDK pone 0.0001 (silenciado) o
        // el volumen pedido DESPUÉS de crear el nodo y ANTES del start
        const gn = window.__AUD.__lastGainNode;
        window.__AUD.gains.push(gn ? +gn.gain.value.toFixed(4) : null);
      } catch (e) {}
      return os(...b);
    };
    return s;
  };
  const origG = A.ctx.createGain.bind(A.ctx);
  A.ctx.createGain = (...a) => {
    const g = origG(...a);
    window.__AUD.__lastGainNode = g;
    return g;
  };
  return true;
}"""

JS_PUNTO = """(ganador) => {
  const G = window.__game;
  G.rules.state = 'rally';
  G.audio.rallyQuiet(true);
  return true;
}"""

JS_DISPARA = """(ganador) => {
  const G = window.__game;
  G.processIntents(G.rules.applyPoint(ganador, 'mesa'));
  return true;
}"""


def cerca(durs, objetivo, tol=0.15):
    return [d for d in durs if d is not None and abs(d - objetivo) <= tol]


async def uno(pw, champ, var, errores, fallos):
    def afirmar(nombre, cond, detalle=''):
        print(('  PASS  ' if cond else '  FAIL  ') + nombre +
              ((' · ' + detalle) if detalle else ''))
        if not cond:
            fallos.append('%s: %s' % (champ, nombre))

    browser = await pw.chromium.launch(args=[
        '--autoplay-policy=no-user-gesture-required'])
    page = await browser.new_page()
    page.on('pageerror', lambda e: errores.append(champ + ': ' + str(e)))
    await page.route('**/actualizar.html*', lambda r: r.abort())
    await page.goto('http://localhost:%d/game.html' % PUERTO,
                    wait_until='load', timeout=60000)
    await page.wait_for_function('() => !!window.__game', timeout=45000)
    await page.evaluate("() => localStorage.setItem('pp_intro_%s', '1')" % champ)
    await page.evaluate("() => window.__game.champs.preload('%s')" % champ)
    await page.evaluate("() => window.__game.champs.launch('%s')" % champ)
    try:
        await page.wait_for_function(
            "() => !!(window.%s && window.%s.ctrl() && window.%s.ctrl().active)"
            % (var, var, var), timeout=30000)
    except Exception:
        pass
    await page.wait_for_timeout(1200)
    activo = await page.evaluate(
        "() => !!(window.%s && window.%s.ctrl() && window.%s.ctrl().active)"
        % (var, var, var))
    print('== %s ==' % champ.upper())
    afirmar('campeonato activo', activo)
    if not activo:
        await browser.close()
        return

    await page.evaluate(JS_INSTR)

    # ── A · RISA al fallar el punto ──
    await page.evaluate(JS_PUNTO, "ai")
    await page.wait_for_timeout(250)
    n0 = len(await page.evaluate("() => window.__AUD.durs"))
    await page.evaluate(JS_DISPARA, "ai")
    await page.wait_for_timeout(2600)
    durs = await page.evaluate("() => window.__AUD.durs")
    gan = await page.evaluate("() => window.__AUD.gains")
    nuevas = durs[n0:]
    gann = gan[n0:]
    hit = cerca(nuevas, DUR_RISA[champ])
    afirmar('RISA por archivo (%.2f s)' % DUR_RISA[champ], len(hit) > 0,
            'buffers=%s' % nuevas[:6])
    if hit:
        i = nuevas.index(hit[0])
        afirmar('risa a GANANCIA de voz (no silenciada)',
                gann[i] is not None and gann[i] > 0.3,
                'gain=%s' % gann[i])

    await page.wait_for_timeout(1400)   # respira el anti-spam

    # ── B · ENFADO al ganar el punto (con arcMute=1: ignoraMute) ──
    await page.evaluate("() => { window.__game.audio.arcMute = true; }")
    await page.evaluate(JS_PUNTO, "player")
    await page.wait_for_timeout(250)
    n1 = len(await page.evaluate("() => window.__AUD.durs"))
    await page.evaluate(JS_DISPARA, "player")
    await page.wait_for_timeout(2400)
    durs = await page.evaluate("() => window.__AUD.durs")
    gan = await page.evaluate("() => window.__AUD.gains")
    nuevas = durs[n1:]
    gann = gan[n1:]
    hit = cerca(nuevas, DUR_ENFADO[champ])
    afirmar('ENFADO por archivo (%.2f s)' % DUR_ENFADO[champ], len(hit) > 0,
            'buffers=%s' % nuevas[:6])
    if hit:
        i = nuevas.index(hit[0])
        afirmar('enfado GANA al arcMute (ignoraMute por llamada)',
                gann[i] is not None and gann[i] > 0.3,
                'gain=%s' % gann[i])
    await page.evaluate("() => { window.__game.audio.arcMute = false; }")
    await page.evaluate("() => window.__game.audio.rallyQuiet(false)")
    await browser.close()


async def main():
    hilo = threading.Thread(target=sirve, daemon=True)
    hilo.start()
    import socket as _s
    import time as _t
    for _ in range(30):
        try:
            _s.create_connection(('127.0.0.1', PUERTO), 0.3).close()
            break
        except OSError:
            _t.sleep(0.2)
    from playwright.async_api import async_playwright
    errores, fallos = [], []
    async with async_playwright() as pw:
        for champ, var in CHAMPS:
            await uno(pw, champ, var, errores, fallos)
    print('pageerrors: %d' % len(errores))
    for e in errores[:6]:
        print('  · ' + e[:170])
    print('== AUD334-b: %s ==' % ('TODO PASS' if not fallos else
          'FALLOS: ' + '; '.join(fallos)))
    return 0 if not fallos else 1


if __name__ == '__main__':
    import sys
    sys.exit(asyncio.run(main()))
