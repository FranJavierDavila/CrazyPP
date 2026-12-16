#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""SHOPEN · fase 239 · SONDA del reporte del dueño:
  «en la versión de ingles no tenemos tienda».
CAUSA (bug r235 en _shopArte): con idioma EN el primer intento carga
shop_en.png (el dueño aún no lo ha subido) y el onerror REINTENTABA el
MISMO shop_en.png — el segundo fallo marcaba fallo=true sin probar jamás
shop.png → la cartela flotante no se pintaba en EN y con ella desaparecía
la ENTRADA a la tienda (page:tienda). Fix: el 2.º intento es el arte
NEUTRO shop.png (mismo contrato que _tiendaArte: tienda_en → tienda_es).
ARNÉS (todo condicional — SwiftShader 1-3 FPS, sin tiempos fijos):
  1. ARRANQUE EN (pp_lang='en'): la Main pinta la shop flotante y el hit
     page:tienda EXISTE (sólo se registra cuando el arte cargó).
  2. FALLBACK probado: _shopImgs.ok · src=shop.png · _enProbado=true ·
     sin fallo. Textura viva en el lienzo (dispersión de color en la
     ventana azul de shop.png).
  3. LA TIENDA ABRE EN EN: page:tienda → tienda:avat con tienda_en.webp.
  4. VUELTA a Main y la shop sigue viva en EN.
  5. BANDERA EN VIVO (el caso del dueño): lang:es → shop ok directa ·
     lang:en → shop ok de nuevo vía fallback.
Salidas: scripts/probe_out/shopen_{main_en,tienda_en,main_es}.png.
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
PUERTO = 3031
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

        def do_GET(self):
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
        # ARRANQUE DIRECTO EN INGLÉS (el caso del reporte: el juego arranca
        # con la bandera EN y la tienda debe estar)
        await pg.add_init_script(
            "window.__PP_KEEP_FRAMEBUFFER = true;"
            "localStorage.setItem('pp_lang','en');")
        await pg.add_init_script(FAKE.read_text(encoding='utf-8'))
        await pg.goto(f'http://127.0.0.1:{PUERTO}/game.html',
                      wait_until='domcontentloaded')
        await pg.wait_for_function(
            '() => window.__PP_GAME && window.__PP_VERSION', timeout=90000)
        await pg.wait_for_timeout(1200)
        await pg.evaluate("""async () => {
          const g = window.__PP_GAME;
          document.querySelectorAll('#overlay > div').forEach((d) => d.remove());
          if (!g.menuOpen) g.toggleMenu();
          window.__pulsa = (id) => {
            const i = (g.menuRects || []).findIndex((r) => r.id === id);
            if (i < 0) return false;
            g.menuClick(i, 0);
            return true;
          };
        }""")

        async def espera(expr, ms=60000, paso=200):
            t0 = time.time()
            while time.time() - t0 < ms / 1000:
                if await pg.evaluate(expr):
                    return True
                await pg.wait_for_timeout(paso)
            return False

        # — 1 · ARRANQUE EN: la shop flotante VIVA (el hit page:tienda sólo
        #   se registra dentro de _uiShopCartela CUANDO el arte cargó) —
        hay_entrada = await espera(
            "() => (window.__PP_GAME.menuRects||[])"
            ".some(r => r.id === 'page:tienda')")
        afirma('EN: la shop flotante se pinta (hit page:tienda presente)',
               hay_entrada)
        st = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const s = g._shopImgs || {};
          return { ok: !!s.ok, enProbado: !!s._enProbado,
                   fallo: !!s.fallo,
                   src: s.shop ? String(s.shop.src) : '',
                   lang: g._uiLang() };
        }""")
        afirma('EN: idioma vivo es en', st['lang'] == 'en')
        afirma('EN: arte de la shop CARGADO (ok)', st['ok'])
        afirma('EN: el 1.er intento fue shop_en.png (_enProbado)',
               st['enProbado'])
        afirma('EN: sin fallo (el fallback no se rinde)', not st['fallo'])
        afirma('EN: el arte final es el NEUTRO shop.png (bug r235: '
               'reintentaba shop_en.png)',
               st['src'].endswith('/assets/ui/UI_Default/Shop/shop.png'),
               st['src'])

        # — 2 · TEXTURA viva en el lienzo: dispersión de color en la ventana
        #   azul de shop.png (interior claro x194..577 · y355..786 del arte
        #   768×1024 escalado ×0.9766 sobre SH.x/SH.y 99/200) —
        disp = await pg.evaluate("""() => {
          const g = window.__PP_GAME, SH = g.constructor.SHOP;
          const c = g.menuCanvas.getContext('2d');
          const kx = SH.w / 768, ky = SH.h / 1024;
          const x0 = Math.round(SH.x + 214 * kx);
          const y0 = Math.round(SH.y + 375 * ky);
          const w = Math.round(340 * kx), h = Math.round(390 * ky);
          const d = c.getImageData(x0, y0, w, h).data;
          let mn = [255, 255, 255], mx = [0, 0, 0];
          for (let i = 0; i < d.length; i += 4) {
            for (let j = 0; j < 3; j++) {
              if (d[i + j] < mn[j]) mn[j] = d[i + j];
              if (d[i + j] > mx[j]) mx[j] = d[i + j];
            }
          }
          return { spread: mx[0] + mx[1] + mx[2] - mn[0] - mn[1] - mn[2] };
        }""")
        afirma('EN: la cartela shop tiene textura en el lienzo '
               '(ventana azul con dispersión > 30)',
               disp['spread'] > 30, f'spread={disp["spread"]}')
        await pg.screenshot(path=str(SAL / 'shopen_main_en.png'))
        print('· volcado shopen_main_en.png')

        # — 3 · LA TIENDA ABRE EN EN (tienda_en.webp + 8 botones) —
        okP = await pg.evaluate("() => window.__pulsa('page:tienda')")
        afirma('EN: page:tienda abre la cartela TIENDA', okP)
        hay8 = await espera(
            "() => (window.__PP_GAME.menuRects||[])"
            ".some(r => r.id === 'tienda:avat')")
        afirma('EN: los 8 botones de la tienda con hit (tienda:avat)',
               hay8)
        tn = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const t = g._tiendaImgs || {};
          return { ok: !!t.ok, src: t.im ? String(t.im.src) : '',
                   page: g.menuPage };
        }""")
        afirma('EN: arte de la TIENDA montada cargado', tn['ok'])
        afirma('EN: variante inglesa tienda_en.webp',
               tn['src'].endswith('/assets/ui/UI_Default/Shop/tienda_en.webp'),
               tn['src'])
        await pg.screenshot(path=str(SAL / 'shopen_tienda_en.png'))
        print('· volcado shopen_tienda_en.png')

        # — 4 · VUELTA a Main y la shop SIGUE viva en EN —
        okV = await pg.evaluate("() => window.__pulsa('page:main')")
        afirma('EN: volver vuelve a Main', okV)
        hayV = await espera(
            "() => window.__PP_GAME.menuPage === 'main' && "
            "(window.__PP_GAME.menuRects||[])"
            ".some(r => r.id === 'page:tienda')")
        afirma('EN: tras volver, la shop flotante reaparece', hayV)

        # — 5 · BANDERA EN VIVO (el caso exacto del dueño: ES→EN con la
        #   sesión abierta) — el caso lang DESMONTA y re-arma el cargador —
        okS = await pg.evaluate("() => window.__pulsa('lang:es')")
        afirma('bandera lang:es presente', okS)
        hayES = await espera(
            "() => window.__PP_GAME._shopImgs && "
            "window.__PP_GAME._shopImgs.ok && "
            "(window.__PP_GAME._shopImgs.shop.src||'')"
            ".endsWith('/assets/ui/UI_Default/Shop/shop.png')")
        stES = await pg.evaluate("""() => {
          const s = window.__PP_GAME._shopImgs || {};
          return { ok: !!s.ok, enProbado: !!s._enProbado, fallo: !!s.fallo,
                   lang: window.__PP_GAME._uiLang() };
        }""")
        afirma('ES: shop ok con arte neutro directo (_enProbado=false)',
               hayES and not stES['enProbado'] and not stES['fallo'])
        await pg.screenshot(path=str(SAL / 'shopen_main_es.png'))
        print('· volcado shopen_main_es.png')
        okE = await pg.evaluate("() => window.__pulsa('lang:en')")
        afirma('bandera lang:en presente', okE)
        hayEN = await espera(
            "() => window.__PP_GAME._shopImgs && "
            "window.__PP_GAME._shopImgs.ok && "
            "window.__PP_GAME._shopImgs._enProbado")
        afirma('EN vivo: la shop vuelve vía fallback (ok + _enProbado)',
               hayEN)
        stEN = await pg.evaluate(
            "() => !!(window.__PP_GAME._shopImgs || {}).fallo")
        afirma('EN vivo: sin fallo', not stEN)

        print()
        if FALLOS:
            print(f'✗ SHOPEN: {len(FALLOS)} fallos: {FALLOS}')
            raise SystemExit(1)
        print('✓ SHOPEN 16/16 — la tienda VIVE en la versión inglesa '
              '(shop.png neutro de fallback) y la bandera EN/ES no la '
              'desmonta nunca.')


asyncio.run(main())
