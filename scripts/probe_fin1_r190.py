#!/usr/bin/env python3
"""FIN1 · probe visual del panel de fin de partida — FASE 208 · FIN4.
Arranca el juego en vivo (SwiftShader), fuerza el fin de partido y abre
el panel por su camino REAL (_finAbre), que ahora vive SOBRE EL BANNER
(sin arco, sin cartelas negras), luego:
  1 · banner en modo PANEL con rects fin:est/fin:menu/fin:sig (y SIN menú)
      · victoria ES · 2 · cartela de estadísticas SOBRE el banner (click
      REAL finBannerClick) · 3 · pala roja volver → panel de nuevo ·
      4 · derrota ES · 5 · victoria EN (recarga pp_lang=en).
Salidas: scripts/probe_out/fin1_*.png + resumen PASS/FAIL."""
import asyncio
import base64
import http.server
import socketserver
import threading
import functools
import sys
from pathlib import Path
from PIL import Image

RAIZ = Path('/home/z/my-project')
SAL = RAIZ / 'scripts' / 'probe_out'
SAL.mkdir(exist_ok=True)
PUERTO = 3017


def sirve():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler,
                                directory=str(RAIZ / 'public'))
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(('127.0.0.1', PUERTO), handler) as httpd:
        httpd.serve_forever()


async def main():
    hilo = threading.Thread(target=sirve, daemon=True)
    hilo.start()
    import time as _t
    for _ in range(30):                       # espera a que el puerto abra
        try:
            import socket as _s
            _s.create_connection(('127.0.0.1', PUERTO), 0.3).close()
            break
        except OSError:
            _t.sleep(0.2)
    from playwright.async_api import async_playwright
    res = {'errores': []}
    async with async_playwright() as p:
        b = await p.chromium.launch(args=[
            '--enable-unsafe-swiftshader',
            '--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width': 1280, 'height': 800})
        pg.on('pageerror', lambda e: res['errores'].append(str(e)[:200]))
        # el default del headless es EN — fuerzo ES en la 1.ª carga
        # (+ perfil con país ES y NOMBRE: las fichas de la cartela pintan
        # su bandera y su nombre — mockups fase 199)
        await pg.add_init_script("localStorage.setItem('pp_lang','es');"
            "localStorage.setItem('pp_perfil_v1','{\"pais\":\"ES\"}');"
            "localStorage.setItem('pp_player_name','Xavier');")
        await pg.goto(f'http://127.0.0.1:{PUERTO}/game.html',
                      wait_until='domcontentloaded')
        await pg.wait_for_function(
            '() => window.__PP_GAME && window.__PP_VERSION', timeout=60000)
        await pg.wait_for_timeout(2000)

        # ── 1 · fin de partido forzado + panel REAL (camino _finAbre):
        #      el BANNER es el panel — modo 'panel', 3 rects, ARCO CERRADO
        r1 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          if (!g || !g.rules || !g.stats) return { ok: false, why: 'sin juego' };
          if (!g._finA && typeof g._finInit === 'function') g._finInit();
          g.rules.scorePlayer = 3; g.rules.scoreAi = 1;
          g.rules.gamesPlayer = 3; g.rules.gamesAi = 1; g.rules.bestOf = 3;
          if (g.inHall) { try { g.exitHall(); } catch (e) { /* */ } }
          g._finAbre(true, { mon: 250, xp: 75 });
          // FIN2 · poke VISUAL (solo sonda): nombre/peers del mockup del
          // dueño — bandera GB del rival simulando un peer P2P con país
          if (g._finDatos) { g._finDatos.rNombre = 'Rival';
            g._finDatos.rPais = 'GB'; }
          const fb = g.fanfareBanner;
          return { ok: true,
            modo: fb.mode, vis: !!fb.group.visible,
            abierta: !!g.menuOpen, grupoMenu: !!(g.menuGroup &&
              g.menuGroup.visible),
            ids: fb.rects.map(r => r.id),
            hold: !!g.rules._finHold,
            dato: g._finDatos ? { win: g._finDatos.win,
              mon: g._finDatos.mon, xp: g._finDatos.xp,
              vmax: g._finDatos.vmax, seg: g._finDatos.seg }
              : null };
        }""")
        res['abre'] = r1
        await pg.wait_for_timeout(1600)   # llega el PNG/WebP del arte
        await pg.screenshot(path=str(SAL / 'fin1_panel_es.png'))

        # volcado del LIENZO DEL BANNER (1024², transparente)
        async def volca(nombre):
            b64 = await pg.evaluate(
                "() => window.__PP_GAME.fanfareBanner.canvas.toDataURL('image/png')")
            (SAL / nombre).write_bytes(base64.b64decode(b64.split(',', 1)[1]))
            im = Image.open(SAL / nombre)
            im.save(SAL / ('mini_' + nombre))
        await volca('fin1_canvas_es.png')

        # ── 2 · click REAL en ESTADÍSTICAS (finBannerClick) → la cartela
        #      se pinta SOBRE el banner (modo 'stats' + rect fin:volver);
        #      impactos de ejemplo para ver el mapa de calor
        r2 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g._finA.heat.length = 0;
          for (const [x, z] of [[0.3, -1.0], [0.42, -1.1], [0.25, -1.25],
            [-0.2, -2.2], [-0.32, -2.3], [0.5, -0.6], [0.1, -1.5],
            [-0.45, -1.9], [0.6, -0.9], [0.35, -2.5], [-0.1, -2.0]]) {
            g._finA.heat.push({ x, z });
          }
          g._finDatos.heat = g._finA.heat.slice();
          g.finBannerClick('fin:est', 0);
          const fb = g.fanfareBanner;
          return { ok: true, modo: fb.mode,
            volver: fb.rects.some(r => r.id === 'fin:volver'),
            abierta: !!g.menuOpen };
        }""")
        res['stats'] = r2
        await pg.wait_for_timeout(500)
        await pg.screenshot(path=str(SAL / 'fin1_stats_es.png'))
        await volca('fin1_canvas_stats.png')

        # ── 3 · pala roja VOLVER → vuelve el panel de victoria/derrota
        r3 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g.finBannerClick('fin:volver', 0);
          const fb = g.fanfareBanner;
          return { ok: true, modo: fb.mode,
            ids: fb.rects.map(r => r.id) };
        }""")
        res['volver'] = r3
        await pg.wait_for_timeout(400)
        await pg.screenshot(path=str(SAL / 'fin1_panel_de_vuelta.png'))

        # ── 4 · derrota ES (mismo flujo de datos, otro arte)
        r4 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g._finCierra(true); g._finDado = false;
          g._finAbre(false, { mon: 12, xp: 18 });
          if (g._finDatos) { g._finDatos.rNombre = 'Rival';
            g._finDatos.rPais = 'GB'; }
          return { ok: true, win: g._finDatos && g._finDatos.win,
            modo: g.fanfareBanner.mode };
        }""")
        res['derrota'] = r4
        await pg.wait_for_timeout(1600)
        await pg.screenshot(path=str(SAL / 'fin1_panel_derrota_es.png'))
        await volca('fin1_canvas_derrota.png')

        # ── 5 · victoria EN (idioma): setLang no es global en el build —
        # la preferencia vive en localStorage ('pp_lang'): recarga EN
        await pg.add_init_script("localStorage.setItem('pp_lang','en');")
        await pg.reload(wait_until='domcontentloaded')
        await pg.wait_for_function(
            '() => window.__PP_GAME && window.__PP_VERSION', timeout=60000)
        await pg.wait_for_timeout(2000)
        r5 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          if (!g._finA && typeof g._finInit === 'function') g._finInit();
          g.rules.scorePlayer = 3; g.rules.scoreAi = 1;
          g._finAbre(true, { mon: 250, xp: 75 });
          if (g._finDatos) { g._finDatos.rNombre = 'Rival';
            g._finDatos.rPais = 'GB'; }
          return { ok: true, modo: g.fanfareBanner.mode,
            sig: g.fanfareBanner.rects.some(r => r.id === 'fin:sig') };
        }""")
        res['ingles'] = r5
        await pg.wait_for_timeout(1800)
        await pg.screenshot(path=str(SAL / 'fin1_panel_en.png'))
        await pg.add_init_script("localStorage.setItem('pp_lang','es');")
        await volca('fin1_canvas_en.png')

        # ── 6 · los tres rects viven en el BANNER y el hold está armado
        r6 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const ids = g.fanfareBanner.rects.map(r => r.id);
          return { est: ids.includes('fin:est'), menu: ids.includes('fin:menu'),
            sig: ids.includes('fin:sig'), hold: !!g.rules._finHold,
            modo: g.fanfareBanner.mode,
            lang: (typeof TLang === 'function') ? TLang() : null };
        }""")
        res['rects'] = r6
        await b.close()

    # ── resumen
    ok = True
    for k, v in res.items():
        if k == 'errores':
            ok = ok and len(v) == 0
            print(f'  {k}: {len(v)} pageerror(es)', v[:2])
        elif isinstance(v, dict) and v.get('ok') is False:
            ok = False
            print(f'  ✗ {k}: {v}')
        else:
            print(f'  · {k}: {v}')
    ab = res['abre']
    if not (ab.get('modo') == 'panel' and ab.get('vis')):
        ok = False
        print('  ✗ el banner no abrió en modo panel visible')
    if ab.get('abierta') or ab.get('grupoMenu'):
        ok = False
        print('  ✗ el ARCO del menú se abrió (cartelas negras) — FIN4 lo prohíbe')
    ids = ab.get('ids') or []
    if not all(x in ids for x in ('fin:est', 'fin:menu', 'fin:sig')):
        ok = False
        print('  ✗ faltan rects de botones sobre el banner', ids)
    st = res['stats']
    if not (st.get('modo') == 'stats' and st.get('volver')):
        ok = False
        print('  ✗ ESTADÍSTICAS no pintó la cartela sobre el banner')
    if res['volver'].get('modo') != 'panel':
        ok = False
        print('  ✗ VOLVER no devolvió el panel')
    print('PROBE FIN1:', 'PASS' if ok else 'FAIL')
    return 0 if ok else 1


sys.exit(asyncio.run(main()))
