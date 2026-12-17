#!/usr/bin/env python3
"""SONDA r258c6b · FUGAS por VISIBILIDAD EFECTIVA + detalle del trío dorado.

Cuenta como «visible» solo lo que se RENDERIZA de verdad (todos los
ancestros visibles). Compara base vs tras-salir-partida y disecciona los
meshes sin nombre dorados bajo Group<Scene.

Uso: python3 scripts/probe_fugas_efectiva_r258.py  (:3000)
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

CENSO_EF = """() => {
  const G = window.__game;
  let total = 0, vis = 0;
  const mapa = {};
  const pase = (o, cadena) => {
    total++;
    const ef = cadena && o.visible !== false;
    if (ef) vis++;
    const k = o.type + '|' + (o.name || '') + (ef ? '' : '(oculto)');
    mapa[k] = (mapa[k] || 0) + 1;
    for (const h of o.children) pase(h, ef);
  };
  pase(G.scene, true);
  return { total, vis, mapa,
    estado: { state: G.rules.state, inHall: !!G.inHall } };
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
        base = await page.evaluate(CENSO_EF)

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
        tras = await page.evaluate(CENSO_EF)

        print('· base : total %d · VIS-EF %d · %s' % (base['total'],
              base['vis'], base['estado']))
        print('· tras : total %d · VIS-EF %d · %s' % (tras['total'],
              tras['vis'], tras['estado']))
        f = []
        for k, n in tras['mapa'].items():
            b = base['mapa'].get(k, 0)
            if n > b:
                f.append((k, b, n))
        f.sort(key=lambda x: x[2] - x[1], reverse=True)
        print('· FUGAS EFECTIVAS (se ven en el Hall): %d claves' % len(f))
        for k, b, n in f[:20]:
            print('    +%d %s (base %d)' % (n - b, k, b))

        det = await page.evaluate("""() => {
          const G = window.__game;
          const filas = [];
          const cad = (o) => {
            const parts = [];
            let x = o;
            for (let d = 0; x && d < 5; d++) {
              parts.push((x.name || x.type));
              x = x.parent;
            }
            return parts.join(' < ');
          };
          G.scene.traverse((o) => {
            if (o.type === 'Mesh' && !o.name && o.visible) {
              const p = o.parent;
              const ef = p && p.visible;
              const m = o.material && o.material.color
                ? o.material.color.getHexString() : '?';
              let bb = null;
              try {
                o.geometry.computeBoundingBox();
                const b = o.geometry.boundingBox;
                bb = [Math.round((b.max.x - b.min.x) * 10) / 10,
                      Math.round((b.max.y - b.min.y) * 10) / 10,
                      Math.round((b.max.z - b.min.z) * 10) / 10];
              } catch (e) { /* */ }
              if (ef) {
                filas.push({ m, bb, c: cad(o),
                  hnos: p ? p.children.map((x) => x.name || x.type)
                    .slice(0, 8) : [] });
              }
            }
          });
          return filas.slice(0, 8);
        }""")
        import json
        print('· meshes sin nombre EFECTIVOS en el Hall tras salir:')
        print(json.dumps(det, indent=1, ensure_ascii=False)[:1800])
        print('pageerrors: %d' % len(errs))
        await browser.close()


if __name__ == '__main__':
    sys.exit(asyncio.run(main()))
