#!/usr/bin/env python3
"""SONDA r258 · DIAGNÓSTICO DE LOS DOS BOTONES VOLVER EN LA CARTELA
MULTIJUGADOR.

Abre el menú headless, navega a la página 'multi', repinta y LISTA todos
los rects clicables cuya acción sea volver (page:main / tab:main /
key:cancel / nkey:cancel), con posición y tamaño — para identificar el
duplicado (pequeño de la concha) y el botón grande correcto.

Uso: python3 scripts/probe_cartela_r258.py  (:3000)
"""
import asyncio
import sys

from playwright.async_api import async_playwright


async def main():
    async with async_playwright() as pw:
        browser = await pw.chromium.launch()
        page = await browser.new_page()
        errs = []
        page.on('pageerror', lambda e: errs.append(str(e)))
        await page.route('**/actualizar.html*', lambda route: route.abort())
        await page.goto('http://localhost:3000/game.html', wait_until='load',
                        timeout=60000)
        try:
            await page.wait_for_function(
                '() => !!window.__game && !!window.__game.menuGroup',
                timeout=45000)
        except Exception:
            pass
        await page.wait_for_timeout(1200)

        datos = await page.evaluate("""() => {
          const G = window.__game;
          const out = {};
          for (const pg of ['main', 'multi']) {
            G.menuOpen = true;
            G.menuPage = pg;
            G._menuConchaPintada = false;
            G.menuHover = [];
            try { G.drawMenu(); } catch (e) { out['err_' + pg] = String(e); }
            const rs = (G.menuRects || []).map((r) => ({
              id: r.id, x: Math.round(r.x), y: Math.round(r.y),
              w: Math.round(r.w), h: Math.round(r.h) }));
            // sólo los de acción "volver" o con texto de volver conocido:
            // los ids page:*/tab:main/key:cancel y todo lo demás agrupado
            const volver = rs.filter((r) =>
              r.id === 'page:main' || r.id === 'tab:main' ||
              r.id === 'key:cancel' || r.id === 'nkey:cancel' ||
              r.id === 'gkey:cancel' || r.id === 'homehall');
            out[pg] = {
              total: rs.length,
              volver,
              ids: rs.map((r) => r.id).slice(0, 40),
            };
          }
          return out;
        }""")
        for pg in ('main', 'multi'):
            d = datos.get(pg, {})
            print('  PÁGINA %s · %s rects totales' % (pg, d.get('total')))
            for v in d.get('volver', []):
                print('      VOLVER id=%-12s @ (%4s,%4s) %4sx%s' % (
                    v['id'], v['x'], v['y'], v['w'], v['h']))
        print('  ids main: %s' % datos.get('main', {}).get('ids', [])[:22])
        print('  ids multi: %s' % datos.get('multi', {}).get('ids', [])[:22])
        print('  pageerrors: %d' % len(errs))
        for e in errs[:3]:
            print('    · ' + e[:140])
        await browser.close()


if __name__ == '__main__':
    sys.exit(asyncio.run(main()))
