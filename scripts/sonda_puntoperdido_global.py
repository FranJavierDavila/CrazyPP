#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""SONDA RISA1 · puntoperdido GLOBAL — La Locura (campeonato que NO
toca este parche; halloween/estacion_orbital están tras CANDADO de
progreso — candados CONFIG_TORNEOS — y no arrancan en perfil fresco): el punto del JUGADOR en el campeonato activo suelta
puntoperdido.mp3 aunque el módulo no declare nada (la norma es del
NÚCLEO, «para todos los campeonatos»). Uso:
python3 scripts/sonda_puntoperdido_global.py   (locura)
"""
import asyncio
import functools
import http.server
import socketserver
import threading
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
PUERTO = 3143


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

    def afirmar(cond, texto, detalle=''):
        print(('PASS  ' if cond else 'FAIL  ') + texto +
              ((' · ' + detalle) if detalle else ''))
        if not cond:
            fallos.append(texto)

    async with async_playwright() as pw:
        errores = []
        browser = await pw.chromium.launch(args=[
            '--autoplay-policy=no-user-gesture-required'])
        page = await browser.new_page()
        page.on('pageerror', lambda e: errores.append(str(e)))
        await page.route('**/actualizar.html*', lambda r: r.abort())
        await page.goto('http://localhost:%d/game.html' % PUERTO,
                        wait_until='load', timeout=60000)
        await page.wait_for_function('() => !!window.__game', timeout=45000)
        await page.evaluate(
            "() => localStorage.setItem('pp_intro_locura', '1')")
        await page.evaluate("() => window.__game.champs.preload('locura')")
        await page.evaluate("() => window.__game.champs.launch('locura')")
        try:
            await page.wait_for_function(
                "() => !!(window.__game.champs.active)", timeout=30000)
        except Exception:
            pass
        await page.wait_for_timeout(1500)
        activo = await page.evaluate("() => !!window.__game.champs.active")
        afirmar(activo, 'campeonato locura activo')

        await page.evaluate("""() => {
          const actx = window.__game.audio.ctx;
          window.__S = { starts: [] };
          if (!actx.__spyBS) {
            actx.__spyBS = true;
            const origBS = actx.createBufferSource.bind(actx);
            actx.createBufferSource = () => {
              const src = origBS();
              const origStart = src.start.bind(src);
              src.start = () => {
                const dur = src.buffer ? src.buffer.duration : 0;
                window.__S.starts.push(+dur.toFixed(2));
                return origStart();
              };
              return src;
            };
          }
          return true;
        }""")

        # punto del JUGADOR en el campeonato activo → puntoperdido
        await page.evaluate("""() => {
          const G = window.__game;
          G.rules.state = 'rally';
          G.processIntents(G.rules.applyPoint('player', 'mesa'));
          G.rules.stateTimer = 1e9;
          return true;
        }""")
        await page.wait_for_timeout(2200)
        s1 = await page.evaluate("""() => ({
          durs: window.__S.starts,
          bufOk: !!(window.__game.audio._ppPuntoBuf &&
            window.__game.audio._ppPuntoBuf.buf),
          bufDur: (window.__game.audio._ppPuntoBuf &&
            window.__game.audio._ppPuntoBuf.buf)
            ? +window.__game.audio._ppPuntoBuf.buf.duration.toFixed(2) : 0,
        })""")
        afirmar(bool(s1['bufOk']), 'puntoperdido decodificado (locura)',
                'dur=%s' % s1['bufDur'])
        afirmar(any(abs(d - 1.34) < 0.25 for d in s1['durs']),
                'disparo REAL de puntoperdido en locura (~1,34 s)',
                'durs=%s' % s1['durs'])

        # y el punto PERDIDO en halloween NO debe dispararlo (solo con
        # winner 'player'); la risa del zombi va por rivalSfx del núcleo
        n0 = len(s1['durs'])
        await page.evaluate("""() => {
          const G = window.__game;
          G.rules.state = 'rally';
          G.processIntents(G.rules.applyPoint('ai', 'mesa'));
          G.rules.stateTimer = 1e9;
          return true;
        }""")
        await page.wait_for_timeout(1200)
        s2 = await page.evaluate("() => window.__S.starts.slice(%d)" % n0)
        afirmar(not any(abs(d - 1.34) < 0.25 for d in s2),
                'punto PERDIDO del jugador NO dispara puntoperdido',
                'durs=%s' % s2)

        print('locura · pageerrors: %d' % len(errores))
        for e in errores[:3]:
            print('  · ' + e[:150])
        await browser.close()

    if fallos:
        print('== SONDA PUNTOPERDIDO GLOBAL: %d FALLO(S) ==' % len(fallos))
        raise SystemExit(1)
    print('== SONDA PUNTOPERDIDO GLOBAL: TODO PASS ==')


if __name__ == '__main__':
    asyncio.run(main())
