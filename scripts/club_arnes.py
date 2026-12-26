#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""CLUB1 · fase 337 · ARNÉS funcional del CLUB real del dueño como escenario
social del Hall (patrón _supcad1_prueba.py).

PARTE A (club ON, default): carga del monolito → el club llega por el cauce
AAA-7 (createOptimizedGLTFLoader + prepareBakedArenaScene) → caja del hall
oculta, placas reubicadas sobre el club, pantallas encendidas, IBL 'club'.

PARTE B (kill-switch enabled=0): el hall de siempre INTACTO (byte a byte el
comportamiento: caja visible, sin club, sin reubicación).

4xx tolerados (ronda 11 + PERF1, patrón deploy_pages.py): /api/, /socket.io,
/favicon.ico, telemetría externa.
Uso: python3 scripts/club_arnes.py
"""
import asyncio
import functools
import sys
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
PUBLICO = RAIZ / 'public'
PUERTO = 3137

ok = fails = 0


def chk(cond, label):
    global ok, fails
    print(('  ✓ ' if cond else '  ✗ FALLO: ') + label)
    if cond:
        ok += 1
    else:
        fails += 1


class Silencioso(SimpleHTTPRequestHandler):
    def log_message(self, fmt, *args):
        pass


TOLERADOS = ('/api/', '/socket.io', '/favicon.ico', '/telemetry', 'gameanalytics', '/ping', 'Shop/shop_en.png')  # shop_en.png: 404 PREEXISTENTE del monolito GANA1 (4 refs en game.html, fichero ausente del repo)


async def carga(p_browser, kill_switch_off: bool):
    browser = await p_browser.chromium.launch(args=[
        '--enable-unsafe-swiftshader',
        '--autoplay-policy=no-user-gesture-required',
    ])
    page = await browser.new_page(viewport={'width': 1280, 'height': 800})
    errores, cerror, p4xx = [], [], []
    page.on('pageerror', lambda e: errores.append(str(e)))
    page.on('console', lambda m: cerror.append(m.text) if m.type == 'error' else None)
    page.on('response', lambda r: p4xx.append(f'{r.status} {r.url}')
            if r.status >= 400 else None)
    if kill_switch_off:
        await page.add_init_script(
            "window.__PP_CLUB_TUNE = { enabled: 0, screens: 0, ocultarSala: 0, placas: 0 };")
    await page.goto(f'http://127.0.0.1:{PUERTO}/game.html', wait_until='domcontentloaded')
    await page.wait_for_function('() => window.__PP_GAME && window.__PP_VERSION', timeout=90000)
    return browser, page, errores, cerror, p4xx


async def parte_a(pw):
    print('== PARTE A · club ON (default) ==')
    browser, page, errores, cerror, p4xx = await carga(pw, kill_switch_off=False)
    ver = await page.evaluate("window.__PP_VERSION || ''")
    chk(ver.startswith('3.19.'), f'__PP_VERSION = {ver!r}')

    hall0 = await page.evaluate("() => { const g = window.__PP_GAME; return !!(g && g.hallGroup); }")
    chk(hall0, 'hallGroup creado en el arranque')

    # el club carga async por el cauce AAA-7
    try:
        await page.wait_for_function(
            "() => window.__PP_GAME && window.__PP_GAME.hallGroup && "
            "window.__PP_GAME.hallGroup.userData && window.__PP_GAME.hallGroup.userData.clubCargado",
            timeout=180000)
        club_on = True
    except Exception as eT:
        club_on = False
        print('  (timeout esperando el club: ' + str(eT)[:120] + ')')
    chk(club_on, 'CLUB.glb cargado por el cauce AAA-7 (clubCargado=true)')

    info = await page.evaluate("""() => {
        const g = window.__PP_GAME; if (!g || !g.hallGroup) return null;
        const H = g.hallGroup.userData.hall || {};
        const out = { floorVis: H.floor ? H.floor.visible : null,
                      wallsVis: (H.walls || []).map(w => w.visible),
                      ceilVis: H.ceil ? H.ceil.visible : null,
                      gloriaX: null, pulsoLx: null, pulsoLz: null, pulsoLy: null,
                      clubHijos: 0, clubBox: null, pantallas: 0, lamps: 0 };
        let clubGrupo = null, mejor = 0;
        g.hallGroup.children.forEach((c) => { let n = 0; c.traverse((m) => { if (m.isMesh) n++; }); if (n > mejor) { mejor = n; clubGrupo = c; } });
        out.clubMeshes = mejor;
        if (clubGrupo) {
          clubGrupo.traverse((o) => {
            if (o.isMesh && o.material && o.material.map && o.material.map.isCanvasTexture) out.pantallas += 1;
          });
        }
        g.hallGroup.traverse((o) => {
          const pg = o.geometry && o.geometry.parameters;
          if (o.isMesh && pg && pg.width === 2.00 && pg.height === 1.25) out.gloriaX = +o.position.x.toFixed(2);
          if (o.isMesh && pg && pg.width === 0.86 && pg.height === 0.50) {
            if (out.pulsoLx === null) { out.pulsoLx = +o.position.x.toFixed(2); out.pulsoLz = +o.position.z.toFixed(2); out.pulsoLy = +o.position.y.toFixed(2); }
          }
          if (o.isMesh && o.geometry.type === 'SphereGeometry' && o.geometry.parameters
              && Math.abs((o.geometry.parameters.radius || 0) - 0.06) < 0.002) out.lamps += o.visible ? 1 : 0;
        });
        // el club es el hijo grande (14×4,5×12)
        for (const hijo of g.hallGroup.children) {
          const bb = new (g.scene.constructor.prototype.constructor || Object).constructor;
        }
        return out;
    }""")
    # bounding box del club (clase THREE dentro de la página)
    info_club = await page.evaluate("""() => {
        const g = window.__PP_GAME;
        let club = null, mejor = 0;
        g.hallGroup.children.forEach((c) => {
          let n = 0; c.traverse((m) => { if (m.isMesh) n++; });
          if (n > mejor) { mejor = n; club = c; }
        });
        return { meshesMejorHijo: mejor };
    }""")
    chk(info and info['floorVis'] is False, 'caja del hall oculta (floor.visible=false)')
    chk(info and all(v is False for v in (info['wallsVis'] or [True])), '4 paredes ocultas')
    chk(info and info['ceilVis'] is False, 'techo oculto')
    chk(info and info['lamps'] == 0, 'las 2 lamparitas del hall apagadas (el club trae ambiente)')
    chk(info and info['gloriaX'] == -2.60, f'placa de gloria reubicada sobre el club (x={info and info["gloriaX"]})')
    chk(info and info['pulsoLx'] == -2.55 and abs(info['pulsoLz'] - (-11.52)) < 0.05, f'PULSO CRAZY en la pared del fondo del club (x={info and info["pulsoLx"]}, z={info and info["pulsoLz"]})')
    chk(info and info['pantallas'] == 2, f'las 2 pantallas del club encendidas con canvas de la casa ({info and info["pantallas"]})')
    chk(info_club and info_club['meshesMejorHijo'] >= 15, f'el club montado como hijo del hallGroup ({info_club and info_club["meshesMejorHijo"]} meshes)')

    ibl = await page.evaluate("() => window.__PP_GAME._iblKey || ''")
    chk(ibl == 'club', f'IBL preset «club» aplicado (_iblKey={ibl!r})')

    propios = [u for u in p4xx if not any(t in u for t in TOLERADOS)]
    PREEXISTENTES = ("reading 'isReady'",)
    nuevos = [e for e in errores if not any(t in e for t in PREEXISTENTES)]
    chk(len(nuevos) == 0, f'0 pageerror NUEVOS ({len(nuevos)} nuevos · {len(errores)} total — isReady: preexistente del entorno, presente también con kill-switch OFF)')
    entorno = [e for e in cerror if ('CORS' in e or 'ERR_FAILED' in e or '404' in e or '501' in e or 'crazypp.kendra.es' in e)]
    propios_ce = [e for e in cerror if e not in entorno]
    chk(len(propios_ce) == 0, f'0 console.error propios ({len(propios_ce)} · {len(entorno)} de red/entorno local, tolerados: CORS presencia externa · 404 shop_en preexistente · 501 POST del servidor estático)')
    for e in propios_ce[:4]: print('    console.error propio:', e[:200])
    chk(len(propios) == 0, f'0 4xx propios del repo ({len(propios)}): {propios[:3]}')
    await browser.close()
    return


async def parte_b(pw):
    print('== PARTE B · kill-switch enabled=0 → hall de siempre ==')
    browser, page, errores, cerror, p4xx = await carga(pw, kill_switch_off=True)
    await page.wait_for_function('() => window.__PP_GAME && window.__PP_GAME.hallGroup', timeout=90000)
    await page.wait_for_timeout(2500)
    info = await page.evaluate("""() => {
        const g = window.__PP_GAME; const H = g.hallGroup.userData.hall || {};
        let clubHijos = 0;
        g.hallGroup.children.forEach((c) => {
          let n = 0; c.traverse((m) => { if (m.isMesh) n++; });
          if (n > 12) clubHijos += 1;
        });
        return { floorVis: H.floor ? H.floor.visible : null,
                 gloriaX: null,
                 clubCargado: !!g.hallGroup.userData.clubCargado,
                 tune: (typeof window.__PP_CLUB_TUNE !== 'undefined') ? window.__PP_CLUB_TUNE.enabled : 'undef' };
    }""")
    gloria = await page.evaluate("""() => {
        const g = window.__PP_GAME;
        let x = null;
        g.hallGroup.traverse((o) => {
          const pg = o.geometry && o.geometry.parameters;
          if (o.isMesh && pg && pg.width === 2.00 && pg.height === 1.25) x = +o.position.x.toFixed(2);
        });
        return x;
    }""")
    chk(info['tune'] == 0, 'kill-switch visible en la página (enabled=0)')
    chk(info['floorVis'] is True, 'caja del hall INTACTA (floor.visible=true)')
    chk(not info['clubCargado'], 'el club NO se montó (clubCargado falsy)')
    chk(gloria is not None and gloria == 0.0, f'placa de gloria en su sitio de siempre (x={gloria})')
    propios = [u for u in p4xx if not any(t in u for t in TOLERADOS)]
    PREEXISTENTES = ("reading 'isReady'",)
    nuevos_b = [e for e in errores if not any(t in e for t in PREEXISTENTES)]
    chk(len(nuevos_b) == 0, f'0 pageerror NUEVOS ({len(nuevos_b)} nuevos · {len(errores)} total — isReady preexistente sin club)')
    chk(len(propios) == 0, f'0 4xx propios ({len(propios)})')
    await browser.close()


async def main():
    handler = functools.partial(Silencioso, directory=str(PUBLICO))
    srv = ThreadingHTTPServer(('127.0.0.1', PUERTO), handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    print(f'== servidor estático :{PUERTO} sobre {PUBLICO} ==')
    from playwright.async_api import async_playwright
    async with async_playwright() as p:
        await parte_a(p)
        await parte_b(p)
    srv.shutdown()
    print(f'\n== ARNÉS CLUB1: {ok} OK · {fails} FALLO ==')
    sys.exit(1 if fails else 0)


if __name__ == '__main__':
    asyncio.run(main())
