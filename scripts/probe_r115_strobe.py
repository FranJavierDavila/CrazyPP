#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
probe_r115_strobe.py — REPRO del bug del dueño: «tras terminar el tutorial,
en una partida normal, la imagen se congela y parpadea a ráfagas».

Instrumentación inyectada ANTES de cargar el juego (add_init_script):
  · AudioContext/WebKitAudioContext contados con marca de tiempo (el watchdog
    tryFreshRunning reconstruye el contexto — cada rebuild es una ráfaga).
  · webglcontextlost / webglcontextrestored en TODOS los canvas.
  · requestAnimationFrame: deltas por frame, stalls (>200 ms) agregados
    por ventanas de 5 s.
  · performance.memory (montón JS) muestreado cada 2 s.

Fases (siguiendo el flujo del dueño):
  A · boot → ARRANCAR la academia por API (__PP_TUT.start) → esperar a los
      GLB/mandos → stop({done:true}) — el mismo camino que anuncia tutfin.
  B · PARTIDO (menú 'start') 90 s instrumentado: log de announce/speakPlan
      (texto, nº átomos, TIEMPO de mezcla síncrono) + stalls + rebuilds.
  C · CONTROL: misma partida SIN pasar por la academia (recarga limpia con
      pp_tut_done=1) — el delta A+B vs C aísla el factor academia.

Salida: informe en stdout + download/probe_r115_strobe.json.
Uso: python3 scripts/probe_r115_strobe.py [url] [--skip-control]
"""
import asyncio
import json
import sys
import time
from pathlib import Path

RAIZ = Path('/home/z/my-project')
URL = sys.argv[1] if len(sys.argv) > 1 and not sys.argv[1].startswith('--') \
    else 'http://localhost:3007/game.html'
SKIP_CONTROL = '--skip-control' in sys.argv

INSTRUMENTO = r"""
(() => {
  if (window.__PP_PROBE) return;
  const S = window.__PP_PROBE = {
    ctxs: [], lost: [], restored: [], stalls: [], late: [],
    heap: [], consoleWarn: 0, consoleErr: 0, frames: [],
    ann: [], mix: [], t0: performance.now(),
  };
  const T = () => (performance.now() - S.t0) / 1000;
  const win = () => Math.floor(T() / 5);
  // 1 · AudioContext counter (watchdog rebuilds)
  const OAC = window.AudioContext;
  if (OAC) {
    window.AudioContext = function (...a) {
      S.ctxs.push({ t: Math.round(T()) });
      return new OAC(...a);
    };
    window.AudioContext.prototype = OAC.prototype;
  }
  // 2 · canvas context loss
  const hook = (cv) => {
    if (!cv || cv.__ppHooked) return;
    cv.__ppHooked = true;
    cv.addEventListener('webglcontextlost', (e) => S.lost.push(Math.round(T())));
    cv.addEventListener('webglcontextrestored', () => S.restored.push(Math.round(T())));
  };
  const raiz = document.documentElement;
  if (raiz) {
    new MutationObserver(() => {
      for (const cv of document.querySelectorAll('canvas')) hook(cv);
    }).observe(raiz, { childList: true, subtree: true });
  }
  // 3 · stalls por LATENCIA de timers (independiente de rAF) + frames/5 s
  setInterval(() => {
    const t0 = performance.now();
    setTimeout(() => {
      const d = performance.now() - t0 - 250;   // latido de 250 ms
      if (d > 250) {
        const w = win();
        S.late[w] = (S.late[w] || 0) + 1;
        S.stalls.push({ t: Math.round(T()), ms: Math.round(d) });
      }
    }, 250);
  }, 250);
  // 4 · heap cada 2 s
  setInterval(() => {
    S.frames[win()] = window.__PP_GAME && window.__PP_GAME.renderer
      ? window.__PP_GAME.renderer.info.render.frame : -1;
    if (performance.memory) S.heap.push({
      t: Math.round(T()), mb: Math.round(performance.memory.usedJSHeapSize / 1048576),
    });
  }, 2000);
  // 5 · console counters
  const cw = console.warn, ce = console.error;
  console.warn = (...a) => { S.consoleWarn++; S.ann.push({ t: Math.round(T()), warn: String(a[0]).slice(0, 120) }); cw(...a); };
  console.error = (...a) => { S.consoleErr++; S.ann.push({ t: Math.round(T()), err: String(a[0]).slice(0, 160) }); ce(...a); };
})();
"""

ENVOLVER_VOZ = r"""
(() => {
  const G = window.__PP_GAME;
  if (!G || !G.audio) return 'sin __PP_GAME';
  const S = window.__PP_PROBE;
  const A = G.audio;
  const sp = A.speakPlan.bind(A);
  A.speakPlan = (plan) => {
    const t0 = performance.now();
    const r = sp(plan);
    const ms = performance.now() - t0;
    S.mix.push({ t: Math.round((performance.now() - S.t0) / 1000), ms: Math.round(ms), n: (plan || []).length, ok: !!r });
    return r;
  };
  const an = A.announce.bind(A);
  A.announce = (text, force) => {
    S.ann.push({ t: Math.round((performance.now() - S.t0) / 1000), ann: String(text || '').slice(0, 60), force: !!force });
    return an(text, force);
  };
  return 'voz envuelta';
})();
"""

RESUMEN = r"""
(() => {
  const S = window.__PP_PROBE;
  const fr = Object.values(S.frames || {});
  const tasa = fr.length ? Math.round(((fr[fr.length - 1] - fr[0]) / Math.max(1, fr.length - 1)) * 10) / 10 : 0;
  return {
    ctxs: S.ctxs.length, lost: S.lost.length, restored: S.restored.length,
    stalls: S.stalls.length, stallDetalle: S.stalls.slice(0, 20),
    late: S.late, framesPor5s: S.frames, tasaFrames: tasa,
    warns: S.consoleWarn, errs: S.consoleErr,
    ann: S.ann.slice(-40), mix: S.mix,
    heapIni: (S.heap[0] || {}).mb,
    heapFin: (S.heap[S.heap.length - 1] || {}).mb,
    heapMax: S.heap.reduce((m, h) => Math.max(m, h.mb), 0),
  };
})();
"""


async def fase(nombre, page, pasos, seg):
    """Ejecuta pasos JS y deja correr `seg` segundos midiendo."""
    print(f'\n--- FASE {nombre} ---')
    for etiqueta, js in pasos:
        r = await page.evaluate(js)
        print(f'  · {etiqueta}: {str(r)[:110]}')
    fin = time.monotonic() + seg
    while time.monotonic() < fin:
        await asyncio.sleep(min(5, max(1, fin - time.monotonic())))
    r = await page.evaluate(RESUMEN)
    print(f"  · ctxs={r['ctxs']} lost={r['lost']} restored={r['restored']} "
          f"stalls={r['stalls']} tasaFrames={r['tasaFrames']}/5s "
          f"heap {r['heapIni']}→{r['heapFin']} MB (max {r['heapMax']})")
    return r


async def main():
    from playwright.async_api import async_playwright
    resultados = {}
    async with async_playwright() as p:
        b = await p.chromium.launch(args=[
            '--enable-unsafe-swiftshader',
            '--autoplay-policy=no-user-gesture-required',
        ])

        # ---------- FASE A+B · academia (como el dueño) → partido ----------
        pg = await b.new_page(viewport={'width': 1280, 'height': 800})
        pg.on('pageerror', lambda e: print(f'  [pageerror] {str(e)[:130]}'))
        await pg.add_init_script("try{localStorage.setItem('pp_tele','0')}catch(e){}")
        await pg.add_init_script(INSTRUMENTO)
        await pg.goto(URL, wait_until='domcontentloaded')
        await pg.wait_for_function('() => window.__PP_GAME && window.__PP_VERSION', timeout=60000)
        ver = await pg.evaluate('() => window.__PP_VERSION')
        print(f'· build: {ver} · {URL}')
        await asyncio.sleep(4)   # el banco de voz y la sala respiran

        r = await fase(
            'A · ACADEMIA (arranque + desmontaje del dueño)', pg, [
                ('__PP_TUT presente', '() => !!window.__PP_TUT'),
                ('arrancar academia',
                 '() => { try { window.__PP_TUT.start(window.__PP_GAME);'
                 ' return { tutV1: !!window.__PP_GAME.tutV1 }; }'
                 ' catch (e) { return { err: String(e).slice(0, 120) }; } }'),
            ], 12)
        resultados['academia'] = r

        r = await fase(
            'A2 · stop({done:true}) → tutfin + premio + confetti', pg, [
                ('stop(done)',
                 '() => { try { window.__PP_TUT.stop({ done: true });'
                 ' return { activo: !!window.__PP_GAME.tutV1 }; }'
                 ' catch (e) { return { err: String(e).slice(0, 120) }; } }'),
            ], 8)
        resultados['tutfin'] = r

        await pg.evaluate(ENVOLVER_VOZ)

        r = await fase(
            'B · PARTIDO 90 s (academia antes, como el dueño)', pg, [
                ('partido menú start',
                 '() => { try { const G = window.__PP_GAME;'
                 ' if (G.menuAction) { G.menuAction("start"); return "menuAction ok"; }'
                 ' G.switchMode("match"); return "switchMode ok"; }'
                 ' catch (e) { return "err: " + String(e).slice(0, 120); } }'),
            ], 90)
        resultados['partido_post_academia'] = r
        await pg.close()

        # ---------- FASE C · CONTROL: partido limpio SIN academia ----------
        if not SKIP_CONTROL:
            pg2 = await b.new_page(viewport={'width': 1280, 'height': 800})
            pg2.on('pageerror', lambda e: print(f'  [pageerror] {str(e)[:130]}'))
            await pg2.add_init_script(
                "try{localStorage.setItem('pp_tele','0');"
                "localStorage.setItem('pp_tut_done','1')}catch(e){}")
            await pg2.add_init_script(INSTRUMENTO)
            await pg2.goto(URL, wait_until='domcontentloaded')
            await pg2.wait_for_function('() => window.__PP_GAME && window.__PP_VERSION', timeout=60000)
            await asyncio.sleep(4)
            await pg2.evaluate(ENVOLVER_VOZ)
            r = await fase('C · CONTROL · partido 90 s SIN academia', pg2, [
                ('partido menú start',
                 '() => { try { const G = window.__PP_GAME;'
                 ' if (G.menuAction) { G.menuAction("start"); return "menuAction ok"; }'
                 ' G.switchMode("match"); return "switchMode ok"; }'
                 ' catch (e) { return "err: " + String(e).slice(0, 120); } }'),
            ], 90)
            resultados['control_sin_academia'] = r
            await pg2.close()

        await b.close()

    # ---------- informe ----------
    print('\n================ INFORME R115 ================')
    for k, v in resultados.items():
        print(f"\n· {k}: ctxs={v['ctxs']} lost={v['lost']} stalls={v['stalls']} "
              f"tasa={v['tasaFrames']}/5s errs={v['errs']} warns={v['warns']} heap→{v['heapFin']}MB")
        if v['stallDetalle']:
            print(f'  stalls: {v["stallDetalle"][:8]}')
        if v['mix']:
            print(f"  mezclas: {v['mix'][:10]}")
    sal = RAIZ / 'download/probe_r115_strobe.json'
    sal.parent.mkdir(exist_ok=True)
    sal.write_text(json.dumps(resultados, indent=1, ensure_ascii=False), encoding='utf-8')
    print(f'\n· detalle: {sal}')


if __name__ == '__main__':
    asyncio.run(main())
