#!/usr/bin/env python3
"""SONDA r258c6c · IDENTIDAD de los 6 objetos visibles que sobreviven.

Vuelca TODO lo efectivamente visible tras salir de una partida (52 objs)
con posición de mundo + primer antepasado CON nombre, para identificar
qué sistema dejó el rastro y matricularlo en la higiene.

Uso: python3 scripts/probe_fugas_identidad_r258.py  (:3000)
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
  const filas = [];
  const pase = (o, cadena, ef) => {
    const mio = ef && o.visible !== false;
    if (mio && o.type !== 'Bone' && o.type !== 'Object3D') {
      o.getWorldPosition(v);
      let nom = '';
      let x = o.parent;
      for (let d = 0; x && d < 8; d++) {
        if (x.name) { nom = x.name; break; }
        x = x.parent;
      }
      filas.push({ t: o.type, n: o.name || '',
        ant: nom || '(raiz)',
        p: [Math.round(v.x * 10) / 10, Math.round(v.y * 10) / 10,
          Math.round(v.z * 10) / 10] });
    }
    for (const h of o.children) pase(h, cadena, mio);
  };
  pase(G.scene, true, true);
  return { n: filas.length, filas,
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
        await page.wait_for_timeout(2200)
        tras = await page.evaluate(CENSO)

        print('· base  %s → %d visibles' % (base['estado'], base['n']))
        print('· tras  %s → %d visibles' % (tras['estado'], tras['n']))
        cb = {}
        for f in base['filas']:
            k = f['t'] + '|' + f['n'] + '|' + f['ant']
            cb[k] = cb.get(k, 0) + 1
        ct = {}
        for f in tras['filas']:
            k = f['t'] + '|' + f['n'] + '|' + f['ant']
            ct[k] = ct.get(k, 0) + 1
        extra = []
        for k, n in ct.items():
            d = n - cb.get(k, 0)
            if d > 0:
                extra.append((k, d, [f for f in tras['filas']
                             if f['t'] + '|' + f['n'] + '|' + f['ant'] == k][0]))
        extra.sort(key=lambda x: -x[1])
        print('· EXTRAS visibles (por tipo|nombre|antepasado):')
        for k, d, ej in extra[:14]:
            print('    +%d  %s  ej-pos %s' % (d, k, ej['p']))
        print('pageerrors: %d' % len(errs))
        await browser.close()


if __name__ == '__main__':
    sys.exit(asyncio.run(main()))
