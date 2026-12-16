#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""r233/ICO1 · verificación EN VIVO del despliegue (site de Pages, navegador
fresco): entra en partida, fuerza la cámara a mirar la pared de atrás con
un envoltorio de renderer.render (la cámara del juego se re-pone cada
frame — así la placa se ve SÍ o SÍ), espera la FOTO del dueño en las 4
texturas y captura la pantalla.
Salida: scripts/probe_out/ico_live_*.png · resumen PASS/FAIL."""
import asyncio
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
SAL = RAIZ / 'scripts' / 'probe_out'
SAL.mkdir(exist_ok=True)
LIVE = 'https://franjavierdavila.github.io/CrazyPP/game.html'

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

ENVUELVE = """() => {
  const g = window.__PP_GAME;
  if (g.__camEnvuelta) return true;
  const orig = g.renderer.render.bind(g.renderer);
  g.renderer.render = (scene, cam) => {
    try {
      g.rig.position.set(0, 0, 0);
      g.rig.rotation.set(0, 0, 0);
      cam.position.set(-1.52, 1.9, 0.6);
      cam.rotation.set(0, 0, 0);
      cam.lookAt(-1.52, 2.34, 2.28);
    } catch (e) { /* */ }
    return orig(scene, cam);
  };
  g.__camEnvuelta = true;
  return true;
}"""

RICOS = """() => {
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
  return { musOn: ricos(g._musPartida.texOn),
           musOff: ricos(g._musPartida.texOff),
           vozOn: ricos(g._vozPartida.texOn),
           vozOff: ricos(g._vozPartida.texOff),
           version: window.__PP_VERSION };
}"""


async def main():
    from playwright.async_api import async_playwright
    fallos = []
    async with async_playwright() as p:
        b = await p.chromium.launch(args=[
            '--enable-unsafe-swiftshader',
            '--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width': 1280, 'height': 800})
        await pg.goto(LIVE, wait_until='domcontentloaded')
        await pg.wait_for_function(
            '() => window.__PP_GAME && window.__PP_VERSION', timeout=90000)
        await pg.wait_for_timeout(2000)
        await pg.evaluate(PARTIDA)
        await pg.wait_for_timeout(800)
        await pg.evaluate(ENVUELVE)
        await pg.wait_for_function(
            '() => Object.values((' + RICOS + ')()).every((v) => v > 40 ||'
            ' typeof v === "string")', timeout=20000)
        r = await pg.evaluate(RICOS)
        for k in ('musOn', 'musOff', 'vozOn', 'vozOff'):
            if not isinstance(r[k], int) or r[k] <= 40:
                fallos.append(f'{k}={r[k]}')

        # capturas: normal (voz+música ON) y muteado (ambos OFF)
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g.audio.setVoice(true); g.audio.setHallMute(false);
        }""")
        await pg.wait_for_timeout(400)
        await pg.screenshot(path=str(SAL / 'ico_live_on.png'))
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g.audio.setVoice(false); g.audio.setHallMute(true);
        }""")
        await pg.wait_for_timeout(400)
        await pg.screenshot(path=str(SAL / 'ico_live_off.png'))
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g.audio.setVoice(false); g.audio.setHallMute(false);
        }""")
        await b.close()

    print('version:', r.get('version'), '· colores:', r)
    if fallos:
        print('FALLOS:', fallos)
        return 1
    print('=== LIVE ICO1 · FOTO EN LAS 4 TEXTURAS · CAPTURAS LISTAS · PASS ===')
    return 0


if __name__ == '__main__':
    raise SystemExit(asyncio.run(main()))
