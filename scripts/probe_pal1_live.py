#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""PAL1 · SONDA EN VIVO del sistema data-driven de palas (v3.13.0-PAL1).
Verifica sobre el juego REAL (game.html servido + Playwright headless):
  · catálogo expuesto (__PP_PADDLE_PERKS): 11 palas, 9 realistic + 2
    fictional, dual ±1 en carbon, perfil arcade en plasma/caos.
  · el flujo REAL del núcleo: __PP_SET_PADDLE_SKIN('plasma') +
    rules.startMatch() empuja __PP_SET_PADDLE_MODE → __PP_PADDLE_MODE_STATE
    publicado (fallback en normales · arcade de serie en duelos).
  · el aviso de restricción (pala_aviso_fic) en partida normal.
  · campeonato arcade: perfil SÓLO con arcadeRules:true (__PP_CHAMP_ARC).
  · modos desconocidos → 'match' seguro. 0 pageerrors.
Uso: python3 scripts/probe_pal1_live.py
"""
import asyncio
import functools
import http.server
import socketserver
import sys
import threading
import time
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
PUERTO = 8771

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


async def main():
    hilo = threading.Thread(target=sirve, daemon=True)
    hilo.start()
    for _ in range(30):
        try:
            import socket as _s
            _s.create_connection(('127.0.0.1', PUERTO), 0.3).close()
            break
        except OSError:
            time.sleep(0.2)
    from playwright.async_api import async_playwright
    async with async_playwright() as p:
        b = await p.chromium.launch(args=[
            '--enable-unsafe-swiftshader',
            '--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width': 1280, 'height': 800})
        errores = []
        pg.on('pageerror', lambda e: errores.append(str(e)))
        await pg.goto(f'http://127.0.0.1:{PUERTO}/game.html',
                      wait_until='domcontentloaded')
        await pg.wait_for_function(
            '() => window.__PP_GAME && window.__PP_VERSION', timeout=90000)
        await pg.wait_for_timeout(600)

        # A · catálogo expuesto: forma completa
        cat = await pg.evaluate("""() => {
          const C = window.__PP_PADDLE_PERKS || {};
          const ids = Object.keys(C);
          const real = ids.filter(k => C[k].tier === 'realistic');
          const fic = ids.filter(k => C[k].tier === 'fictional');
          return { n: ids.length, real, fic,
            carbonDual: !!(C.carbon && C.carbon.dual &&
              C.carbon.dual['1'] && C.carbon.dual['-1']),
            plasmaArc: !!(C.plasma && C.plasma.arcade &&
              C.plasma.arcade.spinMul && C.plasma.arcade.magnusBoost),
            caosArc: !!(C.caos && C.caos.arcade && C.caos.fallback),
            plasmaFb: C.plasma && C.plasma.fallback,
            caosFb: C.caos && C.caos.fallback };
        }""")
        afirma('catálogo: 11 palas expuestas', cat['n'] == 11, str(cat['n']))
        afirma('9 realistic + 2 fictional',
               len(cat['real']) == 9 and len(cat['fic']) == 2,
               ','.join(cat['fic']))
        afirma('carbon dual ±1 (goma giro/dura)', cat['carbonDual'])
        afirma('plasma y caos con perfil arcade + fallback',
               cat['plasmaArc'] and cat['caosArc'] and
               cat['plasmaFb'] == 'fuego' and cat['caosFb'] == 'arcoiris')

        # B · flujo REAL: skin plasma equipada + partida normal → fallback
        flujo = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          window.__PP_SET_PADDLE_SKIN('plasma');
          g.rules.startMatch('match');
          const st = window.__PP_PADDLE_MODE_STATE || {};
          return { msg: String((g.rules && g.rules.message) || ''), st };
        }""")
        await pg.wait_for_timeout(200)
        st = flujo['st']
        afirma('partida normal: plasma → FALLBACK a fuego (restringida)',
               st.get('efectiva') == 'fuego' and st.get('tier') == 'realistic' and
               st.get('restringida') is True and st.get('fallbackDe') == 'plasma',
               'efectiva=%s' % st.get('efectiva'))
        afirma('aviso de restricción con el nombre realista',
               'Fuego' in flujo['msg'] or 'Fire' in flujo['msg'],
               flujo['msg'][:100])

        # C · DUELOS LOCOS: arcade de serie → perfil ampliado
        duelos = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g.rules.startMatch('duelos');
          const st = window.__PP_PADDLE_MODE_STATE || {};
          const r = window.__PP_RESOLVE_PADDLE('plasma', 'duelos');
          return { st, spin: r.params.spin, magnus: r.params.magnusBoost,
            kick: r.params.bounceKick, power: r.params.power };
        }""")
        s2 = duelos['st']
        afirma('duelos: plasma ACTIVA (fictional · arcade de serie)',
               s2.get('efectiva') == 'plasma' and s2.get('tier') == 'fictional' and
               s2.get('restringida') is False and s2.get('arcadeRules') is True)
        afirma('perfil arcade compuesto: spin 1.45×1.55 · magnus 1.40',
               abs(duelos['spin'] - 1.45 * 1.55) < 1e-9 and
               abs(duelos['magnus'] - 1.40) < 1e-9 and
               abs(duelos['power'] - 1.30 * 1.25) < 1e-9,
               'spin=%.4f magnus=%.2f' % (duelos['spin'], duelos['magnus']))

        # D · campeonato arcade: perfil SÓLO con arcadeRules
        champ = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          window.__PP_SET_PADDLE_MODE('arcade');
          const sin = window.__PP_RESOLVE_PADDLE('plasma').params;
          window.__PP_SET_PADDLE_MODE('arcade', { arcadeRules: true });
          const con = window.__PP_RESOLVE_PADDLE('plasma').params;
          window.__PP_SET_PADDLE_MODE('modo_inventado');
          const seguro = window.__PP_PADDLE_MODE_STATE || {};
          return { sinMg: sin.magnusBoost, conMg: con.magnusBoost,
            modoSeguro: seguro.mode };
        }""")
        afirma('campeonato SIN arcadeRules → valores ampliados sin perfil',
               champ['sinMg'] == 1 and champ['conMg'] == 1.40,
               'magnus sin/con=%.2f/%.2f' % (champ['sinMg'], champ['conMg']))
        afirma('modo desconocido → match seguro',
               champ['modoSeguro'] == 'match')

        # E · restaurar el estado del juego (clásica · match)
        await pg.evaluate("""() => {
          window.__PP_SET_PADDLE_SKIN('clasica');
          window.__PP_SET_PADDLE_MODE('match');
        }""")
        afirma('0 pageerrors en toda la sesión', not errores,
               ('; '.join(errores[:2]))[:120])
        await b.close()
    print(f'\nPAL1 LIVE · {ok_n} OK · {ko_n} FALLOS')
    import os as _os
    _os._exit(0 if ko_n == 0 else 1)


if __name__ == '__main__':
    asyncio.run(main())
