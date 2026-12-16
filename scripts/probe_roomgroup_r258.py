#!/usr/bin/env python3
"""SONDA r258c6e · IDENTIDAD: ¿el resto visible es roomGroup?

Compara por IDENTIDAD el grupo fugado (z≈-16, hijo sin nombre del rig)
con G.roomGroup / G.tableGroup / G.hallGroup y dump de los hijos
efectivamente visibles del rig tras salir de la partida.

Uso: python3 scripts/probe_roomgroup_r258.py  (:3000)
"""
import asyncio
import json
import sys

from playwright.async_api import async_playwright

ABRE_MENU = """() => {
  const G = window.__game;
  G.menuOpen = true; G.menuPage = 'main';
  G._menuConchaPintada = false; G.menuHover = [-1, -1];
  G.menuFxInicia('in'); G.anchorMenu(true); G.drawMenu();
}"""


async def main():
    async with async_playwright() as pw:
        browser = await pw.chromium.launch()
        page = await browser.new_page(viewport={'width': 1480,
                                                'height': 820})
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
        await page.evaluate("() => { window.__game.openHallAsk(); }")
        await page.wait_for_timeout(400)
        await page.evaluate("""() => {
          const G = window.__game;
          const rs = G.menuRects || [];
          const i = rs.findIndex((r) => r.id === 'hallask_si');
          if (i >= 0) G.menuClick(i);
        }""")
        await page.wait_for_timeout(2200)

        det = await page.evaluate("""() => {
          const G = window.__game;
          const v = new (G.scene.position.constructor)();
          const visRig = [];
          for (const h of G.rig.children) {
            if (h.visible === false) continue;
            h.getWorldPosition(v);
            visRig.push({ t: h.type, n: h.name || '',
              esRoom: h === G.roomGroup,
              esMesa: h === G.tableGroup,
              esHall: h === G.hallGroup,
              p: [Math.round(v.x * 10) / 10, Math.round(v.y * 10) / 10,
                Math.round(v.z * 10) / 10],
              nhijos: h.children.length });
          }
          const roomVis = G.roomGroup ? G.roomGroup.visible : null;
          // hijos visibles de roomGroup
          const roomHijosVis = (G.roomGroup && G.roomGroup.visible)
            ? G.roomGroup.children.filter((x) => x.visible !== false)
              .map((x) => x.type + '|' + (x.name || ''))
            : [];
          return { roomVis, visRig, roomHijosVis:
            roomHijosVis.slice(0, 14),
            estado: { state: G.rules.state, inHall: !!G.inHall } };
        }""")
        print(json.dumps(det, indent=1, ensure_ascii=False)[:2400])
        print('pageerrors: %d' % len(errs))
        await browser.close()


if __name__ == '__main__':
    sys.exit(asyncio.run(main()))
