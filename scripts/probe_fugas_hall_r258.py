#!/usr/bin/env python3
"""SONDA r258c5 · CENSO DE ESCENA — FUGAS AL SALIR DE UNA PARTIDA.

La higiene r258 (goHomeHall: _poderesCortina + _higieneRestos + enterHall)
promete que del Hall no persiste NADA de una partida. Este censo lo mide:
  1 · censo base (menú principal en el Hall);
  2 · arrancar una partida REAL por clics (jugar → modo);
  3 · censo en partida;
  4 · salir con la ruta del dueño: openHallAsk() (B) → clic hallask_si;
  5 · censo tras la salida → DIF contra el base = lo que quedó vivo.

Uso: python3 scripts/probe_fugas_hall_r258.py  (:3000)
"""
import asyncio
import json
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

        base = await page.evaluate(CENSO)

        # 2 · JUGAR: clic real en page:jugar y luego en el modo de partido
        await page.evaluate("""() => {
          const G = window.__game;
          G.menuOpen = true; G.menuPage = 'main';
          G._menuConchaPintada = false; G.menuHover = [-1, -1];
          G.drawMenu();
          const rs = G.menuRects || [];
          const i = rs.findIndex((r) => r.id === 'page:jugar');
          if (i >= 0) G.menuClick(i);
        }""")
        await page.wait_for_timeout(500)
        ids = await page.evaluate("""() => {
          const G = window.__game;
          const rs = G.menuRects || [];
          return rs.map((r) => String(r.id));
        }""")
        print('· cartela jugar ids:', ids[:10])
        # pulsa el PRIMER modo que parezca partida (maquina/match/normal)
        ok = await page.evaluate("""(ids) => {
          const G = window.__game;
          const rs = G.menuRects || [];
          const cand = ids.filter((s) =>
            /maquina|match|normal|entrena|escalera|superv|hub_jugar/
            .test(s));
          for (const c of cand) {
            const i = rs.findIndex((r) => r.id === c);
            if (i >= 0) {
              try { G.menuClick(i); return c; } catch (e) { /* */ }
            }
          }
          return null;
        }""", ids)
        print('· modo pulsado:', ok)
        await page.wait_for_timeout(2500)

        part = await page.evaluate(CENSO)

        # 4 · SALIDA DEL DUEÑO: B = openHallAsk() → SÍ al prompt
        await page.evaluate("() => { window.__game.openHallAsk(); }")
        await page.wait_for_timeout(400)
        si = await page.evaluate("""() => {
          const G = window.__game;
          const rs = G.menuRects || [];
          const i = rs.findIndex((r) => r.id === 'hallask_si');
          if (i >= 0) { G.menuClick(i); return true; }
          return { ids: rs.map((r) => String(r.id)) };
        }""")
        print('· hallask_si pulsado:', bool(si) if not isinstance(si, dict)
              else si)
        await page.wait_for_timeout(2000)

        tras = await page.evaluate(CENSO)

        print('· base  : total %d vis %d (%s)' % (base['total'],
              base['vis'], base['estado']))
        print('· match : total %d vis %d (%s)' % (part['total'],
              part['vis'], part['estado']))
        print('· tras  : total %d vis %d (%s)' % (tras['total'],
              tras['vis'], tras['estado']))

        fugas = []
        for k, n in tras['mapa'].items():
            b = base['mapa'].get(k, 0)
            if n > b:
                vis_t = 0
                fugas.append((k, b, n))
        fugas.sort(key=lambda x: x[2] - x[1], reverse=True)
        print('· FUGAS (tras > base): %d' % len(fugas))
        for k, b, n in fugas[:25]:
            print('    +%d %s (base %d)' % (n - b, k, b))
        # visibles extra = lo que el dueño VE
        print('pageerrors: %d' % len(errs))
        for e in errs[:3]:
            print('  · ' + e[:140])
        await browser.close()


if __name__ == '__main__':
    sys.exit(asyncio.run(main()))
