#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""SHOP1 · probe de la fase 218 (v3.10.16-AJUS2 → 3.10.17-SHOP1 · pin actualizado desde AJUS2) — LA TIENDA
FLOTANTE + LOS REVERSOS OSCUROS (peticiones literales del dueño):
  1 · assets de la tienda servidos byte-exactos (shop.png · promo_default.png
      · promos.json)
  2 · cartela Main: la panela L se MONTA junto a la C (fórmula r69, C yaw 0)
      y la shop flotante entra en rects con SU hit (page:tienda)
  3 · LIENZO pintado: shop.png RECORTADO a su alfa sobre la L (toldo opaco,
      hueco fuera del arte transparente) y la Main intacta en la C (regresión)
  4 · ALERTA VIVA: promo_default.png en malla hija de la L (opacidad al 100 %
      tras el fade), HALO dorado visible y DESTELLANDO (opacidad ≠ entre fases
      del ciclo de 10 s) y FLOTACIÓN real (position.y cambia entre muestras)
  5 · RAYO XR apunta la shop (hit-test de la panela L) → GATILLO abre TIENDA:
      desaparecen TODAS las cartelas presentes (sólo el Volver page:main en
      rects · L desmontada · mallas promo apagadas · L vacía en el lienzo)
  6 · Volver de SIEMPRE → page:main restaura Main + shop + promo visible
  7 · fallback progresivo: sin el fondo de la Tienda la página cae a 'main'
  8 · REVERSOS DE CAMPEONATOS OSCUROS: _chmpMatDorso pinta papel claro
      (respaldo #f7eed8) con tinta oscura en el título — sin rastro del oro
      #ffd257 viejo · tipografía Outfit intacta
Salidas: scripts/probe_out/shop_*.png + resumen PASS/FAIL."""
import asyncio
import base64
import functools
import http.server
import socketserver
import sys
import threading
import time
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
SAL = RAIZ / 'scripts' / 'probe_out'
SAL.mkdir(exist_ok=True)
PUERTO = 3026
VER = '3.11.14-SALIR1'
FAKE = RAIZ / 'scripts' / 'xr_fake_session.js'


def sirve():
    class Silencio(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    handler = functools.partial(Silencio, directory=str(RAIZ / 'public'))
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

    async def captura(pg, nombre):
        b64 = await pg.evaluate("""() => {
          const cv = window.__PP_GAME.menuCanvas;
          const c2 = document.createElement('canvas');
          c2.width = cv.width; c2.height = cv.height;
          c2.getContext('2d').drawImage(cv, 0, 0);
          return c2.toDataURL('image/png');
        }""")
        (SAL / nombre).write_bytes(base64.b64decode(b64.split(',', 1)[1]))

    async with async_playwright() as p:
        b = await p.chromium.launch(args=[
            '--enable-unsafe-swiftshader',
            '--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width': 1280, 'height': 800})
        errores = []
        pg.on('pageerror', lambda e: errores.append(str(e)[:220]))
        await pg.add_init_script("localStorage.setItem('pp_lang','es');")
        await pg.add_init_script(FAKE.read_text(encoding='utf-8'))
        await pg.goto(f'http://127.0.0.1:{PUERTO}/game.html',
                      wait_until='domcontentloaded')
        await pg.wait_for_function(
            '() => window.__PP_GAME && window.__PP_VERSION', timeout=60000)
        await pg.wait_for_timeout(2200)   # precarga (900 ms) + arte shop + margen

        # ── 0 · versión ──
        ver = await pg.evaluate('() => window.__PP_VERSION')
        chk(ver == VER, f'versión {ver} = {VER}')

        # ── 1 · assets byte-exactos ──
        for n in ['shop.png', 'promo_default.png', 'promos.json']:
            esperado = (RAIZ / 'public/assets/ui/UI_Default/Shop' / n)
            r1 = await pg.evaluate("""async (n) => {
              const f = await fetch('assets/ui/UI_Default/Shop/' + n);
              return { s: f.status, b: (await f.arrayBuffer()).byteLength };
            }""", n)
            chk(r1['s'] == 200 and r1['b'] == esperado.stat().st_size,
                f'Shop/{n} servido ({r1["s"]}, {r1["b"]} B)')

        # ── 2 · sesión XR falsa + menú en la página principal ──
        st = await pg.evaluate("""async () => {
          const g = window.__PP_GAME;
          document.querySelectorAll('#overlay > div').forEach((d) => d.remove());
          const gl = g.renderer.getContext();
          gl.makeXRCompatible = () => Promise.resolve();
          g.renderer.xr.enabled = true;
          const ses = window.__ppFakeXR.crear(gl, { blend: 'alpha-blend' });
          window.__ppXRSession = ses;
          await g.renderer.xr.setSession(ses);
          window.__ppFakeXR.mando(0, -0.9, 0.85);   // izq: fuera del arco
          window.__ppFakeXR.mando(1, 0.9, 0.85);    // der: fuera hasta apuntar
          if (!g.menuOpen) g.toggleMenu();
          return g.renderer.xr.isPresenting;
        }""")
        chk(st is True, 'sesión XR falsa presentando')
        await pg.wait_for_timeout(1500)   # settle de la entrada + arte
        r2 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const ids = g.menuRects.map((r) => r.id);
          const shop = g.menuRects.find((r) => r.id === 'page:tienda');
          const lados = g._menuPanelas.map((m) => m.userData.panela.id);
          return { modo: g._uiModo('Main'), ids, shop,
                   lados, lVis: g._menuPanelaDe.L.visible,
                   cYaw: g._menuPanelaDe.C.userData.panela.yaw,
                   shopOk: g._shopImgs && g._shopImgs.ok,
                   promos: (g._shopPromoLis || []).slice() };
        }""")
        chk(r2['modo'] is True, 'cartela MAIN completa (_uiModo true)')
        # orden REAL del pintor: las banderas (lang:*) van antes de los botones
        chk(r2['ids'][:2] == ['lang:es', 'lang:en'],
            f'banderas es/en intactas: {r2["ids"][:2]}')
        chk(r2['ids'][2:8] == ['page:jugar', 'tab:multi', 'page:champs',
                               'page:perfil', 'page:opts', 'salirweb'],
            f'los 6 botones de la Main intactos (regresión): {r2["ids"][2:8]}')
        chk(r2['ids'][-1] == 'page:tienda',
            f'hit de la shop al final de rects (page:tienda): {r2["ids"][-1]}')
        s = r2['shop'] or {}
        chk(abs(s.get('x', 0) - 91) <= 1 and abs(s.get('y', 0) - 192) <= 1 and
            abs(s.get('w', 0) - 766) <= 2 and abs(s.get('h', 0) - 1016) <= 2,
            f'hit 766×1016 alrededor del arte (x {s.get("x")}, y {s.get("y")})')
        chk('L' in r2['lados'] and 'C' in r2['lados'] and r2['lVis'] is True,
            f'panela L montada junto a la C: {r2["lados"]}')
        chk(abs(r2['cYaw']) < 0.01,
            f'la C sigue AL FRENTE (yaw {r2["cYaw"]} — fórmula r69 intacta)')
        chk(r2['shopOk'] is True, 'shop.png cargado (_shopImgs.ok)')
        chk(r2['promos'] == ['promo_default.png'],
            f'lista de promos del JSON: {r2["promos"]}')

        # ── 3 · LIENZO pintado (toldo opaco · hueco transparente · Main) ──
        r3 = await pg.evaluate("""() => {
          const c = window.__PP_GAME.menuCanvas.getContext('2d');
          const px = (x, y) => Array.from(c.getImageData(x, y, 1, 1).data);
          return { toldo: px(474, 259), avatar: px(158, 503),
                   vacio: px(900, 1350), main: px(1500, 700) };
        }""")
        chk(r3['toldo'][3] > 200, f'toldo de shop.png pintado ({r3["toldo"]})')
        chk(r3['avatar'][3] > 200, f'círculo del avatar pintado ({r3["avatar"]})')
        chk(r3['vacio'][3] == 0,
            'fuera del arte la L queda TRANSPARENTE (cartela flotante)')
        chk(r3['main'][3] > 200, 'la Main sigue pintada en la C (regresión)')
        await captura(pg, 'shop_canvas_main.png')

        # ── 4 · ALERTA VIVA: fade a 1 · halo destella · flotación ──
        r4 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const m = g._shopMallaP, h = g._shopMallaH;
          if (!m || !h) return { vivo: false };
          const padre = m.parent && m.parent.userData &&
            m.parent.userData.panela ? m.parent.userData.panela.id : null;
          return { vivo: true, visible: m.visible, op: m.material.opacity,
            haloOp: h.material.opacity, haloVis: h.visible, padre,
            w: m.scale.x, hRel: m.scale.y / m.scale.x };
        }""")
        chk(r4.get('vivo') is True, 'malla de la promo creada (_shopMallaP)')
        chk(r4.get('visible') is True and (r4.get('op') or 0) > 0.9,
            f'promo VISIBLE con fade al 100 % (op {r4.get("op")})')
        chk(r4.get('haloVis') is True and 0.05 < (r4.get('haloOp') or 0) < 0.95,
            f'HALO dorado vivo (op {r4.get("haloOp")} — ciclo de 10 s)')
        chk(r4.get('padre') == 'L',
            f'promo hija de la PANELA L ({r4.get("padre")})')
        # aspecto del recorte: promo_default 564×336 → 1.679 (sin deformar)
        chk(abs((r4.get('hRel') or 0) - 336 / 564) < 0.02,
            f'aspecto nativo del recorte intacto (h/w {r4.get("hRel")})')
        mues = []
        for _ in range(6):
            v = await pg.evaluate("""() => {
              const g = window.__PP_GAME;
              return { y: g._shopMallaP.position.y,
                       ho: g._shopMallaH.material.opacity };
            }""")
            mues.append(v)
            await pg.wait_for_timeout(280)
        dy = max(m['y'] for m in mues) - min(m['y'] for m in mues)
        dho = max(m['ho'] for m in mues) - min(m['ho'] for m in mues)
        chk(dy > 0.0005, f'FLOTACIÓN real (Δy malla {dy:.5f} m entre muestras)')
        chk(dho > 0.05, f'HALO DESTELLA dentro del ciclo (Δop {dho:.3f})')

        # ── 5 · RAYO XR sobre la shop → GATILLO abre la TIENDA ──
        idxShop = await pg.evaluate(
            """() => window.__PP_GAME.menuRects.findIndex(
              (r) => r.id === 'page:tienda')""")

        async def apunta(idx, espera=420):
            await pg.evaluate("""(idx) => {
              const g = window.__PP_GAME;
              g.scene.updateMatrixWorld(true);
              const r = g.menuRects[idx];
              const enL = r.x < 948;
              const pal = g._menuPanelas.find((m) => m.userData &&
                m.userData.panela &&
                m.userData.panela.id === (enL ? 'L' : 'C'));
              const pd = pal.userData.panela;
              const lx = enL ? r.x + r.w / 2 : r.x + 150;
              const ly = enL ? r.y + r.h / 2 : r.y + 64;
              const u = (lx - pd.x) / pd.w;
              const v = 1 - (ly / 1400);
              const v3 = pal.position.clone();
              v3.set((u - 0.5) * pd.anchoM, (v - 0.5) * pd.altoM, 0.004);
              const tgt = pal.localToWorld(v3);
              const org = g.rays[1].getWorldPosition(tgt.clone());
              const d = tgt.sub(org).normalize();
              window.__ppFakeXR.mando(1, Math.atan2(-d.x, -d.z),
                Math.asin(Math.max(-0.99, Math.min(0.99, d.y))));
            }""", idx)
            await pg.wait_for_timeout(espera)

        async def apunta_seguro(idx):
            for _ in range(2):
                await apunta(idx, espera=350)
                hv2 = await pg.evaluate(
                    "() => window.__PP_GAME.menuHover[1]")
                if hv2 == idx:
                    await pg.wait_for_timeout(250)
                    return True
            await apunta(idx, espera=350)
            hv2 = await pg.evaluate("() => window.__PP_GAME.menuHover[1]")
            return hv2 == idx

        okA = await apunta_seguro(idxShop)
        chk(okA, f'rayo XR apunta la shop flotante (rect {idxShop})')
        await pg.evaluate("() => window.__ppFakeXR.disparaSelect()")
        await pg.wait_for_timeout(500)
        r5 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const c = g.menuCanvas.getContext('2d');
          return { pag: g.menuPage,
            ids: g.menuRects.map((r) => r.id),
            lVis: g._menuPanelaDe.L.visible,
            promoViva: g._shopMallaP ? g._shopMallaP.visible : null,
            haloVivo: g._shopMallaH ? g._shopMallaH.visible : null,
            hueco: Array.from(c.getImageData(474, 259, 1, 1).data),
            volver: Array.from(c.getImageData(1142, 92, 1, 1).data) };
        }""")
        chk(r5['pag'] == 'tienda',
            f'pulsar shop.png abre la CARTLELA TIENDA ({r5["pag"]})')
        chk(r5['ids'] == ['page:main'],
            f'desaparecen TODAS las cartelas: sólo el Volver ({r5["ids"]})')
        chk(r5['lVis'] is False, 'la panela L queda DESMONTADA en tienda')
        chk(r5['promoViva'] is False and r5['haloVivo'] is False,
            'las mallas de la promo y el HALO se APAGAN en tienda')
        chk(r5['hueco'][3] == 0, 'la L vacía en el lienzo (sin shop)')
        chk(r5['volver'][3] > 200,
            f'el Volver pintado en la esquina superior izquierda '
            f'({r5["volver"]})')
        await captura(pg, 'shop_canvas_tienda.png')

        # ── 6 · Volver → page:main restaura Main + shop + promo ──
        okV = await apunta_seguro(0)
        chk(okV, 'rayo sobre el Volver de la Tienda')
        await pg.evaluate("() => window.__ppFakeXR.disparaSelect()")
        await pg.wait_for_timeout(600)
        r6 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          return { pag: g.menuPage,
            ids: g.menuRects.map((r) => r.id),
            promoViva: g._shopMallaP ? g._shopMallaP.visible : null,
            op: g._shopMallaP ? g._shopMallaP.material.opacity : null };
        }""")
        chk(r6['pag'] == 'main', f'Volver → Cartela Principal ({r6["pag"]})')
        chk('page:tienda' in r6['ids'],
            'la shop flotante vuelve a estar en rects')
        chk(r6['promoViva'] is True,
            'el ICONO de promoción vuelve a estar vivo (dueño: «con shop y '
            'el icono de promocion»)')
        await pg.wait_for_timeout(600)
        op2 = await pg.evaluate(
            "() => window.__PP_GAME._shopMallaP.material.opacity")
        chk((op2 or 0) > 0.9, f'promo re-entrando al 100 % (op {op2})')
        await captura(pg, 'shop_canvas_vuelta.png')

        # ── 7 · fallback progresivo: sin fondo de la Tienda → main ──
        leg = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const clave = 'assets/ui/UI_Default/Main/fondo';
          const guardado = g._uiCv[clave];
          g._uiCv[clave] = null;
          g._uiModoVals['Tienda'] = null;
          g.menuPage = 'tienda'; g.drawMenu();
          const pag = g.menuPage;
          g._uiCv[clave] = guardado;
          g._uiModoVals['Tienda'] = null;
          g.drawMenu();
          return pag;
        }""")
        chk(leg == 'main',
            f'sin arte de la Tienda → fallback a main (nada roto: {leg})')

        # ── 8 · REVERSOS OSCUROS (carteles de campeonatos) ──
        r8 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const mat = g._chmpMatDorso(0, { id: 'prueba',
            label: 'PRUEBA DORSO' });
          const cv = mat.map.image;
          const c = cv.getContext('2d');
          const d = c.getImageData(0, 0, cv.width, cv.height).data;
          const luz = (x, y) => {
            const i = (y * cv.width + x) * 4;
            return [d[i], d[i + 1], d[i + 2]];
          };
          let oscur = 0, oroViejo = 0;
          for (let yy = 600; yy < 660; yy++) {
            for (let xx = 60; xx < 630; xx++) {
              const i = (yy * cv.width + xx) * 4;
              const L = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
              if (L < 120) oscur++;
              if (d[i] > 235 && d[i + 1] > 190 && d[i + 2] < 130) oroViejo++;
            }
          }
          return { w: cv.width, h: cv.height, bg: luz(345, 300),
                   titulo: luz(345, 630), oscur, oroViejo };
        }""")
        chk(r8['bg'][0] > 200 and r8['bg'][1] > 190 and r8['bg'][2] > 150,
            f'respaldo del dorso PAPEL CLARO ({r8["bg"]})')
        chk(r8['oscur'] > 250,
            f'título del dorso con TINTA OSCURA ({r8["oscur"]} px < lum 120)')
        chk(r8['oroViejo'] == 0,
            'sin rastro del oro #ffd257 viejo en el reverso')
        chk(r8['w'] == 690 and r8['h'] == 986,
            'lienzo del dorso intacto (690×986)')

        chk(not errores, '0 pageerrors · ' +
            (str(errores[:3]) if errores else 'limpio'))

    print()
    if fallos:
        print(f'SHOP1 fase 218 · {len(fallos)} fallos:')
        for f2 in fallos:
            print('  ✗ ' + f2)
        sys.exit(1)
    print('PASS — tienda flotante viva al lado de Main (promos que flotan, '
          'halo que destella cada 10 s, Tienda que esconde todo con su '
          'Volver) y reversos de campeonatos legibles en tinta oscura.')


if __name__ == '__main__':
    asyncio.run(main())
