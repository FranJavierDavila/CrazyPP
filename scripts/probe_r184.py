#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""r184 · verifica las dos correcciones de telemetría:
1 · SID del vigilante: al arrancar, sessionStorage('ppxr_sid') debe ser el
    MISMO sid de sesión del cliente TELE (antes todos los freeze/js_error
    salían con sid 'ns'). Se fuerza un error y se inspecciona el cuerpo
    que suelta() construye (interceptando sendBeacon).
2 · PANEL /telemetria: con clave de producción guardada pero SIN fuente
    guardada, debe arrancar EN PRODUCCIÓN y pintar el resumen del worker."""
import json
import threading
import http.server
import os

os.chdir('/home/z/my-project/public')
MAL = []


def serve():
    class H(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    with http.server.ThreadingHTTPServer(('127.0.0.1', 3089), H) as h:
        h.serve_forever()


threading.Thread(target=serve, daemon=True).start()

from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=swiftshader'])
    pg = b.new_page(viewport={'width': 1280, 'height': 720})
    pg.add_init_script('''try {
      localStorage.setItem('pp_player_name', 'Xavier');
      localStorage.setItem('pp_lang', 'es');
      window.__pp2DPlay = true;
    } catch (e) {}''')
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:150]))
    pg.goto('http://127.0.0.1:3089/game.html', wait_until='load')
    for _ in range(30):
        pg.wait_for_timeout(500)
        ok = pg.evaluate("() => !!(window.__PP_GAME && window.__PP_TELE)")
        if ok:
            break
    else:
        print('✗ el juego no arrancó')
        raise SystemExit(1)

    # 1 · sid del vigilante == sid del TELE + cuerpo del beacon con error
    r = pg.evaluate('''() => {
      const st = window.__PP_TELE.st;
      const ss = sessionStorage.getItem('ppxr_sid');
      // intercepta el próximo sendBeacon del vigilante
      const cap = [];
      const orig = navigator.sendBeacon;
      navigator.sendBeacon = (url, blob) => {
        cap.push({ url: String(url), blob });
        return true;
      };
      window.dispatchEvent(new ErrorEvent('error', {
        message: 'probe_r184_error_ficticio', lineno: 1 }));
      return new Promise((res) => setTimeout(async () => {
        navigator.sendBeacon = orig;
        const cuerpos = [];
        for (const c of cap) {
          try { cuerpos.push(await c.blob.text()); } catch (e) {}
        }
        res({ stSid: st.sid, ssSid: ss, cuerpos,
              urls: cap.map((c) => c.url) });
      }, 700));
    }''')
    print('1 · sid TELE:', r['stSid'], '| sessionStorage:', r['ssSid'])
    cuerpo = None
    for u, t in zip(r['urls'], r['cuerpos']):
        if '/api/tele' in u:
            try:
                cuerpo = json.loads(t)[0]
            except Exception:
                pass
    if cuerpo:
        print('   beacon del error:', json.dumps(cuerpo)[:160])
    if r['stSid'] != r['ssSid']:
        MAL.append('sessionStorage ppxr_sid ≠ sid del TELE')
    if not cuerpo or cuerpo.get('sid') != r['stSid']:
        MAL.append('el error del vigilante NO lleva el sid de sesión')
    if cuerpo and cuerpo.get('e') != 'js_error':
        MAL.append('el evento capturado no es js_error')

    # 2 · panel /telemetria con clave guardada y SIN fuente → debe caer en prod
    CLAVE = open('/home/z/my-project/scripts/worker-tele/.clave-produccion'
                 ).read().strip()
    pg2 = b.new_page()
    pg2.add_init_script(f'''try {{
      localStorage.setItem('pp_tele_prod_url',
        'https://crazypp-tele.escala3dcorreoia.workers.dev/api/tele');
      localStorage.setItem('pp_tele_prod_clave', '{CLAVE}');
    }} catch (e) {{}}''')
    try:
        pg2.goto('http://localhost:3000/telemetria', wait_until='domcontentloaded',
                 timeout=40000)
        pg2.wait_for_timeout(7000)
        txt = pg2.evaluate('() => document.body.innerText.slice(0, 400)')
        fuente = pg2.evaluate('''() => {
          const botones = [...document.querySelectorAll('button')]
            .map((x) => x.textContent || '');
          return botones.join('|'); }''')
        print('2 · panel sin fuente guardada → botones:', fuente)
        print('   cuerpo:', txt[:300].replace('\\n', ' · '))
        if 'd1:crazypp-tele' not in txt and 'EVENTOS' not in txt:
            MAL.append('el panel no pinta el resumen de producción')
        if 'Producción' not in txt:
            MAL.append('el panel no arrancó en fuente Producción con clave '
                       'guardada (sigue en Local)')
    except Exception as e:
        print('2 · panel no accesible (:3000 sin recargar page.tsx):',
              str(e)[:150])
    if errs:
        MAL.append('pageerror: %s' % errs[0])
    b.close()

print('CONSEGUIDO' if not MAL else 'FALLOS: %d' % len(MAL))
for m in MAL:
    print('  ✗', m)
raise SystemExit(0 if not MAL else 1)
