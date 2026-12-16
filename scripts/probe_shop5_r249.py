#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""r249 · SHOP5 · SONDA DE LOS TRES ENCARGOS DEL DUEÑO (puerto 8755):
  1) MINI-CARTELA de la Main ALINEADA ARRIBA (top y=2, Δ 2 px con la
     cartela principal que cubre la panela desde y 0) + BORDES
     REDONDEADOS (clip radio 26 + filete oro) + FIX DE UNIDADES de la
     promo (r248 mezclaba metros en la fórmula px y la promo PISABA el
     carrito ~26 px): el borde inferior queda a promoGap del carrito.
  2) CONMUTADOR «Tienda en el salón: SÍ/NO» en Ajustes › Visuales:
     apagado = SIN hit page:tienda y SIN mallas promo (0 mallas),
     persistente (ppxr_shopsalon_v1) y sobrevive al RELOAD.
  3) MI PERFIL › EDITAR › Avatar/Marcos: aire de 30 px entre nombre
     (+232) y disponibilidad/coste (+262) — asertos estructurales del
     game.html compilado + captura visual.
Capturas en scripts/probe_out/r249_*.png · 0 pageerrors exigido.
NOTA DE NAVEGACIÓN: los retornos de página usan ESTADO directo
(menuPage = … + drawMenu) — los botones de atrás reales ya están
cubierto por el arnés histórico; aquí se testea el CONMUTADOR y su
efecto, no la pila de atrás (en las páginas de categoría el atras es
page:opts, en la tienda page:main)."""
import asyncio
import functools
import http.server
import socketserver
import sys
import threading
import time
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
SAL = RAIZ / 'scripts' / 'probe_out'
PUERTO = 8755
FAKE = RAIZ / 'scripts' / 'xr_fake_session.js'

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


async def nueva_pagina(b, lang):
    """Página nueva del MISMO navegador (una sola vez se lanza Chromium:
    la lección r246 — dos SwiftShader y el kernel mata el 2.º → EPIPE)."""
    pg = await b.new_page(viewport={'width': 2200, 'height': 840})
    await pg.add_init_script(
        "window.__PP_KEEP_FRAMEBUFFER = true;"
        f"localStorage.setItem('pp_lang','{lang}');")
    await pg.add_init_script(FAKE.read_text(encoding='utf-8'))
    errores = []
    pg.on('pageerror', lambda e: errores.append(str(e)))
    await pg.goto(f'http://127.0.0.1:{PUERTO}/game.html',
                  wait_until='domcontentloaded')
    await pg.wait_for_function(
        '() => window.__PP_GAME && window.__PP_VERSION', timeout=90000)
    await pg.wait_for_timeout(900)
    await pg.evaluate("""async () => {
      const g = window.__PP_GAME;
      document.querySelectorAll('#overlay > div').forEach((d) => d.remove());
      if (!g.menuOpen) g.toggleMenu();
    }""")
    try:
        await pg.wait_for_function(
            '() => window.__PP_GAME && window.__PP_GAME._shopMallaP',
            timeout=60000)
    except Exception:
        pass
    await pg.wait_for_timeout(1800)
    return pg, errores


async def click_rect(pg, rid):
    return await pg.evaluate("""(rid) => {
      const g = window.__PP_GAME;
      const i = g.menuRects.findIndex((r) => r.id === rid);
      if (i < 0) return -1;
      g.menuClick(i, 0);
      return i;
    }""", rid)


async def a_pagina(pg, pagina, espera=800):
    """NAVIGACIÓN POR ESTADO (retornos de la sonda, no tests de atrás)."""
    await pg.evaluate("(p) => { const g = window.__PP_GAME;"
                      " g.menuPage = p; g.drawMenu(); }", pagina)
    await pg.wait_for_timeout(espera)


async def main():
    SAL.mkdir(parents=True, exist_ok=True)
    hilo = threading.Thread(target=sirve, daemon=True)
    hilo.start()
    for _ in range(30):
        try:
            import socket as _s
            _s.create_connection(('127.0.0.1', PUERTO), 0.3).close()
            break
        except OSError:
            time.sleep(0.2)
    game_html = (RAIZ / 'public' / 'game.html').read_text(encoding='utf-8')
    from playwright.async_api import async_playwright
    async with async_playwright() as p:
        b = await p.chromium.launch(args=[
            '--enable-unsafe-swiftshader',
            '--autoplay-policy=no-user-gesture-required'])
        # ━━━ PÁGINA ES · los tres encargos ━━━
        pg, errores = await nueva_pagina(b, 'es')
        ver = await pg.evaluate('() => window.__PP_VERSION')
        print(f'· versión servida: {ver}')

        # — 1 · MINI-CARTELA alineada ARRIBA + redondeada + promo —
        hit = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          return g.menuRects.find((r) => r.id === 'page:tienda') || null;
        }""")
        afirma('main·hit page:tienda presente', hit is not None)
        if hit:
            afirma('mini-cartela·top ALINEADO ARRIBA (y=2 → hit y=-6)',
                   hit['y'] == -6, f"hit y={hit['y']} x={hit['x']}")
            afirma('mini-cartela·pegada al canto (x=590)',
                   hit['x'] == 590 and hit['w'] == 366,
                   f"w={hit['w']}")
        await pg.screenshot(path=str(SAL / 'r249_main_es.png'))
        print('  · captura r249_main_es.png')
        geo = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const SH = g.constructor.SHOP;
          const L = g._menuPanelaDe && g._menuPanelaDe.L;
          if (!L) return null;
          const paL = L.userData.panela;
          const mX = paL.anchoM / paL.w, mY = paL.altoM / 1400;
          const imS = g._shopImgs && g._shopImgs.shop;
          if (!imS || !g._shopMallaP) return null;
          const mp = g._shopMallaP;
          const cartTop = SH.y + SH.h - SH.cartPieM -
            SH.cartW * imS.naturalHeight / Math.max(1, imS.naturalWidth);
          const halfH = (mp.scale.y / mY) / 2;
          const cyPx = 1400 / 2 - mp.position.y / mY;
          const halfW = (mp.scale.x / mX) / 2;
          const cxPx = paL.w / 2 + mp.position.x / mX;
          return { x: SH.x, y: SH.y, cartTop,
            promoTop: cyPx - halfH, promoBottom: cyPx + halfH,
            promoLeft: cxPx - halfW, promoRight: cxPx + halfW };
        }""")
        if geo:
            afirma('promo DENTRO del tablero por arriba (>= -2)',
                   geo['promoTop'] >= -2, f"top={geo['promoTop']:.0f}")
            afirma('promo SIN solapar el carrito (fix unidades r248)',
                   geo['promoBottom'] <= geo['cartTop'] + 8,
                   f"bottom={geo['promoBottom']:.0f} · cartTop={geo['cartTop']:.0f}")
            afirma('promo centrada en la mini-cartela (X)',
                   geo['promoLeft'] >= geo['x'] - 6 and
                   geo['promoRight'] <= geo['x'] + 356,
                   f"L={geo['promoLeft']:.0f} R={geo['promoRight']:.0f}")
        afirma('redondeado·clip radio 26 en _uiShopCartela',
               'this._vestRR(c, SH.x, SH.y, SH.w, SH.h, 26);\n      c.clip();'
               in game_html)
        afirma('redondeado·filete oro tras el clip',
               game_html.count('_vestRR(c, SH.x, SH.y, SH.w, SH.h, 26)') >= 2)
        afirma('perfil·aire de textos (+232 nombre · +262 estado)',
               'cy + 232);' in game_html and 'cy + 262' in game_html)
        afirma('perfil·filas a 288 (tiles 268)', '390 + 3 * 288' in game_html)

        # — 2 · CONMUTADOR Tienda en el salón (Ajustes › Visuales) —
        afirma('conmutador·estado inicial SÍ',
               await pg.evaluate('() => window.__PP_GAME.shopSalonOn === true'))
        await click_rect(pg, 'page:opts')
        await pg.wait_for_timeout(700)
        await click_rect(pg, 'page:optsVisual')
        await pg.wait_for_timeout(700)
        fila = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          return g.menuRects.some((r) => r.id === 'shopSalon');
        }""")
        afirma('Ajustes › Visuales abre con la fila del conmutador', fila)
        await pg.screenshot(path=str(SAL / 'r249_visual_on.png'))
        print('  · captura r249_visual_on.png')
        await click_rect(pg, 'shopSalon')
        await pg.wait_for_timeout(500)
        afirma('conmutador·click pasa a NO',
               await pg.evaluate('() => window.__PP_GAME.shopSalonOn === false'))
        afirma('conmutador·persistencia escrita (0)',
               await pg.evaluate(
                   "() => localStorage.getItem('ppxr_shopsalon_v1') === '0'"))
        await a_pagina(pg, 'main')
        sinTienda = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          return { page: g.menuPage,
            hit: g.menuRects.some((r) => r.id === 'page:tienda'),
            mallas: [g._shopMallaP, g._shopMallaP2, g._shopMallaH]
              .filter(Boolean).every((m) => !m.visible) };
        }""")
        afirma('apagada·la Main SIN entrada a la tienda',
               sinTienda['page'] == 'main' and not sinTienda['hit'])
        afirma('apagada·0 mallas promo visibles', sinTienda['mallas'])
        await pg.screenshot(path=str(SAL / 'r249_main_off.png'))
        print('  · captura r249_main_off.png')
        # reactivar (Ajustes › Visuales › conmutador) y verificar el retorno
        await click_rect(pg, 'page:opts')
        await pg.wait_for_timeout(600)
        await click_rect(pg, 'page:optsVisual')
        await pg.wait_for_timeout(600)
        await click_rect(pg, 'shopSalon')
        await pg.wait_for_timeout(500)
        afirma('conmutador·reactiva a SÍ',
               await pg.evaluate('() => window.__PP_GAME.shopSalonOn === true'))
        await a_pagina(pg, 'main')
        vuelve = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          return g.menuRects.some((r) => r.id === 'page:tienda');
        }""")
        afirma('reactivada·la mini-cartela VUELVE a la Main', vuelve)
        # — RELOAD con el conmutador APAGADO: sobrevive —
        await click_rect(pg, 'page:opts')
        await pg.wait_for_timeout(600)
        await click_rect(pg, 'page:optsVisual')
        await pg.wait_for_timeout(600)
        await click_rect(pg, 'shopSalon')      # apaga de nuevo
        await pg.wait_for_timeout(400)
        await pg.reload(wait_until='domcontentloaded')
        await pg.wait_for_function(
            '() => window.__PP_GAME && window.__PP_VERSION', timeout=90000)
        await pg.wait_for_timeout(700)
        await pg.evaluate("() => { if (!window.__PP_GAME.menuOpen) "
                          "window.__PP_GAME.toggleMenu(); }")
        await pg.wait_for_timeout(1200)
        posReload = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          return { on: g.shopSalonOn === false,
            ls: localStorage.getItem('ppxr_shopsalon_v1'),
            hit: g.menuRects.some((r) => r.id === 'page:tienda') };
        }""")
        afirma('reload·el APAGADO sobrevive', posReload['on'] and
               posReload['ls'] == '0')
        afirma('reload·sin entrada a la tienda tras reload',
               not posReload['hit'])
        await pg.evaluate(
            "() => localStorage.removeItem('ppxr_shopsalon_v1')")
        # el estado EN MEMORIA quedó apagado (el LS borrado no reactiva la
        # sesión viva): reactivar para la ruta del perfil / la tienda
        await pg.evaluate('() => { window.__PP_GAME.shopSalonOn = true; }')
        # tras el reload el arte del carrito carga async: esperar antes de
        # la ruta del perfil / la tienda (el hit page:tienda abre SOLO con
        # el arte en caché — lección de la fase 239)
        try:
            await pg.wait_for_function(
                '() => window.__PP_GAME && window.__PP_GAME._shopImgs && '
                'window.__PP_GAME._shopImgs.ok', timeout=60000)
        except Exception:
            pass
        await pg.wait_for_timeout(1200)
        await pg.evaluate("() => { if (!window.__PP_GAME.menuOpen) "
                          "window.__PP_GAME.toggleMenu(); }")
        await pg.wait_for_timeout(900)

        # — 3 · MI PERFIL › EDITAR › Avatar (captura del aire) —
        await a_pagina(pg, 'main')
        await click_rect(pg, 'page:perfil')
        await pg.wait_for_timeout(900)
        await click_rect(pg, 'page:perfil_edit')
        await pg.wait_for_timeout(900)
        est = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          return { open: g.menuOpen, page: g.menuPage };
        }""")
        afirma('perfil·navegación a perfil_edit',
               est['open'] and est['page'] == 'perfil_edit',
               f"open={est['open']} · page={est['page']}")
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          if (!g.menuOpen) g.toggleMenu();
          g.menuPage = 'perfil_edit';
          g._peTab = 'avatar';
          g.drawMenu();
        }""")
        await pg.wait_for_timeout(900)
        await pg.screenshot(path=str(SAL / 'r249_perfil_avatar.png'))
        print('  · captura r249_perfil_avatar.png')
        # — la TIENDA sigue abriendo y volviendo —
        await a_pagina(pg, 'main')
        await click_rect(pg, 'page:tienda')
        try:
            await pg.wait_for_function(
                '() => window.__PP_GAME && window.__PP_GAME.menuPage '
                "=== 'tienda'", timeout=20000)
        except Exception:
            pass
        try:
            await pg.wait_for_function(
                '() => window.__PP_GAME && window.__PP_GAME._tiendaImgs && '
                'window.__PP_GAME._tiendaImgs.ok', timeout=30000)
        except Exception:
            pass
        await pg.wait_for_timeout(1200)
        tienda = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          return { page: g.menuPage,
            arte: !!(g._tiendaImgs && g._tiendaImgs.ok) };
        }""")
        afirma('tienda·abre desde la mini-cartela', tienda['page'] == 'tienda')
        afirma('tienda·arte en caché', tienda['arte'])
        await a_pagina(pg, 'main')
        volv = await pg.evaluate('() => window.__PP_GAME.menuPage')
        afirma('tienda·volver a la Main', volv == 'main')

        total_err = errores
        if total_err:
            print('· PAGEERRORS:', total_err[:5])
        afirma('0 pageerrors en toda la sesión', not total_err)

    print(f'\nR249 SONDA ES · {ok_n} OK · {ko_n} FALLOS')
    # cierre DETERMINISTA: os._exit salta el aexit de Playwright — el close
    # de un navegador SwiftShader cargado puede colgar (lección r246/EPIPE)
    import os as _os
    _os._exit(0 if ko_n == 0 else 1)


if __name__ == '__main__':
    asyncio.run(main())
