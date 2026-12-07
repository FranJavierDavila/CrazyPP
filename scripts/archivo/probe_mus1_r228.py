#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""MUS1 · fase 228 · sonda del CONMUTADOR DE MÚSICA — PLACA FIJA DEL SALÓN
(corrección del dueño sobre la fase 227):
  · «por error está vinculado al movimiento del casco y es erróneo» → la
    placa YA NO es hija de la cámara: cuelga del MUNDO, hija de la escena.
  · «debe estar en una esquina superior izquierda del escenario del hall
    fijo siempre» → pared izquierda (x −3,05) hacia el frente (z −4,30),
    centro a 2,38 m (sobre la banda ámbar, bajo el techo 2,85), normal +X
    (rotY ½π) y 0,44 m de lado. FIJA: mover/rotar el casco NO la mueve NI
    la gira un milímetro.
  · desde el spawn (0, 1,6, 0 mirando a −Z) se ve arriba a la izquierda
    (proyección al cuadrante superior-izquierdo del lienzo).
  · interacción intacta: rayo del mando a ~5,3 m (far 12) conmuta, pulse
    devuelve true y consume el clic; escritorio = pointerdown con radio
    angular REAL (½·escala); el mute se LIBERA al salir de la partida.
Salidas: scripts/probe_out/mus1_*.png + resumen PASS/FAIL."""
import asyncio
import functools
import http.server
import socketserver
import threading
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
SAL = RAIZ / 'scripts' / 'probe_out'
SAL.mkdir(exist_ok=True)
PUERTO = 3131
POS = (-2.97, 2.38, -4.30)


def sirve():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler,
                                directory=str(RAIZ / 'public'))
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(('127.0.0.1', PUERTO), handler) as httpd:
        httpd.serve_forever()


async def main():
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
        if not cond:
            fallos.append(nombre)

    async with async_playwright() as p:
        b = await p.chromium.launch(args=[
            '--enable-unsafe-swiftshader',
            '--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width': 1280, 'height': 800})
        pg.on('pageerror', lambda e: res['errores'].append(str(e)[:220]))
        await pg.add_init_script("localStorage.setItem('pp_lang','es');"
            "localStorage.setItem('pp_perfil_v1','{\"pais\":\"ES\"}');"
            "localStorage.setItem('pp_player_name','Xavier');")
        await pg.goto(f'http://127.0.0.1:{PUERTO}/game.html',
                      wait_until='domcontentloaded')
        await pg.wait_for_function(
            '() => window.__PP_GAME && window.__PP_VERSION', timeout=60000)
        await pg.wait_for_timeout(2000)
        res['version'] = await pg.evaluate('() => window.__PP_VERSION')
        afirmar('version_mus1', res['version'] == '3.11.20-HIGI1',
                res['version'])

        # ══ 1 · HIJA DEL MUNDO (nunca de la cámara) + pose fija ══
        r0 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const m = g._musPartida && g._musPartida.mesh;
          if (!m) return null;
          m.updateMatrixWorld(true);
          const e = m.matrixWorld.elements;   // translación = columnas 12..14
          return {
            padreCam: m.parent === g.camera,
            padreEscena: m.parent === g.scene,
            x: +e[12].toFixed(3), y: +e[13].toFixed(3), z: +e[14].toFixed(3),
            escala: +m.scale.x.toFixed(3),
            rotY: +m.rotation.y.toFixed(4),
            depthTest: m.material.depthTest,
            renderOrder: m.renderOrder,
          };
        }""")
        afirmar('hija_del_mundo', r0 and r0['padreEscena'] and
                not r0['padreCam'], str(r0))
        afirmar('pose_fija', r0 and
                abs(r0['x'] - POS[0]) < 0.01 and
                abs(r0['y'] - POS[1]) < 0.01 and
                abs(r0['z'] - POS[2]) < 0.01 and
                abs(r0['escala'] - 0.44) < 0.005 and
                abs(r0['rotY'] - 1.5708) < 0.01, str(r0))
        afirmar('depth_test_normal', r0 and r0['depthTest'] is True and
                r0['renderOrder'] == 0, str(r0))

        # ══ 2 · PARTIDA VIVA: visible + cuadrante superior-izquierdo ══
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          window.__pp2DPlay = true;
          if (g.inHall) { try { g.exitHall(); } catch (e) { /* */ } }
          try { g.closeMenu(); } catch (e) { /* */ }
          g.mode = 'match';
          g.rules.mode = 'match';
          g.rules.startMatch('match');
          g.resetToss();
        }""")
        await pg.wait_for_timeout(800)
        # pose de spawn + proyección EN EL MISMO tick (el bucle vivo no
        # re-posiciona la cámara entre medias — medida determinista)
        r1 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const V3 = g.camera.position.constructor;
          g.rig.position.set(0, 0, 0);
          g.rig.rotation.set(0, 0, 0);
          g.camera.position.set(0, 1.6, 0);
          g.camera.rotation.set(0, 0, 0);
          g.rig.updateMatrixWorld(true);
          const m = g._musPartida.mesh;
          m.updateMatrixWorld(true);
          const w = new V3().setFromMatrixPosition(m.matrixWorld);
          const v = w.clone().project(g.camera);
          return {
            vis: m.visible,
            sx: v.x * 0.5 + 0.5, sy: -v.y * 0.5 + 0.5,
            dist: +w.distanceTo(new V3(0, 1.6, 0)).toFixed(2),
          };
        }""")
        vis = r1['vis']
        afirmar('visible_en_partida', vis is True, str(vis))
        afirmar('esquina_sup_izq', r1['sx'] < 0.45 and r1['sy'] < 0.45,
                str(r1))
        afirmar('distancia_spawn', 4.8 < r1['dist'] < 5.8, str(r1['dist']))

        # ══ 3 · EL BUG DEL DUEÑO: el casco SE MUEVE — la placa NO ══
        prev = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const m = g._musPartida.mesh;
          m.updateMatrixWorld(true);
          const e = m.matrixWorld.elements;
          return [e[12], e[13], e[14], m.rotation.y];
        }""")
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g.rig.position.set(0.7, 0, -0.5);
          g.rig.rotation.set(0, 0.6, 0);
          g.camera.position.set(0, 1.2, 0.4);
          g.camera.rotation.set(0.25, -0.4, 0.1);
        }""")
        await pg.wait_for_timeout(400)
        post = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const m = g._musPartida.mesh;
          m.updateMatrixWorld(true);
          const e = m.matrixWorld.elements;
          return [e[12], e[13], e[14], m.rotation.y];
        }""")
        fija = all(abs(a - b_) < 0.002 for a, b_ in zip(prev, post))
        afirmar('fija_al_mover_casco', fija, f'{prev} → {post}')

        # ══ 4 · RAYO VR desde la mano: apunta → conmuta; falla → no ══
        # OJO r228: los targetRay de three.js tienen matrixAutoUpdate =
        # false (su pose la escribe XR en .matrix cada frame) — la pose se
        # compone EN .matrix, no en position/quaternion.
        # pose de spawn restaurada para el tramo (determinismo)
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g.rig.position.set(0, 0, 0);
          g.rig.rotation.set(0, 0, 0);
          g.rig.updateMatrixWorld(true);
        }""")
        rayo = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const V3 = g.camera.position.constructor;   // THREE.Vector3 vivo
          const M4 = g.rig.matrix.constructor;        // THREE.Matrix4 vivo
          const QQ = g.rig.quaternion.constructor;    // THREE.Quaternion
          const ray = g.rays[0];
          const pos = new V3(0.35, 1.0, 0.30);
          const dir = new V3(-2.97, 2.38, -4.30).sub(pos).normalize();
          const quat = new QQ().setFromUnitVectors(new V3(0, 0, -1), dir);
          ray.matrix.compose(pos, quat, new V3(1, 1, 1));
          ray.matrixWorld.copy(ray.matrix);   // padre (rig) en identidad
          ray.updateMatrixWorld(true);
          const hit = g._musPartidaRay(0);
          const far = g._musPRay ? g._musPRay.far : null;
          const pulsa = g._musPartidaPulsa(0);
          return { hit, far, pulsa,
                   mute: g.audio.musMutePartida,
                   texOff: g._musPartida.mesh.material.map ===
                           g._musPartida.texOff,
                   msg: String(g.rules.message || '') };
        }""")
        afirmar('rayo_lejano_acierta', rayo['hit'] and rayo['pulsa'],
                str(rayo))
        afirmar('far_cubre_pared', rayo['far'] is not None and
                rayo['far'] >= 5.5, str(rayo['far']))
        afirmar('mute_activado', rayo['mute'] is True, str(rayo['mute']))
        afirmar('arte_mute', rayo['texOff'] is True, str(rayo['texOff']))
        afirmar('mensaje_es', 'partida' in rayo['msg'].lower(),
                rayo['msg'])
        # segundo pulse → vuelve al estado previo
        rayo2 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const ok = g._musPartidaPulsa(0);
          return { ok, mute: g.audio.musMutePartida };
        }""")
        afirmar('segundo_pulse_apaga', rayo2['ok'] and
                rayo2['mute'] is False, str(rayo2))
        # rayo a otro lado NO consume
        fallo = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const V3 = g.camera.position.constructor;
          const QQ = g.rig.quaternion.constructor;
          const ray = g.rays[0];
          ray.matrix.compose(new V3(0.35, 1.0, 0.30), new QQ(),
                             new V3(1, 1, 1));   // mira a −Z recto: a la mesa
          ray.matrixWorld.copy(ray.matrix);
          ray.updateMatrixWorld(true);
          return g._musPartidaPulsa(0);
        }""")
        afirmar('rayo_fuera_no_conmuta', fallo is False, str(fallo))

        # ══ 5 · ESCRITORIO: pointerdown SINTÉTICO en el MISMO tick ══
        # (evita la carrera: el bucle vivo no re-pone la cámara entre la
        # proyección y el evento)
        clic = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const V3 = g.camera.position.constructor;   // THREE.Vector3 vivo
          g.rig.position.set(0, 0, 0);
          g.rig.rotation.set(0, 0, 0);
          g.camera.position.set(0, 1.6, 0);
          g.camera.rotation.set(0, 0, 0);
          g.rig.updateMatrixWorld(true);
          const m = g._musPartida.mesh;
          m.updateMatrixWorld(true);
          const v = new V3().setFromMatrixPosition(m.matrixWorld)
            .project(g.camera);
          const x = (v.x * 0.5 + 0.5) * innerWidth;
          const y = (-v.y * 0.5 + 0.5) * innerHeight;
          g.audio.setMusMutePartida(false);
          const cv = g.renderer.domElement;
          cv.dispatchEvent(new PointerEvent('pointerdown', {
            clientX: x, clientY: y, bubbles: true, pointerId: 1 }));
          const trasCentro = g.audio.musMutePartida;
          g.audio.setMusMutePartida(false);
          cv.dispatchEvent(new PointerEvent('pointerdown', {
            clientX: x + 300, clientY: y + 200, bubbles: true,
            pointerId: 2 }));
          return { x, y, trasCentro, trasLejos: g.audio.musMutePartida };
        }""")
        afirmar('pointerdown_conmuta', clic['trasCentro'] is True,
                str(clic))
        afirmar('clic_lejano_no_conmuta', clic['trasLejos'] is False,
                str(clic))

        # ══ 6 · CAPTURA VISUAL para el dueño ══
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g.rig.position.set(0, 0, 0);
          g.rig.rotation.set(0, 0, 0);
          g.camera.position.set(0, 1.6, 0);
          g.camera.rotation.set(0, 0, 0);
        }""")
        await pg.wait_for_timeout(300)
        await pg.screenshot(path=str(SAL / 'mus1_escena.png'))

        # ══ 7 · SALIR DE PARTIDA: placa fuera + mute LIBERADO ══
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g.audio.setMusMutePartida(true);   // deja el mute puesto a posta
          g.menuOpen = true;                 // «dejar de ser partida viva»
        }""")
        await pg.wait_for_timeout(300)
        fin = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          return { vis: g._musPartida.mesh.visible,
                   mute: g.audio.musMutePartida };
        }""")
        afirmar('al_salir_oculta_y_libera', fin['vis'] is False and
                fin['mute'] is False, str(fin))

        await b.close()

    res['errores_n'] = len(res['errores'])
    afirmar('sin_pageerrors', not res['errores'], str(res['errores'][:3]))
    print('\n═══════ RESUMEN probe_mus1_r228 ═══════')
    for k, v in res.items():
        if k != 'errores':
            print(f'  {k}: {v}')
    print(f'  errores: {res["errores_n"]}')
    if fallos:
        print(f'FALLOS ({len(fallos)}): {fallos}')
        return 1
    print('TODOS PASS')
    return 0


if __name__ == '__main__':
    import sys
    sys.exit(asyncio.run(main()))
