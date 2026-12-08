#!/usr/bin/env python3
"""SONDA r258c3 · SUBESTADOS DE MULTI — LISTADO COMPLETO DE RECTS.

El dueño está dentro del flujo CREAR SALA (tarjetas dobles). Vuelca TODOS
los rects de: elegir modo (_mjCrear), crear sala (_mjMode), sala en espera,
sala viva, prompts (salirask/hallask/dueloask) y el landing. Cuenta los
volvers por página: banner concha (arriba) + cualquier page:main/close/
cancel AL PIE o en contenido.

Uso: python3 scripts/probe_subestados_r258.py  (:3000)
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

        res = await page.evaluate("""() => {
          const G = window.__game;
          const dump = (et) => {
            const rs = G.menuRects || [];
            return { et, n: rs.length,
              rects: rs.map((r) => ({ id: String(r.id),
                x: Math.round(r.x), y: Math.round(r.y),
                w: Math.round(r.w), h: Math.round(r.h) })) };
          };
          const out = {};
          const ir = (estado) => {
            G.menuOpen = true; G.menuPage = 'multi';
            G._menuConchaPintada = false; G.menuHover = [];
            G._mjMode = null; G._mjCrear = null; G._salaEnEspera = false;
            G.net.status = 'off'; G.net.online = false; G.net.role = null;
            estado();
            G.drawMenu();
          };
          ir(() => {});
          out.landing = dump('landing');
          ir(() => { G._mjCrear = true; });
          out.elegirModo = dump('elegir modo (tras CREAR SALA)');
          ir(() => { G._mjCrear = true; G._mjMode = 'normal'; });
          out.crearSala = dump('crear sala (modo elegido)');
          ir(() => { G._salaEnEspera = true; });
          out.salaEspera = dump('sala en espera');
          ir(() => { G.net.status = 'waiting'; G.net.role = 'host'; });
          out.salaWaiting = dump('net waiting (host)');
          ir(() => { G.menuPage = 'salirask'; });
          out.salirask = dump('prompt salir');
          ir(() => { G.menuPage = 'hallask'; });
          out.hallask = dump('prompt hall');
          ir(() => { G.menuPage = 'dueloask'; });
          out.dueloask = dump('prompt duelo');
          return out;
        }""")

        for k, d in res.items():
            arriba = [r for r in d['rects'] if r['y'] < 200]
            pie = [r for r in d['rects'] if r['y'] > 1000
                   and r['w'] > 700]
            fam = [r for r in d['rects']
                   if any(f in r['id'] for f in
                          ('page:main', 'close', 'cancel', 'mAmigos',
                           'volver'))]
            print('· %s (%d rects): ARRIBA %s' % (d['et'], d['n'],
                  [(r['id'], r['x'], r['y'], r['w'], r['h'])
                   for r in arriba][:6]))
            if pie:
                print('    AL PIE: %s' % [(r['id'], r['x'], r['y'],
                      r['w'], r['h']) for r in pie][:4])
            if fam:
                print('    FAMILIA-VOLVER: %s' % [(r['id'], r['x'],
                      r['y'], r['w'], r['h']) for r in fam][:8])
        print('pageerrors: %d' % len(errs))
        for e in errs[:3]:
            print('  · ' + e[:140])
        await browser.close()


if __name__ == '__main__':
    sys.exit(asyncio.run(main()))
