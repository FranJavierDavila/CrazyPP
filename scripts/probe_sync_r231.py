#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""SYNC1 · fase 232 · sonda de LAS DOS PLACAS SON AJUSTES GLOBALES
(corrección del dueño sobre la fase 231: «No están funcionando los
botones… El Nuevo que está verde debe actuar sobre el sonido "Megáfono
para la voz" — cambiarlo aquí tiene el mismo efecto que cambiarlo en
ajustes, de hecho deben estar sincronizados… El otro conmutador pone o
quita sonido de la música del hall»):
  · VOZ · la placa verde ES el MISMO interruptor de Ajustes→Sonido→
    «Megáfono del marcador»: audio.voice (ppxr_voz_v1). El estado por
    defecto LO TOMA DE AJUSTES (arte inicial), el clic ESCRIBE el ajuste
    (persistente + global) y el tick lo re-sincroniza cuando el ajuste
    cambia por otro camino. announce() obedece al momento (su early-
    return consulta audio.voice). setVoice corta la locución en vuelo.
    ARTE: busto de persona con las ondas de su voz / barra roja muteada.
  · MÚSICA · la placa azul ES el MISMO interruptor que el icono de la
    pared del salón: audio.hallMute (pp_hallmus) — «pone o quita sonido
    de la música del hall» de manera GLOBAL — MÁS el paro inmediato del
    aire en partida (setMusMutePartida, r227: se OYE al instante; se
    libera al salir; la preferencia global NO). Pista REAL del salón
    NEÓN en la cancha (pp_hallvar + stats sembradas para el candado).
  · REGRESIÓN r227/229/230/231: pose de las placas, haz compartido por
    placa más cercana, sin cruces, pointerdown de escritorio, liberación
    del mute inmediato al salir.
  · r233/ICO1 · ARTE = FOTO DEL DUEÑO («Sustituir los iconos actuales
    de música y voz por los que adjunto, con su versión muteada»): las
    cuatro CanvasTexture (mus/voz × on/off) llevan pintada la foto
    exterior (assets/externos/ico_*.png) sobre el respaldo horneado —
    la MISMA textura de siempre, ahora con los colores ricos de la
    foto (el respaldo tiene ~6 colores planos; la foto, cientos — se
    cuentan colores únicos). Identidad texOn/texOff intacta: sync y
    sondas sin cambios.
Salidas: scripts/probe_out/sync_*.png + resumen PASS/FAIL."""
import asyncio
import functools
import http.server
import json
import socketserver
import threading
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
SAL = RAIZ / 'scripts' / 'probe_out'
SAL.mkdir(exist_ok=True)
PUERTO = 3135
VOZ = (-1.84, 2.38, 2.28)     # placa de la voz (r231)
MUS = (-1.20, 2.38, 2.28)     # placa de la música (r230)

PARTIDA = """() => {
  const g = window.__PP_GAME;
  window.__pp2DPlay = true;
  if (g.inHall) { try { g.exitHall(); } catch (e) { /* */ } }
  try { g.closeMenu(); } catch (e) { /* */ }
  g.mode = 'match';
  g.rules.mode = 'match';
  g.rules.startMatch('match');
  g.resetToss();
}"""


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
        await pg.add_init_script(
            "localStorage.setItem('pp_lang','es');"
            "localStorage.setItem('pp_perfil_v1','{\"pais\":\"ES\"}');"
            "localStorage.setItem('pp_player_name','Xavier');"
            # VOZ apagada en AJUSTES (la placa debe nacer MUTEADA):
            "localStorage.setItem('ppxr_voz_v1','0');"
            # música del salón activada + salón NEÓN (pista real):
            "localStorage.setItem('pp_hallmus','0');"
            "localStorage.setItem('pp_hallvar','neon');"
            # candados del NEÓN (rally 20): stats sembradas
            "localStorage.setItem('ppxr_stats_v1', JSON.stringify({"
            "won:12, lost:3, streak:0, bestStreak:6, pointsWon:80,"
            "pointsLost:40, aces:8, bestRally:25, monedas:100, xp:600,"
            "p2pDia:{dia:'',n:0}, winsByDiff:{easy:2,medium:2,hard:8},"
            "ach:{}, elo:1200, eloHist:[], mejorDia:{dia:'',v:0},"
            "hoyDia:{dia:'',v:0}}));")
        await pg.goto(f'http://127.0.0.1:{PUERTO}/game.html',
                      wait_until='domcontentloaded')
        await pg.wait_for_function(
            '() => window.__PP_GAME && window.__PP_VERSION', timeout=60000)
        await pg.wait_for_timeout(2000)
        res['version'] = await pg.evaluate('() => window.__PP_VERSION')
        # r115 · el pin CONGELADO (era '3.11.37-R258') caducaba CADA ronda y
        # daba FAIL falso tras cada bump legítimo — el esperado SE LEE ahora
        # de la fuente única (src/game/VERSION.json): la sonda afirma que el
        # build sirve la versión declarada, sea cual sea la ronda.
        v_esperada = json.loads((RAIZ / 'src/game/VERSION.json').read_text(
            encoding='utf-8'))['version']
        afirmar('version_sync1', res['version'] == v_esperada,
                res['version'])

        # ══ 1 · PARTIDA VIVA: las DOS placas visibles y en su sitio (r230/231) ══
        await pg.evaluate(PARTIDA)
        await pg.wait_for_timeout(800)
        r1 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g.rig.position.set(0, 0, 0);
          g.rig.rotation.set(0, 0, 0);
          g.camera.position.set(0, 1.6, 0);
          g.camera.rotation.set(0, 0, 0);
          g.rig.updateMatrixWorld(true);
          const v = g._vozPartida.mesh, m = g._musPartida.mesh;
          v.updateMatrixWorld(true); m.updateMatrixWorld(true);
          const ev = v.matrixWorld.elements, em = m.matrixWorld.elements;
          const dx = ev[12] - em[12], dy = ev[13] - em[13],
                dz = ev[14] - em[14];
          return {
            visV: v.visible, visM: m.visible,
            xV: +ev[12].toFixed(3), yV: +ev[13].toFixed(3),
            zV: +ev[14].toFixed(3), rotV: +v.rotation.y.toFixed(4),
            xM: +em[12].toFixed(3), zM: +em[14].toFixed(3),
            sep: +Math.sqrt(dx * dx + dy * dy + dz * dz).toFixed(3),
          };
        }""")
        afirmar('placas_visibles_en_partida',
                r1['visV'] is True and r1['visM'] is True, str(r1))
        afirmar('pose_intacta_r230_r231',
                abs(r1['xV'] - VOZ[0]) < 0.01 and
                abs(r1['yV'] - VOZ[1]) < 0.01 and
                abs(r1['zV'] - VOZ[2]) < 0.01 and
                abs(r1['rotV'] - 3.1416) < 0.01 and
                abs(r1['xM'] - MUS[0]) < 0.01 and
                abs(r1['zM'] - MUS[2]) < 0.01, str(r1))
        afirmar('al_lado_0_64', abs(r1['sep'] - 0.64) < 0.02, str(r1['sep']))

        # ══ 1b · r233/ICO1 · LA FOTO DEL DUEÑO pinta las 4 texturas ══
        # (dos placas × dos estados: colores únicos ≫ los ~6 del respaldo)
        JS_RICOS = """() => {
          const g = window.__PP_GAME;
          const ricos = (tex) => {
            const cvv = tex.image;
            const d = cvv.getContext('2d')
              .getImageData(0, 0, cvv.width, cvv.height).data;
            const set = new Set();
            for (let i = 0; i < d.length; i += 16)
              set.add(d[i] + ',' + d[i + 1] + ',' + d[i + 2]);
            return set.size;
          };
          return { musOn: ricos(g._musPartida.texOn),
                   musOff: ricos(g._musPartida.texOff),
                   vozOn: ricos(g._vozPartida.texOn),
                   vozOff: ricos(g._vozPartida.texOff) };
        }"""
        try:
            await pg.wait_for_function(
                '() => { const r = (' + JS_RICOS + ')();'
                ' return Object.values(r).every((v) => v > 40); }',
                timeout=10000)
        except Exception:
            pass   # el chequeo de abajo cuenta el FAIL si la foto no llegó
        r1b = await pg.evaluate(JS_RICOS)
        afirmar('ico_foto_en_los_4_estados',
                all(v > 40 for v in r1b.values()), str(r1b))
        res['ico1_colores'] = r1b

        # ══ 2 · VOZ · EL ESTADO POR DEFECTO LO TOMA DE AJUSTES (voice=off) ══
        r2 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const vp = g._vozPartida;
          return { voice: g.audio.voice,
                   ls: localStorage.getItem('ppxr_voz_v1'),
                   naceMuteada: vp.mesh.material.map === vp.texOff,
                   naceOn: vp.mesh.material.map === vp.texOn };
        }""")
        afirmar('voz_ajustes_off', r2['voice'] is False and
                r2['ls'] == '0', str(r2))
        afirmar('voz_placa_nace_muteada', r2['naceMuteada'] is True and
                r2['naceOn'] is False, str(r2))

        # ══ 3 · VOZ · CLIC = EL AJUSTE GLOBAL (persiste + arte + mensaje) ══
        await pg.evaluate("""() => {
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
        }""")
        c3 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const ok = g._vozPartidaPulsa(0);
          const vp = g._vozPartida;
          return { ok, voice: g.audio.voice,
                   ls: localStorage.getItem('ppxr_voz_v1'),
                   arteOn: vp.mesh.material.map === vp.texOn,
                   vozMutePartida: g.audio.vozMutePartida,
                   musMute: g.audio.musMutePartida,
                   msg: String(g.rules.message || '') };
        }""")
        afirmar('voz_clic_conmuta_ajuste', c3['ok'] is True and
                c3['voice'] is True and c3['ls'] == '1', str(c3))
        afirmar('voz_arte_on_tras_clic', c3['arteOn'] is True, str(c3))
        afirmar('voz_mensaje_ajustes', 'megáfono del marcador' in
                c3['msg'].lower() and 'sí' in c3['msg'].lower(), c3['msg'])
        afirmar('voz_sin_transitorio',
                not c3['vozMutePartida'] and
                c3['musMute'] is False, str(c3))

        # ══ 4 · VOZ · EL MEGÁFONO OBEDECE AL AJUSTE (el MISMO interruptor) ══
        mega = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const a = g.audio;
          let llamadas = 0;
          const orig = a.voicePlan.bind(a);
          a.voicePlan = (t) => { llamadas++; return orig(t); };
          try {
            a.announce('7-4, saque para ti', true);   // voice ON: habla
            const conVoz = llamadas;
            a.setVoice(false);                        // (ajustes) calla
            a.announce('7-4, saque para ti', true);
            const sinVoz = llamadas;
            return { conVoz, sinVoz, voice: a.voice };
          } finally {
            a.voicePlan = orig;   // jamás dejamos el parche puesto
          }
        }""")
        afirmar('megafono_habla_con_ajuste_on', mega['conVoz'] >= 1,
                str(mega))
        afirmar('megafono_calla_con_ajuste_off',
                mega['sinVoz'] == mega['conVoz'] and
                mega['voice'] is False, str(mega))

        # ══ 5 · VOZ · CORTA LA LOCUCIÓN EN VUELO (setVoice) ══
        vuelo = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          let cancels = 0;
          const fake = { speaking: true, cancel: () => { cancels++; } };
          const viejo = window.speechSynthesis;
          try {
            Object.defineProperty(window, 'speechSynthesis',
              { value: fake, configurable: true });
            g.audio.setVoice(false);   // mutear con locución viva
            const alMutar = cancels;
            g.audio.setVoice(true);    // desmutear: NO cancela
            const alDesmut = cancels;
            return { alMutar, alDesmut };
          } finally {
            Object.defineProperty(window, 'speechSynthesis',
              { value: viejo, configurable: true });
          }
        }""")
        afirmar('voz_corta_locucion_en_vuelo', vuelo['alMutar'] == 1 and
                vuelo['alDesmut'] == 1, str(vuelo))

        # ══ 6 · VOZ · SYNC AJUSTES→PLACA (el tick repinta sin tocar la placa) ══
        await pg.evaluate("() => window.__PP_GAME.audio.setVoice(true)")
        await pg.wait_for_timeout(250)   # varios ticks del bucle
        s6 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const vp = g._vozPartida;
          return { voice: g.audio.voice,
                   arteOn: vp.mesh.material.map === vp.texOn };
        }""")
        afirmar('voz_sync_ajustes_a_placa', s6['voice'] is True and
                s6['arteOn'] is True, str(s6))
        await pg.evaluate("() => window.__PP_GAME.audio.setVoice(false)")
        await pg.wait_for_timeout(250)
        s6b = await pg.evaluate(
            "() => window.__PP_GAME._vozPartida.mesh.material.map ==="
            " window.__PP_GAME._vozPartida.texOff")
        afirmar('voz_sync_ajustes_a_placa_off', s6b is True, str(s6b))

        # ══ 7 · MÚSICA · LA PISTA DEL SALÓN SUENA EN LA PARTIDA (NEÓN) ══
        await pg.wait_for_timeout(1500)   # margen de carga/decode de la pista
        m7 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const a = g.audio;
          return { hallWanted: a.hallWanted, hallPlaying: a.hallPlaying,
                   hallMute: a.hallMute, url: a._hallUrl,
                   mp: g._musPartida.mesh.material.map ===
                       g._musPartida.texOn };
        }""")
        afirmar('hall_pista_en_partida', m7['hallWanted'] is True and
                m7['hallPlaying'] is True and
                'neon' in str(m7['url']), str(m7))
        afirmar('mus_placa_nace_on', m7['mp'] is True, str(m7))

        # ══ 8 · MÚSICA · CLIC = AJUSTE GLOBAL + SE OYE YA (para la pista) ══
        await pg.evaluate("""() => {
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
        }""")
        c8 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const ok = g._musPartidaPulsa(0);
          const mp = g._musPartida;
          return { ok, hallMute: g.audio.hallMute,
                   ls: localStorage.getItem('pp_hallmus'),
                   musMutePartida: g.audio.musMutePartida,
                   hallPlaying: g.audio.hallPlaying,
                   arteOff: mp.mesh.material.map === mp.texOff,
                   vozTocada: g.audio.voice !== false,
                   msg: String(g.rules.message || '') };
        }""")
        await pg.wait_for_timeout(300)   # el fundido de salida (0,7 s) empieza
        m8b = await pg.evaluate("() => window.__PP_GAME.audio.hallPlaying")
        afirmar('mus_clic_ajuste_global', c8['ok'] is True and
                c8['hallMute'] is True and c8['ls'] == '1', str(c8))
        afirmar('mus_paro_inmediato', c8['musMutePartida'] is True and
                c8['hallPlaying'] is False and m8b is False, str(c8))
        afirmar('mus_arte_off_tras_clic', c8['arteOff'] is True, str(c8))
        afirmar('mus_mensaje_salon', 'música del salón' in
                c8['msg'].lower() and 'no' in c8['msg'].lower(), c8['msg'])
        afirmar('mus_no_toca_la_voz', c8['vozTocada'] is False, str(c8))

        # ══ 9 · MÚSICA · SEGUNDO CLIC DEVUELVE EL AIRE (global + partida) ══
        c9 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const ok = g._musPartidaPulsa(0);
          const mp = g._musPartida;
          return { ok, hallMute: g.audio.hallMute,
                   ls: localStorage.getItem('pp_hallmus'),
                   musMutePartida: g.audio.musMutePartida,
                   hallWanted: g.audio.hallWanted,
                   arteOn: mp.mesh.material.map === mp.texOn,
                   msg: String(g.rules.message || '') };
        }""")
        await pg.wait_for_timeout(600)
        m9b = await pg.evaluate("() => window.__PP_GAME.audio.hallPlaying")
        afirmar('mus_segundo_clic_desmutea', c9['ok'] is True and
                c9['hallMute'] is False and c9['ls'] == '0' and
                c9['musMutePartida'] is False, str(c9))
        afirmar('mus_pista_vuelve', c9['hallWanted'] is True and
                m9b is True, str(c9))
        afirmar('mus_arte_on_tras_clic', c9['arteOn'] is True, str(c9))

        # ══ 10 · MÚSICA · SYNC SALÓN→PLACA (cambia el icono de la pared) ══
        await pg.evaluate(
            "() => window.__PP_GAME.audio.setHallMute(true)")
        await pg.wait_for_timeout(250)
        s10 = await pg.evaluate(
            "() => window.__PP_GAME._musPartida.mesh.material.map ==="
            " window.__PP_GAME._musPartida.texOff")
        afirmar('mus_sync_salon_a_placa', s10 is True, str(s10))
        await pg.evaluate(
            "() => window.__PP_GAME.audio.setHallMute(false)")
        await pg.wait_for_timeout(250)

        # ══ 11 · SALIDA DE LA PARTIDA: el paro inmediato muere, el AJUSTE no ══
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g.audio.setMusMutePartida(true);   // mute inmediato vivo
          g.menuOpen = true;                 // la partida deja de ser viva
        }""")
        await pg.wait_for_timeout(300)
        s11 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          return { musMutePartida: g.audio.musMutePartida,
                   hallMute: g.audio.hallMute,
                   lsHall: localStorage.getItem('pp_hallmus'),
                   voice: g.audio.voice,
                   lsVoz: localStorage.getItem('ppxr_voz_v1') };
        }""")
        await pg.evaluate("() => { window.__PP_GAME.menuOpen = false; }")
        afirmar('salida_libera_el_paro_inmediato',
                s11['musMutePartida'] is False, str(s11))
        afirmar('salida_no_toca_los_ajustes_globales',
                s11['hallMute'] is False and s11['lsHall'] == '0' and
                s11['voice'] is False and s11['lsVoz'] == '0', str(s11))

        # ══ 12 · REGRESIÓN r231 · SIN CRUCES + HAZ COMPARTIDO POR PLACA ══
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
            return { voz: g._vozPartidaPulsa(0),
                     mus: g._musPartidaPulsa(0) };
          };
          const aVoz = apunta(-1.84, 2.38, 2.28);
          const vozFin = g.audio.voice;
          const aMus = apunta(-1.20, 2.38, 2.28);
          const musFin = g.audio.hallMute;   // DESPUÉS del pulso de la música
          const ap = g._musPartidaApunta(0);
          return { aVoz, vozFin, musFin, aMus,
                   placa: ap ? (ap.placa === g._vozPartida ? 'voz'
                              : (ap.placa === g._musPartida ? 'mus'
                                 : '?')) : null,
                   exacto: ap ? ap.exacto : null };
        }""")
        # tras el cruce la voz quedó ON (clic de la voz) y el salón OFF→ON:
        afirmar('sin_cruce_rayo_voz', cruce['aVoz']['voz'] is True and
                cruce['aVoz']['mus'] is False and
                cruce['vozFin'] is True, str(cruce))
        afirmar('sin_cruce_rayo_mus', cruce['aMus']['mus'] is True and
                cruce['aMus']['voz'] is False and
                cruce['musFin'] is True, str(cruce))
        afirmar('haz_compartido_elige_placa', cruce['placa'] == 'mus' and
                cruce['exacto'] is True, str(cruce))
        # estado limpio para la foto final (voz off · salón off)
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g.audio.setVoice(false);
          g.audio.setHallMute(false);
          g.audio.setMusMutePartida(false);
        }""")

        # ══ 13 · ESCRITORIO · pointerdown elige la placa pisada (r231) ══
        pd = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const cv = g.renderer.domElement;
          const r = cv.getBoundingClientRect();
          // girar la cámara a la pared de atrás (como la sonda r231)
          g.rig.position.set(0, 0, 0);
          g.rig.rotation.set(0, Math.PI, 0);
          g.camera.position.set(0, 1.6, 0);
          g.camera.rotation.set(0, 0, 0);
          g.rig.updateMatrixWorld(true);
          g.camera.updateMatrixWorld(true);
          const v = new (g.camera.position.constructor)()
            .setFromMatrixPosition(g._vozPartida.mesh.matrixWorld);
          v.project(g.camera);
          const cx = (v.x * 0.5 + 0.5) * r.width + r.left;
          const cy = (-v.y * 0.5 + 0.5) * r.height + r.top;
          const vozAntes = g.audio.voice;
          cv.dispatchEvent(new PointerEvent('pointerdown', {
            clientX: cx, clientY: cy, bubbles: true }));
          return { vozAntes, vozDespues: g.audio.voice,
                   dentro: cx > r.left && cx < r.right &&
                           cy > r.top && cy < r.bottom };
        }""")
        afirmar('pointerdown_conmuta_la_voz', pd['dentro'] is True and
                pd['vozDespues'] != pd['vozAntes'], str(pd))
        await pg.screenshot(path=str(SAL / 'sync_placas.png'))
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g.audio.setVoice(false);   // dejar el estado como estaba
        }""")

        await b.close()

    ok = sum(1 for k, v in res.items() if v == 'PASS')
    print(f'\\n=== SONDA SYNC1 · fase 232 · {ok} PASS / {len(fallos)} FAIL ===')
    for k, v in res.items():
        if isinstance(v, str) and v.startswith('FAIL'):
            print(f'  {k}: {v}')
    for e in res['errores']:
        print(f'  pageerror: {e}')
    return 0 if not fallos and not res['errores'] else 1


if __name__ == '__main__':
    raise SystemExit(asyncio.run(main()))
