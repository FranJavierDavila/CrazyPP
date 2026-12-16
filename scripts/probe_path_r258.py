#!/usr/bin/env python3
"""SONDA r258c6g · PATH EXACTO de los +6 restos visibles.

Censo base (menú, hall) → partida → salir; los objetos visibles de más se
vuelcan con su PATH completo desde la raíz (índices + tipos + nombres) y
materiales: el camino exacto para encontrar al creador en el código.

Uso: python3 scripts/probe_path_r258.py  (:3000)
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

CENSO = """() => {
  const G = window.__game;
  const v = new (G.scene.position.constructor)();
  const mapa = {};
  const pase = (o, ef, path) => {
    const mio = ef && o.visible !== false;
    if (mio && o.type !== 'Bone' && o.type !== 'Object3D') {
      o.getWorldPosition(v);
      const q = (n) => Math.round(n / 2) * 2;   // celdas de 2 m: la
      // flotación fxFlot respira <1 m y no cambia de celda
      const k = o.type + '|' + (o.name || '') + '|' +
        q(v.x) + ',' + q(v.y) + ',' + q(v.z);
      mapa[k] = { n: 1 + (mapa[k] ? mapa[k].n : 0), path,
        mat: o.material && o.material.color
          ? o.material.color.getHexString() : null };
    }
    for (let i = 0; i < o.children.length; i++) {
      const h = o.children[i];
      pase(h, mio, path + '/' + i + ':' + (h.name || h.type));
    }
  };
  pase(G.scene, true, '');
  return mapa;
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
        await page.wait_for_timeout(500)
        base = await page.evaluate(CENSO)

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
        await page.wait_for_timeout(4500)
        tras = await page.evaluate(CENSO)
        await page.wait_for_timeout(2000)
        tras2 = await page.evaluate(CENSO)

        extra = []
        for k, d in tras.items():
            if k not in base:
                extra.append((k, d))
        print('· EXTRAS visibles tras salir (+4,5 s): %d' % len(extra))
        for k, d in extra[:12]:
            print('  · %s' % k)
        extra2 = []
        for k, d in tras2.items():
            if k not in base:
                extra2.append((k, d))
        print('· EXTRAS en el segundo censo (+6,5 s): %d' % len(extra2))
        for k, d in extra2[:12]:
            print('  · %s' % k)
        print('pageerrors: %d' % len(errs))
        await browser.close()


if __name__ == '__main__':
    sys.exit(asyncio.run(main()))
