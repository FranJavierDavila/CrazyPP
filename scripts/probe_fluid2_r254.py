#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""FLUID2 · fase 254 · SONDA DE VERIFICACIÓN del gobernador con REMEDIO
POR-FRAME y del silencio en partida (informe del dueño tras FLUID1: «las
partidas se juegan más lentas... en versiones anteriores iba mucho más
rápido y fluido... se arrastra y se nota que responde muy lento... mira y
evalua si existen sobrecaergas de información por debajo»).

CAUSA RAÍZ (auditoría r254 con 2 agentes + números): r250 subió el
muestreo (Q3 1.25 · Q2 1.05 · gen 1.20) y r252 jubiló la fovea (0 SIEMPRE)
— la SUMA multiplicó el coste de fragmentos del casco ~2-3× frente a la
era rápida (Q3 1.40 + FFR 0.5) y el gobernador quedó SIN palancas reales:
la tasa solo relojea (el frame sigue costando lo mismo) y la escala no
aplica en sesión. Además, la auditoría encontró trabajo oculto EN PLENO
RALLY: CRAZY TV publica el estado a 30 Hz por WebSocket con buffering de
socket.io, y la red social (latido + 2 polls + buzón) sigue haciendo
fetch en el visor.

CASOS:

  TX · SELLOS: tiers honestos (Q3 1.10/0/90 · Q2 1.0/0/72 · gen
       1.05/0/72) · PERF_EPOCA 'e254' · foveaMax() techo 0.30 · escalera
       con 'sutil y REAL' · texto c00 'Foveación {v} · sutil ≤0.3' ·
       CRAZY TV HZ_MS_VR 100 + emisor volátil · guard 'EN PARTIDA VR NO
       HAY RED SOCIAL' · física: tope 96 intacto (auditoría descartó el
       24: rompería el tiempo real a 15-20 FPS).
  P1 · ÉPOCA: perfil contaminado de la era e253 (escala 1.25) DESCARTADO
       → defaults del tier gen (1.05/0/72) · save() escribe epo 'e254'.
  G1 · ESCALERA _stepDown CON REMEDIO POR-FRAME: 90→72 (vivo) → fovea
       sutil +0.08 hasta techo 0.30 (la ÚNICA palanca que baja el coste
       del frame en sesión) → 60 EMERGENCIA → escala para la PRÓXIMA
       sesión con piso 1.0 · con el MENÚ abierto la imagen no se toca.
  S1 · SONDA DE BOOT: ronda 0 → 90→72 · ronda 1 → fovea +0.10 y escala
       −0.15 y CIERRA (cap 2) · emergencia 60 con media < 60.
  R1 · RELOJ EN TIEMPO REAL a ~17,6 FPS (heredado r253, intacto):
       ratio vuelo/reloj ≈ 1.
  R2 · CLAMP ANTI-ESPIRAL a 8 FPS: ratio ≈ 0.556 (cap dtFis 1/15).
  F1 · RED SOCIAL EN PAUSA EN EL RALLY: social.tick NO acumula (sale
       entero) con presenting ∧ !inHall ∧ !menuOpen ∧ state ≠ over;
       con la partida terminada ('over') la cadencia vuelve sola.
  + 0 pageerrors durante toda la sonda.

TÉCNICA: mismo arnés headless que r253 (render stubbed + isPresenting
parcheado + bucle pilotado a mano con setTimeout REAL).

Uso: python3 scripts/probe_fluid2_r254.py  (levanta su servidor estático)
Salida: resumen PASS/FAIL por caso.
"""
import asyncio
import functools
import http.server
import socketserver
import threading
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
PUERTO = 8763


def sirve():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler,
                                directory=str(RAIZ / 'public'))
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(('127.0.0.1', PUERTO), handler) as httpd:
        httpd.serve_forever()


# ── inyección por página: render stub + presenting (arnés r252/r253) ──
SETUP = """(() => {
  const g = window.__PP_GAME;
  if (!g) return 'SIN JUEGO';
  g.renderer.render = () => {};
  try { Object.defineProperty(g.renderer.xr, 'isPresenting',
        { value: true, configurable: true }); } catch (e) { return 'XR: ' + e; }
  g.connected[0] = true;
  g.connected[1] = true;
  return 'OK';
})()"""

INIT = """(() => {
  localStorage.setItem('pp_lang', 'es');
  if (localStorage.getItem('pp_perfil_activo') === null) {
    localStorage.setItem('pp_perfil_activo', 'pp1');
  }
  try { if (navigator.serviceWorker)
    navigator.serviceWorker.register = async () => {
      throw new Error('sw-off-qa'); };
  } catch (e) { /* */ }
  // FLUID2-P1 · perfil CONTAMINADO de la época e253 (sin epo válida):
  // escala 1.25 calibrada cuando los tiers aún eran 1.25/1.05
  localStorage.setItem('ppxr_perf_v2', JSON.stringify({
    tier: 'gen', auto: true, scale: 1.25, fovea: 0, rate: 90,
    cal: { fps: 88, when: 1700000000000, round: 1 }, ffr: 'def',
    epo: 'e253',
  }));
})()"""

INIT_EPOCA_OK = """(() => {
  localStorage.setItem('pp_lang', 'es');
  if (localStorage.getItem('pp_perfil_activo') === null) {
    localStorage.setItem('pp_perfil_activo', 'pp1');
  }
  try { if (navigator.serviceWorker)
    navigator.serviceWorker.register = async () => {
      throw new Error('sw-off-qa'); };
  } catch (e) { /* */ }
  // FLUID2-P1b · perfil de la ÉPOCA ACTUAL e254: se honra entero
  localStorage.setItem('ppxr_perf_v2', JSON.stringify({
    tier: 'gen', auto: true, scale: 1.10, fovea: 0, rate: 72,
    cal: { fps: 70, when: 1700000000000, round: 1 }, ffr: 'def',
    epo: 'e254',
  }));
})()"""

# ── R1/R2 · bola en vuelo limpio (sin drag → cinemática exacta) ──
BOLA_LIBRE = """window.__bolaLibre = (vy0) => {
  const g = window.__PP_GAME;
  window.__drvGen = (window.__drvGen || 0) + 1;
  if (window.__drv) window.__drv.on = false;
  g.rules.startMatch();
  g.exitHall();
  g.rules.state = 'rally';
  g.rules.server = 'player';
  g.tossed = true;
  g.resetToss();
  const b = g.ball;
  b.frozen = false;
  b.ppTransito = false;
  b.__ppRestIdx = -1;
  b.__ppMesa = 0;
  b.ignoreNet = true;
  b.ppEfecto = false;
  b.spin.set(0, 0, 0);
  b.dragMul = 0;
  b.pos.set(1.6, 1.0, 0.2);
  b.vel.set(0, vy0, 0);
  const pp = g.controllerPaddles[0];
  pp.pos.set(-0.6, 0.4, 1.7);
  pp.vel.set(0, 0, 0);
  pp.active = true;
  pp.glitchT = 0;
  return { y: b.pos.y, vy: b.vel.y };
}"""

MUESTRA_BOLA = """() => {
  const b = window.__PP_GAME.ball;
  return { t: performance.now(), y: b.pos.y, vy: b.vel.y };
}"""

PILOTA = """window.__pilota = (pasoMs) => {
  const g = window.__PP_GAME;
  const gen = (window.__drvGen = (window.__drvGen || 0) + 1);
  g.renderer.setAnimationLoop(null);
  window.__drv = { t: performance.now(), on: true, err: '', frames: 0 };
  const tick = () => {
    if (gen !== window.__drvGen) return;
    const d = window.__drv;
    if (!d || !d.on) return;
    d.t += pasoMs;
    d.frames++;
    try { g.animate(d.t); } catch (e) { d.err = String(e).slice(0, 160); }
    setTimeout(tick, pasoMs);
  };
  setTimeout(tick, pasoMs);
  return 'OK';
}"""

PARA_PILOTO = """() => {
  window.__drvGen = (window.__drvGen || 0) + 1;
  if (window.__drv) window.__drv.on = false;
  return true;
}"""


async def main():
    # ★★★ JUBILADA EN AUDIT4-8/FLU1 (fases 266-309) — NO EJECUTAR ★★★
    # Los sellos TX fijan la foto r254 (época e254, PERF_EPOCA/HZ_MS_VR,
    # tiers 1.10/1.0/1.05, texto de fovea r254) que las fases posteriores
    # LEGÍTIMAMENTE cambiaron: r256 FLUID3 (interruptor perf_max), r257
    # FLUID4 (volcado a demanda + palanca 512²), AUDIT4-8 (fases 266-270:
    # épocas renombradas, tiers re-afinados, sombra de la bola FUERA del
    # mapa por decisión del dueño), P1B (fase 271) y FLU1 (fase 309:
    # interpolación visual acc/h del bucle). La cobertura VIVA vive en
    # probe_fluid3_r256.py (interruptor), probe_fluid4_r257.py (volcado a
    # demanda + gobernador), probe_audit_r257.py (draw calls + política
    # AUDIT5) y probe_flu1.mjs (bucle de render). El main() corta con
    # aviso para que ninguna batería la arrastre.
    print('JUBILADA · probe_fluid2_r254 fue sustituida por probe_fluid3_r256 '
          '+ probe_fluid4_r257 + probe_audit_r257 + probe_flu1')
    print('(fases 256-309) — los sellos TX de la época e254 que esta sonda '
          'fija cambiaron de forma legítima en r256/r257/AUDIT4-8/P1B/FLU1.')
    raise SystemExit(0)
    import socket as _s
    import time as _t
    threading.Thread(target=sirve, daemon=True).start()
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

    # ══ TX · sellos estáticos ══
    game_txt = (RAIZ / 'public' / 'game.html').read_text(encoding='utf-8')
    print('TX · sellos estáticos del gobernador y del silencio en partida')
    afirmar('TX · tiers honestos r254 (Q3 1.10 · Q2 1.0 · gen 1.05, fovea 0)',
            "quest3: { label: 'Quest 3', scale: 1.10, fovea: 0, rate: 90 }" in game_txt and
            "quest2: { label: 'Quest 2', scale: 1.00, fovea: 0, rate: 72 }" in game_txt and
            "gen: { label: 'VR', scale: 1.05, fovea: 0, rate: 72 }" in game_txt, '')
    afirmar('TX · los tiers saturados de la era r250-r253 están fuera',
            "scale: 1.25, fovea: 0, rate: 90 }" not in game_txt and
            "scale: 1.20, fovea: 0, rate: 72 }" not in game_txt, '')
    afirmar("TX · PERF_EPOCA 'e254' presente",
            "const PERF_EPOCA = 'e254';" in game_txt, '')
    afirmar('TX · foveaMax() techo SUTIL 0.30 (la palanca por-frame vuelve)',
            'return 0.30;' in game_txt, '')
    afirmar('TX · _stepDown con la fovea sutil ANTES de la emergencia 60',
            'sutil y REAL' in game_txt and 'última palanca de tasa' in game_txt, '')
    afirmar('TX · texto del row de foveación honesto (ES: sutil ≤0.3)',
            'Foveación {v} · sutil ≤0.3 · centro nítido, sin anillos' in game_txt, '')
    afirmar('TX · CRAZY TV: ritmo de partida VR 10 Hz (HZ_MS_VR = 100)',
            'const HZ_MS_VR = 100;' in game_txt, '')
    afirmar('TX · CRAZY TV: emisor VOLÁTIL (sin buffering del relay caído)',
            'sock.volatile || sock' in game_txt, '')
    afirmar('TX · red social EN PAUSA en el rally (guard r254)',
            'EN PARTIDA VR NO HAY RED SOCIAL' in game_txt, '')
    afirmar('TX · el reloj r253 intacto (uiMax/fisMax 1/15)',
            'const PASO_TUNE = { uiMax: 1 / 15, fisMax: 1 / 15 };' in game_txt, '')
    # la física viaja como MÓDULO separado (public/modules/physics_engine.js)
    phys_txt = (RAIZ / 'public' / 'modules' / 'physics_engine.js').read_text(
        encoding='utf-8')
    afirmar('TX · física: tope de subpasos 96 intacto + auditoría r254 documentada',
            'MAX_SUBSTEP_DT * 96' in phys_txt and
            'AUDIT r254' in phys_txt and
            'MAX_SUBSTEP_DT * 24' not in phys_txt, '')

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
        await pg.wait_for_timeout(800)
        setup1 = await pg.evaluate(SETUP)
        afirmar('0 · página inyectada (render stub + presenting)',
                setup1 == 'OK', f'setup={setup1}')
        await pg.evaluate(BOLA_LIBRE)   # arnés de vuelo limpio (R1/R2)
        await pg.evaluate(PILOTA)

        # ══ P1 · ÉPOCA e254 (el perfil de la era e253 se descarta) ══
        print('P1 · época e254: el perfil de la era e253 (1.25) se descarta')
        p1 = await pg.evaluate("""() => {
          const p = window.__PP_GAME.perf;
          return { scale: p.scale, fovea: p.fovea, rate: p.rate,
                   lastCal: p.lastCal, tier: p.tier };
        }""")
        afirmar('P1a · la escala 1.25 de la era e253 NO sobrevive (default gen 1.05)',
                abs(p1['scale'] - 1.05) < 0.001, f"scale={p1['scale']}")
        afirmar('P1b · sin lastCal → la sonda recalibra al entrar en VR',
                p1['lastCal'] is None, f"lastCal={p1['lastCal']}")
        afirmar('P1c · fovea nace 0 (imagen COMPLETA de r252 intacta)',
                p1['fovea'] == 0, f"fovea={p1['fovea']}")
        await pg.evaluate('() => window.__PP_GAME.perf.save()')
        p1s = await pg.evaluate(
            "() => JSON.parse(localStorage.getItem('ppxr_perf_v2') || '{}')")
        afirmar("P1d · save() escribe epo:'e254'",
                p1s.get('epo') == 'e254', f"epo={p1s.get('epo')}")

        # ══ G1 · ESCALERA _stepDown CON REMEDIO POR-FRAME ══
        print('G1 · escalera: 72 → fovea sutil hasta 0.30 → 60 → escala próxima sesión')
        g1 = await pg.evaluate("""() => {
          const p = window.__PP_GAME.perf;
          const out = [];
          p.rate = 90; p.scale = 1.05; p.fovea = 0; p._coolDown = 0;
          p._stepDown(true);
          out.push({ paso: 's90', rate: p.rate, fovea: p.fovea, scale: p.scale });
          for (const k of ['s72a', 's72b', 's72c', 's72d']) {
            p._stepDown(false);
            out.push({ paso: k, rate: p.rate, fovea: p.fovea, scale: p.scale });
          }
          p._stepDown(false);
          out.push({ paso: 's60', rate: p.rate, fovea: p.fovea, scale: p.scale });
          p._stepDown(false);
          out.push({ paso: 'sEsc', rate: p.rate, fovea: p.fovea, scale: p.scale });
          // menú abierto: la imagen NO se toca
          const g = window.__PP_GAME;
          const mgViejo = g.menuGroup;
          g.menuOpen = true;
          g.menuGroup = { visible: true };
          p.rate = 60; p.fovea = 0; p.scale = 1.05;
          p._stepDown(false);
          out.push({ paso: 'sMenu', rate: p.rate, fovea: p.fovea, scale: p.scale });
          g.menuOpen = false;
          g.menuGroup = mgViejo;
          return out;
        }""")
        by = {o['paso']: o for o in g1}
        afirmar('G1a · 90 → 72 (vivo e inmediato), imagen intacta',
                by['s90']['rate'] == 72 and by['s90']['fovea'] == 0 and
                abs(by['s90']['scale'] - 1.05) < 0.001, f"{by['s90']}")
        afirmar('G1b · la fovea SUTIL sube +0.08 por escalón (coste real baja)',
                by['s72a']['fovea'] == 0.08 and by['s72b']['fovea'] == 0.16 and
                by['s72c']['fovea'] == 0.24, f"{by['s72a']} {by['s72b']} {by['s72c']}")
        afirmar('G1c · la fovea se detiene EXACTA en el techo 0.30 (sin anillos)',
                by['s72d']['fovea'] == 0.30 and by['s72d']['rate'] == 72,
                f"{by['s72d']}")
        afirmar('G1d · con la imagen al techo → 60 de EMERGENCIA',
                by['s60']['rate'] == 60 and by['s60']['fovea'] == 0.30,
                f"{by['s60']}")
        afirmar('G1e · la escala baja SOLO para la próxima sesión y al piso 1.0',
                abs(by['sEsc']['scale'] - 1.0) < 0.001 and by['sEsc']['rate'] == 60,
                f"{by['sEsc']}")
        afirmar('G1f · MENÚ abierto: ni fovea ni escala se degradan (se está leyendo)',
                by['sMenu']['fovea'] == 0 and
                abs(by['sMenu']['scale'] - 1.05) < 0.001 and by['sMenu']['rate'] == 60,
                f"{by['sMenu']}")

        # ══ S1 · SONDA DE BOOT (_probeRound, cap 2 rondas) ══
        print('S1 · sonda de boot: 90→72, luego fovea + escala, emergencia honesta')
        s1 = await pg.evaluate("""() => {
          const p = window.__PP_GAME.perf;
          const out = [];
          p.rate = 90; p.scale = 1.05; p.fovea = 0; p.auto = true;
          p.probe = { round: 0, t: 0, n: 0, acc: 0, min: 999, why: 'qa' };
          p._probeRound(40, 35);
          out.push({ ronda: 0, rate: p.rate, fovea: p.fovea,
                     scale: p.scale, activa: !!p.probe });
          if (p.probe) {
            p._probeRound(40, 35);
            out.push({ ronda: 1, rate: p.rate, fovea: p.fovea,
                       scale: p.scale, activa: !!p.probe });
          }
          return out;
        }""")
        afirmar('S1a · ronda 0 falla → 90→72 (vivo, sin quemar rondas)',
                s1 and s1[0]['rate'] == 72 and s1[0]['fovea'] == 0,
                f"{s1 and s1[0]}")
        afirmar('S1b · ronda 1 falla → fovea +0.10 y escala −0.15 (piso 1.0) y CIERRA',
                len(s1) > 1 and not s1[1]['activa'] and
                s1[1]['fovea'] == 0.10 and abs(s1[1]['scale'] - 1.0) < 0.001,
                f"{s1[1:]}")
        afirmar('S1c · cierre con media < 60 → emergencia 60 honesta',
                len(s1) > 1 and s1[1]['rate'] == 60, f"{s1[1:]}")

        # ══ F1 · RED SOCIAL EN PAUSA EN EL RALLY ══
        print('F1 · red social en pausa durante el rally VR')
        f1 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          if (!g.social) return null;
          const s = g.social;
          const out = {};
          // arnés: endpoint MUERTO en headless → stub para que la cadencia
          // viva alcance los acumuladores (el objetivo es probar el GUARD
          // r254, no la red). Los umbrales de disparo (20 s) no se tocan
          // con dt 1.0 → cero fetch.
          const baseVieja = s.base, pidViejo = s.pid;
          s.base = () => ({});
          s.pid = 'qa254';
          // red del arnés SILENCIADA: el latido/polls reales no tocan red
          const latidoViejo = s.latido;
          s.latido = async () => ({});
          s.pollLista = async () => ({});
          s.pollNumero = async () => ({});
          s.pollInvitas = async () => ({});
          const guardado = { beat: s._beatAcc, pollN: s._pollNAcc, pollI: s._pollIAcc };
          g.inHall = false; g.menuOpen = false;
          g.rules.state = 'rally';
          s.tick(1.0);
          out.rally = { beat: s._beatAcc, pollN: s._pollNAcc, pollI: s._pollIAcc };
          g.rules.state = 'over';
          s.tick(1.0);
          out.over = { beat: s._beatAcc, pollN: s._pollNAcc, pollI: s._pollIAcc };
          s._beatAcc = guardado.beat; s._pollNAcc = guardado.pollN;
          s._pollIAcc = guardado.pollI;
          s.base = baseVieja; s.pid = pidViejo; s.latido = latidoViejo;
          g.rules.state = 'rally';
          out.base = guardado;
          return out;
        }""")
        afirmar('F1a · con la partida viva el tick NO acumula (sale entero)',
                f1 is not None and
                abs(f1['rally']['beat'] - f1['base']['beat']) < 0.0001 and
                abs(f1['rally']['pollN'] - f1['base']['pollN']) < 0.0001 and
                abs(f1['rally']['pollI'] - f1['base']['pollI']) < 0.0001,
                f"rally={f1 and f1['rally']} base={f1 and f1['base']}")
        afirmar('F1b · con la partida terminada la cadencia vuelve sola (polls +1.0)',
                f1 is not None and
                abs(f1['over']['pollN'] - (f1['base']['pollN'] + 1.0)) < 0.0001 and
                abs(f1['over']['pollI'] - (f1['base']['pollI'] + 1.0)) < 0.0001,
                f"over={f1 and f1['over']} base={f1 and f1['base']}")

        # ══ R1 · RELOJ EN TIEMPO REAL (heredado r253) ══
        print('R1 · reloj en tiempo real a ~17,6 FPS (frames 56,7 ms)')
        await pg.evaluate('(v) => window.__bolaLibre(v)', 6.0)
        await pg.evaluate('(v) => window.__pilota(v)', 56.7)
        await pg.wait_for_timeout(250)
        m1a = await pg.evaluate(MUESTRA_BOLA)
        await pg.wait_for_timeout(800)
        m1b = await pg.evaluate(MUESTRA_BOLA)
        drv1 = await pg.evaluate(
            "() => ({ f: window.__drv.frames, err: window.__drv.err })")
        await pg.evaluate(PARA_PILOTO)
        t_wall1 = (m1b['t'] - m1a['t']) / 1000.0
        dy1 = m1b['y'] - m1a['y']
        denom1 = m1a['vy'] + m1b['vy']
        t_eff1 = (2.0 * dy1 / denom1) if abs(denom1) > 0.5 else -1.0
        ratio1 = t_eff1 / t_wall1 if t_wall1 > 0 else -1.0
        afirmar('R1a · el bucle pilotado corre (frames avanzan, sin error)',
                drv1['f'] > 10 and drv1['err'] == '',
                f"frames={drv1['f']} err={drv1['err']}")
        afirmar('R1b · el vuelo medido avanza 1:1 con el reloj de pared (ratio ≥ 0,90)',
                0.90 <= ratio1 <= 1.15,
                f"ratio={ratio1:.3f} · t_eff={t_eff1:.3f}s · t_wall={t_wall1:.3f}s")
        afirmar('R1c · la bola sigue en vuelo (la ventana no toca el suelo)',
                m1b['y'] > 0.25, f"y={m1b['y']:.3f}")

        # ══ R2 · CLAMP ANTI-ESPIRAL (frames de 120 ms ≈ 8 FPS) ══
        print('R2 · clamp anti-espiral a 8 FPS (frames 120 ms): ratio ≈ 0,556')
        await pg.evaluate('(v) => window.__bolaLibre(v)', 6.0)
        await pg.evaluate('(v) => window.__pilota(v)', 120.0)
        await pg.wait_for_timeout(250)
        m2a = await pg.evaluate(MUESTRA_BOLA)
        await pg.wait_for_timeout(600)
        m2b = await pg.evaluate(MUESTRA_BOLA)
        await pg.evaluate(PARA_PILOTO)
        t_wall2 = (m2b['t'] - m2a['t']) / 1000.0
        dy2 = m2b['y'] - m2a['y']
        denom2 = m2a['vy'] + m2b['vy']
        t_eff2 = (2.0 * dy2 / denom2) if abs(denom2) > 0.5 else -1.0
        ratio2 = t_eff2 / t_wall2 if t_wall2 > 0 else -1.0
        esperado2 = (1 / 15) / 0.120
        afirmar('R2a · el clamp actúa EXACTO en el cap (ratio 0,556 ± 0,06)',
                abs(ratio2 - esperado2) <= 0.06,
                f"ratio={ratio2:.3f} · esperado={esperado2:.3f}")
        afirmar('R2b · la bola sigue en vuelo (ventana sin suelo)',
                m2b['y'] > 0.25, f"y={m2b['y']:.3f}")

        # ══ P1b · ÉPOCA ACTUAL HONRADA (recarga con epo e254) ══
        print('P1b · época actual: el perfil con epo e254 se honra tras recargar')
        await b.close()
        b = await pw.chromium.launch(args=[
            '--enable-unsafe-swiftshader',
            '--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width': 1280, 'height': 800})
        pg.on('pageerror', lambda e: res['errores'].append(str(e)[:200]))
        await pg.add_init_script(INIT_EPOCA_OK)
        await pg.goto(f'http://127.0.0.1:{PUERTO}/game.html',
                      wait_until='domcontentloaded')
        await pg.wait_for_function(
            '() => window.__PP_GAME && window.__PP_VERSION', timeout=60000)
        await pg.wait_for_timeout(800)
        p1ok = await pg.evaluate("""() => {
          const p = window.__PP_GAME.perf;
          return { scale: p.scale, fovea: p.fovea, rate: p.rate,
                   lastCal: p.lastCal };
        }""")
        afirmar('P1e · escala 1.10 guardada CON epo e254 sobrevive la recarga',
                abs(p1ok['scale'] - 1.10) < 0.001, f"scale={p1ok['scale']}")
        afirmar('P1f · lastCal de la época actual se restaura',
                p1ok['lastCal'] is not None and
                p1ok['lastCal'].get('fps') == 70, f"lastCal={p1ok['lastCal']}")

        afirmar('+ · 0 pageerrors durante toda la sonda',
                len(res['errores']) == 0,
                f"errores={res['errores'][:3]}")
        await b.close()

    print()
    if fallos:
        print(f'RESULTADO: {len(fallos)} FALLOS → ' + ' · '.join(fallos))
        raise SystemExit(1)
    print('RESULTADO: PASS (FLUID2 r254)')


if __name__ == '__main__':
    asyncio.run(main())
