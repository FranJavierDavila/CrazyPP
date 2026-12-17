#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
probe_xr_fin.py — FIN6 · LOS 3 BOTONES DEL PANEL DE FIN SON PULSABLES EN VR
(informe del dueño: «tenemos 3 botones en pantalla y ninguno es
seleccionable… nos quedamos ahí sin posibilidad de seguir» y «tarda un
poco en aparecer los botones y el resultado pero esto debería ser
inmediato y salir al mismo tiempo»).

Camino REAL de XR con la sesión falsa (arnés de probe_xr_fake):
 1. setSession(fake) → presenting, 2 mandos con targetRay/grip.
 2. Derrota real (2 juegos para la máquina, applyPoint 'out') → intent
    game-over → startFanfare → _finPend t=0 → _finAbre INMEDIATO.
 3. PANEL INMEDIATO: _finDado a true en <2 s de reloj (antes aplazado
    1 s de juego) y banner visible modo 'panel' con los 3 rects.
 4. ANCLA: el banner nace DELANTE DE LA CARA (cabeza + fwd rig × 2 m,
    altura de ojos, mirando a la cara) — no clavado a la mesa.
 5. PUNTERO: láser visible con el panel abierto (gate FIN6 de updateMenu).
 6. HOVER: mando derecho APUNTANDO al centro del rect fin:sig (pose
    calculada en página: uv del rect → mundo del banner → yaw/pitch del
    rayo) → _finHover[1] == idx. Con el gate ANTIGUO moría en -1 para
    siempre (REPRO del informe del dueño).
 7. CLICK real: disparaSelect → finBannerClick('fin:sig') → revancha
    limpia (state serve/rally · _finDatos null · banner oculto).
 8. ESTADÍSTICAS: nuevo fin → fin:est → modo 'stats' con fin:volver →
    VOLVER → modo 'panel'. Todo con el rayo real por mando.
PASS: todo lo anterior + bucle XR vivo + 0 errores.

Uso: python3 scripts/probe_xr_fin.py [versión_esperada]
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
PORT = 8793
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

# Estado completo del fin: inmediatez · rects · ANCLA · láser · hover
ESTADO_JS = """() => {
  const g = window.__PP_GAME, fb = g.fanfareBanner;
  const V3 = fb.group.position.constructor;   // THREE.Vector3 sin global
  const cam = new V3();
  g.camera.getWorldPosition(cam);
  const p = fb.group.position;
  const mundo = fb.group.parent
    ? p.clone().applyMatrix4(fb.group.parent.matrixWorld) : p.clone();
  fb.group.updateWorldMatrix(true, false);
  mundo.setFromMatrixPosition(fb.group.matrixWorld);
  const dist = Math.round(mundo.distanceTo(cam) * 1000) / 1000;
  const nrm = new V3(0, 0, 1).applyQuaternion(
    fb.group.getWorldQuaternion(new (fb.group.quaternion.constructor)()));
  const aCara = cam.clone().sub(mundo).normalize();
  return {
    dado: !!g._finDado, pend: !!g._finPend,
    modo: fb.mode, vis: !!fb.group.visible,
    rects: fb.rects.map((r) => r.id),
    local: p.toArray().map((v) => +v.toFixed(3)),
    mundo: mundo.toArray().map((v) => +v.toFixed(3)),
    cam: cam.toArray().map((v) => +v.toFixed(3)),
    rigY: g.rig ? +g.rig.rotation.y.toFixed(3) : null,
    rigP: g.rig ? g.rig.position.toArray().map((v) => +v.toFixed(2)) : null,
    dist, frente: +nrm.dot(aCara).toFixed(3),
    laserL: !!g.menuLines[0].visible, laserR: !!g.menuLines[1].visible,
    hoverR: g._finHover[1], menuOpen: !!g.menuOpen,
  };
}"""

# Apunta el mando i al CENTRO del rect idx del banner (pose real del rayo:
# origen mundo del controlador · dirección deseada al marco del RIG)
APUNTA_JS = """([i, idx]) => {
  const g = window.__PP_GAME, fb = g.fanfareBanner;
  const V3 = fb.mesh.position.constructor;    // THREE.Vector3 sin global
  const Q = fb.mesh.quaternion.constructor;   // THREE.Quaternion sin global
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
  # servidor callado (el log HTTP no mancha la salida de la sonda)
  class Silencioso(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
      pass

  class Servidor(socketserver.TCPServer):
    def handle_error(self, req, cli):
      pass                      # BrokenPipe del headless: ruido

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
        # el arranque XR abre el ARCO del menú principal (flujo normal del
        # salón) — el dueño juega con el arco CERRADO: mismo estado que la
        # partida real antes del fin (y condición del finAct del banner)
        res['cierra'] = await page.evaluate(
            '() => { const g = window.__PP_GAME; ' +
            'const ab = !!g.menuOpen; if (ab) g.closeMenu(); ' +
            'return { abierta: ab, ahora: !!g.menuOpen }; }')
        print('arco:', res['cierra'])
        # gancho de INMEDIATEZ REAL: reloj del coppa→botones (startFanfare →
        # _finAbre) — la queja del dueño es el HUECO entre la copa y el panel
        res['hook'] = await page.evaluate("""() => {
          const g = window.__PP_GAME;
          const sf = g.startFanfare.bind(g), fa = g._finAbre.bind(g);
          const fv = g._finVigila.bind(g);
          g.__ppFinT = { sf: 0, fa: 0, fsf: 0, ffa: 0,
                         farm: 0, fcons: 0, overF: 0, estadoSf: '?' };
          g.startFanfare = (w) => {
            g.__ppFinT.sf = performance.now();
            g.__ppFinT.fsf = g.renderer.info.render.frame;
            g.__ppFinT.estadoSf = g.rules.state;
            sf(w);
          };
          g._finAbre = (w, r) => {
            g.__ppFinT.fa = performance.now();
            g.__ppFinT.ffa = g.renderer.info.render.frame;
            fa(w, r);
          };
          g._finVigila = (dt) => {
            const T = g.__ppFinT;
            const st = g.rules.state;
            const pend = g._finPend
              ? Math.round(g._finPend.t * 1000) / 1000 : null;
            const f = g.renderer.info.render.frame;
            fv(dt);
            const desp = g._finPend
              ? Math.round(g._finPend.t * 1000) / 1000 : null;
            if (T.fsf && f >= T.fsf - 2 && f <= T.fsf + 400) {
              (T.hist = T.hist || []).push(
                [f, st, pend, g._finEstado, g._finDado ? 1 : 0,
                 desp !== pend ? 'X' : '']);
            }
            if (pend === null && desp !== null && !T.farm) {
              T.farm = f; T.armT = desp;
            }
            if (pend !== null && desp === null && !T.fcons) T.fcons = f;
          };
          return 'ok';
        }""")

        # ── 2 · derrota REAL (dos juegos para la máquina, camino del dueño)
        res['derrota1'] = await page.evaluate(DERROTA_JS)
        await page.wait_for_timeout(600)
        res['derrota2'] = await page.evaluate(DERROTA_JS)
        print('derrotas:', res['derrota1'], res['derrota2'])

        # ── 3 · PANEL INMEDIATO (FIN6: t=0, sin aplazamiento)
        await page.wait_for_function(
            '() => window.__PP_GAME._finDado === true', timeout=30000)
        res['ms_fin'] = await page.evaluate(
            '() => Math.round(performance.now() - window.__ppFinT0)')
        res['gap_fin'] = await page.evaluate(
            '() => Math.round(window.__PP_GAME.__ppFinT.fa - ' +
            'window.__PP_GAME.__ppFinT.sf)')
        res['gap_frames'] = await page.evaluate(
            '() => { const T = window.__PP_GAME.__ppFinT; const h = T.hist || [];' +
            'const cambia = h.filter((x, i) => i === 0 || ' +
            'JSON.stringify([x[1], x[2], x[3], x[4]]) !== ' +
            'JSON.stringify([h[i-1][1], h[i-1][2], h[i-1][3], h[i-1][4]]));' +
            'return { ffa: T.ffa, fsf: T.fsf, farm: T.farm, fcons: T.fcons, ' +
            'overF: T.overF, estadoSf: T.estadoSf, armT: T.armT, ' +
            'cambios: cambia.slice(0, 40) }; }')
        await page.wait_for_timeout(600)   # unos frames para ancla+hover
        res['panel'] = await page.evaluate(ESTADO_JS)
        print(f'panel (fin {res["ms_fin"]} ms · copa→botones {res["gap_fin"]} ms '
              f'= {res["gap_frames"]} frames):', res['panel'])

        # ── 6 · HOVER real: apuntar al rect fin:sig
        ids = res['panel'].get('rects') or []
        if 'fin:sig' not in ids:
            print('✗ sin rect fin:sig — el panel no abrió con botones')
        else:
            idx_sig = ids.index('fin:sig')
            res['apunta_sig'] = await page.evaluate(APUNTA_JS, [1, idx_sig])
            print('apunta:', res['apunta_sig'])
            try:
                await page.wait_for_function(
                    f'() => window.__PP_GAME._finHover[1] === {idx_sig}',
                    timeout=15000)
                res['hover_sig'] = True
            except Exception:
                res['hover_sig'] = False
            print('hover fin:sig →', res['hover_sig'],
                  '(gate ANTIGUO lo dejaba en -1)')

            # ── 7 · CLICK real → revancha limpia
            await page.evaluate(SELECT_JS)
            await page.wait_for_timeout(1200)
            res['siguiente'] = await page.evaluate("""() => {
              const g = window.__PP_GAME;
              return { state: g.rules.state, dado: !!g._finDado,
                       datos: !!g._finDatos,
                       banner: g.fanfareBanner.group.visible
                         ? g.fanfareBanner.mode : 'oculto' };
            }""")
            print('tras fin:sig →', res['siguiente'])

        # ── 8 · ESTADÍSTICAS sobre el banner (segundo fin)
        res['derrota3'] = await page.evaluate(DERROTA_JS)
        await page.wait_for_timeout(600)
        res['derrota4'] = await page.evaluate(DERROTA_JS)
        await page.wait_for_function(
            '() => window.__PP_GAME._finDado === true && ' +
            'window.__PP_GAME.fanfareBanner.rects.length > 0', timeout=30000)
        await page.wait_for_timeout(600)
        res['panel2'] = await page.evaluate(ESTADO_JS)
        ids2 = res['panel2'].get('rects') or []
        if 'fin:est' in ids2:
            idx_est = ids2.index('fin:est')
            await page.evaluate(APUNTA_JS, [1, idx_est])
            try:
                await page.wait_for_function(
                    f'() => window.__PP_GAME._finHover[1] === {idx_est}',
                    timeout=15000)
                res['hover_est'] = True
            except Exception:
                res['hover_est'] = False
            await page.evaluate(SELECT_JS)
            await page.wait_for_timeout(1000)
            res['stats'] = await page.evaluate("""() => {
              const g = window.__PP_GAME, fb = g.fanfareBanner;
              return { modo: fb.mode,
                       volver: fb.rects.some((r) => r.id === 'fin:volver') };
            }""")
            print('tras fin:est →', res['stats'],
                  'hover:', res.get('hover_est'))
            # VOLVER → panel
            rv = await page.evaluate("""() => {
              const fb = window.__PP_GAME.fanfareBanner;
              return fb.rects.findIndex((r) => r.id === 'fin:volver');
            }""")
            if rv >= 0:
                await page.evaluate(APUNTA_JS, [1, rv])
                try:
                    await page.wait_for_function(
                        f'() => window.__PP_GAME._finHover[1] === {rv}',
                        timeout=15000)
                    res['hover_volver'] = True
                except Exception:
                    res['hover_volver'] = False
                await page.evaluate(SELECT_JS)
                await page.wait_for_timeout(1000)
                res['vuelve'] = await page.evaluate(
                    '() => window.__PP_GAME.fanfareBanner.mode')
                print('tras fin:volver → modo', res['vuelve'])

        # ── bucle XR vivo
        f1 = await page.evaluate(
            '() => window.__PP_GAME.renderer.info.render.frame')
        await page.wait_for_timeout(1500)
        f2 = await page.evaluate(
            '() => window.__PP_GAME.renderer.info.render.frame')
        res['bucle'] = [f1, f2]
        res['errores'] = errs
        await page.screenshot(
            path=str(RAIZ / 'scripts' / 'probe_out' / 'xrfake_fin.png'))
        await browser.close()

    # ── resumen
    ok = True
    pan = res.get('panel', {})
    if not (pan.get('dado') and pan.get('vis') and pan.get('modo') == 'panel'):
        ok = False; print('  ✗ el panel del fin NO abrió (o no es panel)')
    _gf = res.get('gap_frames') or {}
    _gapf = (_gf.get('ffa', 0) - _gf.get('fsf', 0)) if isinstance(_gf, dict) else 99
    if _gapf > 2:
        ok = False
        print(f'  ✗ copa→botones {_gapf} frames '
              f'({res["gap_fin"]} ms) — debe abrir CON la copa (t=0)')
    if len(pan.get('rects') or []) != 3:
        ok = False; print('  ✗ no hay 3 rects de botones sobre el banner')
    if pan.get('menuOpen'):
        ok = False; print('  ✗ el ARCO está abierto al fin (el dueño juega cerrado)')
    # ANCLA: delante de la cara (dist ≈ 2 m · mirando a la cara)
    if not (1.85 <= pan.get('dist', -1) <= 2.15 and pan.get('frente', -1) > 0.97):
        ok = False; print('  ✗ el banner NO está anclado delante de la cara',
                          pan.get('dist'), pan.get('frente'))
    if abs((pan.get('cam') or [0, 0, 0])[1] - 1.6) > 0.1:
        ok = False; print('  ✗ el banner NO está a la altura de los ojos',
                          pan.get('mundo'), pan.get('cam'))
    if not (pan.get('laserL') and pan.get('laserR')):
        ok = False; print('  ✗ el puntero/láser NO aparece con el panel abierto')
    if not res.get('hover_sig'):
        ok = False; print('  ✗ HOVER fin:sig no llegó (firma del informe del dueño)')
    sig = res.get('siguiente', {})
    if not (sig.get('state') in ('serve', 'rally') and not sig.get('datos')
            and sig.get('banner') == 'oculto'):
        ok = False; print('  ✗ el CLICK real no despachó la revancha', sig)
    if not res.get('hover_est'):
        ok = False; print('  ✗ HOVER fin:est no llegó')
    st = res.get('stats', {})
    if not (st.get('modo') == 'stats' and st.get('volver')):
        ok = False; print('  ✗ ESTADÍSTICAS no abrió la cartela con VOLVER', st)
    if res.get('vuelve') != 'panel':
        ok = False; print('  ✗ VOLVER no devolvió el panel', res.get('vuelve'))
    f1, f2 = res.get('bucle', [-1, -1])
    if f1 == f2:
        ok = False; print(f'  ✗ bucle XR MUERTO (A={f1} B={f2})')
    ok = ok and len(errs) == 0
    print(f'errores: {len(errs)}')
    for t, e in errs[:12]:
        print(' ·', t, ':', e[:300])
    print('PROBE XR-FIN:', 'PASS' if ok else 'FAIL')
    return 0 if ok else 1


if __name__ == '__main__':
    threading.Thread(target=serve, daemon=True).start()
    sys.exit(asyncio.run(main()))
