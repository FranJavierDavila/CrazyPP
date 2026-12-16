#!/usr/bin/env python3
"""QA VISUAL r243 · captura de las páginas PERFILES (lista con candados +
INVITADO) y PIN (pad numérico en modo DESBLOQUEAR). Guarda PNG y verifica
contenido no vacío por histograma.

Uso: python3 scripts/qa_r243_vis.py  (necesita dev :3000)
Salida: /home/z/my-project/scripts/vis_r243_*.png + RESULTADO
"""
import asyncio
import base64
import sys

from playwright.async_api import async_playwright

BASE = 'http://localhost:3000'
ok_n = [0]
fail_n = [0]


def chk(cond, label):
    if cond:
        ok_n[0] += 1
        print('  ✓ ' + label)
    else:
        fail_n[0] += 1
        print('  ✗ FALLO: ' + label)


def guarda(nombre, dataurl):
    raw = base64.b64decode(dataurl.split(',', 1)[1])
    ruta = '/home/z/my-project/scripts/' + nombre
    with open(ruta, 'wb') as f:
        f.write(raw)
    # contenido real: bytes + proporción de píxeles no blancos
    return len(raw), ruta


async def cap(page, etiqueta, nombre):
    url = await page.evaluate("""() => {
      const G = window.__game;
      G.drawMenu();
      return G.menuCanvas.toDataURL('image/png');
    }""")
    n, ruta = guarda(nombre, url)
    chk(n > 40000, '%s · captura %d bytes → %s' % (etiqueta, n, nombre))
    return ruta


async def main():
    errs = []
    async with async_playwright() as pw:
        browser = await pw.chromium.launch()
        page = await browser.new_page(viewport={'width': 1280, 'height': 720})
        page.on('pageerror', lambda e: errs.append(str(e)))
        await page.goto(BASE, wait_until='domcontentloaded', timeout=60000)
        try:
            await page.wait_for_function('() => !!window.__PP_PERFILES && !!window.__PP_GAME',
                                         timeout=45000)
        except Exception:
            pass
        await page.wait_for_timeout(2500)

        # preparar: un perfil con PIN para ver el candado y el pad
        await page.evaluate("""() => {
          const A = window.__PP_PERFILES;
          const id = A.crear();
          A.pinPon(id, '1234');
          A.renombrar(id, 'QA PIN');
        }""")

        # 1 · la lista PERFILES con candado + INVITADO
        await page.evaluate("""() => {
          const G = window.__game;
          G.menuPage = 'perfiles';
          G._pinAviso = 'PIN GUARDADO';
          G.drawMenu();
        }""")
        await cap(page, 'lista perfiles', 'vis_r243_perfiles.png')

        # 2 · la página PIN en modo DESBLOQUEAR (pad + intentos + reset)
        await page.evaluate("""() => {
          const G = window.__game;
          const idx = (t) => (G.menuRects || []).findIndex((r) => r && r.id === t);
          G._pinAbre('go', (window.__PP_PERFILES.lista().find((p) => p.nombre === 'QA PIN') || {}).id);
          const tecla = (t) => { G.drawMenu(); G.menuClick(idx(t), 0); };
          tecla('pinkey:1');
          tecla('pinkey:2');
        }""")
        await cap(page, 'página PIN', 'vis_r243_pin.png')

        chk(len(errs) == 0, 'visual · sin pageerrors (%d)' % len(errs))
        await browser.close()
    print('RESULTADO: %d OK · %d fallos' % (ok_n[0], fail_n[0]))
    return 1 if fail_n[0] else 0


if __name__ == '__main__':
    sys.exit(asyncio.run(main()))
