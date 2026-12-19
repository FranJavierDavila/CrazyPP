#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""AUD18 · SONDA DEL CAMPEONATO DE LA LOCURA — risa del rival + avisos.

Reproduce la carrera que mató la risa del Clown:
  · El flank FLUID2 (c12 animate, temprano) llama audio.rallyQuiet(true)
    cuando rules.state === 'rally'.
  · El punto muere DENTRO del update: applyPoint cambia el estado a
    'point' y processIntents → champs.onPoint → rival.setState('laughing')
    → audio.rivalSfx('laugh') AÚN con _rallyQ=true (el flank del frame
    siguiente llegaría tarde) → la risa se DESCARTA. Nunca suena.

Pruebas:
  A. Risa al punto del Clown: rally vivo + punto 'ai' → la risa (risas.mp3)
     debe intentarse y decodificarse.
  B. Aviso de match-point (panic) DURANTE el rally → 1 disparo jugable.
  C. Burla «ña ña ña» (taunt) en rallye largo → 1 disparo por rallye.
  D. Cadena del archivo: __PP_ARCADE_DATA.sounds.laugh → fetch+decode OK.

Uso: python3 scripts/probe_aud18_locura.py
"""
import asyncio
import functools
import http.server
import socketserver
import threading
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
PUERTO = 3138


def sirve():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler,
                                directory=str(RAIZ / 'public'))
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(('127.0.0.1', PUERTO), handler) as httpd:
        httpd.serve_forever()


JS_INSTRUMENTAR = """() => {
  const G = window.__game;
  const A = G.audio;
  window.__AUD18 = { rallyQAlPunto: null, risaIntentos: 0,
    risaSynth: 0, panicIntentos: 0, tauntIntentos: 0,
    bufLaugh: null, bufPanic: null, decodeErr: null, puntos: 0 };
  // espía de la ruta ARCHIVO (risas.mp3 decodificado)
  const origBuf = A._playRivalBuffer.bind(A);
  A._playRivalBuffer = (kind, url) => {
    if (kind === 'laugh') window.__AUD18.risaIntentos++;
    if (kind === 'panic') window.__AUD18.panicIntentos++;
    if (kind === 'taunt') window.__AUD18.tauntIntentos++;
    return origBuf(kind, url);
  };
  // espía de la ruta SÍNTESIS (respaldo cuando el manifest no declara
  // archivo para ese tipo — p.ej. panic/taunt en La Locura — o al fallar)
  const origSynth = A.rivalSfxSynth.bind(A);
  A.rivalSfxSynth = (kind) => {
    if (kind === 'laugh') window.__AUD18.risaSynth++;
    if (kind === 'panic') window.__AUD18.panicIntentos++;
    if (kind === 'taunt') window.__AUD18.tauntIntentos++;
    return origSynth(kind);
  };
  // espía del hook del campeonato: ¿cómo estaba _rallyQ al procesar el punto?
  const C = G.champs;
  const origOnPoint = C.onPoint.bind(C);
  C.onPoint = (it) => {
    window.__AUD18.rallyQAlPunto = !!A._rallyQ;
    window.__AUD18.puntos++;
    return origOnPoint(it);
  };
  return true;
}"""

JS_ESTADO = """() => {
  const A = window.__game.audio;
  const B = (k) => !!(A._rivalBufs && A._rivalBufs[k] &&
    (A._rivalBufs[k].buf || A._rivalBufs[k].failed));
  const R = window.__AUD18 || {};
  return {
    rallyQ: !!A._rallyQ,
    ctxState: A.ctx ? A.ctx.state : 'sin-ctx',
    masterOk: !!A.master,
    bufLaugh: B('laugh'), bufPanic: B('panic'), bufTaunt: B('taunt'),
    laughFailed: !!(A._rivalBufs && A._rivalBufs.laugh &&
      A._rivalBufs.laugh.failed),
    soundsUrl: (window.__PP_ARCADE_DATA && window.__PP_ARCADE_DATA.sounds &&
      window.__PP_ARCADE_DATA.sounds.laugh) || '',
    rivalState: (window.__PP_LOCURA && window.__PP_LOCURA.ctrl() &&
      window.__PP_LOCURA.ctrl().state) || '',
    rec: R,
  };
}"""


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

    fallos = []
    errores = []

    def afirmar(nombre, cond, detalle=''):
        print(('PASS  ' if cond else 'FAIL  ') + nombre +
              ((' · ' + detalle) if detalle else ''))
        if not cond:
            fallos.append(nombre)

    async with async_playwright() as pw:
        browser = await pw.chromium.launch(args=[
            '--autoplay-policy=no-user-gesture-required'])
        page = await browser.new_page()
        page.on('pageerror', lambda e: errores.append(str(e)))
        await page.route('**/actualizar.html*', lambda r: r.abort())
        await page.goto('http://localhost:%d/game.html' % PUERTO,
                        wait_until='load', timeout=60000)
        await page.wait_for_function('() => !!window.__game',
                                     timeout=45000)
        await page.evaluate(
            "() => localStorage.setItem('pp_intro_locura', '1')")
        # preload + launch del campeonato (sin intro: localStorage puesto)
        await page.evaluate("() => window.__game.champs.preload('locura')")
        await page.evaluate("() => window.__game.champs.launch('locura')")
        try:
            await page.wait_for_function(
                "() => !!(window.__PP_LOCURA && window.__PP_LOCURA.ctrl()"
                " && window.__PP_LOCURA.ctrl().active)",
                timeout=30000)
        except Exception:
            pass
        await page.wait_for_timeout(1500)

        activo = await page.evaluate(
            "() => !!(window.__PP_LOCURA && window.__PP_LOCURA.ctrl()"
            " && window.__PP_LOCURA.ctrl().active)")
        afirmar('campeonato locura activo', activo)

        # instrumenta ANTES de tocar nada
        await page.evaluate(JS_INSTRUMENTAR)

        # ── PRUEBA D: la URL del archivo de risas existe ──
        st0 = await page.evaluate(JS_ESTADO)
        afirmar('manifest publica sounds.laugh (risas.mp3)',
                bool(st0['soundsUrl']), st0['soundsUrl'][-60:])

        # ── PRUEBA A: risa al caer el punto del Clown ──
        # reproduce la carrera: rally vivo (el flank ya puso el silencio)
        # y el punto muere dentro del update
        await page.evaluate("""() => {
          const G = window.__game;
          G.rules.state = 'rally';
          G.audio.rallyQuiet(true);
        }""")
        await page.wait_for_timeout(250)   # un frame del flank con rally
        await page.evaluate("""() => {
          const G = window.__game;
          G.processIntents(G.rules.applyPoint('ai', 'mesa'));
        }""")
        await page.wait_for_timeout(3000)   # fetch+decode de risas.mp3
        stA = await page.evaluate(JS_ESTADO)
        print('ctx audio: %s · master: %s' % (stA['ctxState'],
              'sí' if stA.get('masterOk') else '(sin master)'))
        afirmar('el hook del punto vio el silencio LEVANTADO (fix)',
                stA['rec']['rallyQAlPunto'] is False,
                'rallyQAlPunto=%s' % stA['rec']['rallyQAlPunto'])
        afirmar('la risa se INTENTO (ruta archivo o sintesis)',
                stA['rec']['risaIntentos'] > 0 or stA['rec']['risaSynth'] > 0,
                'archivo=%d synth=%d' % (stA['rec']['risaIntentos'],
                                         stA['rec']['risaSynth']))
        afirmar('risas.mp3 decodificado (buffer listo)',
                stA['bufLaugh'] and not stA['laughFailed'],
                'failed=%s' % stA['laughFailed'])

        # ── PRUEBA B: panic (match-point) durante el rally ──
        # la síntesis de rivalSfx es INLINE (no pasa por rivalSfxSynth):
        # medimos osciladores creados DENTRO de la llamada (delta) — si el
        # gate FLUID2 la dejara pasar, el cuerpo sintético crea ≥1 osc.
        await page.evaluate("""() => {
          const G = window.__game;
          const A = G.audio;
          G.rules.state = 'rally';
          A.rallyQuiet(true);
          const origOsc = A.ctx.createOscillator.bind(A.ctx);
          let oscs = 0;
          A.ctx.createOscillator = (...a) => { oscs++; return origOsc(...a); };
          try { A.rivalSfx('panic'); } finally { A.ctx.createOscillator = origOsc; }
          window.__AUD18.panicOscs = oscs;
        }""")
        await page.wait_for_timeout(700)
        stB = await page.evaluate(JS_ESTADO)
        afirmar('aviso PANIC pasa el silencio del rally (jugable)',
                stB['rec'].get('panicOscs', 0) > 0,
                'osciladores=%s' % stB['rec'].get('panicOscs'))

        # ── PRUEBA C: taunt («ña ña ña» rallye largo) durante el rally ──
        await page.evaluate("""() => {
          const G = window.__game;
          const A = G.audio;
          const origOsc = A.ctx.createOscillator.bind(A.ctx);
          let oscs = 0;
          A.ctx.createOscillator = (...a) => { oscs++; return origOsc(...a); };
          try { A.rivalSfx('taunt'); } finally { A.ctx.createOscillator = origOsc; }
          window.__AUD18.tauntOscs = oscs;
        }""")
        await page.wait_for_timeout(400)
        stC = await page.evaluate(JS_ESTADO)
        afirmar('burla TAUNT pasa el silencio del rally (1 por rallye)',
                stC['rec'].get('tauntOscs', 0) > 0,
                'osciladores=%s' % stC['rec'].get('tauntOscs'))

        # ── limpieza: suelta el silencio para el corte del estado ──
        await page.evaluate("() => window.__game.audio.rallyQuiet(false)")

        print('estado del rival tras las pruebas: %s' % stC['rivalState'])
        print('pageerrors: %d' % len(errores))
        for e in errores[:4]:
            print('  · ' + e[:160])
        await browser.close()

    print('== AUD18 sonda locura: %s ==' %
          ('TODO PASS' if not fallos else 'FALLOS: ' + ', '.join(fallos)))
    return 0 if not fallos else 1


if __name__ == '__main__':
    import sys
    sys.exit(asyncio.run(main()))
