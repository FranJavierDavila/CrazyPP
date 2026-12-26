#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Sonda de referencia AAA-7: arranca el tip prístino 7a99d54 (sin MAGIA2)
y captura pageerrors CON STACK para ubicar el origen del fallo «isReady»."""
import http.server
import socketserver
import threading
import time

from playwright.sync_api import sync_playwright

RAIZ = '/home/z/my-project/.wt-base/public'
PORT = 3189

errores = []


def servir():
    handler = type('H', (http.server.SimpleHTTPRequestHandler,),
                   {'__init__': lambda s, *a, **k: http.server.SimpleHTTPRequestHandler.__init__(s, *a, directory=RAIZ, **k)})
    handler.log_message = lambda *a, **k: None
    with socketserver.ThreadingTCPServer(('127.0.0.1', PORT), handler) as httpd:
        httpd.serve_forever()


threading.Thread(target=servir, daemon=True).start()
time.sleep(0.8)
print('servido http://127.0.0.1:%d (tip prístino 7a99d54 · sin MAGIA2)' % PORT)

with sync_playwright() as p:
    nav = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader',
                                  '--disable-web-security', '--no-sandbox'])
    ctx = nav.new_context(viewport={'width': 1280, 'height': 720})
    page = ctx.new_page()
    page.on('pageerror', lambda e: errores.append(('PAGEERROR', str(e).split('\n')[0],
                                                   '\n'.join(str(e).splitlines()[1:6]))))
    page.on('console', lambda m: errores.append(('CONSOLE-' + m.type, m.text, ''))
            if m.type == 'error' else None)
    page.goto('http://127.0.0.1:%d/game.html' % PORT, wait_until='domcontentloaded', timeout=60000)
    # absorbe la recarga única del SW
    try:
        page.wait_for_function('!!(window.__PP_CORE && window.__game)', timeout=60000)
    except Exception as e:
        print('boot: sin __PP_CORE en 60 s (%s) — reintento tras recarga del SW' % str(e)[:60])
        time.sleep(8)
        page.goto('http://127.0.0.1:%d/game.html' % PORT, wait_until='domcontentloaded', timeout=60000)
        page.wait_for_function('!!(window.__PP_CORE && window.__game)', timeout=60000)
    print('boot OK · 25 s de calma para errores diferidos…')
    time.sleep(25)

print('---- RESULTADO BASELINE (tip prístino, sin MAGIA2) ----')
if not errores:
    print('0 pageerrors · 0 console.error — el tip prístino está LIMPIO')
for tipo, msg, stack in errores:
    print('%s · %s' % (tipo, msg[:160]))
    if stack:
        for linea in stack.splitlines():
            print('    ' + linea[:180])
