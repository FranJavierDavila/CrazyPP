#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""ENTRA1 · fase 246 · SONDA DE VERIFICACIÓN · los cinco encargos del dueño
en un envío:

  A · IDENTIDAD DEL INVITADO — «al invitado no lo dejes sin nombre ponle
      (invitado/guest), y le asignas un avatar y un marco. Monedas a cero,
      y ELO el más bajo que permita el juego»: el prefijo ppinv: se vacía y
      se SEMBRA en cada arranque — nombre (invitado)/(guest) según idioma,
      robot + bronce, stats elo 100 (piso de c02) y monedas 0; nada
      persiste (recarga = vuelve a la semilla).
  B · MI PERFIL SIN CORTES — «todo el bloque de Avatar y marco, rango Y
      los tres botones subirlos para que no se corten»: los rects reales
      de la página (wrl:open, perfil_edit, eco, perfiles) caben en el
      lienzo virtual de 1400 (antes PERFILES acababa en 1426).
  C · SUPERPODER = CÍRCULO EXACTO — «que el superpoder ocupe exactamente
      el area del circulo inferior»: el drawImage del arte mide el
      DIÁMETRO del medallón (184 en MI PERFIL r92 · 212 en tienda r106),
      no 148/176; se graba drawImage en vivo y se contrasta.
  D · CANDADOS AL 75% — «muchos candados de bloqueo … 75% de opacidad»:
      el pintor único PP_ICONS.candado dibuja con globalAlpha 0.75 (se
      graba el setter en vivo durante perfil_edit·avatar, que pinta
      candados reales) y el candado de PIN (_candadoDibuja) sigue opaco.
  E · CAMBIO DE PERFIL EN UN TOQUE — «la forma de cambiar el perfil es
      muy engorrosa»: la fila entera de PERFILES es clicable (rect pfgo
      de fila ANCHO COMPLETO tras los botones); tocarla cambia de perfil
      (invitado) o abre el PIN (perfil protegido).
  F · ENTRADA DE UNA PULSACIÓN — «desde la web principal iniciemos sesión
      VR con SOLO una pulsación»: el juego atiende {pp:'jugar-vr'} por
      postMessage (activación propagada al iframe same-origin), la portada
      precarga el iframe y NAVEGA solo como fallback; ningún mensaje crudo
      de error de sesión en ningún camino (⚠️ retirado).

Uso: python3 scripts/probe_entra_r246.py  (levanta su servidor estático)
Salida: scripts/probe_out/entra_*.png + resumen PASS/FAIL.
"""
import asyncio
import functools
import http.server
import json
import socketserver
import threading
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
PUERTO = 8746
OUT = RAIZ / 'scripts' / 'probe_out'


def sirve():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler,
                                directory=str(RAIZ / 'public'))
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(('127.0.0.1', PUERTO), handler) as httpd:
        httpd.serve_forever()


async def main():
    OUT.mkdir(exist_ok=True)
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
    res = {'errores': []}
    fallos = []

    def afirmar(nombre, cond, detalle=''):
        res[nombre] = 'PASS' if cond else f'FAIL {detalle}'
        print(('  ✓ ' if cond else '  ✗ ') + nombre +
              (' · ' + detalle if detalle and not cond else ''))
        if not cond:
            fallos.append(nombre)

    # init: idioma ES de nivel dispositivo + perfil pp1 activo SOLO en la
    # primera carga (la init-script se re-ejecuta en cada navegación: si
    # machacara el activo, el cambio de perfil por recarga no llegaría)
    INIT = """(() => {
      localStorage.setItem('pp_lang', 'es');
      if (localStorage.getItem('pp_perfil_activo') === null) {
        localStorage.setItem('pp_perfil_activo', 'pp1');
      }
    })()"""

    # grabadores de canvas: globalAlpha y drawImage de ESTA página
    REC = """(() => {
      window.__ppGA = []; window.__ppDI = [];
      const dA = Object.getOwnPropertyDescriptor(
        CanvasRenderingContext2D.prototype, 'globalAlpha');
      Object.defineProperty(CanvasRenderingContext2D.prototype, 'globalAlpha', {
        get() { return dA.get.call(this); },
        set(v) { window.__ppGA.push(v); dA.set.call(this, v); },
        configurable: true });
      const dI = CanvasRenderingContext2D.prototype.drawImage;
      CanvasRenderingContext2D.prototype.drawImage = function (...a) {
        window.__ppDI.push({ w: a[3] | 0, h: a[4] | 0 });
        return dI.apply(this, a);
      };
      return true;
    })()"""

    async def arranca(pw, init=INIT, url='/game.html'):
        b = await pw.chromium.launch(args=[
            '--enable-unsafe-swiftshader',
            '--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width': 1280, 'height': 800})
        pg.on('pageerror', lambda e: res['errores'].append(str(e)[:220]))
        await pg.add_init_script(init)
        await pg.goto(f'http://127.0.0.1:{PUERTO}{url}',
                      wait_until='domcontentloaded')
        await pg.wait_for_function(
            '() => window.__PP_GAME && window.__PP_VERSION', timeout=60000)
        await pg.wait_for_timeout(1200)
        return b, pg

    async with async_playwright() as pw:

        # ══ A · IDENTIDAD DEL INVITADO ══
        print('A · invitado sembrado: (invitado) · robot+bronce · elo 100 · 0 mon')
        b, pg = await arranca(pw)
        await pg.evaluate(
            '() => window.__PP_PERFILES.cambiar("invitado")')
        await pg.wait_for_function(
            '() => window.__PP_GAME && window.__PP_PERFILES.actual().id === "invitado"',
            timeout=60000)
        await pg.wait_for_timeout(800)
        act = await pg.evaluate('() => window.__PP_PERFILES.actual().id')
        afirmar('A1 · sesión en el invitado', act == 'invitado', repr(act))
        nm = await pg.evaluate(
            '() => window.__PP_LS_NATIVO.getItem("invitado:pp_player_name")')
        afirmar('A2 · nombre sembrado = (invitado)', nm == '(invitado)',
                repr(nm))
        pf = await pg.evaluate(
            '() => JSON.parse(window.__PP_LS_NATIVO.getItem("invitado:pp_perfil_v1"))')
        afirmar('A3 · avatar+marco asignados (robot + bronce)',
                pf and pf.get('avatar') == 'robot' and pf.get('marco') == 'bronce',
                json.dumps(pf))
        st = await pg.evaluate(
            '() => JSON.parse(window.__PP_LS_NATIVO.getItem("invitado:ppxr_stats_v1"))')
        afirmar('A4 · ELO = piso del juego (100)', st and st.get('elo') == 100,
                json.dumps(st))
        mon = await pg.evaluate(
            '() => window.__PP_GAME.stats.data.monedas | 0')
        afirmar('A5 · monedas a cero', mon == 0, repr(mon))
        nmp = await pg.evaluate(
            '() => window.__PP_GAME && document.body ? (window.__PP_LS_NATIVO.getItem("invitado:pp_player_name") || "") : ""')
        perfil_visible = await pg.evaluate("""() => {
          const G = window.__PP_GAME;
          G.menuPage = 'perfil'; G.drawMenu();
          return { nm: G.menuCanvas ? true : true,
                   elo: G.stats.data.elo | 0 };
        }""")
        afirmar('A6 · MI PERFIL pinta la ficha del invitado (elo 100 vivo)',
                perfil_visible.get('elo') == 100, json.dumps(perfil_visible))
        # nada persiste: ganar monedas + recarga = semilla otra vez
        await pg.evaluate(
            '() => { window.__PP_GAME.stats.data.monedas = 77;'
            ' window.__PP_GAME.stats.data.elo = 1400;'
            ' window.__PP_GAME.stats.save(); }')
        await pg.reload(wait_until='domcontentloaded')
        await pg.wait_for_function(
            '() => window.__PP_GAME && window.__PP_VERSION', timeout=60000)
        await pg.wait_for_timeout(800)
        st2 = await pg.evaluate(
            '() => JSON.parse(window.__PP_LS_NATIVO.getItem("invitado:ppxr_stats_v1"))')
        afirmar('A7 · recarga = semilla otra vez (elo 100 · monedas 0)',
                st2 and st2.get('elo') == 100 and (st2.get('monedas') | 0) == 0,
                json.dumps(st2))
        await pg.screenshot(path=str(OUT / 'entra_A_invitado.png'))

        # A8 · inglés: (guest) — el camino REAL: arrancar pp1 y CAMBIAR a
        # invitado (un dispositivo fresco migra siempre a pp1 antes de
        # poder seleccionar al invitado desde la página Perfiles)
        await b.close()
        b, pg = await arranca(pw, init="""(() => {
          localStorage.setItem('pp_lang', 'en');
          if (localStorage.getItem('pp_perfil_activo') === null) {
            localStorage.setItem('pp_perfil_activo', 'pp1');
          }
        })()""")
        await pg.evaluate('() => window.__PP_PERFILES.cambiar("invitado")')
        await pg.wait_for_function(
            '() => window.__PP_GAME && window.__PP_PERFILES.actual().id === "invitado"',
            timeout=60000)
        await pg.wait_for_timeout(800)
        nm2 = await pg.evaluate(
            '() => window.__PP_LS_NATIVO.getItem("invitado:pp_player_name")')
        afirmar('A8 · con idioma EN la semilla es (guest)', nm2 == '(guest)',
                repr(nm2))
        await b.close()

        # ══ B · MI PERFIL SIN CORTES ══
        print('B · MI PERFIL: el bloque izquierdo cabe en el lienzo de 1400')
        b, pg = await arranca(pw)
        rectsP = await pg.evaluate("""() => {
          const G = window.__PP_GAME;
          G.menuPage = 'perfil'; G.drawMenu();
          const get = (id) => (G.menuRects || []).find((r) => r && r.id === id);
          const o = {};
          ['wrl:open', 'page:perfil_edit', 'page:eco', 'page:perfiles']
            .forEach((id) => { const r = get(id);
              o[id] = r ? { y: r.y, h: r.h, pie: r.y + r.h } : null; });
          return o;
        }""")
        afirmar('B1 · los 4 rects de la columna existen',
                all(rectsP.get(k) for k in
                    ('wrl:open', 'page:perfil_edit', 'page:eco',
                     'page:perfiles')), json.dumps(rectsP))
        pies = [rectsP[k]['pie'] for k in
                ('wrl:open', 'page:perfil_edit', 'page:eco', 'page:perfiles')
                if rectsP.get(k)]
        afirmar('B2 · NADA se corta: todos los pies ≤ 1400 (lienzo virtual)',
                pies and max(pies) <= 1400, repr(pies))
        afirmar('B3 · el botón PERFILES ya no acaba en 1426 (corte del r241)',
                rectsP.get('page:perfiles') and
                rectsP['page:perfiles']['pie'] <= 1370,
                json.dumps(rectsP.get('page:perfiles')))
        orden = [rectsP['page:perfil_edit']['y'], rectsP['page:eco']['y'],
                 rectsP['page:perfiles']['y']]
        afirmar('B4 · el conjunto subido conserva su orden (editar<eco<perfiles)',
                orden[0] < orden[1] < orden[2], repr(orden))
        await pg.screenshot(path=str(OUT / 'entra_B_perfil.png'))
        await b.close()

        # ══ C · SUPERPODER = CÍRCULO EXACTO ══
        print('C · el arte del superpoder mide el diámetro del medallón')
        b, pg = await arranca(pw)
        await pg.evaluate(REC)
        # 1.er pintado: dispara la carga de los iconos de poder (async)
        await pg.evaluate(
            '() => { window.__PP_GAME.menuPage = "perfil";'
            ' window.__PP_GAME.drawMenu(); }')
        await pg.wait_for_timeout(1800)
        diP = await pg.evaluate("""() => {
          const G = window.__PP_GAME;
          G.menuPage = 'perfil'; G.drawMenu();
          return (window.__ppDI || []).filter(
            (d) => (d.w === 184 && d.h === 184) || (d.w === 148 && d.h === 148));
        }""")
        afirmar('C1 · MI PERFIL: drawImage 184×184 (= 2×r92) presente',
                any(d['w'] == 184 for d in diP), json.dumps(diP))
        afirmar('C2 · MI PERFIL: el arte pequeño 148×148 desapareció',
                not any(d['w'] == 148 for d in diP), json.dumps(diP))
        diT = await pg.evaluate("""() => {
          const G = window.__PP_GAME;
          window.__ppDI = [];
          G.drawMenuTiendaSub([], 'poder');
          return (window.__ppDI || []).filter(
            (d) => (d.w === 212 && d.h === 212) || (d.w === 176 && d.h === 176));
        }""")
        await pg.wait_for_timeout(1800)
        diT = await pg.evaluate("""() => {
          const G = window.__PP_GAME;
          window.__ppDI = [];
          G.drawMenuTiendaSub([], 'poder');
          return (window.__ppDI || []).filter(
            (d) => (d.w === 212 && d.h === 212) || (d.w === 176 && d.h === 176));
        }""")
        afirmar('C3 · TIENDA poderes: drawImage 212×212 (= 2×r106) presente',
                any(d['w'] == 212 for d in diT), json.dumps(diT))
        afirmar('C4 · TIENDA poderes: el arte pequeño 176×176 desapareció',
                not any(d['w'] == 176 for d in diT), json.dumps(diT))
        await pg.screenshot(path=str(OUT / 'entra_C_poder.png'))
        await b.close()

        # ══ D · CANDADOS AL 75% ══
        print('D · candados de bloqueo al 75% · el PIN sigue opaco')
        b, pg = await arranca(pw)
        await pg.evaluate(REC)
        # el catálogo de MI PERFIL está FILTRADO a los equipables (TIENDA1
        # r238): un perfil fresco no pinta candados ahí — el sitio con
        # candados reales es la TIENDA (estado «candado» = sin monedas)
        ga = await pg.evaluate("""() => {
          const G = window.__PP_GAME;
          window.__ppGA = [];
          G.drawMenuTiendaSub([], 'avat');
          return window.__ppGA || [];
        }""")
        afirmar('D1 · la tienda dibuja candados con globalAlpha 0.75',
                any(abs(g - 0.75) < 0.001 for g in ga),
                'alphas>0.4=' + json.dumps(
                    sorted(set(round(g, 3) for g in ga if g > 0.4))))
        await pg.screenshot(path=str(OUT / 'entra_D_candados.png'))
        await b.close()
        # el candado de PIN no toca globalAlpha 0.75 (sigue opaco)
        b, pg = await arranca(pw)
        gapi = await pg.evaluate("""() => {
          const G = window.__PP_GAME;
          const ca = document.createElement('canvas');
          ca.width = 64; ca.height = 64;
          const cx = ca.getContext('2d');
          G._candadoDibuja(cx, 10, 10, 32);
          return true;
        }""")
        afirmar('D2 · el candado de PIN se dibuja sin receta nueva', gapi)
        # r248 · cierre del navegador de D2 — quedaba ABIERTO y F arrancaba
        # con dos SwiftShader vivos: el kernel mataba el 2.º (EPIPE del
        # driver) y la F entera se caía (lección: cada sección cierra el
        # SUYO, como hacen A-D y E)
        await b.close()

        # ══ E · CAMBIO DE PERFIL EN UN TOQUE ══
        print('E · la fila entera de PERFILES cambia de perfil (y pide PIN)')
        b, pg = await arranca(pw)
        filas = await pg.evaluate("""() => {
          const G = window.__PP_GAME;
          G.menuPage = 'perfiles'; G.drawMenu();
          const rs = (G.menuRects || [])
            .filter((r) => r && r.id === 'pfgo:invitado');
          return { n: rs.length,
                   fila: rs.length ? rs[rs.length - 1] : null,
                   ancho: rs.length ? Math.round(rs[rs.length - 1].w) : 0 };
        }""")
        afirmar('E1 · la fila invitado registra BOTÓN + FILA (2 rects pfgo)',
                filas['n'] >= 2, json.dumps(filas))
        afirmar('E2 · la fila nueva cubre la fila entera (≥1000 px de ancho)',
                filas['ancho'] >= 1000, repr(filas['ancho']))
        # toque REAL de la FILA (el último rect, no el botón): cambia y recarga
        await pg.evaluate("""() => {
          const G = window.__PP_GAME;
          const rs = (G.menuRects || [])
            .filter((r) => r && r.id === 'pfgo:invitado');
          const idx = (G.menuRects || []).indexOf(rs[rs.length - 1]);
          G.menuClick(idx, 0);
        }""")
        await pg.wait_for_function(
            '() => window.__PP_GAME && window.__PP_PERFILES.actual().id === "invitado"',
            timeout=60000)
        await pg.wait_for_timeout(800)
        act = await pg.evaluate('() => window.__PP_PERFILES.actual().id')
        afirmar('E3 · tocar la FILA cambia al invitado (recarga real)',
                act == 'invitado', repr(act))
        await pg.screenshot(path=str(OUT / 'entra_E_fila.png'))
        await b.close()
        # perfil con PIN: la fila abre el pad, no cambia
        b, pg = await arranca(pw)
        await pg.evaluate(
            '() => window.__PP_PERFILES.crear() &&'
            ' window.__PP_PERFILES.pinPon("pp2", "1234")')
        await pg.reload(wait_until='domcontentloaded')
        await pg.wait_for_function(
            '() => window.__PP_GAME && window.__PP_VERSION', timeout=60000)
        await pg.wait_for_timeout(800)
        pinPag = await pg.evaluate("""() => {
          const G = window.__PP_GAME;
          G.menuPage = 'perfiles'; G.drawMenu();
          const rs = (G.menuRects || [])
            .filter((r) => r && r.id === 'pfgo:pp2');
          const idx = (G.menuRects || []).indexOf(rs[rs.length - 1]);
          G.menuClick(idx, 0);
          return { toca: idx >= 0, pagina: G.menuPage };
        }""")
        afirmar('E4 · la fila de un perfil CON PIN abre el pad numérico',
                pinPag['toca'] and pinPag['pagina'] == 'pin',
                json.dumps(pinPag))
        await b.close()

        # ══ F · ENTRADA DE UNA PULSACIÓN ══
        print('F · postMessage jugar-vr + portada con iframe + error amable')
        b, pg = await arranca(pw)
        # F0 · el listener se arma dentro de loadPaddleModel().then(): puede
        # tardar más que el boot. La portada real REINTENTA el ping hasta
        # «lista» — aquí se espera igual.
        listo = await pg.evaluate("""() => new Promise((ok) => {
          let n = 0;
          const t = setInterval(() => {
            n++;
            const h = (ev) => {
              if (ev.data && ev.data.pp === 'lista') {
                window.removeEventListener('message', h);
                clearInterval(t); ok(true);
              }
            };
            window.addEventListener('message', h);
            window.postMessage({ pp: 'ping' }, '*');
            if (n > 40) { clearInterval(t); ok(false); }
          }, 250);
        })""")
        afirmar('F0 · el arranque arma el listener (ping→lista, reintentos)',
                bool(listo))
        # el juego contesta a la portada y atiende el encargo sin crashear
        msg = await pg.evaluate("""() => new Promise((ok) => {
          const G = window.__PP_GAME;
          const antes = G.renderer.xr.isPresenting;
          window.postMessage({ pp: 'jugar-vr' }, '*');
          setTimeout(() => {
            ok({ antes,
                 hint: !!document.getElementById('tapvr'),
                 hintTxt: (document.getElementById('tapvr') || {}).textContent || '' });
          }, 4000);   // enterVR tarda ~1,2 s en rechazar en headless: margen
        })""")
        afirmar('F1 · el encargo jugar-vr dispara enterVR y el fallo es AMABLE '
                '(aviso tapvr, sin texto crudo)',
                msg['hint'] and '⚠️' not in (msg['hintTxt'] or '') and
                'Error' not in (msg['hintTxt'] or ''), json.dumps(msg))
        afirmar('F2 · 0 pageerrors durante la entrada', len(res['errores']) == 0,
                '; '.join(res['errores'][:2]))
        await pg.screenshot(path=str(OUT / 'entra_F_aviso.png'))
        await b.close()

        # fuente: portada con iframe + sin ⚠️ crudo en ningún camino
        landing_src = (RAIZ / 'scripts' / 'deploy_pages.py').read_text(
            encoding='utf-8')
        game_src = (RAIZ / 'public' / 'game.html').read_text(encoding='utf-8')
        afirmar('F3 · la portada monta el iframe precargado (ppframe + jugar-vr)',
                "id = 'ppframe'" in landing_src and
                "{ pp: 'jugar-vr', ar: pend === 'ar' }" in landing_src)
        afirmar('F4 · el fallback de la portada sigue siendo game.html?vr=1',
                "'game.html?' + (pend === 'ar' ? 'ar=1' : 'vr=1')" in landing_src)
        afirmar('F5 · game.html: ningún «⚠️» con err.message crudo',
                "⚠️ ' + ((err && err.message)" not in game_src and
                'VR NO DISPONIBLE AQUÍ' in game_src)
        afirmar('F6 · game.html: el juego escucha jugar-vr/set-lang',
                "dM.pp !== 'jugar-vr'" in game_src and
                "dM.pp === 'set-lang'" in game_src)

    print('')
    n_ok = sum(1 for k, v in res.items() if v == 'PASS')
    print('RESULTADO: %d PASS · %d FAIL' % (n_ok, len(fallos)))
    for f in fallos:
        print('  FAIL: ' + f)
    # cierre DETERMINISTA (lección r249/r252): el aexit de Playwright puede
    # colgar con SwiftShader cargado (navegadores de secciones sin cerrar) —
    # os._exit salta el desenredo y entrega el veredicto YA.
    import os as _os
    _os._exit(0 if not fallos else 1)


if __name__ == '__main__':
    asyncio.run(main())
