#!/usr/bin/env python3
"""SONDA r258c5b · CENSO DE ESCENA — FUGAS AL SALIR DE UNA PARTIDA (v2).

Comparación LIMPIA: el base se toma en el MISMO estado que el «tras»
(menú principal abierto en el Hall) y además un base con menú cerrado.
Partida real: clic en 'start' (▶ JUGAR vs IA). Salida real del dueño:
openHallAsk() (tecla B) → clic hallask_si.

Uso: python3 scripts/probe_fugas_hall_r258b.py  (:3000)
"""
import asyncio
import sys

from playwright.async_api import async_playwright

CENSO = """() => {
  const G = window.__game;
  const out = {};
  let total = 0, vis = 0;
  G.scene.traverse((o) => {
    total++;
    if (o.visible) vis++;
    const k = o.type + '|' + (o.name || '');
    out[k] = (out[k] || 0) + 1;
  });
  return { total, vis, mapa: out,
    estado: { state: G.rules.state, inHall: !!G.inHall,
      menuOpen: !!G.menuOpen, pag: G.menuPage } };
}"""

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
        await page.wait_for_timeout(600)
        base = await page.evaluate(CENSO)
        # base con menú cerrado (el Hall desnudo)
        await page.evaluate("() => { window.__game.closeMenu(); }")
        await page.wait_for_timeout(400)
        base_c = await page.evaluate(CENSO)
        await page.evaluate(ABRE_MENU)
        await page.wait_for_timeout(400)

        # 2 · partida real: jugar → start (▶ JUGAR, IA)
        await page.evaluate("""() => {
          const G = window.__game;
          const rs = G.menuRects || [];
          const i = rs.findIndex((r) => r.id === 'page:jugar');
          if (i >= 0) G.menuClick(i);
        }""")
        await page.wait_for_timeout(500)
        r2 = await page.evaluate("""() => {
          const G = window.__game;
          const rs = G.menuRects || [];
          const i = rs.findIndex((r) => r.id === 'start');
          if (i >= 0) { G.menuClick(i); return true; }
          return false;
        }""")
        print('· start (▶ JUGAR) pulsado:', r2)
        await page.wait_for_timeout(2600)

        part = await page.evaluate(CENSO)

        # 4 · SALIDA DEL DUEÑO: B = openHallAsk() → SÍ al prompt
        await page.evaluate("() => { window.__game.openHallAsk(); }")
        await page.wait_for_timeout(400)
        si = await page.evaluate("""() => {
          const G = window.__game;
          const rs = G.menuRects || [];
          const i = rs.findIndex((r) => r.id === 'hallask_si');
          if (i >= 0) { G.menuClick(i); return true; }
          return false;
        }""")
        print('· hallask_si pulsado:', si)
        await page.wait_for_timeout(2200)

        tras = await page.evaluate(CENSO)
        # y el Hall desnudo tras cerrar el menú
        await page.evaluate("() => { window.__game.closeMenu(); }")
        await page.wait_for_timeout(500)
        tras_c = await page.evaluate(CENSO)

        for nom, c in (('base (menú abierto)', base),
                       ('base (menú cerrado)', base_c),
                       ('en partida', part),
                       ('tras salir (menú)', tras),
                       ('tras salir (sin menú)', tras_c)):
            print('· %-22s total %d vis %d %s' % (nom, c['total'],
                  c['vis'], c['estado']))

        def dif(a, b, et):
            f = []
            for k, n in b['mapa'].items():
                if n > a['mapa'].get(k, 0):
                    f.append((k, a['mapa'].get(k, 0), n))
            f.sort(key=lambda x: x[2] - x[1], reverse=True)
            print('· FUGAS %s: %d claves' % (et, len(f)))
            for k, a0, n in f[:20]:
                print('    +%d %s (base %d)' % (n - a0, k, a0))
            return f

        dif(base, tras, 'tras-vs-base(menú)')
        dif(base_c, tras_c, 'tras-sinmenú-vs-base-sinmenú')
        print('pageerrors: %d' % len(errs))
        for e in errs[:3]:
            print('  · ' + e[:140])
        await browser.close()


if __name__ == '__main__':
    sys.exit(asyncio.run(main()))
