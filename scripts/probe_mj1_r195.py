#!/usr/bin/env python3
"""MJ1 · probe visual del menú MULTIJUGADOR rediseñado (v3.7.9-MJ1).
Arranca el juego en vivo (SwiftShader), mockea el pulso social con fichas
de jugadores (marcos/avatares/países/ELO/XP reales del catálogo) y:
  1 · LANDING multi dos columnas: 4 accesos + tarjetas enmarcadas
      (marco+avatar grandes · nombre+bandera+nivel · ELO · XP · acciones)
  2 · BUSCAR RIVAL: teclado real (clics bkey) filtra por texto
  3 · AMIGOS: conectado (INVITAR+QUITAR) y offline (QUITAR), sin caja
Salidas: scripts/probe_out/mj1_*.png + resumen PASS/FAIL."""
import asyncio
import base64
import http.server
import socketserver
import threading
import functools
import sys
from pathlib import Path
from PIL import Image

RAIZ = Path(__file__).resolve().parent.parent   # el REPO vivo (antes: fósil — servía 404)
SAL = RAIZ / 'scripts' / 'probe_out'
SAL.mkdir(exist_ok=True)
PUERTO = 3018


def sirve():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler,
                                directory=str(RAIZ / 'public'))
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(('127.0.0.1', PUERTO), handler) as httpd:
        httpd.serve_forever()


async def main():
    hilo = threading.Thread(target=sirve, daemon=True)
    hilo.start()
    import time as _t
    for _ in range(30):
        try:
            import socket as _s
            _s.create_connection(('127.0.0.1', PUERTO), 0.3).close()
            break
        except OSError:
            _t.sleep(0.2)
    from playwright.async_api import async_playwright
    res = {'errores': []}
    async with async_playwright() as p:
        b = await p.chromium.launch(args=[
            '--enable-unsafe-swiftshader',
            '--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width': 1280, 'height': 800})
        pg.on('pageerror', lambda e: res['errores'].append(str(e)[:200]))
        await pg.add_init_script(
            "localStorage.setItem('pp_lang','es');"
            "localStorage.setItem('pp_perfil_v1',"
            "'{\"pais\":\"ES\",\"marco\":\"oro\",\"avatar\":\"pinguino\","
            "\"nombre\":\"JAVIER\"}');")
        await pg.goto(f'http://127.0.0.1:{PUERTO}/game.html',
                      wait_until='domcontentloaded')
        await pg.wait_for_function(
            '() => window.__PP_GAME && window.__PP_VERSION', timeout=60000)
        await pg.wait_for_timeout(2000)

        # volcado del LIENZO VIRTUAL (diseño pintado a 3696×1400)
        async def volca(nombre):
            b64 = await pg.evaluate(
                "() => window.__PP_GAME.menuCanvas.toDataURL('image/png')")
            (SAL / nombre).write_bytes(
                base64.b64decode(b64.split(',', 1)[1]))
            im = Image.open(SAL / nombre)
            im.thumbnail((1400, 1400))
            im.save(SAL / ('mini_' + nombre))

        async def clic(id_rect):
            return await pg.evaluate("""(id) => {
              const g = window.__PP_GAME;
              const i = g.menuRects.findIndex(r => r.id === id);
              if (i < 0) return { ok: false, why: 'sin rect ' + id };
              g.menuClick(i);
              return { ok: true };
            }""", id_rect)

        async def audita_rects(nombre):
            """MJ1b · auditoría de solapes: ningún rect debe pisar a otro
            (solape real > 6 px en ambos ejes) en las cartelas auditadas."""
            return await pg.evaluate("""(nombre) => {
              const rs = window.__PP_GAME.menuRects || [];
              const mal = [];
              for (let i = 0; i < rs.length; i++) {
                for (let j = i + 1; j < rs.length; j++) {
                  const a = rs[i], b = rs[j];
                  const ox = Math.min(a.x + a.w, b.x + b.w) -
                    Math.max(a.x, b.x);
                  const oy = Math.min(a.y + a.h, b.y + b.h) -
                    Math.max(a.y, b.y);
                  if (ox > 6 && oy > 6) {
                    mal.push(a.id + ' × ' + b.id +
                      ' (' + Math.round(ox) + '×' + Math.round(oy) + ')');
                  }
                }
              }
              return { page: nombre, n: rs.length, solapes: mal,
                       limpio: mal.length === 0 };
            }""", nombre)

        # ── 1 · LANDING con el pulso mockeado (4 fichas: yo + libre +
        #        sala pública + en juego)
        r1 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          if (!g || !g.social) return { ok: false, why: 'sin social' };
          g.social.on = true; g.social.onlineOk = true;
          g.social.nOnline = 3; g.social.pid = 'probe-yo-1';
          g.social.lista = [
            { pid: 'probe-r2', n: 'Jugador', av: 'pinguino', pais: 'EN',
              mc: 'coral', elo: 1000, xp: 100, st: '', code: '',
              mj: 'normal', vis: 'pri', hace: 0 },
            { pid: 'probe-r3', n: 'Anfitrion', av: 'pinguino', pais: 'MX',
              mc: 'jade', elo: 1240, xp: 540, st: 'sala', vis: 'pub',
              code: 'AB12CD', mj: 'normal', hace: 3 },
            { pid: 'probe-r4', n: 'EnJuego', av: 'pinguino', pais: 'AR',
              mc: 'acero', elo: 980, xp: 90, st: 'juego', vis: 'pri',
              code: '', mj: 'normal', hace: 8 },
          ];
          if (g.stats && g.stats.data) {
            g.stats.data.elo = 990; g.stats.data.xp = 220;
          }
          g.menuPage = 'multi'; g.menuOpen = true;
          if (typeof g.anchorMenu === 'function') g.anchorMenu(true);
          g.drawMenu();
          return { ok: true, page: g.menuPage,
                   filas: g._mjmsFilas().length };
        }""")
        res['landing'] = r1
        await pg.wait_for_timeout(900)     # arte de avatares/marcos
        await volca('mj1_canvas_landing.png')
        res['rects_landing'] = await pg.evaluate("""() => {
          const ids = window.__PP_GAME.menuRects.map(r => r.id);
          return { buscar: ids.includes('mjbusca'),
                   crear: ids.includes('mjcrear'),
                   codigo: ids.includes('net:join'),
                   amigos: ids.includes('mjamigos'),
                   entrar: ids.includes('mjsal:AB12CD'),
                   invitar: ids.includes('mjinv:probe-r2'),
                   estrella: ids.includes('mjamigos:add:probe-r2'),
                   enJuegoSinAcciones: !ids.includes('mjinv:probe-r4') };
        }""")
        res['rects_landing_solapes'] = await audita_rects('multi')

        # ── MJ1c · SANIDAD DEL ARTE MEDIDO (AVT4b): los bustos y huecos
        #        que mide el cargador deben caer en rangos plausibles —
        #        un busto ~0 (la medalla del avatar es un DISCO relleno y
        #        la 1ª opacidad de cada rayo pegaba en el centro) disparaba
        #        el radio del avatar a ~11k px: rectángulo gigante sobre
        #        el marcador (rotura vista en producción)
        await pg.wait_for_timeout(700)     # onload + medición del arte
        res['arte_medido'] = await pg.evaluate("""() => {
          const bs = Object.values(window.__PP_BUSTOS || {});
          const hs = Object.values(window.__PP_HUECOS || {});
          return { bustosMedidos: bs.length > 0,
                   bustosSanos: bs.every(b => b >= 0.4 && b <= 1.05),
                   huecosSanos: hs.every(h => h >= 0.3 && h <= 0.98) };
        }""")

        # ── 2 · BUSCAR RIVAL: filtro con CLICS reales del teclado
        r2 = await clic('mjbusca')
        res['busca_abre'] = r2
        await pg.wait_for_timeout(300)
        for ch in ('J', 'U', 'G'):
            await clic('bkey:' + ch)
        await pg.wait_for_timeout(300)
        res['busca_filtro'] = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const ids = g.menuRects.map(r => r.id);
          return { q: g._mjBuscaQ, page: g.menuPage,
                   jugadorVisible: ids.includes('mjinv:probe-r2'),
                   anfitrionFuera: !ids.includes('mjinv:probe-r3') &&
                     !ids.includes('mjsal:AB12CD') };
        }""")
        await volca('mj1_canvas_busca.png')

        # ── 2b · CARTELA JUGAR (petición del dueño: botones bien
        #        maquetados y distribuidos, nada pisándose)
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g.menuPage = 'jugar';
          g.drawMenu();
        }""")
        await pg.wait_for_timeout(500)
        res['jugar_solapes'] = await audita_rects('jugar')
        await volca('mj1_canvas_jugar.png')
        # MJ1b · el sonido de fin NO rompe nada (fanfarria/trombón, camino
        # real del sintetizador: kick + bus + blips)
        res['fin_sfx'] = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          if (!g.audio || !g.audio.finSfx) return { ok: false };
          g.audio.finSfx(true);
          g.audio.finSfx(false);
          return { ok: true, marcado: !!g.audio._finSfxLast };
        }""")

        # ── 3 · AMIGOS: conectado (INVITAR+QUITAR) y offline (QUITAR)
        await pg.evaluate("""() => {
          localStorage.setItem('pp_amigos_v1', JSON.stringify([
            { pid: 'probe-r2', n: 'Jugador', av: 'pinguino', pais: 'EN',
              mc: 'coral', elo: 1000, xp: 100, desde: 1 },
            { pid: 'probe-r9', n: 'AmigaLejos', av: 'pinguino', pais: 'AR',
              mc: '', elo: 800, xp: 50, desde: 1 },
          ]));
          const g = window.__PP_GAME;
          g._mjBuscaQ = '';
          g.menuPage = 'mjamigos';
          g.drawMenu();
        }""")
        await pg.wait_for_timeout(300)
        res['amigos'] = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const ids = g.menuRects.map(r => r.id);
          return { page: g.menuPage,
                   vivoInvitar: ids.includes('mjinv:probe-r2'),
                   vivoQuitar: ids.includes('mjamigos:quit:probe-r2'),
                   offQuitar: ids.includes('mjamigos:quit:probe-r9'),
                   offSinInvitar: !ids.includes('mjinv:probe-r9') };
        }""")
        res['amigos_solapes'] = await audita_rects('mjamigos')
        await volca('mj1_canvas_amigos.png')
        await b.close()

    ok = True
    for k, v in res.items():
        if k == 'errores':
            ok = ok and len(v) == 0
            print(f'  {k}: {len(v)} pageerror(es)', v[:2])
        elif isinstance(v, dict):
            mal = [kk for kk, vv in v.items() if vv is False]
            if mal:
                ok = False
                print(f'  ✗ {k}: fallos {mal} · {v}')
            else:
                print(f'  ✓ {k}')
        else:
            print(f'  · {k}: {v}')
    print('PROBE MJ1:', 'PASS' if ok else 'FAIL')
    return 0 if ok else 1


sys.exit(asyncio.run(main()))
