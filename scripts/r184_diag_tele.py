#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""r184 · DIAGNÓSTICO «la telemetría no parece estar funcionando».
Reproduce en Chromium REAL los tres accesos que usaría el dueño:
1 · navegación directa a ?resumen=1&clave=… (ver la telemetría en el
    navegador — ¿el worker la sirve o la bloquea?)
2 · la MISMA sin clave (¿qué error ve?)
3 · la consola del juego LIVE: ¿el cliente TELE arranca y envía sin
    errores en el Quest-like (headless)?
Más un barrido de cabeceras con curl para ver si hay bot/bloqueo 1010."""
import json
import subprocess

URL = "https://crazypp-tele.escala3dcorreoia.workers.dev/api/tele"
CLAVE = open('/home/z/my-project/scripts/worker-tele/.clave-produccion').read().strip()

print('== curl barrido de cabeceras/UA ==')
for ua in ['curl/8.5.0', 'Python-urllib/3.12',
           'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36']:
    r = subprocess.run(['curl', '-s', '-o', '/dev/null', '-w', '%{http_code}',
                        '-A', ua, URL], capture_output=True, text=True, timeout=20)
    print(f'  UA {ua!r:70} -> HTTP {r.stdout}')

from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=swiftshader'])
    pg = b.new_page()
    cons = []
    pg.on('console', lambda m: cons.append(m.text[:160]))
    print('\n== 1 · navegación directa con clave ==')
    pg.goto(URL + '?resumen=1&clave=' + CLAVE, wait_until='domcontentloaded',
            timeout=30000)
    body = pg.evaluate('() => document.body.innerText.slice(0, 200)')
    print('  cuerpo:', body)
    print('\n== 2 · sin clave (esperado 403) ==')
    try:
        pg.goto(URL + '?resumen=1', wait_until='domcontentloaded', timeout=30000)
        print('  cuerpo:', pg.evaluate('() => document.body.innerText.slice(0, 200)'))
    except Exception as e:
        print('  excepción de navegación:', str(e)[:200])
    print('\n== 3 · el juego LIVE y su cliente TELE ==')
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:150]))
    pg.goto('https://franjavierdavila.github.io/CrazyPP/game.html',
            wait_until='load', timeout=45000)
    pg.wait_for_timeout(9000)
    st = pg.evaluate('''() => { const t = window.__PP_TELE && window.__PP_TELE.st;
      return t ? { on: t.on, sent: t.sent, lastErr: t.lastErr,
        ep: window.PP_TELEMETRY_ENDPOINT || '' } : { hay: false }; }''')
    print('  __PP_TELE.st:', json.dumps(st))
    print('  pageerror:', errs[:3])
    b.close()
print('\nconsola relevante:', [c for c in cons if 'TELE' in c or 'tele' in c][:5])
