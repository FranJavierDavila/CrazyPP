#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""MUS2 · fase 230 · sonda del CONMUTADOR DE MÚSICA — PARED DE ATRÁS +
RAYO SELECTOR DESDE LA PALA (peticiones del dueño sobre la fase 229):
  · «el icono de silenciar la sala que esté en la pared que tiene el
    jugador a sus espaldas» → la placa deja la pared izquierda (x −2,97 ·
    z −4,30) y cuelga de la PARED TRASERA (DIMS.roomBackZ 2,35):
    x −1,20 · y 2,38 · z 2,28 (7 cm dentro), rotY π (normal −Z, cara al
    salón), 0,44 m de lado. HIJA DE LA ESCENA, fija SIEMPRE: mover/rotar
    el casco no la mueve ni un milímetro.
  · «que aparezca el rayo selector desde la pala cuando enfoque en su
    dirección» → haz propio por mando (gemelo del láser del menú) que
    nace en el mando y llega a la placa cuando el rayo la busca
    (≤0,55 m del centro en el plano de la pared), engorda 1,7× + cursor
    + tick + háptico al pisarla; NO aparece en el rally normal (rayo a
    −Z), ni con menú abierto, ni con el panel del fin (nada de dobles
    haces). El gatillo sigue consumiendo igual (r227 intacto).
  · interacción intacta: rayo a ~2,9 m (far 12) conmuta, pulse devuelve
    true; escritorio = pointerdown (cámara girada a la pared); el mute
    se LIBERA al salir de la partida.
Salidas: scripts/probe_out/mus2_*.png + resumen PASS/FAIL."""
import asyncio
import functools
import http.server
import socketserver
import threading
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
SAL = RAIZ / 'scripts' / 'probe_out'
SAL.mkdir(exist_ok=True)
PUERTO = 3132
POS = (-1.20, 2.38, 2.28)      # pared trasera (roomBackZ 2,35 − 0,07)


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
        afirmar('version_mus2', res['version'] == '3.11.20-HIGI1',
                res['version'])

        # ══ 1 · HIJA DEL MUNDO (nunca de la cámara) + pose en la trasera ══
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
        afirmar('pose_pared_trasera', r0 and
                abs(r0['x'] - POS[0]) < 0.01 and
                abs(r0['y'] - POS[1]) < 0.01 and
                abs(r0['z'] - POS[2]) < 0.01 and
                abs(r0['escala'] - 0.44) < 0.005 and
                abs(r0['rotY'] - 3.1416) < 0.01, str(r0))
        afirmar('depth_test_normal', r0 and r0['depthTest'] is True and
                r0['renderOrder'] == 0, str(r0))

        # ══ 2 · PARTIDA VIVA: visible · DETRÁS del jugador · mitad izq. ══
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
          // cara de la placa mirando al salón: normal −Z (rotY π)
          return {
            vis: m.visible,
            detras: w.z > g.camera.position.z,   // pared a las espaldas
            mitadIzq: w.x < 0,                   // continuidad «izquierda»
            alto: w.y > 2.0 && w.y < 2.85,
            dist: +w.distanceTo(new V3(0, 1.6, 0)).toFixed(2),
            hazN: g._musPartida.haz ? g._musPartida.haz.length : 0,
            puntoN: g._musPartida.punto ? g._musPartida.punto.length : 0,
          };
        }""")
        afirmar('visible_en_partida', r1['vis'] is True, str(r1['vis']))
        afirmar('pared_trasera_detras', r1['detras'] is True, str(r1))
        afirmar('mitad_izquierda_alta', r1['mitadIzq'] and r1['alto'],
                str(r1))
        afirmar('distancia_spawn', 2.2 < r1['dist'] < 3.2, str(r1['dist']))
        afirmar('haz_y_cursor_por_mando', r1['hazN'] == 2 and
                r1['puntoN'] == 2, str(r1))

        # ══ 3 · EL CASCO SE MUEVE — la placa NO (fija siempre) ══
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

        # ══ 4 · RAYO VR: apunta a la placa → conmuta (gatillo intacto) ══
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g.rig.position.set(0, 0, 0);
          g.rig.rotation.set(0, 0, 0);
          g.rig.updateMatrixWorld(true);
        }""")
        rayo = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const V3 = g.camera.position.constructor;
          const QQ = g.rig.quaternion.constructor;
          const ray = g.rays[0];
          const pos = new V3(0.35, 1.0, 0.30);
          const dir = new V3(-1.20, 2.38, 2.28).sub(pos).normalize();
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
        afirmar('rayo_acierta_trasera', rayo['hit'] and rayo['pulsa'],
                str(rayo))
        afirmar('far_cubre_distancia', rayo['far'] is not None and
                rayo['far'] >= 3.5, str(rayo['far']))
        afirmar('mute_activado', rayo['mute'] is True, str(rayo['mute']))
        afirmar('arte_mute', rayo['texOff'] is True, str(rayo['texOff']))
        afirmar('mensaje_es', 'partida' in rayo['msg'].lower(),
                rayo['msg'])
        rayo2 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const ok = g._musPartidaPulsa(0);
          return { ok, mute: g.audio.musMutePartida };
        }""")
        afirmar('segundo_pulse_apaga', rayo2['ok'] and
                rayo2['mute'] is False, str(rayo2))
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

        # ══ 5 · EL HAZ DEL APUNTADO (r230) ══
        # 5a · rayo hacia la placa → tick → haz NACE en el mando y LLEGA,
        #     engorda 1,7× y cursor visible (exacto).
        hazA = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const V3 = g.camera.position.constructor;
          const QQ = g.rig.quaternion.constructor;
          const ray = g.rays[0];
          const pos = new V3(0.35, 1.0, 0.30);
          const dir = new V3(-1.20, 2.38, 2.28).sub(pos).normalize();
          const quat = new QQ().setFromUnitVectors(new V3(0, 0, -1), dir);
          ray.matrix.compose(pos, quat, new V3(1, 1, 1));
          ray.matrixWorld.copy(ray.matrix);
          ray.updateMatrixWorld(true);
          g._musPartidaTick();
          const mp = g._musPartida;
          const haz = mp.haz[0];
          return { vis: haz.visible,
                   grosor: +haz.scale.x.toFixed(2),
                   largo: +haz.scale.z.toFixed(2),
                   nace: haz.position.distanceTo(pos) < 0.01,
                   cursor: mp.punto[0].visible,
                   foco: mp.foco[0],
                   enPlaca: Math.abs(haz.position.x + haz.scale.z *
                     (dir.x) * -1 - 0) === 0 };
        }""")
        afirmar('haz_nace_al_buscar', hazA['vis'] and hazA['nace'] and
                hazA['largo'] > 2.5, str(hazA))
        afirmar('haz_engorda_exacto', hazA['grosor'] == 1.7 and
                hazA['cursor'] and hazA['foco'], str(hazA))
        # 5b · rayo CERCA (0,40 m al lado del centro) → haz acompaña sin
        #     engordar, cursor fuera.
        hazB = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const V3 = g.camera.position.constructor;
          const QQ = g.rig.quaternion.constructor;
          const ray = g.rays[0];
          const pos = new V3(0.35, 1.0, 0.30);
          const obj = new V3(-1.20 + 0.40, 2.38, 2.28);
          const dir = obj.sub(pos).normalize();
          const quat = new QQ().setFromUnitVectors(new V3(0, 0, -1), dir);
          ray.matrix.compose(pos, quat, new V3(1, 1, 1));
          ray.matrixWorld.copy(ray.matrix);
          ray.updateMatrixWorld(true);
          g._musPartidaTick();
          const mp = g._musPartida;
          return { vis: mp.haz[0].visible,
                   grosor: +mp.haz[0].scale.x.toFixed(2),
                   cursor: mp.punto[0].visible,
                   foco: mp.foco[0] };
        }""")
        afirmar('haz_cerca_acompana', hazB['vis'] and hazB['grosor'] == 1.0
                and not hazB['cursor'] and not hazB['foco'], str(hazB))
        # 5c · rayo LEJOS de la placa (0,80 m al lado) → sin haz.
        hazC = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const V3 = g.camera.position.constructor;
          const QQ = g.rig.quaternion.constructor;
          const ray = g.rays[0];
          const pos = new V3(0.35, 1.0, 0.30);
          const obj = new V3(-1.20 + 0.80, 2.38, 2.28);
          const dir = obj.sub(pos).normalize();
          const quat = new QQ().setFromUnitVectors(new V3(0, 0, -1), dir);
          ray.matrix.compose(pos, quat, new V3(1, 1, 1));
          ray.matrixWorld.copy(ray.matrix);
          ray.updateMatrixWorld(true);
          g._musPartidaTick();
          const mp = g._musPartida;
          return { vis: mp.haz[0].visible,
                   cursor: mp.punto[0].visible };
        }""")
        afirmar('haz_lejos_apagado', hazC['vis'] is False and
                hazC['cursor'] is False, str(hazC))
        # 5d · rayo al RALLY (a −Z, la mesa) → sin haz: el selector sólo
        #     vive mirando a SU pared.
        hazD = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const V3 = g.camera.position.constructor;
          const QQ = g.rig.quaternion.constructor;
          const ray = g.rays[0];
          ray.matrix.compose(new V3(0.35, 1.0, 0.30), new QQ(),
                             new V3(1, 1, 1));
          ray.matrixWorld.copy(ray.matrix);
          ray.updateMatrixWorld(true);
          g._musPartidaTick();
          const mp = g._musPartida;
          return { vis: mp.haz[0].visible, vis1: mp.haz[1].visible };
        }""")
        afirmar('haz_no_en_rally', hazD['vis'] is False and
                hazD['vis1'] is False, str(hazD))
        # 5e · con MENÚ abierto no hay doble haz (el menú trae el suyo).
        hazE = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g.menuOpen = true;
          g._musPartidaTick();
          const mp = g._musPartida;
          const r = { vis: mp.haz[0].visible, placa: mp.mesh.visible };
          g.menuOpen = false;
          g._musPartidaTick();
          return r;
        }""")
        afirmar('sin_doble_haz_con_menu', hazE['vis'] is False,
                str(hazE))

        # ══ 6 · ESCRITORIO: pointerdown (cámara GIRADA a la pared) ══
        clic = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const V3 = g.camera.position.constructor;
          g.rig.position.set(0, 0, 0);
          g.rig.rotation.set(0, Math.PI, 0);   // el jugador se gira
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
        afirmar('pointerdown_conmuta_girado', clic['trasCentro'] is True,
                str(clic))
        afirmar('clic_lejano_no_conmuta', clic['trasLejos'] is False,
                str(clic))

        # ══ 7 · CAPTURA VISUAL para el dueño (haz encendido hacia la placa)
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const V3 = g.camera.position.constructor;
          const QQ = g.rig.quaternion.constructor;
          g.rig.position.set(0, 0, 0);
          g.rig.rotation.set(0, 0, 0);
          g.camera.position.set(0, 1.6, 0);
          g.camera.rotation.set(0, 0, 0);
          const ray = g.rays[0];
          const pos = new V3(0.35, 1.0, 0.30);
          const dir = new V3(-1.20, 2.38, 2.28).sub(pos).normalize();
          const quat = new QQ().setFromUnitVectors(new V3(0, 0, -1), dir);
          ray.matrix.compose(pos, quat, new V3(1, 1, 1));
          ray.matrixWorld.copy(ray.matrix);
          ray.updateMatrixWorld(true);
          g._musPartidaTick();
          // cámara mirando a la pared de atrás para la foto
          g.rig.rotation.set(0, Math.PI, 0);
          g.rig.updateMatrixWorld(true);
        }""")
        await pg.wait_for_timeout(300)
        await pg.screenshot(path=str(SAL / 'mus2_pared_trasera.png'))

        # ══ 8 · SALIR DE PARTIDA: placa fuera, haz fuera + mute LIBERADO ══
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g.audio.setMusMutePartida(true);   // deja el mute puesto a posta
          g.menuOpen = true;                 // «dejar de ser partida viva»
        }""")
        await pg.wait_for_timeout(300)
        fin = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          return { vis: g._musPartida.mesh.visible,
                   haz: g._musPartida.haz[0].visible,
                   mute: g.audio.musMutePartida };
        }""")
        afirmar('al_salir_todo_apagado', fin['vis'] is False and
                fin['haz'] is False and fin['mute'] is False, str(fin))

        await b.close()

    res['errores_n'] = len(res['errores'])
    afirmar('sin_pageerrors', not res['errores'], str(res['errores'][:3]))
    print('\n═══════ RESUMEN probe_mus2_r229 ═══════')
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
