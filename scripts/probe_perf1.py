#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""probe_perf1.py — LÍNEA BASE DE RENDIMIENTO del juego (2D + XR falso).

Fases:
  A · PORTADA 2D (hall): 8 s — fps, draw calls, triángulos, heap
  B · XR FALSO + MENÚ ABIERTO: setSession + toggleMenu + barrido de mandos
      (10 s) — repintados drawMenu / _menuTexSube (cada subida ≈ 20,7 MB:
      lienzo 3696×1400×4 troceado a las 3 panelas) + fps en sesión XR
  C · RALLY 2D: switchMode('match') + __pp2DPlay (10 s) — fps del rallye,
      física + IA + efectos vivos
  D · CENSO ESTRUCTURAL: traverse de la escena (meshes/materiales/luces/
      transparentes/texturas-canvas/geometrías/triángulos)

Salida: RESULTADO · JSON en scripts/probe_out/perf1.json
"""
import asyncio
import functools
import http.server
import json
import pathlib
import socketserver
import sys
import threading

RAIZ = pathlib.Path(__file__).resolve().parent.parent
FAKE = RAIZ / 'scripts' / 'xr_fake_session.js'
PORT = 8792
OUT = RAIZ / 'scripts' / 'probe_out'
OUT.mkdir(exist_ok=True)

MENU_BYTES = 3696 * 1400 * 4   # lienzo CONFIG_MENUS ×4 bytes/px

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

PATCH_JS = """() => {
  const G = window.__PP_GAME;
  G._pf = { dm: 0, sub: 0, tdm: 0, tsub: 0 };
  if (!G.__pfPatched) {
    G.__pfPatched = true;
    const dm0 = G.drawMenu.bind(G);
    const sub0 = G._menuTexSube.bind(G);
    G.drawMenu = function (...a) {
      const t0 = performance.now();
      const r = dm0(...a);
      G._pf.dm++; G._pf.tdm += performance.now() - t0;
      return r;
    };
    G._menuTexSube = function (...a) {
      const t0 = performance.now();
      const r = sub0(...a);
      G._pf.sub++; G._pf.tsub += performance.now() - t0;
      return r;
    };
  }
  return true;
}"""

TICK_JS = """() => {
  const G = window.__PP_GAME;
  const inf = G.renderer.info;
  return {
    frame: inf.render.frame,
    calls: inf.render.calls,
    tris: inf.render.triangles,
    tex: inf.memory.textures,
    geo: inf.memory.geometries,
    heap: (performance.memory && performance.memory.usedJSHeapSize) || 0,
    dm: G._pf.dm, sub: G._pf.sub,
    tdm: G._pf.tdm, tsub: G._pf.tsub,
    t: performance.now(),
    presenting: !!G.renderer.xr.isPresenting,
    menuOpen: !!G.menuOpen,
    estado: G.rules ? G.rules.state : '?',
  };
}"""

CENSO_JS = """() => {
  const G = window.__PP_GAME;
  const c = { total: 0, meshes: 0, points: 0, lines: 0, sprites: 0,
              lights: 0, transparent: 0, canvasTex: 0 };
  const mats = new Set();
  const geos = new Set();
  let tris = 0;
  G.scene.traverse((o) => {
    c.total++;
    if (o.isMesh) c.meshes++;
    else if (o.isPoints) c.points++;
    else if (o.isLine) c.lines++;
    else if (o.isSprite) c.sprites++;
    else if (o.isLight) c.lights++;
    if (o.isMesh || o.isPoints || o.isLine || o.isSprite) {
      const m = o.material;
      if (m) {
        (Array.isArray(m) ? m : [m]).forEach((mm) => {
          mats.add(mm);
          if (mm.transparent) c.transparent++;
          if (mm.map && mm.map.image &&
              mm.map.image.tagName === 'CANVAS') c.canvasTex++;
        });
      }
      const g = o.geometry;
      if (g) {
        geos.add(g);
        if (g.index) tris += g.index.count / 3;
        else if (g.attributes && g.attributes.position)
          tris += g.attributes.position.count / 3;
      }
    }
  });
  c.mats = mats.size; c.geos = geos.size; c.tris = Math.round(tris);
  return c;
}"""


def serve():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler,
                                directory=str(RAIZ / 'public'))
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(('127.0.0.1', PORT), handler) as httpd:
        httpd.serve_forever()


async def resume(nombre, page, dur_muestreo, dur_total, menu_bytes=0):
    """Muestrea TICK_JS cada 120 ms; agrega fps, calls, heap, menú."""
    m0 = await page.evaluate(TICK_JS)
    serie = []
    t0 = asyncio.get_event_loop().time()
    while asyncio.get_event_loop().time() - t0 < dur_muestreo:
        s = await page.evaluate(TICK_JS)
        serie.append(s)
        await page.wait_for_timeout(120)
    await page.wait_for_timeout(dur_total)
    m1 = await page.evaluate(TICK_JS)
    dur = max(0.001, (m1['t'] - m0['t']) / 1000.0)
    frames = m1['frame'] - m0['frame']
    fps = frames / dur
    dms = m1['dm'] - m0['dm']
    subs = m1['sub'] - m0['sub']
    heap_mb = (m1['heap'] - m0['heap']) / 1048576.0
    gc = 0
    prev = None
    for s in serie:
        if prev is not None and s['heap'] and prev['heap'] and \
                prev['heap'] - s['heap'] > 2 * 1048576:
            gc += 1
        prev = s
    calls = [s['calls'] for s in serie if s['calls']]
    tris = [s['tris'] for s in serie if s['tris']]
    r = {
        'fase': nombre, 'fps': round(fps, 1), 'frames': frames,
        'dur_s': round(dur, 1),
        'calls_avg': round(sum(calls) / len(calls), 1) if calls else None,
        'calls_max': max(calls) if calls else None,
        'tris_avg': round(sum(tris) / len(tris)) if tris else None,
        'heap_mb_delta': round(heap_mb, 1), 'gc_prox': gc,
        'drawMenu': dms, 'menuTexSube': subs,
        'dm_ms_total': round(m1['tdm'] - m0['tdm'], 1),
        'sub_ms_total': round(m1['tsub'] - m0['tsub'], 1),
        'sub_MB_s': round(subs * menu_bytes / dur / 1048576.0, 1) if dur else 0,
    }
    print('  ' + nombre + ':', json.dumps(r, ensure_ascii=False))
    return r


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

        await page.add_init_script(FAKE.read_text(encoding='utf-8'))
        await page.goto(f'http://127.0.0.1:{PORT}/game.html',
                        wait_until='domcontentloaded', timeout=60000)
        await page.wait_for_function(
            '() => window.__PP_GAME && window.__PP_VERSION', timeout=60000)
        ver = await page.evaluate('() => window.__PP_VERSION')
        print('versión:', ver)
        await page.wait_for_timeout(1500)
        await page.evaluate(PATCH_JS)

        res = {}

        # — A · portada 2D (hall) —
        await page.wait_for_timeout(1000)
        res['A'] = await resume('A·portada2D', page, 6, 8)

        # — B · XR falso + menú abierto con barrido de mandos —
        st = await page.evaluate(SETSESSION_JS)
        print('  setSession:', st)
        await page.wait_for_timeout(1200)
        abierto = await page.evaluate(
            '() => { const G = window.__PP_GAME;'
            ' if (!G.menuOpen) G.toggleMenu(); return G.menuOpen; }')
        print('  menú abierto:', abierto)
        await page.evaluate(PATCH_JS)
        res['B'] = await resume('B·XR_menu', page, 8, 10, MENU_BYTES)

        # — C · rally 2D (partida real con CPU) —
        await page.evaluate(
            '() => { const G = window.__PP_GAME;'
            ' if (G.menuOpen) G.toggleMenu();'
            " window.__pp2DPlay = true; G.mode = 'survival';"
            " G.switchMode('match'); }")
        await page.wait_for_timeout(2500)
        await page.evaluate(PATCH_JS)
        res['C'] = await resume('C·rally2D', page, 8, 10)

        # — D · censo estructural —
        censo = await page.evaluate(CENSO_JS)
        print('  D·censo:', json.dumps(censo, ensure_ascii=False))
        res['D'] = censo
        res['menu_bytes_por_subida'] = MENU_BYTES

        (OUT / 'perf1.json').write_text(
            json.dumps(res, ensure_ascii=False, indent=1), encoding='utf-8')
        await page.screenshot(path=str(OUT / 'perf1_rally.png'))
        chk_err = not pageerrors
        print('  pageerrors:', len(pageerrors), pageerrors[:2])
        print('RESULTADO:', 'PASS' if (chk_err and res.get('A', {}).get('fps')
                                       and res.get('C', {}).get('fps')) else 'REVISAR')
        await browser.close()


if __name__ == '__main__':
    threading.Thread(target=serve, daemon=True).start()
    asyncio.run(main())
