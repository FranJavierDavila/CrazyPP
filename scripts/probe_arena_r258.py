#!/usr/bin/env python3
"""SONDA r258c6d · ANATOMÍA de los 6 restos — durante la partida.

Vuelca los objetos sin nombre en z<-10 (la arena) EN PARTIDA: bbox,
materiales, hijos, para identificar el sistema que los crea.

Uso: python3 scripts/probe_arena_r258.py  (:3000)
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

        det = await page.evaluate("""() => {
          const G = window.__game;
          const v = new (G.scene.position.constructor)();
          const filas = [];
          const pase = (o) => {
            if (!o.name && o.type !== 'Scene') {
              o.getWorldPosition(v);
              if (v.z < -10 && o.visible !== false) {
                let mat = null;
                if (o.material) {
                  mat = Array.isArray(o.material)
                    ? o.material.map((m) => m.color && m.color.getHexString())
                    : [o.material.color ? o.material.color.getHexString()
                       : '?'];
                }
                let bb = null;
                try {
                  const bs = new (o.position.constructor)();
                  const caja = new (v.constructor.prototype.box || Object)();
                } catch (e) { /* */ }
                filas.push({ t: o.type, hijos: o.children.map((x) =>
                  x.name || x.type).slice(0, 10),
                  nhijos: o.children.length, mat,
                  p: [Math.round(v.x * 10) / 10,
                      Math.round(v.y * 10) / 10,
                      Math.round(v.z * 10) / 10],
                  padre: o.parent && (o.parent.name || o.parent.type) });
              }
            }
            for (const h of o.children) pase(h);
          };
          pase(G.scene);
          return { filas: filas.slice(0, 12),
            estado: { state: G.rules.state, inHall: !!G.inHall } };
        }""")
        print(json.dumps(det, indent=1, ensure_ascii=False)[:2600])
        print('pageerrors: %d' % len(errs))
        await browser.close()


if __name__ == '__main__':
    sys.exit(asyncio.run(main()))
