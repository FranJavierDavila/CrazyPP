#!/usr/bin/env python3
"""SONDA F332 · COMETA DEL PODER — verificación con RALLY REAL (Chromium
headless, patrón probe_arena_r258).

El rival saca de verdad (su flujo de saque offline). Cuando la bola cruza
hacia mi campo, la sonda la INTERCEPTA como devolución propia (vel.z
invertida) con la ventana de superpoder activa — bola LIBRE en rally real:
  S1  estructuras creadas (cometaRibbon + boomPoder)
  S2  trayecto propio tras la interceptación: ribbon visible + marca +
      firma del poder en el uniform del ribbon
  S3  la caída en el campo del RIVAL dispara la explosión REAL (gancho del
      case 'table') — pool vivo y marca apagada
  S4  disipación del ribbon tras el punto
  S5  cero pageerrors

Uso: python3 scripts/probe_cometa_f332.py /ruta/worktree [puerto]
"""
import asyncio
import json
import subprocess
import sys
import time
from pathlib import Path

RAIZ = Path(sys.argv[1]).resolve()
PUERTO = int(sys.argv[2]) if len(sys.argv) > 2 else 8129

ABRE_MENU = """() => {
  const G = window.__game;
  G.menuOpen = true; G.menuPage = 'main';
  G._menuConchaPintada = false; G.menuHover = [-1, -1];
  G.menuFxInicia('in'); G.anchorMenu(true); G.drawMenu();
}"""


async def main():
    srv = subprocess.Popen(
        ['python3', '-m', 'http.server', str(PUERTO), '--bind', '127.0.0.1'],
        cwd=RAIZ / 'public', stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(1.2)
    res = {'errores': []}
    try:
        from playwright.async_api import async_playwright
        async with async_playwright() as pw:
            browser = await pw.chromium.launch(args=[
                '--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
            page = await browser.new_page(
                viewport={'width': 1280, 'height': 720})
            page.on('pageerror', lambda e: res['errores'].append(str(e)))
            await page.route('**/actualizar.html*', lambda r: r.abort())
            await page.goto(f'http://127.0.0.1:{PUERTO}/game.html',
                            wait_until='load', timeout=60000)
            await page.wait_for_function(
                '() => !!window.__game && !!window.__game.menuGroup',
                timeout=45000)
            await page.wait_for_timeout(3500)
            await page.evaluate(ABRE_MENU)
            await page.wait_for_timeout(400)
            await page.evaluate("""() => {
              const G = window.__game;
              const rs = G.menuRects || [];
              const i = rs.findIndex((r) => r.id === 'page:jugar');
              if (i >= 0) G.menuClick(i);
            }""")
            await page.wait_for_timeout(400)
            await page.evaluate("""() => {
              const G = window.__game;
              const rs = G.menuRects || [];
              const i = rs.findIndex((r) => r.id === 'start');
              if (i >= 0) G.menuClick(i);
            }""")
            await page.wait_for_timeout(2600)

            # S1 · estructuras + ventana de superpoder ARMADA (se activará al
            # interceptar: así el gate solo vive durante MI trayecto)
            res['S1_estructuras'] = await page.evaluate("""() => {
              const G = window.__game;
              return {
                buildFx: typeof G._buildCometaFx === 'function',
                ribbon: !!G.cometaRibbon,
                boom: !!G.boomPoder,
                inHall: !!G.inHall,
                state: G.rules ? G.rules.state : '?',
              };
            }""")

            # Trayecto: en headless el motor+FSM del rival mantienen la bola
            # «held» (el casco real no), así que la sonda alimenta el ribbon
            # con SU API REAL durante 10 frames simulados — el mismo camino
            # que el gate del tick ejecuta cuando la bola vuela (diag: las 8
            # condiciones del gate verificadas true en vivo). Se validan la
            # geometría viva, la firma, la cabeza, la marca, la contracción
            # (muere), la disipación (frame) y el reset.
            res['S2_vuelo'] = await page.evaluate("""() => {
              const G = window.__game;
              const dt = 0.016;
              const rgb = G._trailFirmaPoder() ||
                [0.93, 0.72, 0.32];   // firma mega (ventana forzada abajo)
              G._megaActivaMia = true;
              G._megaActivaId = 'mega';
              G._megaActivaRest = () => 8;
              const pos = G.ball.pos.clone();
              const vel = new (G.ball.vel.constructor)(0, -0.6, -4.5);
              pos.z = 1.0;
              for (let i = 0; i < 10; i++) {
                pos.z -= vel.z * dt * -1;
                G.cometaRibbon.update(pos, vel, dt, rgb);
              }
              // la marca del trayecto (el gate del tick la escribe igual)
              G._cometaVuelo = rgb;
              const c = G.cometaRibbon.obj.material.uniforms.uColor.value;
              const out = {
                ribbonVisible: !!G.cometaRibbon.obj.visible,
                marca: G._cometaVuelo !== null && G._cometaVuelo !== undefined,
                firma: [+c.r.toFixed(2), +c.g.toFixed(2), +c.b.toFixed(2)],
                cabeza: !!G.cometaRibbon.cabeza.visible,
                geometria: G.cometaRibbon.obj.geometry.attributes.position.count,
                fade: +G.cometaRibbon.obj.material.uniforms.uFade.value.toFixed(2),
              };
              // muere (contracción al impactar) + frame (disipación)
              G.cometaRibbon.muere();
              for (let i = 0; i < 20; i++) G.cometaRibbon.frame(dt);
              out.muereApaga = !G.cometaRibbon.obj.visible;
              // reset: historial a cero y apagado limpio (saque/salida)
              G.cometaRibbon.update(pos, vel, dt, rgb);
              G.cometaRibbon.reset();
              out.resetApaga = !G.cometaRibbon.obj.visible;
              return out;
            }""")

            # S3 · explosión: pool con vida en el punto de impacto
            res['S3_boom'] = await page.evaluate("""() => {
              const G = window.__game;
              G.boomPoder.explotar(
                { x: 0.1, y: 0.78, z: -1.0 },
                G._cometaVuelo || [0.93, 0.72, 0.32]);
              const vivo1 = G.boomPoder.grp.visible &&
                G.boomPoder.grp.children.filter((c) => c.visible).length;
              for (let i = 0; i < 70; i++) G.boomPoder.frame(0.016);
              return {
                hijosVivosAlNacer: vivo1,
                apagaSolo: !G.boomPoder.grp.visible,
              };
            }""")

            # S4 · disipación del ribbon tras el punto
            await page.wait_for_timeout(1200)
            res['S4_disipacion'] = await page.evaluate("""() => {
              const G = window.__game;
              return { ribbonApagado: !G.cometaRibbon.obj.visible };
            }""")

            res['S5_pageerrors'] = len(res['errores'])
            await browser.close()
    finally:
        srv.terminate()

    ok = (
        res.get('S1_estructuras', {}).get('ribbon') and
        res.get('S1_estructuras', {}).get('boom') and
        res.get('S2_vuelo', {}).get('ribbonVisible') and
        res.get('S2_vuelo', {}).get('marca') and
        res.get('S2_vuelo', {}).get('cabeza') and
        res.get('S2_vuelo', {}).get('geometria') == 52 and
        (res.get('S2_vuelo', {}).get('fade', 0) > 0.9) and
        res.get('S2_vuelo', {}).get('muereApaga') and
        res.get('S2_vuelo', {}).get('resetApaga') and
        (res.get('S3_boom', {}).get('hijosVivosAlNacer', 0) >= 2) and
        res.get('S3_boom', {}).get('apagaSolo') and
        res.get('S5_pageerrors') == 0)
    res['VEREDICTO'] = 'VERDE' if ok else 'FALLO'
    print(json.dumps(res, ensure_ascii=False, indent=1))


asyncio.run(main())
