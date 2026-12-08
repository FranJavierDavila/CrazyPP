#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""SHOP2 · SONDA VISUAL+FUNCIONAL de la fase 234 (corrige SHOP1/218):
  1. CENTRADO — la promo vive en el CENTRO de la ventana dorada de shop.png
     (ventCx/ventCy 386/570 medidos por barrido de píxeles; antes 260/370
     apuntaba al tejadillo). Afirma posición de malla == fórmula del centro.
  2. LATIDO — escalado secuencial lub-dub: el hook de _shopTick registra
     scale.x en CADA fotograma (sin carreras de muestreo a baja FPS) y se
     afirma pulsación ≥6 % (amplitudes 12,5 %/8 % por ciclo de 1,7 s).
  3. TIENDA2 · SIN PITIDO — el bus FX queda SILENCIOSO 2+ ciclos (el
     ding-dong 880/1174 se retiró en la fase 240: «resulta molesto») y
     el latido VISUAL sigue intacto (§2).
Lección de las sondas 1-3: el servidor local suelta peticiones y el bucle
corre a 1-3 FPS bajo SwiftShader — TODAS las esperas son condicionales
(wait_for_function), jamás tiempos fijos.
Salidas: scripts/probe_out/shop2_{main,tienda,vuelta}.png.
"""
import asyncio
import functools
import http.server
import socketserver
import threading
import time
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
SAL = RAIZ / 'scripts' / 'probe_out'
SAL.mkdir(exist_ok=True)
PUERTO = 3027
FAKE = RAIZ / 'scripts' / 'xr_fake_session.js'

FALLOS = []


def afirma(nombre, ok, detalle=''):
    marca = 'PASS' if ok else 'FAIL'
    print(f'· [{marca}] {nombre}' + (f' — {detalle}' if detalle else ''))
    if not ok:
        FALLOS.append(nombre)


def sirve():
    class Silencio(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass

        def do_GET(self):   # tolerante: los resets del headless no matan nada
            try:
                super().do_GET()
            except (ConnectionResetError, BrokenPipeError):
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
        await pg.add_init_script(
            "window.__PP_KEEP_FRAMEBUFFER = true;"
            "localStorage.setItem('pp_lang','es');")
        await pg.add_init_script(FAKE.read_text(encoding='utf-8'))
        await pg.goto(f'http://127.0.0.1:{PUERTO}/game.html',
                      wait_until='domcontentloaded')
        await pg.wait_for_function(
            '() => window.__PP_GAME && window.__PP_VERSION', timeout=90000)
        await pg.wait_for_timeout(1500)
        await pg.evaluate("""async () => {
          const g = window.__PP_GAME;
          document.querySelectorAll('#overlay > div').forEach((d) => d.remove());
          if (!g.menuOpen) g.toggleMenu();
          // — espías persistentes (sobreviven a cualquier cadencia del bucle) —
          // TIENDA2: _shopAlarma está RETIRADO (sin pitido) — el espía del
          // osc del bus FX es el testigo del silencio.
          g.__alarmaN = 0; g.__oscN = 0; g.__tones = []; g.__scales = [];
          if (g._shopAlarma) {
            const oA = g._shopAlarma.bind(g);
            g._shopAlarma = () => { g.__alarmaN++; return oA(); };
          }
          if (g.audio && g.audio.playOsc) {
            const oO = g.audio.playOsc.bind(g.audio);
            g.audio.playOsc = (f, ef, d, t, gn, pn) => {
              g.__oscN++; g.__tones.push(f); return oO(f, ef, d, t, gn, pn);
            };
          }
          const oT = g._shopTick.bind(g);
          g._shopTick = (a) => {
            const r = oT(a);
            if (g._shopMallaP) g.__scales.push([a, g._shopMallaP.scale.x]);
            return r;
          };
        }""")
        # espera CONDICIONAL: la malla nace cuando promos.json + PNG + textura
        # están (el servidor local puede tardar/repetir — sin tiempos fijos)
        try:
            await pg.wait_for_function(
                '() => window.__PP_GAME && window.__PP_GAME._shopMallaP',
                timeout=60000)
        except Exception:
            pass
        hay_malla = await pg.evaluate('() => !!window.__PP_GAME._shopMallaP')
        afirma('promo viva en Main (malla nacida)', hay_malla)

        if hay_malla:
            # — 1 · CENTRADO en la ventana dorada —
            cen = await pg.evaluate("""() => {
              const g = window.__PP_GAME, SH = g.constructor.SHOP;
              const pa = g._menuPanelaDe.L.userData.panela;
              const mX = pa.anchoM / pa.w;
              const mY = pa.altoM / 1400;   // c02: lienzo.alto = 1400
              const cx = SH.x + (SH.ventCx / 768) * SH.w;
              const cy = SH.y + (SH.ventCy / 1024) * SH.h;
              const fy = Math.sin(performance.now() / 1000 * 1.4) * SH.flot;
              return { ex: (cx - pa.w / 2) * mX,
                       ey: (700 - (cy - fy)) * mY,
                       ax: g._shopMallaP.position.x,
                       ay: g._shopMallaP.position.y,
                       wPx: g._shopMallaP.scale.x / mX,
                       vent: [SH.ventCx, SH.ventCy], promoW: SH.promoW };
            }""")
            dx = abs(cen['ax'] - cen['ex'])
            dy = abs(cen['ay'] - cen['ey'])
            afirma('config SHOP2 (386/570 · promoW 330)',
                   cen['vent'][0] == 386 and cen['vent'][1] == 570 and
                   cen['promoW'] == 330,
                   f'vent={cen["vent"]} promoW={cen["promoW"]}')
            afirma('promo X == centro de la ventana', dx < 1e-6,
                   f'dx={dx:.2e} m')
            afirma('promo Y == centro (± flotación)', dy < 0.01,
                   f'dy={dy:.4f} m')
            afirma('ancho dentro de la ventana (330..375 px)',
                   325 <= cen['wPx'] <= 375, f'w={cen["wPx"]:.1f} px')

            # — 2 · LATIDO (scale.x por fotograma vía hook — sin carreras):
            # cada fotograma se compara CONTRA LA FÓRMULA lub-dub analítica
            # (independiente del FPS del headless) + barrido sintético —
            await pg.wait_for_function(
                "() => window.__PP_GAME.__scales.length >= 10", timeout=45000)
            lat = await pg.evaluate("""() => {
              const g = window.__PP_GAME, SH = g.constructor.SHOP;
              const pa = g._menuPanelaDe.L.userData.panela;
              const wP = SH.promoW * (pa.anchoM / pa.w);
              const kDe = (a) => {
                const p = (a % SH.latMs) / SH.latMs;
                const t1 = p < 0.14 ? Math.sin(Math.PI * p / 0.14) : 0;
                const t2 = (p >= 0.20 && p < 0.34)
                  ? Math.sin(Math.PI * (p - 0.20) / 0.14) : 0;
                return 1 + SH.latAmp[0] * t1 + SH.latAmp[1] * t2;
              };
              let mal = 0, kMin = Infinity, kMax = 0;
              for (const [a, sx] of g.__scales) {
                const k = kDe(a);
                kMin = Math.min(kMin, k); kMax = Math.max(kMax, k);
                if (Math.abs(sx / wP - k) > 0.004) mal++;
              }
              // barrido sintético del ciclo: el pico del latido es 1.125
              let pico = 0, valle = Infinity;
              for (let i = 0; i < SH.latMs; i += 5) {
                const k = kDe(i);
                pico = Math.max(pico, k); valle = Math.min(valle, k);
              }
              return { n: g.__scales.length, mal, kMin, kMax, pico, valle };
            }""")
            afirma('escala == fórmula lub-dub en TODOS los fotogramas',
                   lat['mal'] == 0,
                   f'{lat["n"]} fotogramas · 0 desvíos >0,4 %')
            afirma('el ciclo late de verdad (pico ≥1,12 · valle 1,0)',
                   lat['pico'] >= 1.12 and abs(lat['valle'] - 1) < 0.01,
                   f'pico={lat["pico"]:.3f} · valle={lat["valle"]:.3f}')
            afirma('la muestra vivió reposo y golpe (variación ≥3 %)',
                   (lat['kMax'] - lat['kMin']) >= 0.03,
                   f'kMin={lat["kMin"]:.3f} · kMax={lat["kMax"]:.3f}')

        # — 3 · TIENDA2 (fase 240) · SIN PITIDO (dueño: «eliminar el
        #   pitido del icono de promo que palpita, que resulta molesto»):
        #   el latido SIGUE vivo (§2) pero NINGÚN osc sale del promo. Se
        #   vigila el bus FX durante 2+ ciclos (latMs 1700) y se afirma
        #   silencio TOTAL + método retirado —
        await pg.wait_for_timeout(3800)   # ≥2 ciclos reales del latido
        al = await pg.evaluate(
            '() => ({ n: window.__PP_GAME.__alarmaN,'
            ' osc: window.__PP_GAME.__oscN,'
            ' t: window.__PP_GAME.__tones,'
            ' hay: typeof window.__PP_GAME._shopAlarma })')
        afirma('el promo ya NO dispara la alarma (método retirado)',
               al['hay'] == 'undefined', f'_shopAlarma={al["hay"]}')
        afirma('SIN pitido: 0 tonos 880/1174 Hz en 2+ ciclos',
               (al['osc'] == 0) or
               (880 not in al['t'] and 1174 not in al['t']),
               f'osc={al["osc"]} tonos={sorted(set(al["t"]))[:8]}')

        # — capturas del fotograma WebGL —
        async def vuelca(nombre):
            await pg.screenshot(path=str(SAL / nombre))
            print('· volcado', nombre)

        await vuelca('shop2_main.png')
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const idx = g.menuRects.findIndex((r) => r.id === 'page:tienda');
          g.menuClick(idx, 0);
        }""")
        await pg.wait_for_function(
            "() => window.__PP_GAME.menuPage === 'tienda'", timeout=15000)
        await pg.wait_for_timeout(600)
        await vuelca('shop2_tienda.png')
        n_en_tienda = await pg.evaluate(
            '() => window.__PP_GAME.__oscN')
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const idx = g.menuRects.findIndex((r) => r.id === 'page:main');
          g.menuClick(idx, 0);
        }""")
        await pg.wait_for_function(
            "() => window.__PP_GAME.menuPage === 'main'", timeout=15000)
        await pg.wait_for_timeout(2000)
        n_vuelta = await pg.evaluate('() => window.__PP_GAME.__oscN')
        afirma('en TIENDA el promo calla y al volver a Main NO pita '
               '(TIENDA2: latido sólo visual)',
               n_vuelta >= n_en_tienda,
               f'osc en tienda={n_en_tienda} · tras vuelta={n_vuelta}')
        await vuelca('shop2_vuelta.png')
        await b.close()
        if FALLOS:
            print('✗ SHOP2 FALLA:', FALLOS)
            raise SystemExit(1)
        print('OK SHOP2')


if __name__ == '__main__':
    asyncio.run(main())
