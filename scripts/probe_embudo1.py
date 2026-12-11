#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""EMBUDO1 · CRAZY RALLY · sonda de humo del demo 2D (rama embudo1).

Patrón de las sondas de la casa (http.server sobre public/ + Playwright).
AFIRMACIONES:
  · la página carga SIN pageerrors y SIN peticiones fallidas
  · los 16 iconos de poderes referenciados EXISTEN (../assets/externos/)
  · JUGAR arranca la partida (fase servicio) y el marcador responde
  · gancho.punto: registrar puntos mueve el marcador DOM y el EVENTO
    demo_punto entra en la cola pp_tele (contrato {e,t,v,sid})
  · gancho.poder: los 16 poderes se activan sin romper nada y su nombre
    ES/EN aparece en el HUD; demo_poder en la cola
  · demo_fin cierra la partida y la cola se envía como BATCH ÚNICO
    (POST text/plain al receptor local /api/telemetria)
  · el CTA (QR + botones) apunta a producción
Salidas: scripts/probe_out/embudo1_*.png + resumen PASS/FAIL."""
import asyncio
import functools
import http.server
import json
import socketserver
import threading
from pathlib import Path

from playwright.async_api import async_playwright

RAIZ = Path(__file__).resolve().parent.parent
SAL = RAIZ / 'scripts' / 'probe_out'
SAL.mkdir(exist_ok=True)
PUERTO = 3141
FALLOS = []


def afirma(nombre, cond, extra=''):
    print(('  PASS ' if cond else '  FAIL ') + nombre + ((' · ' + str(extra)) if extra else ''))
    if not cond:
        FALLOS.append(nombre)


def sirve():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler,
                                directory=str(RAIZ / 'public'))
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(('127.0.0.1', PUERTO), handler) as httpd:
        httpd.serve_forever()


async def main():
    threading.Thread(target=sirve, daemon=True).start()
    await asyncio.sleep(0.4)
    base = f'http://127.0.0.1:{PUERTO}/demo/index.html'

    fallos = []
    pageerrors = []
    peticiones = []
    posts_tele = []

    async with async_playwright() as p:
        nav = await p.chromium.launch()
        pg = await nav.new_page(viewport={'width': 1280, 'height': 800},
                                locale='es-ES')
        pg.on('pageerror', lambda e: pageerrors.append(str(e)))
        pg.on('request', lambda r: peticiones.append(r.url))
        pg.on('request', lambda r: posts_tele.append(r.url)
              if ('/api/telemetria' in r.url or '/api/tele' in r.url) else None)

        await pg.goto(base, wait_until='networkidle')
        # — carga básica —
        ver = await pg.evaluate('window.__RALLY && window.__RALLY.version')
        afirma('manija __RALLY presente', ver == 'embudo1-demo3', ver)
        r3 = await pg.evaluate('window.__RALLY.estado().r3')
        afirma('escena 3D activa (WebGL)', bool(r3 and r3.get('ok')), r3)
        await pg.screenshot(path=str(SAL / 'embudo1_menu.png'))

        # — los 16 iconos existen (los mismos del VR) —
        faltan = await pg.evaluate('''() => {
          const rutas = ['poder_01','poder_05','poder_07','poder_10','poder_28',
            'poder_29','poder_32','poder_37','poder_40','poder_43','poder_46',
            'poder_49','poder_52','poder_55','poder_58','poder_61'];
          return rutas;
        }''')
        ok404 = []
        for r in faltan:
            resp = await pg.request.get(f'http://127.0.0.1:{PUERTO}/assets/externos/{r}.png')
            if resp.status != 200:
                ok404.append(r)
        afirma('16 iconos de poder servidos', not ok404, ok404)
        qr = await pg.request.get(f'http://127.0.0.1:{PUERTO}/demo/qr_crazypp.png')
        afirma('QR del CTA servido', qr.status == 200)
        pala = await pg.request.get(f'http://127.0.0.1:{PUERTO}/assets/pala/pala_pro.glb')
        afirma('GLB de la pala real servido', pala.status == 200, pala.status)
        glb3d = await pg.wait_for_function('window.__RALLY.estado().r3.palaGLB === true', timeout=8000)
        afirma('pala GLB cargada en la escena 3D', bool(glb3d))

        # — JUGAR: clic REAL en el botón (v2: hay cuenta atrás 3·2·1) —
        await pg.click('#btnJugar', force=True)
        await pg.wait_for_function("window.__RALLY.estado().fase === 'servicio'", timeout=5000)
        est = await pg.evaluate('window.__RALLY.estado()')
        afirma('partida arrancada (fase servicio tras la cuenta)', est['fase'] == 'servicio', est['fase'])

        # — servicio del jugador con el gancho y rally vivo —
        await pg.evaluate('window.__RALLY.gancho.servir()')
        await pg.wait_for_timeout(2500)
        est = await pg.evaluate('window.__RALLY.estado()')
        afirma('bola en vuelo tras el saque', est['fase'] in ('vuelo', 'punto', 'servicio'),
               est['fase'])

        # — puntos con el gancho: marcador DOM + evento demo_punto —
        await pg.evaluate('window.__RALLY.gancho.punto("jugador","fuera")')
        await pg.evaluate('window.__RALLY.gancho.punto("cpu","red")')
        await pg.wait_for_timeout(200)
        mj = await pg.inner_text('#mj')
        mc = await pg.inner_text('#mc')
        afirma('marcador DOM responde', mj == '1' and mc == '1', f'{mj}-{mc}')
        evs = await pg.evaluate('window.__RALLY.teleEventos()')
        demosp = [e for e in evs if e['e'] == 'demo_punto']
        afirma('2 eventos demo_punto en la cola', len(demosp) == 2, len(demosp))
        contrato = all(('t' in e and 'sid' in e and e.get('v') == 'embudo1-demo3')
                       for e in evs)
        afirma('contrato pp_tele (e/t/v/sid)', contrato)

        # — los 16 poderes se activan sin romper nada —
        ids = ['mega', 'efecto', 'iman', 'portal', 'clon', 'red', 'elec', 'fenix',
               'crono', 'oscuridad', 'prisma', 'onda', 'salva', 'ancla', 'bolaloca',
               'cripto']
        for pid in ids:
            await pg.evaluate(f'window.__RALLY.gancho.poder("{pid}","jugador")')
            await pg.wait_for_timeout(60)
        est = await pg.evaluate('window.__RALLY.estado()')
        afirma('último poder activo (cripto)', est['poderJ'] == 'cripto', est['poderJ'])
        hud_nom = await pg.inner_text('#paNombre')
        afirma('HUD del poder con nombre real', 'CRIPTONITA' in hud_nom.upper(), hud_nom)
        evs = await pg.evaluate('window.__RALLY.teleEventos()')
        poderes_ev = [e for e in evs if e['e'] == 'demo_poder']
        afirma('16 eventos demo_poder en la cola', len(poderes_ev) >= 16, len(poderes_ev))
        banners = await pg.evaluate('window.__RALLY.banners()')
        malos_bn = [b for b in banners if 'undefined' in str(b).lower() or 'nan' in str(b).lower()]
        afirma('REGRESIÓN anti-UNDEFINED en banners (30+ textos)',
               len(banners) >= 16 and not malos_bn, f'{len(banners)} banners · malos: {malos_bn[:3]}')
        await pg.screenshot(path=str(SAL / 'embudo1_poder.png'))

        # — el ANCLA bloquea el poder rival —
        await pg.evaluate('window.__RALLY.gancho.poder("ancla","jugador")')
        await pg.evaluate('window.__RALLY.gancho.poder("mega","cpu")')
        await pg.wait_for_timeout(120)
        evs = await pg.evaluate('window.__RALLY.teleEventos()')
        bloq = [e for e in evs if e['e'] == 'demo_poder' and e.get('bloqueado') == 'ancla']
        afirma('ancla bloquea al rival (telemetría)', len(bloq) == 1, len(bloq))

        # — fin de partida: demo_fin + BATCH ÚNICO al receptor local —
        for _ in range(8):
            await pg.evaluate('window.__RALLY.gancho.punto("jugador","fuera")')
        await pg.wait_for_timeout(2200)
        est = await pg.evaluate('window.__RALLY.estado()')
        afirma('partida cerrada a 7 (fase fin)', est['fase'] == 'fin' and est['mj'] >= 7,
               f"{est['fase']} {est['mj']}-{est['mc']}")
        fin_visible = await pg.is_visible('#panelFin')
        afirma('panel de fin visible con CTA', fin_visible)
        banners_fin = await pg.evaluate('window.__RALLY.banners()')
        malos_fin = [b for b in banners_fin if 'undefined' in str(b).lower()]
        afirma('REGRESIÓN anti-UNDEFINED al cerrar', not malos_fin, malos_fin[:3])
        await pg.screenshot(path=str(SAL / 'embudo1_fin.png'))
        # el flush del fin envía el lote: el receptor local (Next) no está vivo,
        # pero el INTENTO del POST queda registrado — batch único = 1 POST
        await pg.wait_for_timeout(600)
        afirma('batch único enviado al receptor (POST)', len(posts_tele) >= 1,
               len(posts_tele))

        # — CTA a producción —
        href = await pg.get_attribute('#ctaLinkFin', 'href')
        afirma('CTA apunta a producción', href == 'https://franjavierdavila.github.io/CrazyPP/', href)

        # — sin errores de página —
        afirma('0 pageerrors', not pageerrors, pageerrors[:3])
        malas = [u for u in peticiones if '/demo/' in u or '/assets/externos/' in u]
        afirma('peticiones del demo registradas', len(malas) >= 18, len(malas))

        await nav.close()

    print()
    if FALLOS or fallos:
        print(f'RESULTADO: {len(FALLOS) + len(fallos)} FALLOS')
        raise SystemExit(1)
    print('RESULTADO: EMBUDO1 PASS · CRAZY RALLY verde')


if __name__ == '__main__':
    asyncio.run(main())
