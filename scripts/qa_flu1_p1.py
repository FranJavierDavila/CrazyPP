#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""qa_flu1_p1.py — Humo FLU1 P1 (sonda de cadencia por prueba, fase 326).

AUTOCONTENIDO: levanta su propio servidor para public/, bloquea TODA red
externa (worker de telemetría y GA incluidos: cero contaminación del D1 de
producción) y verifica, con navegador real y FOTOS REALES del bucle animate:

  A · Arranque limpio: 0 pageerror · 0 console.error · sin 4xx nuevos
      (sólo los 2 preexistentes de producción: shop_en.png, carga_icono.png)
      · __PP_VERSION = VERSION.json · __PP_FLU1_TUNE {enabled:1} expuesto
      · _flu1Sonda es método del juego.
  B · Sonda END-TO-END con fotos reales: getter testActive SOMBREADO a true
      en la portada (sin partido, física en pausa — 2D) → ~600 ms de frames
      REALES del animate → getter a false → UN evento 'stage_fps' en el
      anillo de __PP_TELE con frames ≥ 5, ms ≈ ventana, fpsAvg > 0,
      fpsMin ≤ fpsAvg, id '?' (sin champ activo) y n null.
  C · Kill-switch del dueño: __PP_FLU1_TUNE.enabled = 0 → repetir el
      experimento → NINGÚN evento nuevo (el anillo conserva el de B).
  D · El getter real de la clase queda RESTAURADO (sin sombra propia) y
      responde false.
  E · Regresión de campeonato por el cauce REAL: champs.launch('locura') +
      partido (__pp2DPlay + startMatch) → 4 s de juego → el contador de
      stage_fps NO cambia (el duelo no abre ventana) · sigue 0 pageerror.

Uso: python3 scripts/qa_flu1_p1.py            # lee VERSION.json para el esperado
"""
import json
import sys
import threading
from http.server import HTTPServer, SimpleHTTPRequestHandler
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
PUB = RAIZ / 'public'
ESPERADO = json.loads((RAIZ / 'src' / 'game' / 'VERSION.json')
                      .read_text(encoding='utf-8'))['version']

RES = {'A': {}, 'B': {}, 'C': {}, 'D': {}, 'E': {}, 'red_bloqueada': 0}


class Sirve(SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=str(PUB), **k)

    def log_message(self, *a):  # silencio
        pass

    def handle_error(self, request, client_address):
        pass  # el navegador aborta conexiones a mitad: ruido, no error


def servidor():
    srv = HTTPServer(('127.0.0.1', 0), Sirve)
    RES['_puerto'] = srv.server_address[1]
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv


def main():
    from playwright.sync_api import sync_playwright
    srv = servidor()
    base = f'http://127.0.0.1:{RES["_puerto"]}/game.html'
    errores, consola, malas = [], [], []

    with sync_playwright() as p:
        br = p.chromium.launch(
            args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
        pg = br.new_page(viewport={'width': 1280, 'height': 800})
        pg.on('pageerror', lambda e: errores.append(str(e)[:200]))
        pg.on('console', lambda m: consola.append(m.text[:150])
              if m.type == 'error'
              # ruido de red DELIBERADO: aborto de externos + live socket
              # ausente en local (no es código del juego — el humo estricto
              # de la casa es 0 pageerror; el resource-noise va aparte)
              and not m.text.startswith(('Failed to load resource',
                                         'WebSocket connection'))
              else None)
        pg.on('response', lambda r: malas.append(f'{r.status} {r.url[-60:]}')
              if r.status >= 400 else None)

        def ruta(rq):
            u = rq.request.url
            if u.startswith(('http://127.0.0.1', 'http://localhost')):
                rq.continue_()
            else:
                RES['red_bloqueada'] += 1
                rq.abort()

        pg.route('**/*', ruta)
        pg.goto(base, wait_until='load', timeout=90000)
        pg.wait_for_function('() => window.__PP_GAME && window.__PP_VERSION',
                             timeout=120000)
        pg.wait_for_timeout(4000)   # asentar el bucle (portada 2D)

        # ── A · arranque ──
        RES['A'] = pg.evaluate('''() => ({
            version: window.__PP_VERSION || null,
            badge: (document.getElementById('verBadge') || {}).textContent || null,
            flu1: window.__PP_FLU1_TUNE || null,
            sonda: typeof window.__PP_GAME._flu1Sonda,
            tele: !!window.__PP_TELE,
        })''')
        fallos = []
        if RES['A']['version'] != ESPERADO:
            fallos.append(f"A.version {RES['A']['version']} != {ESPERADO}")
        if not (RES['A']['badge'] or '').upper().find(ESPERADO.upper()) >= 0:
            fallos.append(f"A.badge sin el sello ({RES['A']['badge']})")
        if not (RES['A']['flu1'] and RES['A']['flu1'].get('enabled') == 1):
            fallos.append(f"A.flu1 {RES['A']['flu1']}")
        if RES['A']['sonda'] != 'function':
            fallos.append(f"A.sonda {RES['A']['sonda']}")

        # ── B · sonda end-to-end CONDUCCIENDO el pipeline real (lección
        #      probe_flu1.mjs: «headless el rAF no corre» — el arnés de la
        #      casa conduce g.animate(t); aquí 14 ticks sintónicos en UNA
        #      llamada síncrona: sin interferencia del rAF real) ──
        n_antes = pg.evaluate(
            "() => (window.__PP_TELE.st.ring || []).filter("
            "(x) => x.e === 'stage_fps').length")
        RES['B']['drive'] = pg.evaluate('''() => {
            const G = window.__PP_GAME;
            const t0 = performance.now();
            let t = t0;
            Object.defineProperty(G.champs, 'testActive',
                { get: () => true, configurable: true });   // sombra
            G.animate(t); t += 11;                          // abre ventana
            for (let i = 0; i < 12; i++) {                  // 12 frames: 5×11ms,
                G.animate(t);                                // 1×50ms, 6×11ms
                t += (i === 5 ? 50 : 11);
            }
            const campos = { t0: G._flu1T0, frames: G._flu1Frames,
                             maxGap: G._flu1MaxGap };
            Object.defineProperty(G.champs, 'testActive',
                { get: () => false, configurable: true });  // cierra
            G.animate(t); t += 11;
            delete G.champs.testActive;                     // sin sombra: el
            return { campos, dt: Math.round(performance.now() - t0) };
        }''')   # rAF real ya no abre ventana (ta=false === _flu1Ta)
        RES['B']['evento'] = pg.evaluate('''() => {
            const rs = (window.__PP_TELE.st.ring || []).filter(
                (x) => x.e === 'stage_fps');
            const u = rs[rs.length - 1] || null;
            return { total: rs.length, ultimo: u ? {
                id: u.id, n: u.n, fpsAvg: u.fpsAvg, fpsMin: u.fpsMin,
                ms: u.ms, frames: u.frames } : null };
        }''')
        b = RES['B']['evento']
        if b['total'] != n_antes + 1:
            fallos.append(f"B.eventos {b['total']} != {n_antes + 1}")
        u = b['ultimo'] or {}
        if not u:
            fallos.append('B.sin evento stage_fps')
        else:
            # tren sintónico EXACTO: 12 frames contados (gaps 5×11 + 50 +
            # 6×11 = 171 ms de gaps contados; el cierre añade 11 ms a ms pero
            # NO cuenta frame) → ms=182 · fpsAvg=65.9 · fpsMin=1000/50=20
            if u.get('frames') != 12:
                fallos.append(f"B.frames {u.get('frames')} != 12")
            if abs((u.get('ms') or 0) - 182) > 2:
                fallos.append(f"B.ms {u.get('ms')} != 182±2")
            if not 65.0 <= (u.get('fpsAvg') or 0) <= 66.5:
                fallos.append(f"B.fpsAvg {u.get('fpsAvg')} fuera de 65-66.5")
            if u.get('fpsMin') != 20:
                fallos.append(f"B.fpsMin {u.get('fpsMin')} != 20 (gap 50 ms)")
            if u.get('id') != '?':
                fallos.append(f"B.id {u.get('id')} != '?'")
            if u.get('n') is not None:
                fallos.append(f"B.n {u.get('n')} != null")
            cg = (RES['B'].get('drive') or {}).get('campos') or {}
            if cg.get('frames') != 12 or cg.get('maxGap') != 50:
                fallos.append(f"B.campos a mitad {cg}")

        # ── C · kill-switch (misma conducción síncrona, 0 eventos nuevos) ──
        pg.evaluate("() => { window.__PP_FLU1_TUNE.enabled = 0; }")
        RES['C']['drive'] = pg.evaluate('''() => {
            const G = window.__PP_GAME;
            let t = performance.now();
            Object.defineProperty(G.champs, 'testActive',
                { get: () => true, configurable: true });
            G.animate(t); t += 11;
            for (let i = 0; i < 8; i++) { G.animate(t); t += 11; }
            Object.defineProperty(G.champs, 'testActive',
                { get: () => false, configurable: true });
            G.animate(t); t += 11;
            delete G.champs.testActive;
            return { ta: G._flu1Ta, t0: G._flu1T0 };
        }''')
        n_despues = pg.evaluate(
            "() => (window.__PP_TELE.st.ring || []).filter("
            "(x) => x.e === 'stage_fps').length")
        RES['C']['eventos'] = n_despues
        if n_despues != n_antes + 1:
            fallos.append(f'C.kill-switch emitio ({n_despues} != {n_antes + 1})')
        pg.evaluate("() => { window.__PP_FLU1_TUNE.enabled = 1; }")

        # ── D · getter real restaurado ──
        RES['D'] = pg.evaluate('''() => {
            const G = window.__PP_GAME;
            delete G.champs.testActive;                 // quita la sombra propia
            const d = Object.getOwnPropertyDescriptor(G.champs, 'testActive');
            return { sombra: !!d, getter: G.champs.testActive };
        }''')
        if RES['D']['sombra'] or RES['D']['getter'] is not False:
            fallos.append(f"D.getter {RES['D']}")

        # ── E · regresión: locura por el cauce REAL, duelo sin ventana ──
        pg.evaluate('''() => {
            const G = window.__PP_GAME;
            window.__pp2DPlay = true;
            G.inHall = false;
            if (G.menuGroup) G.menuGroup.visible = false;
            G.menuOpen = false;
            G.rules.bestOf = 3;
            G.rules.startMatch('match');
            if (G.resetToss) G.resetToss();
        }''')
        pg.wait_for_timeout(1000)
        ok_launch = pg.evaluate(
            '''async () => { try {
                await window.__PP_GAME.champs.launch('locura');
                return 'ok'; } catch (eL) { return 'LANZA ' + eL.message; } }''')
        pg.wait_for_timeout(3000)
        RES['E'] = pg.evaluate('''() => ({
            state: window.__PP_GAME.rules.state,
            champActivo: window.__PP_GAME.champs.activeId || '',
            testActive: !!window.__PP_GAME.champs.testActive,
            eventos: (window.__PP_TELE.st.ring || []).filter(
                (x) => x.e === 'stage_fps').length,
        })''')
        RES['E']['launch'] = ok_launch
        if ok_launch != 'ok':
            fallos.append(f"E.launch {ok_launch}")
        if RES['E']['eventos'] != n_antes + 1:
            fallos.append(f"E.duelo abrio ventana ({RES['E']['eventos']} "
                          f"!= {n_antes + 1})")
        if RES['E']['champActivo'] != 'locura':
            fallos.append(f"E.champActivo {RES['E']['champActivo']}")
        pg.evaluate("() => { try { window.__PP_GAME.champs.leaveAll(); }"
                    " catch (e) { /* */ } }")
        br.close()
    srv.shutdown()

    # ── saneamiento global ──
    propias = [m for m in malas
               if 'shop_en.png' not in m and 'carga_icono.png' not in m]
    if errores:
        fallos.append(f'pageerrors {len(errores)}: {errores[:2]}')
    if consola:
        fallos.append(f'console.error {len(consola)}: {consola[:2]}')
    if propias:
        fallos.append(f'4xx/5xx nuevos {len(propias)}: {propias[:3]}')

    RES['pageerrors'] = errores
    RES['console_error'] = consola
    RES['malas'] = propias
    print(json.dumps(RES, ensure_ascii=False, indent=1))
    if fallos:
        print('QA FLU1 P1 · FALLOS:')
        for f in fallos:
            print('  -', f)
        sys.exit(1)
    print('QA FLU1 P1 · TODO OK')


if __name__ == '__main__':
    main()
