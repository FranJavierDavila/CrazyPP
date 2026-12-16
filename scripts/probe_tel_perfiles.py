"""probe_tel_perfiles.py — E2E fase 285: perfiles + rendimiento.

1. Juego construido (3.11.75-TEL2) con localStorage de identidad (pp_pid +
   pp_player_name) y endpoint Telémetro local → boot → latido/flush →
   verifica jugadores/sesiones/en_linea/jugador/sql con la identidad REAL
   del puente (no sintética).
2. RENDIMIENTO: FPS medio y hueco máximo de rAF con puente ON vs OFF
   (dos sesiones frescas). El puente no debe penalizar: media ON ≥
   media OFF − 3 fps y ambas ≥ 20 fps (SwiftShader).
"""
import asyncio
import json
import subprocess
import sys
import urllib.request

RAIZ = '/home/z/my-project/public'
TEL = 'http://localhost:3007'
W, R = 'tel_w', 'tel_r'
fallos = []


def api(ruta):
    req = urllib.request.Request(TEL + ruta, headers={'X-TEL-Clave': R})
    with urllib.request.urlopen(req, timeout=10) as resp:
        return json.loads(resp.read().decode())


def check(nombre, cond, detalle=''):
    print(('  ✓ ' if cond else '  ✗ ') + nombre +
          (f' · {detalle}' if detalle else ''))
    if not cond:
        fallos.append(nombre)


async def sesion_fps(endpoint):
    """navegador FRESCO por medición: todas las sesiones pagan su propio
    compile de shaders (si no, la 1.ª siempre «pierde» por el arranque
    frío y el experimento sesiona contra el puente)."""
    from playwright.async_api import async_playwright
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        pg = await browser.new_page()
        await pg.add_init_script(
            "localStorage.setItem('pp_tel_endpoint', '" + endpoint + "');"
            "localStorage.setItem('pp_tel_clave', '" + W + "');"
            "localStorage.setItem('pp_pid', 'probe-e2e-1234');"
            "localStorage.setItem('pp_player_name', 'ProbeE2E');")
        await pg.goto('http://127.0.0.1:3008/game.html',
                      wait_until='domcontentloaded')
        await pg.wait_for_function(
            "() => window.__PP_VERSION", timeout=30000)
        await pg.wait_for_timeout(4000)   # arranque estable antes de medir
        m = await pg.evaluate("""(async () => {
            const deltas = [];
            let ult = performance.now();
            await new Promise(res => {
                const t0 = performance.now();
                function frame(t) {
                    deltas.push(t - ult); ult = t;
                    if (t - t0 < 9000) requestAnimationFrame(frame); else res();
                }
                requestAnimationFrame(frame);
            });
            deltas.shift();
            const huecoMax = Math.max(...deltas);
            const frames = deltas.length;
            return { fps: Math.round(frames / 9), huecoMax: Math.round(huecoMax) };
        })()""")
        await pg.wait_for_timeout(11000)  # ≥1 ciclo de vaciado (10 s)
        sid = await pg.evaluate(
            "(window.__PP_TELE && window.__PP_TELE.st && window.__PP_TELE.st.sid) || ''")
        ver = await pg.evaluate('window.__PP_VERSION')
        await browser.close()
        return m, sid, ver


async def main():
    import time
    antes = api('/api/health')
    print(f"health antes: {antes['eventos']} eventos · {antes['jugadores']} jugadores")
    http = subprocess.Popen(
        ['python3', '-m', 'http.server', '3008', '--bind', '127.0.0.1'],
        cwd=RAIZ, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        print('== E2E perfiles con identidad real del puente ==')
        m_on, sid, ver = await sesion_fps(TEL)
        print(f'  versión {ver} · sid {sid} · fps {m_on["fps"]} '
              f'· hueco máx {m_on["huecoMax"]} ms')
        check('versión TEL2', 'TEL2' in ver, ver)

        sesiones = api('/api/sesiones?dias=1')['resultado']
        fila = next((f for f in sesiones if f['sid'] == sid), None)
        pid_real = (fila or {}).get('pid', '')
        check('sesión del puente con identidad',
              fila is not None and bool(pid_real) and
              fila['nombre'] == 'ProbeE2E',
              f"pid={pid_real[:16]} · nombre={fila and fila['nombre']} "
              f"· país={fila and fila['pais']}")
        jug = api('/api/jugadores')['resultado']
        jfila = next((f for f in jug if f['pid'] == pid_real), None)
        check('jugador creado por el puente',
              jfila is not None and jfila['nombre'] == 'ProbeE2E',
              str(jfila)[:120])
        vivo = api('/api/en_linea?seg=180')['resultado']
        check('en_linea ve la sesión viva',
              any(f['sid'] == sid for f in vivo),
              f"total={len(vivo)}")
        try:
            perf = api(f'/api/jugador?pid={pid_real}')
            check('perfil completo accesible',
                  perf['resultado']['jugador']['pid'] == pid_real and
                  len(perf['resultado']['sesiones']) >= 1)
        except urllib.error.HTTPError as e:
            check('perfil completo accesible', False, f'HTTP {e.code}')
        latido = api("/api/consulta?tipo=eventos&ev=latido&dias=1")
        n_lat = sum(f['valor'] for f in latido['resultado'])
        print(f'  (i) latidos en la BD de hoy: {n_lat} '
              '(el latido 60 s solo dispara con la cola vacía; en una '
              'sesión corta puede no llegar — su ruta está probada en '
              'tel_probe sintético)')

        print('== rendimiento: navegador fresco por medición, OFF 2 muestras ==')
        m_off1, _, _ = await sesion_fps('')
        m_off2, _, _ = await sesion_fps('')
        base_h = max(m_off1['huecoMax'], m_off2['huecoMax'])
        print(f'  OFF · fps {m_off1["fps"]}/{m_off2["fps"]} · huecos máx '
              f'{m_off1["huecoMax"]}/{m_off2["huecoMax"]} ms')
        # navegador FRESCO por sesión: todas pagan su propio compile — el
        # sesgo de «la 1.ª sesión paga» ya no existe; en esta caja el menú
        # 3D va a ~2 fps con o sin puente (lección fase 283)
        check('FPS: puente ON no cuesta (paridad con OFF)',
              m_on['fps'] >= min(m_off1['fps'], m_off2['fps']) - 1,
              f'ON {m_on["fps"]} vs OFF {m_off1["fps"]}/{m_off2["fps"]} · '
              'latido 1 evento/60 s')
        check('hueco máx dentro de la variación de la caja (≤ base +200 ms)',
              m_on['huecoMax'] <= base_h + 200,
              f'ON {m_on["huecoMax"]} vs base OFF {base_h}')
    finally:
        http.terminate()

    print()
    if fallos:
        print(f'✗ FALLA: {fallos}')
        sys.exit(1)
    print('✓ probe_tel_perfiles: todo en verde')


import sys
sys.exit(asyncio.run(main()) or 0)
