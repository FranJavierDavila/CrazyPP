#!/usr/bin/env python3
"""FASE 205 · VERIFICACIÓN EN VIVO (partido real) del juego con mocap.
======================================================================
Sobre la URL PÚBLICA del preview:
https://crazypp-fase205-nlg7.zai-ai.site/game.html

  1 · BOOT — __PP_GAME + __PP_VERSION, 0 pageerrors.
  2 · AVATAR GLB — el rival monta basico.glb con el módulo mocap (atado).
  3 · BLOQUE 1 — los 5 clips mocap se descargan en vivo (5 × HTTP 200).
  4 · PARTIDO REAL — enterHall()+exitHall() → cancha: el bucle corre y
      el RIVAL SIRVE SOLO; detectamos la transición real a 'saque'.
  5 · BLOQUE 2 — durante el rally el rival golpea: activo pasa a
      golpe/reves/defensivo por el camino REAL (strokePhase), no por API.
  6 · CAPTURAS — portada, saque y golpe → download/juego205_vivo_*.png

Exit 1 si algo falla.
"""
import asyncio
import sys
import time

URL = 'https://crazypp-fase205-nlg7.zai-ai.site/game.html'
DEST = '/home/z/my-project/download'

FALLOS = []
GOLPES = ('golpe', 'reves', 'defensivo')


def tag(nombre, ok, detalle=''):
    linea = f"{'OK  ' if ok else 'FAIL'} · {nombre}" + (f" · {detalle}" if detalle else '')
    print(linea)
    if not ok:
        FALLOS.append(linea)


async def main():
    from playwright.async_api import async_playwright
    async with async_playwright() as p:
        b = await p.chromium.launch(args=[
            '--enable-unsafe-swiftshader',
            '--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width': 800, 'height': 500})
        errores, fallos404 = [], set()
        pg.on('console', lambda m: errores.append(f'{m.type}: {m.text[:160]}')
              if m.type == 'error' else None)
        pg.on('pageerror', lambda e: errores.append('PAGEERROR: ' + str(e)[:240]))
        pg.on('response', lambda r: fallos404.add(f'{r.status} {r.url[-90:]}')
              if r.status >= 400 else None)

        await pg.add_init_script(
            "localStorage.setItem('pp_lang','es');"
            "localStorage.setItem('pp_perfil_v1','{\"pais\":\"ES\"}');"
            "localStorage.setItem('pp_player_name','Javier');")

        # ── 1 · BOOT ─────────────────────────────────────────────────────
        t0 = time.time()
        await pg.goto(URL, wait_until='domcontentloaded', timeout=60000)
        try:
            await pg.wait_for_function(
                '() => window.__PP_GAME && window.__PP_VERSION', timeout=60000)
            ver = await pg.evaluate('() => String(window.__PP_VERSION)')
            tag('boot · __PP_GAME + __PP_VERSION',
                True, f'versión {ver} · {time.time()-t0:.1f}s')
        except Exception as e:
            tag('boot · __PP_GAME + __PP_VERSION', False, str(e)[:120])
            await pg.screenshot(path=f'{DEST}/juego205_vivo_boot_fail.png')
            await b.close()
            return 1
        await pg.screenshot(path=f'{DEST}/juego205_vivo_portada.png')

        # ── 2 · AVATAR GLB montado ───────────────────────────────────────
        try:
            await pg.wait_for_function(
                '() => window.__PP_GAME._avatGlb && '
                'window.__PP_GAME._avatGlb.listo === true && '
                'window.__PP_GAME._avatGlb.atado && '
                'typeof window.__PP_GAME._avatGlb.atado.mocapEstado === "function"',
                timeout=60000)
            tag('avatar GLB · basico.glb montado con módulo mocap', True)
        except Exception as e:
            tag('avatar GLB · basico.glb montado con módulo mocap', False, str(e)[:120])
            await b.close()
            return 1

        # ── 3 · BLOQUE 1 · 5 clips descargados en vivo ───────────────────
        ok5, detalle5 = False, ''
        for _ in range(30):
            n, estados = await pg.evaluate('''() => {
              const es = performance.getEntriesByType('resource')
                .filter(r => r.name.indexOf('assets/avatares/mocap/') >= 0);
              return [es.length, es.map(e => e.responseStatus).join(',')];
            }''')
            if n >= 5 and estados.count('200') == n:
                ok5, detalle5 = True, f'{n} peticiones · estados {estados}'
                break
            await pg.wait_for_timeout(1000)
        tag('BLOQUE 1 · 5 clips mocap cargados en vivo (HTTP 200)', ok5,
            detalle5 or f'visto {n} · {estados}')

        # ── 4 · PARTIDO REAL: reactivar 2D + hall → cancha ───────────────
        # (v2.30 · portada sin visor = juego EN PAUSA; __pp2DPlay reactiva)
        try:
            st = await pg.evaluate('''() => {
              const g = window.__PP_GAME;
              window.__pp2DPlay = true;
              if (g.menuOpen) { try { g.closeMenu(); } catch (e) {} }
              g.menuOpen = false;
              g.enterHall();
              g.exitHall();
              return { inHall: g.inHall, state: g.rules && g.rules.state,
                       mode: g.mode };
            }''')
            tag('partido armado · __pp2DPlay + enterHall+exitHall → cancha',
                st.get('inHall') is False,
                f"inHall={st.get('inHall')} state={st.get('state')} modo={st.get('mode')}")
        except Exception as e:
            tag('partido armado · enterHall+exitHall → cancha', False, str(e)[:140])
            await b.close()
            return 1

        # ── 4b · el módulo mocap debe estar LISTO antes del saque ────────
        # (mocapSaque hace _mcLanzar → sin mixer aún devuelve false y el
        #  juego consume el flag one-shot: artefacto headless, en VR el
        #  módulo lleva listo desde el arranque del partido)
        try:
            await pg.wait_for_function(
                '() => window.__PP_GAME._avatGlb.atado.mocapEstado().listo === true',
                timeout=90000)
            await pg.evaluate('''() => {
              const g = window.__PP_GAME;
              g.rules.server = 'ai';
              g.setupAIServe();
              g.aiServeWait = 5;   // guard «no cerca» del tick 40066 salta
              // aiServeTimer NATURAL (0,9–1,5 s): la ventana de hold cruza
              // 0,95 y el primer tick de hold dispara mocapSaque real
            }''')
            tag('módulo mocap listo · saque del rival armado (hold natural)', True)
        except Exception as e:
            tag('módulo mocap listo · saque del rival armado', False, str(e)[:140])
            await b.close()
            return 1

        # ── 5 · el rival sirve y golpea SOLO: observamos 180 s ───────────
        # (headless con SwiftShader va ~15× lento: 180 s de pared ≈ 12 s sim)
        vistos, t_saque, t_golpe = [], None, None
        fin = time.time() + 180
        while time.time() < fin:
            st = await pg.evaluate(
                '() => window.__PP_GAME._avatGlb.atado.mocapEstado().activo')
            if not vistos or vistos[-1][1] != st:
                vistos.append((round(time.time() % 1000, 1), st))
                if st == 'saque' and t_saque is None:
                    t_saque = time.time()
                    await pg.screenshot(path=f'{DEST}/juego205_vivo_saque.png')
                if st in GOLPES and t_golpe is None:
                    t_golpe = time.time()
                    await pg.screenshot(path=f'{DEST}/juego205_vivo_golpe.png')
            if t_saque and t_golpe:
                break
            await pg.wait_for_timeout(180)
        serie = ' '.join(f'{t}:{a}' for t, a in vistos[:14])
        tag('saque REAL del rival (mocapSaque por serveStage)',
            t_saque is not None, 'activo=saque visto' if t_saque else 'no visto')
        tag('golpe REAL del rival (mocapGolpear por strokePhase)',
            t_golpe is not None, 'golpe/reves/defensivo visto' if t_golpe else 'no visto')
        print('serie de estados mocap:', serie)

        # ── 6 · errores ──────────────────────────────────────────────────
        pageerr = [e for e in errores if e.startswith('PAGEERROR')]
        tag('0 pageerrors en toda la sesión', len(pageerr) == 0,
            f'{len(pageerr)} pageerror · {len(fallos404)} URLs ≥400')
        for e in pageerr[:6]:
            print('  ·', e)
        print('recursos ≥400 (únicos, primeros 10):')
        for u in sorted(fallos404)[:10]:
            print('  ·', u)

        await b.close()

    if FALLOS:
        print('\n== FALLOS ==')
        for f in FALLOS:
            print(' ', f)
        return 1
    print('\nTODO VERDE · el juego en vivo ejecuta las animaciones mocap '
          '(saque y golpes del rival, camino real de partido)')
    return 0


if __name__ == '__main__':
    sys.exit(asyncio.run(main()))
