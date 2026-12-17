#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""TIENDA1 · SONDA VISUAL+FUNCIONAL de la fase 238:
  1. CARTELA TIENDA MONTADA — arte tienda_es.webp carga; monedero real
     pintado en la píldora (píxeles blancos); 3 destacados con ids de
     familia; hit RECARGAR; los 8 botones en las coords MEDIDAS del arte.
  2. MÁSCARA del dueño — forzando hover en un botón, píxeles amarillos
     (254,212,1) dentro de su rect.
  3. NAVEGACIÓN + SONIDITO — tienda:avat abre 'tienda_avat' y suena el
     acorde 660/990 encima del blip común.
  4. SUB-CARTELAS — avat (24 items) · marco (20) · bola (15) · poder (16)
     · hall (6 placas hallv) con ESTADOS correctos (libre/precio/candado).
  5. COMPRA avatar — modal SÍ/NO (cauce r85): pp_compras 'avatar:as',
     monedas −250, estado 'comprado' + SELLO COMPRADO verde pintado.
  6. COMPRAS poder — sin monedas: shop_falta; con 900: compra, pp_compras
     'poder:mega' y poderesDesbloqueados lo incluye (perfil/Arcano).
  7. PRÓXIMAMENTE — tienda:pala (pala/mesa/av3d) mensaje honesto.
  8. MI PERFIL FILTRADO — la galería de avatares sólo muestra los
     equipables (robot de serie + el comprado): 2 pavatar:*
  9. IDIOMA — lang:en recarga tienda_en.webp (contrato _en).
Lección r234: esperas CONDICIONALES siempre (SwiftShader 1-3 FPS).
Salidas: scripts/probe_out/tienda1_*.png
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
PUERTO = 3028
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
        await pg.add_init_script(
            "window.__PP_KEEP_FRAMEBUFFER = true;"
            "localStorage.setItem('pp_lang','es');")
        await pg.add_init_script(FAKE.read_text(encoding='utf-8'))
        await pg.goto(f'http://127.0.0.1:{PUERTO}/game.html',
                      wait_until='domcontentloaded')
        await pg.wait_for_function(
            '() => window.__PP_GAME && window.__PP_VERSION', timeout=90000)
        await pg.wait_for_timeout(1200)
        await pg.evaluate("""async () => {
          const g = window.__PP_GAME;
          document.querySelectorAll('#overlay > div').forEach((d) => d.remove());
          // monedero sembrado + compras limpias (partida limpia de tienda)
          g.stats.data.monedas = 2450;
          localStorage.removeItem('pp_compras');
          if (!g.menuOpen) g.toggleMenu();
          g.__oscT = [];
          if (g.audio && g.audio.playOsc) {
            const oO = g.audio.playOsc.bind(g.audio);
            g.audio.playOsc = (f, ef, d, t, gn, pn) => {
              g.__oscT.push(f); return oO(f, ef, d, t, gn, pn);
            };
          }
          window.__pulsa = (id) => {
            const i = g.menuRects.findIndex((r) => r.id === id);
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

        async def vuelca(nombre):
            await pg.screenshot(path=str(SAL / nombre))
            print('· volcado', nombre)

        async def pixeles(x0, y0, w, h):
            return await pg.evaluate(
                """([x0, y0, w, h]) => {
                  const g = window.__PP_GAME;
                  const c = g.menuCanvas.getContext('2d');
                  const W = g.menuCanvas.width, H = g.menuCanvas.height;
                  x0 = Math.round(x0) | 0; y0 = Math.round(y0) | 0;
                  w = Math.round(w) | 0; h = Math.round(h) | 0;
                  x0 = Math.max(0, x0); y0 = Math.max(0, y0);
                  w = Math.min(w, W - x0); h = Math.min(h, H - y0);
                  if (w <= 0 || h <= 0) return null;
                  const d = c.getImageData(x0, y0, w, h).data;
                  let blanco = 0, amarillo = 0, verde = 0, total = 0;
                  for (let i = 0; i < d.length; i += 4) {
                    const r = d[i], gg = d[i + 1], bb = d[i + 2];
                    total++;
                    if (r > 215 && gg > 215 && bb > 215) blanco++;
                    if (r > 200 && gg > 150 && bb < 130) amarillo++;
                    if (gg > 110 && gg > r + 25 && gg > bb + 25) verde++;
                  }
                  return { blanco, amarillo, verde, total };
                }""", [[x0, y0, w, h]])

        # — 1 · CARTELA TIENDA MONTADA —
        await espera("() => (window.__PP_GAME.menuRects||[])"
                     ".some(r => r.id === 'page:tienda')")
        okPulsa = await pg.evaluate("() => window.__pulsa('page:tienda')")
        afirma('page:tienda existe en Main (shop flotante)', okPulsa)
        await espera("() => (window.__PP_GAME.menuRects||[])"
                     ".some(r => r.id === 'tienda:avat')", 60000)
        ids = await pg.evaluate(
            "() => window.__PP_GAME.menuRects.map(r => r.id)")
        assert8 = ['tienda:avat', 'tienda:marco', 'tienda:bola', 'tienda:pala',
                   'tienda:hall', 'tienda:mesa', 'tienda:av3d', 'tienda:poder']
        falta8 = [k for k in assert8 if k not in ids]
        afirma('los 8 botones del mockup con hit', not falta8,
               f'falta={falta8}')
        afirma('destacados + volver + recargar con hit',
               'tienda:avatar' in ids and 'tienda:bola' in ids and
               'tienda:marco' in ids and 'tienda:recargar' in ids and
               'page:main' in ids)
        # coords de los 8 botones == transform del arte (medición r238)
        geo = await pg.evaluate("""() => {
          const g = window.__PP_GAME, TN = g.constructor.TIENDA;
          const T2 = g._tiendaCard();
          const b0 = TN.botones[0];
          return { x: T2.x + b0[0] * (T2.w / TN.aw),
                   y: T2.y + b0[1] * (T2.h / TN.ah),
                   w: (b0[2] - b0[0]) * (T2.w / TN.aw),
                   h: (b0[3] - b0[1]) * (T2.h / TN.ah),
                   card: T2 };
        }""")
        r0 = await pg.evaluate("""() => {
          const r = window.__PP_GAME.menuRects
            .find((r) => r.id === 'tienda:avat');
          return { x: r.x, y: r.y, w: r.w, h: r.h };
        }""")
        dx0 = abs(r0['x'] - (geo['x'] - 6)) + abs(r0['y'] - (geo['y'] - 6))
        afirma('botón AVATARES en la coord medida del arte (±6 px)',
               dx0 <= 6, f'dx={dx0:.1f}')
        # monedero pintado (muestreo SÍNCRONO: drawMenu + muestra en el
        # MISMO evaluate — el bucle de repintado no puede colarse)
        mpx = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g.menuHover = [];
          g.drawMenu();
          const T2 = g._tiendaCard();
          const k = T2.w / 3200;
          const x0 = Math.round(T2.x + 2650 * k);
          const y0 = Math.round(T2.y + 85 * (T2.h / 2200));
          const d = g.menuCanvas.getContext('2d')
            .getImageData(x0, y0, 160, 70).data;
          let blanco = 0;
          for (let i = 0; i < d.length; i += 4) {
            if (d[i] > 215 && d[i+1] > 215 && d[i+2] > 215) blanco++;
          }
          return blanco;
        }""")
        afirma('cifra del monedero pintada en la píldora (2450)',
               mpx > 40, f'blancos={mpx}')
        await vuelca('tienda1_tienda.png')

        # — 2 · MÁSCARA al apuntar (muestreo síncrono con el pintado) —
        amx = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const i = g.menuRects.findIndex(r => r.id === 'tienda:avat');
          const r = g.menuRects[i];
          g.menuHover = [i];
          g.drawMenu();
          const d = g.menuCanvas.getContext('2d')
            .getImageData(Math.round(r.x + 40), Math.round(r.y + 40),
                          Math.round(r.w - 80), Math.round(r.h - 80)).data;
          let amar = 0;
          for (let j = 0; j < d.length; j += 4) {
            if (d[j] > 200 && d[j+1] > 150 && d[j+2] < 130) amar++;
          }
          g.menuHover = [];
          g.drawMenu();
          return amar;
        }""")
        afirma('máscara amarilla del dueño sobre el botón apuntado',
               amx > 60, f'amarillos={amx}')

        # — 3 · NAVEGACIÓN + sonidito de tienda —
        n0 = len(await pg.evaluate("() => window.__PP_GAME.__oscT"))
        await pg.evaluate("() => window.__pulsa('tienda:avat')")
        await espera("() => window.__PP_GAME.menuPage === 'tienda_avat'")
        n1 = await pg.evaluate("() => window.__PP_GAME.__oscT")
        afirma('tienda:avat abre la cartela de AVATARES',
               await pg.evaluate("() => window.__PP_GAME.menuPage") ==
               'tienda_avat')
        afirma('sonidito de tienda (acorde 660) sobre el blip común',
               any(f == 660 for f in n1[n0:]),
               f'nuevos={n1[n0:]}')
        # — 4 · sub-cartela avatares: 24 items con estados —
        items = await pg.evaluate(
            "() => window.__PP_GAME._tiendaItems('avatar')")
        ests = {it['def']['id']: it['estado'] for it in items}
        afirma('catálogo COMPLETO de avatares (24)', len(items) == 24,
               f'n={len(items)}')
        afirma('robot de serie = libre · El As comprable con 2450',
               ests.get('robot') == 'libre' and ests.get('as') == 'precio',
               f'robot={ests.get("robot")} as={ests.get("as")}')
        # los caros (con monedas insuficientes) con candado — prueba con
        # el monedero a 100 y restauración
        cand = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const mon0 = g.stats.data.monedas;
          g.stats.data.monedas = 100;
          const its = g._tiendaItems('avatar');
          const es = {};
          for (const it of its) es[it.def.id] = it.estado;
          g.stats.data.monedas = mon0;
          return es;
        }""")
        afirma('los caros (>100) con candado',
               cand.get('nordico') == 'candado',
               f'nordico={cand.get("nordico")}')
        idsA = await pg.evaluate(
            "() => window.__PP_GAME.menuRects.filter(r =>"
            " r.id.indexOf('tiendac:avatar:') === 0).length")
        afirma('9 hits visibles por página (paginación ‹ ›)',
               idsA == 9, f'n={idsA}')
        await vuelca('tienda1_avat.png')

        # — 5 · COMPRA de un avatar (cauce r85 + sello) —
        await pg.evaluate("() => window.__pulsa('tiendac:avatar:as')")
        await espera("() => !!window.__PP_GAME._tiendaCompra")
        modalOk = await pg.evaluate(
            "() => (window.__PP_GAME.menuRects||[])"
            ".some(r => r.id === 'shop:si')")
        afirma('modal de compra SÍ/NO pintado (cauce r85)', modalOk)
        await vuelca('tienda1_modal.png')
        await pg.evaluate("() => window.__pulsa('shop:si')")
        await espera("() => !window.__PP_GAME._tiendaCompra")
        compras = await pg.evaluate(
            "() => JSON.parse(localStorage.getItem('pp_compras')||'[]')")
        mon1 = await pg.evaluate("() => window.__PP_GAME.stats.data.monedas")
        afirma('compra registrada pp_compras avatar:as · monedas −250',
               'avatar:as' in compras and mon1 == 2200,
               f'compras={compras} mon={mon1}')
        ests2 = {it['def']['id']: it['estado'] for it in
                 await pg.evaluate("() => window.__PP_GAME._tiendaItems('avatar')")}
        afirma('estado del comprado = comprado', ests2.get('as') == 'comprado')
        # SELLO verde visible sobre el medallón (el As está en la fila 1)
        rectAs = await pg.evaluate("""() => {
          const r = window.__PP_GAME.menuRects
            .find((r) => r.id === 'tiendac:avatar:as');
          return r ? { x: r.x, y: r.y, w: r.w, h: r.h } : null;
        }""")
        if rectAs:
            sel = await pg.evaluate("""() => {
              const g = window.__PP_GAME;
              const r = g.menuRects.find(q => q.id === 'tiendac:avatar:as');
              g.menuHover = [];
              g.drawMenu();
              const sx = Math.round(r.x + r.w / 2 - 140);
              const sy = Math.round(r.y + 148);
              const d = g.menuCanvas.getContext('2d')
                .getImageData(sx, sy, 280, 70).data;
              let verde = 0;
              for (let j = 0; j < d.length; j += 4) {
                if (d[j+1] > 110 && d[j+1] > d[j] + 25 &&
                    d[j+1] > d[j+2] + 25) verde++;
              }
              return verde;
            }""")
            afirma('sello COMPRADO verde superpuesto y visible',
                   sel > 120, f'verdes={sel}')
        else:
            afirma('sello COMPRADO verde superpuesto y visible', False,
                   'rect de El As no encontrado (¿cambio de página?)')

        # — 6 · SUPERPODERES: candado sin monedas, compra con 900 —
        await pg.evaluate(
            "() => { window.__PP_GAME.stats.data.monedas = 300; }")
        await pg.evaluate("() => window.__pulsa('page:tienda')")
        await espera("() => window.__PP_GAME.menuPage === 'tienda'")
        await pg.evaluate("() => window.__pulsa('tienda:poder')")
        await espera("() => window.__PP_GAME.menuPage === 'tienda_poder'")
        pods = {it['def']['id']: it['estado'] for it in
                await pg.evaluate("() => window.__PP_GAME._tiendaItems('poder')")}
        afirma('registro COMPLETO de poderes (16)', len(pods) == 16,
               f'n={len(pods)}')
        afirma('BOLA LOCA de serie libre · resto candado con 300 monedas',
               pods.get('bolaloca') == 'libre' and
               pods.get('mega') == 'candado',
               f'bolaloca={pods.get("bolaloca")} mega={pods.get("mega")}')
        await pg.evaluate("() => window.__pulsa('tiendac:poder:mega')")
        await pg.wait_for_timeout(300)
        msg1 = await pg.evaluate("() => window.__PP_GAME.rules.message")
        afirma('sin monedas: mensaje del que falta (candado)',
               'falta' in str(msg1).lower() or 'moneda' in str(msg1),
               f'msg={msg1!r}')
        await pg.evaluate(
            "() => { window.__PP_GAME.stats.data.monedas = 900; }")
        await pg.evaluate("() => window.__pulsa('tiendac:poder:mega')")
        await espera("() => !!window.__PP_GAME._tiendaCompra")
        await pg.evaluate("() => window.__pulsa('shop:si')")
        await espera("() => !window.__PP_GAME._tiendaCompra")
        compras2 = await pg.evaluate(
            "() => JSON.parse(localStorage.getItem('pp_compras')||'[]')")
        desbloq = await pg.evaluate(
            "() => window.__PP_GAME.poderesDesbloqueados()")
        afirma('superpoder comprado: pp_compras poder:mega · '
               'poderesDesbloqueados lo viste',
               'poder:mega' in compras2 and 'mega' in desbloq,
               f'compras={compras2} libres={desbloq}')
        pods2 = {it['def']['id']: it['estado'] for it in
                 await pg.evaluate("() => window.__PP_GAME._tiendaItems('poder')")}
        afirma('mega ahora = comprado', pods2.get('mega') == 'comprado')
        await vuelca('tienda1_poder.png')

        # — 4b · bolas / marcos / halls —
        await pg.evaluate("() => window.__pulsa('page:tienda')")
        await espera("() => window.__PP_GAME.menuPage === 'tienda'")
        await pg.evaluate("() => window.__pulsa('tienda:bola')")
        await espera("() => window.__PP_GAME.menuPage === 'tienda_bola'")
        bolas = await pg.evaluate("() => window.__PP_GAME._tiendaItems('bola')")
        estB = {it['def']['id']: it['estado'] for it in bolas}
        afirma('bolas: catálogo completo (16) · las de serie libres',
               len(bolas) == 16 and estB.get('blanca') == 'libre' and
               estB.get('naranja') == 'libre',
               f'n={len(bolas)} blanca={estB.get("blanca")}')
        await vuelca('tienda1_bola.png')
        await pg.evaluate("() => window.__pulsa('page:tienda')")
        await espera("() => window.__PP_GAME.menuPage === 'tienda'")
        await pg.evaluate("() => window.__pulsa('tienda:marco')")
        await espera("() => window.__PP_GAME.menuPage === 'tienda_marco'")
        marcos = await pg.evaluate(
            "() => window.__PP_GAME._tiendaItems('marco')")
        afirma('marcos: catálogo completo (20) · bronce de serie',
               len(marcos) == 20 and
               marcos[0]['def']['id'] == 'bronce', f'n={len(marcos)}')
        await pg.evaluate("() => window.__pulsa('page:tienda')")
        await espera("() => window.__PP_GAME.menuPage === 'tienda'")
        await pg.evaluate("() => window.__pulsa('tienda:hall')")
        await espera("() => window.__PP_GAME.menuPage === 'tienda_hall'")
        halls = await pg.evaluate(
            "() => window.__PP_GAME.menuRects.filter(r =>"
            " r.id.indexOf('hallv:') === 0).map(r => r.id)")
        estH = {it['def']['id']: it['estado'] for it in
                await pg.evaluate("() => window.__PP_GAME._tiendaItems('hall')")}
        afirma('halls: placas de museo con hit hallv (equipan en vivo)',
               len(halls) >= 5, f'n={len(halls)}')
        afirma('el hall ACTUAL marcado (anfitrion de serie)',
               estH.get('anfitrion') == 'actual')
        await vuelca('tienda1_hall.png')

        # — 7 · PRÓXIMAMENTE (pala · mesa · av3d) —
        await pg.evaluate("() => window.__pulsa('page:tienda')")
        await espera("() => window.__PP_GAME.menuPage === 'tienda'")
        await pg.evaluate("() => window.__pulsa('tienda:pala')")
        await pg.wait_for_timeout(300)
        msg2 = await pg.evaluate(
            "() => window.__PP_GAME.rules.message")
        enTienda = await pg.evaluate("() => window.__PP_GAME.menuPage")
        afirma('pala/mesa/av3d: «próximamente» honesto y sin navegación',
               enTienda == 'tienda' and 'tienda' in str(msg2),
               f'msg={msg2!r}')
        # RECARGAR
        await pg.evaluate("() => window.__pulsa('tienda:recargar')")
        await pg.wait_for_timeout(300)
        msg3 = await pg.evaluate("() => window.__PP_GAME.rules.message")
        afirma('RECARGAR MONEDAS: aviso honesto del monedero',
               'victoria' in str(msg3) or 'partido' in str(msg3),
               f'msg={msg3!r}')

        # — 8 · MI PERFIL FILTRADO (sólo equipables) —
        await pg.evaluate("() => window.__pulsa('page:main')")
        await espera("() => window.__PP_GAME.menuPage === 'main'")
        await pg.evaluate(
            "() => { window.__PP_GAME.menuPage = 'perfil_edit';"
            " window.__PP_GAME._peTab = 'avatar';"
            " window.__PP_GAME.drawMenu(); }")
        await pg.wait_for_timeout(500)
        pavs = await pg.evaluate(
            "() => window.__PP_GAME.menuRects.filter(r =>"
            " r.id.indexOf('pavatar:') === 0).map(r => r.id)")
        afirma('Mi perfil › avatar muestra SOLO equipables (robot+comprado)',
               pavs == ['pavatar:robot', 'pavatar:as'], f'pavatar={pavs}')
        await pg.evaluate("() => { window.__PP_GAME._peTab = 'marco';"
                          " window.__PP_GAME.drawMenu(); }")
        await pg.wait_for_timeout(400)
        pms = await pg.evaluate(
            "() => window.__PP_GAME.menuRects.filter(r =>"
            " r.id.indexOf('pmarco:') === 0).map(r => r.id)")
        afirma('Mi perfil › marco sólo equipables (bronce de serie)',
               pms == ['pmarco:bronce'], f'pmarco={pms}')

        # — 9 · IDIOMA: la tienda viste EN (la bandera vive en la Main) —
        # (desde perfil_edit no hay page:main: navegación directa)
        await pg.evaluate("() => { window.__PP_GAME.menuPage = 'main';"
                          " window.__PP_GAME.drawMenu(); }")
        await espera("() => (window.__PP_GAME.menuRects||[])"
                     ".some(r => r.id === 'lang:en')")
        await pg.evaluate("() => window.__pulsa('lang:en')")
        await pg.wait_for_timeout(400)
        await pg.evaluate("() => { window.__PP_GAME.menuPage = 'tienda';"
                          " window.__PP_GAME.drawMenu(); }")
        ok2 = await espera("""() => window.__PP_GAME._tiendaImgs &&
            window.__PP_GAME._tiendaImgs.ok &&
            (window.__PP_GAME._tiendaImgs.im.src||'').indexOf('tienda_en') >= 0""",
                           45000)
        afirma('idioma EN recarga tienda_en.webp (contrato _en)', ok2)
        await pg.evaluate("() => { window.__PP_GAME.menuPage = 'main';"
                          " window.__PP_GAME.drawMenu(); }")
        await espera("() => (window.__PP_GAME.menuRects||[])"
                     ".some(r => r.id === 'lang:es')")
        await pg.evaluate("() => window.__pulsa('lang:es')")
        await pg.wait_for_timeout(400)
        await pg.evaluate("() => { window.__PP_GAME.menuPage = 'tienda';"
                          " window.__PP_GAME.drawMenu(); }")
        ok3 = await espera("""() => window.__PP_GAME._tiendaImgs &&
            window.__PP_GAME._tiendaImgs.ok &&
            (window.__PP_GAME._tiendaImgs.im.src||'').indexOf('tienda_es') >= 0""",
                           45000)
        afirma('vuelta a ES recarga tienda_es.webp', ok3)
        await vuelca('tienda1_en_vuelta.png')

        # — VOLVER desde la sub-cartela —
        await pg.evaluate("() => window.__pulsa('tienda:poder')")
        await espera("() => window.__PP_GAME.menuPage === 'tienda_poder'")
        await pg.evaluate("() => window.__pulsa('page:tienda')")
        await espera("() => window.__PP_GAME.menuPage === 'tienda'")
        await pg.evaluate("() => window.__pulsa('page:main')")
        await espera("() => window.__PP_GAME.menuPage === 'main'")
        afirma('volver: sub-cartela → tienda → main',
               await pg.evaluate("() => window.__PP_GAME.menuPage") == 'main')

        await b.close()
        if FALLOS:
            print('✗ TIENDA1 FALLA:', FALLOS)
            raise SystemExit(1)
        print('OK TIENDA1')


if __name__ == '__main__':
    asyncio.run(main())
