#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""SONDA LIVE RISA1 — arranca el juego DIRECTO DEL CDN DE STAGING
(https://franjavierdavila.github.io/CrazyPP/) y verifica: sello
3.19.20-RISA1 en el arranque, puntoPerdido() vivo con el MP3 del dueño
disparándose de verdad al anotar en La Locura. Uso:
python3 scripts/sonda_live_risa1.py
"""
import asyncio

URL = 'https://franjavierdavila.github.io/CrazyPP/game.html'


async def main():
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
        await page.goto(URL, wait_until='load', timeout=60000)
        await page.wait_for_function('() => !!window.__game', timeout=60000)
        version = await page.evaluate("() => window.__PP_VERSION || ''")
        afirmar(version == '3.19.20-RISA1', 'sello vivo del CDN',
                'version=%s' % version)
        afirmar('puntoPerdido' in (await page.evaluate(
            "() => typeof window.__game.audio.puntoPerdido === 'function'"))
            if False else await page.evaluate(
                "() => typeof window.__game.audio.puntoPerdido === 'function'"),
            'puntoPerdido() disponible en el motor servido')

        await page.evaluate(
            "() => localStorage.setItem('pp_intro_locura', '1')")
        await page.evaluate("() => window.__game.champs.preload('locura')")
        await page.evaluate("() => window.__game.champs.launch('locura')")
        try:
            await page.wait_for_function(
                "() => !!window.__game.champs.active", timeout=40000)
        except Exception:
            pass
        await page.wait_for_timeout(1500)
        activo = await page.evaluate("() => !!window.__game.champs.active")
        afirmar(activo, 'locura activa desde el CDN')

        # espía de AudioBufferSource.start (durations) + fetch del MP3
        await page.evaluate("""() => {
          const actx = window.__game.audio.ctx;
          window.__S = { starts: [], fetches: [] };
          const origFetch = window.fetch.bind(window);
          window.fetch = (u, o) => {
            const s = String(u);
            if (s.indexOf('puntoperdido') >= 0) window.__S.fetches.push(1);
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
                window.__S.starts.push(+dur.toFixed(2));
                return origStart();
              };
              return src;
            };
          }
          return true;
        }""")
        await page.evaluate("""() => {
          const G = window.__game;
          G.rules.state = 'rally';
          G.processIntents(G.rules.applyPoint('player', 'mesa'));
          G.rules.stateTimer = 1e9;
          return true;
        }""")
        await page.wait_for_timeout(3000)
        s1 = await page.evaluate("() => ({ d: window.__S.starts, f: window.__S.fetches.length })")
        afirmar(s1['f'] >= 1, 'puntoperdido.mp3 pedida al CDN vivo',
                'fetches=%d' % s1['f'])
        afirmar(any(abs(d - 1.34) < 0.25 for d in s1['d']),
                'disparo REAL de puntoperdido en vivo (~1,34 s)',
                'durs=%s' % s1['d'])
        nuevos = [e for e in errores if 'isReady' not in e]
        print('pageerrors nuevos (isReady preexistente tolerado): %d'
              % len(nuevos))
        for e in nuevos[:3]:
            print('  · ' + e[:150])
        await browser.close()

    if fallos:
        print('== SONDA LIVE RISA1: %d FALLO(S) ==' % len(fallos))
        raise SystemExit(1)
    print('== SONDA LIVE RISA1: TODO PASS ==')


if __name__ == '__main__':
    asyncio.run(main())
