#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""r184 · debug fino: ¿el listener del vigilante recibe el ErrorEvent
sintético y qué sid pone en el beacon? Interceptor SÍNCRONO vía
createObjectURL no aplica — se usa body como Blob y se lee .text() al
final; además se prueba un error REAL (eval de un throw) además del
sintético."""
import json
import threading
import http.server
import os

os.chdir('/home/z/my-project/public')


def serve():
    class H(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    with http.server.ThreadingHTTPServer(('127.0.0.1', 3090), H) as h:
        h.serve_forever()


threading.Thread(target=serve, daemon=True).start()

from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=swiftshader'])
    pg = b.new_page(viewport={'width': 1280, 'height': 720})
    pg.add_init_script('''try {
      localStorage.setItem('pp_player_name', 'Xavier');
      window.__pp2DPlay = true;
    } catch (e) {}''')
    cons = []
    pg.on('console', lambda m: cons.append(m.text[:120]))
    pg.goto('http://127.0.0.1:3090/game.html', wait_until='load')
    for _ in range(30):
        pg.wait_for_timeout(500)
        if pg.evaluate("() => !!(window.__PP_GAME && window.__PP_TELE)"):
            break
    r = pg.evaluate('''() => new Promise((res) => {
      const st = window.__PP_TELE.st;
      const ss = sessionStorage.getItem('ppxr_sid');
      const cap = [];
      const orig = navigator.sendBeacon.bind(navigator);
      navigator.sendBeacon = (url, blob) => {
        cap.push({ url: String(url).slice(-24), blob });
        return true;
      };
      window.dispatchEvent(new ErrorEvent('error', {
        message: 'probe_sintetico', lineno: 1 }));
      setTimeout(() => { try { eval('throw new Error("probe_real")'); }
        catch (e) { /* el listener global debe cazarlo */ } }, 250);
      setTimeout(async () => {
        navigator.sendBeacon = orig;
        const cuerpos = [];
        for (const c of cap) {
          try { cuerpos.push(await c.blob.text()); } catch (e) {
            cuerpos.push('ERR ' + e); }
        }
        res({ stSid: st.sid, ssSid: ss, n: cap.length, urls: cap.map(c => c.url),
              cuerpos });
      }, 700);
    })''')
    print('stSid:', r['stSid'], '| ssSid:', r['ssSid'], '| beacons:', r['n'])
    for u, c in zip(r['urls'], r['cuerpos']):
        print('  ', u, '→', c[:180])
    b.close()
