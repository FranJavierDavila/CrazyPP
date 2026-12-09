#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
r118_en_toss_strobe.py — REPRO del bloqueo del dueño: «al salir del tutorial
EN INGLÉS y jugar una partida, lanzando la bola se quedó bloqueada la imagen»
(desde los audios VOZ2). El camino NUNCA ejercitado por las sondas: el TOSS
REAL en partido (audio.serve()) tras academia+tutfin, EN EL BANCO EN, más la
simulación del foco de audio de la Quest (suspend/resume del AudioContext).

Instrumentación: rebuilds del contexto de audio CON su razón (tryFreshRunning
envuelto), gl_lost, stalls por latencia de timers, heap, frames/5 s, tiempo
SÍNCRONO de _loadVoice (atob + bucle byte a byte) y caché del banco.

Salida: stdout + download/r118_en_toss.json.
Uso: python3 scripts/r118_en_toss_strobe.py [url]
"""
import asyncio
import json
import sys
import time
from pathlib import Path

RAIZ = Path('/home/z/my-project')
URL = sys.argv[1] if len(sys.argv) > 1 and not sys.argv[1].startswith('--') \
    else 'http://localhost:3007/game.html'

INSTRUMENTO = r"""
(() => {
  if (window.__PP_EN) return;
  const S = window.__PP_EN = {
    t0: performance.now(), ctxs: [], lost: [], restored: [],
    stalls: [], heap: [], frames: [], warn: [], rebuilds: [],
    loadVoice: [], serve: 0, speak: [], errs: 0,
  };
  const T = () => Math.round((performance.now() - S.t0) / 100) / 10;
  const OAC = window.AudioContext;
  if (OAC) {
    window.AudioContext = function (...a) {
      S.ctxs.push(T());
      return new OAC(...a);
    };
    window.AudioContext.prototype = OAC.prototype;
  }
  const hook = (cv) => {
    if (!cv || cv.__ppE) return;
    cv.__ppE = true;
    cv.addEventListener('webglcontextlost', () => S.lost.push(T()));
    cv.addEventListener('webglcontextrestored', () => S.restored.push(T()));
  };
  new MutationObserver(() => {
    for (const cv of document.querySelectorAll('canvas')) hook(cv);
  }).observe(document, { childList: true, subtree: true });
  setInterval(() => {
    const t0 = performance.now();
    setTimeout(() => {
      const d = performance.now() - t0 - 250;
      if (d > 250) S.stalls.push({ t: T(), ms: Math.round(d) });
    }, 250);
  }, 250);
  setInterval(() => {
    const G = window.__PP_GAME;
    S.frames.push(G && G.renderer ? G.renderer.info.render.frame : -1);
    if (performance.memory) S.heap.push(Math.round(
      performance.memory.usedJSHeapSize / 1048576));
  }, 2000);
  const cw = console.warn, ci = console.info;
  console.warn = (...a) => {
    S.warn.push({ t: T(), w: a.map(String).join(' ').slice(0, 110) });
    if (S.warn.length > 60) S.warn.shift();
    cw(...a);
  };
  console.info = (...a) => {
    const s = a.map(String).join(' ');
    if (s.includes('[Audio]')) S.warn.push({ t: T(), i: s.slice(0, 110) });
    if (S.warn.length > 60) S.warn.shift();
    ci(...a);
  };
  window.addEventListener('error', () => S.errs++);
})();
"""

ENVOLVER = r"""
(() => {
  const G = window.__PP_GAME;
  if (!G || !G.audio) return 'sin audio';
  const S = window.__PP_EN, A = G.audio;
  const tfr = A.tryFreshRunning.bind(A);
  A.tryFreshRunning = (reason) => {
    const r = tfr(reason);
    S.rebuilds.push({ t: Math.round((performance.now() - S.t0) / 100) / 10,
                      reason: String(reason || '').slice(0, 60), ok: !!r });
    return r;
  };
  const lv = A._loadVoice.bind(A);
  A._loadVoice = (ctx) => {
    const t0 = performance.now();
    lv(ctx);
    S.loadVoice.push({ t: Math.round((performance.now() - S.t0) / 100) / 10,
                       syncMs: Math.round(performance.now() - t0) });
  };
  const sp = A.speakPlan.bind(A);
  A.speakPlan = (plan) => {
    const t0 = performance.now();
    const r = sp(plan);
    S.speak.push({ t: Math.round((performance.now() - S.t0) / 100) / 10,
                   n: (plan || []).length, ms: Math.round(performance.now() - t0),
                   ok: !!r });
    return r;
  };
  const sv = A.serve.bind(A);
  A.serve = () => { S.serve++; return sv(); };
  return 'envuelto';
})();
"""

RESUMEN = r"""
(() => {
  const S = window.__PP_EN;
  const fr = S.frames;
  const tasa = fr.length > 1 ? Math.round(((fr[fr.length - 1] - fr[0]) /
    Math.max(1, fr.length - 1)) * 10) / 10 : 0;
  return {
    ctxs: S.ctxs.length, lost: S.lost, restored: S.restored,
    stalls: S.stalls.length, stallDetalle: S.stalls.slice(0, 16),
    tasaFrames: tasa, heap: S.heap.slice(0, 3).concat(['...'],
      S.heap.slice(-3)), heapMax: Math.max(...S.heap, 0),
    rebuilds: S.rebuilds, loadVoice: S.loadVoice, serve: S.serve,
    speak: S.speak.slice(-12), warn: S.warn.slice(-30), errs: S.errs,
  };
})();
"""


async def main():
    from playwright.async_api import async_playwright
    async with async_playwright() as p:
        b = await p.chromium.launch(args=[
            '--enable-unsafe-swiftshader',
            '--autoplay-policy=no-user-gesture-required',
        ])
        pg = await b.new_page(viewport={'width': 1280, 'height': 800})
        pg.on('pageerror', lambda e: print(f'  [pageerror] {str(e)[:120]}'))
        await pg.add_init_script(
            "try{localStorage.setItem('pp_tele','0');"
            "localStorage.setItem('pp_lang','en')}catch(e){}")
        await pg.add_init_script(INSTRUMENTO)
        await pg.goto(URL, wait_until='domcontentloaded')
        await pg.wait_for_function(
            '() => window.__PP_GAME && window.__PP_VERSION', timeout=60000)
        ver = await pg.evaluate('() => window.__PP_VERSION')
        print(f'· build: {ver} · idioma: '
              f'{await pg.evaluate("() => localStorage.getItem(\'pp_lang\')")}')
        await asyncio.sleep(5)   # boot + banco EN (primera carga síncrona)
        print(f"· envoltorio: {await pg.evaluate(ENVOLVER)}")
        r0 = await pg.evaluate(RESUMEN)
        print(f"· boot: ctxs={r0['ctxs']} loadVoice={r0['loadVoice']} "
              f"heap={r0['heap']} stalls={r0['stalls']}")
        fases = [
            ('academia', """(() => { window.__pp2DPlay = true;
                try { window.__PP_TUT.start(window.__PP_GAME);
                      return window.__PP_TUT.estado().paso; }
                catch (e) { return String(e).slice(0, 80); } })()"""),
            ('stop(done) tutfin', """(() => {
                try { window.__PP_TUT.stop(window.__PP_GAME, { done: true });
                      return 'tutfin anunciado'; }
                catch (e) { return String(e).slice(0, 80); } })()"""),
            ('partido start', """(() => {
                try { if (window.__PP_GAME.menuAction)
                        { window.__PP_GAME.menuAction('start'); return 'ok'; }
                      return 'sin menuAction'; }
                catch (e) { return String(e).slice(0, 80); } })()"""),
            ('TOSS REAL', """(() => {
                const G = window.__PP_GAME;
                try {
                  G.rules.state = 'serve'; G.rules.server = 'player';
                  G.resetToss();
                  G.tossFromHand(G.ballHand, true);
                  return { tossed: G.tossed, serve: window.__PP_EN.serve };
                } catch (e) { return String(e).slice(0, 80); } })()"""),
        ]
        for nombre, js in fases:
            r = await pg.evaluate(js)
            print(f"· {nombre}: {str(r)[:120]}")
            await asyncio.sleep(6)
        # fase D · foco de audio Quest: suspend 3 s y resume
        print(f"· suspend ctx: {await pg.evaluate('''(() => {
            const A = window.__PP_GAME.audio;
            try { A.ctx.suspend(); setTimeout(() => { try { A.ctx.resume(); }
                  catch (e) {} }, 3000); return 'suspendido 3 s'; }
            catch (e) { return String(e).slice(0, 60); } })()''')}")
        await asyncio.sleep(8)
        # segundo toss tras el ciclo de foco
        r = await pg.evaluate("""(() => {
            const G = window.__PP_GAME;
            try { G.rules.state = 'serve'; G.rules.server = 'player';
                  G.resetToss(); G.tossFromHand(G.ballHand, true);
                  return { tossed: G.tossed, serve: window.__PP_EN.serve }; }
            catch (e) { return String(e).slice(0, 80); } })()""")
        print(f"· TOSS 2 (tras foco): {str(r)[:120]}")
        await asyncio.sleep(20)
        r = await pg.evaluate(RESUMEN)
        print(json.dumps(r, indent=1, ensure_ascii=False)[:2600])
        (RAIZ / 'download' / 'r118_en_toss.json').write_text(
            json.dumps(r, indent=1, ensure_ascii=False))
        await b.close()

asyncio.run(main())
