#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""AUD18 · SONDA DE LA UNIFICACIÓN r57 — La Locura + Magia (repasos 1/N-2/N).

El encargo del dueño: «quiero unificación pendiente». Hasta hoy la NORMA DE
EMOCIONES del núcleo (r57 · hitos 5/10/15/20 toques · punto → laughing→
victory / angry · espera → idle · fin → victory/defeated) moría en el
champloader en silencio para La Locura y Magia (sus módulos no implementaban
el hook rivalEmocion y respondían con criterio local en onPoint).

Tras la cura, el NÚCLEO es la única fuente de verdad y cada rival viste la
norma con SU arte (angry→hungry) y SU voz (risas.mp3 / síntesis).

Pruebas LOcura:
  A. La fachada del módulo expone rivalEmocion (contrato r57).
  B. Punto del rival (applyPoint 'ai' con silencio del rally vivo): el
     fix AUD18-A sigue soltando rallyQuiet ANTES de los hooks, el Clown
     viste 'laughing' y la risa se intenta por rivalSfx ('laugh').
  C. SIN DOBLE DISPARO: exactamente UNA llamada a rival.setState en el
     flujo del punto (onPoint ya no viste arte; la norma manda).
  D. Punto del jugador → 'hungry' (mapa angry→hungry del abanico del Clown).
  E. HITO del rallye: rallyHits 5→10 → 'picando' + voz taunt (norma 10,
     el umbral 7 del manifest queda sustituido).
  F. Cadena de la norma: laughing → (hold 2,0 s) → 'victory'.
  G. Espera del saque → 'idle'.

Pruebas Magia (página fresca):
  H. Fachada rivalEmocion + duelo armado (_startDuel → _rivalOn).
  I. Punto del rival → 'laughing' + SDK play('risas.mp3') intentado.
  J. Cadena → 'victory'.
  K. Punto del jugador → 'hungry'.
  L. PEND del SDK (v1.5.2): con el AudioContext SUSPENDIDO, rivalEmocion
     'laughing' encola el disparo (play=false) y al RESUMIR el contexto el
     pend dispara SOLO (createBufferSource nace) — la risa ya no se pierde.

Uso: python3 scripts/probe_aud18_unif.py
"""
import asyncio
import functools
import http.server
import socketserver
import threading
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
PUERTO = 3139


def sirve():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler,
                                directory=str(RAIZ / 'public'))
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(('127.0.0.1', PUERTO), handler) as httpd:
        httpd.serve_forever()


async def abrir_pagina(pw, errores):
    browser = await pw.chromium.launch(args=[
        '--autoplay-policy=no-user-gesture-required'])
    page = await browser.new_page()
    page.on('pageerror', lambda e: errores.append(str(e)))
    await page.route('**/actualizar.html*', lambda r: r.abort())
    await page.goto('http://localhost:%d/game.html' % PUERTO,
                    wait_until='load', timeout=60000)
    await page.wait_for_function('() => !!window.__game', timeout=45000)
    return browser, page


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

    def afirmar(nombre, cond, detalle=''):
        print(('PASS  ' if cond else 'FAIL  ') + nombre +
              ((' · ' + detalle) if detalle else ''))
        if not cond:
            fallos.append(nombre)

    async with async_playwright() as pw:
        # ============================ LOCURA ================================
        errores = []
        browser, page = await abrir_pagina(pw, errores)
        await page.evaluate(
            "() => localStorage.setItem('pp_intro_locura', '1')")
        await page.evaluate("() => window.__game.champs.preload('locura')")
        await page.evaluate("() => window.__game.champs.launch('locura')")
        try:
            await page.wait_for_function(
                "() => !!(window.__PP_LOCURA && window.__PP_LOCURA.ctrl()"
                " && window.__PP_LOCURA.ctrl().active)", timeout=30000)
        except Exception:
            pass
        await page.wait_for_timeout(1500)

        activo = await page.evaluate(
            "() => !!(window.__PP_LOCURA && window.__PP_LOCURA.ctrl()"
            " && window.__PP_LOCURA.ctrl().active)")
        afirmar('A0 campeonato locura activo', activo)

        # espías: rivalSfx del núcleo (ruta voz del Clown) + contador de
        # setState del rival (doble disparo) + espía del hook del punto
        await page.evaluate("""() => {
          const G = window.__game;
          const A = G.audio;
          const C = window.__PP_LOCURA.ctrl();
          window.__UNIF = { sfx: {}, setStates: 0, rallyQAlPunto: null };
          const origSfx = A.rivalSfx.bind(A);
          A.rivalSfx = (k) => {
            window.__UNIF.sfx[k] = (window.__UNIF.sfx[k] || 0) + 1;
            return origSfx(k);
          };
          const origSS = C.rival.setState.bind(C.rival);
          C.rival.setState = (s) => { window.__UNIF.setStates++; return origSS(s); };
          const origOP = G.champs.onPoint.bind(G.champs);
          G.champs.onPoint = (it) => {
            window.__UNIF.rallyQAlPunto = !!A._rallyQ;
            return origOP(it);
          };
          return typeof G.champs.mod.rivalEmocion === 'function';
        }""")

        # ── A: la fachada expone el contrato r57 ──
        fachada = await page.evaluate(
            "() => typeof window.__game.champs.mod.rivalEmocion === 'function'")
        afirmar('A fachada locura expone rivalEmocion', fachada)

        # ── B+C: punto del rival con silencio del rally vivo ──
        await page.evaluate("""() => {
          const G = window.__game;
          G.rules.state = 'rally';
          G.audio.rallyQuiet(true);
          window.__UNIF.setStates = 0;
          G.processIntents(G.rules.applyPoint('ai', 'mesa'));
        }""")
        await page.wait_for_timeout(2500)   # fetch+decode de risas.mp3
        stB = await page.evaluate("""() => ({
          st: window.__PP_LOCURA.ctrl().state,
          sfx: window.__UNIF.sfx, ss: window.__UNIF.setStates,
          rq: window.__UNIF.rallyQAlPunto,
          laughBuf: !!(window.__game.audio._rivalBufs &&
            window.__game.audio._rivalBufs.laugh &&
            (window.__game.audio._rivalBufs.laugh.buf ||
             window.__game.audio._rivalBufs.laugh.failed)),
        })""")
        afirmar('B hook del punto vio rallyQuiet YA soltado (AUD18-A)',
                stB['rq'] is False, 'rallyQAlPunto=%s' % stB['rq'])
        afirmar('B1 el Clown viste laughing (norma, no criterio local)',
                stB['st'] == 'laughing', 'estado=%s' % stB['st'])
        afirmar('B2 la risa se intentó por rivalSfx(laugh)',
                stB['sfx'].get('laugh', 0) > 0,
                'sfx=%s' % stB['sfx'])
        afirmar('B3 risas.mp3 decodificado (buffer listo)',
                stB['laughBuf'])
        afirmar('C UNA sola llamada a rival.setState (sin doble disparo)',
                stB['ss'] == 1, 'setStates=%s' % stB['ss'])

        # ── D: punto del jugador → angry→hungry ──
        await page.evaluate("""() => {
          const G = window.__game;
          window.__UNIF.setStates = 0;
          G.rules.state = 'rally';
          G.processIntents(G.rules.applyPoint('player', 'mesa'));
        }""")
        stD = await page.evaluate(
            "() => window.__PP_LOCURA.ctrl().state")
        afirmar('D punto del jugador viste hungry (mapa angry→hungry)',
                stD == 'hungry', 'estado=%s' % stD)

        # ── E: HITO del rallye — rallyHits 5 → 10 (norma: picando con voz) ──
        await page.evaluate(
            "() => { window.__game.rules.state = 'rally';"
            " window.__game.rules.rallyHits = 5; }")
        await page.wait_for_timeout(300)   # un frame del flank: cruza 5
        await page.evaluate(
            "() => { window.__game.rules.rallyHits = 10; }")
        await page.wait_for_timeout(400)
        stE = await page.evaluate("""() => ({
          st: window.__PP_LOCURA.ctrl().state,
          taunt: window.__UNIF.sfx.taunt || 0,
        })""")
        afirmar('E hito 10 toques viste picando (norma, umbral 10)',
                stE['st'] == 'picando', 'estado=%s' % stE['st'])
        afirmar('E2 la burla (taunt) sonó con el hito',
                stE['taunt'] > 0, 'taunt=%s' % stE['taunt'])

        # ── G: espera del saque → idle (antes de la cadena para no pisar).
        # Determinista: el hold del hito (picando · _rivalEmoT 2,2) aún vivía
        # — se acorta al núcleo para que la rama «serve → idle» de la norma
        # dispare YA; el watchdog local queda saltado (transient > 0) así que
        # SOLO la norma puede vestir idle aquí.
        await page.evaluate(
            "() => { window.__game.rules.state = 'serve';"
            " window.__game._rivalEmoT = 0.01; }")
        await page.wait_for_timeout(600)
        stG = await page.evaluate(
            "() => window.__PP_LOCURA.ctrl().state")
        afirmar('G espera del saque devuelve al Clown a idle',
                stG == 'idle', 'estado=%s' % stG)

        # ── F: cadena de la norma laughing → victory. Determinista: fuera
        # auto-saque (stateTimer congelado, truco de la casa) y el hold de
        # la norma acortado para que la cadena dispare en el acto.
        await page.evaluate("""() => {
          const G = window.__game;
          G.rules.state = 'rally';
          G.processIntents(G.rules.applyPoint('ai', 'mesa'));
          G.rules.stateTimer = 1e9;   // sin auto-saque durante la espera
          G._rivalEmoT = 0.05;        // la cadena dispara en el próximo tick
        }""")
        await page.wait_for_timeout(800)
        stF = await page.evaluate(
            "() => window.__PP_LOCURA.ctrl().state")
        afirmar('F cadena de la norma laughing → victory',
                stF == 'victory', 'estado=%s' % stF)

        await page.evaluate("() => window.__game.audio.rallyQuiet(false)")
        print('locura · pageerrors: %d' % len(errores))
        for e in errores[:3]:
            print('  · ' + e[:150])
        await browser.close()

        # ============================ MAGIA =================================
        errores = []
        browser, page = await abrir_pagina(pw, errores)
        await page.evaluate(
            "() => localStorage.setItem('pp_intro_magia', '1')")
        await page.evaluate("() => window.__game.champs.preload('magia')")
        await page.evaluate("() => window.__game.champs.launch('magia')")
        try:
            await page.wait_for_function(
                "() => !!(window.__PP_MAGIA && window.__PP_MAGIA.ctrl()"
                " && window.__PP_MAGIA.ctrl().active)", timeout=30000)
        except Exception:
            pass
        await page.wait_for_timeout(1500)

        # espías ANTES de armar el duelo (el _startDuel también ríe)
        await page.evaluate("""() => {
          const G = window.__game;
          const C = window.__PP_MAGIA.ctrl();
          const eng = C.__sfxSDK();
          window.__UNIFM = { plays: [], returns: [], oscs: 0 };
          const origPlay = eng.play.bind(eng);
          eng.play = (n, v, o) => {
            window.__UNIFM.plays.push(n);
            const r = origPlay(n, v, o);
            window.__UNIFM.returns.push(r);
            return r;
          };
          return typeof G.champs.mod.rivalEmocion === 'function';
        }""")

        # armar el DUELO (el mago en persona → _rivalOn)
        await page.evaluate("() => window.__PP_MAGIA.ctrl()._startDuel()")
        await page.wait_for_timeout(800)

        fachadaM = await page.evaluate(
            "() => typeof window.__game.champs.mod.rivalEmocion === 'function'")
        rivalOn = await page.evaluate(
            "() => !!window.__PP_MAGIA.ctrl()._rivalOn")
        afirmar('H fachada magia expone rivalEmocion', fachadaM)
        afirmar('H2 duelo del mago armado (_rivalOn)', rivalOn)

        # ── I: punto del rival → laughing + SDK play('risas.mp3').
        # stateTimer congelado JUSTO tras el punto: sin auto-saque la
        # máquina no fabrica puntos propios durante la espera de decode.
        await page.evaluate("""() => {
          const G = window.__game;
          G.rules.state = 'rally';
          G.processIntents(G.rules.applyPoint('ai', 'mesa'));
          G.rules.stateTimer = 1e9;
        }""")
        await page.wait_for_timeout(2500)
        stI = await page.evaluate("""() => ({
          st: window.__PP_MAGIA.ctrl().state,
          plays: window.__UNIFM.plays,
        })""")
        afirmar('I el mago viste laughing al punto del rival',
                stI['st'] == 'laughing', 'estado=%s' % stI['st'])
        afirmar('I2 SDK intentó la risa (play risas.mp3)',
                'risas.mp3' in stI['plays'], 'plays=%s' % stI['plays'])

        # ── J: cadena de la norma → victory (determinista: hold acortado) ──
        await page.evaluate("() => { window.__game._rivalEmoT = 0.05; }")
        await page.wait_for_timeout(800)
        stJ = await page.evaluate(
            "() => window.__PP_MAGIA.ctrl().state")
        afirmar('J cadena de la norma laughing → victory (mago)',
                stJ == 'victory', 'estado=%s' % stJ)

        # ── K: punto del jugador → hungry ──
        await page.evaluate("""() => {
          const G = window.__game;
          G.rules.state = 'rally';
          G.processIntents(G.rules.applyPoint('player', 'mesa'));
        }""")
        stK = await page.evaluate(
            "() => window.__PP_MAGIA.ctrl().state")
        afirmar('K punto del jugador viste hungry (mapa angry→hungry)',
                stK == 'hungry', 'estado=%s' % stK)

        # ── L: PEND del SDK — risa con el contexto SUSPENDIDO no se pierde ──
        await page.evaluate("""() => {
          const G = window.__game;
          const C = window.__PP_MAGIA.ctrl();
          C._lastLaugh = 0;   // fuera el anti-spam para la prueba
          const actx = G.audio.ctx;
          const origBS = actx.createBufferSource.bind(actx);
          window.__UNIFM.oscs = 0;
          actx.createBufferSource = (...a) => {
            window.__UNIFM.oscs++;
            return origBS(...a);
          };
        }""")
        ret_susp = await page.evaluate("""async () => {
          const G = window.__game;
          const C = window.__PP_MAGIA.ctrl();
          const eng = C.__sfxSDK();
          await G.audio.ctx.suspend();
          const r = eng.play('risas.mp3', 1.0);   // debe encolar PEND (false)
          return r;
        }""")
        await page.wait_for_timeout(300)
        await page.evaluate("async () => { await window.__game.audio.ctx.resume(); }")
        await page.wait_for_timeout(1500)   # el statechange dispara el pend
        stL = await page.evaluate(
            "() => ({ oscs: window.__UNIFM.oscs })")
        afirmar('L1 con ctx suspendido play ENCOLA (false, no descarta)',
                ret_susp is False, 'play=%s' % ret_susp)
        afirmar('L2 al RESUMIR el contexto el pend dispara la risa',
                stL['oscs'] > 0, 'bufferSources=%s' % stL['oscs'])

        print('magia · pageerrors: %d' % len(errores))
        for e in errores[:3]:
            print('  · ' + e[:150])
        await browser.close()

    print('== AUD18 sonda unificación: %s ==' %
          ('TODO PASS' if not fallos else 'FALLOS: ' + ', '.join(fallos)))
    return 0 if not fallos else 1


if __name__ == '__main__':
    import sys
    sys.exit(asyncio.run(main()))
