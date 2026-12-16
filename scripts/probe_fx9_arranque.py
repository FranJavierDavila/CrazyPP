"""probe_fx9_arranque.py — sonda FX9 (fase 283 · 3.11.73-FX9).

Verifica los tres frentes de la fase (roadmap FX9, informe del barrido):
  A · ARRANQUE CALIENTE (P0-A): game._prewarmArranque(400) — el MISMO
      método que enterVR ejecuta bajo el velo «Entrando…» en la 1.ª
      entrada a VR (sin XR en headless se ejercita a saco directo):
      · drena la cola del arsenal (queda VACÍA),
      · hace renderer.compile UNA vez (flag _prewarmFullHecho + _prewarmGL
        == contexto actual),
      · SÓLO AL TERMINAR arma el cierre del velo (tHide > tShow; el velo
        mostrado para la prueba se retira solo).
  B · PRIMER CAMBIO DE MODO YA CALIENTE: tras A, switchMode('survival')
      reutiliza el compile (mismo _prewarmGL, flag intacto) — la espera
      variable que pagaba la 1.ª partida ya se pagó en el arranque.
  C · TELEMETRÍA DE LOS DOS FALLOS MUDOS (P0-B):
      · voz_fallo: _vozSel con fuente inexistente → el catch emite
        window.__PP_TELE.ev('voz_fallo') y queda en st.ring.
      · xr_error: navigator.xr stub que RECHAZA requestSession + click en
        el botón VR de la portada → el catch emite 'xr_error', retira el
        velo y deja el estado honesto en pantalla. (La entrada XR REAL
        sigue siendo prueba de casco.)

Salida: RESULTADO: N OK · N fallos
"""
import json
import os
import subprocess
import sys
import threading
import time
from functools import partial
from pathlib import Path

from playwright.async_api import async_playwright

RAIZ = Path('/home/z/my-project')
PUBLICO = RAIZ / 'public'
BASE = os.environ.get('PP_PROBE_URL', '')
PUERTO = 3779

_res = {'ok': 0, 'mal': 0}

def chk(cond, etiqueta, detalle=''):
    if cond:
        _res['ok'] += 1
        print(f"  ✓ {etiqueta}")
    else:
        _res['mal'] += 1
        print(f"  ✗ {etiqueta} · {detalle}")

def _servir():
    handler = partial(_H, directory=str(PUBLICO))

    class _Srv(threading.Thread):
        def run(self):
            import http.server
            srv = http.server.ThreadingHTTPServer(('127.0.0.1', PUERTO), handler)
            srv.serve_forever()
    _Srv(daemon=True).start()

from http.server import SimpleHTTPRequestHandler as _H  # noqa: E402

async def main():
    url = BASE
    if not url:
        _servir()
        url = f'http://127.0.0.1:{PUERTO}/game.html'
        time.sleep(0.8)
    pageerrors = []
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(
            args=['--use-gl=angle', '--use-angle=swiftshader',
                  '--enable-unsafe-swiftshader'])
        page = await browser.new_page(viewport={'width': 1280, 'height': 800})
        page.on('pageerror', lambda e: pageerrors.append(str(e)))
        await page.goto(url, wait_until='domcontentloaded', timeout=60000)
        await page.wait_for_function('window.__PP_GAME || window.__game',
                                     timeout=60000)
        await page.wait_for_timeout(1500)

        vjson = json.loads((RAIZ / 'src/game/VERSION.json').read_text(encoding='utf-8'))
        esperada = vjson.get('version', '')
        ver = await page.evaluate("() => window.__PP_VERSION || ''")
        chk(esperada in ver, 'FX9 · sello de versión vivo', ver)

        # — A · arranque caliente bajo el velo —
        r = await page.evaluate("""() => {
          const G = window.__PP_GAME || window.__game;
          G._prewarmFullHecho = false;
          G._prewarmGL = null;
          G._megaPrewarmQ = null;
          window.__PP_CARGA.muestra('QA FX9 · preparando…');
          G._prewarmArranque(400);
          return { lanzado: true };
        }""")
        chk(r.get('lanzado'), 'A · _prewarmArranque lanzado con velo puesto')
        await page.wait_for_function(
            "() => { const G = window.__PP_GAME || window.__game;"
            " return G._prewarmFullHecho === true; }", timeout=45000)
        await page.wait_for_function(
            "() => window.__PP_CARGA && window.__PP_CARGA._estado().visible === false",
            timeout=30000)
        r = await page.evaluate("""() => {
          const G = window.__PP_GAME || window.__game;
          const T = window.__PP_TELON || {};
          return { prewarm: G._prewarmFullHecho === true,
                   glOk: G._prewarmGL === G.renderer.getContext(),
                   cola: !G._megaPrewarmQ || G._megaPrewarmQ.length === 0,
                   tShow: T.tShow || 0, tHide: T.tHide || 0 };
        }""")
        chk(r['prewarm'], 'A · compile de la 1.ª vez hecho (_prewarmFullHecho)', r)
        chk(r['glOk'], 'A · _prewarmGL == contexto actual', r)
        chk(r['cola'], 'A · cola del arsenal DRENADA (quedó vacía)', r)
        chk(r['tShow'] > 0 and r['tHide'] > r['tShow'],
            'A · el velo se cerró SOLO al terminar (tHide > tShow)', r)

        # — B · primer cambio de modo ya caliente —
        await page.evaluate(
            "() => { const G = window.__PP_GAME || window.__game;"
            " G.switchMode('survival'); }")
        await page.wait_for_function(
            "() => window.__PP_CARGA && window.__PP_CARGA._estado().visible === true",
            timeout=8000)
        await page.wait_for_function(
            "() => window.__PP_CARGA && window.__PP_CARGA._estado().visible === false",
            timeout=30000)
        r = await page.evaluate("""() => {
          const G = window.__PP_GAME || window.__game;
          return { modo: G.mode,
                   glOk: G._prewarmGL === G.renderer.getContext(),
                   prewarm: G._prewarmFullHecho === true };
        }""")
        chk(r['modo'] == 'survival', 'B · modo survival activo', r)
        chk(r['glOk'] and r['prewarm'],
            'B · 1.er switch NO recompila (mismo GL, flag intacto)', r)

        # — C1 · voz_fallo: fuente inexistente —
        await page.evaluate("""() => {
          const G = window.__PP_GAME || window.__game;
          try { G.audio.ensure(); } catch (e) { /* */ }
          const f0 = G._vozSelFuente ? G._vozSelFuente.bind(G) : null;
          G._vozSelFuente = () => 'voz/qa_inexistente_FX9.mp3';
          try { G._vozSel('qa'); } catch (e) { /* */ }
          if (f0) G._vozSelFuente = f0;
        }""")
        try:
            await page.wait_for_function(
                "() => (window.__PP_TELE && window.__PP_TELE.st.ring || [])"
                ".some(e => e.e === 'voz_fallo')", timeout=12000)
            chk(True, 'C · voz_fallo emitido y en el anillo local')
        except Exception:
            chk(False, 'C · voz_fallo emitido y en el anillo local', 'timeout')
        chk(not pageerrors, 'C · 0 pageerrors tras el fallo de voz',
            pageerrors[:3])

        # — C2 · xr_error: requestSession rechazada + botón VR —
        await page.evaluate("""() => {
          const d = Object.getOwnPropertyDescriptor(navigator, 'xr') ||
            Object.getOwnPropertyDescriptor(
              Object.getPrototypeOf(navigator), 'xr');
          window.__QA_XR0 = d;
          Object.defineProperty(navigator, 'xr', { configurable: true,
            value: { isSessionSupported: async () => true,
              requestSession: async () => {
                throw new Error('qa_xr_fx9'); } } });
          const b = document.getElementById('vrbtn');
          if (b) b.click();
        }""")
        try:
            await page.wait_for_function(
                "() => (window.__PP_TELE && window.__PP_TELE.st.ring || [])"
                ".some(e => e.e === 'xr_error')", timeout=15000)
            chk(True, 'C · xr_error emitido y en el anillo local')
        except Exception:
            chk(False, 'C · xr_error emitido y en el anillo local', 'timeout')
        # r124 · el cierre del velo es ESTABLE: suelo MIN_VISIBLE 500 ms +
        # frames cortos — el retirado no es instantáneo, se espera
        try:
            await page.wait_for_function(
                "() => window.__PP_CARGA && "
                "window.__PP_CARGA._estado().visible === false",
                timeout=15000)
            velo_fuera = True
        except Exception:
            velo_fuera = False
        r = await page.evaluate("""() => {
          const d = window.__QA_XR0;
          try {
            if (d) Object.defineProperty(
              d.get && d.set ? Object.getPrototypeOf(navigator) : navigator,
              'xr', d);
            else delete navigator.xr;
          } catch (e) { /* */ }
          return { motivo: (window.__PP_TELE.st.ring || [])
                     .filter(e => e.e === 'xr_error')
                     .map(e => e.m).join(',') };
        }""")
        chk(velo_fuera,
            'C · el velo «Entrando…» se retiró tras el fallo XR', r)
        chk('qa_xr_fx9' in (r['motivo'] or ''),
            'C · xr_error lleva el motivo corto', r['motivo'])

        chk(not pageerrors, 'FX9 · 0 pageerrors en toda la sonda',
            pageerrors[:3])

    print(f"RESULTADO: {_res['ok']} OK · {_res['mal']} fallos")

if __name__ == '__main__':
    import asyncio
    asyncio.run(main())
