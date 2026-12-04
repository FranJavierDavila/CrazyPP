#!/usr/bin/env python3
"""Experimento decisivo de la bola fantasma: simula la condición del visor
(inAR+pstOn → la guardia de enterHall retorna sin limpiar) y observa la
bola antes/después y a los 30 frames (¿alguien la resucita u oculta?)."""
import asyncio
import http.server
import socketserver
import threading
import functools
from pathlib import Path

RAIZ = Path('/home/z/my-project')
PUERTO = 3020


def sirve():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler,
                                directory=str(RAIZ / 'public'))
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(('127.0.0.1', PUERTO), handler) as httpd:
        httpd.serve_forever()


async def main():
    hilo = threading.Thread(target=sirve, daemon=True)
    hilo.start()
    import time as _t
    for _ in range(30):
        try:
            import socket as _s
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
        await pg.add_init_script(
            "localStorage.setItem('pp_lang','es');"
            "localStorage.setItem('pp_perfil_v1',"
            "'{\"pais\":\"ES\",\"marco\":\"oro\",\"avatar\":\"pinguino\","
            "\"nombre\":\"JAVIER\"}');")
        await pg.goto(f'http://127.0.0.1:{PUERTO}/game.html',
                      wait_until='domcontentloaded')
        await pg.wait_for_function(
            '() => window.__PP_GAME && window.__PP_VERSION', timeout=60000)
        await pg.wait_for_timeout(2000)

        snap = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          return { inHall: !!g.inHall, inAR: !!g.inAR, pstOn: !!g.pstOn,
            bola: !!g.ballMesh && g.ballMesh.visible,
            blob: !!g.blob && g.blob.visible,
            estela: !!g.trailObj && g.trailObj.visible,
            mesa: !!g.tableGroup && g.tableGroup.visible,
            estado: g.rules && g.rules.state };
        }""")
        print('ARRANQUE WEB:', snap)

        # condición del visor: AR con passthrough, hall no entrado aún
        res = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g.inHall = false; g.inAR = true; g.pstOn = true;
          g.ballMesh.visible = true;   // la bola NACE visible (constructor)
          g.blob.visible = true;
          g.enterHall();               // con la guardia actual: retorno seco
          return { bola: g.ballMesh.visible, blob: g.blob.visible,
                   inHall: !!g.inHall };
        }""")
        print('TRAS enterHall (condición visor):', res)
        await pg.wait_for_timeout(800)
        res2 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          return { bola: g.ballMesh.visible, blob: g.blob.visible,
                   estado: g.rules && g.rules.state };
        }""")
        print('A LOS 800 ms:', res2)


asyncio.run(main())
