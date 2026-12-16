#!/usr/bin/env python3
"""SONDA r258c · BARRIDO DE VOLVERS EN TODAS LAS CARTELAS.

Abre CADA menuPage alcanzable, pinta y vuelca TODOS los rects; clasifica
todo lo que pueda PARECER un volver al dueño:
  · zona superior-izquierda (y<200, x<1100) — donde vive el banner concha;
  · barras anchas al pie (w>700, y>1000) — los VOLVER GRANDE de pie;
  · ids de familia volver (page:main/close/*cancel*/mAmigos/atras).

Uso: python3 scripts/probe_todas_cartelas_r258.py  (:3000)
"""
import asyncio
import sys

from playwright.async_api import async_playwright

PAGINAS = ['main', 'multi', 'jugar', 'opts', 'perfil', 'champuno',
           'carrera', 'train', 'rank', 'tienda', 'mjamigos', 'mjbusca',
           'join', 'perfiles', 'name', 'pin']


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
        await page.wait_for_timeout(1200)

        res = await page.evaluate("""(pags) => {
          const G = window.__game;
          const out = {};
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
          return out;
        }""", PAGINAS)

        FAM = ('page:main', 'close', 'cancel', 'atras', 'mAmigos',
               'volver', 'tab:multi')
        for p in PAGINAS:
            rs = res.get(p, [])
            tl = [r for r in rs if r.get('y', 999) < 200
                  and r.get('x', 9999) < 1100]
            pie = [r for r in rs if r.get('y', 0) > 1000
                   and r.get('w', 0) > 700]
            fam = [r for r in rs if any(f in r.get('id', '')
                   for f in FAM)]
            print('· %s (%d rects): %s sup-izq %s pie %s familia-volver'
                  % (p, len(rs),
                     [(r['id'], r['x'], r['y'], r['w'], r['h'])
                      for r in tl][:6],
                     [(r['id'], r['x'], r['y'], r['w'], r['h'])
                      for r in pie][:4],
                     [(r['id'], r['x'], r['y'], r['w'], r['h'])
                      for r in fam][:8]))
        print('pageerrors: %d' % len(errs))
        for e in errs[:3]:
            print('  · ' + e[:140])
        await browser.close()


if __name__ == '__main__':
    sys.exit(asyncio.run(main()))
