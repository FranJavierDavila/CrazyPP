#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""SAQUE1 · fase 251 · SONDA DE VERIFICACIÓN del SAQUE NATURAL (r251),
petición del dueño: «en una partida real la bola se deja sobre la palma de
la mano y no se suele agarrar… el movimiento natural del saque es con el
simple gesto de lanzar la bola hacia el aire con el impulso que le demos
por el propio movimiento ascendente de la mano… soltando la bola justo
cuando detenemos el movimiento ascendente, es decir en el punto más alto
del movimiento la bola sigue su trayectoria empujada por dicho movimiento
de forma realista».

CASOS (los TRES modos del saque coexisten sin conmutador — el GRIP es el
árbitro determinista):

  A · GESTO NATURAL COMPLETO lanza en el PICO — sin gatillo ni grip, la
      mano empuja hacia arriba (trapezoide 2,2 m/s) y frena: la bola se
      desprende y su velocidad de salida es la del PICO (no la instantánea
      del frenado ~0: «la bola sigue su trayectoria empujada»).
  B · GESTO SUAVE (pico 0,8 m/s < srvNatPicoMin 1,35) NO lanza — la bola
      sigue sentada en la mano y el rastreo queda desarmado.
  C · GESTO CORTO (pico 2,2 pero Δy ~0,05 m < srvNatDyMin 0,12) NO lanza.
  H · GRACIA (600 ms tras resetToss): un gesto completo DENTRO de la
      gracia NO lanza (recoger la bola y colocarse no es un saque).
  D · GRIP ES EL ÁRBITRO: con gripDown pulsado el MISMO gesto no lanza
      (modo agarre protegido); soltar el grip EN MEDIO de la subida lanza
      con la velocidad INSTANTÁNEA de la mano (modo 2 v3.1.0-SRV2 intacto).
  E · GATILLO INTACTO: onSelectStart lanza ASISTIDO (vel.y ≥ tier.vy del
      árbitro — modo 1 r65 intacto).
  + 0 pageerrors durante toda la sonda.

TÉCNICA (headless determinista): render stubbed (g.renderer.render = no-op)
para que el rAF real de Chromium corra el juego a plena velocidad sin
SwiftShader pesado; renderer.xr.isPresenting parcheado (propiedad de datos);
poses del mando inyectadas POR LA VÍA CANÓNICA (grips[i].position — el
mismo Object3D que un mando real actualiza) con un perfil de velocidad
trapezoidal integrado por rAF: el juego mide Δpos/dt REAL vía Kalman
(updatePaddleSim) — la misma fuente que usan tossFromHand y _srvNatTick.

Uso: python3 scripts/probe_saque_r251.py  (levanta su servidor estático)
Salida: resumen PASS/FAIL por caso.
"""
import asyncio
import functools
import http.server
import socketserver
import threading
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
PUERTO = 8749


def sirve():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler,
                                directory=str(RAIZ / 'public'))
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(('127.0.0.1', PUERTO), handler) as httpd:
        httpd.serve_forever()


# ── inyección por página: render stub + presenting + rAF-hook del gesto ──
SETUP = """(() => {
  const g = window.__PP_GAME;
  if (!g) return 'SIN JUEGO';
  // render no-op: la lógica entera corre, el pintado no gasta SwiftShader
  g.renderer.render = () => {};
  // presenting parcheado (propiedad de datos sombrea el XRManager)
  try { Object.defineProperty(g.renderer.xr, 'isPresenting',
        { value: true, configurable: true }); } catch (e) { return 'XR: ' + e; }
  g.connected[0] = true;
  g.connected[1] = true;
  // r251 · poses sintéticas SIN tick de mandos: three.js machaca
  // grips[i].position cada frame con la pose XR nula (sin sesión real) y
  // el gesto muere — grips=null desactiva el tick de mandos (sus tres usos
  // tienen guard `presenting && this.grips`) y el hook rAF escribe la pose
  // DIRECTO en controllerPaddles[ballHand] (pos+vel: el mismo contrato que
  // el Kalman entrega en VR real — _srvNatTick/tossFromHand no cambian).
  g.grips = null;
  // gesto sintético por rAF: perfil de velocidad trapezoidal integrado
  // sobre controllerPaddles[ballHand].pos con vel coherente
  window.__ppGesto = (p) => {
    window.__ppPlanPrev = null;
    window.__ppPlanT = 0;
    window.__ppPlan = p;
    return true;
  };
  window.__ppPlan = null;
  window.__ppPlanPrev = null;
  window.__ppPlanT = 0;
  const rafHook = (t) => {
    const g2 = window.__PP_GAME;
    const p = window.__ppPlan;
    if (p && g2 && !g2.disposed) {
      const dt = (window.__ppPlanPrev === null)
        ? 0.016 : Math.min(0.1, (t - window.__ppPlanPrev) / 1000);
      window.__ppPlanPrev = t;
      window.__ppPlanT += dt;
      const T = window.__ppPlanT;
      let vy = 0;
      if (T < p.tSube) vy = p.vyPico * (T / p.tSube);
      else if (T < p.tSube + p.tMant) vy = p.vyPico;
      else if (T < p.tSube + p.tMant + p.tFrena) {
        vy = p.vyPico * (1 - (T - p.tSube - p.tMant) / p.tFrena);
      } else { window.__ppPlan = null; vy = 0; }
      const ps = g2.controllerPaddles[g2.ballHand];
      ps.pos.y += vy * dt;
      ps.pos.x = p.x;
      ps.pos.z = p.z;
      ps.vel.set(0, vy, 0);
      if (ps.velInst) ps.velInst.set(0, vy, 0);
      ps.active = true;
      ps.glitchT = 0;
      ps.seenT = performance.now();
    }
    // captura del FLANCO del lanzamiento (el primer frame con tossed=true):
    // ball.vel aún casi sin integrar — la prueba honesta del punto de salida
    if (g2 && g2.tossed && window.__ppCap === null) {
      window.__ppCap = { vy: g2.ball.vel.y, by: g2.ball.pos.y,
                         natPico: g2._srvNatPicoVy };
    }
    requestAnimationFrame(rafHook);
  };
  requestAnimationFrame(rafHook);
  return 'OK';
})()"""

# ── preparación de un caso: partida limpia, bola en mano, gracia viva ──
CASO = """(x, z) => {
  const g = window.__PP_GAME;
  g.rules.startMatch();
  g.rules.state = 'serve';
  g.rules.server = 'player';
  g.exitHall();               // fuera del museo: la cancha es la única cancha
  g.resetToss();
  g.camera.position.set(0, 1.5, 0.3);
  const bh = g.ballHand;
  // pose inicial del mando libre DIRECTO en controllerPaddles (grips=null)
  g.controllerPaddles[bh].pos.set(x, 1.0, z);
  g.controllerPaddles[bh].vel.set(0, 0, 0);
  g.controllerPaddles[bh].active = true;
  g.controllerPaddles[1 - bh].pos.set(-0.4, 1.0, -0.5);
  window.__ppCap = null;      // flanco limpio por caso
  return { bh, server: g.rules.server, state: g.rules.state,
           tossed: g.tossed, inHall: g.inHall, msg: g.rules.message,
           natAct: g._srvNatActivo };
}"""

LECT = """() => {
  const g = window.__PP_GAME;
  const v = g.ball.vel, p = g.ball.pos;
  const bh = g.controllerPaddles[g.ballHand];
  return { tossed: g.tossed, msg: g.rules.message,
           vy: +v.y.toFixed(3), vx: +v.x.toFixed(3), vz: +v.z.toFixed(3),
           by: +p.y.toFixed(3), visible: !!(g.ballMesh && g.ballMesh.visible),
           natAct: g._srvNatActivo, natPico: +g._srvNatPicoVy.toFixed(3),
           grip: g.gripDown[g.ballHand],
           bhVy: +(bh && bh.vel ? bh.vel.y : 0).toFixed(3),
           glitchT: bh ? bh.glitchT : -1 };
}"""

GESTO = """(p) => { window.__ppPlanPrev = null; window.__ppPlanT = 0;
          window.__ppPlan = p; return true; }"""


async def main():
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
        print(('  \u2713 ' if cond else '  \u2717 ') + nombre +
              (' \u00b7 ' + detalle if detalle and not cond else ''))
        if not cond:
            fallos.append(nombre)

    # r251 · SELLO DEL TEXTO NUEVO (estático, fuera del runtime): el árbitro
    # anuncia las tres vías del saque en ES y EN (el runtime del hall puede
    # arrastrar un mensaje residuo de la demo de portada — no es la fuente).
    game_txt = (RAIZ / 'public' / 'game.html').read_text(encoding='utf-8')
    afirmar('TX · texto ES del saque anuncia el gesto natural',
            'impulsa la mano hacia arriba y la bola vuela al frenar' in game_txt,
            '')
    afirmar('TX · texto EN del saque anuncia el gesto natural',
            'push your hand up and the ball flies as you stop' in game_txt,
            '')

    INIT = """(() => {
      localStorage.setItem('pp_lang', 'es');
      if (localStorage.getItem('pp_perfil_activo') === null) {
        localStorage.setItem('pp_perfil_activo', 'pp1');
      }
    })()"""

    async with async_playwright() as pw:
        b = await pw.chromium.launch(args=[
            '--enable-unsafe-swiftshader',
            '--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width': 1280, 'height': 800})
        pg.on('pageerror', lambda e: res['errores'].append(str(e)[:200]))
        await pg.add_init_script(INIT)
        await pg.goto(f'http://127.0.0.1:{PUERTO}/game.html',
                      wait_until='domcontentloaded')
        await pg.wait_for_function(
            '() => window.__PP_GAME && window.__PP_VERSION', timeout=60000)
        await pg.wait_for_timeout(1000)

        setup1 = await pg.evaluate(SETUP)
        # r250-LISTO · el SW puede recargar la página al instalarse (primera
        # visita) y las variables de window mueren: re-inyectar tras el wait
        # (el SETUP es idempotente) y VERIFICAR que la función quedó viva.
        await pg.wait_for_timeout(1200)
        setup2 = await pg.evaluate(SETUP)
        vivo = await pg.evaluate('() => typeof window.__ppGesto === "function"')
        afirmar('0 · página inyectada (render stub + presenting + gesto)',
                setup2 == 'OK' and vivo,
                f'1.a pasada={setup1!r} · 2.ª={setup2!r} · gesto={vivo}')
        await pg.evaluate('() => { window.__PP_GAME.rules.startMatch(); }')
        await pg.wait_for_timeout(400)

        async def caso(x=0.25, z=-0.8):
            st = await pg.evaluate(f'() => ({CASO})({x!r}, {z!r})')
            await pg.wait_for_timeout(750)   # la gracia de resetToss muere
            return st

        async def llectura():
            return await pg.evaluate(LECT)

        # ══ A · GESTO NATURAL COMPLETO: lanza en el PICO ══
        print('A · gesto natural 2,2 m/s (sin gatillo ni grip) — la bola sale con la vel del PICO')
        st = await caso()
        afirmar('A0 · partida limpia: cancha, serve/player y bola en mano',
                st['state'] == 'serve' and st['server'] == 'player'
                and st['tossed'] is False and st['inHall'] is False, repr(st))
        await pg.evaluate('() => window.__ppGesto('
                          '{ x:0.25, z:-0.8, vyPico:2.2, tSube:0.15,'
                          ' tMant:0.15, tFrena:0.06 })')
        try:
            await pg.wait_for_function(
                '() => window.__PP_GAME.tossed === true', timeout=6000)
            lanzado = True
        except Exception:
            lanzado = False
        cap = await pg.evaluate(
            '() => window.__ppCap && ({vy:+window.__ppCap.vy.toFixed(3),'
            'by:+window.__ppCap.by.toFixed(3),'
            'natPico:+window.__ppCap.natPico.toFixed(3)})')
        lect = await llectura()
        afirmar('A1 · el gesto NATURAL lanza sin gatillo ni grip', lanzado,
                'tossed=false tras el gesto · lect=' + repr(lect))
        afirmar('A2 · la bola sale con la vel del PICO (2,2) y no con la del'
                ' frenado (~0)',
                cap and 1.5 <= cap['vy'] <= 2.9,
                repr(cap) + ' (esperado vy \u2248 2,2 \u00b1 margen Kalman)')
        afirmar('A3 · el rastreo quedó desarmado tras el desprendimiento',
                lect['natAct'] is False, repr(lect))
        if lanzado:
            await pg.wait_for_timeout(600)

        # ══ B · GESTO SUAVE: NO lanza ══
        print('B · gesto suave (pico 0,8 < PICO_MIN 1,35) — la bola NO sale')
        await caso()
        await pg.evaluate('() => window.__ppGesto('
                          '{ x:0.25, z:-0.8, vyPico:0.8, tSube:0.35,'
                          ' tMant:0.35, tFrena:0.10 })')
        await pg.wait_for_timeout(1600)
        lect = await llectura()
        afirmar('B1 · la bola sigue EN LA MANO (tossed=false)', not lect['tossed'],
                repr(lect))
        afirmar('B2 · el rastreo se desarmó al morir la subida',
                lect['natAct'] is False, repr(lect))
        afirmar('B3 · la bola sigue visible sobre la palma', lect['visible'],
                repr(lect))

        # ══ C · GESTO CORTO: NO lanza ══
        print('C · gesto rápido pero corto (Δy ~0,05 m < DY_MIN 0,12) — NO lanza')
        await caso()
        await pg.evaluate('() => window.__ppGesto('
                          '{ x:0.25, z:-0.8, vyPico:2.2, tSube:0.025,'
                          ' tMant:0.0, tFrena:0.06 })')
        await pg.wait_for_timeout(1600)
        lect = await llectura()
        afirmar('C1 · sin impulso suficiente no hay saque (tossed=false)',
                not lect['tossed'], repr(lect))

        # ══ H · GRACIA: el gesto dentro de la gracia NO lanza ══
        print('H · gesto completo DENTRO de la gracia (600 ms tras resetToss) — NO lanza')
        await caso()
        await pg.evaluate('() => window.__ppGesto('
                          '{ x:0.25, z:-0.8, vyPico:2.2, tSube:0.15,'
                          ' tMant:0.15, tFrena:0.06 })')
        await pg.wait_for_timeout(1800)
        lect = await llectura()
        afirmar('H1 · recoger la bola y colocarse no es un saque (tossed=false)',
                not lect['tossed'], repr(lect))

        # ══ D · GRIP ES EL ÁRBITRO ══
        print('D · grip pulsado inhibe el natural; soltar el grip EN PLENO ASCENSO lanza con la instantánea')
        await caso()
        await pg.evaluate('() => { window.__PP_GAME.gripDown['
                          'window.__PP_GAME.ballHand] = true; }')
        # ascenso LARGO (0,9 s de subida): a los ~450 ms la mano va a ~2,2 m/s
        await pg.evaluate('() => window.__ppGesto('
                          '{ x:0.25, z:-0.8, vyPico:2.2, tSube:0.9,'
                          ' tMant:0.3, tFrena:0.10 })')
        await pg.wait_for_timeout(450)   # el gesto corre CON el grip agarrado
        lect = await llectura()
        afirmar('D1 · agarrando la bola el gesto NO la lanza (modo agarre protegido)',
                not lect['tossed'], repr(lect))
        # soltar el grip EN PLENO ASCENSO (vel instantánea de la mano)
        vyAntes = await pg.evaluate(
            '() => +window.__PP_GAME.controllerPaddles'
            '[window.__PP_GAME.ballHand].vel.y.toFixed(3)')
        await pg.evaluate(
            '() => window.__PP_GAME.releaseBallHand(window.__PP_GAME.ballHand)')
        # barrido determinista desde Python: cada evaluate FUERZA ejecución
        # (el rAF de headless puede estrangularse) — el primer flanco con
        # tossed=true entrega la velocidad de salida casi sin integrar
        capD = None
        for _ in range(40):
            _v = await pg.evaluate(
                '() => ({ t: window.__PP_GAME.tossed,'
                ' vy: window.__PP_GAME.ball.vel.y })')
            if _v['t']:
                capD = round(_v['vy'], 3)
                break
            await pg.wait_for_timeout(25)
        lect = await llectura()
        afirmar('D2 · soltar el grip lanza (modo 2 intacto)', capD is not None,
                repr(lect))
        afirmar(f'D3 · la salida es la vel INSTANTÁNEA de la mano '
                f'({vyAntes} m/s)',
                capD is not None and abs(capD - vyAntes) <= 0.45,
                'flanco=' + repr(capD) + ' vs mano=' + repr(vyAntes))
        await pg.wait_for_timeout(500)

        # ══ E · GATILLO INTACTO (asistido) ══
        print('E · gatillo (onSelectStart) lanza ASISTIDO — modo 1 intacto')
        await caso()
        tier = await pg.evaluate(
            '() => window.__PP_GAME.serveTier().vy')
        await pg.evaluate(
            '() => window.__PP_GAME.onSelectStart(window.__PP_GAME.ballHand)')
        await pg.wait_for_timeout(80)   # el rafHook captura el flanco
        lect = await llectura()
        capE = await pg.evaluate(
            '() => window.__ppCap && +window.__ppCap.vy.toFixed(3)')
        afirmar('E1 · el gatillo lanza con la bola en mano', lect['tossed'],
                repr(lect))
        afirmar(f'E2 · lanzamiento ASISTIDO al flanco (≥ tier.vy {tier})',
                capE is not None and capE >= min(tier, 2.0) - 0.3,
                'flanco=' + repr(capE) + ' (tier ' + str(tier) + ')')
        await pg.wait_for_timeout(400)

        # ══ F · COEXISTENCIA encadenada EN LA MISMA PARTIDA ══
        print('F · los tres modos coexisten sin conmutador: natural → grip → gatillo')
        await caso()
        r1 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const p1 = { x:0.25, z:-0.8, vyPico:2.0, tSube:0.12, tMant:0.12, tFrena:0.06 };
          window.__ppPlanPrev = null; window.__ppPlanT = 0;
          window.__ppPlan = p1;
          return true; }""")
        try:
            await pg.wait_for_function(
                '() => window.__PP_GAME.tossed === true', timeout=6000)
            f1 = True
        except Exception:
            f1 = False
        afirmar('F1 · 1.º saque por GESTO NATURAL', f1, '')
        if f1:
            await pg.wait_for_timeout(700)
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g.rules.state = 'serve'; g.rules.server = 'player';
          g.resetToss(); }""")
        await pg.wait_for_timeout(750)
        await pg.evaluate('() => { const g = window.__PP_GAME;'
                          ' g.gripDown[g.ballHand] = true; }')
        await pg.evaluate('() => window.__ppGesto('
                          '{ x:0.25, z:-0.8, vyPico:1.8, tSube:0.25,'
                          ' tMant:0.2, tFrena:0.10 })')
        await pg.wait_for_timeout(700)
        await pg.evaluate(
            '() => window.__PP_GAME.releaseBallHand(window.__PP_GAME.ballHand)')
        await pg.wait_for_timeout(150)
        lect = await llectura()
        afirmar('F2 · 2.º saque por SOLTAR EL GRIP', lect['tossed'], repr(lect))
        if lect['tossed']:
            await pg.wait_for_timeout(700)
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g.rules.state = 'serve'; g.rules.server = 'player';
          g.resetToss(); }""")
        await pg.wait_for_timeout(750)
        await pg.evaluate(
            '() => window.__PP_GAME.onSelectStart(window.__PP_GAME.ballHand)')
        await pg.wait_for_timeout(150)
        lect = await llectura()
        afirmar('F3 · 3.º saque por GATILLO', lect['tossed'], repr(lect))

        # ══ ERRORES ══
        print('pageerrors:', len(res['errores']))
        for e in res['errores'][:6]:
            print('  ·', e)
        afirmar('Z · 0 pageerrors en toda la sonda', not res['errores'],
                '; '.join(res['errores'][:3]))

        await b.close()

    print('RESUMEN SAQUE1 r251:', 'PASS' if not fallos else 'FAIL ' + repr(fallos))
    return 0 if not fallos else 1


if __name__ == '__main__':
    threading.Thread(target=sirve, daemon=True).start()
    import sys
    sys.exit(asyncio.run(main()))
