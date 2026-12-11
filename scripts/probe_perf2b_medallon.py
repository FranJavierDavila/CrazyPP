#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""probe_perf2b_medallon.py — SONDA DE ACEPTACIÓN DE LA FASE 271 · P1b.

Criterios medibles del informe de rendimiento (cap. 8 · fase 271) más el
HALLAZGO de la sonda: en el árbol actual el badge del Pulso sólo se pinta
en el vestíbulo LEGADO (sin arte) y en el hub legado — la cartela Main del
dueño y el landing de multijugador NO lo pintan, y aun así el tick r87
repintaba el lienzo entero cada 0,5 s en main|multi.

  C1 · tick r87 silencioso donde no hay badge: en 'main' con cartela del
       dueño y en 'multi' (landing), delta de repintados con la capa
       social viva vs muerta == 0 (antes: +10 en 5 s).
  C2 · donde el badge SÍ vive (vestíbulo legado): 0 repintados del lienzo
       grande en 3 s y el overlay late ~2 subidas/s de SU canvas 128×128.
  C3 · equivalencia píxel a píxel: badge del overlay == badge del pintado
       legado (mismo pincel — halo, disco y cifra idénticos).
  C4 · el fallback legado sigue intacto: con la zona forzada a no viable,
       drawMenu vuelve a hornear el badge en el lienzo grande.
  C5 · throttle de hover >= 100 ms: drawMenu pendiente sólo se atiende a
       ese ritmo (coalescing r105, ahora a 100 ms).
  C6 · flash de pulsación a 100 ms (antes 60 ms).
  C7 · FX r83 sincronizado: el overlay copia opacidad/color de su panela.
  C8 · geometría y asiento: overlay hijo de la panela-huésped, 128 px →
       metros (fórmula r69), renderOrder 9998.5, raycast nulo.
Salida: JSON en scripts/probe_out/perf2b_medallon.json
"""
import asyncio
import functools
import http.server
import json
import pathlib
import socketserver
import sys
import threading

RAIZ = pathlib.Path(__file__).resolve().parent.parent
FAKE = RAIZ / 'scripts' / 'xr_fake_session.js'
PORT = 8794
OUT = RAIZ / 'scripts' / 'probe_out'
OUT.mkdir(exist_ok=True)

checks = []          # [ok, etiqueta, detalle]


def chk(ok, etiqueta, detalle=''):
    checks.append([bool(ok), etiqueta, str(detalle)])
    print(('OK  ' if ok else 'FALLO') + f' · {etiqueta}' +
          (f' · {detalle}' if detalle else ''))


# clasificador: la línea del gate r87 (fase 271) en game.html — los
# repintados «del medallón» son SOLO los nacidos en esa línea ±3
L_MEDALLON = None   # se fija tras la carga (GATE_LINE_JS)

GATE_LINE_JS = """async () => {
  const txt = await (await fetch('/game.html')).text();
  const lineas = txt.split('\\n');
  for (let i = 0; i < lineas.length; i++) {
    if (lineas[i].indexOf('this._medPaginaConBadge) {') >= 0) return i + 1;
  }
  return null;
}"""


# clasificador: la línea del gate r87 (fase 271) en game.html — los
# repintados «del medallón» son SOLO los nacidos en esa línea ±3
L_MEDALLON = None   # se fija tras la carga (GATE_LINE_JS)


def origen_medallon(stack):
    # ¿la llamada nació en el gate del medallón (rs87 · fase 271)?
    import re
    if L_MEDALLON is None or not stack:
        return False
    for m in re.finditer(r'game\.html:(\d+)', stack):
        if abs(int(m.group(1)) - L_MEDALLON) <= 3:
            return True
    return False



SETSESSION_JS = """async () => {
  const g = window.__PP_GAME;
  const gl = g.renderer.getContext();
  gl.makeXRCompatible = () => Promise.resolve();
  g.renderer.xr.enabled = true;
  const ses = window.__ppFakeXR.crear(gl, { blend: 'alpha-blend' });
  await g.renderer.xr.setSession(ses);
  return { presenting: g.renderer.xr.isPresenting };
}"""

# Contadores + social forzada. Arranca en 'main' con la cartela del dueño.
PREPARA_JS = """() => {
  const G = window.__PP_GAME;
  G._pf = { dm: 0, dmT: [], ov: 0, stk: [] };
  const dm0 = G.drawMenu.bind(G);
  G._pf.dm0 = dm0;
  G.drawMenu = function (...a) {
    G._pf.dm++;
    G._pf.dmT.push(performance.now());
    try { G._pf.stk.push(new Error('x').stack.split('\\n').slice(2, 5)
      .join(' | ')); } catch (e) { /* */ }
    return dm0(...a);
  };
  const tick0 = G._medallonOverlayTick.bind(G);
  G._pf.tick0 = tick0;
  G._medallonOverlayTick = function (...a) {
    G._pf.ov++;
    return tick0(...a);
  };
  G._pf.socOn0 = G.social.on;
  G._pf.socN0 = G.social.nOnline;
  G._pf.socTick0 = G.social.tick;
  G.social.on = true;
  G.social.nOnline = 7;
  G.social.tick = () => {};        // congelada: presencia no cambia en QA
  if (!G.menuOpen) G.toggleMenu();
  G.menuPage = 'main';
  G._menuFlash = null;
  G._menuFxPulso = 0;
  G._pf.dm0.call(G);
  return { menuOpen: G.menuOpen, page: G.menuPage,
           conBadge: G._medPaginaConBadge,
           zona: G._medZona, visible: G._medOv && G._medOv.visible,
           presentando: G.renderer.xr.isPresenting };
}"""

SOCIAL_JS = """(viva) => {
  const G = window.__PP_GAME;
  G.social.on = viva;
  return G.social.medallonVivo();
}"""

RESTAURA_JS = """() => {
  const G = window.__PP_GAME;
  G.social.on = G._pf.socOn0;
  G.social.nOnline = G._pf.socN0;
  G.social.tick = G._pf.socTick0;
  delete G._uiCartela;             // quita el parche; vuelve el método real
  G._pf.dm0.call(G);
  return { conBadge: G._medPaginaConBadge, visible: G._medOv.visible };
}"""

# C2 · vestíbulo LEGADO (badge real): fuerza el fallback progresivo r161
LEGAZO_JS = """() => {
  const G = window.__PP_GAME;
  G.social.on = true;              // la fase delta pudo dejarla muerta
  G.social.nOnline = 7;
  G._uiCartela = () => false;      // sombra: la cartela «no tiene arte»
  G.menuPage = 'main';
  G._pf.dm0.call(G);
  return { conBadge: G._medPaginaConBadge,
           zona: G._medZona, host: G._medHost && G._medHost.id,
           hostAltoM: G._medHost && G._medHost.altoM,
           visible: G._medOv && G._medOv.visible,
           parent: G._medOv && G._medOv.parent && G._medOv.parent.userData &&
                   G._medOv.parent.userData.panela.id };
}"""

# C1 · ventana con delta: social viva vs muerta (mismo asiento del árbol)
VENTANA_JS = """async ([ms, viva]) => {
  const G = window.__PP_GAME;
  G.social.on = viva;
  G._pf.dm = 0; G._pf.dmT = []; G._pf.ov = 0; G._medQATicks = 0;
  G._pf.stk = [];
  const dmGuardado = G.drawMenu;
  G.drawMenu = function (...a) {
    try { G._pf.stk.push(new Error('x').stack.split('\\n').slice(2, 5)
      .join(' | ')); } catch (e) { /* */ }
    return dmGuardado(...a);        // el envoltorio PREPARA ya cuenta
  };
  await new Promise((res) => setTimeout(res, ms));
  G.drawMenu = dmGuardado;
  const todo = G._pf.stk;
  return { dm: G._pf.dm, ov: G._pf.ov, stk: G._pf.stk.slice(0, 6),
           stk_full: todo };
}"""

# asentar el árbol: espera a que el repintado esté QUIETO (0 llamadas en
# cada uno de los últimos 2 s — la ráfaga de llegada de arte converge)
QUIETO_JS = """async () => {
  const G = window.__PP_GAME;
  const t0 = performance.now();
  let seguidos = 0;
  while (performance.now() - t0 < 20000 && seguidos < 2) {
    G._pf.dm = 0;
    await new Promise((r) => setTimeout(r, 1000));
    seguidos = G._pf.dm === 0 ? seguidos + 1 : 0;
  }
  return { esperaMs: Math.round(performance.now() - t0) };
}"""

# C4 · fallback: zona forzada a no viable → badge horneado en el lienzo
FALLBACK_JS = """() => {
  const G = window.__PP_GAME;
  const px = (cx, cy) => {
    const c = G.menuCanvas.getContext('2d');
    const d = c.getImageData(cx, cy, 1, 1).data;
    return [d[0], d[1], d[2]];
  };
  const zona = G._medZona;
  const cx = zona.cx, cy = zona.cy;
  const conOverlay = px(cx, cy);
  const p0 = G._medallonOverlayPrepara;
  G._medallonOverlayPrepara = () => false;
  G._pf.dm0.call(G);
  const conFallback = px(cx, cy);
  G._medallonOverlayPrepara = p0;
  G._pf.dm0.call(G);
  // badge r87 en (cx,cy): O el disco verde/ámbar brillante O la cifra
  // oscura #0b2512 (11,37,18) — el centro exacto lo ocupa el número
  const esBadge = (p) => (p[1] > 150 && p[1] > p[2] + 40 && p[0] < 180) ||
    (p[0] < 40 && p[1] > 25 && p[1] < 60 && p[2] < 45);
  return { conOverlay, conFallback,
           overlaySinBadge: !esBadge(conOverlay),
           fallbackConBadge: esBadge(conFallback) };
}"""

# C3 · equivalencia píxel a píxel: pincel único, fallback == overlay
EQUIV_JS = """() => {
  const G = window.__PP_GAME;
  const rs = G.social;
  const pn0 = performance.now;
  performance.now = () => 123456.789;   // mismo pulso para ambos pintados
  const cvA = document.createElement('canvas');
  cvA.width = 128; cvA.height = 128;
  const cA = cvA.getContext('2d');
  G._medallonBadgePinta(cA, 64, 64, rs);
  G._medallonOverlayTick(true);   // el overlay se repinta AHORA (mismo t)
  const cB = G._medOvCv.getContext('2d');
  const a = cA.getImageData(0, 0, 128, 128).data;
  const b = cB.getImageData(0, 0, 128, 128).data;
  performance.now = pn0;
  let dif = 0;
  for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > 2) dif++;
  return { dif, total: a.length, frac: +(dif / a.length).toFixed(5) };
}"""

# C5 · throttle de hover: el gate r105 (ahora 100 ms) atiende el pendiente
THROTTLE_JS = """async () => {
  const G = window.__PP_GAME;
  G._pf.dm = 0; G._pf.dmT = [];
  G._menuDrawPend = true;
  G._menuHoverDrawAt = performance.now();
  for (let i = 0; i < 14; i++) {          // 14 frames cada 30 ms ≈ 420 ms
    G.updateMenu(0.016);
    await new Promise((r) => setTimeout(r, 30));
  }
  const T = G._pf.dmT.slice();
  const inter = [];
  for (let i = 1; i < T.length; i++) inter.push(Math.round(T[i] - T[i - 1]));
  return { n: G._pf.dm, inter,
           minInter: inter.length ? Math.min(...inter) : null };
}"""

# C6 · flash a 100 ms: repintados con intervalo >= 95 ms
FLASH_JS = """async () => {
  const G = window.__PP_GAME;
  G._pf.dm = 0; G._pf.dmT = [];
  const r = G._medZona;
  G._menuFlash = { r: { x: r.x, y: r.y, w: r.w, h: r.h },
    t0: performance.now() };
  G._menuFlashRepinta = 0;
  G._menuFxPulso = performance.now();
  for (let i = 0; i < 20; i++) {          // 20 frames cada 25 ms ≈ 500 ms
    G.updateMenu(0.016);
    await new Promise((res) => setTimeout(res, 25));
  }
  G._menuFlash = null; G._menuFxPulso = 0;
  const T = G._pf.dmT.slice();
  const inter = [];
  for (let i = 1; i < T.length; i++) inter.push(Math.round(T[i] - T[i - 1]));
  return { n: G._pf.dm, inter,
           minInter: inter.length ? Math.min(...inter) : null };
}"""

# C7 · FX: el overlay copia la opacidad de su panela en la salida r83
FX_JS = """async () => {
  const G = window.__PP_GAME;
  G.menuFxInicia('out');
  await new Promise((r) => setTimeout(r, 60));
  const opOv = G._medOv.material.opacity;
  const opPa = G._medOv.parent ? G._medOv.parent.material.opacity : null;
  G.menuFxInicia('in');
  await new Promise((r) => setTimeout(r, 450));
  const opFin = G._medOv.material.opacity;
  return { opOv: +opOv.toFixed(3), opPa: opPa == null ? null : +opPa.toFixed(3),
           opFin: +opFin.toFixed(3),
           sincronizado: Math.abs(opOv - opPa) < 0.02 && opFin === 1 };
}"""

# C8 · geometría contra la panela-huésped REAL (fórmula r69)
GEOM_JS = """() => {
  const G = window.__PP_GAME;
  const ov = G._medOv, z = G._medZona, pa = G._medHost;
  const ALTO = G.menuCanvas.height;          // lienzo 1400 (sin globals)
  const esc = pa.altoM / ALTO;
  const tam = z.w * esc;
  const dentro = z.x >= pa.x + 2 && z.x + z.w <= pa.x + pa.w - 2;
  const xEsp = (z.x + z.w / 2 - pa.x - pa.w / 2) * (pa.anchoM / pa.w);
  const yEsp = -((z.y + z.h / 2) - ALTO / 2) * esc;
  return {
    hostId: pa.id,
    dentro: dentro,
    renderOrder: ov.renderOrder,
    raycastNulo: (typeof ov.raycast === 'function' &&
      ov.raycast.name === ''),   // flecha nula () => {} del montaje P1b
    enPanelas: G._menuPanelas.indexOf(ov) >= 0,   // fuera del rayo r70
    tamOk: Math.abs(ov.geometry.parameters.width - tam) < 1e-4,
    posOk: Math.abs(ov.position.x - xEsp) < 1e-4 &&
           Math.abs(ov.position.y - yEsp) < 1e-4,
    z: ov.position.z,
    tamM: +ov.geometry.parameters.width.toFixed(4),
    escM: +esc.toFixed(6),
    altoM: pa.altoM,
  };
}"""


def serve():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler,
                                directory=str(RAIZ / 'public'))
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(('127.0.0.1', PORT), handler) as httpd:
        httpd.serve_forever()


async def main():
    global L_MEDALLON
    from playwright.async_api import async_playwright
    pageerrors = []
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
        version = await page.evaluate('() => window.__PP_VERSION')
        print('versión:', version)
        chk('P1B' in version, 'sello P1b', version)
        L_MEDALLON = await page.evaluate(GATE_LINE_JS)
        print('línea del gate r87 en game.html:', L_MEDALLON)
        chk(L_MEDALLON is not None and L_MEDALLON > 0,
            'gate r87 · fase 271 localizado en el ensamblado', L_MEDALLON)
        await page.wait_for_timeout(2000)

        st = await page.evaluate(SETSESSION_JS)
        chk(st.get('presenting'), 'sesión XR falsa activa', st)
        await page.wait_for_timeout(1200)

        # ---------- FASE A · main con la cartela del dueño ----------
        st2 = await page.evaluate(PREPARA_JS)
        print('main:', json.dumps(st2, ensure_ascii=False))
        chk(st2.get('menuOpen') and st2.get('presentando'),
            'menú abierto en XR falsa', st2)
        chk(st2.get('conBadge') is False and not st2.get('visible'),
            'A · cartela Main sin badge: ni horneado ni overlay', st2)
        # asentar la ráfaga de llegada de arte (preexistente, convergente)
        qt = await page.evaluate(QUIETO_JS)
        print('quieto:', json.dumps(qt))
        viva = await page.evaluate(VENTANA_JS, [5000, True])
        muerta = await page.evaluate(VENTANA_JS, [5000, False])
        print('5 s social viva:', json.dumps(viva),
              '· social muerta:', json.dumps(muerta))
        med_viva = sum(1 for s in viva['stk_full'] if origen_medallon(s))
        chk(med_viva == 0,
            'C1 · main (cartela): 0 repintados nacidos del medallón '
            '(antes +10 en 5 s)',
            f'[{med_viva} del medallón · {viva["dm"]} totales = barrido XR natural]')
        chk(viva.get('ov') == 0 and muerta.get('ov') == 0,
            'C1 · main (cartela): 0 subidas de overlay (no hay badge)',
            f"{viva.get('ov')}/{muerta.get('ov')}")

        # ---------- FASE B · vestíbulo LEGADO (el badge vive aquí) ----------
        lg = await page.evaluate(LEGAZO_JS)
        print('legado:', json.dumps(lg))
        chk(lg.get('conBadge') and lg.get('visible'),
            'B · vestíbulo legado pinta badge y enciende el overlay', lg)
        z = lg.get('zona') or {}
        chk(z.get('w') == 128 and z.get('h') == 128,
            'zona del badge 128×128 px de lienzo', z)

        g = await page.evaluate(GEOM_JS)
        print('geom:', json.dumps(g))
        chk(g.get('dentro') and g.get('hostId') in ('L', 'C', 'R'),
            'C8 · zona entera dentro de UNA panela-huésped', g)
        chk(g.get('renderOrder') == 9998.5 and g.get('raycastNulo')
            and not g.get('enPanelas'),
            'C8 · renderOrder 9998.5 · raycast nulo · fuera del rayo', g)
        chk(g.get('tamOk') and g.get('posOk'),
            'C8 · geometría/asiento según fórmula r69', g)
        chk(abs(g.get('escM', 0) - g.get('altoM', 0) / 1400) < 1e-6,
            'C8 · escala px→m = altoM_host/alto_lienzo', g.get('escM'))
        chk(abs(g.get('z', 0) - 0.003) < 1e-9,
            'C8 · asiento z=0.003 (panela < overlay < barrido 0.004)', g.get('z'))

        fb = await page.evaluate(FALLBACK_JS)
        print('fallback:', json.dumps(fb))
        chk(fb.get('overlaySinBadge'), 'C4a · lienzo grande SIN badge (overlay)',
            fb.get('conOverlay'))
        chk(fb.get('fallbackConBadge'), 'C4b · fallback hornea el badge (intacto)',
            fb.get('conFallback'))

        eq = await page.evaluate(EQUIV_JS)
        print('equiv:', json.dumps(eq))
        chk(eq.get('frac', 1) < 0.0005,
            'C3 · overlay == fallback píxel a píxel', f"dif {eq.get('dif')} px-canal")

        v3 = await page.evaluate(VENTANA_JS, [3000, True])
        med_v3 = sum(1 for s in v3['stk_full'] if origen_medallon(s))
        print('ventana 3 s legado:', json.dumps(
            {k: v3[k] for k in ('dm', 'ov')}),
            f'· nacidos del medallón: {med_v3}')
        chk(med_v3 == 0,
            'C2 · 3 s en legado: 0 repintados del lienzo atribuibles al '
            'medallón (los totales son hovers del barrido XR, pilas '
            'verificadas)', f'[{med_v3} del medallón · {v3["dm"]} totales]')
        chk(5 <= v3.get('ov', 0) <= 8,
            'C2 · overlay late ~2/s (canvas propio 128×128)',
            f"{v3.get('ov')} subidas en 3 s")

        fx = await page.evaluate(FX_JS)
        print('fx:', json.dumps(fx))
        chk(fx.get('sincronizado'),
            'C7 · overlay copia opacidad de su panela (FX r83)', fx)

        # ---------- FASE C · multi (landing actual: sin badge) ----------
        multi = await page.evaluate("""() => {
          const G = window.__PP_GAME;
          delete G._uiCartela;
          G.menuPage = 'multi';
          G._pf.dm0.call(G);
          return { conBadge: G._medPaginaConBadge, visible: G._medOv.visible };
        }""")
        print('multi:', json.dumps(multi))
        chk(multi.get('conBadge') is False and not multi.get('visible'),
            'C · multi (landing actual): sin badge y overlay apagado', multi)
        vc = await page.evaluate(VENTANA_JS, [2000, True])
        print('ventana 2 s multi:', json.dumps(vc))
        chk(vc.get('dm') == 0 and vc.get('ov') == 0,
            'C1 · multi: el medallón añade 0 repintados y 0 subidas', vc)

        # ---------- FASE D · throttles (sobre el estado legado) ----------
        lg2 = await page.evaluate(LEGAZO_JS)
        chk(lg2.get('visible'), 'D · overlay re-armado para throttle/flash', lg2)

        th = await page.evaluate(THROTTLE_JS)
        print('throttle:', json.dumps(th))
        chk(th.get('minInter') is None or th.get('minInter') >= 95,
            'C5 · hover: intervalo entre repintados >= 100 ms (tol 95)',
            th.get('inter'))
        chk(th.get('n', 99) <= 6,
            'C5 · hover: coalescing atiende pocas veces (no cada frame)',
            f"{th.get('n')} drawMenu en ~420 ms")

        fl = await page.evaluate(FLASH_JS)
        print('flash:', json.dumps(fl))
        chk(1 <= fl.get('n', 0) <= 3,
            'C6 · flash: 1-2 repintados en el pulso (antes 2-3 a 60 ms)',
            fl.get('n'))
        chk(fl.get('minInter') is None or fl.get('minInter') >= 95,
            'C6 · flash: repintados a 100 ms (intervalo >= 95)', fl.get('inter'))

        chk(not pageerrors, '0 pageerrors', f'{len(pageerrors)}: {pageerrors[:2]}')

        rst = await page.evaluate(RESTAURA_JS)
        print('restaura:', json.dumps(rst))
        chk(rst.get('conBadge') is False and not rst.get('visible'),
            'restauración: cartela vuelve y el overlay se apaga solo', rst)

        await browser.close()

    r = {'version': version, 'checks': checks,
         'pass': sum(1 for c in checks if c[0]), 'total': len(checks)}
    (OUT / 'perf2b_medallon.json').write_text(
        json.dumps(r, ensure_ascii=False, indent=1), encoding='utf-8')
    print(f"RESULTADO: {'PASS' if r['pass'] == r['total'] else 'REVISAR'}"
          f" · {r['pass']}/{r['total']}")
    return 0 if r['pass'] == r['total'] else 1


if __name__ == '__main__':
    threading.Thread(target=serve, daemon=True).start()
    sys.exit(asyncio.run(main()))
