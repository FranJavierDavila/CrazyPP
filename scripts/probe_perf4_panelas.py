#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""probe_perf4_panelas.py — QA de la SUBIDA SELECTIVA DE PANELAS (fase 273 · P4).

Método de verdad (ATÓMICO): cada caso corre en UN solo evaluate — cero los
contadores, ejecuta la acción (drawMenu etiquetado), lee subidas, copia los
canvas de panela a clones, fuerza _menuTexSube() completo (referencia
absoluta: re-copia desde el lienzo virtual) y compara byte a byte DENTRO del
mismo bloque JS. El bucle rAF no puede intercalar nada → cualquier píxel
distinto = la zona etiquetada dejó panelas caducadas = FAIL.

Las subidas se cuentan con el parche GL del patrón P3 (texImage2D/
texSubImage2D cuyo origen es el canvas de cada panela) — robusto entre
versiones de three (needsUpdate es propiedad por INSTANCIA).

Escenarios (main-cartela monta L+C; R sin montar en main):
  T1  drawMenu() sin zona (referencia)      → L+C completas, paridad
  T2  drawMenu(rect en C)                   → sólo C
  T3  drawMenu(rect en L)                   → sólo L
  T4  drawMenu(rect en R, sin montar)       → 0 subidas
  T5  unión L+C                             → L y C
  T6  vestíbulo legado (rama NO autorizada) → guarda: todo el arco sube
  T7  flash F177 vivo                       → guarda: todo el arco sube
  T9  barrido natural del rayo (hover real) → eventos selectivos + paridad

Salida: RESULTADO · JSON en scripts/probe_out/perf4_panelas.json
"""
import asyncio
import functools
import http.server
import json
import pathlib
import socketserver
import threading

RAIZ = pathlib.Path(__file__).resolve().parent.parent
FAKE = RAIZ / 'scripts' / 'xr_fake_session.js'
PORT = 8796
OUT = RAIZ / 'scripts' / 'probe_out'
OUT.mkdir(exist_ok=True)

SETSESSION_JS = """async () => {
  try {
    const g = window.__PP_GAME;
    const gl = g.renderer.getContext();
    gl.makeXRCompatible = () => Promise.resolve();
    g.renderer.xr.enabled = true;
    const ses = window.__ppFakeXR.crear(gl, { blend: 'alpha-blend' });
    window.__ppXRSession = ses;
    await g.renderer.xr.setSession(ses);
    return { presenting: g.renderer.xr.isPresenting };
  } catch (e) { return { error: String(e.message || e) }; }
}"""

# parche de conteo por panela al nivel EXACTO donde P4 decide: el
# c2.drawImage de _menuTexSube (sincrónico dentro de drawMenu). El contexto
# 2d de cada canvas es el mismo objeto en cada getContext → parchearlo una
# vez cubre remontajes. (El parche GL del patrón P3 no vale aquí: la subida
# GL ocurre en el render siguiente, FUERA del bloque atómico.)
INSTR_JS = """() => {
  const G = window.__PP_GAME;
  window.__pf4 = { n: { L: 0, C: 0, R: 0 }, instalado: false };
  if (!window.__pf4.instalado) {
    for (const id of ['L', 'C', 'R']) {
      const mesh = G._menuPanelaDe[id];
      if (!mesh) continue;
      const c2 = mesh.userData.cv.getContext('2d');
      const orig = c2.drawImage.bind(c2);
      Object.defineProperty(c2, 'drawImage', {
        value: (...a) => { window.__pf4.n[id]++; return orig(...a); },
        writable: true, configurable: true,
      });
    }
    window.__pf4.instalado = true;
  }
  return true;
}"""

# CASO ATÓMICO: cero → acción → cuenta → snapshot → reblit → snapshot → diff
ATOMO_JS = """(accionSrc) => {
  const G = window.__PP_GAME;
  const accion = new Function('return (' + accionSrc + ')')();
  window.__pf4.n = { L: 0, C: 0, R: 0 };
  const out = { aut: null, sub: null, dif: [], ids: [] };
  out.aut = accion();
  out.sub = { L: window.__pf4.n.L, C: window.__pf4.n.C, R: window.__pf4.n.R };
  const snap = () => {
    const sigs = {};
    for (const mesh of G._menuPanelas) {
      const pa = mesh.userData.panela;
      const cv = mesh.userData.cv;
      let cl = G._pf4.clones[pa.id];
      if (!cl) {
        cl = document.createElement('canvas');
        cl.width = pa.w; cl.height = G.menuCanvas.height;
        G._pf4.clones[pa.id] = cl;
      }
      const cc = cl.getContext('2d');
      cc.setTransform(1, 0, 0, 1, 0, 0);
      cc.clearRect(0, 0, pa.w, cv.height);
      cc.drawImage(cv, 0, 0);
      const im = cc.getImageData(0, 0, pa.w, cv.height).data;
      let h = 0 >>> 0;
      for (let i = 0; i < im.length; i += 4) {
        h = (h * 16777619 >>> 0) ^ (im[i] + im[i + 1] * 3 + im[i + 2] * 7);
        h = h >>> 0;
      }
      sigs[pa.id] = '' + h;
    }
    return sigs;
  };
  G._pf4 = G._pf4 || {};
  G._pf4.clones = {};
  const a1 = snap();
  G._menuTexSube();            // referencia absoluta (reblit completo)
  const a2 = snap();
  out.ids = Object.keys(a1);
  out.dif = Object.keys(a1).filter((k) => a1[k] !== a2[k]);
  if (Object.keys(a1).length !== Object.keys(a2).length) out.dif.push('estructura');
  return out;
}"""

CLONES_RESET = "() => { const G = window.__PP_GAME; G._pf4 = G._pf4 || {}; G._pf4.clones = {}; return true; }"


def serve():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler,
                                directory=str(RAIZ / 'public'))
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(('127.0.0.1', PORT), handler) as httpd:
        httpd.serve_forever()


ACC_MAIN = """() => {
  const G = window.__PP_GAME;
  G.menuPage = 'main';
  G.drawMenu(ZONA);
  return G._menuZonaAutorizada;
}"""


async def main():
    from playwright.async_api import async_playwright
    pageerrors = []
    resultados = []
    async with async_playwright() as p:
        browser = await p.chromium.launch(args=[
            '--enable-unsafe-swiftshader',
            '--autoplay-policy=no-user-gesture-required',
        ])
        page = await browser.new_page(viewport={'width': 1280, 'height': 800})
        page.on('pageerror', lambda e: pageerrors.append(str(e)))
        await page.add_init_script(FAKE.read_text(encoding='utf-8'))
        await page.goto(f'http://127.0.0.1:{PORT}/game.html',
                        wait_until='domcontentloaded', timeout=60000)
        await page.wait_for_function(
            '() => window.__PP_GAME && window.__PP_VERSION', timeout=60000)
        ver = await page.evaluate('() => window.__PP_VERSION')
        print('versión:', ver)
        await page.wait_for_timeout(1500)

        st = await page.evaluate(SETSESSION_JS)
        print('setSession:', st)
        await page.evaluate("""() => {
          const G = window.__PP_GAME;
          if (!G.menuOpen) G.toggleMenu();
          G.menuPage = 'main';
          G.drawMenu();
        }""")
        await page.wait_for_timeout(3000)   # arte de la cartela en caché
        print('instrumentación:', await page.evaluate(INSTR_JS))

        async def caso(nombre, zona):
            """Caso atómico: drawMenu(zona) sobre la cartela Main."""
            src = ACC_MAIN.replace('ZONA', json.dumps(zona))
            r = await page.evaluate(ATOMO_JS, src)
            resultados.append({'caso': nombre, **r})
            print(f"  {nombre}: aut={r['aut']} subidas L{r['sub']['L']} "
                  f"C{r['sub']['C']} R{r['sub']['R']} "
                  f"(total {sum(r['sub'].values())}) dif={r['dif'] or '0 px'}")
            return r

        # T1 · drawMenu() sin zona → referencia completa (L+C), paridad
        r1 = await caso('T1 full', None)
        # T2 · zona en la panela C (x 1200..1500)
        r2 = await caso('T2 zona C', {'x': 1200, 'y': 400, 'w': 300, 'h': 90})
        # T3 · zona en la panela L (x 200..500)
        r3 = await caso('T3 zona L', {'x': 200, 'y': 400, 'w': 300, 'h': 90})
        # T4 · zona en la panela R (sin montar en main-cartela)
        r4 = await caso('T4 zona R sin montar', {'x': 2900, 'y': 400, 'w': 300, 'h': 90})
        # T5 · unión L+C (cruza la frontera 948)
        r5 = await caso('T5 L+C', {'x': 800, 'y': 500, 'w': 400, 'h': 120})

        # T6 · vestíbulo legado (rama NO autorizada): guarda — cuenta sola
        r6 = await page.evaluate(ATOMO_JS, """() => {
          const G = window.__PP_GAME;
          G._uiCartela = () => false;      // fallback progresivo r161
          G.menuPage = 'main';
          G.drawMenu({ x: 1200, y: 400, w: 300, h: 90 });
          const aut = G._menuZonaAutorizada;
          delete G._uiCartela;             // restaura el método real
          return aut;
        }""")
        resultados.append({'caso': 'T6 vestíbulo', **r6})
        print(f"  T6 vestíbulo: aut={r6['aut']} subidas L{r6['sub']['L']} "
              f"C{r6['sub']['C']} R{r6['sub']['R']} "
              f"(total {sum(r6['sub'].values())}) — guarda")

        # T7 · flash F177 vivo: guarda — cuenta sola (sin paridad: el velo
        # del flash se hornea en el lienzo y duplicaría la comparación)
        r7 = await page.evaluate(ATOMO_JS, """() => {
          const G = window.__PP_GAME;
          G.menuPage = 'main';
          G._menuFlash = { r: { x: 1200, y: 400, w: 300, h: 90 },
            t0: performance.now() };
          G.drawMenu({ x: 1200, y: 400, w: 300, h: 90 });
          const aut = G._menuZonaAutorizada;
          G._menuFlash = null;
          return aut;
        }""")
        resultados.append({'caso': 'T7 flash', **r7})
        print(f"  T7 flash: aut={r7['aut']} subidas L{r7['sub']['L']} "
              f"C{r7['sub']['C']} R{r7['sub']['R']} — guarda")
        await page.evaluate("""() => { const G = window.__PP_GAME;
          G.menuPage = 'main'; G.drawMenu(); }""")

        # T9 · barrido natural del rayo (código real de hover r105 + P4)
        await page.evaluate(CLONES_RESET)
        await page.evaluate("""() => {
          const G = window.__PP_GAME;
          G.menuPage = 'main';
          G.drawMenu();
          G._pf4.evtSel = 0; G._pf4.evtTot = 0;
          G._pf4.last = { L: 0, C: 0, R: 0 };
        }""")
        evt = {}
        for _ in range(35):
            await page.wait_for_timeout(200)
            evt = await page.evaluate("""() => {
              const G = window.__PP_GAME;
              const c = { L: window.__pf4.n.L, C: window.__pf4.n.C,
                          R: window.__pf4.n.R };
              const tot = (c.L - G._pf4.last.L) + (c.C - G._pf4.last.C)
                        + (c.R - G._pf4.last.R);
              if (tot > 0) {
                G._pf4.evtTot++;
                if (tot < 3) G._pf4.evtSel++;
              }
              G._pf4.last = c;
              return { evtSel: G._pf4.evtSel, evtTot: G._pf4.evtTot };
            }""")
        print('  T9 barrido natural:', json.dumps(evt))
        par9 = await page.evaluate(ATOMO_JS, """() => {
          const G = window.__PP_GAME;
          G.drawMenu();
          return G._menuZonaAutorizada;
        }""")
        resultados.append({'caso': 'T9 barrido', **evt, **par9})
        print('  T9 paridad final:', par9['dif'] or '0 px')

        res = {
            'version': ver, 'casos': resultados,
            'barrido': evt, 'pageerrors': pageerrors[:3],
        }
        (OUT / 'perf4_panelas.json').write_text(
            json.dumps(res, ensure_ascii=False, indent=1), encoding='utf-8')

        # veredictos (main-cartela monta L+C; R queda SIN montar en main)
        fallos = []
        byname = {r['caso']: r for r in resultados}
        for nombre in ('T1 full', 'T2 zona C', 'T3 zona L',
                       'T4 zona R sin montar', 'T5 L+C', 'T9 barrido'):
            r = byname.get(nombre)
            if not r:
                fallos.append(nombre + ': ausente'); continue
            if r.get('dif'):
                fallos.append(nombre + ': píxeles caducados ' + str(r['dif']))
        if r1 and sum(r1['sub'].values()) < 2:
            fallos.append('T1: la referencia no subió el arco montado (L+C)')
        if r2:
            if r2['sub']['L'] != 0 or r2['sub']['C'] < 1:
                fallos.append(f"T2: esperaba sólo C, hubo {r2['sub']}")
        if r3:
            if r3['sub']['C'] != 0 or r3['sub']['L'] < 1:
                fallos.append(f"T3: esperaba sólo L, hubo {r3['sub']}")
        if r4:
            if r4['sub']['L'] != 0 or r4['sub']['C'] != 0:
                fallos.append(f"T4: R sin montar — esperaba 0 subidas, hubo {r4['sub']}")
        if r5:
            if r5['sub']['L'] < 1 or r5['sub']['C'] < 1:
                fallos.append(f"T5: esperaba L+C, hubo {r5['sub']}")
        if r6:
            if r6['aut'] is not False or r6['sub']['L'] < 1 or r6['sub']['C'] < 1:
                fallos.append('T6: la guarda del vestíbulo falló '
                              f"(aut={r6['aut']} sub={r6['sub']})")
        if r7:
            if r7['sub']['L'] != r7['sub']['C'] or r7['sub']['L'] < 1:
                fallos.append('T7: la guarda del flash no subió el arco '
                              f"completo ({r7['sub']})")
        if pageerrors:
            fallos.append('pageerrors: ' + str(pageerrors[:2]))

        print('pageerrors:', len(pageerrors), pageerrors[:2])
        print('RESULTADO:', 'PASS' if not fallos else 'REVISAR · '
              + ' · '.join(fallos))
        await browser.close()


if __name__ == '__main__':
    threading.Thread(target=serve, daemon=True).start()
    asyncio.run(main())
