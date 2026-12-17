#!/usr/bin/env python3
"""SONDA r258c6f · ¿DE QUIÉN SON los restos visibles en z<-10?

Tras salir de partida: todo lo efectivamente visible con z<-10, con su
cadena de padres NOMBRADA y comparación por identidad contra los grupos
conocidos del juego (room/table/hall/arcane/menu/champ…).

Uso: python3 scripts/probe_zfondo_r258.py  (:3000)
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
          const KNOWN = {};
          for (const k of Object.keys(G)) {
            const val = G[k];
            if (val && (val.isGroup || val.isObject3D)) KNOWN[k] = val;
          }
          const filas = [];
          const pase = (o, ef, prof) => {
            const mio = ef && o.visible !== false;
            if (mio && prof < 4) {
              o.getWorldPosition(v);
              if (v.z < -10) {
                const known = Object.keys(KNOWN)
                  .filter((k) => KNOWN[k] === o);
                const cad = [];
                let x = o.parent;
                for (let d = 0; x && d < 7; d++) {
                  cad.push(x.name || x.type);
                  x = x.parent;
                }
                filas.push({ t: o.type, n: o.name || '',
                  known: known.join(','),
                  cad: cad.slice(0, 4).join(' < '),
                  nh: o.children.length,
                  p: [Math.round(v.x * 10) / 10,
                      Math.round(v.y * 10) / 10,
                      Math.round(v.z * 10) / 10] });
              }
            }
            for (const h of o.children) pase(h, mio, prof + 1);
          };
          pase(G.scene, true, 0);
          return { n: filas.length, filas: filas.slice(0, 20),
            estado: { state: G.rules.state, inHall: !!G.inHall } };
        }""")
        print(json.dumps(det, indent=1, ensure_ascii=False)[:3000])
        print('pageerrors: %d' % len(errs))
        await browser.close()


if __name__ == '__main__':
    sys.exit(asyncio.run(main()))
