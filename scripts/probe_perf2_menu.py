#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""probe_perf2_menu.py — ECONOMÍA DEL REPINTADO DEL MENÚ (XR falso).

Mide de forma determinista, con el árbol ya caliente:
  1 · ráfaga de hover: drawMenu() ×5 cada 150 ms — coste por llamada (ms)
      y subidas _menuTexSube (≈ 20,7 MB por llamada: 3 panelas enteras)
  2 · medallón social (r87): drawMenu() ×6 cada 500 ms — el patrón que el
      menú ejecuta SÓLO mientras social.medallonVivo() en páginas main/multi
  3 · diferencia canvas-paint vs subida: dm_ms vs sub_ms por llamada
Salida: JSON en scripts/probe_out/perf2_menu.json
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
PORT = 8793
OUT = RAIZ / 'scripts' / 'probe_out'
OUT.mkdir(exist_ok=True)

SETSESSION_JS = """async () => {
  const g = window.__PP_GAME;
  const gl = g.renderer.getContext();
  gl.makeXRCompatible = () => Promise.resolve();
  g.renderer.xr.enabled = true;
  const ses = window.__ppFakeXR.crear(gl, { blend: 'alpha-blend' });
  await g.renderer.xr.setSession(ses);
  return { presenting: g.renderer.xr.isPresenting };
}"""

PREPARA_JS = """() => {
  const G = window.__PP_GAME;
  G._pf = { veces: [] };
  const dm0 = G.drawMenu.bind(G);
  const sub0 = G._menuTexSube.bind(G);
  G._pf.dm0 = dm0; G._pf.sub0 = sub0;
  G.drawMenu = function (...a) {
    const t0 = performance.now();
    const r = dm0(...a);
    G._pf.veces.push({ dm: performance.now() - t0, sub: 0 });
    return r;
  };
  G._menuTexSube = function (...a) {
    const t0 = performance.now();
    const r = sub0(...a);
    const u = G._pf.veces[G._pf.veces.length - 1];
    if (u && u.sub === 0) u.sub = performance.now() - t0;
    return r;
  };
  if (!G.menuOpen) G.toggleMenu();
  return { menuOpen: G.menuOpen, visible: !!(G.menuGroup && G.menuGroup.visible),
           presenting: G.renderer.xr.isPresenting };
}"""

LLAMA_JS = """() => { const G = window.__PP_GAME; G.drawMenu(); return G._pf.veces.length; }"""


def serve():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler,
                                directory=str(RAIZ / 'public'))
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(('127.0.0.1', PORT), handler) as httpd:
        httpd.serve_forever()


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
        print('versión:', await page.evaluate('() => window.__PP_VERSION'))
        await page.wait_for_timeout(2000)

        st = await page.evaluate(SETSESSION_JS)
        print('setSession:', st)
        await page.wait_for_timeout(1500)
        st2 = await page.evaluate(PREPARA_JS)
        print('menú:', st2)
        await page.wait_for_timeout(1500)          # caliente (shaders/texturas)

        await page.evaluate('() => { window.__PP_GAME._pf.veces = []; }')

        # 1 · ráfaga de hover: 5 repintados cada 150 ms
        for _ in range(5):
            await page.evaluate(LLAMA_JS)
            await page.wait_for_timeout(150)
        # 2 · medallón: 6 repintados cada 500 ms
        for _ in range(6):
            await page.evaluate(LLAMA_JS)
            await page.wait_for_timeout(500)

        veces = await page.evaluate('() => window.__PP_GAME._pf.veces')
        dms = [round(v['dm'], 1) for v in veces]
        subs = [round(v['sub'], 1) for v in veces]
        mb = 3696 * 1400 * 4 / 1048576.0
        r = {
            'n': len(veces),
            'dm_ms': dms, 'dm_ms_avg': round(sum(dms) / max(1, len(dms)), 1),
            'sub_ms': subs, 'sub_ms_avg': round(sum(subs) / max(1, len(subs)), 1),
            'MB_por_repintado': round(mb, 1),
            'nota': 'hover=1..5 cada 150 ms · medallón=6..11 cada 500 ms',
        }
        print(json.dumps(r, ensure_ascii=False, indent=1))
        (OUT / 'perf2_menu.json').write_text(
            json.dumps(r, ensure_ascii=False, indent=1), encoding='utf-8')
        print('pageerrors:', len(pageerrors), pageerrors[:2])
        print('RESULTADO:', 'PASS' if (not pageerrors and r['n'] == 11) else 'REVISAR')
        await browser.close()


if __name__ == '__main__':
    threading.Thread(target=serve, daemon=True).start()
    asyncio.run(main())
