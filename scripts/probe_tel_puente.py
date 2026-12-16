"""probe_tel_puente.py — E2E del puente Telémetro (fase 284).

Sirve public/ por HTTP, abre game.html con localStorage pp_tel_endpoint
apuntando al Telémetro de pruebas (:3007, clave tel_w), deja arrancar el
juego y verifica que los eventos del embudo llegan de verdad al colector
(salud +delta) sin pageerrors y sin romper el arranque.
"""
import asyncio
import json
import urllib.request
from playwright.async_api import async_playwright

RAIZ = '/home/z/my-project/public'
TEL = 'http://localhost:3007'
W = 'tel_w'


def salud():
    req = urllib.request.Request(f'{TEL}/api/health',
                                 headers={'X-TEL-Clave': 'tel_r'})
    with urllib.request.urlopen(req, timeout=10) as r:
        return json.loads(r.read().decode())


async def main():
    antes = salud()
    print(f'health antes: {antes["eventos"]} eventos')
    server = asyncio.subprocess.create_subprocess_exec  # no usado; sirve python http.server
    import subprocess
    http = subprocess.Popen(
        ['python3', '-m', 'http.server', '3008', '--bind', '127.0.0.1'],
        cwd=RAIZ, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        async with async_playwright() as p:
            browser = await p.chromium.launch(headless=True)
            pg = await browser.new_page()
            errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.add_init_script(
                "localStorage.setItem('pp_tel_endpoint', '" + TEL + "');"
                "localStorage.setItem('pp_tel_clave', '" + W + "');")
            await pg.goto('http://127.0.0.1:3008/game.html',
                          wait_until='domcontentloaded')
            # espera al sello de versión vivo + arranque del menú
            await pg.wait_for_function(
                "() => window.__PP_VERSION && window.__PP_VERSION.includes('TEL')",
                timeout=30000)
            await pg.wait_for_timeout(13000)   # ≥1 ciclo de vaciado (10 s)
            print('__PP_VERSION =', await pg.evaluate('window.__PP_VERSION'))
            print('localStorage pp_tel_endpoint =', await pg.evaluate(
                "localStorage.getItem('pp_tel_endpoint')"))
            print('puente st.tel =', await pg.evaluate(
                "(window.__PP_TELE && window.__PP_TELE.st && "
                "JSON.stringify(window.__PP_TELE.st.tel)) || 'no-expuesto'"))
            # anillo de ev() durante el boot (¿emite el arranque en 2d?)
            print('ring boot =', await pg.evaluate(
                "JSON.stringify((window.__PP_TELE.st.ring || []).slice(0, 5))"))
            # disparo DIRECTO por el embudo: 2 eventos de prueba
            await pg.evaluate(
                "window.__PP_TELE.ev('probe_tel', {t: 1});"
                "window.__PP_TELE.ev('probe_tel', {t: 2});")
            print('cola tras disparo =', await pg.evaluate(
                "(window.__PP_TELE.st && window.__PP_TELE.st.tel)"
                " ? window.__PP_TELE.st.tel.cola.length : 'no-st'"))
            # fetch directo desde la página (¿puede el navegador POSTar?)
            print('fetch directo =', await pg.evaluate("""(async () => {
                try {
                    const r = await fetch('http://localhost:3007/eventos',
                        { method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ clave: 'tel_w', lote: [
                            { ts: Date.now(), sid: 'directo',
                              cat: 'ciclo', ev: 'probe_directo' } ] }) });
                    return r.status + ' ' + (await r.text()).slice(0, 120);
                } catch (e) { return 'ERR ' + e; }
            })()"""))
            await pg.wait_for_timeout(11500)   # otro ciclo de vaciado
            print('cola tras 2.º ciclo =', await pg.evaluate(
                "(window.__PP_TELE.st && window.__PP_TELE.st.tel)"
                " ? window.__PP_TELE.st.tel.cola.length : 'no-st'"))
            await browser.close()
        despues = salud()
        delta = despues['eventos'] - antes['eventos']
        print(f'health después: {despues["eventos"]} eventos (Δ{delta})')
        # ¿llegaron los probe_tel concretamente?
        req = urllib.request.Request(
            f'{TEL}/api/consulta?tipo=eventos&ev=probe_tel&dias=1',
            headers={'X-TEL-Clave': 'tel_r'})
        with urllib.request.urlopen(req, timeout=10) as r:
            llegaron = json.loads(r.read().decode())['resultado']
        total_probe = sum(f['valor'] for f in llegaron)
        print(f'probe_tel en el colector: {total_probe}')
        ok = total_probe >= 2 and not errs
        print('pageerrors:', errs or 'ninguno')
        print('✓ PUENTE TELÉMETRO EN VERDE' if ok else '✗ PUENTE FALLA')
        return 0 if ok else 1
    finally:
        http.terminate()


import sys
sys.exit(asyncio.run(main()) or 0)
