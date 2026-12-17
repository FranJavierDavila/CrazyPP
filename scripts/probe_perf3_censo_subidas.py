#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""probe_perf3_censo_subidas.py — CENSO DE SUBIDAS GL POR TEXTURA-CANVAS (P3).

Parchea texImage2D/texSubImage2D de WebGL1/WebGL2 ANTES de que el juego cargue
(add_init_script) y contabiliza CADA subida cuya fuente es canvas/vídeo/
ImageBitmap: fase, dimensión, bytes (≈w·h·4 RGBA) y momento. Al final, un
traverse de la escena etiqueta cada canvas con (objeto ← material.slot), y
agrega por (fase, canvas): nº de subidas, MB, MB/s y fulls vs subs.

Fases:
  boot · carga del juego (antes de tocar nada — precarga y build)
  A    · portada 2D (hall) idle · 8 s
  B    · XR falso + menú abierto en vestíbulo LEGADO (badge vivo mediante
         el patrón QA de perf2b: social.on=true, _uiCartela=()=>false) ·
         12 s — hovers naturales del barrido XR + tick del medallón ~2/s
  C    · rally 2D match vs CPU · 10 s — reloj 1 Hz, panel por punto,
         mensaje por aviso

Notas de método:
  · El coste se aproxima como w·h·4 (RGBA/UNSIGNED_BYTE, nivel 0): es la
    cuenta estándar de texImage2D desde canvas y la que usa el informe.
  · El parche NUNCA puede romper el juego: try/catch en cada evento y el
    original se llama siempre.
  · Techo de 40.000 eventos por seguridad de memoria.

Salida: RESULTADO · JSON en scripts/probe_out/perf3_censo.json
"""
import asyncio
import functools
import http.server
import json
import pathlib
import socketserver
import threading

RAIZ = pathlib.Path(__file__).resolve().parent.parent
FAKE = RAIZ / 'scripts' / 'xr_fake_session.js'
PORT = 8794
OUT = RAIZ / 'scripts' / 'probe_out'
OUT.mkdir(exist_ok=True)

# — inyección ANTES del juego: parche GL de contabilidad de subidas —
INYECTO_JS = """(() => {
  if (window.__PP_CENSO_OK) return;
  window.__PP_CENSO_OK = true;
  window.__PP_CENSO_FASE = 'boot';
  window.__PP_CENSO_EV = [];
  const REG = new Map();            // id -> fuente (para etiquetar al final)
  const WM = new WeakMap();         // fuente -> id
  let nid = 0;
  const esFuente = (s) => s && typeof s === 'object' && (
    s.tagName === 'CANVAS' ||
    (typeof OffscreenCanvas !== 'undefined' && s instanceof OffscreenCanvas) ||
    (typeof HTMLVideoElement !== 'undefined' && s instanceof HTMLVideoElement) ||
    (typeof ImageBitmap !== 'undefined' && s instanceof ImageBitmap));
  const idDe = (s) => {
    let id = WM.get(s);
    if (id === undefined) { id = ++nid; WM.set(s, id); REG.set(id, s); }
    return id;
  };
  window.__PP_CENSO_ID = idDe;
  window.__PP_CENSO_REG = REG;
  const parcha = (proto, nombre, k) => {
    if (!proto || !proto[nombre]) return;
    const orig = proto[nombre];
    proto[nombre] = function (...a) {
      try {
        const s = a[a.length - 1];
        if (esFuente(s) && window.__PP_CENSO_EV.length < 40000) {
          window.__PP_CENSO_EV.push({
            f: window.__PP_CENSO_FASE, k, id: idDe(s),
            w: s.videoWidth || s.width || 0, h: s.videoHeight || s.height || 0,
            b: (s.videoWidth || s.width || 0) * (s.videoHeight || s.height || 0) * 4,
            t: performance.now(),
          });
        }
      } catch (e) { /* la sonda jamás rompe el juego */ }
      return orig.apply(this, a);
    };
  };
  [typeof WebGLRenderingContext !== 'undefined'
        ? WebGLRenderingContext.prototype : null,
   typeof WebGL2RenderingContext !== 'undefined'
        ? WebGL2RenderingContext.prototype : null,
  ].forEach((p) => { parcha(p, 'texImage2D', 'full');
                     parcha(p, 'texSubImage2D', 'sub'); });
})();"""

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
    return { error: String(e.message || e) };
  }
}"""

FRAMES_JS = """() => window.__PP_GAME.renderer.info.render.frame"""

# — agregación final + etiquetado por traverse de la escena —
AGREGA_JS = """() => {
  const G = window.__PP_GAME;
  const EV = window.__PP_CENSO_EV;
  const idDe = window.__PP_CENSO_ID;
  const esLienzo = (im) => im && (
    im.tagName === 'CANVAS' ||
    (typeof OffscreenCanvas !== 'undefined' && im instanceof OffscreenCanvas) ||
    im.tagName === 'VIDEO');
  const ETIQ = new Map();
  G.scene.traverse((o) => {
    if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite)) return;
    const m = o.material; if (!m) return;
    (Array.isArray(m) ? m : [m]).forEach((mm) => {
      if (!mm) return;
      for (const k of Object.keys(mm)) {
        const v = mm[k];
        if (v && v.isTexture && v.image && esLienzo(v.image)) {
          const id = idDe(v.image);
          let s = ETIQ.get(id);
          if (!s) { s = new Set(); ETIQ.set(id, s); }
          s.add((o.name || o.type) + ' ← ' + (mm.type || 'mat') + '.' + k);
        }
      }
    });
  });
  const filas = new Map();
  for (const e of EV) {
    const key = e.f + '#' + e.id;
    let r = filas.get(key);
    if (!r) {
      r = { fase: e.f, id: e.id, w: e.w, h: e.h, n: 0, b: 0,
            t0: e.t, t1: e.t, fulls: 0, subs: 0 };
      filas.set(key, r);
    }
    r.n++; r.b += e.b;
    if (e.t < r.t0) r.t0 = e.t;
    if (e.t > r.t1) r.t1 = e.t;
    if (e.k === 'sub') r.subs++; else r.fulls++;
  }
  const out = [];
  for (const r of filas.values()) {
    const et = ETIQ.get(r.id);
    out.push({
      fase: r.fase, id: r.id, lienzo: r.w + 'x' + r.h,
      n: r.n, fulls: r.fulls, subs: r.subs,
      MB: +(r.b / 1048576).toFixed(2),
      MB_por_subida: +(r.b / Math.max(1, r.n) / 1048576).toFixed(3),
      dur_s: +((r.t1 - r.t0) / 1000).toFixed(1),
      MB_s: +(r.b / Math.max(0.001, r.t1 - r.t0) / 1048576).toFixed(2),
      label: et ? [...et].slice(0, 3).join(' · ') : '(fuera de escena)',
    });
  }
  out.sort((a, b) => b.MB - a.MB);
  return out;
}"""


def serve():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler,
                                directory=str(RAIZ / 'public'))
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(('127.0.0.1', PORT), handler) as httpd:
        httpd.serve_forever()


async def fase(nombre, page, dur):
    """Cambia de fase, espera dur s y devuelve resumen de frames."""
    await page.evaluate(f"() => {{ window.__PP_CENSO_FASE = '{nombre}'; }}")
    f0 = await page.evaluate(FRAMES_JS)
    await page.wait_for_timeout(dur)
    f1 = await page.evaluate(FRAMES_JS)
    ev = await page.evaluate(
        "() => window.__PP_CENSO_EV.filter(e => e.f === '" + nombre + "').length")
    print(f'  fase {nombre}: {dur / 1000:.0f} s · frames {f1 - f0} · eventos {ev}')
    return {'fase': nombre, 'frames': f1 - f0, 'eventos': ev}


async def main():
    from playwright.async_api import async_playwright
    pageerrors = []
    async with async_playwright() as p:
        browser = await p.chromium.launch(args=[
            '--enable-unsafe-swiftshader',
            '--autoplay-policy=no-user-gesture-required',
        ])
        page = await browser.new_page(viewport={'width': 1280, 'height': 800})
        page.on('pageerror', lambda e: pageerrors.append(str(e)))
        await page.add_init_script(INYECTO_JS)
        await page.add_init_script(FAKE.read_text(encoding='utf-8'))
        await page.goto(f'http://127.0.0.1:{PORT}/game.html',
                        wait_until='domcontentloaded', timeout=60000)
        await page.wait_for_function(
            '() => window.__PP_GAME && window.__PP_VERSION', timeout=60000)
        ver = await page.evaluate('() => window.__PP_VERSION')
        print('versión:', ver)
        await page.wait_for_timeout(1500)

        res = {}
        # — boot: lo acumulado durante la carga —
        boot_ev = await page.evaluate(
            "() => window.__PP_CENSO_EV.filter(e => e.f === 'boot').length")
        print(f'  fase boot: eventos {boot_ev}')
        res['boot_eventos'] = boot_ev

        # — A · portada 2D (hall) —
        res['A'] = await fase('A', page, 8000)

        # — B · XR falso + menú en vestíbulo legado con badge —
        st = await page.evaluate(SETSESSION_JS)
        print('  setSession:', st)
        await page.evaluate("""() => {
          const G = window.__PP_GAME;
          if (!G.menuOpen) G.toggleMenu();
          G.social.on = true; G.social.nOnline = 7;
          G._uiCartela = () => false;      // fallback legado: badge horneado
          G.drawMenu();
        }""")
        await page.wait_for_timeout(1200)
        res['B'] = await fase('B', page, 12000)

        # — C · rally 2D (partida real con CPU) —
        await page.evaluate("""() => {
          const G = window.__PP_GAME;
          if (G.menuOpen) G.toggleMenu();
          delete G._uiCartela;             // limpia el parche de la fase B
          window.__pp2DPlay = true; G.mode = 'survival';
          G.switchMode('match');
        }""")
        await page.wait_for_timeout(2500)
        res['C'] = await fase('C', page, 10000)

        # — agregación y ranking —
        filas = await page.evaluate(AGREGA_JS)
        tot = {}
        for f in filas:
            t = tot.setdefault(f['fase'], {'n': 0, 'MB': 0.0})
            t['n'] += f['n']; t['MB'] += f['MB']
        res['totales_por_fase'] = {
            k: {'subidas': v['n'], 'MB': round(v['MB'], 1)} for k, v in tot.items()}
        res['filas'] = filas

        print('\n  === TOTALES POR FASE ===')
        for k, v in res['totales_por_fase'].items():
            print(f"  {k:5s} · {v['subidas']:6d} subidas · {v['MB']:9.1f} MB")
        print('\n  === TOP 15 POR MB ===')
        for i, f in enumerate(filas[:15], 1):
            print(f"  {i:2d}. [{f['fase']:4s}] {f['lienzo']:>10s} · "
                  f"{f['n']:5d} sub ({f['fulls']}f/{f['subs']}s) · "
                  f"{f['MB']:8.2f} MB · {f['MB_s']:7.2f} MB/s · "
                  f"{f['MB_por_subida']:6.3f} MB/sub · {f['label'][:58]}")

        (OUT / 'perf3_censo.json').write_text(
            json.dumps(res, ensure_ascii=False, indent=1), encoding='utf-8')
        print('\n  pageerrors:', len(pageerrors), pageerrors[:2])
        ok = (not pageerrors and all(
            res.get(x, {}).get('frames', 0) > 0 for x in ('A', 'B', 'C')))
        print('RESULTADO:', 'PASS' if ok else 'REVISAR')
        await browser.close()


if __name__ == '__main__':
    threading.Thread(target=serve, daemon=True).start()
    asyncio.run(main())
