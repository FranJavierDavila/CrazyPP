#!/usr/bin/env python3
"""FIN-MÁQUINA · sonda del CAMINO REAL del fin de partida contra la CPU.

A diferencia de probe_fin1_r190.py (que abría el panel a mano con
_finAbre), esta sonda JUEGA un partido real contra la máquina:
  1 · arranque como la revancha por gatillo (rules.startMatch + resetToss)
  2 · juego 1 para la CPU vía applyPoint (rama bestOf>1 del árbitro)
  3 · juego 2 para la CPU → serieAcabada → state 'over' + intent game-over
  4 · c12: startFanfare → _finPend t=2.6 → _finVigila → _finAbre
  5 · panel finpartido con los 3 rects (fin:est · fin:menu · fin:sig)
  6 · click REAL en ESTADÍSTICAS → cartela · VOLVER → panel · SIGUIENTE
Cronología muestreada cada 400 ms (state · _finPend · menuPage · banner).
Salidas: scripts/probe_out/finmaq_*.png + resumen PASS/FAIL."""
import asyncio
import base64
import http.server
import socketserver
import threading
import functools
import sys
from pathlib import Path
from PIL import Image

RAIZ = Path(__file__).resolve().parent.parent   # el REPO vivo (antes: fósil /home/z/my-project — servía 404 y la sonda no arrancaba)
SAL = RAIZ / 'scripts' / 'probe_out'
SAL.mkdir(exist_ok=True)
PUERTO = 3018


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
    for _ in range(30):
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
        pg.on('pageerror', lambda e: res['errores'].append(str(e)[:220]))
        await pg.add_init_script("localStorage.setItem('pp_lang','es');"
            "localStorage.setItem('pp_perfil_v1','{\"pais\":\"ES\"}');"
            "localStorage.setItem('pp_player_name','Javier');")
        await pg.goto(f'http://127.0.0.1:{PUERTO}/game.html',
                      wait_until='domcontentloaded')
        await pg.wait_for_function(
            '() => window.__PP_GAME && window.__PP_VERSION', timeout=60000)
        await pg.wait_for_timeout(2000)
        ver = await pg.evaluate('() => window.__PP_VERSION')
        res['version'] = ver

        # ── 1 · arranque del partido máquina (camino de la revancha local:
        #        closeMenu + bestOf libre + startMatch + resetToss)
        r1 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          if (!g || !g.rules) return { ok: false, why: 'sin juego' };
          // sonda headless sin XR: el árbitro sólo corre con presenting ||
          // online || __pp2DPlay (c12:22778) — activamos el 2D de prueba
          window.__pp2DPlay = true;
          if (g.inHall) { try { g.exitHall(); } catch (e) { /* */ } }
          try { g.closeMenu(); } catch (e) { /* */ }
          g.mode = 'match';
          g.rules.mode = 'match';
          g.rules.startMatch('match');
          g.rules.bestOf = 3;              // mejor de 3 libre (como el dueño)
          g.resetToss();
          return { ok: true, state: g.rules.state,
                   bestOf: g.rules.bestOf, enHall: !!g.inHall,
                   online: !!(g.net && g.net.online) };
        }""")
        res['arranque'] = r1
        await pg.wait_for_timeout(1200)

        # ── 2 · JUEGO 1 para la CPU (a 11 con 10 ya en el marcador):
        #        applyPoint real del árbitro + pasos del árbitro con dt
        #        fijo (el RAF headless corre a ~0,25 fps con SwiftShader:
        #        el clamp de dt congela al árbitro del bucle — artefacto
        #        de la sonda; en la Quest corre a 72-90 Hz)
        PASOS = """() => {
          const g = window.__PP_GAME, n = 6, pasos = [];
          for (let i = 0; i < n; i++) {
            g.processIntents(g.rules.update(0.5));
            pasos.push(g.rules.state + '/' + (g.rules.gamesAi | 0) + '/' +
              (g.rules.gamesPlayer | 0));
          }
          return pasos;
        }"""
        r2 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g.rules.scorePlayer = 3; g.rules.scoreAi = 10;
          g.rules.applyPoint('ai', 'out');
          return { ok: true, state: g.rules.state,
                   sp: g.rules.scorePlayer, sa: g.rules.scoreAi };
        }""")
        res['juego1'] = r2
        await pg.wait_for_timeout(600)
        res['pasos1'] = await pg.evaluate(PASOS)

        # ── 3 · JUEGO 2 para la CPU → serieAcabada (2×2>3) → 'over' +
        #        intent game-over (la rama REAL que vio el dueño, SET 2/3)
        r3 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g.rules.scorePlayer = 3; g.rules.scoreAi = 10;
          g.rules.applyPoint('ai', 'out');
          return { ok: true, state: g.rules.state,
                   gp: g.rules.gamesPlayer, ga: g.rules.gamesAi };
        }""")
        res['juego2'] = r3
        await pg.wait_for_timeout(600)
        res['pasos2'] = await pg.evaluate(PASOS)

        # ── 4 · cronología del fin: state · _finPend · _finDado · página
        # (el dt del RAF headless viene clamped ~0,1 s/frame a ~0,25 fps:
        #  el aplazamiento 2,6 s tardaría ~1 min de wall — muestreo corto y
        #  aceleración después con el MISMO _finVigila a dt de máquina 90 Hz)
        cron = []
        for _ in range(8):                # 3,2 s a 400 ms
            await pg.wait_for_timeout(400)
            fila = await pg.evaluate("""() => {
              const g = window.__PP_GAME, r = g.rules;
              return { t: 0, state: r.state,
                pend: g._finPend ? Math.round(g._finPend.t * 10) / 10 : null,
                dado: !!g._finDado, page: g.menuPage || '',
                abierta: !!g.menuOpen,
                banner: !!(g.fanfareBanner && g.fanfareBanner.group.visible) };
            }""")
            cron.append(fila)
        res['cron'] = cron
        # aceleración honesta: el MISMO vigilante que corre cada frame,
        # conducido con dt de una máquina real (90 Hz: 6 × 0,5 s ≈ 3 s)
        res['acel'] = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          for (let i = 0; i < 6; i++) g._finVigila(0.5);
          return { pend: g._finPend ? Math.round(g._finPend.t * 10) / 10 : null,
            dado: !!g._finDado, page: g.menuPage || '',
            abierta: !!g.menuOpen,
            banner: !!(g.fanfareBanner && g.fanfareBanner.group.visible) };
        }""")
        await pg.wait_for_timeout(800)
        ultimo = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          return { state: g.rules.state, pend: g._finPend ? 'sí' : null,
            dado: !!g._finDado, page: g.menuPage || '',
            abierta: !!g.menuOpen };
        }""")
        res['final'] = ultimo

        # ── 5 · panel: página, rects de los 3 botones y captura
        r5 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const ids = (g.menuRects || []).map(r => r.id);
          return { page: g.menuPage, abierta: !!g.menuOpen,
            vis: !!(g.menuGroup && g.menuGroup.visible),
            est: ids.includes('fin:est'), menu: ids.includes('fin:menu'),
            sig: ids.includes('fin:sig'), volver: ids.includes('fin:volver'),
            hold: !!g.rules._finHold,
            datos: g._finDatos ? { win: g._finDatos.win,
              sp: g._finDatos.sp, sa: g._finDatos.sa,
              mon: g._finDatos.mon, xp: g._finDatos.xp,
              rNombre: g._finDatos.rNombre } : null };
        }""")
        res['panel'] = r5
        await pg.screenshot(path=str(SAL / 'finmaq_panel.png'))
        b64 = await pg.evaluate(
            "() => window.__PP_GAME.menuCanvas.toDataURL('image/png')")
        (SAL / 'finmaq_canvas.png').write_bytes(
            base64.b64decode(b64.split(',', 1)[1]))
        im = Image.open(SAL / 'finmaq_canvas.png')
        im.thumbnail((1400, 1400))
        im.save(SAL / 'finmaq_canvas_mini.png')

        # ── 6 · ESTADÍSTICAS (click real) → cartela; VOLVER → panel;
        #        SIGUIENTE JUEGO → partido nuevo
        r6 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const idx = g.menuRects.findIndex(r => r.id === 'fin:est');
          if (idx < 0) return { ok: false, why: 'sin rect fin:est' };
          g.menuClick(idx);
          return { ok: true, cartela: !!g._finStatsAb };
        }""")
        res['stats'] = r6
        await pg.wait_for_timeout(600)
        await pg.screenshot(path=str(SAL / 'finmaq_stats.png'))
        r7 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const idx = g.menuRects.findIndex(r => r.id === 'fin:volver');
          if (idx < 0) return { ok: false, why: 'sin rect fin:volver' };
          g.menuClick(idx);
          return { ok: true, cartela: !!g._finStatsAb, page: g.menuPage };
        }""")
        res['volver'] = r7
        r8 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const idx = g.menuRects.findIndex(r => r.id === 'fin:sig');
          if (idx < 0) return { ok: false, why: 'sin rect fin:sig' };
          g.menuClick(idx);
          return { ok: true };
        }""")
        res['siguiente'] = r8
        await pg.wait_for_timeout(1200)
        r9 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          return { state: g.rules.state, page: g.menuPage || '',
                   abierta: !!g.menuOpen, dado: !!g._finDado,
                   pend: !!g._finPend };
        }""")
        res['tras_siguiente'] = r9
        await pg.screenshot(path=str(SAL / 'finmaq_siguiente.png'))
        await b.close()

    # ── resumen
    ok = True
    for k, v in res.items():
        if k == 'errores':
            ok = ok and len(v) == 0
            print(f'  {k}: {len(v)} pageerror(es)', v[:3])
        elif k == 'cron':
            print('  cron:', v)
        elif isinstance(v, dict) and v.get('ok') is False:
            ok = False
            print(f'  ✗ {k}: {v}')
        else:
            print(f'  · {k}: {v}')
    fin = res.get('final', {})
    if not (fin.get('page') == 'finpartido' and fin.get('abierta')):
        ok = False
        print('  ✗ la página finpartido NO abrió por el camino real')
    pan = res.get('panel', {})
    if not (pan.get('est') and pan.get('menu') and pan.get('sig')):
        ok = False
        print('  ✗ faltan rects de botones en el panel')
    if not pan.get('vis'):
        ok = False
        print('  ✗ el mesh del panel NO es visible en la escena (panel fantasma)')
    ts = res.get('tras_siguiente', {})
    if not (ts.get('state') in ('serve', 'rally') and not ts.get('abierta')
            and not ts.get('dado')):
        ok = False
        print('  ✗ SIGUIENTE JUEGO no arrancó un partido nuevo limpio', ts)
    print('PROBE FIN-MÁQUINA:', 'PASS' if ok else 'FAIL')
    return 0 if ok else 1


sys.exit(asyncio.run(main()))
