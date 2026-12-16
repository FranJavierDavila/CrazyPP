#!/usr/bin/env python3
"""SONDA r258c6h · FIRMA de scene.children[9] y [15] + userData.

Dump de los hijos de la raíz (índice, tipo, nombre, pos) y detalle del
subárbol de los índices donde viven los restos, con userData incluida.

Uso: python3 scripts/probe_firma_r258.py  (:3000)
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
        await page.wait_for_timeout(2600)

        det = await page.evaluate("""() => {
          const G = window.__game;
          const v = new (G.scene.position.constructor)();
          const raiz = G.scene.children.map((c, i) => {
            c.getWorldPosition(v);
            return i + ':' + c.type + '|' + (c.name || '') +
              ' @(' + Math.round(v.x) + ',' + Math.round(v.y) + ',' +
              Math.round(v.z) + ')' + (c.visible ? '' : ' oculto');
          });
          const detalle = (idx) => {
            const g = G.scene.children[idx];
            if (!g) return null;
            const filas = [];
            const pase = (o, path, prof) => {
              o.getWorldPosition(v);
              filas.push({ path, t: o.type, n: o.name || '',
                v: o.visible,
                p: [Math.round(v.x * 10) / 10,
                    Math.round(v.y * 10) / 10,
                    Math.round(v.z * 10) / 10],
                ud: Object.keys(o.userData || {}).slice(0, 6),
                mat: o.material && o.material.color
                  ? o.material.color.getHexString() : null });
              if (prof < 3) {
                o.children.forEach((h, i) =>
                  pase(h, path + '/' + i + (h.name ? ':' + h.name : ''),
                    prof + 1));
              }
            };
            pase(g, String(idx), 0);
            return filas.slice(0, 22);
          };
          // encuentra los índices que contienen los restos:
          // 9 (grupo blanco (2,2,-1)) y 15 (oro (0,1,-1))
          const i9 = detalle(9);
          const i15 = detalle(15);
          return { raiz, i9, i15 };
        }""")
        d = det
        print('· RAIZ:')
        for r in d['raiz']:
            print('   ' + r)
        print('· children[9] (primeros):')
        print(json.dumps(d['i9'], indent=0, ensure_ascii=False)[:1500])
        print('· children[15] (primeros):')
        print(json.dumps(d['i15'], indent=0, ensure_ascii=False)[:1500])
        print('pageerrors: %d' % len(errs))
        await browser.close()


if __name__ == '__main__':
    sys.exit(asyncio.run(main()))
