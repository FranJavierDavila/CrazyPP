#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""GA1 · fase 260 · sonda del PUENTE GAMEANALYTICS (r127).

Arranca el juego REAL desde public/ (servidor local) con claves GA de
mentira (formato válido 32/40 hex) y con la red de api.gameanalytics.com
BLOQUEADA (sonda hermética: el SDK queda a la espera de init con sus tareas
retenidas — la cola de GAThreading no revienta la página). Afirma que:

  · el SDK vendado carga (window.GameAnalytics + enums) y el puente queda
    en estado 'on'
  · la superficie pública histórica de __PP_TELE sigue intacta (ev, flush,
    noteFrame, fpsAvg, resetFps, fpsLo, fpsHi, vrPing, partida, gaEco)
  · el mapeador (_ga) traduce el vocabulario del juego a la taxonomía GA:
    id crazypp:<cat>:<ev>[:<parte>], valor numérico y campos saneados
    (sin sobre v2.50, string ≤256, arrays JSON, booleanos 0/1)
  · resultado → design con valor w; freeze_report → ERROR GA con contexto;
    stage → progresión Start; boot_xr → design SIN valor
  · champ_rank va por el CANAL LEGADO (cola del worker, con pid) + espejo
    GA sin identidad
  · anillo de diagnóstico ≤40 y el opt-out pp_tele silencia todo
  · cero pageerrors con la red de GA bloqueada

Salidas: scripts/probe_out/ga1_resumen.txt + resumen PASS/FAIL.
"""
import asyncio
import functools
import http.server
import socketserver
import threading
from pathlib import Path

from playwright.async_api import async_playwright

RAIZ = Path(__file__).resolve().parent.parent
SAL = RAIZ / 'scripts' / 'probe_out'
SAL.mkdir(exist_ok=True)
PUERTO = 3121
KEY_F = 'a' * 32      # formato GA válido; la red de GA está bloqueada
SEC_F = 'b' * 40

OK, FALLOS = [], []


def chequea(nombre, cond, detalle=''):
    (OK if cond else FALLOS).append(
        nombre + ((' · ' + detalle) if (detalle and not cond) else ''))


def sirve():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler,
                                directory=str(RAIZ / 'public'))
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(('127.0.0.1', PUERTO), handler) as httpd:
        httpd.serve_forever()


async def aborta(route):
    await route.abort()


async def main():
    threading.Thread(target=sirve, daemon=True).start()
    async with async_playwright() as p:
        browser = await p.chromium.launch()
        ctx = await browser.new_context()
        # IIFE: add_init_script con string EVALÚA el código (no llama una
        # arrow suelta — la 1.ª ronda falló por eso)
        await ctx.add_init_script("""(() => {
          try {
            localStorage.setItem('pp_ga_key', '%s');
            localStorage.setItem('pp_ga_secret', '%s');
            localStorage.setItem('pp_pid', '0123456789abcdef');
          } catch (e) {}
        })();""" % (KEY_F, SEC_F))
        await ctx.route('**://api.gameanalytics.com/**', aborta)
        pg = await ctx.new_page()
        pageerrors = []
        pg.on('pageerror', lambda e: pageerrors.append(str(e)))
        await pg.goto('http://127.0.0.1:%d/game.html' % PUERTO,
                      wait_until='domcontentloaded', timeout=30000)
        juego = True
        try:
            await pg.wait_for_function('() => !!window.__PP_GAME',
                                       timeout=45000)
        except Exception:
            juego = False
        print('· juego arrancado:', juego)

        base = await pg.evaluate("""() => {
          const T = window.__PP_TELE;
          const IFACE = ['ev','flush','noteFrame','fpsAvg','resetFps',
                         'fpsLo','fpsHi','vrPing','partida','gaEco'];
          return {
            sdk: typeof window.GameAnalytics === 'function' &&
                 !!(window.gameanalytics &&
                    window.gameanalytics.EGAErrorSeverity),
            iface: !!T && IFACE.every((k) => typeof T[k] === 'function'),
            ga: T && T.st ? T.st.ga : '?',
            gaErr: T && T.st ? (T.st.gaErr || '') : '',
            cfgGa: !!(window.PP_GA && window.PP_GA.key !== undefined),
            version: window.__PP_VERSION || '?',
            juego: !!window.__PP_GAME,
          };
        }""")
        print('· base:', base)

        res = await pg.evaluate("""() => {
          const T = window.__PP_TELE;
          const GA = (window.gameanalytics &&
                      window.gameanalytics.GameAnalytics) ||
                     window.GameAnalytics;
          window.__GA1 = { design: [], errores: [], prog: [], eco: [] };
          const orig = { d: GA.addDesignEvent, e: GA.addErrorEvent,
                         p: GA.addProgressionEvent, r: GA.addResourceEvent };
          GA.addDesignEvent = function (id, val, campos) {
            window.__GA1.design.push({ id, val, campos });
            return orig.d.apply(GA, arguments); };
          GA.addErrorEvent = function (sev, msg, campos) {
            window.__GA1.errores.push({ sev, msg, campos });
            return orig.e.apply(GA, arguments); };
          GA.addProgressionEvent = function (st, p1, p2) {
            window.__GA1.prog.push({ st, p1, p2 });
            return orig.p.apply(GA, arguments); };
          GA.addResourceEvent = function (f, cur, amt, it, iid) {
            window.__GA1.eco.push({ cur, amt, iid });
            return orig.r.apply(GA, arguments); };

          // 1 · unidades del mapeador
          const g = T._ga;
          const u = {};
          u.parte_resultado = g.parte('resultado', { m: 'p2p' }) === 'p2p';
          u.parte_stage = g.parte('stage',
            { id: 'estacion_orbital', n: 3 }) === 'estacion_orbital:3';
          u.parte_sucio = g.idParte('¡Pa-tto!.') === 'patto';
          u.valor_vrend = g.valor('vr_end', { dur: 42 }) === 42;
          u.valor_faltante = g.valor('logro', { k: 'x' }) === null;
          const c = g.campos({ e: 'x', t: 1, v: 'y', sid: 's', pid: 'p',
            n: 'N', msg: 'z'.repeat(300), arr: [1, 2, 3], bien: 7,
            bandera: true });
          u.campos_sin_sobre = !('e' in c) && !('sid' in c) &&
            !('pid' in c) && !('v' in c) && !('n' in c);
          u.campos_corta = (c.msg || '').length === 256;
          u.campos_arr = typeof c.arr === 'string' && c.arr.length <= 256;
          u.campos_num = c.bien === 7 && c.bandera === 1;

          // 2 · resultado → design con valor w y modo en el id
          T.ev('resultado', { m: 'p2p', a: 11, b: 9, w: 1, bo: 3 });
          // 3 · freeze_report → ERROR GA con contexto
          T.ev('freeze_report', { gapo: 2410, estado: 'jugando', xr: true,
            enHall: false, menu: false, net: false,
            huecos: [17, 16, 1666, 1900] });
          // 4 · champ_rank → canal legado + espejo GA sin identidad
          T.ev('champ_rank', { champ: 'magia', acc: 'win', pts: 33 });
          // 5 · progresión: stage → Start
          T.ev('stage', { n: 2, id: 'oeste' });
          // 6 · economía GA
          T.gaEco('monedas', 25, 'reto');
          // 7 · boot_xr → design SIN valor
          T.ev('boot_xr', {});

          const qLen = T.st.q.length;
          const fila = T.st.q.find((x) => x.e === 'champ_rank') || {};
          for (let i = 0; i < 45; i++) T.ev('bola_guard', { k: 'r' + i });
          const ringCap = T.st.ring.length <= 40;
          const antes = T.st.ring.length;
          T.on = false;
          T.ev('page_close', { dur: 5 });
          const silencio = T.st.ring.length === antes;
          T.on = true;
          return { u, qLen, ringCap, silencio,
            qEvento: fila.e || null, champConPid: !!fila.pid,
            champSinNombre: !('n' in fila), ga1: window.__GA1 };
        }""")

        # --- afirmaciones Python ---
        chequea('SDK GA vendado + enums', base['sdk'])
        chequea('superficie __PP_TELE intacta', base['iface'])
        chequea("puente en estado 'on'", base['ga'] == 'on',
                'st.ga=' + str(base['ga']))
        chequea('juego arranca (__PP_GAME)', base['juego'] and juego)
        for k, v in res['u'].items():
            chequea('mapeador: ' + k, v)

        d = res['ga1']['design']
        e = res['ga1']['errores']
        pr = res['ga1']['prog']
        ec = res['ga1']['eco']

        def busca(lista, pred, nombre, detalle=''):
            chequea(nombre, any(pred(x) for x in lista), detalle)

        busca(d, (lambda x: x['id'] == 'crazypp:match:resultado:p2p' and
                  x['val'] == 1), 'design resultado:p2p con valor w=1',
              str(d[:3]))
        busca(d, (lambda x: x['id'] == 'crazypp:ciclo:boot_xr' and
                  x['val'] is None),
              'design boot_xr SIN valor', str(d[:3]))
        busca(d, (lambda x: x['id'] == 'crazypp:champ:champ_rank:magia'),
              'espejo GA de champ_rank (sin identidad por campos)',
              str(d[:3]))
        busca(d, (lambda x: (x['campos'] or {}).get('pts') == 33 and
                  'pid' not in (x['campos'] or {}) and
                  'sid' not in (x['campos'] or {})),
              'campos del espejo champ_rank sin pid/sid')
        busca(e, (lambda x: x['sev'] == 4 and
                  str(x['msg']).startswith('freeze jugando') and
                  (x['campos'] or {}).get('gapo') == 2410 and
                  'xr' in (x['campos'] or {})),
              'freeze_report → ERROR GA (sev Error, msg + campos)',
              str(e[:2]))
        busca(pr, (lambda x: x['st'] == 1 and x['p1'] == 'oeste' and
                   x['p2'] == 'etapa_2'),
              'stage → progresión Start (oeste/etapa_2)', str(pr[:3]))
        busca(ec, (lambda x: x['cur'] == 'monedas' and x['amt'] == 25 and
                   x['iid'] == 'reto'),
              'gaEco → resource Source monedas/reto', str(ec[:2]))

        chequea('champ_rank en cola LEGADO (worker)', res['qEvento'] ==
                'champ_rank' and res['qLen'] >= 1,
                'q=' + str(res['qEvento']))
        chequea('champ_rank lleva pid (ranking)', res['champConPid'])
        chequea('anillo ≤40', res['ringCap'])
        chequea('opt-out pp_tele silencia (ring quieto)', res['silencio'])
        chequea('0 pageerrors con red GA bloqueada', len(pageerrors) == 0,
                '; '.join(pageerrors[:3]))

        await browser.close()

    lines = ['GA1 · sonda del puente GameAnalytics (r127)',
             'PASS: %d · FAIL: %d' % (len(OK), len(FALLOS)), '']
    lines += ['✓ ' + x for x in OK]
    lines += ['✗ ' + x for x in FALLOS]
    (SAL / 'ga1_resumen.txt').write_text('\n'.join(lines) + '\n',
                                         encoding='utf-8')
    print('\n'.join(lines))
    if FALLOS:
        raise SystemExit(1)


if __name__ == '__main__':
    asyncio.run(main())
