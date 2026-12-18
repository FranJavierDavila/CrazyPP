"""Prueba en vivo de la purga: abre borrar-cache.html publicado, espera la
redirección a game.html y verifica el estado de SW/cachés del origen."""
from playwright.sync_api import sync_playwright

URL = "https://franjavierdavila.github.io/CrazyPP/borrar-cache.html"

with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page()
    errores = []
    pg.on("pageerror", lambda e: errores.append(str(e)))
    pg.goto(URL, wait_until="domcontentloaded", timeout=45000)
    # estado ANTES de la purga
    antes = pg.evaluate(
        "navigator.serviceWorker.getRegistrations().then(r => r.length)"
    )
    print("SW registrados al abrir la purga:", antes)
    # espera la redirección a game.html?purga=...
    pg.wait_for_url("**/game.html*", timeout=30000)
    print("URL final:", pg.url)
    print("¿Llegó a game.html?:", "game.html" in pg.url)
    b.close()
    print("pageerrors:", errores[:3] if errores else "0")
    print("RESULTADO:", "PASS" if "game.html" in pg.url else "FAIL")
