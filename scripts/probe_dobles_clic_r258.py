#!/usr/bin/env python3
"""SONDA r258b · TARJETAS DE DUELOS DOBLES + VOLVER ÚNICO DE CONCHA.

Drive del flujo REAL por menuClick (como el dedo del dueño):
  1. landing multi → CREAR SALA → la página de elegir modo debe traer
     las dos tarjetas «JUEGOS POR PAREJAS» (mjdbia/mjdb4) ACTIVAS.
  2. click mjdbia → _mjMode='doblesIA' + net.modoSala='doblesIA' + página
     siguiente pintada (público/privado). Click mjdb4 → 'dobles4'.
  3. volver: la cartela multi tiene UN SOLO page:main — el banner de la
     concha arriba a la izquierda (y≈32); NINGÚN volver al pie (y>1000).
     El banner lleva de vuelta a page:main.

Uso: python3 scripts/probe_dobles_clic_r258.py  (:3000)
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

        ok, fails = 0, []

        def chk(cond, etiqueta):
            nonlocal ok
            print(('  ✓ ' if cond else '  ✗ FALLO: ') + etiqueta)
            if cond:
                ok += 1
            else:
                fails.append(etiqueta)

        # 1 · landing multi → CREAR SALA (elegir modo)
        r = await page.evaluate("""() => {
          const G = window.__game;
          G.menuOpen = true; G.menuPage = 'multi';
          G._menuConchaPintada = false; G.menuHover = [];
          G._mjMode = null; G._mjCrear = null; G._salaEnEspera = false;
          G.drawMenu();
          const ids = (G.menuRects || []).map((r) => r.id);
          const iCrear = ids.indexOf('mjcrear');
          if (iCrear >= 0) G.menuClick(iCrear);
          G.drawMenu();
          return { ids: ids, trasCrear:
            (G.menuRects || []).map((r) => ({ id: r.id, y: Math.round(r.y),
              x: Math.round(r.x), w: Math.round(r.w) })) };
        }""")
        chk('mjcrear' in r['ids'], 'landing multi trae CREAR SALA')
        ids2 = [x['id'] for x in r['trasCrear']]
        chk('mjdbia' in ids2,
            'elegir modo trae la tarjeta DOBLES · 2 HUMANOS + 2 IA (mjdbia)')
        chk('mjdb4' in ids2,
            'elegir modo trae la tarjeta DOBLES · 4 HUMANOS (mjdb4)')

        # 2a · click mjdbia → doblesIA
        r2 = await page.evaluate("""() => {
          const G = window.__game;
          const rs = G.menuRects || [];
          const i = rs.findIndex((x) => x.id === 'mjdbia');
          if (i < 0) return { ok: false };
          G.menuClick(i);
          G.drawMenu();
          return { ok: true, modo: G._mjMode, sala: G.net.modoSala,
            pagina: G.menuPage,
            ids: rs.map((x) => x.id).slice(0, 12),
            volvers: rs.filter((x) => x.id === 'page:main')
              .map((x) => ({ y: Math.round(x.y), x: Math.round(x.x),
                w: Math.round(x.w) })) };
        }""")
        chk(r2.get('ok') and r2.get('modo') == 'doblesIA',
            "click mjdbia → _mjMode='doblesIA' (LA TARJETA RESPONDE)")
        chk(r2.get('sala') == 'doblesIA',
            "click mjdbia → net.modoSala='doblesIA' (sala sellada)")

        # 2b · cancelar y probar mjdb4
        r3 = await page.evaluate("""() => {
          const G = window.__game;
          G._mjMode = null; G._mjCrear = true; G.net.modoSala = null;
          G.drawMenu();
          const rs = G.menuRects || [];
          const i = rs.findIndex((x) => x.id === 'mjdb4');
          if (i < 0) return { ok: false };
          G.menuClick(i);
          G.drawMenu();
          return { ok: true, modo: G._mjMode, sala: G.net.modoSala };
        }""")
        chk(r3.get('ok') and r3.get('modo') == 'dobles4',
            "click mjdb4 → _mjMode='dobles4' (LA TARJETA RESPONDE)")

        # 3 · volver único: banner de concha arriba, nada al pie
        r4 = await page.evaluate("""() => {
          const G = window.__game;
          G._mjMode = null; G._mjCrear = null; G._salaEnEspera = false;
          G.drawMenu();
          const rs = G.menuRects || [];
          const vs = rs.filter((x) => x.id === 'page:main')
            .map((x) => ({ x: Math.round(x.x), y: Math.round(x.y),
              w: Math.round(x.w), h: Math.round(x.h) }));
          return { volvers: vs };
        }""")
        vs = r4.get('volvers', [])
        chk(len(vs) == 1 and vs[0]['y'] < 200,
            'multi: UN solo volver — banner de concha arriba (y<200) %s'
            % (vs,))
        chk(not any(v['y'] > 1000 for v in vs),
            'multi: SIN volver al pie (r258b: retirado por el dueño)')
        if vs:
            r5 = await page.evaluate("""() => {
              const G = window.__game;
              const rs = G.menuRects || [];
              const i = rs.findIndex((x) => x.id === 'page:main');
              if (i < 0) return { ok: false };
              G.menuClick(i);
              return { ok: true, pagina: G.menuPage };
            }""")
            chk(r5.get('ok') and r5.get('pagina') == 'main',
                'el banner de concha lleva a la cartela principal')

        print('  RESULTADO: %d OK · %d FALLOS' % (ok, len(fails)))
        print('  pageerrors: %d' % len(errs))
        for e in errs[:3]:
            print('    · ' + e[:140])
        await browser.close()
        return 0 if not fails and not errs else 1


if __name__ == '__main__':
    sys.exit(asyncio.run(main()))
