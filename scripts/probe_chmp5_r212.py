#!/usr/bin/env python3
"""CHP5 · probe de la fase 212 (v3.10.11-CHMP5) — ajustes de la cartela de
campeonatos sobre la CAPTURA del dueño (selección 2D 1665×1027 pegada en el
chat): «el fondo será el mismo que usamos en el resto de cartelas, el azul
oscuro con el perímetro con un trazo azul más claro… todos los carteles de
los diferentes campeonatos deben encajar visualmente dentro de la cartela…
el segundo nivel estará a un 60 % de opacidad, el 3 nivel a 30 % y el 4
nivel a 0 %… respeta las proporciones de la captura».
  1 · PANEL estilo CASA (drawArcanoPanel): cristal azul oscuro degradado +
      trazo perimetral azul claro + ligera transparencia (map de canvas,
      SIN color plano #002180) · 2.22×1.36 a z −0.4 · RO 69 · sin velo
  2 · OPACIDAD POR PROFUNDIDAD: 1 / 0.6 / 0.3 / 0 (sólo TRES niveles)
  3 · COMPRESIÓN TANGENCIAL: nivel 1 a x ±0.561 · saturación x ±0.885 ·
      TODO lo visible DENTRO del panel (|x|+halfw ≤ panel/2)
  4 · composición de la captura: cinta 0.93×0.159 a y +0.585 · título
      1.05×0.144 a y −0.592 · flechas 0.132×0.204 a x ±1.002 · Volver
      MÁS GRANDE 0.34 a (−0.90, +0.56) · Jugar a −0.345
  5 · ORDEN del carrusel: el ÍNDICE VIVO de ChampLoader manda (fase 218 ·
      el guard del catálogo sustituye a la lista fija de 5: championships.json
      hoy lista locura · magia · oeste · estacion_orbital — el zombi de
      halloween sólo se prueba SI está en el índice)
Salidas: scripts/probe_out/chmp5_*.png + resumen PASS/FAIL.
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
PUERTO = 3023


def sirve():
    class Silencio(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    handler = functools.partial(Silencio,
                                directory=str(RAIZ / 'public'))
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(('127.0.0.1', PUERTO), handler) as httpd:
        httpd.serve_forever()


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

        # fase 218 · GUARD DEL CATÁLOGO: el índice vivo de ChampLoader manda
        # (championships.json — hoy 4 campeonatos SIN halloween; la sonda
        # original nació con 5). Lo halloween-specific se prueba SÓLO si el
        # zombi está en el índice.
        cat = await pg.evaluate(
            """() => window.__PP_GAME.champs.list().map((x) => x.id)""")
        hay_zombi = 'halloween' in cat
        print(f'  · catálogo vivo: {cat} (zombi: {hay_zombi})')

        # ── 1 · APERTURA: panel estilo casa + composición de la captura ──
        r1 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          // el watchdog de arranque (15 s) puede dispararse en headless frío
          // aunque el juego termine bien: limpiamos SOLO si __PP_GAME existe
          if (window.__PP_GAME) {
            document.querySelectorAll('#overlay > div').forEach((d) => d.remove());
          }
          g.menuOpen = true; g.menuPage = 'main';
          const ok = g.showChampCartela();
          const cc = g.champCartela;
          if (!ok || !cc) return { ok: false };
          let panel = null, velo = 0, plano002180 = 0;
          cc.group.traverse((o) => {
            if (o.isMesh && o.renderOrder === 69) {
              const p = o.geometry.parameters;
              const hex = o.material.color ? o.material.color.getHex() : -1;
              if (o.material.map && Math.abs(p.width - 2.22) < 0.005 &&
                  Math.abs(p.height - 1.36) < 0.005 &&
                  Math.abs(o.position.z - (-0.4)) < 0.005 &&
                  o.material.transparent) panel = o;
              else if (hex === 0x002180) plano002180++;
              else velo++;
            }
            if (o.isMesh) {
              const p2 = o.geometry.parameters;
              if (p2.width === 9.5 && p2.height === 5.2) velo++;
              if (o.material.color && o.material.color.getHex() === 0x040914) {
                velo++;
              }
            }
          });
          const ci = cc.cinta.geometry.parameters;
          const no = cc.nombre.geometry.parameters;
          const vl = cc.btns.volver.mesh;
          const L = cc.btns.L.mesh, R = cc.btns.R.mesh;
          const C = g.constructor.CHMP;
          const ops = cc.cards.map((c) => +c.children[0].material.opacity.toFixed(3));
          const vis = cc.cards.map((c) => !!c.visible);
          const xs = cc.cards.map((c) => +c.position.x.toFixed(3));
          const ss = cc.cards.map((c) => +c.scale.x.toFixed(2));
          const dentro = cc.cards.every((c, i) => {
            if (!c.visible) return true;
            const hw = 0.3675 * c.scale.x * Math.cos(c.rotation.y);
            return Math.abs(c.position.x) + hw <= C.panel.w / 2 + 1e-6;
          });
          return { ok: true, panel: !!panel, panelTrans: panel ?
            !!panel.material.transparent : false, velo, plano002180,
            ids: cc.lista.map((x) => x.id),
            labels: cc.lista.map((x) => x.label),
            locks: cc.lista.map((x) => !!x.locked),
            n: cc.cards.length, N: cc.N, ops, vis, xs, ss, dentro,
            cintaW: +ci.width.toFixed(3), cintaH: +ci.height.toFixed(3),
            cintaY: +cc.cinta.position.y.toFixed(3),
            nomW: +no.width.toFixed(3), nomH: +no.height.toFixed(3),
            nomY: +cc.nombre.position.y.toFixed(3),
            volX: +vl.position.x.toFixed(3), volY: +vl.position.y.toFixed(3),
            volW: +vl.geometry.parameters.width.toFixed(3),
            Lx: +L.position.x.toFixed(3), Rx: +R.position.x.toFixed(3),
            Lvis: L.visible, Rvis: R.visible,
            flW: +R.geometry.parameters.width.toFixed(3),
            flH: +R.geometry.parameters.height.toFixed(3),
            playY: C.btnPlay.y };
        }""")
        chk(bool(r1.get('ok')), 'showChampCartela abre la cartela')
        if not r1.get('ok'):
            print('  · r1 =', r1)
        if r1.get('ok'):
            chk(r1['panel'] and r1['panelTrans'] and r1['velo'] == 0 and
                r1['plano002180'] == 0,
                'PANEL estilo casa: canvas azul oscuro + trazo claro + '
                'transparencia · 2.22×1.36 a z −0.4 · RO 69 único '
                '(ni plano #002180 ni velo negro)')
            chk(r1['dentro'],
                'TODO lo visible ENCAJA dentro de la cartela '
                '(|x|+semiancho ≤ panel/2)')
            chk(r1['ids'] == cat,
                f'orden del carrusel {r1["ids"]} = índice ChampLoader')
            chk(r1['n'] == len(cat),
                f'{len(cat)} cartas en el carrusel ({r1["n"]})')
            opsEsperados = [1.0, 0.6, 0.3] + [0.0] * (len(cat) - 3)
            visEsperados = [True, True, True] + [False] * (len(cat) - 3)
            chk(r1['ops'] == opsEsperados and r1['vis'] == visEsperados,
                f'OPACIDAD POR PROFUNDIDAD {r1["ops"]} · visibles {r1["vis"]} '
                '(sólo TRES niveles: 100/60/30 %)')
            chk(abs(r1['xs'][1] - 0.561) < 0.01 and
                abs(r1['xs'][2] - 0.812) < 0.01,
                f'COMPRESIÓN TANGENCIAL: nivel 1 a x {r1["xs"][1]} (captura) '
                f'· nivel 2 a x {r1["xs"][2]} (satura dentro)')
            ssEsperados = [1.0, 0.8, 0.6] + [0.5] * (len(cat) - 3)
            chk(r1['ss'] == ssEsperados,
                f'ESCALÓN DE ESCALA 0.2: {r1["ss"]} (captura: laterales 0.8)')
            chk(r1['cintaW'] == 0.93 and r1['cintaH'] == 0.159 and
                r1['cintaY'] == 0.585,
                f'cinta {r1["cintaW"]}×{r1["cintaH"]} a y {r1["cintaY"]} (captura)')
            chk(r1['nomW'] == 1.05 and abs(r1['nomH'] - 0.144) < 0.002 and
                r1['nomY'] == -0.592,
                f'título {r1["nomW"]}×{r1["nomH"]} a y {r1["nomY"]} '
                '(besa el borde inferior de la carta)')
            chk(r1['volX'] == -0.9 and r1['volY'] == 0.56 and
                r1['volW'] == 0.34,
                f'Volver MÁS GRANDE a ({r1["volX"]}, {r1["volY"]}) ancho '
                f'{r1["volW"]} (captura: bien visible)')
            chk(r1['Lx'] == -1.002 and r1['Rx'] == 1.002 and
                r1['flW'] == 0.132 and r1['flH'] == 0.204,
                f'flechas DENTRO a x ±{r1["Rx"]} · {r1["flW"]}×{r1["flH"]} '
                '(captura)')
            chk(r1['playY'] == -0.345,
                f'Jugar a y {r1["playY"]} (medido de la captura)')
            chk(r1['N'] == 0 and not r1['Lvis'] and r1['Rvis'],
                'N=0: flecha izq. OCULTA y dcha. visible (extremos intactos)')
            await pg.wait_for_timeout(2500)   # el arte async llega (sin blancos)
            await pg.screenshot(path=str(SAL / 'chmp5_panel_n0.png'))

        # ── 2 · el ÚLTIMO del carrusel (el zombi SI está en el índice) ──
        if not hay_zombi:
            print('  · halloween fuera del índice (championships.json): '
                  'bloque del zombi OMITIDO (guard del catálogo)')
        else:
            await pg.evaluate("""() => {
              const g = window.__PP_GAME;
              g._chmpNavega(9, 0);
              for (let k = 0; k < 60; k++) g._updateChampCartela(1 / 60);
              return true;
            }""")
            await pg.wait_for_timeout(1200)   # arte async del candado del zombi
            r2 = await pg.evaluate("""() => {
              const g = window.__PP_GAME, cc = g.champCartela;
              const ch = cc.lista[cc.N];
              const cand = cc.candados[cc.N];
              return { N: cc.N, id: ch.id, label: ch.label, locked: !!ch.locked,
                candadoVisible: !!cand.visible,
                play: cc.btns.play.mesh.visible, info: cc.btns.info.mesh.visible,
                Lvis: cc.btns.L.mesh.visible, Rvis: cc.btns.R.mesh.visible,
                ops: cc.cards.map((c) => +c.children[0].material.opacity.toFixed(3)),
                dentro: cc.cards.every((c) => {
                  if (!c.visible) return true;
                  const C = g.constructor.CHMP;
                  const hw = 0.3675 * c.scale.x * Math.cos(c.rotation.y);
                  return Math.abs(c.position.x) + hw <= C.panel.w / 2 + 1e-6;
                }) };
            }""")
            chk(r2['N'] == len(cat) - 1 and r2['id'] == 'halloween',
                f"el último enfocado es halloween (N={r2['N']})")
            chk('MI AMIGO ZOMBI' in r2['label'],
                f"título del zombi: {r2['label']!r} → «MI AMIGO ZOMBI»")
            chk(r2['locked'] and r2['candadoVisible'],
                'el zombi nace BLOQUEADO (candado visible sobre su carta)')
            chk(not r2['play'] and not r2['info'],
                'sin Jugar/Info sobre el zombi (bloqueado no acciona)')
            chk(not r2['Rvis'] and r2['Lvis'],
                'última carta: flecha dcha. OCULTA e izq. visible')
            opsEspejo = [0.0] * (len(cat) - 3) + [0.3, 0.6, 1.0]
            chk(r2['ops'] == opsEspejo,
                f'opacidades espejadas en N={r2["N"]} {r2["ops"]}')
            chk(r2['dentro'], 'N=último: TODO lo visible sigue DENTRO de la '
                              'cartela')
            await pg.screenshot(path=str(SAL / 'chmp5_zombi_n4.png'))

        # ── 3 · volver al inicio y VOLVER de siempre: desmonta limpio ──
        r3 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g._chmpNavega(-9, 0);
          for (let k = 0; k < 60; k++) g._updateChampCartela(1 / 60);
          const rayOriginal = g._chmpRay;
          g._chmpRay = () => ({ object: { userData: { chmpBtn: 'volver' } } });
          g._chmpPulsa(0);
          g._chmpRay = rayOriginal;
          const cerrada = !g.champCartela;
          const ok = g.showChampCartela();
          const cc = g.champCartela;
          let panel = 0;
          if (ok && cc) cc.group.traverse((o) => {
            if (o.isMesh && o.renderOrder === 69 && o.material.map &&
                Math.abs(o.geometry.parameters.width - 2.22) < 0.005) panel++;
          });
          return { cerrada, ok, N: cc ? cc.N : -1, n: cc ? cc.cards.length : 0,
            panel };
        }""")
        chk(r3['cerrada'],
            'el VOLVER desmonta la cartela (teardown con panel no rompe)')
        chk(r3['ok'] and r3['panel'] == 1 and r3['N'] == 0 and
            r3['n'] == len(cat),
            f'REAPERTURA nace con SU panel y {len(cat)} cartas (N=0)')
        await pg.evaluate("() => { window.__PP_GAME.hideChampCartela(true); }")

        await b.close()

    chk(not errores, f"0 pageerrors ({len(errores)}: {errores[:2]})")
    print()
    if fallos:
        print(f"CHP5 PROBE: {len(fallos)} FALLO(S)")
        sys.exit(1)
    print('CHP5 PROBE: PASS (captura del dueño: panel estilo casa + '
          'opacidad 100/60/30/0 + todo dentro)')
    sys.exit(0)


if __name__ == '__main__':
    asyncio.run(main())
