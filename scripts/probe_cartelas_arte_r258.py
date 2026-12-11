#!/usr/bin/env python3
"""SONDA r258c2 · CARTELAS CON ARTE FORZADO (_uiModoVals=true).

El dueño ve las cartelas CON el arte del tema precargado; la sonda anterior
caía al fallback (sin arte) y no veía lo mismo. Fuerza _uiModoVals y vuelca
TODOS los rects de main/jugar/opts/tienda/carreradiv/champuno.

Uso: python3 scripts/probe_cartelas_arte_r258.py  (:3000)
"""
import asyncio
import sys

from playwright.async_api import async_playwright

PAGINAS = ['main', 'jugar', 'opts', 'tienda', 'carreradiv', 'champuno',
           'multi', 'perfil']


async def main():
    async with async_playwright() as pw:
        browser = await pw.chromium.launch()
        page = await browser.new_page()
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
        await page.wait_for_timeout(1500)

        res = await page.evaluate("""(pags) => {
          const G = window.__game;
          const out = {};
          G._uiModoVals = { Main: true, Jugar: true, Ajustes: true,
            Tienda: true, Escalera: true, Entrena: true };
          for (const p of pags) {
            try {
              G.menuOpen = true; G.menuPage = p;
              G._menuConchaPintada = false; G.menuHover = [];
              G._mjMode = null; G._mjCrear = null; G._salaEnEspera = false;
              G.net && (G.net.status = 'off') && (G.net.online = false);
              G.net && (G.net.role = null);
              G.drawMenu();
              const rs = G.menuRects || [];
              out[p] = rs.map((r) => ({ id: String(r.id),
                x: Math.round(r.x), y: Math.round(r.y),
                w: Math.round(r.w), h: Math.round(r.h) }));
            } catch (e) { out[p] = [{ id: 'EXCEPTION ' + e.message }]; }
          }
          // modos reales de arranque (sin forzar) para comparar
          out.__modos = G._uiModoVals;
          return out;
        }""", PAGINAS)

        FAM = ('page:main', 'close', 'cancel', 'atras', 'mAmigos',
               'volver')
        for p in PAGINAS:
            rs = res.get(p, [])
            tl = [r for r in rs if r.get('y', 999) < 200]
            fam = [r for r in rs if any(f in r.get('id', '')
                   for f in FAM)]
            print('· %s (%d rects): ARRIBA %s | familia %s'
                  % (p, len(rs),
                     [(r['id'], r['x'], r['y'], r['w'], r['h'])
                      for r in tl][:8],
                     [(r['id'], r['x'], r['y'], r['w'], r['h'])
                      for r in fam][:8]))
        print('modos:', res.get('__modos'))
        print('pageerrors: %d' % len(errs))
        for e in errs[:3]:
            print('  · ' + e[:140])
        await browser.close()


if __name__ == '__main__':
    sys.exit(asyncio.run(main()))
