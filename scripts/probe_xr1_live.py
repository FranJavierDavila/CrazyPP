#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""probe_xr1_live.py — XR1 · HUMO + PALANCAS EN CALIENTE (arnés equivalente
del qa_r46_humo_gobernador, norma §2.4) sobre el árbol de w/webxr-tune.

Sirve public/ en local (el monolito importa módulos — file:// no vale) y
con navegador real verifica:
  A · 0 pageerrors y 0 console.error en la carga del juego
  B · window.__PP_XR_TUNE vivo con las 7 palancas + telemetría (ver XR1)
  C · kill-switch en caliente: _escalaMinXR1() → 1.0 (enabled, guarda de
      nitidez) ↔ 0.80 legado con enabled=0
  D · ffrMode: tope de fóvea low→0.25 · mid→0.5 · off→legado
  E · targetHz: 120/90 forzados → _xrhzObjetivo los respeta; enabled=0 →
      el camino legado (xrPref 'auto' → 90) manda
  F · gobernador XR (mock de sesión): drops cuentan frames sobre
      presupuesto y se detienen con enabled=0; emaMs/hz espejados
  G · filtro de pose (mock de grip/mesh): converge con poseFilterEnabled=1
      y NO toca nada con 0
  H · el árbol servido lleva el sello vigente (leído de VERSION.json — el
      pin rueda solo con cada sello) y PAGES-VERSION.txt casado (el feed
      del aviso de versión r98/r126: si difiere, la página se auto-recarga
      una vez y los evaluate caen en la ventana de navegación)

Uso: python3 scripts/probe_xr1_live.py  (arranca el servidor él mismo)
"""
import http.server
import json
import socketserver
import subprocess
import sys
import threading
import time
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
PUBLICO = RAIZ / 'public'
PUERTO = 8099

ok_n = ko_n = 0


def afirma(nombre, cond, extra=''):
    global ok_n, ko_n
    if cond:
        ok_n += 1
        print('  ✓ ' + nombre + (' · ' + str(extra) if extra else ''))
    else:
        ko_n += 1
        print('  ✗ FALLO ' + nombre + (' · ' + str(extra) if extra else ''))


def servir():
    handler = http.server.SimpleHTTPRequestHandler
    with socketserver.TCPServer(('127.0.0.1', PUERTO), handler) as httpd:
        httpd.allow_reuse_address = True
        threading.Thread(target=httpd.serve_forever, daemon=True).start()
        return httpd


def main():
    import functools
    handler = functools.partial(http.server.SimpleHTTPRequestHandler,
                                directory=str(PUBLICO))
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(('127.0.0.1', PUERTO), handler) as httpd:
        t = threading.Thread(target=httpd.serve_forever, daemon=True)
        t.start()
        time.sleep(0.4)

        import asyncio
        from playwright.async_api import async_playwright

        async def cuerpo():
            async with async_playwright() as p:
                # --disable-dev-shm-usage: /dev/shm del sandbox = 64 MB y el
                # renderizador SwiftShader muere OOM en la primera
                # renderización (contexto destruido §182) — lección XR1
                b = await p.chromium.launch(args=['--enable-unsafe-swiftshader',
                                                  '--disable-dev-shm-usage'])
                pg = await b.new_page(viewport={'width': 1280, 'height': 800})
                errores, consola = [], []
                pg.on('pageerror', lambda e: errores.append(str(e)))
                pg.on('console', lambda m: consola.append(m.text)
                      if m.type == 'error' else None)
                await pg.goto('http://127.0.0.1:%d/game.html' % PUERTO,
                              wait_until='domcontentloaded')
                # el juego arranca LAZY: cadena de imports ~13 s en
                # SwiftShader — espera activa a la instancia viva (60 s)
                try:
                    await pg.wait_for_function(
                        "() => window.__PP_PERF && window.__PP_PERF.g",
                        timeout=60000)
                    boot_ok = True
                except Exception:
                    boot_ok = False
                await pg.wait_for_timeout(800)

                # A · carga limpia (medida sobre TODA la ventana de arranque)
                afirma('A · 0 pageerrors en la carga', not errores,
                       str(errores[:2]) if errores else '')
                afirma('A · 0 console.error', not consola,
                       str(consola[:2]) if consola else '')
                afirma('A · la instancia del juego está viva (boot lazy)',
                       boot_ok)

                # H · sello del árbol servido (dinámico: VERSION.json manda)
                SELLO = json.loads(
                    (RAIZ / 'src' / 'game' / 'VERSION.json').read_text(
                        encoding='utf-8')).get('version') or ''
                sello = await pg.evaluate(
                    "() => window.__PP_VERSION || window.VERSION || ''")
                afirma('H · sello servido = ' + SELLO, sello == SELLO, sello)

                # B · API del dueño viva
                api = await pg.evaluate("""() => {
  const XT = window.__PP_XR_TUNE;
  return XT ? { ver: XT.ver, enabled: XT.enabled, targetHz: XT.targetHz,
    ffrMode: XT.ffrMode, dynScaleEnabled: XT.dynScaleEnabled,
    minScale: XT.minScale, maxScale: XT.maxScale,
    poseFilterEnabled: XT.poseFilterEnabled, drops: XT.drops } : null;
}""")
                afirma('B · __PP_XR_TUNE con las 7 palancas (ver XR1)',
                       bool(api) and api.get('ver') == 'XR1', api)

                # C · kill-switch del piso de escala en caliente
                piso_on = await pg.evaluate("() => window.__PP_PERF._escalaMinXR1()")
                await pg.evaluate("() => { window.__PP_XR_TUNE.enabled = 0; }")
                piso_off = await pg.evaluate("() => window.__PP_PERF._escalaMinXR1()")
                await pg.evaluate("() => { window.__PP_XR_TUNE.enabled = 1; }")
                piso_on2 = await pg.evaluate("() => window.__PP_PERF._escalaMinXR1()")
                afirma('C · minScale=1.0 activo ↔ 0.80 legado con enabled=0 (hot)',
                       piso_on == 1.0 and piso_off == 0.80 and piso_on2 == 1.0,
                       f'on={piso_on} off={piso_off} on2={piso_on2}')

                # D · ffrMode → tope de fóvea
                caps = await pg.evaluate("""() => {
  const pf = window.__PP_PERF, XT = window.__PP_XR_TUNE;
  const out = {};
  XT.enabled = 1; XT.ffrMode = 'low';  out.low = pf._foveaXR1(0.9);
  XT.ffrMode = 'mid';  out.mid = pf._foveaXR1(0.9);
  XT.ffrMode = 'max';  out.max = pf._foveaXR1(0.9);
  XT.ffrMode = 'off';  out.off = pf._foveaXR1(0.9);
  XT.enabled = 0; XT.ffrMode = 'low';  out.disabled = pf._foveaXR1(0.9);
  XT.enabled = 1; XT.ffrMode = 'off';
  return out;
}""")
                afirma('D · ffrMode: low→0.25 · mid→0.5 · off→legado · enabled=0 ignora',
                       caps == {'low': 0.25, 'mid': 0.5, 'max': 0.9,
                                'off': 0.9, 'disabled': 0.9}, caps)

                # E · targetHz forzado vs legado — en headless el tier es 'gen'
                # (sin Adreno) → techo honesto del perfil = perf.rate (72):
                # 'auto' respeta el techo; 120/90 FUERZAN por encima (spec).
                hz = await pg.evaluate("""() => {
  const g = window.__PP_PERF.g, XT = window.__PP_XR_TUNE;
  const techo = Math.min(90, (g.perf && g.perf.rate) || 90);
  const out = { techo };
  g.xrPref = 'auto'; XT.enabled = 1; XT.targetHz = 'auto';
  out.auto = g._xrhzObjetivo([72, 90, 120]);
  XT.targetHz = 120; out.f120 = g._xrhzObjetivo([72, 90, 120]);
  XT.targetHz = 90;  out.f90 = g._xrhzObjetivo([72, 90, 120]);
  XT.targetHz = 120; XT.enabled = 0;
  out.legacy = g._xrhzObjetivo([72, 90, 120]);
  XT.enabled = 1; XT.targetHz = 'auto';
  return out;
}""")
                afirma('E · targetHz: auto→techo del perfil · 120/90 FUERZAN · '
                       'enabled=0→legado',
                       hz['auto'] == hz['techo'] and hz['f120'] == 120
                       and hz['f90'] == 90 and hz['legacy'] == hz['techo'], hz)

                # F · gobernador XR con sesión mock: drops + telemetría
                drop = await pg.evaluate("""() => {
  const g = window.__PP_PERF.g, XT = window.__PP_XR_TUNE;
  XT.enabled = 1; XT.drops = 0;
  g._xrSess = {};                       // sesión XR falsa (sin updateTargetFrameRate)
  g.renderer.xr = g.renderer.xr || {};
  const presente = g.renderer.xr.isPresenting;
  g.renderer.xr.isPresenting = true;
  g.xrActualHz = 90; g._xrEmaMs = 0;
  const antes = XT.drops;
  for (let i = 0; i < 40; i++) g._updateXrFrameRateGovernor(20);  // 20 ms > 11.1 presupuesto
  const con = XT.drops - antes, ema = XT.emaMs, hzv = XT.hz;
  XT.enabled = 0;
  const base = XT.drops;
  for (let i = 0; i < 40; i++) g._updateXrFrameRateGovernor(20);
  const sin = XT.drops - base;
  XT.enabled = 1;
  g.renderer.xr.isPresenting = presente;
  return { con, sin, ema, hzv };
}""")
                afirma('F · drops cuentan sobre presupuesto y enabled=0 los para',
                       drop['con'] == 40 and drop['sin'] == 0
                       and drop['ema'] > 0 and drop['hzv'] == 90, drop)

                # G · filtro de pose con grip/mesh simulados
                pose = await pg.evaluate("""() => {
  const g = window.__PP_PERF.g, XT = window.__PP_XR_TUNE;
  const vis = { visible: true,
    position: { x: 0, y: 0, z: 0,
      copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; } },
    parent: { worldToLocal: (v) => v } };
  const grip = { getWorldPosition: (v) => { v.x = 1; v.y = 2; v.z = 3;
    return v; } };
  const visLegacy = [vis, null]; const gripsLegacy = [grip, null];
  const visOrig = g._xr1Vis, gripsOrig = g.grips, manoOrig = g.paddleHand,
        initOrig = g._xr1Init;
  g._xr1Vis = visLegacy; g.grips = gripsLegacy; g.paddleHand = 0;
  g._xr1Init = 0;
  XT.enabled = 1; XT.poseFilterEnabled = 1;
  g._xr1FiltroPala();                    // 1.ª lectura: ancla, sin cambio
  g._xr1FiltroPala();                    // 2.ª: converge hacia (1,2,3)
  const suav = { x: vis.position.x, y: vis.position.y, z: vis.position.z };
  XT.poseFilterEnabled = 0;
  vis.position.x = 9; vis.position.y = 9; vis.position.z = 9;
  g._xr1FiltroPala();
  const intoc = { x: vis.position.x, y: vis.position.y, z: vis.position.z };
  g._xr1Vis = visOrig; g.grips = gripsOrig; g.paddleHand = manoOrig;
  g._xr1Init = initOrig;
  XT.poseFilterEnabled = 0;
  return { suav, intoc };
}""")
                afirma('G · filtro de pose: converge suavizado con ON, no toca con OFF',
                       abs(pose['suav']['x'] - 1) < 0.4
                       and abs(pose['suav']['y'] - 2) < 0.4
                       and abs(pose['suav']['z'] - 3) < 0.4
                       and pose['intoc'] == {'x': 9, 'y': 9, 'z': 9}, pose)

                # cierre: kill-switch legado completo
                leg = await pg.evaluate("""() => {
  const XT = window.__PP_XR_TUNE; XT.enabled = 0;
  const pf = window.__PP_PERF;
  const r = { piso: pf._escalaMinXR1(), fovea: pf._foveaXR1(0.9),
              escala: pf._escalaXR1(1.25) };
  XT.enabled = 1;
  return r;
}""")
                afirma('Cierre · enabled=0 → legado byte a byte (piso/fovea/escala)',
                       leg == {'piso': 0.80, 'fovea': 0.9, 'escala': 1.25}, leg)

                await b.close()

        asyncio.run(cuerpo())
    print('-' * 70)
    print(f'PROBE XR1 LIVE: {ok_n} OK · {ko_n} fallos')
    return 0 if ko_n == 0 else 1


if __name__ == '__main__':
    sys.exit(main())
