#!/usr/bin/env python3
"""Reproducción del bug del dueño: bola fantasma con sombra en el medio del
hall al arrancar (cartela del menú correcta al fondo). Captura el frame de
arranque y sondea la escena THREE buscando mallas de bola visibles."""
import asyncio
import base64
import http.server
import socketserver
import threading
import functools
from pathlib import Path

RAIZ = Path('/home/z/my-project')
SAL = RAIZ / 'scripts' / 'probe_out'
SAL.mkdir(exist_ok=True)
PUERTO = 3019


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
    res = {'errores': []}
    async with async_playwright() as p:
        b = await p.chromium.launch(args=[
            '--enable-unsafe-swiftshader',
            '--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width': 1280, 'height': 800})
        pg.on('pageerror', lambda e: res['errores'].append(str(e)[:200]))
        await pg.add_init_script(
            "localStorage.setItem('pp_lang','es');"
            "localStorage.setItem('pp_perfil_v1',"
            "'{\"pais\":\"ES\",\"marco\":\"oro\",\"avatar\":\"pinguino\","
            "\"nombre\":\"JAVIER\"}');")
        await pg.goto(f'http://127.0.0.1:{PUERTO}/game.html',
                      wait_until='domcontentloaded')
        await pg.wait_for_function(
            '() => window.__PP_GAME && window.__PP_VERSION', timeout=60000)
        await pg.wait_for_timeout(2500)

        # rects del landing de visitante → entrar al juego (JUGAR EN VR)
        ids = await pg.evaluate(
            "() => window.__PP_GAME.menuRects.map(r => r.id).join(',')")
        print('RECTS LANDING:', ids[:300])
        elegido = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const i = g.menuRects.findIndex(r => r.id === 'page:jugar');
          if (i < 0) return null;
          g.menuClick(i);
          return g.menuRects[i].id;
        }""")
        print('CLIC ENTRADA:', elegido)
        await pg.wait_for_timeout(3200)

        # captura de la PÁGINA completa (hall 3D + cartela)
        await pg.screenshot(path=str(SAL / 'hall_arranque.png'))
        im = __import__('PIL.Image', fromlist=['Image']).open(
            SAL / 'hall_arranque.png')
        im.thumbnail((1400, 1400))
        im.save(SAL / 'mini_hall_arranque.png')

        # sondeo: estado + esferas proyectadas a PANTALLA
        info = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const out = { menuPage: g.menuPage || null,
                        menuOpen: !!g.menuOpen };
          const esc = g.scene || g.escena ||
            (g.renderer && g.renderer.scene);
          if (!esc) { out.sinEscena = true; return out; }
          const cam = esc.camera || g.camera;
          out.bolas = [];
          const v = cam ? cam.position.clone() : null;
          esc.traverse((o) => {
            const esfera = o.geometry &&
              o.geometry.type === 'SphereGeometry';
            let blanco = false;
            const mat = Array.isArray(o.material)
              ? o.material[0] : o.material;
            if (mat && mat.color) {
              const h = mat.color.getHexString();
              blanco = h >= 'e0' ||
                ['fff8ef', 'fff2cf', 'f6e3ae'].includes(h);
            }
            if (!esfera && !blanco) return;
            const wp = o.getWorldPosition(
              new (o.position.constructor)(0, 0, 0));
            const p = cam ? wp.project(cam) : null;
            out.bolas.push({
              esfera, blanco,
              visible: o.visible,
              mundo: [wp.x, wp.y, wp.z].map(v => Math.round(v*10)/10),
              pantalla: p ? [Math.round((p.x*0.5+0.5)*100),
                            Math.round((p.y*0.5+0.5)*100)] : null,
              color: mat && mat.color ? '#' + mat.color.getHexString() : '?',
              radio: o.geometry ? Math.round(
                (o.geometry.parameters && o.geometry.parameters.radius || 0)
                * 1000) / 1000 : null});
          });
          return out;
        }""")
        import json
        print('menuPage:', info.get('menuPage'),
              '· abierto:', info.get('menuOpen'))
        for bo in info.get('bolas', []):
            print('  ', json.dumps(bo, ensure_ascii=False))
        print('PAGEERRORS:', res['errores'])


asyncio.run(main())
