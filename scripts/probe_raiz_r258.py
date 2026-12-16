#!/usr/bin/env python3
"""SONDA r258c6i · MAPA DE IDENTIDAD de la raíz + árbol de scene[15].

Identifica qué propiedad de __game es cada hijo de la raíz y vuelca el
subárbol COMPLETO de los índices 0, 7, 15 (los que contienen restos).

Uso: python3 scripts/probe_raiz_r258.py  (:3000)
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
        await page.wait_for_timeout(4500)

        det = await page.evaluate("""() => {
          const G = window.__game;
          const prop = new Map();
          for (const k of Object.keys(G)) {
            const val = G[k];
            if (val && val.isObject3D) {
              if (!prop.has(val)) prop.set(val, []);
              prop.get(val).push(k);
            }
          }
          const raiz = G.scene.children.map((c, i) => ({
            i, t: c.type, n: c.name || '',
            ref: (prop.get(c) || []).filter((k) =>
              !k.startsWith('_')).slice(0, 3).join(',') || '',
            v: c.visible, nh: c.children.length }));
          const arbol = (idx) => {
            const g = G.scene.children[idx];
            if (!g) return null;
            const filas = [];
            const pase = (o, path) => {
              filas.push({ path, t: o.type, n: o.name || '',
                v: o.visible,
                ref: (prop.get(o) || []).filter((k) =>
                  !k.startsWith('_')).slice(0, 2).join(',') || '',
                nh: o.children.length });
              o.children.forEach((h, i2) =>
                pase(h, path + '/' + i2));
            };
            pase(g, String(idx));
            return filas.slice(0, 26);
        };
          return { raiz, a0: arbol(0), a7: arbol(7), a15: arbol(15) };
        }""")
        d = det
        print('· RAIZ (índice, tipo, nombre, ref-de-game, visible, hijos):')
        for r in d['raiz']:
            print('   %2d %-12s %-22s ref[%-14s] %s hijos=%d' % (
              r['i'], r['t'], r['n'][:22], r['ref'][:14],
              'V' if r['v'] else '.', r['nh']))
        for et in ('a0', 'a7', 'a15'):
            print('· ÁRBOL scene[%s]:' % et[1:])
            for f in (d[et] or [])[:24]:
                print('   %-16s %-10s %-20s ref[%-10s] %s nh=%d' % (
                  f['path'], f['t'], f['n'][:20], f['ref'][:10],
                  'V' if f['v'] else '.', f['nh']))
        print('pageerrors: %d' % len(errs))
        await browser.close()


if __name__ == '__main__':
    sys.exit(asyncio.run(main()))
