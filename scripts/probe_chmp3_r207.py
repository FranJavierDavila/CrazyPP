#!/usr/bin/env python3
"""CHP3 · probe de la corrección de la PANTALLA NEGRA (fase 207,
v3.10.5-CHMP3 — informe del dueño tras probar la cartela en el visor):
  «elimina la pantalla negra y grande que está puesta debajo de los
   diseños de campeonato, un gran rectángulo que oscurece la imagen»
  1 · el VELO (plano 9.5×5.2 · 0x040914 · 72 % · RO 69) DESAPARECE:
      sin propiedad cc.veil, sin malla RO 69, sin plano 9.5×5.2 y sin
      material 0x040914 en TODO el grupo
  2 · los carteles SIGUEN vivos: arco, N=0, flecha izq. oculta / dcha. visible
  3 · la NAVEGACIÓN no lo re-crea (navega → sigue sin velo)
  4 · el VOLVER desmonta y la REAPERTURA nace ya sin velo (teardown limpio)
Salidas: scripts/probe_out/chmp3_*.png + resumen PASS/FAIL.
"""
import asyncio
import sys
import threading
import time
import functools
import http.server
import socketserver
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent      # el repo, sea donde sea
SAL = RAIZ / 'scripts' / 'probe_out'
SAL.mkdir(exist_ok=True)
PUERTO = 3022


def sirve():
    class Silencio(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    handler = functools.partial(Silencio,
                                directory=str(RAIZ / 'public'))
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(('127.0.0.1', PUERTO), handler) as httpd:
        httpd.serve_forever()


# rastreo del velo dentro del grupo: el RO 69 legítimo es SOLO el panel
# estilo casa (canvas 2.22×1.36, fase 212); el velo prohibido es 9.5×5.2 ·
# 0x040914 y el plano plano #002180 de la 210
RASTREO_VELO = """(cc) => {
  let veloRO69 = 0, planoGrande = 0, colorVelo = 0, panelRO69 = 0;
  cc.group.traverse((o) => {
    if (o.isMesh) {
      if (o.renderOrder === 69) {
        const p = o.geometry && o.geometry.parameters;
        const hex = o.material && o.material.color
          ? o.material.color.getHex() : -1;
        if (o.material.map && p && Math.abs(p.width - 2.22) < 0.01 &&
            Math.abs(p.height - 1.36) < 0.01) panelRO69++;
        else veloRO69++;
      }
      const p2 = o.geometry && o.geometry.parameters;
      if (p2 && p2.width === 9.5 && p2.height === 5.2) planoGrande++;
      const m = o.material;
      if (m && m.color && m.color.getHex && m.color.getHex() === 0x040914) {
        colorVelo++;
      }
      if (m && m.color && m.color.getHex && m.color.getHex() === 0x002180) {
        colorVelo++;
      }
    }
  });
  return { veilProp: cc.veil != null, veloRO69, planoGrande, colorVelo,
    panelRO69 };
}"""


async def main():
    hilo = threading.Thread(target=sirve, daemon=True)
    hilo.start()
    for _ in range(30):
        try:
            import socket as _s
            _s.create_connection(('127.0.0.1', PUERTO), 0.3).close()
            break
        except OSError:
            time.sleep(0.2)
    from playwright.async_api import async_playwright
    fallos = []

    def chk(ok, msg):
        print(('  ✓ ' if ok else '  ✗ ') + msg)
        if not ok:
            fallos.append(msg)

    async with async_playwright() as p:
        b = await p.chromium.launch(args=[
            '--enable-unsafe-swiftshader',
            '--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width': 1280, 'height': 800})
        errores = []
        pg.on('pageerror', lambda e: errores.append(str(e)[:220]))
        await pg.add_init_script("localStorage.setItem('pp_lang','es');")
        await pg.goto(f'http://127.0.0.1:{PUERTO}/game.html',
                      wait_until='domcontentloaded')
        await pg.wait_for_function(
            '() => window.__PP_GAME && window.__PP_VERSION', timeout=60000)
        await pg.wait_for_function(
            '() => window.__PP_GAME.champs && window.__PP_GAME.champs.list().length > 0',
            timeout=30000)
        await pg.wait_for_timeout(1500)   # manifiestos + estado de candados

        # ── 1 · APERTURA + el VELO AUSENTE (la corrección del dueño) ──
        r1 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          // watchdog de arranque en headless frío: limpiar si el boot llegó
          if (window.__PP_GAME) {
            document.querySelectorAll('#overlay > div').forEach((d) => d.remove());
          }
          g.menuOpen = true; g.menuPage = 'main';
          const ok = g.showChampCartela();
          const cc = g.champCartela;
          if (!ok || !cc) return { ok: false };
          const v = (%s)(cc);
          return { ok: true, ...v, n: cc.cards.length, N: cc.N,
            hijos: cc.group.children.length,
            btnL: cc.btns.L.mesh.visible, btnR: cc.btns.R.mesh.visible,
            menuEscondido: !g.menuGroup.visible };
        }""" % RASTREO_VELO)
        chk(bool(r1.get('ok')), 'showChampCartela abre la cartela')
        if not r1.get('ok'):
            print('  · r1 =', r1)
        if r1.get('ok'):
            chk(not r1['veilProp'] and r1['veloRO69'] == 0 and
                r1['planoGrande'] == 0 and r1['colorVelo'] == 0,
                'la PANTALLA NEGRA (velo 9.5×5.2 · 0x040914) sigue FUERA '
                '(el RO 69 legítimo es ya el PANEL estilo casa de fase 212)')
            chk(r1['n'] >= 2 and r1['hijos'] >= r1['n'],
                f'los carteles siguen vivos ({r1["n"]} cartas · '
                f'{r1["hijos"]} hijos en el grupo)')
            chk(r1['N'] == 0 and not r1['btnL'] and r1['btnR'],
                'N=0 con flecha izq. OCULTA y dcha. visible (extremos intactos)')
            chk(r1['menuEscondido'], 'el menú principal sigue escondido')
            await pg.wait_for_timeout(700)
            await pg.screenshot(path=str(SAL / 'chmp3_abierta_sin_velo.png'))

        # ── 2 · NAVEGAR no re-crea el velo ──
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g._chmpNavega(1, 0);
          for (let k = 0; k < 40; k++) g._updateChampCartela(1 / 60);
          return true;
        }""")
        await pg.wait_for_timeout(200)    # el snap dura 0.4 s (40 marcos de 1/60)
        r2 = await pg.evaluate("""() => {
          const cc = window.__PP_GAME.champCartela;
          return { N: cc.N, ...(%s)(cc) };
        }""" % RASTREO_VELO)
        chk(r2['N'] == 1 and not r2['veilProp'] and r2['veloRO69'] == 0 and
            r2['planoGrande'] == 0 and r2['colorVelo'] == 0,
            f'NAVEGACIÓN sin velo (N={r2["N"]} · la arena sigue a la vista)')

        # ── 3 · VOLVER desmonta + REAPERTURA nace ya sin velo ──
        r3 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const rayOriginal = g._chmpRay;
          g._chmpRay = () => ({ object: { userData: { chmpBtn: 'volver' } } });
          g._chmpPulsa(0);
          g._chmpRay = rayOriginal;
          const cerrada = !g.champCartela;
          const ok = g.showChampCartela();
          const cc = g.champCartela;
          const v = ok && cc ? (%s)(cc) : { veilProp: true };
          return { cerrada, ok, ...v };
        }""" % RASTREO_VELO)
        chk(r3['cerrada'],
            'el VOLVER desmonta la cartela (teardown sin cc.veil no rompe)')
        chk(r3['ok'] and not r3['veilProp'] and r3['veloRO69'] == 0 and
            r3['planoGrande'] == 0 and r3['colorVelo'] == 0,
            'REAPERTURA nace ya SIN velo (ningún rastro del rectángulo)')
        await pg.evaluate("() => { window.__PP_GAME.hideChampCartela(true); }")

        await b.close()

    chk(not errores, f"0 pageerrors ({len(errores)}: {errores[:2]})")
    print()
    if fallos:
        print(f"CHP3 PROBE: {len(fallos)} FALLO(S)")
        sys.exit(1)
    print('CHP3 PROBE: PASS (pantalla negra fuera, cartela conforme)')


if __name__ == '__main__':
    asyncio.run(main())
