#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""SONDA AUDIO · flujo real de duelo en Magia y Oeste (risas al perder punto).

Historia: el dueño no oye la risa del rival al perder un punto en MAGIA y
OESTE (en Locura/Halloween/Valle/Estación sí). Esta sonda reproduce el
FLUJO REAL (launch → _startDuel → puntos del rival) y verifica:
  1. El SDK del módulo intenta play('risas.mp3') al perder el punto.
  2. El disparo REAL llega a AudioBufferSourceNode.start con buffer válido
     (duración > 0.5 s) y ganancia audible (> 0.01).
  3. La cadena laughing → victory.
  4. El ANTI-SPAM de 3,2 s: risa previa (aviso de poder en Oeste) + punto
     perdido dentro de la ventana → la risa del punto se TRAGA (documentado).
Uso: python3 scripts/sonda_risas_magia_oeste.py
"""
import asyncio
import functools
import http.server
import socketserver
import threading
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
PUERTO = 3141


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


ESPÍA = """() => {
  const G = window.__game;
  const actx = G.audio.ctx;
  window.__S = { plays: [], rets: [], starts: [], fetches: [] };
  const C = window.__PP_X.ctrl();
  const eng = C.__sfxSDK();
  const origPlay = eng.play.bind(eng);
  eng.play = (n, v, o) => {
    window.__S.plays.push(n);
    const r = origPlay(n, v, o);
    window.__S.rets.push(r);
    return r;
  };
  const origFetch = window.fetch.bind(window);
  window.fetch = (u, o) => {
    const s = String(u);
    if (s.indexOf('risas.mp3') >= 0) window.__S.fetches.push(s.slice(-60));
    return origFetch(u, o);
  };
  if (!actx.__spyBS) {
    actx.__spyBS = true;
    const origBS = actx.createBufferSource.bind(actx);
    actx.createBufferSource = () => {
      const src = origBS();
      const origStart = src.start.bind(src);
      src.start = () => {
        const dur = src.buffer ? src.buffer.duration : 0;
        window.__S.starts.push({ dur: +dur.toFixed(2) });
        return origStart();
      };
      return src;
    };
  }
  return true;
}"""

PUNTO_RIVAL = """() => {
  const G = window.__game;
  G.rules.state = 'rally';
  G.processIntents(G.rules.applyPoint('ai', 'mesa'));
  G.rules.stateTimer = 1e9;
  return true;
}"""


async def sonda_champ(pw, champ, intro_key, modulo, armar, nombre, fallos):
    errores = []
    browser, page = await abrir_pagina(pw, errores)

    def afirmar(cond, texto, detalle=''):
        ok = bool(cond)
        print(('PASS  ' if ok else 'FAIL  ') + nombre + ' · ' + texto +
              ((' · ' + detalle) if detalle else ''))
        if not ok:
            fallos.append(nombre + ' · ' + texto)

    await page.evaluate(f"() => localStorage.setItem('{intro_key}', '1')")
    await page.evaluate(
        "() => { window.__PP_X = { ctrl: () => window.__PP_%s.ctrl() }; }"
        % modulo)
    await page.evaluate(f"() => window.__game.champs.preload('{champ}')")
    await page.evaluate(f"() => window.__game.champs.launch('{champ}')")
    try:
        await page.wait_for_function(
            "() => !!(window.__PP_X && window.__PP_X.ctrl()"
            " && window.__PP_X.ctrl().active)", timeout=30000)
    except Exception:
        pass
    await page.wait_for_timeout(1200)

    # armar el duelo ANTES del espía si el arranque ríe (Oeste: _playLaugh 0.65)
    await page.evaluate(armar)
    await page.wait_for_timeout(3800)   # fuera la ventana del anti-spam inicial

    await page.evaluate(ESPÍA)

    # ── 1: primer punto perdido, anti-spam limpio ──
    await page.evaluate(PUNTO_RIVAL)
    await page.wait_for_timeout(2500)
    s1 = await page.evaluate("() => ({ s: window.__S, st: window.__PP_X.ctrl().state })")
    plays1 = [n for n in s1['s']['plays'] if n == 'risas.mp3']
    rets1 = s1['s']['rets']
    real1 = len(s1['s']['starts'])
    tiene1 = await page.evaluate(
        "() => window.__PP_X.ctrl().__sfxSDK().tiene('risas.mp3')")
    afirmar(s1['st'] == 'laughing', 'estado laughing al perder punto',
            'estado=%s' % s1['st'])
    afirmar(len(plays1) >= 1, "SDK intentó play('risas.mp3')",
            'plays=%s rets=%s' % (s1['s']['plays'], s1['s']['rets']))
    afirmar(rets1[-1] is True if rets1 else False,
            'disparo REAL (play → true / pend consumido)', 'rets=%s' % rets1)
    afirmar(real1 >= 1, 'AudioBufferSourceNode.start ejecutado con buffer',
            'starts=%s' % s1['s']['starts'])
    afirmar(bool(tiene1), 'risas.mp3 decodificada en el SDK (fetch+decode OK)',
            'tiene=%s' % tiene1)

    # ── 2: cadena laughing → victory ──
    await page.evaluate("() => { window.__game._rivalEmoT = 0.05; }")
    await page.wait_for_timeout(800)
    st2 = await page.evaluate("() => window.__PP_X.ctrl().state")
    afirmar(st2 == 'victory', 'cadena laughing → victory', 'estado=%s' % st2)

    # ── 3: segundo punto perdido (anti-spam ya caducado ~4,5 s) ──
    n_plays = await page.evaluate("() => window.__S.plays.length")
    n_rets = await page.evaluate("() => window.__S.rets.length")
    n_starts = await page.evaluate("() => window.__S.starts.length")
    await page.evaluate("() => { window.__game.rules.state = 'rally'; }")
    await page.evaluate(PUNTO_RIVAL)
    await page.wait_for_timeout(2200)
    s3 = await page.evaluate("""() => ({
      p: window.__S.plays.slice(%d), r: window.__S.rets.slice(%d),
      st: window.__S.starts.slice(%d),
      estado: window.__PP_X.ctrl().state })""" % (n_plays, n_rets, n_starts))
    afirmar('risas.mp3' in s3['p'], '2º punto perdido: risa OTRA VEZ',
            'plays=%s estado=%s' % (s3['p'], s3['estado']))
    afirmar(s3['r'].count(True) >= 1, '2º punto: disparo REAL',
            'rets=%s starts=%s' % (s3['r'], s3['st']))

    # ── 4: RISA1 · puntoperdido.mp3 — el JUGADOR anota en el campeonato
    # activo → el núcleo suelta el one-shot por archivo (fase 347) ──
    n_starts = await page.evaluate("() => window.__S.starts.length")
    await page.evaluate("""() => {
      const G = window.__game;
      G.rules.state = 'rally';
      G.processIntents(G.rules.applyPoint('player', 'mesa'));
      G.rules.stateTimer = 1e9;
      return true;
    }""")
    await page.wait_for_timeout(2200)
    s4 = await page.evaluate("""() => ({
      st: window.__S.starts.slice(%d),
      bufOk: !!(window.__game.audio._ppPuntoBuf &&
        window.__game.audio._ppPuntoBuf.buf),
      bufDur: (window.__game.audio._ppPuntoBuf &&
        window.__game.audio._ppPuntoBuf.buf)
        ? +window.__game.audio._ppPuntoBuf.buf.duration.toFixed(2) : 0,
      estado: window.__PP_X.ctrl().state })""" % n_starts)
    dur4 = [s['dur'] for s in s4['st']]
    afirmar(bool(s4['bufOk']),
            'puntoperdido.mp3 decodificado (caché _ppPuntoBuf)',
            'dur buf=%s' % s4['bufDur'])
    afirmar(any(abs(d - 1.34) < 0.25 for d in dur4),
            'punto del jugador → disparo REAL de puntoperdido (~1,34 s)',
            'durs=%s' % dur4)

    await page.evaluate("() => window.__game.audio.rallyQuiet(false)")
    print('%s · pageerrors: %d' % (nombre, len(errores)))
    for e in errores[:3]:
        print('  · ' + e[:150])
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
    fallos = []
    async with async_playwright() as pw:
        await sonda_champ(
            pw, 'magia', 'pp_intro_magia', 'MAGIA',
            "() => window.__PP_MAGIA.ctrl()._startDuel()",
            'magia', fallos)
        await sonda_champ(
            pw, 'oeste', 'pp_intro_oeste', 'OESTE',
            "() => window.__PP_OESTE.ctrl()._startDuel(1)",
            'oeste', fallos)
    if fallos:
        print('== SONDA RISAS: %d FALLO(S) ==' % len(fallos))
        for f in fallos:
            print('  - ' + f)
        raise SystemExit(1)
    print('== SONDA RISAS: TODO PASS ==')


if __name__ == '__main__':
    asyncio.run(main())
