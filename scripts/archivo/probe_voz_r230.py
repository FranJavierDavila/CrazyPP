#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""VOZ1 · fase 231 · sonda del CONMUTADOR DE LA VOZ (megáfono del
marcador) — GEMELA de la placa de la música en la pared de atrás
(petición del dueño sobre la fase 230):
  · «un icono para activar o mutear la voz que canta los puntos… con un
    comportamiento similar y a su lado» → segunda placa HERMANA en la
    MISMA pared trasera: x −1,84 (0,64 m al lado de la de la música,
    20 cm de aire entre bordes), y 2,38 · z 2,28 · rotY π · 0,44 m,
    medallón VERDE con megáfono. HIJA DE LA ESCENA, fija SIEMPRE.
  · mute del MEGÁFONO del marcador (chime + locución de announce()) —
    TRANSITORIO como el de la música: se LIBERA al salir de la partida y
    la preferencia persistente ppxr_voz_v1 (setVoice) queda INTACTA.
  · HAZ compartido: el rayo selector (gemelo del láser del menú) elige
    la placa MÁS CERCANA de las dos — engorda 1,7× + cursor al pisar la
    de la voz también; gatillo y pointerdown conmutan la placa pisada
    (raycaster por placa, jamás doble conmutación).
  · REGRESIÓN de la música: su placa sigue conmutando su mute y el haz
    sigue llegando a ella (la gemela no la estorba).
Salidas: scripts/probe_out/voz_*.png + resumen PASS/FAIL."""
import asyncio
import functools
import http.server
import socketserver
import threading
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
SAL = RAIZ / 'scripts' / 'probe_out'
SAL.mkdir(exist_ok=True)
PUERTO = 3134
VOZ = (-1.84, 2.38, 2.28)     # placa de la voz (r231)
MUS = (-1.20, 2.38, 2.28)     # placa de la música (r230, intacta)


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
        afirmar('version_voz1', res['version'] == '3.11.20-HIGI1',
                res['version'])

        # ══ 1 · HIJA DEL MUNDO + pose en la trasera, AL LADO de la música ══
        r0 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const v = g._vozPartida && g._vozPartida.mesh;
          const m = g._musPartida && g._musPartida.mesh;
          if (!v || !m) return null;
          v.updateMatrixWorld(true); m.updateMatrixWorld(true);
          const ev = v.matrixWorld.elements;
          const em = m.matrixWorld.elements;
          const dx = ev[12] - em[12], dy = ev[13] - em[13],
                dz = ev[14] - em[14];
          return {
            padreCam: v.parent === g.camera,
            padreEscena: v.parent === g.scene,
            x: +ev[12].toFixed(3), y: +ev[13].toFixed(3),
            z: +ev[14].toFixed(3),
            escala: +v.scale.x.toFixed(3), rotY: +v.rotation.y.toFixed(4),
            depthTest: v.material.depthTest, renderOrder: v.renderOrder,
            sep: +Math.sqrt(dx * dx + dy * dy + dz * dz).toFixed(3),
            mismoY: Math.abs(dy) < 0.005, mismoZ: Math.abs(dz) < 0.005,
            texOn: v.material.map === g._vozPartida.texOn,
            texOffDistinta: g._vozPartida.texOff !== g._vozPartida.texOn,
          };
        }""")
        afirmar('hija_del_mundo', r0 and r0['padreEscena'] and
                not r0['padreCam'], str(r0))
        afirmar('pose_pared_trasera', r0 and
                abs(r0['x'] - VOZ[0]) < 0.01 and
                abs(r0['y'] - VOZ[1]) < 0.01 and
                abs(r0['z'] - VOZ[2]) < 0.01 and
                abs(r0['escala'] - 0.44) < 0.005 and
                abs(r0['rotY'] - 3.1416) < 0.01, str(r0))
        afirmar('depth_test_normal', r0 and r0['depthTest'] is True and
                r0['renderOrder'] == 0, str(r0))
        afirmar('al_lado_de_la_musica', r0 and
                abs(r0['sep'] - 0.64) < 0.02 and r0['mismoY'] and
                r0['mismoZ'], str(r0 and r0['sep']))
        afirmar('arte_horneado', r0 and r0['texOn'] and
                r0['texOffDistinta'], str(r0))

        # ══ 2 · PARTIDA VIVA: LAS DOS visibles, la voz detrás + mitad izq. ══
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
          const v = g._vozPartida.mesh;
          v.updateMatrixWorld(true);
          const w = new V3().setFromMatrixPosition(v.matrixWorld);
          return {
            vis: v.visible,
            visMus: g._musPartida.mesh.visible,
            detras: w.z > g.camera.position.z,
            mitadIzq: w.x < 0,
            alto: w.y > 2.0 && w.y < 2.85,
            dist: +w.distanceTo(new V3(0, 1.6, 0)).toFixed(2),
            hazN: g._musPartida.haz ? g._musPartida.haz.length : 0,
          };
        }""")
        afirmar('visible_en_partida', r1['vis'] is True and
                r1['visMus'] is True, str(r1))
        afirmar('pared_trasera_detras', r1['detras'] is True, str(r1))
        afirmar('mitad_izquierda_alta', r1['mitadIzq'] and r1['alto'],
                str(r1))
        afirmar('distancia_spawn', 2.2 < r1['dist'] < 3.2, str(r1['dist']))
        afirmar('haz_compartido_por_mando', r1['hazN'] == 2, str(r1))

        # ══ 3 · EL CASCO SE MUEVE — la placa de la VOZ NO (fija siempre) ══
        prev = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const v = g._vozPartida.mesh;
          v.updateMatrixWorld(true);
          const e = v.matrixWorld.elements;
          return [e[12], e[13], e[14], v.rotation.y];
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
          const v = g._vozPartida.mesh;
          v.updateMatrixWorld(true);
          const e = v.matrixWorld.elements;
          return [e[12], e[13], e[14], v.rotation.y];
        }""")
        fija = all(abs(a - b_) < 0.002 for a, b_ in zip(prev, post))
        afirmar('fija_al_mover_casco', fija, f'{prev} → {post}')

        # ══ 4 · RAYO VR a la VOZ → conmuta el MEGÁFONO (gatillo) ══
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g.rig.position.set(0, 0, 0);
          g.rig.rotation.set(0, 0, 0);
          g.rig.updateMatrixWorld(true);
        }""")
        voz_prev = await pg.evaluate("() => window.__PP_GAME.audio.voice")
        ls_prev = await pg.evaluate(
            "() => localStorage.getItem('ppxr_voz_v1')")
        rayo = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const V3 = g.camera.position.constructor;
          const QQ = g.rig.quaternion.constructor;
          const ray = g.rays[0];
          const pos = new V3(0.35, 1.0, 0.30);
          const dir = new V3(-1.84, 2.38, 2.28).sub(pos).normalize();
          const quat = new QQ().setFromUnitVectors(new V3(0, 0, -1), dir);
          ray.matrix.compose(pos, quat, new V3(1, 1, 1));
          ray.matrixWorld.copy(ray.matrix);   // padre (rig) en identidad
          ray.updateMatrixWorld(true);
          const hit = g._vozPartidaRay(0);
          const pulsa = g._vozPartidaPulsa(0);
          return { hit, pulsa,
                   mute: g.audio.vozMutePartida,
                   musMute: g.audio.musMutePartida,
                   texOff: g._vozPartida.mesh.material.map ===
                           g._vozPartida.texOff,
                   msg: String(g.rules.message || '') };
        }""")
        afirmar('rayo_acierta_voz', rayo['hit'] and rayo['pulsa'],
                str(rayo))
        afirmar('voz_mute_activado', rayo['mute'] is True, str(rayo))
        afirmar('musica_no_tocada', rayo['musMute'] is False, str(rayo))
        afirmar('arte_mute_voz', rayo['texOff'] is True, str(rayo))
        afirmar('mensaje_voz_es',
                'voz del marcador' in rayo['msg'].lower(), rayo['msg'])
        # la preferencia PERSISTENTE del megáfono queda INTACTA (r231)
        voz_post = await pg.evaluate("() => window.__PP_GAME.audio.voice")
        ls_post = await pg.evaluate(
            "() => localStorage.getItem('ppxr_voz_v1')")
        afirmar('preferencia_intacta', voz_prev is voz_post and
                voz_prev is True and ls_prev == ls_post,
                f'{voz_prev}/{ls_prev} → {voz_post}/{ls_post}')
        rayo2 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const ok = g._vozPartidaPulsa(0);
          return { ok, mute: g.audio.vozMutePartida };
        }""")
        afirmar('segundo_pulse_apaga_voz', rayo2['ok'] and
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
          return g._vozPartidaPulsa(0);
        }""")
        afirmar('rayo_fuera_no_conmuta_voz', fallo is False, str(fallo))

        # ══ 5 · SIN CRUCE DE PLACAS: el rayo a la VOZ no conmuta la MÚSICA
        #    y el rayo a la MÚSICA sigue conmutando la música (regresión) ══
        cruce = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const V3 = g.camera.position.constructor;
          const QQ = g.rig.quaternion.constructor;
          const ray = g.rays[0];
          const apunta = (tx, ty, tz) => {
            const pos = new V3(0.35, 1.0, 0.30);
            const dir = new V3(tx, ty, tz).sub(pos).normalize();
            const quat = new QQ().setFromUnitVectors(new V3(0, 0, -1), dir);
            ray.matrix.compose(pos, quat, new V3(1, 1, 1));
            ray.matrixWorld.copy(ray.matrix);
            ray.updateMatrixWorld(true);
          };
          apunta(-1.84, 2.38, 2.28);          // a la VOZ
          const musConRayoVoz = g._musPartidaPulsa(0);
          apunta(-1.20, 2.38, 2.28);          // a la MÚSICA
          const musConRayoMus = g._musPartidaPulsa(0);
          const vozConRayoMus = g._vozPartidaPulsa(0);
          return { musConRayoVoz, musConRayoMus, vozConRayoMus,
                   musMute: g.audio.musMutePartida,
                   vozMute: g.audio.vozMutePartida };
        }""")
        afirmar('sin_cruce_rayo_voz_a_musica', cruce['musConRayoVoz'] is
                False, str(cruce))
        afirmar('musica_regresion_ok', cruce['musConRayoMus'] is True and
                cruce['musMute'] is True and
                cruce['vozConRayoMus'] is False and
                cruce['vozMute'] is False, str(cruce))
        await pg.evaluate("() => window.__PP_GAME.audio.setMusMutePartida(false)")

        # ══ 6 · EL MEGÁFONO CALLA DE VERDAD (announce respeta el mute) ══
        mega = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const a = g.audio;
          let llamadas = 0;
          const orig = a.voicePlan.bind(a);
          a.voicePlan = (t) => { llamadas++; return orig(t); };
          try {
            a.setVozMutePartida(true);
            a.announce('7-4, saque para ti', true);   // con mute: calla
            const conMute = llamadas;
            a.setVozMutePartida(false);
            a.announce('7-4, saque para ti', true);   // sin mute: habla
            const sinMute = llamadas;
            return { conMute, sinMute };
          } finally {
            a.voicePlan = orig;   // jamás dejamos el parche puesto
            a.setVozMutePartida(false);
          }
        }""")
        afirmar('megafono_calla_con_mute', mega['conMute'] == 0,
                str(mega))
        afirmar('megafono_habla_sin_mute', mega['sinMute'] >= 1,
                str(mega))

        # ══ 7 · EL HAZ COMPARTIDO: nace hacia la VOZ, engorda al pisarla ══
        hazA = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const V3 = g.camera.position.constructor;
          const QQ = g.rig.quaternion.constructor;
          const ray = g.rays[0];
          const pos = new V3(0.35, 1.0, 0.30);
          const dir = new V3(-1.84, 2.38, 2.28).sub(pos).normalize();
          const quat = new QQ().setFromUnitVectors(new V3(0, 0, -1), dir);
          ray.matrix.compose(pos, quat, new V3(1, 1, 1));
          ray.matrixWorld.copy(ray.matrix);
          ray.updateMatrixWorld(true);
          g._musPartidaTick();
          const mp = g._musPartida;
          return { vis: mp.haz[0].visible,
                   grosor: +mp.haz[0].scale.x.toFixed(2),
                   largo: +mp.haz[0].scale.z.toFixed(2),
                   nace: mp.haz[0].position.distanceTo(pos) < 0.01,
                   cursor: mp.punto[0].visible,
                   foco: mp.foco[0],
                   cursorEnVoz: Math.abs(mp.punto[0].position.x -
                     (-1.84)) < 0.02 &&
                     Math.abs(mp.punto[0].position.y - 2.38) < 0.02 };
        }""")
        afirmar('haz_nace_hacia_voz', hazA['vis'] and hazA['nace'] and
                hazA['largo'] > 2.5, str(hazA))
        afirmar('haz_engorda_cursor_en_voz', hazA['grosor'] == 1.7 and
                hazA['cursor'] and hazA['foco'] and hazA['cursorEnVoz'],
                str(hazA))
        hazB = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const V3 = g.camera.position.constructor;
          const QQ = g.rig.quaternion.constructor;
          const ray = g.rays[0];
          const pos = new V3(0.35, 1.0, 0.30);
          const obj = new V3(-1.84 + 0.40, 2.38, 2.28);  // 0,40 m a la dcha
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
        afirmar('haz_cerca_acompana_voz', hazB['vis'] and
                hazB['grosor'] == 1.0 and not hazB['cursor'] and
                not hazB['foco'], str(hazB))
        hazC = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const V3 = g.camera.position.constructor;
          const QQ = g.rig.quaternion.constructor;
          const ray = g.rays[0];
          const pos = new V3(0.35, 1.0, 0.30);
          const obj = new V3(-0.40, 2.38, 2.28);   // lejos de las DOS
          const dir = obj.sub(pos).normalize();
          const quat = new QQ().setFromUnitVectors(new V3(0, 0, -1), dir);
          ray.matrix.compose(pos, quat, new V3(1, 1, 1));
          ray.matrixWorld.copy(ray.matrix);
          ray.updateMatrixWorld(true);
          g._musPartidaTick();
          const mp = g._musPartida;
          return { vis: mp.haz[0].visible, cursor: mp.punto[0].visible };
        }""")
        afirmar('haz_lejos_apagado', hazC['vis'] is False and
                hazC['cursor'] is False, str(hazC))
        # y el haz SIGUE llegando a la música (regresión del cursor gemelo)
        hazMus = await pg.evaluate("""() => {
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
          return { vis: mp.haz[0].visible,
                   grosor: +mp.haz[0].scale.x.toFixed(2),
                   cursor: mp.punto[0].visible,
                   cursorEnMus: Math.abs(mp.punto[0].position.x -
                     (-1.20)) < 0.02 };
        }""")
        afirmar('haz_regresion_musica', hazMus['vis'] and
                hazMus['grosor'] == 1.7 and hazMus['cursor'] and
                hazMus['cursorEnMus'], str(hazMus))

        # ══ 8 · ESCRITORIO: pointerdown GIRADO, sin cruces entre placas ══
        clic = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const V3 = g.camera.position.constructor;
          g.rig.position.set(0, 0, 0);
          g.rig.rotation.set(0, Math.PI, 0);   // el jugador se gira
          g.camera.position.set(0, 1.6, 0);
          g.camera.rotation.set(0, 0, 0);
          g.rig.updateMatrixWorld(true);
          g._vozPartida.mesh.updateMatrixWorld(true);
          g._musPartida.mesh.updateMatrixWorld(true);
          const v = new V3().setFromMatrixPosition(
            g._vozPartida.mesh.matrixWorld).project(g.camera);
          const vx = (v.x * 0.5 + 0.5) * innerWidth;
          const vy = (-v.y * 0.5 + 0.5) * innerHeight;
          const m = new V3().setFromMatrixPosition(
            g._musPartida.mesh.matrixWorld).project(g.camera);
          const mx = (m.x * 0.5 + 0.5) * innerWidth;
          const my = (-m.y * 0.5 + 0.5) * innerHeight;
          const cv = g.renderer.domElement;
          const pulso = (x, y) => cv.dispatchEvent(new PointerEvent(
            'pointerdown', { clientX: x, clientY: y, bubbles: true }));
          g.audio.setVozMutePartida(false);
          g.audio.setMusMutePartida(false);
          pulso(vx, vy);                        // centro de la VOZ
          const vozCentro = g.audio.vozMutePartida;
          const musTrasVoz = g.audio.musMutePartida;
          g.audio.setVozMutePartida(false);
          pulso(mx, my);                        // centro de la MÚSICA
          const musCentro = g.audio.musMutePartida;
          const vozTrasMus = g.audio.vozMutePartida;
          g.audio.setMusMutePartida(false);
          pulso(vx + 400, vy + 260);            // lejos de las dos
          return { vozCentro, musTrasVoz, musCentro, vozTrasMus,
                   trasLejosVoz: g.audio.vozMutePartida,
                   trasLejosMus: g.audio.musMutePartida };
        }""")
        afirmar('pointerdown_voz_conmuta_girado', clic['vozCentro'] is
                True, str(clic))
        afirmar('pointerdown_voz_no_toca_musica', clic['musTrasVoz'] is
                False, str(clic))
        afirmar('pointerdown_musica_regresion', clic['musCentro'] is True
                and clic['vozTrasMus'] is False, str(clic))
        afirmar('clic_lejano_no_conmuta', clic['trasLejosVoz'] is False
                and clic['trasLejosMus'] is False, str(clic))

        # ══ 9 · CAPTURA VISUAL para el dueño (haz hacia la placa de la voz)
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
          const dir = new V3(-1.84, 2.38, 2.28).sub(pos).normalize();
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
        await pg.screenshot(path=str(SAL / 'voz_pared_trasera.png'))

        # ══ 10 · SALIR DE PARTIDA: las DOS placas fuera + mutes LIBERADOS ══
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g.audio.setVozMutePartida(true);   // deja el mute puesto a posta
          g.menuOpen = true;                 // «dejar de ser partida viva»
        }""")
        await pg.wait_for_timeout(300)
        fin = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          return { vis: g._vozPartida.mesh.visible,
                   visMus: g._musPartida.mesh.visible,
                   haz: g._musPartida.haz[0].visible,
                   mute: g.audio.vozMutePartida,
                   musMute: g.audio.musMutePartida };
        }""")
        afirmar('al_salir_todo_apagado', fin['vis'] is False and
                fin['visMus'] is False and fin['haz'] is False and
                fin['mute'] is False, str(fin))

        await b.close()

    res['errores_n'] = len(res['errores'])
    afirmar('sin_pageerrors', not res['errores'], str(res['errores'][:3]))
    print('\n═══════ RESUMEN probe_voz_r230 ═══════')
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
