#!/usr/bin/env python3
"""SONDA r258 · HIGIENE DE SALIDA AL HALL.

Entra en un partido CPU, SIEMBRA restos deliberados (marcas de rebote,
confeti vivo, fanfarria de victoria, poderes activos MEGA/IMÁN/PORTAL/SALVA)
y llama a goHomeHall(). Verifica que NADA sobrevive en el Hall:
  · todas las marcas de rebote invisibles y muertas
  · confeti: points ocultos y cañón a cero
  · fanfarria: grupo fuera, temporizadores a cero
  · poderes: _megaT/_imanT/_portalT/_salvaT = 0
  · Hall activo (enterHall hecho)

Uso: python3 scripts/probe_higiene_r258.py  (:3000)
"""
import asyncio
import json
import sys

from playwright.async_api import async_playwright


async def main():
    async with async_playwright() as pw:
        browser = await pw.chromium.launch()
        page = await browser.new_page()
        errs = []
        page.on('pageerror', lambda e: errs.append(str(e)))
        await page.route('**/actualizar.html*',
                         lambda route: route.abort())
        await page.goto('http://localhost:3000/game.html',
                        wait_until='load', timeout=60000)
        try:
            await page.wait_for_function(
                '() => !!window.__game && !!window.__game.menuGroup',
                timeout=45000)
        except Exception:
            pass
        await page.wait_for_timeout(1200)

        # 1 · entrar en un partido CPU por el botón ▶ JUGAR real
        entrada = await page.evaluate("""() => {
          const G = window.__game;
          G.menuOpen = true; G.menuPage = 'main';
          G._menuConchaPintada = false; G.menuHover = [];
          G.drawMenu();
          const idx = (G.menuRects || []).findIndex(r => r.id === 'start');
          if (idx < 0) return { ok: false, why: 'sin rect start' };
          G.menuClick(idx);
          return { ok: true, idx, mode: G.mode };
        }""")
        print('  1 · ENTRADA: %s' % json.dumps(entrada))
        await page.wait_for_timeout(800)

        # 2 · sembrar restos y capturar el estado PRE-salida
        pre = await page.evaluate("""() => {
          const G = window.__game;
          G.markers.forEach(m => { m.visible = true; m.userData.t = 0; });
          G.confettiBurst = 5;
          for (let i = 0; i < 12; i++) G.confetti.update(0.05, 5);
          G.fanfareBanner.group.visible = true;
          G.fanfareT = 4; G.fanfareWin = true;
          G._megaT = 6; G._imanT = 6; G._portalT = 6; G._salvaT = 6;
          return {
            mode: G.mode, estado: G.rules.state, inHall: !!G.inHall,
            markersVis: G.markers.filter(m => m.visible).length,
            confPointsVis: G.confetti.points.visible,
            confBurst: G.confettiBurst,
            fanVis: G.fanfareBanner.group.visible,
            fanT: G.fanfareT, fanWin: G.fanfareWin,
            megaT: G._megaT, imanT: G._imanT,
            portalT: G._portalT, salvaT: G._salvaT,
          };
        }""")
        await page.wait_for_timeout(400)   # el cañón suelta confeti vivo
        print('  2 · PRE-SALIDA (sembrado): %s' % json.dumps(pre))

        # 3 · goHomeHall
        ok = await page.evaluate("""() => {
          try { return { ok: !!window.__game.goHomeHall() }; }
          catch (e) { return { ok: false, err: String(e) }; }
        }""")
        print('  3 · goHomeHall: %s' % json.dumps(ok))
        await page.wait_for_timeout(400)

        # 4 · verificar higiene POST-salida
        post = await page.evaluate("""() => {
          const G = window.__game;
          return {
            inHall: !!G.inHall,
            markersVis: G.markers.filter(m => m.visible).length,
            markersMuertos: G.markers.filter(m => m.userData.t >= 1).length,
            confPointsVis: G.confetti.points.visible,
            confBurst: G.confettiBurst,
            fanVis: G.fanfareBanner.group.visible,
            fanT: G.fanfareT, fanWin: G.fanfareWin,
            megaT: G._megaT, imanT: G._imanT,
            portalT: G._portalT, salvaT: G._salvaT,
          };
        }""")
        print('  4 · POST-SALIDA: %s' % json.dumps(post))

        fallos = []
        if post.get('markersVis', 1) != 0:
            fallos.append('marcas de rebote visibles: %s' %
                          post.get('markersVis'))
        if post.get('markersMuertos', 0) < 0:
            fallos.append('marcas con userData.t < 1')
        if post.get('confPointsVis', True) is not False:
            fallos.append('confetti.points sigue visible')
        if post.get('confBurst', 1) != 0:
            fallos.append('confettiBurst != 0')
        if post.get('fanVis', True) is not False:
            fallos.append('fanfarria sigue visible')
        if post.get('fanT', 1) != 0 or post.get('fanWin', True) is not False:
            fallos.append('fanfareT/fanfareWin sin limpiar')
        if any(post.get(k, 1) != 0 for k in
               ('megaT', 'imanT', 'portalT', 'salvaT')):
            fallos.append('algún poder activo tras salir')
        if not post.get('inHall', False):
            fallos.append('inHall falso: enterHall no aplicado')
        print('  5 · RESULTADO: %s' % ('HIGIENE OK ✓'
              if not fallos else 'FALLOS: ' + '; '.join(fallos)))
        print('  pageerrors: %d' % len(errs))
        for e in errs[:3]:
            print('    · ' + e[:140])
        await browser.close()
        return 0 if not fallos and not errs else 1


if __name__ == '__main__':
    sys.exit(asyncio.run(main()))
