#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
probe_ray1_live.py — RAY1 · fase 322 · LOS RAYOS DE LOS MANDOS MUEREN CON LA
CARTELA DEL FIN (informe del dueño desde el Campeonato de la Locura:
«dichos rayos no desaparecen y al entrar en por ejemplo el juego siguen
presentes»).

REPRO del mecanismo: con el panel del fin abierto el láser es SIEMPRE
visible (FIN6, por diseño). Al pulsar fin:sig el partido reanuda, el gate
de updateMenu deja de correr (menuOpen/inHall/_arconoOn/finPanelVivo todos
falsos) y el último estado de los haces quedaba CONGELADO en visible=true —
nada los volvía a apagar. Camino REAL de XR con la sesión falsa
(arnés de probe_xr_fake / probe_xr_fin):

 1. setSession(fake) → presenting, 2 mandos con targetRay/grip.
 2. Derrota real → intent game-over → _finPend t=0 → _finAbre INMEDIATO.
 3. Panel vivo: láser de AMBOS mandos visible (condición del bug — FIN6).
 4. HOVER fin:sig + CLICK real → revancha limpia.
 5. RAY1-A: haces y cursores APAGADOS tras el click (antes quedaban
    congelados encendidos durante todo el partido siguiente).
 6. RAY1-B: barrido defensivo — fuerzo un haz encendido EN PARTIDO y el
    gate lo apaga solo en el siguiente fotograma (garantía anti-hielo).
 7. RAY1-C: segundo fin → fin:menu → menú abierto (updateMenu vivo) →
    closeMenu → haces apagados (camino legacy del caso 'fin' de menuClick).
 8. Bucle XR vivo + 0 pageerrors + 0 console.error.

PASS: todo lo anterior.

Uso: python3 scripts/probe_ray1_live.py [versión_esperada]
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
PORT = 8794
ESPERADA = sys.argv[1] if len(sys.argv) > 1 else None

SETSESSION_JS = """async () => {
  try {
    const g = window.__PP_GAME;
    const gl = g.renderer.getContext();
    gl.makeXRCompatible = () => Promise.resolve();
    g.renderer.xr.enabled = true;
    const ses = window.__ppFakeXR.crear(gl, { blend: 'alpha-blend' });
    window.__ppXRSession = ses;
    await g.renderer.xr.setSession(ses);
    return { presenting: g.renderer.xr.isPresenting };
  } catch (e) {
    return { error: String(e.message || e), stack: String(e.stack || '') };
  }
}"""

DERROTA_JS = """() => {
  const g = window.__PP_GAME;
  g.rules.scorePlayer = 3; g.rules.scoreAi = 10;
  g.rules.applyPoint('ai', 'out');
  window.__ppFinT0 = performance.now();
  return { state: g.rules.state, ga: g.rules.gamesAi | 0 };
}"""

RAYOS_JS = """() => {
  const g = window.__PP_GAME;
  const rayos = (g.menuLines || []).map((l) => !!l.visible);
  const dots = (g.menuDots || []).map((d) => !!d.visible);
  const rings = (g._mesaRings || []).map((r) => !!(r && r.visible));
  return { rayos, dots, rings };
}"""

ESTADO_PANEL_JS = """() => {
  const g = window.__PP_GAME, fb = g.fanfareBanner;
  return { dado: !!g._finDado, modo: fb.mode, vis: !!fb.group.visible,
           rects: fb.rects.map((r) => r.id),
           laserL: !!g.menuLines[0].visible, laserR: !!g.menuLines[1].visible,
           hoverR: g._finHover[1], menuOpen: !!g.menuOpen,
           inHall: !!g.inHall, state: g.rules.state };
}"""

APUNTA_JS = """([i, idx]) => {
  const g = window.__PP_GAME, fb = g.fanfareBanner;
  const V3 = fb.mesh.position.constructor;
  const Q = fb.mesh.quaternion.constructor;
  const r = fb.rects[idx];
  const local = new V3(
    ((r.x + r.w / 2) / 1024 - 0.5) * 1.18,
    (0.5 - (r.y + r.h / 2) / 1024) * 1.18, 0);
  fb.mesh.updateWorldMatrix(true, false);
  fb.mesh.localToWorld(local);
  const ctl = g.rays[i];
  ctl.updateWorldMatrix(true, false);
  const o = new V3().setFromMatrixPosition(ctl.matrixWorld);
  const d = local.clone().sub(o);
  const len = d.length();
  const rigQ = new Q();
  (g.rig || ctl.parent).getWorldQuaternion(rigQ).invert();
  const dl = d.clone().applyQuaternion(rigQ);
  const yaw = Math.atan2(-dl.x, -dl.z);
  const pitch = Math.asin(Math.max(-1, Math.min(1, dl.y / len)));
  window.__ppFakeXR.mando(i, yaw, pitch);
  return { yaw: +yaw.toFixed(4), pitch: +pitch.toFixed(4),
           id: r.id, idx, dist: +len.toFixed(3) };
}"""

SELECT_JS = """() => window.__ppFakeXR.disparaSelect(true)"""


def serve():
  class Silencioso(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
      pass

  class Servidor(socketserver.TCPServer):
    def handle_error(self, req, cli):
      pass

  Servidor.allow_reuse_address = True
  with Servidor(('127.0.0.1', PORT), functools.partial(
      Silencioso, directory=str(RAIZ / 'public'))) as httpd:
    httpd.serve_forever()


async def main():
    from playwright.async_api import async_playwright
    res = {}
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
                return
            errs.append(('console.' + m.type, txt))

        page.on('console', _on_console)
        await page.add_init_script(FAKE.read_text(encoding='utf-8'))
        await page.goto(f'http://127.0.0.1:{PORT}/game.html')
        await page.wait_for_function(
            '() => window.__PP_GAME && window.__PP_VERSION', timeout=60000)
        res['version'] = await page.evaluate('() => window.__PP_VERSION')
        print(f'versión: {res["version"]}')
        if ESPERADA and res['version'] != ESPERADA:
            print(f'✗ versión {res["version"]} ≠ esperada {ESPERADA}')

        res['sesion'] = await page.evaluate(SETSESSION_JS)
        print('setSession:', res['sesion']); sys.stdout.flush()
        await page.wait_for_timeout(2000)
        res['cierra'] = await page.evaluate(
            '() => { const g = window.__PP_GAME; ' +
            'const ab = !!g.menuOpen; if (ab) g.closeMenu(); ' +
            'return { abierta: ab, ahora: !!g.menuOpen, inHall: !!g.inHall }; }')
        print('arco:', res['cierra'])
        # el dueño prueba DESDE DENTRO de un partido (campeonato): salimos
        # del salón a la cancha — mismo estado que su repro (inHall false)
        res['cancha'] = await page.evaluate(
            '() => { const g = window.__PP_GAME; g.exitHall(); ' +
            'return { inHall: !!g.inHall, state: g.rules.state, ' +
            'bestOf: g.rules.bestOf | 0 }; }')
        print('cancha:', res['cancha'])
        # línea base del partido: haces APAGADOS sin UI viva (pre-fin)
        res['base'] = await page.evaluate(RAYOS_JS)
        print('rayos en partido (base):', res['base'])

        # ── derrota REAL del partido (bestOf 3 → 2 juegos para la máquina)
        res['derrota1'] = await page.evaluate(DERROTA_JS)
        await page.wait_for_timeout(600)
        res['derrota2'] = await page.evaluate(DERROTA_JS)
        print('derrotas:', res['derrota1'], res['derrota2'])
        await page.wait_for_function(
            '() => window.__PP_GAME._finDado === true', timeout=30000)
        await page.wait_for_timeout(700)
        res['panel'] = await page.evaluate(ESTADO_PANEL_JS)
        print('panel:', res['panel'])

        # ── condición del bug: láser visible con el panel abierto (FIN6)
        ids = res['panel'].get('rects') or []
        if 'fin:sig' not in ids:
            print('✗ sin rect fin:sig — el panel no abrió con botones')
        else:
            idx_sig = ids.index('fin:sig')
            res['apunta_sig'] = await page.evaluate(APUNTA_JS, [1, idx_sig])
            try:
                await page.wait_for_function(
                    f'() => window.__PP_GAME._finHover[1] === {idx_sig}',
                    timeout=15000)
                res['hover_sig'] = True
            except Exception:
                res['hover_sig'] = False
            print('hover fin:sig →', res['hover_sig'])

            # ── CLICK real fin:sig → revancha + RAY1-A (los rayos mueren)
            await page.evaluate(SELECT_JS)
            await page.wait_for_timeout(1200)
            res['siguiente'] = await page.evaluate(ESTADO_PANEL_JS)
            res['rayos_post'] = await page.evaluate(RAYOS_JS)
            print('tras fin:sig →', res['siguiente'])
            print('RAY1-A rayos tras entrar al partido:', res['rayos_post'])

            # ── RAY1-B: barrido defensivo en vivo (anti-hielo)
            res['fuerza'] = await page.evaluate(
                '() => { const g = window.__PP_GAME; ' +
                'g.menuLines[0].visible = true; g.menuDots[1].visible = true; ' +
                'return { frame: g.renderer.info.render.frame }; }')
            await page.wait_for_timeout(350)
            res['barrido'] = await page.evaluate(RAYOS_JS)
            print('RAY1-B fuerza encendido en partido → barrido:',
                  res['barrido'])

        # ── RAY1-C: segundo fin → fin:menu (camino legacy de menuClick)
        res['derrota3'] = await page.evaluate(DERROTA_JS)
        await page.wait_for_timeout(600)
        res['derrota4'] = await page.evaluate(DERROTA_JS)
        await page.wait_for_function(
            '() => window.__PP_GAME._finDado === true && ' +
            'window.__PP_GAME.fanfareBanner.rects.length > 0', timeout=30000)
        await page.wait_for_timeout(700)
        res['panel2'] = await page.evaluate(ESTADO_PANEL_JS)
        ids2 = res['panel2'].get('rects') or []
        if 'fin:menu' in ids2:
            idx_menu = ids2.index('fin:menu')
            await page.evaluate(APUNTA_JS, [1, idx_menu])
            try:
                await page.wait_for_function(
                    f'() => window.__PP_GAME._finHover[1] === {idx_menu}',
                    timeout=15000)
                res['hover_menu'] = True
            except Exception:
                res['hover_menu'] = False
            await page.evaluate(SELECT_JS)
            await page.wait_for_timeout(1000)
            res['menu'] = await page.evaluate(ESTADO_PANEL_JS)
            res['rayos_menu'] = await page.evaluate(RAYOS_JS)
            print('tras fin:menu →', res['menu'])
            print('RAY1-C rayos con menú abierto:', res['rayos_menu'])
            # closeMenu (B del dueño) → apagados (toggleMenu ya los apagaba)
            await page.evaluate(
                '() => window.__PP_GAME.closeMenu()')
            await page.wait_for_timeout(350)
            res['rayos_cierre'] = await page.evaluate(RAYOS_JS)
            print('RAY1-C tras closeMenu:', res['rayos_cierre'])

        # ── bucle XR vivo
        f1 = await page.evaluate(
            '() => window.__PP_GAME.renderer.info.render.frame')
        await page.wait_for_timeout(1500)
        f2 = await page.evaluate(
            '() => window.__PP_GAME.renderer.info.render.frame')
        res['bucle'] = [f1, f2]
        res['errores'] = errs
        try:
            await page.screenshot(
                path=str(RAIZ / 'scripts' / 'probe_out' / 'ray1_fin.png'))
        except Exception:
            pass
        await browser.close()

    # ── resumen
    ok = True
    pan = res.get('panel', {})
    if not (pan.get('dado') and pan.get('vis') and pan.get('modo') == 'panel'):
        ok = False; print('  ✗ el panel del fin NO abrió')
    if not (pan.get('laserL') and pan.get('laserR')):
        ok = False; print('  ✗ el láser NO aparece con el panel abierto (FIN6)')
    if not res.get('hover_sig'):
        ok = False; print('  ✗ HOVER fin:sig no llegó')
    sig = res.get('siguiente', {})
    if not (sig.get('state') in ('serve', 'rally') and not sig.get('dado')
            and sig.get('vis') is False):
        ok = False; print('  ✗ el CLICK real no despachó la revancha', sig)
    # RAY1-A: cero haces/cursores encendidos en el partido siguiente
    rp = res.get('rayos_post', {})
    if any(rp.get('rayos') or [True]) or any(rp.get('dots') or [True]):
        ok = False
        print('  ✗ RAY1-A: haces/cursores CONGELADOS tras entrar al partido',
              rp)
    # RAY1-B: el barrido apaga lo que quede encendido sin UI viva
    rb = res.get('barrido', {})
    if any(rb.get('rayos') or [True]) or any(rb.get('dots') or [True]):
        ok = False
        print('  ✗ RAY1-B: el barrido defensivo NO apagó el haz forzado', rb)
    # RAY1-C: menú abierto = updateMenu vivo (haces legítimos permitidos);
    # tras closeMenu, apagados
    rc = res.get('rayos_cierre', {})
    if any(rc.get('rayos') or [True]) or any(rc.get('dots') or [True]):
        ok = False
        print('  ✗ RAY1-C: haces encendidos tras closeMenu', rc)
    f1, f2 = res.get('bucle', [-1, -1])
    if f1 == f2:
        ok = False; print(f'  ✗ bucle XR MUERTO (A={f1} B={f2})')
    ok = ok and len(errs) == 0
    print(f'errores: {len(errs)}')
    for t, e in errs[:12]:
        print(' ·', t, ':', e[:300])
    print('PROBE RAY1:', 'PASS' if ok else 'FAIL')
    return 0 if ok else 1


if __name__ == '__main__':
    threading.Thread(target=serve, daemon=True).start()
    sys.exit(asyncio.run(main()))
