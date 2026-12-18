#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""SONDA de HITCHES AUDIT-3 · mide los dt de frame durante el arranque de
una partida normal (velo) y de La Locura (telón) — cuenta los frames con
dt > 120 ms y el peor dt. SwiftShader es CPU: los absolutos no valen para
FPS, sí para detectar CONGELACIONES tipo 5150/2983 ms."""
import asyncio
import sys
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

SITE = sys.argv[1] if len(sys.argv) > 1 else '/home/z/my-project/prod-repo/pages-site'
PORT = int(sys.argv[2]) if len(sys.argv) > 2 else 3022


class H(SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=SITE, **k)

    def log_message(self, *a):
        pass


class Q(ThreadingHTTPServer):
    def handle_error(self, *a):
        pass


MEDIR = """() => new Promise((res) => {
  const dts = [];
  let prev = performance.now();
  const t0 = prev;
  const tick = () => {
    const t = performance.now();
    const dt = t - prev; prev = t;
    if (dts.length < 4000) dts.push(dt);
    if (t - t0 < 10000) requestAnimationFrame(tick); else res(dts);
  };
  requestAnimationFrame(tick);
})"""

def resumen(dts, etiqueta):
    grandes = [d for d in dts if d > 120]
    brutos = [d for d in dts if d > 400]
    fps_med = 1000.0 / (sum(dts) / len(dts)) if dts else 0
    print(f'· {etiqueta}: frames={len(dts)} · dt medio={sum(dts)/max(1,len(dts)):.1f} ms '
          f'(~{fps_med:.0f} FPS SwiftShader) · >120ms={len(grandes)} · >400ms={len(brutos)} '
          f'· peor={max(dts):.0f} ms')
    if brutos:
        print('   dts brutos:', [f'{d:.0f}' for d in sorted(brutos, reverse=True)[:8]])
    return len(brutos)


async def main():
    httpd = Q(('127.0.0.1', PORT), H)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    from playwright.async_api import async_playwright
    async with async_playwright() as pw:
        b = await pw.chromium.launch(args=['--enable-unsafe-swiftshader',
                                           '--autoplay-policy=no-user-gesture-required'])
        p = await b.new_page(viewport={'width': 1280, 'height': 800})
        errs = []
        p.on('pageerror', lambda e: errs.append(str(e)))
        await p.goto(f'http://127.0.0.1:{PORT}/game.html',
                     wait_until='domcontentloaded', timeout=60_000)
        try:
            await p.wait_for_function('() => !!window.__game', timeout=45_000)
        except Exception as e:
            print('no game:', e); return
        await p.wait_for_timeout(2000)

        # 1 · partida normal por el menú (velo de cambiarModo)
        await p.evaluate("""() => {
          const G = window.__game;
          G.menuOpen = true; G.menuPage = 'main';
          G._menuConchaPintada = false; G.menuHover = []; G.drawMenu();
          const pj = (G.menuRects||[]).findIndex((x)=>x.id==='page:jugar');
          G.menuClick(pj, 0); G.drawMenu();
          const st = (G.menuRects||[]).findIndex((x)=>x.id==='start');
          G.menuClick(st, 0);
        }""")
        await p.wait_for_timeout(400)
        dts = await p.evaluate(MEDIR)
        n1 = resumen(dts, 'partida normal (arranque + 10 s)')

        # 2 · locura (telón)
        await p.evaluate("""() => {
          const G = window.__game;
          try { G.goHomeHall && G.goHomeHall(); } catch (e) {}
          G.menuOpen = true; G.menuPage = 'main';
          G._menuConchaPintada = false; G.menuHover = []; G.drawMenu();
          const st = (G.menuRects||[]).findIndex((x)=>x.id==='start');
          if (st >= 0) G.menuClick(st, 0);
        }""")
        await p.wait_for_timeout(1500)
        await p.evaluate("() => { window.__game.champs.launch('locura'); }")
        await p.wait_for_timeout(600)
        dts2 = await p.evaluate(MEDIR)
        n2 = resumen(dts2, 'locura (telón + arranque + 10 s)')

        st = await p.evaluate("""() => {
          const G = window.__game;
          return { activeId: G.champs && G.champs.activeId, state: G.rules.state,
            cola: G._megaPrewarmQ ? G._megaPrewarmQ.length : 0,
            bso: !!(G.audio && G.audio._arcBuf), telon: !!G.champCurtain };
        }""")
        print('· estado final locura:', st)
        for e in errs[:8]:
            print('· pageerror:', e[:200])
        await b.close()
    httpd.shutdown()
    print(('SONDA: ' + str(n1 + n2) + ' congelaciones >400 ms') if (n1 + n2)
          else 'SONDA: sin congelaciones >400 ms en ninguno de los dos arranques')


asyncio.run(main())
