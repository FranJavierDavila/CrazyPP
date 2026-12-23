#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""GANA1 · fase 336 · SONDA EN VIVO de la sección GANANCIAS de la tienda.

Sobre el juego REAL servido de /tmp/cpp_fix/public (monolito parcheado):
  A. ARRANQUE sin pageerrors.
  B. SECCIÓN GANANCIAS: menuPage 'tienda_gana' monta (montadas.gana) y
     pinta las 3 tarjetas (2 comprables + 1 próximamente) + Volver.
  C. COMPRA PERMANENTE por el CAUCE REAL (menuClick → modal → shop:si →
     FX de vuelo → _compraConcreta → _gananciaAplica): monedero -1200,
     topeActivo 400 → 600, ecoHoy().tope = 600.
  D. POTENCIADOR 7 DÍAS: topeActivo 900, boost con fin = HOY+7.
  E. ECONOMÍA: la página 'eco' pinta la CTA 'gana:tienda' y el menú
     vuelve a 'tienda_gana' al activarla; ecoHoy refleja base/extra.
  F. RECARGAR MONEDAS abre la sección (el hit 'tienda:recargar').
  G. CAPTURAS: tienda_gana y ECONOMÍA con el tope subido.

Uso: python3 /home/z/my-project/scripts/probe_gana1.py
"""
import asyncio
import functools
import http.server
import socketserver
import threading
from datetime import date, timedelta
from pathlib import Path

RAIZ = Path('/tmp/cpp_fix')
PUERTO = 3177


def sirve():
    class Silencioso(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass

    handler = functools.partial(Silencioso, directory=str(RAIZ / 'public'))
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(('127.0.0.1', PUERTO), handler) as httpd:
        httpd.serve_forever()


JS_ABRE_SECCION = """() => {
  const G = window.__game;
  G.menuOpen = true;
  G.menuPage = 'tienda_gana';
  G._menuMap = null;
  try { G.menuFxInicia('in'); G.menuHover = [-1, -1]; G.anchorMenu(true); } catch (eA) {}
  G.drawMenu();
  const ids = (G.menuRects || []).map((r) => r.id);
  return {
    ids: ids,
    gana: ids.filter((i) => String(i).indexOf('tiendac:ganancia:') === 0),
    volver: ids.indexOf('page:tienda') >= 0,
    estados: G._tiendaItems('ganancia').map((it) =>
      ({ id: it.def.id, estado: it.estado, precio: it.precio })),
  };
}"""

JS_ESTADO_ECO = """() => {
  const G = window.__game;
  const s = G.stats;
  return {
    topeActivo: s.topeActivo(),
    base: s.data.monedas,
    monedas: s.data.monedas | 0,
    eco: { tope: s.ecoHoy().tope, base: s.ecoHoy().base,
      extra: s.ecoHoy().extra, globalTope: s.ecoHoy().globalTope },
    perm: (s.data.desbloqueos && s.data.desbloqueos.perm) || [],
    boosts: (s.data.desbloqueos && s.data.desbloqueos.boosts) || [],
  };
}"""

JS_CLIC_RECT = """(idBuscado) => {
  const G = window.__game;
  const idx = (G.menuRects || []).findIndex((r) => r.id === idBuscado);
  if (idx < 0) return { ok: false, id: idBuscado };
  G.menuClick(idx);
  return { ok: true, id: idBuscado, page: G.menuPage,
    pend: G._tiendaCompra };
}"""


JS_SALTA_INTRO = """() => {
  // la PORTADA es overlay DOM (#overlay) y la INTRO otro (introov): fuera
  // de la vista para que las capturas enseñen la ESCENA con el MENÚ
  const ov = document.getElementById('overlay');
  if (ov) ov.style.display = 'none';
  ['introov', 'introvid', 'introbtn', 'introclose', 'tapvr'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.style.display = 'none';
  });
  const vid = document.getElementById('introvid');
  if (vid) { try { vid.pause(); } catch (e) {} }
  return true;
}"""


def fin_esperado(dias):
    d = date.today() + timedelta(days=dias)
    return '%04d-%02d-%02d' % (d.year, d.month, d.day)


async def main():
    threading.Thread(target=sirve, daemon=True).start()
    import socket as _s
    import time as _t
    for _ in range(30):
        try:
            _s.create_connection(('127.0.0.1', PUERTO), 0.3).close()
            break
        except OSError:
            _t.sleep(0.2)
    fallos = []
    errores = []

    def afirmar(nombre, cond, detalle=''):
        print(('  PASS  ' if cond else '  FAIL  ') + nombre +
              ((' · ' + detalle) if detalle else ''))
        if not cond:
            fallos.append('gana1: ' + nombre)

    from playwright.async_api import async_playwright
    async with async_playwright() as pw:
        b = await pw.chromium.launch(
            args=['--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width': 1280, 'height': 720})
        pg.on('pageerror', lambda e: errores.append(str(e)[:200]))
        await pg.route('**/actualizar.html*', lambda r: r.abort())
        await pg.goto('http://localhost:%d/game.html' % PUERTO,
                      wait_until='load', timeout=60000)
        await pg.wait_for_function('() => !!window.__game', timeout=45000)
        await pg.wait_for_timeout(3000)
        await pg.evaluate(JS_SALTA_INTRO)

        print('== A · ARRANQUE ==')
        afirmar('0 pageerrors al arrancar', len(errores) == 0,
                str(errores[:1]))

        print('== B · SECCIÓN GANANCIAS ==')
        await pg.evaluate("""() => {
          const G = window.__game;
          G.stats.data.monedas = 5000;   // saldo alto: los comprables muestran precio
          G.stats.save();
        }""")
        sec = await pg.evaluate(JS_ABRE_SECCION)
        # el TECHO (futuro:true) se pinta SIN rect — adrede NO es clicable
        afirmar('2 tarjetas clicables + techo a vista (no clickable)',
                len(sec['gana']) == 2 and
                'tiendac:ganancia:gan_perma' in sec['gana'] and
                'tiendac:ganancia:gan_pot7' in sec['gana'] and
                'tiendac:ganancia:gan_techo' not in sec['ids'],
                str(sec['gana']))
        afirmar('Volver a la tienda presente', sec['volver'])
        est = {e['id']: e['estado'] for e in sec['estados']}
        afirmar('estados: perma/pot7 precio · techo proximo (NO a la venta)',
                est.get('gan_perma') == 'precio' and
                est.get('gan_pot7') == 'precio' and
                est.get('gan_techo') == 'proximo', str(est))
        await pg.screenshot(path='/tmp/gana1_seccion.png')

        print('== C · COMPRA PERMANENTE (cauce real con FX) ==')
        # (el saldo 5000 ya está puesto en B — la compra corre por el cauce
        # REAL: menuClick → modal → shop:si → FX de vuelo → _compraConcreta)
        r1 = await pg.evaluate(JS_CLIC_RECT, 'tiendac:ganancia:gan_perma')
        afirmar('clic permanente abre el modal', bool(r1['ok']) and
                r1['pend'] and r1['pend']['tipo'] == 'ganancia' and
                r1['pend']['id'] == 'gan_perma', str(r1))
        await pg.screenshot(path='/tmp/gana1_modal.png')
        r1b = await pg.evaluate(JS_CLIC_RECT, 'shop:si')
        afirmar('Comprar acepta y arma el cauce', bool(r1b['ok']))
        await pg.wait_for_function(
            """() => {
              const G = window.__game;
              return (G.stats.data.desbloqueos.perm || [])
                .indexOf('gan_perma') >= 0;
            }""", timeout=15000)
        e1 = await pg.evaluate(JS_ESTADO_ECO)
        afirmar('monedero descontado 5000-1200=3800',
                e1['monedas'] == 3800, 'hay ' + str(e1['monedas']))
        afirmar('topeActivo 400 → 600', e1['topeActivo'] == 600,
                'hay ' + str(e1['topeActivo']))
        afirmar('ecoHoy().tope = 600 · extra = 200',
                e1['eco']['tope'] == 600 and e1['eco']['extra'] == 200,
                str(e1['eco']))
        await pg.wait_for_function("() => !window.__game._tiendaCompra",
                                   timeout=15000)

        print('== D · POTENCIADOR 7 DÍAS ==')
        await pg.evaluate("""() => {
          const G = window.__game;
          G.menuPage = 'tienda_gana';
          G.drawMenu();
        }""")
        r2 = await pg.evaluate(JS_CLIC_RECT, 'tiendac:ganancia:gan_pot7')
        afirmar('clic potenciador abre el modal',
                bool(r2['ok']) and r2['pend'] and
                r2['pend']['id'] == 'gan_pot7', str(r2))
        r2b = await pg.evaluate(JS_CLIC_RECT, 'shop:si')
        afirmar('Comprar acepta el potenciador', bool(r2b['ok']))
        await pg.wait_for_function(
            """() => {
              const G = window.__game;
              return ((G.stats.data.desbloqueos.boosts || []).filter(
                (b) => b.id === 'gan_pot7')).length > 0;
            }""", timeout=15000)
        e2 = await pg.evaluate(JS_ESTADO_ECO)
        afirmar('topeActivo 600 → 900', e2['topeActivo'] == 900,
                'hay ' + str(e2['topeActivo']))
        afirmar('boost fin = HOY+7 (' + fin_esperado(7) + ')',
                e2['boosts'] and e2['boosts'][0]['fin'] == fin_esperado(7),
                str(e2['boosts']))
        afirmar('ecoHoy().extra = 500', e2['eco']['extra'] == 500,
                str(e2['eco']))
        await pg.wait_for_function("() => !window.__game._tiendaCompra",
                                   timeout=15000)

        print('== E · ECONOMÍA: desglose + CTA ==')
        await pg.evaluate("""() => {
          const G = window.__game;
          G.menuPage = 'eco';
          G.drawMenu();
          const ids = (G.menuRects || []).map((r) => r.id);
          return ids.indexOf('gana:tienda');
        }""")
        idx_cta = await pg.evaluate(
            "() => (window.__game.menuRects || [])"
            ".findIndex((r) => r.id === 'gana:tienda')")
        afirmar('CTA gana:tienda pintada en ECONOMÍA', idx_cta >= 0,
                'idx=' + str(idx_cta))
        await pg.evaluate(JS_CLIC_RECT, 'gana:tienda')
        page_despues = await pg.evaluate("() => window.__game.menuPage")
        afirmar('la CTA abre la sección GANANCIAS',
                page_despues == 'tienda_gana', page_despues)
        await pg.wait_for_timeout(600)
        await pg.screenshot(path='/tmp/gana1_economia_cta.png')

        print('== F · RECARGAR MONEDAS abre la sección ==')
        await pg.evaluate("""() => {
          const G = window.__game;
          G.menuPage = 'tienda';
          G.drawMenu();
        }""")
        await pg.wait_for_timeout(800)   # el arte de la tienda llega/pinta
        await pg.evaluate("() => window.__game.drawMenu()")
        ok_r = await pg.evaluate(JS_CLIC_RECT, 'tienda:recargar')
        afirmar('hit RECARGAR MONEDAS abre GANANCIAS',
                ok_r['ok'] and ok_r['page'] == 'tienda_gana', str(ok_r))
        await pg.screenshot(path='/tmp/gana1_recargar.png')

        afirmar('0 pageerrors en toda la sonda', len(errores) == 0,
                str(errores[:2]))
        await b.close()

    print('\\nGANA1 · RESULTADO: %s' % ('TODO PASS' if not fallos
          else 'FALLOS: ' + '; '.join(fallos)))
    return 0 if not fallos else 1


if __name__ == '__main__':
    raise SystemExit(asyncio.run(main()))
