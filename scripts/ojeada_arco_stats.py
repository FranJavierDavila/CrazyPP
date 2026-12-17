#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Chequeo visual rápido del ARCO: página finpartido con la cartela de
estadísticas abierta (_finStatsAb) — comparte _finCartela con el banner
(fase 219: volver 232×99 + filaY0 0,0945 → sin solape también en el arco)."""
import asyncio
import base64
import functools
import http.server
import io
import socketserver
import threading
from pathlib import Path

from PIL import Image

RAIZ = Path(__file__).resolve().parent.parent
SAL = RAIZ / 'scripts' / 'probe_out'
PUERTO = 3129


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
    async with async_playwright() as p:
        b = await p.chromium.launch(args=[
            '--enable-unsafe-swiftshader',
            '--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width': 1280, 'height': 800})
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        await pg.add_init_script("localStorage.setItem('pp_lang','es');"
            "localStorage.setItem('pp_perfil_v1','{\"pais\":\"ES\"}');"
            "localStorage.setItem('pp_player_name','Xavier');")
        await pg.goto(f'http://127.0.0.1:{PUERTO}/game.html',
                      wait_until='domcontentloaded')
        await pg.wait_for_function(
            '() => window.__PP_GAME && window.__PP_VERSION', timeout=60000)
        await pg.wait_for_timeout(2000)
        # partido rápido → _finDatos reales → abrir el ARCO en finpartido
        # con la cartela de estadísticas abierta (camino del menú)
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          window.__pp2DPlay = true;
          if (g.inHall) { try { g.exitHall(); } catch (e) { /* */ } }
          try { g.closeMenu(); } catch (e) { /* */ }
          g.mode = 'match';
          g.rules.mode = 'match';
          g.rules.startMatch('match');
          g.rules.bestOf = 3;
          g.resetToss();
        }""")
        await pg.wait_for_timeout(900)
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g.rules.scorePlayer = 3; g.rules.scoreAi = 10;
          g.rules.applyPoint('ai', 'out');
        }""")
        await pg.wait_for_timeout(400)
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          for (let i = 0; i < 6; i++) g.processIntents(g.rules.update(0.5));
        }""")
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g.rules.scorePlayer = 3; g.rules.scoreAi = 10;
          g.rules.applyPoint('ai', 'out');
        }""")
        await pg.wait_for_timeout(400)
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          for (let i = 0; i < 6; i++) g.processIntents(g.rules.update(0.5));
        }""")
        await pg.evaluate(
            "() => { const g = window.__PP_GAME;"
            " for (let i = 0; i < 6; i++) g._finVigila(0.5); }")
        await pg.wait_for_function(
            "() => { const g = window.__PP_GAME;"
            " return g.rules.state === 'over' && !!g._finDatos; }",
            timeout=15000)
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          // cerrar el banner y abrir el ARCO en la página de fin con stats
          g.fanfareBanner.group.visible = false;
          g._finStatsAb = true;
          g.menuPage = 'finpartido';
          g.menuOpen = true;
          g.anchorMenu(true);
          g.drawMenu();
        }""")
        await pg.wait_for_function(
            "() => { const g = window.__PP_GAME;"
            " return !!g._filasImg && g._filasImg.complete; }", timeout=15000)
        await pg.wait_for_timeout(600)
        b64 = await pg.evaluate(
            "() => window.__PP_GAME.menuCanvas.toDataURL('image/png')")
        im = Image.open(io.BytesIO(
            base64.b64decode(b64.split(',', 1)[1]))).convert('RGB')
        W, H = im.size
        # recorte de la panela C (derecha del lienzo 3696×1400)
        im.save(SAL / 'btn1_arco_full.png')
        im.crop((948, 0, 2748, 1400)).resize((760, 590)).save(
            SAL / 'btn1_arco_stats.jpg', quality=75)
        # escaneo del renglón de nombres (y chips) en la panela C
        for cy in (1023, 1258):
            blanc = sum(1 for xx in range(1620, 1900, 2)
                        if all(v > 190 for v in im.getpixel((xx, cy))))
            print('renglón', cy, 'blancos:', blanc,
                  'datos:', await pg.evaluate(
                      "() => { const g = window.__PP_GAME; const d = g._finDatos||{};"
                      " return [d.pNombre, d.rNombre]; }"))
        print('errores:', len(errs), errs[:2])
        await b.close()


if __name__ == '__main__':
    raise SystemExit(asyncio.run(main()))
