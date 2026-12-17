#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""EMBUDO1 · CRAZY RALLY · sonda EN VIVO contra la vista previa pública
(https://crazy-rally-ehka.zai-ai.site · ZCode Sites · NO toca GitHub Pages).

Mismas afirmaciones que probe_embudo1.py pero contra producción de la preview:
  · la página carga SIN pageerrors y SIN peticiones fallidas del demo
  · los 16 iconos de poderes reales responden 200 en /assets/externos/
  · JUGAR arranca la partida (fase servicio), saque, puntos, marcador DOM
  · los 16 poderes se activan sin romper nada · ANCLA bloquea
  · fin de partida a 7 + panel con CTA a producción
  · batch único pp_tele: el POST se INTENTA (el receptor de preview puede
    responder 404 — se registra la petición, no el estado)
Salidas: scripts/probe_out/rally_live_*.png + resumen PASS/FAIL."""
import asyncio
from pathlib import Path

from playwright.async_api import async_playwright

BASE = 'https://crazy-rally-ehka.zai-ai.site'
SAL = Path(__file__).resolve().parent / 'probe_out'
SAL.mkdir(exist_ok=True)
FALLOS = []


def afirma(nombre, cond, extra=''):
    print(('  PASS ' if cond else '  FAIL ') + nombre + ((' · ' + str(extra)) if extra else ''))
    if not cond:
        FALLOS.append(nombre)


async def main():
    pageerrors = []
    peticiones = []
    fallidas = []
    posts_tele = []

    async with async_playwright() as p:
        nav = await p.chromium.launch()
        pg = await nav.new_page(viewport={'width': 1280, 'height': 800}, locale='es-ES')
        pg.on('pageerror', lambda e: pageerrors.append(str(e)))
        pg.on('request', lambda r: peticiones.append(r.url))
        pg.on('requestfailed', lambda r: fallidas.append(r.url))
        pg.on('request', lambda r: posts_tele.append(r.url)
              if ('/api/telemetria' in r.url or '/api/tele' in r.url) else None)

        await pg.goto(BASE, wait_until='networkidle')

        # — carga básica —
        ver = await pg.evaluate('window.__RALLY && window.__RALLY.version')
        afirma('manija __RALLY presente', ver == 'embudo1-demo3', ver)
        r3 = await pg.evaluate('window.__RALLY.estado().r3')
        afirma('escena 3D activa (WebGL en vivo)', bool(r3 and r3.get('ok')), r3)
        titulo = await pg.title()
        afirma('título del demo', 'CRAZY RALLY' in titulo, titulo)
        await pg.screenshot(path=str(SAL / 'rally_live_menu.png'))

        # — los 16 iconos reales responden 200 en la preview —
        faltan = []
        for r in ['poder_01', 'poder_05', 'poder_07', 'poder_10', 'poder_28',
                  'poder_29', 'poder_32', 'poder_37', 'poder_40', 'poder_43',
                  'poder_46', 'poder_49', 'poder_52', 'poder_55', 'poder_58',
                  'poder_61']:
            resp = await pg.request.get(f'{BASE}/assets/externos/{r}.png')
            if resp.status != 200:
                faltan.append(f'{r}:{resp.status}')
        afirma('16 iconos de poder servidos en vivo', not faltan, faltan)
        qr = await pg.request.get(f'{BASE}/qr_crazypp.png')
        afirma('QR del CTA servido', qr.status == 200, qr.status)
        pala = await pg.request.get(f'{BASE}/assets/pala/pala_pro.glb')
        afirma('GLB de la pala real servido en vivo', pala.status == 200, pala.status)
        glb3d = await pg.wait_for_function('window.__RALLY.estado().r3.palaGLB === true', timeout=10000)
        afirma('pala GLB cargada en la escena 3D (vivo)', bool(glb3d))

        # — JUGAR: clic REAL en el botón (v2: hay cuenta atrás 3·2·1) —
        await pg.click('#btnJugar', force=True)
        await pg.wait_for_function("window.__RALLY.estado().fase === 'servicio'", timeout=5000)
        est = await pg.evaluate('window.__RALLY.estado()')
        afirma('partida arrancada (fase servicio tras la cuenta)', est['fase'] == 'servicio', est['fase'])

        # — saque con el gancho + rally vivo —
        await pg.evaluate('window.__RALLY.gancho.servir()')
        await pg.wait_for_timeout(2500)
        est = await pg.evaluate('window.__RALLY.estado()')
        afirma('bola en vuelo tras el saque', est['fase'] in ('vuelo', 'punto', 'servicio'),
               est['fase'])

        # — puntos: marcador DOM + demo_punto en la cola (medimos DELTAS:
        #   el rally real tras el saque puede haber marcado ya un punto —
        #   eso es el juego vivo, no un fallo) —
        pre = await pg.evaluate('window.__RALLY.estado()')
        mj0, mc0 = pre['mj'], pre['mc']
        evs = await pg.evaluate('window.__RALLY.teleEventos()')
        dp0 = len([e for e in evs if e['e'] == 'demo_punto'])
        await pg.evaluate('window.__RALLY.gancho.punto("jugador","fuera")')
        await pg.evaluate('window.__RALLY.gancho.punto("cpu","red")')
        await pg.wait_for_timeout(200)
        mj = await pg.inner_text('#mj')
        mc = await pg.inner_text('#mc')
        afirma('marcador DOM responde (delta +1/+1)',
               int(mj) == mj0 + 1 and int(mc) == mc0 + 1, f'{mj}-{mc} (base {mj0}-{mc0})')
        evs = await pg.evaluate('window.__RALLY.teleEventos()')
        demosp = [e for e in evs if e['e'] == 'demo_punto']
        afirma('demo_punto delta +2 en la cola', len(demosp) == dp0 + 2,
               f'{dp0}→{len(demosp)}')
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
        afirma('REGRESIÓN anti-UNDEFINED en banners (vivo)',
               len(banners) >= 16 and not malos_bn, f'{len(banners)} banners · malos: {malos_bn[:3]}')
        await pg.screenshot(path=str(SAL / 'rally_live_poder.png'))

        # — el ANCLA bloquea el poder rival —
        await pg.evaluate('window.__RALLY.gancho.poder("ancla","jugador")')
        await pg.evaluate('window.__RALLY.gancho.poder("mega","cpu")')
        await pg.wait_for_timeout(120)
        evs = await pg.evaluate('window.__RALLY.teleEventos()')
        bloq = [e for e in evs if e['e'] == 'demo_poder' and e.get('bloqueado') == 'ancla']
        afirma('ancla bloquea al rival (telemetría)', len(bloq) == 1, len(bloq))

        # — fin de partida a 7 + panel con CTA —
        for _ in range(8):
            await pg.evaluate('window.__RALLY.gancho.punto("jugador","fuera")')
        await pg.wait_for_timeout(2200)
        est = await pg.evaluate('window.__RALLY.estado()')
        afirma('partida cerrada a 7 (fase fin)', est['fase'] == 'fin' and est['mj'] >= 7,
               f"{est['fase']} {est['mj']}-{est['mc']}")
        fin_visible = await pg.is_visible('#panelFin')
        afirma('panel de fin visible con CTA', fin_visible)
        await pg.screenshot(path=str(SAL / 'rally_live_fin.png'))
        await pg.wait_for_timeout(600)
        afirma('batch único pp_tele (POST intentado)', len(posts_tele) >= 1, len(posts_tele))

        # — CTA a producción —
        href = await pg.get_attribute('#ctaLinkFin', 'href')
        afirma('CTA apunta a producción',
               href == 'https://franjavierdavila.github.io/CrazyPP/', href)

        # — sin errores y sin peticiones rotas del demo —
        afirma('0 pageerrors', not pageerrors, pageerrors[:3])
        rotas_demo = [u for u in fallidas if BASE in u and '/api/tele' not in u]
        afirma('0 peticiones fallidas del demo (red)', not rotas_demo, rotas_demo[:3])
        espera = [u for u in peticiones if u.startswith(BASE) and 'poder_0' in u]
        afirma('iconos pedidos por el navegador', len(espera) >= 1, len(espera))

        await nav.close()

    print()
    if FALLOS:
        print(f'RESULTADO: {len(FALLOS)} FALLOS')
        raise SystemExit(1)
    print('RESULTADO: PREVIEW EN VIVO PASS · CRAZY RALLY jugable')


if __name__ == '__main__':
    asyncio.run(main())
