"""probe_fx8_carga.py — sonda FX8 (fase 282 · 3.11.72-FX8).

Verifica los dos frentes del dueño:
  A · PREAJUSTES DE CALIDAD (pp_calidad_v1: baja|media|alta)
      · _calidadAplicar('baja')  → sombras OFF + rate 72 + escala ≤0,90
        + gobernador congelado (auto=false) + key persistida.
      · _calidadAplicar('media') → sombras ON + mapa 1024² + tasa/escala
        del casco (el gobernador queda como estuviera).
      · dispatcher 'calidad' cicla ‹ › y persiste (click en rect inyectado).
      · ALTA AL ARRANCAR: con pp_calidad_v1='alta' el WebGLRenderer nace
        antialias=true (recarga); con 'media', false.
  B · VELO DE CARGA Y CRONÓMETRO (supervivencia)
      · switchMode('survival'): el velo expone tShow/tFade/tHide
        (window.__PP_TELON) y matchT0 queda RE-ANCLADO al revelado
        (matchT0 ≈ tTimer, ambos Date.now; y matchT0 > t0 del click —
        antes nacía ~2 frames tras el click, bajo el velo).
      · 2.º switch: el compile está gateado (_prewarmFullHecho) y no hay
        pageerrors.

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
BASE = os.environ.get('PP_PROBE_URL', '')  # ej. http://127.0.0.1:3777/game.html
PUERTO = 3778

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

JS_ARRANCA = """() => {
  const G = window.__PP_GAME || window.__game;
  return { hay: !!G, ver: window.__PP_VERSION || '',
           aa: !!(G && G.renderer && G.renderer.getContext &&
                  G.renderer.getContext().getContextAttributes &&
                  G.renderer.getContext().getContextAttributes().antialias) };
}"""

async def main():
    url = BASE
    srv_sub = None
    if not url:
        _servir()
        url = f'http://127.0.0.1:{PUERTO}/game.html'
        time.sleep(0.8)
    else:
        # servidor externo: no lo gestionamos
        pass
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

        arr = await page.evaluate(JS_ARRANCA)
        chk(arr['hay'], 'FX8 · juego arrancado')
        chk(esperada in arr['ver'], 'FX8 · sello de versión en vivo', arr['ver'])

        # — A · preajustes en vivo —
        r = await page.evaluate("""() => {
          const G = window.__PP_GAME || window.__game;
          G._calidadAplicar('baja');
          const p = G.perf;
          return { key: localStorage.getItem('pp_calidad_v1'),
                   sombras: G.renderer.shadowMap.enabled,
                   mapa: G.dirLight.shadow.mapSize.x,
                   rate: p.rate, escala: p.scale, auto: p.auto };
        }""")
        chk(r['key'] == 'baja', 'A · BAJA: key persistida', r)
        chk(r['sombras'] is False, 'A · BAJA: pass de sombras OFF', r)
        chk(r['rate'] == 72, 'A · BAJA: tasa 72', r)
        chk(r['escala'] <= 0.901 and r['escala'] >= 0.80, 'A · BAJA: escala ≤0,90', r)
        chk(r['auto'] is False, 'A · BAJA: gobernador congelado', r)

        r = await page.evaluate("""() => {
          const G = window.__PP_GAME || window.__game;
          G._calidadAplicar('media');
          const p = G.perf;
          return { key: localStorage.getItem('pp_calidad_v1'),
                   sombras: G.renderer.shadowMap.enabled,
                   mapa: G.dirLight.shadow.mapSize.x,
                   rate: p.rate };
        }""")
        chk(r['key'] == 'media', 'A · MEDIA: key persistida', r)
        chk(r['sombras'] is True and r['mapa'] == 1024,
            'A · MEDIA: sombras ON a 1024²', r)

        r = await page.evaluate("""() => {
          const G = window.__PP_GAME || window.__game;
          G.menuRects.push({ x: 0, y: 0, w: 10, h: 10, id: 'calidad:next' });
          G.menuClick(G.menuRects.length - 1, 0);
          const n1 = localStorage.getItem('pp_calidad_v1');
          G.menuRects.push({ x: 0, y: 0, w: 10, h: 10, id: 'calidad:prev' });
          G.menuClick(G.menuRects.length - 1, 0);
          const n2 = localStorage.getItem('pp_calidad_v1');
          return { n1, n2, msg: G.rules.message };
        }""")
        chk(r['n1'] == 'alta' and r['n2'] == 'media',
            'A · dispatcher ‹ › cicla alta→media y persiste', r)

        # — B · velo + cronómetro en supervivencia —
        r = await page.evaluate("""() => {
          const G = window.__PP_GAME || window.__game;
          const t0 = Date.now();
          G.switchMode('survival');
          return { t0, modo: G.mode };
        }""")
        t0click = r['t0']
        await page.wait_for_function(
            "() => window.__PP_CARGA && window.__PP_CARGA._estado().visible === true",
            timeout=8000)
        await page.wait_for_function(
            "() => window.__PP_CARGA && window.__PP_CARGA._estado().visible === false",
            timeout=30000)
        r = await page.evaluate("""() => {
          const G = window.__PP_GAME || window.__game;
          const T = window.__PP_TELON || {};
          return { modo: G.mode, matchT0: G.rules.matchT0, tTimer: T.tTimer || 0,
                   tShow: T.tShow || 0, tHide: T.tHide || 0,
                   prewarm: G._prewarmFullHecho === true,
                   ahora: Date.now() };
        }""")
        dur = r['tHide'] - r['tShow']
        chk(r['modo'] == 'survival', 'B · modo survival activo', r)
        chk(r['tShow'] > 0 and r['tHide'] > r['tShow'],
            'B · sonda __PP_TELON: tShow→tHide', r)
        chk(dur > 400, f'B · el velo duró {dur:.0f} ms (suelo 500 + fundido)', dur)
        chk(r['tTimer'] > 0 and abs(r['matchT0'] - r['tTimer']) < 100,
            'B · matchT0 RE-ANCLADO al revelado (≈ tTimer)', r)
        chk(r['matchT0'] - t0click > 350,
            'B · el cronómetro NACIÓ al revelar, no 2 frames tras el click',
            r['matchT0'] - t0click)
        chk(r['ahora'] - r['matchT0'] < 5000,
            'B · el contador arranca a cero visto el jugador', r)
        chk(r['prewarm'], 'B · compile gateado (flag _prewarmFullHecho)', r)

        # 2.º switch (vuelta a match): sin recompilar, sin errores
        await page.evaluate("() => { const G = window.__PP_GAME || window.__game; G.switchMode('match'); }")
        await page.wait_for_function(
            "() => window.__PP_CARGA && window.__PP_CARGA._estado().visible === true",
            timeout=8000)
        await page.wait_for_function(
            "() => window.__PP_CARGA && window.__PP_CARGA._estado().visible === false",
            timeout=30000)
        r = await page.evaluate("""() => {
          const G = window.__PP_GAME || window.__game;
          return { modo: G.mode, prewarm: G._prewarmFullHecho === true,
                   mismoGl: G._prewarmGL === G.renderer.getContext() };
        }""")
        chk(r['modo'] == 'match' and r['prewarm'] and r['mismoGl'],
            'B · 2.º switch: mismo contexto GL, compile reutilizado', r)

        # — A · ALTA al ARRANCAR (antialias) —
        await page.evaluate("() => localStorage.setItem('pp_calidad_v1','alta')")
        await page.reload(wait_until='domcontentloaded')
        await page.wait_for_function('window.__PP_GAME || window.__game', timeout=60000)
        await page.wait_for_timeout(1200)
        arr = await page.evaluate(JS_ARRANCA)
        chk(arr['aa'] is True, 'A · ALTA: renderer nace CON antialias', arr)
        await page.evaluate("() => localStorage.setItem('pp_calidad_v1','media')")
        await page.reload(wait_until='domcontentloaded')
        await page.wait_for_function('window.__PP_GAME || window.__game', timeout=60000)
        await page.wait_for_timeout(1200)
        arr = await page.evaluate(JS_ARRANCA)
        chk(arr['aa'] is False, 'A · MEDIA: renderer nace SIN antialias', arr)

        chk(not pageerrors, 'FX8 · 0 pageerrors en toda la sonda', pageerrors[:3])

    print(f"RESULTADO: {_res['ok']} OK · {_res['mal']} fallos")

if __name__ == '__main__':
    import asyncio
    asyncio.run(main())
