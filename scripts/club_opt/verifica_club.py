#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""CLUB1 · Verificación visual del CLUB.glb optimizado (Playwright + servidor estático)."""
import http.server
import os
import socketserver
import threading
import sys

RAIZ = "/home/z/my-project/work/CrazyPP/public"
PORT = 3017
HTML = "/scripts/club_opt/test_render.html"   # servido desde public/ (raíz)

os.chdir(RAIZ)

class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):  # silencio
        pass

httpd = socketserver.TCPServer(("127.0.0.1", PORT), Handler)
threading.Thread(target=httpd.serve_forever, daemon=True).start()
print(f"servidor estático en :{PORT} (raíz public/)")

from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser = p.chromium.launch(args=["--use-gl=angle", "--enable-unsafe-swiftshader"])
    page = browser.new_page(viewport={"width": 1000, "height": 640})
    errores = []
    page.on("pageerror", lambda e: errores.append(f"pageerror: {e}"))
    page.on("console", lambda m: errores.append(f"console.{m.type}: {m.text}") if m.type == "error" else None)
    peticiones_404 = []
    page.on("response", lambda r: peticiones_404.append((r.status, r.url)) if r.status >= 400 else None)

    page.goto(f"http://127.0.0.1:{PORT}{HTML}", wait_until="load", timeout=60000)
    page.wait_for_function("window.__CLUB_LISTO === true || window.__CLUB_ERROR", timeout=90000)

    if page.evaluate("window.__CLUB_ERROR"):
        print("FALLO CARGA:", page.evaluate("window.__CLUB_ERROR")[:800])
        sys.exit(1)

    informe = page.evaluate("window.__CLUB_INFORME")
    print("informe del render:", informe)
    log_txt = page.evaluate("document.getElementById('log').textContent")
    print("log del test:\n" + log_txt)

    os.makedirs("/tmp/club_shots", exist_ok=True)
    for k in page.evaluate("Object.keys(window.__TOMAS)"):
        data = page.evaluate(f"window.__TOMAS['{k}']")
        import base64
        with open(f"/tmp/club_shots/{k}.jpg", "wb") as f:
            f.write(base64.b64decode(data.split(",", 1)[1]))
    print("capturas: /tmp/club_shots/")

    print("pageerror/console.error:", len(errores))
    for e in errores[:5]:
        print("  ", e[:160])
    print("peticiones >=400:", len(peticiones_404))
    for s, u in peticiones_404[:8]:
        print("  ", s, u[-90:])
    browser.close()

httpd.shutdown()
print("HECHO")
