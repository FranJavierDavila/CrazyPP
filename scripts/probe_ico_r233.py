#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""r233/ICO1 · sonda de ARTE de las placas: verifica que las cuatro
CanvasTexture (música/voz × normal/muteado) llevan pintada la FOTO del
dueño y las exporta a PNG (pixel-true) más dos capturas EN ESCENA de la
pared de atrás (ambas placas, normal y muteadas).
Salidas: scripts/probe_out/ico_{mus,voz}_{on,off}.png · ico_pared_on.png
· ico_pared_off.png · resumen PASS/FAIL."""
import asyncio
import functools
import http.server
import socketserver
import threading
import base64
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
SAL = RAIZ / 'scripts' / 'probe_out'
SAL.mkdir(exist_ok=True)
PUERTO = 3139

PARTIDA = """() => {
  const g = window.__PP_GAME;
  window.__pp2DPlay = true;
  if (g.inHall) { try { g.exitHall(); } catch (e) { /* */ } }
  try { g.closeMenu(); } catch (e) { /* */ }
  g.mode = 'match';
  g.rules.mode = 'match';
  g.rules.startMatch('match');
  g.resetToss();
}"""

CAMARA = """() => {
  const g = window.__PP_GAME;
  g.rig.position.set(-1.52, 0, -0.6);
  g.rig.rotation.set(0, Math.PI, 0);
  g.camera.position.set(0, 1.6, 0);
  g.camera.rotation.set(0, 0, 0);
  g.rig.updateMatrixWorld(true);
  g.camera.lookAt(new (g.camera.position.constructor)(-1.52, 2.34, 2.28));
  g.camera.updateMatrixWorld(true);
}"""

TEXTURAS = """() => {
  const g = window.__PP_GAME;
  const a = g.audio;
  return {
    // pinta los 4 estados REALES en la placa y exporta su lienzo
    musOn: g._musPartida.texOn.image.toDataURL('image/png'),
    musOff: g._musPartida.texOff.image.toDataURL('image/png'),
    vozOn: g._vozPartida.texOn.image.toDataURL('image/png'),
    vozOff: g._vozPartida.texOff.image.toDataURL('image/png'),
    mapaMus: g._musPartida.mesh.material.map ===
             ((a && a.hallMute) ? g._musPartida.texOff : g._musPartida.texOn),
    mapaVoz: g._vozPartida.mesh.material.map ===
             ((a && a.voice) ? g._vozPartida.texOn : g._vozPartida.texOff),
  };
}"""


def sirve():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler,
                                directory=str(RAIZ / 'public'))
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(('127.0.0.1', PUERTO), handler) as httpd:
        httpd.serve_forever()


def guarda(dataurl, nombre):
    (SAL / nombre).write_bytes(
        base64.b64decode(dataurl.split(',', 1)[1]))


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
    res = {'errores': []}
    fallos = []

    def afirmar(nombre, cond, detalle=''):
        res[nombre] = 'PASS' if cond else f'FAIL {detalle}'
        if not cond:
            fallos.append(nombre)

    async with async_playwright() as p:
        b = await p.chromium.launch(args=[
            '--enable-unsafe-swiftshader',
            '--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width': 1280, 'height': 800})
        pg.on('pageerror', lambda e: res['errores'].append(str(e)[:220]))
        await pg.goto(f'http://127.0.0.1:{PUERTO}/game.html',
                      wait_until='domcontentloaded')
        await pg.wait_for_function(
            '() => window.__PP_GAME && window.__PP_VERSION', timeout=60000)
        await pg.wait_for_timeout(1500)

        await pg.evaluate(PARTIDA)
        await pg.wait_for_timeout(600)
        await pg.evaluate(CAMARA)

        # espera a que la FOTO pinte las 4 texturas + las 2 del salón
        # (ICO2 · icono de la pared frontal: musica.texOn/texOff)
        await pg.wait_for_function("""() => {
          const g = window.__PP_GAME;
          const ricos = (tex) => {
            const cvv = tex.image;
            const d = cvv.getContext('2d')
              .getImageData(0, 0, cvv.width, cvv.height).data;
            const set = new Set();
            for (let i = 0; i < d.length; i += 16)
              set.add(d[i] + ',' + d[i + 1] + ',' + d[i + 2]);
            return set.size;
          };
          const mu = g.hallGroup && g.hallGroup.userData &&
            g.hallGroup.userData.hall && g.hallGroup.userData.hall.musica;
          if (!mu || !mu.texOn || !mu.texOff) return false;
          return [g._musPartida.texOn, g._musPartida.texOff,
                  g._vozPartida.texOn, g._vozPartida.texOff,
                  mu.texOn, mu.texOff].every((t) => ricos(t) > 40);
        }""", timeout=10000)
        afirmar('foto_cargada_en_las_4', True, '')

        # ICO2 · el icono del SALÓN: repinta() CAMBIA el material.map
        hall2 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const mu = g.hallGroup.userData.hall.musica;
          const antes = mu.mesh.material.map;
          mu.repinta(true, true);
          const enMute = mu.mesh.material.map === mu.texOff;
          mu.repinta(false, true);
          const enOn = mu.mesh.material.map === mu.texOn;
          mu.repinta(!!g.audio.hallMute, true);   // restaurar el estado real
          return { antes, enMute, enOn,
                   restaura: mu.mesh.material.map ===
                     ((g.audio.hallMute) ? mu.texOff : mu.texOn) };
        }""")
        afirmar('salon_repinta_cambia_mapa',
                hall2['enMute'] is True and hall2['enOn'] is True,
                str(hall2))

        # exportación pixel-true de los 4 lienzos
        t = await pg.evaluate(TEXTURAS)
        guarda(t['musOn'], 'ico_mus_on.png')
        guarda(t['musOff'], 'ico_mus_off.png')
        guarda(t['vozOn'], 'ico_voz_on.png')
        guarda(t['vozOff'], 'ico_voz_off.png')
        afirmar('mapas_de_acuerdo_con_ajustes',
                t['mapaMus'] is True and t['mapaVoz'] is True, str(t))

        # captura EN ESCENA · estado normal (voz y música ON)
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g.audio.setVoice(true);
          g.audio.setHallMute(false);
        }""")
        await pg.wait_for_timeout(300)
        await pg.screenshot(path=str(SAL / 'ico_pared_on.png'))

        # captura EN ESCENA · ambos MUTEADOS
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g.audio.setVoice(false);
          g.audio.setHallMute(true);
        }""")
        await pg.wait_for_timeout(300)
        await pg.screenshot(path=str(SAL / 'ico_pared_off.png'))

        # restaurar ajustes (la sonda no deja huella)
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g.audio.setVoice(false);
          g.audio.setHallMute(false);
        }""")
        await b.close()

    import json
    print(json.dumps(res, ensure_ascii=False, indent=1))
    if fallos or res['errores']:
        print('FALLOS:', fallos, '· errores:', res['errores'][:3])
        return 1
    print('=== SONDA ICO1 · ARTE DE LAS PLACAS · PASS ===')
    return 0


if __name__ == '__main__':
    raise SystemExit(asyncio.run(main()))
