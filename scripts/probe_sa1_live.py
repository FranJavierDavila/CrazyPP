#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""SA1 · SONDA EN VIVO de la háptica modulada y el game feel del golpeo
(v3.14.2-SA1). Verifica sobre el juego REAL (game.html servido + Playwright):
  · HAPTIC_TUNE expuesto VIVO en window.__ppDebug.hapticTune (kill-switch).
  · SERVE_TUNE.spinPreserveMin = 12 visible en la página (SAQ1).
  · pala · intensidad por pegada REAL (max vRel, salida — SON18 en la mano).
  · pala · punto dulce offC: centro 14 ms · medio 20 · canto 28 y sordo ×0.75.
  · pala · CARÁCTER cepillado: |spin| ≥ 25 → +8 ms de grano y ×0.85.
  · pala · chispas de impacto (pool fijo) en golpe fuerte — FUERA en máxima
    fluidez (perf.maxFluidez).
  · mesa · UN pulso por bote (cooldown 15 ms del mismo frame: esquina+canto).
  · red · carácter: seco 24 ms · roce tangencial hasta 40 ms.
  · kill-switch on: 0 → fórmula FIS2 legada byte a byte.
Uso: python3 scripts/probe_sa1_live.py
"""
import asyncio
import functools
import http.server
import json
import socketserver
import threading
import time
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
PUERTO = 8772

ok_n = 0
ko_n = 0


def afirma(nombre, cond, extra=''):
    global ok_n, ko_n
    if cond:
        ok_n += 1
        print(f'  ✓ {nombre}' + (f' · {extra}' if extra else ''))
    else:
        ko_n += 1
        print(f'  ✗ FALLO {nombre}' + (f' · {extra}' if extra else ''))


def sirve():
    class Silencio(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass

        def handle_one_request(self):
            try:
                super().handle_one_request()
            except (ConnectionResetError, BrokenPipeError):
                self.close_connection = True

    handler = functools.partial(Silencio, directory=str(RAIZ / 'public'))
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(('127.0.0.1', PUERTO), handler) as httpd:
        httpd.serve_forever()


ESPÍA = """() => {
  const g = window.__PP_GAME;
  const rec = [];
  g.__SA1_orig = g.haptic;
  g.haptic = (i, s, m) => { rec.push({ i, s: +s, m: Math.round(+m) }); return true; };
  const xr = g.renderer.xr;
  Object.defineProperty(xr, 'isPresenting', {
    get: () => window.__SA1_xrOn === true, configurable: true });
  window.__SA1_rec = rec;
  return true;
}"""

CONDUCE = """(evs) => {
  const g = window.__PP_GAME;
  window.__SA1_xrOn = true;          // atómico: ningún rAF interleavea
  const n0 = window.__SA1_rec.length;
  g.processEvents(evs);
  window.__SA1_xrOn = false;
  return window.__SA1_rec.slice(n0);
}"""

PALA = lambda sp, sa, off, soft=False: json.dumps({
    'type': 'paddle', 'who': 'ai', 'speed': sp, 'salida': sa, 'offC': off,
    'soft': soft, 'sfx': not soft, 'paddleIndex': 0, 'imanAim': False,
    'pos': {'x': 0.1, 'y': 1.0, 'z': 0.0}})

MESA = lambda sp=2.0, edge=False: json.dumps({
    'type': 'table', 'speed': sp, 'edge': edge,
    'pos': {'x': 0.0, 'y': 0.76, 'z': 0.5}})

RED = lambda sp, tang: json.dumps({
    'type': 'net', 'speed': sp, 'tang': tang,
    'pos': {'x': 0.0, 'y': 0.93, 'z': 0.0}})


async def main():
    hilo = threading.Thread(target=sirve, daemon=True)
    hilo.start()
    for _ in range(30):
        try:
            import socket as _s
            _s.create_connection(('127.0.0.1', PUERTO), 0.3).close()
            break
        except OSError:
            time.sleep(0.2)
    from playwright.async_api import async_playwright
    async with async_playwright() as p:
        b = await p.chromium.launch(args=[
            '--enable-unsafe-swiftshader',
            '--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width': 1280, 'height': 800})
        errores = []
        pg.on('pageerror', lambda e: errores.append(str(e)))
        await pg.goto(f'http://127.0.0.1:{PUERTO}/game.html',
                      wait_until='domcontentloaded')
        await pg.wait_for_function(
            '() => window.__PP_GAME && window.__PP_VERSION', timeout=90000)
        await pg.wait_for_timeout(600)

        # A · palancas expuestas y vivas
        exp = await pg.evaluate("""() => ({
          hap: window.__ppDebug && window.__ppDebug.hapticTune,
          spm: window.__ppDebug && window.__ppDebug.serveTune &&
               window.__ppDebug.serveTune.spinPreserveMin })""")
        afirma('HAPTIC_TUNE VIVO en __ppDebug', bool(exp['hap']) and
               exp['hap'].get('on') == 1 and exp['hap'].get('tableCoolMs') == 15)
        afirma('SERVE_TUNE.spinPreserveMin = 12 (SAQ1)', exp['spm'] == 12,
               str(exp['spm']))

        # B · espía de haptic + presencia XR atómica
        okSpy = await pg.evaluate(ESPÍA)
        afirma('espía de haptic instalado', okSpy is True)

        # C · pala · centro limpio: pegada real 4.8 → 0.40 · 14 ms
        r = await pg.evaluate(f"({CONDUCE})([{PALA(4.8, 4.8, 0.1)}])")
        afirma('pala centro: 1 pulso', len(r) == 1)
        if r:
            afirma('pala centro: intensidad = pegada real /12 (0.40)',
                   abs(r[0]['s'] - 0.40) < 0.005, f"s={r[0]['s']:.4f}")
            afirma('pala centro: punto dulce SECO 14 ms', r[0]['m'] == 14,
                   f"m={r[0]['m']}")

        # D · pala · canto (offC 0.8): 28 ms y sordo ×0.75
        r = await pg.evaluate(f"({CONDUCE})([{PALA(6.0, 6.0, 0.8)}])")
        if r:
            afirma('pala canto: intensidad ×0.75 (0.375)',
                   abs(r[0]['s'] - 0.375) < 0.005, f"s={r[0]['s']:.4f}")
            afirma('pala canto: 28 ms', r[0]['m'] == 28, f"m={r[0]['m']}")

        # E · pala · CEPILLADO: |spin| 30 ≥ 25 → grano +8 ms · ×0.85
        # (el spin se fija y se conduce ATÓMICAMENTE: el rAF entre evaluates
        # decae/reinicia la bola — dentro del bloque no hay interleaving)
        r = await pg.evaluate("""(ev) => {
          const g = window.__PP_GAME;
          g.ball.spin.set(-30, 0, 0);
          window.__SA1_xrOn = true;
          const n0 = window.__SA1_rec.length;
          g.processEvents([ev]);
          window.__SA1_xrOn = false;
          return { rec: window.__SA1_rec.slice(n0), spin: g.ball.spin.length() };
        }""", json.loads(PALA(5.0, 5.0, 0.2)))
        r = r['rec']
        if r:
            afirma('pala cepillado: duración 22 ms (14+8 grano)',
                   r[0]['m'] == 22, f"m={r[0]['m']}")
            afirma('pala cepillado: amplitud ×0.85 (0.354)',
                   abs(r[0]['s'] - (5 / 12) * 0.85) < 0.005, f"s={r[0]['s']:.4f}")

        # F · pala · SMASH ACOMPAÑADO: vRel 0.5 · salida 9 → pegada real manda
        r = await pg.evaluate(f"({CONDUCE})([{PALA(0.5, 9.0, 0.1)}])")
        if r:
            afirma('pala smash acompañado: intensidad 0.75 (salida real /12)',
                   abs(r[0]['s'] - 0.75) < 0.005, f"s={r[0]['s']:.4f}")
            afirma('pala smash acompañado: 14 ms (tock seco)', r[0]['m'] == 14)

        # G · chispas de impacto (golpe fuerte) — y FUERA en máxima fluidez
        # (el pool `bursts` vive en el closure; los Points del group son el
        # indicador observable: visible=true mientras el estallido arde)
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          for (const p of g.chispas.group.children) p.visible = false;
        }""")
        await pg.evaluate(f"({CONDUCE})([{PALA(7.0, 7.0, 0.1)}])")
        vivos = await pg.evaluate(
            "() => window.__PP_GAME.chispas.group.children.filter(p => p.visible).length")
        afirma('chispas de impacto en golpe fuerte (pool fijo)', vivos >= 1,
               f"{vivos} estallido(s)")
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          for (const p of g.chispas.group.children) p.visible = false;
          g.perf.maxFluidez = true;
        }""")
        await pg.evaluate(f"({CONDUCE})([{PALA(7.0, 7.0, 0.1)}])")
        vivos2 = await pg.evaluate(
            "() => window.__PP_GAME.chispas.group.children.filter(p => p.visible).length")
        await pg.evaluate("() => { window.__PP_GAME.perf.maxFluidez = false; }")
        afirma('máxima fluidez: chispas APAGADAS (cero coste visual)',
               vivos2 == 0, f"{vivos2} estallidos")

        # H · mesa · doble disparo del MISMO instante = UN pulso (ambos
        # eventos en el mismo tick: el 2.º ve dtMesa ≈ 0 < 15 → suprimido;
        # entre evaluates reales pasan >15 ms — por eso van juntos)
        r1 = await pg.evaluate(f"({CONDUCE})([{MESA(2.0)}])")
        r2 = await pg.evaluate(
            f"({CONDUCE})([{MESA(2.0)}, {MESA(2.0, True)}])")
        await pg.wait_for_timeout(25)
        r3 = await pg.evaluate(f"({CONDUCE})([{MESA(2.0)}])")
        afirma('mesa 1.er bote: vibra', len(r1) == 1)
        afirma('mesa ráfaga mismo instante (llano+canto): UN solo pulso',
               len(r2) == 1, f"{len(r2)} pulsos")
        afirma('mesa bote posterior ≥15 ms: vibra (nada mudo)', len(r3) == 1)

        # I · red · seco corto vs roce tangencial con grano
        r = await pg.evaluate(f"({CONDUCE})([{RED(3.0, 0.0)}])")
        if r:
            afirma('red golpe seco: 24 ms tick corto', r[0]['m'] == 24,
                   f"m={r[0]['m']}")
        r = await pg.evaluate(f"({CONDUCE})([{RED(1.0, 0.8)}])")
        if r:
            afirma('red roce tangencial: grano ~31 ms (tangR 0.44)',
                   30 <= r[0]['m'] <= 33, f"m={r[0]['m']}")
            afirma('red roce: amplitud sutil (< 0.22)', r[0]['s'] <= 0.22,
                   f"s={r[0]['s']:.3f}")

        # J · kill-switch on: 0 → fórmula FIS2 legada (vRel puro, sin grano)
        await pg.evaluate("() => { window.__ppDebug.hapticTune.on = 0; }")
        r = await pg.evaluate(f"({CONDUCE})([{PALA(0.5, 9.0, 0.1)}])")
        if r:
            afirma('kill-switch: intensidad legada 0.05 (vRel/12 con piso)',
                   abs(r[0]['s'] - 0.05) < 0.003, f"s={r[0]['s']:.4f}")
            afirma('kill-switch: duración legada 14 ms', r[0]['m'] == 14)
        r = await pg.evaluate(f"({CONDUCE})([{PALA(5.0, 5.0, 0.5)}])")
        if r:
            afirma('kill-switch: SIN grano de cepillado (20 ms zona media)',
                   r[0]['m'] == 20, f"m={r[0]['m']}")
        await pg.evaluate("() => { window.__ppDebug.hapticTune.on = 1; }")

        # K · 0 pageerrors en toda la sesión
        await pg.wait_for_timeout(400)
        afirma('0 pageerrors en toda la sesión', not errores,
               '; '.join(errores[:2]))

        await b.close()

    print(f'\nSA1 LIVE · {ok_n} OK · {ko_n} FALLO(S) (probe_sa1_live)')
    raise SystemExit(1 if ko_n else 0)


if __name__ == '__main__':
    asyncio.run(main())
