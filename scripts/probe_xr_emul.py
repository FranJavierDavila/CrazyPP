#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
probe_xr_emul.py — ENTRAR EN VR DE VERDAD (WebXR emulado con webxr-polyfill)
y cazar la excepción que deja la Quest 3 en passthrough vacío (informe del
dueño sobre 3.10.7-FIN4: «al entrar en modo VR no veo nada, solo la imagen
de la cámara»).

Por qué existe: TODOS los arneses anteriores (probe_fin_maquina, probe_fin1,
probe_chmp*, probe_mj1) corren en 2D — el bucle de rayos por mando, el
sessionstart XR y cualquier código XR-only NUNCA se ejecutan, así que un
crash de XR no se ve (0 pageerrors en 2D mientras el casco se queda ciego).

Qué hace:
 1. Sirve public/ en 127.0.0.1 y carga game.html con el POLYFILL instalado
    antes de cualquier script (addInitScript) — navigator.xr existe.
 2. Comprueba isSessionSupported('immersive-ar'/'immersive-vr') como el juego.
 3. PULSA EL BOTÓN REAL #vrbtn de la portada (gesto de usuario verdadero,
    la misma ruta que el dueño).
 4. Deja correr la sesión XR ~6 s y mide:
    · renderer.xr.isPresenting (la sesión vive)
    · renderer.info.render.frame A y B (1 s aparte): si A==B el bucle de
      render MURIÓ (la firma exacta del informe: passthrough sin juego)
    · pageerror + console.error (la excepción que mata el bucle)
 5. Veredicto: PASS sólo con sesión viva + bucle avanzando + 0 errores.

Uso: python3 scripts/probe_xr_emul.py [versión_esperada]
"""
import asyncio
import functools
import http.server
import pathlib
import socketserver
import sys
import threading

RAIZ = pathlib.Path(__file__).resolve().parent.parent
POLY = RAIZ / 'node_modules' / 'webxr-polyfill' / 'build' / 'webxr-polyfill.js'
PORT = 8777
ESPERADA = sys.argv[1] if len(sys.argv) > 1 else None


def serve():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler,
                                directory=str(RAIZ / 'public'))
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(('127.0.0.1', PORT), handler) as httpd:
        httpd.serve_forever()


ESTADO_JS = """() => {
  const g = window.__PP_GAME;
  if (!g || !g.renderer) return { booted: false };
  const xr = g.renderer.xr;
  const fr = (g.renderer.info && g.renderer.info.render)
    ? g.renderer.info.render.frame : -1;
  return {
    booted: true,
    ver: window.__PP_VERSION,
    xrPresenting: !!(xr && xr.isPresenting),
    xrModo: xr && xr.getEnvironmentBlendMode
      ? String(xr.getEnvironmentBlendMode()) : 'n/a',
    frame: fr,
    estado: g.rules ? g.rules.state : '?',
    enHall: !!g.inHall,
    menuOpen: !!g.menuOpen,
    mano1: !!(xr && xr.getController && xr.getController(0)),
  };
}"""


async def main():
    polyfill_js = POLY.read_text(encoding='utf-8')
    from playwright.async_api import async_playwright
    async with async_playwright() as p:
        browser = await p.chromium.launch(args=[
            '--enable-unsafe-swiftshader',
            '--autoplay-policy=no-user-gesture-required',
        ])
        page = await browser.new_page(viewport={'width': 1280, 'height': 800})
        errs = []
        page.on('pageerror', lambda e: errs.append(('pageerror', str(e))))
        page.on('console', lambda m: errs.append(('console.' + m.type, m.text))
                if m.type == 'error' else None)
        await page.add_init_script(polyfill_js)
        await page.add_init_script(
            "new WebXRPolyfill(); console.log('PPXR polyfill instalado: ', !!navigator.xr);")
        await page.goto(f'http://127.0.0.1:{PORT}/game.html')
        await page.wait_for_function(
            '() => window.__PP_GAME && window.__PP_VERSION', timeout=60000)
        ver = await page.evaluate('() => window.__PP_VERSION')
        if ESPERADA and ver != ESPERADA:
            print(f'✗ versión {ver} ≠ esperada {ESPERADA}')
        soporte = await page.evaluate("""async () => ({
            ar: await navigator.xr.isSessionSupported('immersive-ar')
                  .catch(e => 'ERR ' + e.message),
            vr: await navigator.xr.isSessionSupported('immersive-vr')
                  .catch(e => 'ERR ' + e.message)})""")
        print(f'versión: {ver} · soporte XR emulado: {soporte}')

        # EL BOTÓN REAL DE LA PORTADA (la misma ruta que el dueño)
        await page.click('#vrbtn', timeout=15000)
        await page.wait_for_timeout(4000)
        st1 = await page.evaluate(ESTADO_JS)
        await page.wait_for_timeout(2000)
        st2 = await page.evaluate(ESTADO_JS)
        await page.wait_for_timeout(1000)

        print('t+4s :', st1)
        print('t+6s :', st2)
        frameA, frameB = st1.get('frame', -1), st2.get('frame', -1)
        bucleVivo = (frameA != frameB)
        print(f'bucle de render: A={frameA} B={frameB} → '
              f'{"VIVO" if bucleVivo else "MUERTO (frames congelados)"}')
        print(f'errores capturados: {len(errs)}')
        for t, e in errs[:12]:
            print(' ·', t, ':', e[:260])
        salida = (RAIZ / 'scripts' / 'probe_out')
        salida.mkdir(exist_ok=True)
        await page.screenshot(path=str(salida / 'xremul_despues_vr.png'))

        xr_ok = st1.get('xrPresenting') and st1.get('booted')
        ok = xr_ok and bucleVivo and not errs
        print('PROBE XR-EMUL:', 'PASS' if ok else 'FAIL')
        await browser.close()
        sys.exit(0 if ok else 1)


if __name__ == '__main__':
    threading.Thread(target=serve, daemon=True).start()
    asyncio.run(main())
