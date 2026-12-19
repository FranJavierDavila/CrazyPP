#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""AUD18 · SONDA DEL CAMPEONATO DEL SALVAJE OESTE — repaso 3/N (FSM + risas).

El forajido YA vivía la NORMA r57 (rivalEmocion) y su risa iba por el SDK
createSfx — «fuera del gate, intactos» (§179). El repaso verifica que la
norma responde a los momentos del partido y cura el ÚNICO defecto hallado:
los guards ctx.state !== 'running' / sin-buffer en _playLaugh ANULABAN el
mecanismo PEND del SDK (v1.5.2) — una risa pedida con el contexto dormido
(Quest en segundo plano) o en frío (decode en vuelo) se PERDÍA para siempre.

Pruebas:
  A. Campeonato activo + DUELO armado (_startDuel → _duelOn/_rivalOn).
  B. Punto del rival (applyPoint 'ai') → el forajido viste 'laughing' y el
     SDK intenta play('risas.mp3').
  C. Punto del jugador → 'angry' (el Oeste tiene angry.webp directo).
  D. PEND del SDK: ctx SUSPENDIDO → play encola (false); al RESUMIR, el
     pend dispara (createBufferSource nace) — la risa ya no se pierde.
  E. Traducción de la norma completa: rivalEmocion('defeated')/'victory'/
     'panic'/'picando' visten el arte del forajido (12 poses).
  F. risas.mp3 existe y se decodifica en el motor del SDK.

Uso: python3 scripts/probe_aud18_oeste.py
"""
import asyncio
import functools
import http.server
import socketserver
import threading
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
PUERTO = 3140


def sirve():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler,
                                directory=str(RAIZ / 'public'))
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(('127.0.0.1', PUERTO), handler) as httpd:
        httpd.serve_forever()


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
        await page.wait_for_function('() => !!window.__game', timeout=45000)
        await page.evaluate(
            "() => localStorage.setItem('pp_intro_oeste', '1')")
        await page.evaluate("() => window.__game.champs.preload('oeste')")
        await page.evaluate("() => window.__game.champs.launch('oeste')")
        try:
            await page.wait_for_function(
                "() => !!(window.__PP_OESTE && window.__PP_OESTE.ctrl()"
                " && window.__PP_OESTE.ctrl().active)", timeout=30000)
        except Exception:
            pass
        await page.wait_for_timeout(1500)

        activo = await page.evaluate(
            "() => !!(window.__PP_OESTE && window.__PP_OESTE.ctrl()"
            " && window.__PP_OESTE.ctrl().active)")
        afirmar('A0 campeonato oeste activo', activo)

        # espía del SDK (risas) — el forajido ríe al PRESENTARSE en el duelo
        await page.evaluate("""() => {
          const G = window.__game;
          const C = window.__PP_OESTE.ctrl();
          const eng = C.__sfxSDK();
          window.__UNIFO = { plays: [], returns: [], oscs: 0 };
          const origPlay = eng.play.bind(eng);
          eng.play = (n, v, o) => {
            window.__UNIFO.plays.push(n);
            const r = origPlay(n, v, o);
            window.__UNIFO.returns.push(r);
            return r;
          };
          return typeof G.champs.mod.rivalEmocion === 'function';
        }""")

        # ── A: DUELO armado ──
        await page.evaluate("() => window.__PP_OESTE.ctrl()._startDuel(1)")
        await page.wait_for_timeout(800)
        duel = await page.evaluate("""() => ({
          on: !!window.__PP_OESTE.ctrl()._duelOn,
          rivalOn: !!window.__PP_OESTE.ctrl()._rivalOn,
        })""")
        afirmar('A duelo del forajido armado (_duelOn + _rivalOn)',
                duel['on'] and duel['rivalOn'])

        # ── B: punto del rival → laughing + SDK play('risas.mp3').
        # stateTimer congelado tras el punto: la máquina no fabrica puntos
        # propios durante la espera (lectura determinista).
        await page.evaluate("() => { window.__PP_OESTE.ctrl()._laughLast = 0; }")
        await page.evaluate("""() => {
          const G = window.__game;
          G.rules.state = 'rally';
          G.processIntents(G.rules.applyPoint('ai', 'mesa'));
          G.rules.stateTimer = 1e9;
        }""")
        await page.wait_for_timeout(2500)
        stB = await page.evaluate("""() => ({
          st: window.__PP_OESTE.ctrl().state,
          plays: window.__UNIFO.plays,
        })""")
        afirmar('B el forajido viste laughing al punto del rival',
                stB['st'] == 'laughing', 'estado=%s' % stB['st'])
        afirmar('B2 SDK intentó la risa (play risas.mp3)',
                'risas.mp3' in stB['plays'], 'plays=%s' % stB['plays'])

        # ── C: punto del jugador → angry (directo en el Oeste) ──
        await page.evaluate("""() => {
          const G = window.__game;
          G.rules.state = 'rally';
          G.processIntents(G.rules.applyPoint('player', 'mesa'));
        }""")
        stC = await page.evaluate(
            "() => window.__PP_OESTE.ctrl().state")
        afirmar('C punto del jugador viste angry (arte directo del Oeste)',
                stC == 'angry', 'estado=%s' % stC)

        # ── D: PEND del SDK — risa con el contexto SUSPENDIDO no se pierde ──
        ret_susp = await page.evaluate("""async () => {
          const G = window.__game;
          const C = window.__PP_OESTE.ctrl();
          const eng = C.__sfxSDK();
          const actx = G.audio.ctx;
          const origBS = actx.createBufferSource.bind(actx);
          window.__UNIFO.oscs = 0;
          actx.createBufferSource = (...a) => {
            window.__UNIFO.oscs++;
            return origBS(...a);
          };
          await actx.suspend();
          C._laughLast = 0;
          const r = eng.play('risas.mp3', 0.8, { pan: 0.4 });
          return r;
        }""")
        await page.wait_for_timeout(300)
        await page.evaluate("async () => { await window.__game.audio.ctx.resume(); }")
        await page.wait_for_timeout(1500)
        stD = await page.evaluate("() => ({ oscs: window.__UNIFO.oscs })")
        afirmar('D1 con ctx suspendido play ENCOLA (false, no descarta)',
                ret_susp is False, 'play=%s' % ret_susp)
        afirmar('D2 al RESUMIR el contexto el pend dispara la risa',
                stD['oscs'] > 0, 'bufferSources=%s' % stD['oscs'])

        # ── E: traducción de la norma completa (arte del forajido) ──
        stE = await page.evaluate("""() => {
          const C = window.__PP_OESTE.ctrl();
          const out = {};
          for (const st of ['panic', 'picando', 'surprised', 'loosing',
                            'focused', 'crazy', 'victory', 'defeated']) {
            C.rivalEmocion(st);
            out[st] = C.state;
          }
          return out;
        }""")
        okE = all(stE[k] == k for k in
                  ['panic', 'picando', 'surprised', 'loosing', 'focused',
                   'crazy', 'victory', 'defeated'])
        afirmar('E la norma viste TODOS los estados del forajido', okE,
                ' '.join('%s=%s' % kv for kv in stE.items()))

        # ── F: risas.mp3 decodificado en el motor del SDK ──
        await page.wait_for_timeout(1200)
        buf = await page.evaluate(
            "() => !!window.__PP_OESTE.ctrl().__sfxSDK().tiene('risas.mp3')")
        afirmar('F risas.mp3 decodificado (cache del SDK)', buf)

        # limpieza: suelta el silencio para el corte del estado
        await page.evaluate("() => window.__game.audio.rallyQuiet(false)")
        print('pageerrors: %d' % len(errores))
        for e in errores[:4]:
            print('  · ' + e[:160])
        await browser.close()

    print('== AUD18 sonda oeste: %s ==' %
          ('TODO PASS' if not fallos else 'FALLOS: ' + ', '.join(fallos)))
    return 0 if not fallos else 1


if __name__ == '__main__':
    import sys
    sys.exit(asyncio.run(main()))
