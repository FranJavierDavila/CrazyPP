#!/usr/bin/env python3
"""SUPCAD1 · fase 329 · PRUEBA FUNCIONAL de la norma del dueño
«los superpoderes se mueren cuando termina una partida y no se pueden
conservar para la siguiente» — sobre el monolito sellado 3.19.2-SUPCAD1.

PARTE A (reproducción del bug de la FASE 41 original): se arman ventanas de
poderes NUEVOS (oscuridad 20 s era el caso peor) y se ejecuta SOLO
_megaNormReset() — lo que el hook hacía ANTES del parche — para demostrar que
los relojes cruzaban vivos al partido siguiente.

PARTE B (certificación de la cura): mismas ventanas armadas + arsenal + 
_megaActivaId, y startMatch COMPLETO (el camino real de «Siguiente juego» /
auto-revancha / menú / online) — el hook debe dejar TODO a cero: relojes de
los 9 nuevos, los 7 viejos, matriz de cargas, icono y _megaActivaId.

Servidor: estático sobre public/ (el juego vive en un HTML único; los
campeonatos se traen por fetch relativo). Navegador headless chromium con
SwiftShader (patrón de los QA del proyecto).

4xx tolerados (ronda 11 + PERF1, patrón deploy_pages.py): /api/ (telemetría
local en el sitio estático), /socket.io (sondeo), /favicon.ico.
Uso: python3 scripts/_supcad1_prueba.py <raiz_del_clon>
"""
import asyncio
import sys
import threading
import functools
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path


class Silencioso(SimpleHTTPRequestHandler):
    def log_message(self, fmt, *args):
        pass

RAIZ = Path(sys.argv[1]) if len(sys.argv) > 1 else Path('/home/z/my-project')
PUBLICO = RAIZ / 'public'
PUERTO = 3123

ok = fails = 0


def chk(cond, label):
    global ok, fails
    print(('  ✓ ' if cond else '  ✗ FALLO: ') + label)
    if cond:
        ok += 1
    else:
        fails += 1


NUEVOS = ['_oscuridadT', '_cronoT', '_fenixT', '_prismaT', '_ondaT',
          '_salvaT', '_anclaT', '_bolalocaT']
VIEJOS = ['_megaT', '_efectoT', '_imanT', '_portalT', '_clonT', '_redT',
          '_elecT']


async def main():
    handler = functools.partial(Silencioso, directory=str(PUBLICO))
    srv = ThreadingHTTPServer(('127.0.0.1', PUERTO), handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    print(f'== servidor estático :{PUERTO} sobre {PUBLICO} ==')

    from playwright.async_api import async_playwright
    async with async_playwright() as p:
        browser = await p.chromium.launch(args=[
            '--enable-unsafe-swiftshader',
            '--autoplay-policy=no-user-gesture-required',
        ])
        page = await browser.new_page(viewport={'width': 1280, 'height': 800})
        errores = []
        cerror = []
        p4xx = []
        page.on('pageerror', lambda e: errores.append(str(e)))
        page.on('console', lambda m: cerror.append(m.text) if m.type == 'error' else None)
        page.on('response', lambda r: p4xx.append(f'{r.status} {r.url}')
                if r.status >= 400 else None)

        print('== CARGA del monolito sellado ==')
        await page.goto(f'http://127.0.0.1:{PUERTO}/game.html',
                        wait_until='domcontentloaded')
        await page.wait_for_function(
            "() => window.__PP_GAME && window.__PP_VERSION", timeout=60000)
        ver = await page.evaluate("window.__PP_VERSION || ''")
        chk(ver == '3.19.2-SUPCAD1', f'__PP_VERSION = {ver!r}')

        # el hook debe estar enchufado: la cortina tras el normReset
        enchufado = await page.evaluate(
            "() => { const g = window.__PP_GAME;"
            "  return /_poderesCortina/.test(Function.prototype.toString"
            "            .call(g.rules.onMatchStart || (() => {}))); }")
        # onMatchStart es una flecha que referencia this._poderesCortina —
        # la prueba REAL es la parte B; esto es sólo humo del cableado.
        print(f'  · cableado onMatchStart visible: {enchufado}')

        # ================================================== PARTE A: EL BUG
        print('== PARTE A · _megaNormReset SOLO (lo que hacía el hook ANTES) ==')
        bug = await page.evaluate("""() => {
          const g = window.__PP_GAME;
          const armar = () => {
            g._oscuridadT = 15; g._oscuridadWarn = false; g._oscuridadTickN = 0;
            g._cronoT = 8;     g._fenixT = 5;    g._prismaT = 7;
            g._ondaT = 3;      g._salvaT = 6;    g._anclaT = 9;
            g._bolalocaT = 4;  g._portalT = 5;
            g._megaMatriz.length = 0;
            g._megaMatriz.push({ id: 'oscuridad', n: 1 }, { id: 'crono', n: 2 });
            g._megaActivaId = 'oscuridad';
          };
          armar();
          try { g._megaNormReset(); } catch (e) { return { err: String(e) }; }
          return { oscuridadT: g._oscuridadT, cronoT: g._cronoT,
                   fenixT: g._fenixT, portalT: g._portalT,
                   matriz: g._megaMatriz.length,
                   activa: g._megaActivaId };
        }""")
        if 'err' in bug:
            chk(False, f'parte A sin excepción ({bug["err"]})')
        else:
            chk(bug['portalT'] == 0, f"viejo portal drenado por _megaNormReset "
                f"({bug['portalT']})")
            chk(bug['oscuridadT'] == 15 and bug['cronoT'] == 8 and
                bug['fenixT'] == 5, f"BUG REPRODUCIDO: los NUEVOS cruzan vivos "
                f"(oscuridad {bug['oscuridadT']} s · crono {bug['cronoT']} s · "
                f"fenix {bug['fenixT']} s)")
            chk(bug['matriz'] == 0, f"arsenal (matriz de cargas) recogido "
                f"({bug['matriz']} entradas)")
        # limpiar el estado sucio de la parte A con la MISMA cura del hook
        await page.evaluate("() => { const g = window.__PP_GAME;"
                            " try { g._poderesCortina(); } catch (e) {} }")

        # ================================================== PARTE B: LA CURA
        print('== PARTE B · startMatch COMPLETO (el camino real) ==')
        cura = await page.evaluate("""() => {
          const g = window.__PP_GAME;
          g._oscuridadT = 15; g._oscuridadWarn = false; g._oscuridadTickN = 0;
          g._cronoT = 8;     g._cronoWarn = false;  g._cronoTickN = 0;
          g._fenixT = 5;     g._fenixWarn = false;  g._fenixTickN = 0;
          g._prismaT = 7;    g._prismaGuiaT = 2;
          g._ondaT = 3;      g._ondaFlojoT = 1;     g._ondaShakeT = 1;
          g._salvaT = 6;     g._anclaT = 9;         g._anclaFlashT = 1;
          g._bolalocaT = 4;  g._bolalocaReloj = 3;
          g._portalT = 5;    g._megaT = 12;         g._efectoT = 7;
          g._imanT = 6;      g._clonT = 9;          g._redT = 4;  g._elecT = 8;
          g._megaMatriz.length = 0;
          g._megaMatriz.push({ id: 'oscuridad', n: 1 }, { id: 'crono', n: 2 },
                             { id: 'mega', n: 3 });
          g._megaActivaId = 'oscuridad';
          const t0 = performance.now();
          try { g.rules.startMatch('match'); } catch (e) {
            return { err: String(e) };
          }
          const ms = performance.now() - t0;
          const rel = (n) => g[n];
          return { ms,
            oscuridadT: rel('_oscuridadT'), cronoT: rel('_cronoT'),
            fenixT: rel('_fenixT'), prismaT: rel('_prismaT'),
            ondaT: rel('_ondaT'), salvaT: rel('_salvaT'),
            anclaT: rel('_anclaT'), bolalocaT: rel('_bolalocaT'),
            portalT: rel('_portalT'), megaT: rel('_megaT'),
            efectoT: rel('_efectoT'), imanT: rel('_imanT'),
            clonT: rel('_clonT'), redT: rel('_redT'), elecT: rel('_elecT'),
            matriz: g._megaMatriz.length, activa: g._megaActivaId,
            state: g.rules.state };
        }""")
        if 'err' in cura:
            chk(False, f'startMatch sin excepción ({cura["err"]})')
        else:
            for k in NUEVOS:
                chk(cura[k[1:]] == 0, f'nuevo {k} = {cura[k[1:]]} (muere con la partida)')
            for k in VIEJOS:
                chk(cura[k[1:]] == 0, f'viejo {k} = {cura[k[1:]]} (norma FASE 41 intacta)')
            chk(cura['matriz'] == 0, f'matriz de cargas vacía '
                f"({cura['matriz']} entradas)")
            chk(cura['activa'] is None, f'_megaActivaId = {cura["activa"]!r}')
            chk(cura['state'] in ('serve', 'point', 'rally'),
                f"árbitro renacido limpio (state={cura['state']!r})")
            chk(cura['ms'] < 50, f'startMatch barato ({cura["ms"]:.1f} ms)')

        # ================================== HIGIENE DEL NAVEGADOR (norma PR)
        print('== HIGIENE (norma de PR: cero pageerror) ==')
        chk(len(errores) == 0, f'0 pageerror ({len(errores)})'
            + (': ' + ' | '.join(errores[:3]) if errores else ''))
        tolerados = ('/api/', '/socket.io', '/favicon.ico',
                     '/assets/ui/UI_Default/Shop/shop_en.png',
                     # externos del juego vivo (telemetría/presencia hacia el
                     # backend real): en el sandbox sin backend caen y NO son
                     # recursos del repo (ronda 11: en localhost la telemetría
                     # se tolera; aquí además CORS bloquea el Worker real)
                     'api.restful-api.dev', 'crazypp.kendra.es')
        duros = [u for u in p4xx if not any(t in u for t in tolerados)]
        chk(len(duros) == 0, f'0 4xx fuera de la lista tolerada ({len(duros)})'
            + (': ' + ' | '.join(duros[:3]) if duros else ''))
        if cerror:
            print('  · console.error registrados (informativo):')
            for t in cerror[:5]:
                print(f'      - {t[:160]}')

        await browser.close()
    srv.shutdown()
    print(f'== RESULTADO: {ok} OK · {fails} FALLO ==')
    sys.exit(1 if fails else 0)


if __name__ == '__main__':
    asyncio.run(main())
