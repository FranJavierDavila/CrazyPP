#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
probe_xr_fake.py — ENTRADA EN VR REPRODUCIDA EN HEADLESS con una sesión
WebXR falsa calzada al contrato exacto de three r170 (vendor del juego).

Por qué: los arneses 2D no ejecutan NADA de XR (bucle de rayos por mando,
sessionstart, poses) — el informe del dueño sobre 3.10.7-FIN4 («al entrar
en modo VR no veo nada, solo la cámara») es un crash XR invisible para
todos los probes existentes.

Qué hace:
 1. Instala scripts/xr_fake_session.js ANTES de la página (addInitScript).
 2. Arranca el juego y ESPERA __PP_GAME (boot 2D normal).
 3. setSession(fake) — la MISMA ruta que renderer.xr en el casco:
    XRWebGLLayer + local-floor + 2 mandos con poses animadas (barre un
    cono frente al jugador para cruzar menú/CHMP/banner/mesa).
 4. Deja correr ~7 s; dispara el GATILLO derecho (selectstart→select) a
    mitad; mide renderer.info.render.frame en dos instantes (si se congela,
    el bucle de render murió — la firma exacta del informe) y captura
    pageerror/console.error con stack.
 5. PASS solo si: presenting + bucle vivo + 0 errores.

Uso: python3 scripts/probe_xr_fake.py [versión_esperada]
"""
import asyncio
import functools
import http.server
import pathlib
import socketserver
import sys
import threading

RAIZ = pathlib.Path(__file__).resolve().parent.parent
FAKE = RAIZ / 'scripts' / 'xr_fake_session.js'
PORT = 8791
ESPERADA = sys.argv[1] if len(sys.argv) > 1 else None

SETSESSION_JS = """async () => {
  try {
    const g = window.__PP_GAME;
    const gl = g.renderer.getContext();
    // makeXRCompatible NATIVO de Chrome rechaza con InvalidStateError sin
    // runtime XR — la sesión falsa no necesita compatibilidad real.
    gl.makeXRCompatible = () => Promise.resolve();
    g.renderer.xr.enabled = true;
    const ses = window.__ppFakeXR.crear(gl, { blend: 'alpha-blend' });
    window.__ppXRSession = ses;
    await g.renderer.xr.setSession(ses);
    return { presenting: g.renderer.xr.isPresenting,
             blend: (g.renderer.xr.getEnvironmentBlendMode
                     ? String(g.renderer.xr.getEnvironmentBlendMode()) : 'n/a') };
  } catch (e) {
    return { error: String(e.message || e), stack: String(e.stack || '') };
  }
}"""

FRAMES_JS = """() => {
  const g = window.__PP_GAME;
  const c0 = g.renderer.xr.getController(0), c1 = g.renderer.xr.getController(1);
  return {
    presenting: g.renderer.xr.isPresenting,
    frame: (g.renderer.info && g.renderer.info.render) ? g.renderer.info.render.frame : -1,
    menuOpen: !!g.menuOpen, enHall: !!g.inHall,
    estado: g.rules ? g.rules.state : '?',
    ctlCon: [!!c0.inputSource, !!c1.inputSource],
    bannerVis: !!(g.fanfareBanner && g.fanfareBanner.group
                  && g.fanfareBanner.group.visible),
    menuVis: !!(g.menuGroup && g.menuGroup.visible),
  };
}"""


def serve():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler,
                                directory=str(RAIZ / 'public'))
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(('127.0.0.1', PORT), handler) as httpd:
        httpd.serve_forever()


async def main():
    from playwright.async_api import async_playwright
    async with async_playwright() as p:
        browser = await p.chromium.launch(args=[
            '--enable-unsafe-swiftshader',
            '--autoplay-policy=no-user-gesture-required',
        ])
        page = await browser.new_page(viewport={'width': 1280, 'height': 800})
        errs = []
        page.on('pageerror', lambda e: errs.append(('pageerror', str(e))))

        RUIDO = ('socket.io', 'WebSocket', 'Failed to load resource',
                 'telemetria', 'ERR_INTERNET')

        def _on_console(m):
            if m.type != 'error':
                return
            txt = m.text or ''
            if any(r in txt for r in RUIDO):
                return   # ruido de infraestructura headless (sin backend)
            errs.append(('console.' + m.type, txt))

        page.on('console', _on_console)
        await page.add_init_script(FAKE.read_text(encoding='utf-8'))
        await page.goto(f'http://127.0.0.1:{PORT}/game.html')
        await page.wait_for_function(
            '() => window.__PP_GAME && window.__PP_VERSION', timeout=60000)
        ver = await page.evaluate('() => window.__PP_VERSION')
        print(f'versión: {ver}')
        if ESPERADA and ver != ESPERADA:
            print(f'✗ versión {ver} ≠ esperada {ESPERADA}')

        st = await page.evaluate(SETSESSION_JS)
        print("setSession:", st); sys.stdout.flush()

        await page.wait_for_timeout(2500)
        s1 = await page.evaluate(FRAMES_JS)
        await page.evaluate('() => window.__ppFakeXR.disparaSelect(true)')
        await page.evaluate(
            '() => window.__ppFakeXR.disparaSqueeze(true)')
        await page.wait_for_timeout(2500)
        s2 = await page.evaluate(FRAMES_JS)
        await page.wait_for_timeout(2000)

        print('t+2.5s :', s1)
        print('t+5s   :', s2)
        fA, fB = s1.get('frame', -1), s2.get('frame', -1)
        vivo = fA != fB
        print(f'bucle XR: A={fA} B={fB} → {"VIVO" if vivo else "MUERTO (firma del informe del dueño)"}')
        print(f'errores: {len(errs)}')
        for t, e in errs[:12]:
            print(' ·', t, ':', e[:300])
        salida = RAIZ / 'scripts' / 'probe_out'
        salida.mkdir(exist_ok=True)
        await page.screenshot(path=str(salida / 'xrfake_despues.png'))

        ok = s1.get('presenting') and vivo and not errs
        print('PROBE XR-FAKE:', 'PASS' if ok else 'FAIL')
        await browser.close()
        sys.exit(0 if ok else 1)


if __name__ == '__main__':
    threading.Thread(target=serve, daemon=True).start()
    asyncio.run(main())
