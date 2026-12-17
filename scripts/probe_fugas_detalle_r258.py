#!/usr/bin/env python3
"""SONDA r258c6 · DETALLE DE LAS FUGAS — padres, visibilidad y posición.

Identifica DÓNDE cuelgan los elementos que sobreviven a la salida de una
partida (avatar GLB, p00-p10, meshes sin nombre, Group|Scene, world) para
matricularlos en la higiene.

Uso: python3 scripts/probe_fugas_detalle_r258.py  (:3000)
"""
import asyncio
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
        await page.evaluate("() => { window.__game.closeMenu(); }")
        await page.wait_for_timeout(400)

        det = await page.evaluate("""() => {
          const G = window.__game;
          const INTERES = ['pp_skinned_avatar_root', 'p00', 'p10',
            'pp_avatar_model_holder'];
          const filas = [];
          const cad = (o) => {
            const parts = [];
            let x = o;
            for (let d = 0; x && d < 6; d++) {
              parts.push((x.name || x.type) +
                (x.visible === false ? '(oculto)' : ''));
              x = x.parent;
            }
            return parts.join(' < ');
          };
          G.scene.traverse((o) => {
            if (INTERES.some((s) => (o.name || '').indexOf(s) >= 0)) {
              filas.push({ n: o.name || o.type, t: o.type,
                v: o.visible, c: cad(o),
                p: o.position ? [o.position.x | 0, o.position.y | 0,
                  o.position.z | 0] : null });
            }
          });
          // meshes sin nombre VISIBLES que no sean del menú/hall de base:
          // los reconocemos por material en rojo/dorado del juego
          const sinNombre = [];
          G.scene.traverse((o) => {
            if (o.type === 'Mesh' && !o.name && o.visible) {
              const m = o.material && o.material.color
                ? o.material.color.getHexString() : '?';
              if (['ff4500', 'ff6b57', 'ffd257', 'e8b45a', '1ed8cc',
                   'ff9c00'].indexOf(m) >= 0) {
                sinNombre.push({ m, c: cad(o), g: !!o.geometry });
              }
            }
          });
          // rig directo
          const rig = G.rig ? { hijos: G.rig.children.map((x) =>
            (x.name || x.type) + (x.visible === false ? '(oculto)' : '')) }
            : null;
          return { filas: filas.slice(0, 14), sinNombre:
            sinNombre.slice(0, 10), rig };
        }""")
        import json
        print(json.dumps(det, indent=1, ensure_ascii=False)[:3200])
        print('pageerrors: %d' % len(errs))
        await browser.close()


if __name__ == '__main__':
    sys.exit(asyncio.run(main()))
