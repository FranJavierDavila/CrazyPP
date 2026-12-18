#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""r-CH2 (fase 318) · SONDA EN VIVO — el juego REAL (Quest/Navegador) con los
ESTILOS TÁCTICOS DE LA IA (v3.15.0-CH1):
  · window.__PP_AI_STYLE (4 palancas a 1) + __PP_AI_STYLE_PROFILES (5 perfiles)
    expuestos y VIVOS en el juego servido.
  · Resolución por modo en el arranque: looper se aplica a la IA del partido
    local; ARCADE se DEGRADA a allround fuera de duelos locos; sin selección
    → LEGADO (ai.stl null).
  · Ciclo del menú REAL (menuClick sobre la fila aifis ‹ ›): cambia, persiste
    en pp_aifis_v1 y ANUNCIA el estilo resuelto en el HUD (rules.message).
  · Máxima Fluidez: el anuncio se OCULTA (perf.maxFluidez) mientras el ESTADO
    sigue expuesto (aiEstiloFisico).
  · Kill-switch vivo: AI_STYLE_TUNE.enabled = 0 → ai.stl null; restaurar →
    vuelve el perfil. 0 pageerrors en todo el proceso.
  · UNA SOLA página (chromium --single-process en sandbox: multi-página
    muere — patrón §182); las variantes entran por localStorage + reload.
Uso: python3 scripts/probe_aifis_live.py
"""
import asyncio
import functools
import http.server
import socketserver
import sys
import threading
from pathlib import Path

from playwright.async_api import async_playwright

RAIZ = Path(__file__).resolve().parent.parent
PUERTO = 8791

ok_n = 0
ko_n = 0


def afirma(nombre, cond, extra=''):
    global ok_n, ko_n
    if cond:
        ok_n += 1
        print(f'  ✓ {nombre}' + (f' · {extra}' if extra else ''))
    else:
        ko_n += 1
        print(f'  ✗ FALLO {nombre}' + (f' · {extra}' if extra else ''))


def sirve():
    class Silencio(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass

        def handle_one_request(self):
            try:
                super().handle_one_request()
            except (ConnectionResetError, BrokenPipeError):
                self.close_connection = True

    handler = functools.partial(Silencio, directory=str(RAIZ / 'public'))
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(('127.0.0.1', PUERTO), handler) as httpd:
        httpd.serve_forever()


async def espera_game(pg, ms=15000):
    """Espera activa a window.__PP_GAME con IA construida (boot pesado)."""
    fin = asyncio.get_event_loop().time() + ms / 1000
    while asyncio.get_event_loop().time() < fin:
        try:
            listo = await ev(pg, 
                "() => !!(window.__PP_GAME && window.__PP_GAME.ai)")
        except Exception:
            await pg.wait_for_timeout(400)   # AUD18: el boot navega (SW nuevo)
            continue
        if listo:
            return True
        await pg.wait_for_timeout(400)
    return False


async def ev(pg, js, arg=None, reintentos=4):
    """evaluate con re-enganche (AUD18): el boot puede navegar y destruir
    el contexto — se re-espera el juego y se reintenta."""
    for _i in range(reintentos):
        try:
            return await pg.evaluate(js, arg) if arg is not None \
                else await pg.evaluate(js)
        except Exception as e:
            if 'Execution context was destroyed' not in str(e) and \
               'Target closed' not in str(e):
                raise
            await pg.wait_for_timeout(1500)
            await espera_game(pg, 20000)
    raise SystemExit('FALLO: contexto del juego no estabiliza')


async def recarga(pg, semilla):
    """Recarga con pp_aifis_v1 sembrado (None = limpiar la clave)."""
    await ev(pg, 
        """(s) => { try { if (s === null) localStorage.removeItem('pp_aifis_v1');
             else localStorage.setItem('pp_aifis_v1', s); } catch (e) {} }""",
        semilla)
    await pg.reload(wait_until='domcontentloaded')
    await pg.wait_for_timeout(3000)


async def main():
    threading.Thread(target=sirve, daemon=True).start()
    errores = []
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--single-process'])
        pg = await b.new_page()
        pg.on('pageerror', lambda e: errores.append(str(e)))
        await pg.goto(f'http://127.0.0.1:{PUERTO}/game.html?probe=aifis',
                      wait_until='domcontentloaded')
        await pg.wait_for_timeout(1000)
        listo = await espera_game(pg)
        afirma('el juego vivo arranca (__PP_GAME con IA)', listo)

        # ---------- A · exposición + clásico + kill-switch ----------
        expo = await ev(pg, """() => ({
          t: window.__PP_AI_STYLE || null,
          p: window.__PP_AI_STYLE_PROFILES ?
             Object.keys(window.__PP_AI_STYLE_PROFILES) : null })""")
        afirma('window.__PP_AI_STYLE expuesto en el juego vivo (4 palancas)',
               bool(expo['t']) and len(expo['t']) == 4 and
               expo['t'].get('enabled') == 1, str(expo['t']))
        afirma('window.__PP_AI_STYLE_PROFILES expuesto (5 perfiles)',
               expo['p'] is not None and len(expo['p']) == 5, str(expo['p']))
        clasico = await ev(pg, """() => {
          const g = window.__PP_GAME;
          return g ? { res: g.aiEstiloFisico, stl: !!(g.ai && g.ai.stl) }
                   : null; }""")
        afirma('sin selección → LEGADO (resuelto null · ai.stl null)',
               clasico is not None and clasico.get('res') is None and
               clasico.get('stl') is False, str(clasico))
        ks = await ev(pg, """() => {
          const g = window.__PP_GAME;
          if (!g || !g.ai) return false;
          g.ai.setEstiloFisico('looper');
          const activo = !!(g.ai.stl);
          window.__PP_AI_STYLE.enabled = 0;
          g.ai.setEstiloFisico('chopper');
          const muerto = g.ai.stl === null;
          window.__PP_AI_STYLE.enabled = 1;
          g.ai.setEstiloFisico('allround');
          const vivo = g.ai.stl === window.__PP_AI_STYLE_PROFILES.allround;
          g.ai.setEstiloFisico(null);
          return activo && muerto && vivo; }""")
        afirma('kill-switch VIVO en runtime (activar/matar/restaurar)', ks)

        # ---------- B · looper aplica en arranque + menú real ----------
        await recarga(pg, 'looper')
        await espera_game(pg)
        apli = await ev(pg, """() => {
          const g = window.__PP_GAME;
          if (!g || !g.ai) return null;
          g.applyAISkill();   // el mismo camino que recorre el inicio de partido
          return { res: g.aiEstiloFisico,
            esLooper: g.ai.stl === window.__PP_AI_STYLE_PROFILES.looper }; }""")
        afirma('pp_aifis_v1=looper → la IA arranca CON el perfil looper',
               apli is not None and apli.get('res') == 'looper' and
               apli.get('esLooper') is True, str(apli))
        ciclo = await ev(pg, """() => {
          const g = window.__PP_GAME;
          if (!g) return null;
          // la fila vive en AJUSTES › JUEGO: construye la categoría REAL
          g.menuRects = [];
          try { g.drawMenuOptsCat(g.menuRects, 'juego'); }
          catch (e) { return 'draw:' + e.message; }
          const rects = g.menuRects || [];
          const idx = rects.findIndex((r) => r && r.id === 'aifis:next');
          if (idx < 0) return 'sinFila';
          g.menuClick(idx, 0);
          return { idx, de: 'looper', a: g.aiEstiloFis,
            res: g.aiEstiloFisico, msg: g.rules ? g.rules.message : '',
            guardado: localStorage.getItem('pp_aifis_v1') }; }""")
        if isinstance(ciclo, dict) and ciclo.get('a') is not None:
            afirma('menú REAL: fila aifis existe y el ‹ › cicla a chopper',
                   ciclo.get('a') == 'chopper', str(ciclo)[:140])
            afirma('el HUD ANUNCIA el estilo resuelto (msg_aifis)',
                   isinstance(ciclo.get('msg'), str) and
                   ('Rival (f' in ciclo['msg'] or
                    'physical' in ciclo.get('msg', '').lower()),
                   str(ciclo.get('msg'))[:90])
            afirma('persistencia pp_aifis_v1 tras el ciclo',
                   ciclo.get('guardado') == 'chopper',
                   str(ciclo.get('guardado')))
        else:
            afirma('menú REAL: fila aifis existe y el ‹ › cicla a chopper',
                   False, str(ciclo)[:140])

        # ---------- C · arcade degradado fuera de duelos locos ----------
        await recarga(pg, 'arcade')
        await espera_game(pg)
        arc = await ev(pg, """() => {
          const g = window.__PP_GAME;
          if (!g || !g.ai) return null;
          g.applyAISkill();   // camino de inicio de partido
          return { res: g.aiEstiloFisico,
            esAllround: g.ai.stl === window.__PP_AI_STYLE_PROFILES.allround }; }""")
        afirma('arcade en partido local → DEGRADADO a allround (perfil '
               'estándar)', arc is not None and arc.get('res') == 'allround'
               and arc.get('esAllround') is True, str(arc))

        # ---------- D · Máxima Fluidez oculta el aviso, estado expone ----------
        await recarga(pg, 'looper')
        await espera_game(pg)
        flu = await ev(pg, """() => {
          const g = window.__PP_GAME;
          if (!g) return null;
          if (!g.perf) return 'sinPerf';
          g.perf.maxFluidez = true;              // MODO MÁXIMA FLUIDEZ
          const msg0 = g.rules ? g.rules.message : '';
          g.aiEstiloFis = 'counter';             // cambio de estilo resuelto
          g.applyAISkill();
          const res = g.aiEstiloFisico;
          const msg1 = g.rules ? g.rules.message : '';
          g.perf.maxFluidez = false;             // restaurar
          return { res, msg0, msg1, igual: msg0 === msg1 }; }""")
        afirma('Máxima Fluidez: el anuncio se OCULTA (message intacto)',
               isinstance(flu, dict) and flu.get('igual') is True,
               str(flu)[:120])
        afirma('Máxima Fluidez: el ESTADO sigue expuesto (aiEstiloFisico '
               '= counter)', isinstance(flu, dict) and
               flu.get('res') == 'counter', str(flu.get('res')))

        await ev(pg, "() => { try { localStorage.removeItem"
                          "('pp_aifis_v1'); } catch (e) {} }")
        await b.close()

    afirma('0 pageerrors en todo el proceso', len(errores) == 0,
           '; '.join(errores[:2]))
    print(f'\nAIFIS LIVE · {ok_n} OK · {ko_n} FALLO(S)')
    sys.exit(0 if ko_n == 0 else 1)

asyncio.run(main())
