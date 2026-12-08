#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""SMOKE DE PRODUCCIÓN r244 · arranca el game.html VIVO de GitHub Pages
(Release v3.11.35-R258) en chromium headless:
  1 · carga la URL de producción y espera al juego (window.__game o __PP_GAME)
  2 · captura pageerror + console.error durante 18 s
  3 · verifica sellos: const VERSION en la página, canvas 3D presente
  4 · captura PNG del arranque y comprueba contenido (no blanca)
Salida: RESULTADO: N OK · N fallos · capturas en /home/z/my-project/download/
"""
import asyncio
import json
import sys
from pathlib import Path

from playwright.async_api import async_playwright

BASE = 'https://franjavierdavila.github.io/CrazyPP/game.html'
VER_ESPERADA = json.loads(Path('/home/z/my-project/CrazyPP/src/game/VERSION.json').read_text(encoding='utf-8'))['version']
ok_n = [0]
fail_n = [0]
CAPTURA = '/home/z/my-project/download/smoke_boot_produccion_r244.png'


def chk(cond, label):
    if cond:
        ok_n[0] += 1
        print('  ✓ ' + label)
    else:
        fail_n[0] += 1
        print('  ✗ FALLO: ' + label)


async def main():
    pageerrors = []
    cerrors = []
    notfound = []
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader',
                                                 '--enable-unsafe-swiftshader'])
        page = await browser.new_page(viewport={'width': 1280, 'height': 720})
        page.on('pageerror', lambda e: pageerrors.append(str(e)))
        page.on('console', lambda m: cerrors.append(m.text) if m.type == 'error' else None)
        page.on('response', lambda r: notfound.append(f'{r.status} {r.url}') if r.status >= 400 else None)
        resp = await page.goto(BASE, wait_until='domcontentloaded', timeout=60000)
        chk(resp is not None and resp.status == 200, f'HTTP {resp.status if resp else "?"} en game.html de producción')
        # esperar al boot del juego (módulos ES + THREE + monolito)
        vivo = False
        version = ''
        for _ in range(36):   # hasta 18 s
            await page.wait_for_timeout(500)
            vivo = await page.evaluate("() => !!(window.__game || window.__PP_GAME || window.__PP_PERFILES)")
            version = await page.evaluate("() => (window.__game && window.__game.VERSION) || window.VERSION || ''")
            if vivo and version:
                break
        chk(vivo, 'el juego ARRANCA en producción (window.__game vivo)')
        version = await page.evaluate("() => String(window.__PP_VERSION || (window.__game && window.__game.VERSION) || window.VERSION || '')")
        chk(bool(version), f'versión expuesta por el juego: {version!r}')
        chk(str(version) == VER_ESPERADA,
            f'la versión viva es la del Release ({VER_ESPERADA})')
        await page.wait_for_timeout(8000)   # dejar respirar el arranque (8 s)
        canvas = await page.evaluate("""() => {
          const cs = Array.from(document.querySelectorAll('canvas'));
          return cs.length + ' canvas; mayor ' + Math.max(0, ...cs.map((c) => c.width * c.height));
        }""")
        chk('canvas' in canvas and not canvas.startswith('0'), f'render presente: {canvas}')
        # SW registrado (PWA activa en producción)
        sw = await page.evaluate("() => (navigator.serviceWorker && navigator.serviceWorker.controller) ? 'SW activo' : 'sin SW'")
        chk(sw == 'SW activo', 'service worker ACTIVO (caché de la PWA montada)')
        # captura + contenido real
        shot = await page.screenshot(path=CAPTURA)
        chk(len(shot) > 60000, f'captura de arranque con contenido ({len(shot):,} B) → {CAPTURA}')
        await browser.close()
    print(f'  · pageerror: {len(pageerrors)}' + (f' → {pageerrors[:4]}' if pageerrors else ''))
    print(f'  · console.error: {len(cerrors)}' + (f' → {cerrors[:4]}' if cerrors else ''))
    print(f'  · respuestas ≥400: {len(notfound)}' + (f' → {notfound[:6]}' if notfound else ''))
    chk(not pageerrors, '0 pageerrors en 26 s de vida en producción')
    # r245 · clasificación honesta de las respuestas ≥400: los RECURSOS DEL
    # SITIO no pueden fallar (salvo el 404 diseñado de shop_en.png — arte EN
    # pendiente, el juego cae al neutro); los SERVICIOS DE TERCEROS (relay
    # del ranking mundial en api.restful-api.dev) son INFORMATIVOS: el juego
    # ya degrada con gracia por diseño («todo fallo de red se ignora en
    # silencio y la partida sigue igual») y una intermitencia del sandbox
    # público no puede enrojecer el smoke del sitio.
    sitio = BASE.split('/')[2] if '/' in BASE else ''
    del_sitio = [n for n in notfound if sitio in n and 'shop_en' not in n]
    terceros = [n for n in notfound if sitio not in n]
    chk(not del_sitio, '0 respuestas ≥400 del sitio salvo el 404 diseñado de shop_en.png'
        if not del_sitio else '≥400 REALES del sitio: ' + ', '.join(del_sitio[:6]))
    if terceros:
        print(f'  · informativo · terceros ≥400 (el juego degrada con gracia): '
              f'{terceros[:3]}')
    chk(not [c for c in cerrors if 'Failed to load resource' not in c],
        '0 console.error aparte de los 404 de recursos')
    print(f'RESULTADO: {ok_n[0]} OK · {fail_n[0]} fallos')
    sys.exit(1 if fail_n[0] else 0)


asyncio.run(main())
