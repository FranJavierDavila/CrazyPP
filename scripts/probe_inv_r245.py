#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""INV1 · fase 245 · SONDA DE DIAGNÓSTICO/VERIFICACIÓN · «al darle a jugar
como invitado desde Mi perfil me saca del juego» (informe del dueño).

RAÍZ: cambiar() de perfiles = escNat(A_CLAVE, id) + location.reload(). La
sesión WebXR es del DOCUMENTO: el reload la MATA — el dueño, dentro del
casco, toca el JUGAR de la fila INVITADO y la sesión muere: «me saca del
juego». En 2D el reload es invisible (la QA r243 lo vio pasar).

Esta sonda documenta los DOS mundos y verifica el FIX:
  A · cambio 2D (sin VR): recarga limpia, 0 pageerrors, sin aviso tapvr,
      invitado activo con su prefijo vaciado (regresión del comportamiento).
  B · cambio EN VR (presenting simulado): el motor deja sessionStorage
      pp_volver_vr armado y el arranque muestra el aviso «toca en cualquier
      parte para volver a entrar en VR» (antes del fix: señal NINGUNA → el
      dueño quedaba fuera del casco).
  C · el toque en cualquier parte dispara enterVR (falla honesto en
      headless sin dispositivo XR) sin pageerrors.
  D · regla igual para el cambio entre perfiles REALES y resetDispositivo.

La señal que el motor deja ANTES de recargar se captura en document-start
(window.__ppFlagVista, init-script) — antes de que el arranque la consuma
y la borre: así el estado pre-recarga es observable sin bloquear nada.
Location es LegacyUnforgeable en Chromium: el reload NO se puede talonar,
así que la transición es el reload REAL que dispara el toque.

Uso: python3 scripts/probe_inv_r245.py  (levanta su servidor estático)
Salida: scripts/probe_out/inv_*.png + resumen PASS/FAIL.
"""
import asyncio
import functools
import http.server
import json
import socketserver
import threading
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
PUERTO = 8745
OUT = RAIZ / 'scripts' / 'probe_out'

VISTA = """window.__ppFlagVista = null;
try { window.__ppFlagVista = window.sessionStorage.getItem('pp_volver_vr'); }
catch (eV) { /* */ };
"""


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

    SEMILLA = """(() => {
      localStorage.setItem('pp_lang','es');
      localStorage.setItem('pp_player_name','Xavier');
      localStorage.setItem('ppxr_stats_v1', JSON.stringify({
        won:12, lost:3, streak:0, bestStreak:6, pointsWon:80,
        pointsLost:40, aces:8, bestRally:25, monedas:100, xp:600,
        p2pDia:{dia:'',n:0}, winsByDiff:{easy:2,medium:2,hard:8},
        ach:{}, elo:1200, eloHist:[], mejorDia:{dia:'',v:0},
        hoyDia:{dia:'',v:0}, diaEco:{dia:'',total:0,cnt:{},por:{}} }));
    })()"""

    VR_ON = """(() => {
      const xr = window.__PP_GAME.renderer.xr;
      Object.defineProperty(xr, 'isPresenting',
        { value: true, configurable: true });
      return xr.isPresenting === true;
    })()"""
    VR_OFF = """(() => {
      delete window.__PP_GAME.renderer.xr.isPresenting;
      return window.__PP_GAME.renderer.xr.isPresenting === false;
    })()"""

    async def arranca(pw):
        b = await pw.chromium.launch(args=[
            '--enable-unsafe-swiftshader',
            '--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width': 1280, 'height': 800})
        pg.on('pageerror', lambda e: res['errores'].append(str(e)[:220]))
        await pg.add_init_script(VISTA)
        await pg.add_init_script(SEMILLA)
        await pg.goto(f'http://127.0.0.1:{PUERTO}/game.html',
                      wait_until='domcontentloaded')
        await pg.wait_for_function(
            '() => window.__PP_GAME && window.__PP_VERSION', timeout=60000)
        await pg.wait_for_timeout(1200)
        return b, pg

    async def toca(pg, bid):
        # toque REAL del despachador: dispara el reload REAL (transición)
        try:
            return await pg.evaluate("""(bid) => {
              const G = window.__PP_GAME;
              G.menuPage = 'perfiles'; G.drawMenu();
              const idx = (G.menuRects || []).findIndex((r) => r && r.id === bid);
              if (idx < 0) return { idx: -1 };
              G.menuClick(idx, 0);
              return { idx, activo: window.__PP_PERFILES.actual().id };
            }""", bid)
        except Exception as eT:
            return {'idx': -2, 'nota': str(eT)[:90]}

    async def espera_boot(pg):
        try:
            await pg.wait_for_function(
                '() => window.__PP_GAME && window.__PP_VERSION', timeout=60000)
        except Exception:
            pass
        await pg.wait_for_timeout(1200)

    def tapvr(pg):
        return pg.evaluate("""() => {
          const h = document.getElementById('tapvr');
          return { hay: !!h, txt: h ? h.textContent : '' };
        }""")

    async with async_playwright() as pw:
        # ══ A · CAMBIO 2D DEL PERFIL REAL → INVITADO: lo que ya hacía bien ══
        print('A · cambio 2D pp1 → invitado (el reload siempre fue limpio en 2D)')
        b, pg = await arranca(pw)
        r = await toca(pg, 'pfgo:invitado')
        afirmar('A1 · el toque pfgo:invitado existe en la página perfiles',
                r.get('idx', -1) >= 0, json.dumps(r))
        await espera_boot(pg)
        afirmar('A2 · cambio 2D NO deja señal VR (no hizo falta)',
                (await pg.evaluate('() => window.__ppFlagVista')) is None,
                repr(await pg.evaluate('() => window.__ppFlagVista')))
        afirmar('A3 · post-recarga como invitado: 0 pageerrors',
                len(res['errores']) == 0, '; '.join(res['errores'][:2]))
        e = await tapvr(pg)
        afirmar('A4 · sin aviso tapvr tras un cambio 2D', not e['hay'],
                json.dumps(e))
        vacio = await pg.evaluate(
            '() => window.__PP_LS_NATIVO.getItem("invitado:pp_player_name")')
        # r246 · ENTRA1 · el prefijo invitado ya no queda VACÍO: se SEMBRA
        # su identidad de sesión en cada arranque (nombre (invitado),
        # avatar+marco, ELO piso 100, monedas 0) — la regla r243 «no
        # persiste» se mantiene: se vacía y se re-siembra en cada boot.
        afirmar('A5 · el prefijo invitado arranca SEMBRADO ((invitado), r246)',
                vacio == '(invitado)', repr(vacio))
        activo = await pg.evaluate('() => window.__PP_PERFILES.actual().id')
        afirmar('A6 · la sesión quedó en el invitado', activo == 'invitado',
                repr(activo))
        await pg.screenshot(path=str(OUT / 'inv_A_2d.png'))
        await b.close()

        # ══ B · CAMBIO EN VR (presenting simulado) → la señal + la vuelta ══
        print('B · cambio EN VR (casco) pp1 → invitado: señal + vuelta en un toque')
        res['errores'] = []
        b, pg = await arranca(pw)
        vr = await pg.evaluate(VR_ON)
        afirmar('B0 · presenting simulado a true', bool(vr))
        r = await toca(pg, 'pfgo:invitado')
        afirmar('B1 · el toque pfgo:invitado existe en la página perfiles',
                r.get('idx', -1) >= 0, json.dumps(r))
        await espera_boot(pg)
        senal = await pg.evaluate('() => window.__ppFlagVista')
        afirmar('B2 · el motor dejó pp_volver_vr armado al salir de VR',
                senal in ('1', 'ar'), repr(senal))
        e = await tapvr(pg)
        afirmar('B3 · el arranque re-arma el toque único (aviso tapvr)',
                e['hay'], json.dumps(e))
        afirmar('B4 · el aviso habla del CAMBIO de perfil (ES o EN), no del ?vr=1',
                ('VOLVER' in (e['txt'] or '').upper()) or
                ('PERFIL' in (e['txt'] or '').upper()) or
                ('PROFILE' in (e['txt'] or '').upper()),
                repr(e['txt']))
        afirmar('B5 · arranque tras cambio en VR: 0 pageerrors',
                len(res['errores']) == 0, '; '.join(res['errores'][:2]))
        afirmar('B6 · la señal fue CONSUMIDA por el arranque (no persiste)',
                (await pg.evaluate(
                    '() => window.sessionStorage.getItem("pp_volver_vr")')) is None)
        await pg.screenshot(path=str(OUT / 'inv_B_vr.png'))

        # ══ C · EL TOQUE ÚNICO DISPARA enterVR (falla honesto en headless) ══
        print('C · toque único → intento de sesión → mensaje honesto sin XR')
        res['errores'] = []
        await pg.evaluate('() => window.dispatchEvent(new Event("keydown"))')
        await pg.wait_for_timeout(700)
        e2 = await tapvr(pg)
        afirmar('C1 · el toque disparó el intento de sesión (texto cambia)',
                e2['hay'] and e2['txt'] != e['txt'], json.dumps(e2))
        afirmar('C2 · sin pageerrors tras el intento',
                len(res['errores']) == 0, '; '.join(res['errores'][:2]))
        activo = await pg.evaluate('() => window.__PP_PERFILES.actual().id')
        afirmar('C3 · la sesión sigue siendo el invitado', activo == 'invitado',
                repr(activo))
        await pg.screenshot(path=str(OUT / 'inv_C_toque.png'))
        await b.close()

        # ══ D · REGLA IGUAL PARA EL CAMBIO ENTRE PERFILES REALES ══
        print('D · cambio EN VR entre perfiles reales (pfgo) + resetDispositivo')
        res['errores'] = []
        b, pg = await arranca(pw)
        await pg.evaluate('() => window.__PP_PERFILES.crear()')
        await pg.evaluate(VR_ON)
        r = await pg.evaluate("""() => {
          const G = window.__PP_GAME;
          G.menuPage = 'perfiles'; G.drawMenu();
          const ids = (G.menuRects || [])
            .filter((r) => r && String(r.id || '').indexOf('pfgo:pp') === 0)
            .map((r) => r.id);
          const idx = (G.menuRects || []).findIndex((r) => r && r.id === ids[0]);
          if (idx < 0) return { idx: -1 };
          G.menuClick(idx, 0);
          return { idx, id: ids[0] };
        }""")
        afirmar('D1 · toque pfgo del perfil real existe',
                r.get('idx', -1) >= 0, json.dumps(r))
        await espera_boot(pg)
        senal = await pg.evaluate('() => window.__ppFlagVista')
        afirmar('D2 · cambio real en VR también arma la señal',
                senal in ('1', 'ar'), repr(senal))
        e = await tapvr(pg)
        afirmar('D3 · aviso tapvr tras cambio entre reales', e['hay'],
                json.dumps(e))
        # el resetDispositivo también recarga: mismo trato (la señal que
        # deja se ve en la página NUEVA vía __ppFlagVista)
        await pg.evaluate(VR_OFF)
        await pg.evaluate(VR_ON)
        await pg.evaluate('() => window.__PP_PERFILES.resetDispositivo()')
        await espera_boot(pg)
        senal = await pg.evaluate('() => window.__ppFlagVista')
        activo = await pg.evaluate('() => window.__PP_PERFILES.actual().id')
        afirmar('D4 · resetDispositivo en VR arma la señal (misma regla)',
                senal in ('1', 'ar'), repr(senal))
        afirmar('D5 · el reset deja el dispositivo migrado a pp1',
                activo == 'pp1', repr(activo))
        await b.close()

    print('')
    n_ok = sum(1 for k, v in res.items() if v == 'PASS')
    print('RESULTADO: %d PASS · %d FAIL' % (n_ok, len(fallos)))
    for f in fallos:
        print('  FAIL: ' + f)
    raise SystemExit(0 if not fallos else 1)


if __name__ == '__main__':
    asyncio.run(main())
