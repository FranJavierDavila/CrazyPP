#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""r184 · reproduce el flujo EXACTO del dueño en el panel /telemetria
(fuente PROD + clave en el formulario) y captura el estado final:
¿pinta el resumen o un error? Tanto en localhost:3000 como mirando la
consola de red para cualquier fallo de fetch."""
import json
from playwright.sync_api import sync_playwright

CLAVE = open('/home/z/my-project/scripts/worker-tele/.clave-produccion').read().strip()

with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=swiftshader'])
    ctx = b.new_context()
    pg = ctx.new_page()
    fails = []
    pg.on('requestfailed', lambda r: fails.append(
        (r.url[:110], r.failure)))
    pg.on('console', lambda m: cons.append(m.text[:200])
          if (m.type == 'error' or 'tele' in m.text.lower()) else None) \
        if (cons := []) is None else None
    cons = []
    pg.on('console', lambda m: cons.append(
        f'{m.type}: {m.text[:180]}') if m.type in ('error', 'warning') else None)
    pg.on('pageerror', lambda e: cons.append('pageerror: ' + str(e)[:180]))

    # precarga prefs como el dueño: fuente prod + clave guardada
    pg.add_init_script(f'''try {{
      localStorage.setItem('pp_tele_fuente', 'prod');
      localStorage.setItem('pp_tele_prod_url',
        'https://crazypp-tele.escala3dcorreoia.workers.dev/api/tele');
      localStorage.setItem('pp_tele_prod_clave', '{CLAVE}');
    }} catch (e) {{}}''')
    pg.goto('http://localhost:3000/telemetria', wait_until='domcontentloaded',
            timeout=40000)
    pg.wait_for_timeout(6000)
    cuerpo = pg.evaluate('() => document.body.innerText.slice(0, 700)')
    print('== PANEL localhost:3000/telemetria (fuente prod + clave) ==')
    print(cuerpo)
    print('\nfetch fallidos:', fails[:5])
    print('consola:', cons[:6])
    b.close()
