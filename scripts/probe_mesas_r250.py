#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""r250 · MESAS1 · SONDA DE LOS ENCARGOS DEL DUEÑO (puerto 8756):
  1) AJUSTES › SALA Y ESCENA SIN MESA-APARIENCIA NI BOLA: la fila Bola se
     jubila (su página optsSalaBola también) y la de Mesa pierde el grid de
     aspectos (queda ALTURA + RETOS); las skins viven en TIENDA › MESAS y
     TIENDA › BOLAS.
  2) TIENDA › MESAS NUEVA (montadas + _tiendaItems mesa + miniatura
     procedimental): equipa en vivo (pp_mesaskin + _mesaTinte), respeta el
     candado (sin monedas NO abre compra) y la regla del campeón.
  3) CHIP «EN USO» en Mi perfil (tile equipado) y en la tienda (medallón
     'actual'): muestreo de píxeles oro #ffd257 en la posición del chip.
  4) NITIDEZ: piso de escala 1.0 (nunca 0.8/0.75); r252 · BLINDAJE1:
     foveaMax 0 (foveación jubilada) y Quest 2 arranca a fovea 0 — asertos
     estructurales del compilado (re-pinados a la fase 252).
Capturas en scripts/probe_out/r250_*.png · 0 pageerrors exigido.
NOTA DE NAVEGACIÓN: los retornos usan ESTADO directo (menuPage = … +
drawMenu) — el arnés histórico cubre los botones de atrás."""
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
PUERTO = 8756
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
    await pg.evaluate("(p) => { const g = window.__PP_GAME;"
                      " g.menuPage = p; g.drawMenu(); }", pagina)
    await pg.wait_for_timeout(espera)


async def oro_en(pg, rid, dy):
    """¿Hay píxeles de oro del CHIP en la posición esperada del tile?"""
    return await pg.evaluate("""([rid, dy]) => {
      const g = window.__PP_GAME;
      const r = g.menuRects.find((q) => q.id === rid);
      if (!r) return { falta: true };
      const c = g.menuCanvas.getContext('2d');
      const cx = Math.round(r.x + r.w / 2);
      const y0 = Math.round(r.y + dy) - 20;
      const im = c.getImageData(cx - 60, y0, 120, 44).data;
      let oro = 0;
      for (let i = 0; i < im.length; i += 4) {
        if (im[i] > 200 && im[i + 1] > 170 && im[i + 2] < 150 && im[i + 3] > 200) oro++;
      }
      return { oro };
    }""", [rid, dy])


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
        # ━━━ PÁGINA ES · tienda y ajustes ━━━
        pg, errores = await nueva_pagina(b, 'es')
        ver = await pg.evaluate('() => window.__PP_VERSION')
        print(f'· versión servida: {ver}')

        # — 1 · ESTRUCTURA del compilado —
        afirma('tienda_t_mesa ES/EN en el compilado',
               "tienda_t_mesa: 'MESAS'" in game_html and
               "tienda_t_mesa: 'TABLES'" in game_html)
        afirma('montadas con mesa',
               "bola: 'bola', mesa: 'mesa'" in game_html)
        afirma('sub_mesa_sub nuevo (altura + retos)',
               'Altura de juego y retos de la semana' in game_html)
        afirma('página optsSalaBola JUBILADA (sin fila page:)',
               'page:optsSalaBola' not in game_html)
        afirma('página salabola JUBILADA (sin case)',
               "case 'salabola'" not in game_html)
        afirma('despachador sin mesa_skin/bola_skin',
               "case 'mesa_skin'" not in game_html and
               "case 'bola_skin'" not in game_html)
        afirma('concha sin optsSalaBola (c02)',
               "optsSalaBola: ['C']" not in game_html and
               "optsSalaBola: { tituloKey" not in game_html)
        afirma('cauce tiendac EQUIPA mesa/bola',
               "const activoMB = tipoC === 'mesa' ? this.mesaSkin === idC" in game_html)
        afirma('miniatura _mesaMiniDibuja definida y usada',
               game_html.count('_mesaMiniDibuja') >= 2)
        afirma('chip _chipEnUso definido y usado (tienda+perfil)',
               game_html.count('_chipEnUso(') >= 3)
        afirma('items tienda con actual para avatar/bola/mesa',
               "estado: this.bolaSkin === it.id ? 'actual'" in game_html and
               "estado: this.mesaSkin === it.id ? 'actual'" in game_html)

        # — 2 · NITIDEZ + FLUID (estructural) —
        # r253/r254 · FLUID · la escalera honesta: la imagen se ajusta antes
        # que la tasa — fovea sutil ≤0,30 → sombra de la bola → resolución
        # dinámica hasta 0,80 — y LA TASA JAMÁS BAJA DE 72 (adiós a la
        # cámara lenta: la emergencia a 60 se jubiló).
        afirma('PERF·FLUID piso de escala dinámica 0,80 en la escalera',
               game_html.count('PERF_ESCALA_MIN, this.scale') >= 1 and
               game_html.count('PERF_ESCALA_MIN = 0.80') == 1)
        afirma('PERF·la tasa jamás baja de 72 (sin rama de emergencia 60)',
               'this.rate = 60' not in game_html and
               game_html.count('PERF_PISO') >= 5)
        # r254 · FLUID2 · fovea sutil del gobernador: techo 0,30, fábrica 0
        afirma('PERF·foveaMax sutil 0,30 (r254)', 'return 0.30;' in game_html)
        afirma('PERF·Quest 2 arranca nativo y sin anillos (r254)',
               "quest2: { label: 'Quest 2', scale: 1.00, fovea: 0, rate: 72 }" in game_html)
        afirma('PERF·perfil guardado nace dentro de [0,80..perfil] (r253)',
               'Math.max(PERF_ESCALA_MIN, d.scale)' in game_html)

        # — 3 · VIVO · TIENDA › MESAS —
        # r239/r249 · los hits de la tienda existen SOLO con el arte cargado;
        # _tiendaImgs se crea PEREZOSO al abrir la tienda: 1.ª pasada dispara
        # la carga, 2.ª (tras .ok) dibuja con arte y los hits viven
        await a_pagina(pg, 'tienda', espera=300)
        try:
            await pg.wait_for_function(
                '() => window.__PP_GAME && window.__PP_GAME._tiendaImgs &&'
                ' window.__PP_GAME._tiendaImgs.ok', timeout=60000)
        except Exception:
            pass
        await a_pagina(pg, 'tienda', espera=900)  # re-dibuja CON arte
        await pg.wait_for_timeout(600)
        clickT = await click_rect(pg, 'tienda:mesa')
        await pg.wait_for_timeout(700)
        paginaT = await pg.evaluate('() => window.__PP_GAME.menuPage')
        afirma('tienda:mesa ABRE la cartela (montada, sin «próximamente»)',
               clickT >= 0 and paginaT == 'tienda_mesa',
               f"menuPage={paginaT}")
        itemsM = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          return g._tiendaItems('mesa').map((x) => [x.def.id, x.estado]);
        }""")
        print('  · catálogo mesas:', itemsM)
        mapaM = dict(itemsM)
        afirma('catálogo completo de 5 aspectos', len(itemsM) == 5)
        afirma('el aspect LIBRE activo es azul (estado actual)',
               mapaM.get('azul') == 'actual', f"azul={mapaM.get('azul')}")
        afirma('candados por precio con 0 monedas (oro)',
               mapaM.get('oro') == 'candado', f"oro={mapaM.get('oro')}")
        hitM = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          return g.menuRects.filter((r) =>
            String(r.id).startsWith('tiendac:mesa:')).map((r) => r.id);
        }""")
        afirma('5 medallones vivos tiendac:mesa:*', len(hitM) == 5)
        # EQUIPAR el verde (libre) desde la tienda
        eq = await click_rect(pg, 'tiendac:mesa:verde')
        await pg.wait_for_timeout(600)
        skinLS = await pg.evaluate(
            "() => localStorage.getItem('pp_mesaskin')")
        msg = await pg.evaluate('() => window.__PP_GAME.rules.message || ""')
        afirma('equipa VERDE en vivo (pp_mesaskin)',
               eq >= 0 and skinLS == 'verde', f"LS={skinLS}")
        afirma('mensaje del árbitro con el nombre',
               'mesa' in msg.lower() or 'Mesa' in msg or 'Verde' in msg,
               f"msg={msg[:48]}")
        itemsM2 = await pg.evaluate(
            "() => window.__PP_GAME._tiendaItems('mesa')"
            ".find((x) => x.def.id === 'verde').estado")
        afirma('verde pasa a ACTUAL tras el click', itemsM2 == 'actual')
        await a_pagina(pg, 'tienda_mesa')
        await pg.wait_for_timeout(700)
        await pg.screenshot(path=str(SAL / 'r250_tienda_mesas_es.png'))
        print('  · captura r250_tienda_mesas_es.png')
        chipT = await oro_en(pg, 'tiendac:mesa:verde', 288)
        afirma('chip EN USO dorado sobre el medallón del verde',
               not chipT.get('falta') and chipT.get('oro', 0) > 40,
               f"píxeles oro={chipT.get('oro')}")
        # candado: sin monedas NO arma compra (mensaje honesto)
        mon = await pg.evaluate(
            "() => (window.__PP_GAME.stats && window.__PP_GAME.stats.data.monedas) || 0")
        eq2 = await click_rect(pg, 'tiendac:mesa:oro')
        await pg.wait_for_timeout(500)
        msg2 = await pg.evaluate('() => window.__PP_GAME.rules.message || ""')
        compra = await pg.evaluate('() => !!window.__PP_GAME._tiendaCompra')
        if mon < 400:
            afirma('sin monedas NO arma la compra del oro',
                   eq2 >= 0 and not compra, f"mon={mon}")
        else:
            afirma('con monedas arma el modal de compra',
                   eq2 >= 0 and compra, f"mon={mon}")
            await click_rect(pg, 'shop:no')

        # — 4 · VIVO · AJUSTES › SALA —
        await a_pagina(pg, 'opts')
        await pg.wait_for_timeout(500)
        await click_rect(pg, 'page:optsSala')
        await pg.wait_for_timeout(700)
        salaIds = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          return g.menuRects.map((r) => String(r.id)).filter((s) =>
            s.startsWith('page:opts'));
        }""")
        print('  · filas de Sala y Escena:', salaIds)
        afirma('Sala conserva SALA (room) y MESA',
               'page:optsSalaRoom' in salaIds and 'page:optsSalaMesa' in salaIds)
        afirma('Sala SIN la fila Bola',
               not any('SalaBola' in s for s in salaIds))
        await pg.screenshot(path=str(SAL / 'r250_sala_es.png'))
        await click_rect(pg, 'page:optsSalaMesa')
        await pg.wait_for_timeout(700)
        mesaIds = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          return g.menuRects.map((r) => String(r.id));
        }""")
        afirma('página Mesa conserva ALTURA (−/+ y raíl)',
               'mesa_altomen' in mesaIds and 'mesa_altomas' in mesaIds)
        afirma('página Mesa conserva RETOS (reto97)',
               'reto97' in mesaIds)
        afirma('página Mesa SIN grid de aspectos (mesa_skin:)',
               not any(s.startswith('mesa_skin:') for s in mesaIds))
        await pg.screenshot(path=str(SAL / 'r250_salamesa_es.png'))
        await a_pagina(pg, 'optsSala')
        await pg.wait_for_timeout(500)

        # — 5 · VIVO · MI PERFIL › EDITAR · chip sobre el tile equipado —
        # (lección r249: al hub se entra con page:perfil y de ahí a EDITAR;
        # los tiles viven en perfil_edit con la pestaña avatar)
        await a_pagina(pg, 'main')
        await pg.wait_for_timeout(500)
        await click_rect(pg, 'page:perfil')
        await pg.wait_for_timeout(800)
        await click_rect(pg, 'page:perfil_edit')
        await pg.wait_for_timeout(800)
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          if (!g.menuOpen) g.toggleMenu();
          g.menuPage = 'perfil_edit';
          g._peTab = 'avatar';
          g.drawMenu();
        }""")
        await pg.wait_for_timeout(900)
        perIds = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          return g.menuRects.filter((r) =>
            String(r.id).startsWith('pavatar:')).map((r) => r.id);
        }""")
        print('  · avatares visibles:', perIds[:4])
        pfA = await pg.evaluate(
            "() => (window.__PP_GAME._perfil && window.__PP_GAME._perfil.avatar) || 'robot'")
        ridEq = 'pavatar:' + pfA
        if perIds and ridEq in perIds:
            chipP = await oro_en(pg, ridEq, 256)
            afirma('Mi perfil · chip EN USO sobre el avatar equipado',
                   chipP.get('oro', 0) > 30,
                   f"píxeles oro={chipP.get('oro')}")
            await pg.screenshot(path=str(SAL / 'r250_perfil_chip.png'))
        else:
            afirma('Mi perfil · el tile del avatar equipado está visible',
                   False, f"buscado={ridEq} · visibles={perIds[:3]}")

        # — 6 · EN · la sección MESAS también existe en inglés —
        # (lección r246: UN Chromium por proceso — la 2.ª página EPIPE;
        # aquí RELOAD del mismo página con pp_lang=en: mismo lenguaje de
        # arranque, sin segundo SwiftShader)
        await pg.evaluate(
            "() => { localStorage.setItem('pp_lang','en');"
            " localStorage.setItem('pp_mesaskin','azul'); }")
        await pg.reload(wait_until='domcontentloaded')
        await pg.wait_for_function(
            '() => window.__PP_GAME && window.__PP_VERSION', timeout=90000)
        # r239/r249 · el hit de la tienda abre SOLO con el arte en caché:
        # tras el reload el webp carga async — esperar a _tiendaImgs.ok
        try:
            await pg.wait_for_function(
                '() => window.__PP_GAME && window.__PP_GAME._tiendaImgs &&'
                ' window.__PP_GAME._tiendaImgs.ok', timeout=60000)
        except Exception:
            pass
        await pg.evaluate("""async () => {
          const g = window.__PP_GAME;
          document.querySelectorAll('#overlay > div')
            .forEach((d) => d.remove());
          if (!g.menuOpen) g.toggleMenu();
        }""")
        await pg.wait_for_timeout(1500)
        await a_pagina(pg, 'tienda', espera=300)
        try:
            await pg.wait_for_function(
                '() => window.__PP_GAME && window.__PP_GAME._tiendaImgs &&'
                ' window.__PP_GAME._tiendaImgs.ok', timeout=60000)
        except Exception:
            pass
        await a_pagina(pg, 'tienda', espera=900)  # re-dibuja CON arte
        await click_rect(pg, 'tienda:mesa')
        await pg.wait_for_timeout(800)
        titEN = await pg.evaluate(
            "() => window.__PP_GAME._tiendaPagT || ''")
        nEN = await pg.evaluate(
            "() => window.__PP_GAME.menuRects.filter((r) => String(r.id)"
            ".startsWith('tiendac:mesa:')).length")
        afirma('EN · tienda:mesa abre con 5 medallones',
               titEN == 'mesa' and nEN == 5,
               f"pagT={titEN} n={nEN}")
        eqEN = await click_rect(pg, 'tiendac:mesa:verde')
        await pg.wait_for_timeout(500)
        skinEN = await pg.evaluate(
            "() => localStorage.getItem('pp_mesaskin')")
        msgEN = await pg.evaluate(
            '() => window.__PP_GAME.rules.message || ""')
        afirma('EN · equipa verde y el mensaje sale en inglés',
               eqEN >= 0 and skinEN == 'verde' and
               ('Table look' in msgEN or 'table' in msgEN.lower()),
               f"msg={msgEN[:48]}")

        # — 7 · 0 pageerrors —
        afirma('ES+EN · 0 pageerrors', not errores, str(errores[:2]))

        try:
            await b.close()
        except Exception:
            pass

    print(f'\nRESULTADO: {ok_n} OK · {ko_n} FALLOS')
    # cierre DETERMINISTA (lección r249): os._exit salta el aexit de
    # Playwright — el close de async_playwright puede colgar con SwiftShader
    import os as _os
    _os._exit(0 if ko_n == 0 else 1)


asyncio.run(main())
