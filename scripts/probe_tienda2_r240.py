#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""TIENDA2 · fase 240 · SONDA de los 8 encargos del dueño:
  1. MONEDA REAL (moneda.png del dueño, NO la inventada): cargada y pintada
     en la píldora del monedero, en los precios de la rejilla y en la
     píldora de precio de los destacados.
  2. HALLS COMO EN MI PERFIL: la tienda de halls presenta el FRONTAL del
     salón (frente.jpg) en placas anchas 2×3 + chip EN USO.
  3. MI PERFIL › HALLS SÓLO LOS NUESTROS: perfil limpio → 1 sola placa
     (anfitrion de serie), cero candados.
  4. DISEÑO MÁS GRANDE (avatares y marcos): el busto (r 112) CUBRE el pozo
     del medallón (r 106) — el anillo interior ya no se ve arriba.
  5. CANDADOS AL 75%: el diseño se intuye bajo el velo (halls: el frente
     del salón se ve a través; rejilla: variación de color ≠ pozo vacío).
  6. SIN PITIDO EN LA MAIN: el bus FX calla 2+ ciclos del latido.
  7/8. DESTACADOS ESPECTACULARES: placa de puesto 1·2·3, resplandor dorado,
     píldora de precio navy con filete oro y textos con aire.
Lección r234/r238: esperas SIEMPRE condicionales (SwiftShader 1-3 FPS);
el muestreo de píxeles es SÍNCRONO con drawMenu en el MISMO evaluate.
Salidas: scripts/probe_out/tienda2_*.png.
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
PUERTO = 3032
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

        async def vuelca(nombre):
            await pg.screenshot(path=str(SAL / nombre))
            print('· volcado', nombre)

        # — 0 · la tienda abre (arte + moneda cargados) —
        await espera("() => (window.__PP_GAME.menuRects||[])"
                     ".some(r => r.id === 'page:tienda')")
        await pg.evaluate("() => window.__pulsa('page:tienda')")
        await espera("() => (window.__PP_GAME.menuRects||[])"
                     ".some(r => r.id === 'tienda:avat')", 60000)
        mono = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const st = g._tiendaImgs || {};
          const m = st.moneda;
          return { ok: !!(m && m.complete && m.naturalWidth),
                   w: m ? m.naturalWidth : 0,
                   src: m ? String(m.src) : '' };
        }""")
        afirma('moneda.png del dueño cargada (89×89, fondo transparente)',
               mono['ok'] and mono['w'] == 89,
               f'{mono["w"]} px · {mono["src"].split("/")[-1]}')

        # — 1 · DESTACADOS ESPECTACULARES (muestreo síncrono) —
        des = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g.menuHover = [];
          g.drawMenu();
          const T2 = g._tiendaCard();
          const c = g.menuCanvas.getContext('2d');
          const k = T2.w / 3200, ky = T2.h / 2200;
          const z = [65, 566, 861, 895];
          const cyT = T2.y + 730.5 * ky;
          const ix = T2.x + 65 * k + 92 * (T2.k / 0.604) + 24;
          // placa del puesto 1: cX(z0)+36 · cY(z1)+36
          const bxB = T2.x + 65 * k + 36, byB = T2.y + 566 * ky + 36;
          const d1 = c.getImageData(Math.round(bxB - 20),
            Math.round(byB - 20), 40, 40).data;
          let oroB = 0, n1 = 0;
          for (let i = 0; i < d1.length; i += 4) {
            n1++;
            if (d1[i] > 220 && d1[i+1] > 165 && d1[i+2] < 140) oroB++;
          }
          // píldora de precio: px0 = nx-12 (nx = cX(z0)+220*0.9312) ·
          // pyT = cyT+58 · filete oro arriba (h 52 → borde y pyT-26)
          const nx = T2.x + 65 * k + 220 * (T2.k / 0.604);
          const pyT = cyT + 58;
          const d2 = c.getImageData(Math.round(nx - 12),
            Math.round(pyT - 28), 120, 4).data;
          let oroF = 0;
          for (let i = 0; i < d2.length; i += 4) {
            if (d2[i] > 200 && d2[i+1] > 150 && d2[i+2] < 160) oroF++;
          }
          // moneda del dueño en la píldora (px0+30 · pyT): oro vivo
          const d3 = c.getImageData(Math.round(nx - 12 + 30 - 14),
            Math.round(pyT - 14), 28, 28).data;
          let oroM = 0;
          for (let i = 0; i < d3.length; i += 4) {
            if (d3[i] > 180 && d3[i+1] > 130 && d3[i+2] < 150) oroM++;
          }
          // resplandor dorado tras el icono: DOS puntos sobre el hueco
          // navy del arte — el que cae en el glow y el que queda fuera
          // (más allá de ir+40). El glow levanta el canal ROJO del navy.
          const ir = 84 * (T2.k / 0.604);
          const p1 = c.getImageData(Math.round(ix + ir + 12),
            Math.round(cyT - 2), 6, 4).data;
          const p2 = c.getImageData(Math.round(ix + ir + 62),
            Math.round(cyT - 2), 6, 4).data;
          const med = (d) => {
            let r = 0, n = 0;
            for (let i = 0; i < d.length; i += 4) { r += d[i]; n++; }
            return r / n;
          };
          return { oroB, oroF, oroM, dR: med(p1) - med(p2) };
        }""")
        afirma('placa de puesto «1» pintada en el hueco (oro)',
               des['oroB'] > 250, f'oro={des["oroB"]}')
        afirma('píldora de precio con filete oro',
               des['oroF'] > 40, f'filete={des["oroF"]}')
        afirma('LA MONEDA DEL DUEÑO en la píldora de precio (oro)',
               des['oroM'] > 180, f'oro moneda={des["oroM"]}')
        afirma('resplandor dorado tras el icono (glow calienta el navy)',
               des['dR'] >= 8, f'Δr={des["dR"]:.1f}')
        await vuelca('tienda2_destacados.png')

        # — 2 · píldora del MONEDERO con la moneda del dueño (sub-cartela) —
        await pg.evaluate("() => window.__pulsa('tienda:avat')")
        await espera("() => window.__PP_GAME.menuPage === 'tienda_avat'")
        pil = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g.menuHover = [];
          g.drawMenu();
          const T2 = g._tiendaCard();
          const c = g.menuCanvas.getContext('2d');
          const mx2 = T2.x + T2.w - 300, my2 = T2.y + 44;
          const d = c.getImageData(Math.round(mx2 + 34 - 18),
            Math.round(my2 + 28 - 18), 36, 36).data;
          let oro = 0;
          for (let i = 0; i < d.length; i += 4) {
            if (d[i] > 180 && d[i+1] > 130 && d[i+2] < 160) oro++;
          }
          return oro;
        }""")
        afirma('píldora del monedero viste la moneda del dueño',
               pil > 180, f'oro={pil}')

        # — 3 · DISEÑO MÁS GRANDE: el busto (112) cubre el pozo (106) —
        #   barrido ASCENDENTE por la columna del medallón de ROSA (fila 3,
        #   pelo rosa vivo): el arte debe alcanzar r ≥ 100 (el busto viejo
        #   de 94 se quedaba ANTES del anillo interior)
        big = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g.menuHover = [];
          g.drawMenu();
          const T2 = g._tiendaCard();
          const c = g.menuCanvas.getContext('2d');
          const pad = 44, gap = 22;
          const cW = (T2.w - pad * 2 - gap * 2) / 3;
          const cx = T2.x + pad + 2 * (cW + gap);
          const cy = T2.y + 168 + 2 * 330;
          const ccx = Math.round(cx + cW / 2);
          const ccy = Math.round(cy + 128);
          const d = c.getImageData(ccx - 1, ccy - 120, 3, 121).data;
          const lum = (i) => (d[i] + d[i+1] + d[i+2]) / 3;
          let reach = 0;
          for (let y = 120; y >= 0; y--) {
            const i = y * 3 * 4;
            if (lum(i) >= 40) reach = 120 - y;
            else if (reach > 0 && 120 - y < reach - 2) break;
          }
          return { reach };
        }""")
        afirma('busto GRANDE: el arte alcanza r ≥ 100 (antes se paraba '
               'en 94 y el pozo se veía arriba)',
               big['reach'] >= 100, f'reach={big["reach"]}')
        await vuelca('tienda2_avat.png')

        # — 4 · CANDADOS AL 75% en la REJILLA (monedas 300 → caros cerrados)
        cand = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const mon0 = g.stats.data.monedas;
          g.stats.data.monedas = 300;
          g.menuHover = [];
          g.drawMenu();
          const T2 = g._tiendaCard();
          const c = g.menuCanvas.getContext('2d');
          // 2.º medallón de la fila 1: El As (comprable con 2450, cerrado
          // con 300) — velo 0.75 deja ver un 25% del arte. Banda IZQUIERDA
          // del medallón (FUERA del candado blanco, que se pinta encima a
          // todo brillo y envenenaría el máximo)
          const pad = 44, gap = 22;
          const cW = (T2.w - pad * 2 - gap * 2) / 3;
          const cx = T2.x + pad + (cW + gap), cy = T2.y + 168;
          const ccx = cx + cW / 2, ccy = cy + 128;
          const d = c.getImageData(Math.round(ccx - 98),
            Math.round(ccy - 40), 26, 80).data;
          let mxL = 0, vari = new Set();
          for (let i = 0; i < d.length; i += 4) {
            const l = (d[i] + d[i+1] + d[i+2]) / 3;
            if (l > mxL) mxL = l;
            vari.add(Math.round(l / 12));
          }
          g.stats.data.monedas = mon0;
          g.menuHover = [];
          g.drawMenu();
          return { max: Math.round(mxL), nT: vari.size };
        }""")
        afirma('candado 75%: el diseño SE INTUYE bajo el velo (máx > 20 '
               'en la banda sin candado)',
               cand['max'] > 20, f'max={cand["max"]}')
        afirma('candado 75%: nunca descubierto (máx < 120 — el velo manda)',
               cand['max'] < 120, f'max={cand["max"]}')

        # — 5 · HALLS COMO EN MI PERFIL (fronTALES + EN USO) —
        await pg.evaluate("() => window.__pulsa('page:tienda')")
        await espera("() => window.__PP_GAME.menuPage === 'tienda'")
        await pg.evaluate("() => window.__pulsa('tienda:hall')")
        await espera("() => window.__PP_GAME.menuPage === 'tienda_hall'")
        await espera("() => { const g = window.__PP_GAME;"
                     " const im = g._hallImgs || {}; return"
                     " Object.keys(im).length >= 6; }")
        halls = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g.menuHover = [];
          g.drawMenu();
          const ids = (g.menuRects || [])
            .filter((r) => r.id.indexOf('hallv:') === 0).map((r) => r.id);
          const r0 = (g.menuRects || [])
            .find((r) => r.id === 'hallv:anfitrion');
          const c = g.menuCanvas.getContext('2d');
          // el frontal del salón (imagen) dentro de la placa anfitrion
          let vari = new Set(), mxL = 0;
          if (r0) {
            const d = c.getImageData(Math.round(r0.x + 30),
              Math.round(r0.y + 80), 280, 120).data;
            for (let i = 0; i < d.length; i += 4) {
              const l = (d[i] + d[i+1] + d[i+2]) / 3;
              if (l > mxL) mxL = l;
              vari.add(Math.round(l / 10));
            }
          }
          return { ids, nT: vari.size, max: Math.round(mxL),
                   w: r0 ? r0.w : 0, h: r0 ? r0.h : 0 };
        }""")
        afirma('tienda de halls: catálogo COMPLETO (6 placas hallv)',
               len(halls['ids']) == 6, f'n={len(halls["ids"])}')
        afirma('placas ANCHAS como Mi perfil (660×310 — antes 148)',
               halls['w'] == 660 and halls['h'] == 310,
               f'{halls["w"]}×{halls["h"]}')
        afirma('el FRONTAL del salón pintado en la placa (foto viva)',
               halls['nT'] > 15 and halls['max'] > 120,
               f'variedad={halls["nT"]} · max={halls["max"]}')
        await vuelca('tienda2_halls.png')
        # candado al 75% en un hall cerrado (neon, hito rally20 en limpio)
        candH = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const r = (g.menuRects || [])
            .find((q) => q.id === 'hallv:neon');
          if (!r) return null;
          g.menuHover = [];
          g.drawMenu();
          const c = g.menuCanvas.getContext('2d');
          // banda izquierda del FRONTAL (fuera del candado blanco del
          // centro): foto velada al 75% → se ve POCO pero se ve
          const d = c.getImageData(Math.round(r.x + 30),
            Math.round(r.y + 80), 88, 120).data;
          let mxL = 0;
          for (let i = 0; i < d.length; i += 4) {
            const l = (d[i] + d[i+1] + d[i+2]) / 3;
            if (l > mxL) mxL = l;
          }
          return Math.round(mxL);
        }""")
        if candH is not None:
            afirma('candado 75% en el hall cerrado: el salón se intuye '
                   '(máx > 20) sin descubrirse (máx < 110)',
                   20 < candH < 110, f'max={candH}')
        else:
            afirma('candado 75% en el hall cerrado', False,
                   'hallv:neon no encontrado')

        # — 6 · MI PERFIL › HALLS: SOLO LOS NUESTROS —
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g.menuPage = 'perfil_edit';
          g._peTab = 'halls';
          g.drawMenu();
        }""")
        await pg.wait_for_timeout(400)
        ph = await pg.evaluate(
            "() => window.__PP_GAME.menuRects.filter(r =>"
            " r.id.indexOf('hallv:') === 0).map(r => r.id)")
        afirma('Mi perfil › halls SÓLO los que tenemos (anfitrion de serie)',
               ph == ['hallv:anfitrion'], f'halls={ph}')
        await vuelca('tienda2_perfil_halls.png')

        # — 7 · SIN PITIDO en la Main (2+ ciclos del latido) —
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g.menuPage = 'main';
          g.drawMenu();
        }""")
        await espera("() => window.__PP_GAME.menuPage === 'main' &&"
                     " !!window.__PP_GAME._shopMallaP", 45000)
        n0 = await pg.evaluate("() => window.__PP_GAME.__oscT.length")
        await pg.wait_for_timeout(3800)   # ≥2 ciclos latMs=1700
        tonos = await pg.evaluate("() => window.__PP_GAME.__oscT")
        nuevos = tonos[n0:]
        hay_pitido = any(f in (880, 1174) for f in nuevos)
        afirma('Main SIN pitido: 0 tonos del promo en 2+ ciclos '
               '(latido sólo visual)',
               not hay_pitido,
               f'tonos nuevos 880/1174={[f for f in nuevos if f in (880, 1174)]}')

        print()
        if FALLOS:
            print(f'✗ TIENDA2: {len(FALLOS)} fallos: {FALLOS}')
            raise SystemExit(1)
        print('✓ TIENDA2 — moneda real, halls con frontal, perfil filtrado, '
              'diseño grande, candados 75%, sin pitido y destacados '
              'espectaculares.')


asyncio.run(main())
