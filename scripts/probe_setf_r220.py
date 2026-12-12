#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""SETF1 · fase 220 · sonda de la FANFARRIA DEL FIN + CARTELA «NUEVO SET»
+ ICONOS del resumen (peticiones del dueño):
  · «Cometí un error en el mockup anterior, me faltó poner los iconos de
    monedas y experiencia que ahora sí están» → fila RESUMEN con
    ico_monedas + ico_XP junto a +250 / +75 XP (mockup medido).
  · «En la victoria se disparará el confetí y suena un sonido de victoria»
    → confeti garantizado en TODOS los caminos (fanfareWin firmado en
    _finAbre — el invitado v2 no pasaba por startFanfare y no lo tenía).
  · «Con la derrota … la imagen de la copa se desintegra en trocitos que
    desaparecen y queda solo el cartel con el texto DERROTA» → la copa
    (webp y 105..398) se rompe en piezas que vuelan y se funden; la banda
    ¡DERROTA! (webp y 400..663) queda intacta sobre el azul de la cartela.
  · fase 274 · SET2 (petición del dueño): «el panel de Nuevo set se elimina
    completamente; en su lugar un texto con la tipografía corporativa a 1
    metro sobre el centro de la mesa, "New SET" o "Nuevo SET». Aparece en
    0,5 s, se mantiene 2 s, desaparece en 0,5 s. Ojo con la profundidad:
    ha de verse por encima del marcador del fondo y de sus textos» →
    TEXTO Outfit 800 en canvas (1200×300, blanco con sombra suave) SIN
    deslizamiento: funde 0,5 s · sostiene 2 s · funde 0,5 s, clavado en
    (0, 1,76, −1,6) y renderOrder 12 — SOBRE el marcador (panel 10 ·
    reloj/mensaje 11 de AUDIT8) y el confeti (6) / fanfarria (5).
Camino REAL (como probe_btn1_r219): partido contra la CPU a bestOf 3.
La trayectoria del SET se mide CONGELANDO el tic del bucle vivo
(g.setBanner.update → no-op) y bombeando dt exactos — determinista.
Salidas: scripts/probe_out/setf_*.png + resumen PASS/FAIL."""
import asyncio
import base64
import functools
import http.server
import io
import socketserver
import threading
from pathlib import Path

from PIL import Image

RAIZ = Path(__file__).resolve().parent.parent
SAL = RAIZ / 'scripts' / 'probe_out'
SAL.mkdir(exist_ok=True)
PUERTO = 3121


def sirve():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler,
                                directory=str(RAIZ / 'public'))
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(('127.0.0.1', PUERTO), handler) as httpd:
        httpd.serve_forever()


async def lienzo(pg):
    b64 = await pg.evaluate(
        "() => window.__PP_GAME.fanfareBanner.canvas.toDataURL('image/png')")
    return Image.open(io.BytesIO(
        base64.b64decode(b64.split(',', 1)[1]))).convert('RGB')


def cuenta(im, x0, y0, x1, y1, paso=2, test=None):
    n = tot = 0
    for y in range(y0, y1, paso):
        for x in range(x0, x1, paso):
            tot += 1
            if test and test(im.getpixel((x, y))):
                n += 1
    return n, tot


def es_dorado(px):
    r, g, b = px
    return r > 160 and g > 105 and b < 140 and r > b + 40


def es_fondo(px):
    r, g, b = px
    return r < 14 and g < 20 and 30 < b < 70


async def main():
    hilo = threading.Thread(target=sirve, daemon=True)
    hilo.start()
    import socket as _s
    import time as _t
    for _ in range(30):
        try:
            _s.create_connection(('127.0.0.1', PUERTO), 0.3).close()
            break
        except OSError:
            _t.sleep(0.2)
    from playwright.async_api import async_playwright
    res = {'errores': []}
    fallos = []

    def afirmar(nombre, cond, detalle=''):
        res[nombre] = 'PASS' if cond else f'FAIL {detalle}'
        if not cond:
            fallos.append(nombre)

    async with async_playwright() as p:
        b = await p.chromium.launch(args=[
            '--enable-unsafe-swiftshader',
            '--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width': 1280, 'height': 800})
        pg.on('pageerror', lambda e: res['errores'].append(str(e)[:220]))
        await pg.add_init_script("localStorage.setItem('pp_lang','es');"
            "localStorage.setItem('pp_perfil_v1','{\"pais\":\"ES\"}');"
            "localStorage.setItem('pp_player_name','Xavier');")
        await pg.goto(f'http://127.0.0.1:{PUERTO}/game.html',
                      wait_until='domcontentloaded')
        await pg.wait_for_function(
            '() => window.__PP_GAME && window.__PP_VERSION', timeout=60000)
        await pg.wait_for_timeout(2500)
        res['version'] = await pg.evaluate('() => window.__PP_VERSION')
        # fase 273 · sello DINÁMICO (el fijado a 3.11.37-R258 caducaba en
        # cada bump — el árbol de VERSION.json es la única fuente)
        import json as _json
        ver_json = _json.loads(
            (RAIZ / 'src' / 'game' / 'VERSION.json').read_text())['version']
        afirmar('version_setf1', res['version'] == ver_json,
                f'{res["version"]} (esperado {ver_json})')

        # ══ 1 · CARTELA «NUEVO SET» — victoria del juego 1 de la serie ══
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          window.__pp2DPlay = true;
          if (g.inHall) { try { g.exitHall(); } catch (e) { /* */ } }
          try { g.closeMenu(); } catch (e) { /* */ }
          g.mode = 'match';
          g.rules.mode = 'match';
          g.rules.startMatch('match');
          g.rules.bestOf = 3;
          g.resetToss();
        }""")
        await pg.wait_for_timeout(1200)
        # CONGELA el tic del bucle vivo ANTES de ganar el set (el vigilante
        # del animate ya dispararía la cartela por su cuenta) — todo el
        # recorrido se bombea con dt exactos (determinista)
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g.__setUpdReal = g.setBanner.update;
          g.setBanner.update = () => {};
        }""")
        # gana el SET 1 (11-0): el árbitro hace gameNo++ SIN cerrar la serie
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g.rules.scorePlayer = 11; g.rules.scoreAi = 0;
          g.rules.applyPoint('player', 'out');
        }""")
        await pg.wait_for_timeout(300)
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          for (let i = 0; i < 6; i++) g.processIntents(g.rules.update(0.5));
        }""")
        prev = await pg.evaluate("() => window.__PP_GAME.rules.gameNo")
        afirmar('game_no_2', prev == 2, f'gameNo={prev}')
        # el vigilante dispara la cartela (1 comparación — como en animate)
        await pg.evaluate("() => window.__PP_GAME._setBannerVigila()")
        # micro-tic (0,1 ms): el texto ya está pintado (canvas síncrono
        # en dispara — sin carga asíncrona desde fase 274 · SET2)
        await pg.evaluate(
            "() => window.__PP_GAME.__setUpdReal(0.0001)")
        st0 = await pg.evaluate("""() => {
          const g = window.__PP_GAME, s = g.setBanner;
          let px = -1;
          try {
            const im = s.mesh.material.map.image
              .getContext('2d').getImageData(0, 0, 1200, 300).data;
            px = 0;
            for (let i = 3; i < im.length; i += 4) if (im[i] > 200) px++;
          } catch (e) { /* */ }
          return { vis: !!s.mesh.visible, x: s.group.position.x,
            op: s.mesh.material.opacity, y: s.group.position.y,
            z: s.group.position.z, ro: s.mesh.renderOrder,
            esCanvas: !!s.mesh.material.map &&
              !!s.mesh.material.map.image &&
              s.mesh.material.map.image.tagName === 'CANVAS', px };
        }""")
        afirmar('set_nace_fundido_0op',
                abs(st0['x']) < 0.001 and st0['op'] < 0.01 and
                st0['vis'], str(st0))
        afirmar('set_pos_mesa_1m',
                abs(st0['y'] - 1.76) < 0.001 and
                abs(st0['z'] - (-1.6)) < 0.001, str(st0))
        afirmar('set_texto_es_en_canvas',
                st0['esCanvas'] and st0['px'] > 5000,
                f"px_alfa {st0['px']}")
        afirmar('set_renderorder_12', st0['ro'] == 12,
                f"renderOrder={st0['ro']} (marcador panel 10 · reloj/mensaje 11)")
        # trayectoria EXACTA con el tic congelado: dt manuales
        # (fase 274 · SET2: funde 0,5 · sostiene 2 · funde 0,5 — SIN slide)
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const upd = g.__setUpdReal;
          upd(0.25);            // t 0,25 · mitad del fundido de entrada
          g.__setMid = { x: g.setBanner.group.position.x,
            op: g.setBanner.mesh.material.opacity };
          upd(0.25);            // t 0,5 → HOLD
          upd(1.5);             // dentro del HOLD (2 s)
          g.__setHold = { x: g.setBanner.group.position.x,
            op: g.setBanner.mesh.material.opacity };
          upd(0.5);             // HOLD restante → EXIT
          upd(0.25);            // salida · t 0,25
          g.__setSal = { x: g.setBanner.group.position.x,
            op: g.setBanner.mesh.material.opacity };
          upd(0.25);            // t 0,5 → fin, desaparece
          g.__setFin = { vis: !!g.setBanner.mesh.visible,
            x: g.setBanner.group.position.x,
            op: g.setBanner.mesh.material.opacity };
        }""")
        mid = await pg.evaluate("() => window.__PP_GAME.__setMid")
        hold = await pg.evaluate("() => window.__PP_GAME.__setHold")
        sal = await pg.evaluate("() => window.__PP_GAME.__setSal")
        fin = await pg.evaluate("() => window.__PP_GAME.__setFin")
        afirmar('set_funde_entrada_05s',
                abs(mid['x']) < 0.001 and
                abs(mid['op'] - 0.5) < 0.02, str(mid))
        afirmar('set_hold_centro_opaco',
                abs(hold['x']) < 0.001 and hold['op'] > 0.99, str(hold))
        afirmar('set_funde_salida_05s',
                abs(sal['x']) < 0.001 and
                abs(sal['op'] - 0.5) < 0.02, str(sal))
        afirmar('set_desaparece_0op',
                not fin['vis'] and abs(fin['x']) < 0.001 and
                fin['op'] < 0.01, str(fin))
        # RESTAURA el tic del bucle vivo
        await pg.evaluate(
            "() => { window.__PP_GAME.setBanner.update = "
            "window.__PP_GAME.__setUpdReal; }")
        # un enfrentamiento NUEVO (startMatch) NO dispara la cartela
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g.rules.startMatch('match');
          g.rules.bestOf = 3;
          g._setBannerVigila();
        }""")
        st5 = await pg.evaluate(
            "() => !!window.__PP_GAME.setBanner.mesh.visible")
        afirmar('set_no_dispara_en_nuevo_partido', not st5, str(st5))

        # ══ 2 · PANEL DE VICTORIA: iconos del resumen + confeti ══
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g.rules.scorePlayer = 11; g.rules.scoreAi = 0;
          g.rules.applyPoint('player', 'out');
        }""")
        await pg.wait_for_timeout(300)
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          for (let i = 0; i < 6; i++) g.processIntents(g.rules.update(0.5));
        }""")
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g.rules.scorePlayer = 11; g.rules.scoreAi = 0;
          g.rules.applyPoint('player', 'out');
        }""")
        await pg.wait_for_timeout(300)
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          for (let i = 0; i < 6; i++) g.processIntents(g.rules.update(0.5));
        }""")
        await pg.evaluate(
            "() => { const g = window.__PP_GAME;"
            " for (let i = 0; i < 6; i++) g._finVigila(0.5); }")
        await pg.wait_for_timeout(900)
        rvic = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          return { state: g.rules.state, win: g.fanfareWin,
            burst: g.confettiBurst, modo: g.fanfareBanner.mode,
            vis: !!g.fanfareBanner.group.visible };
        }""")
        afirmar('victoria_panel_over',
                rvic.get('state') == 'over' and rvic.get('modo') == 'panel',
                str(rvic))
        afirmar('victoria_confeti_fanfareWin',
                rvic.get('win') is True and rvic.get('burst', 0) > 3,
                str(rvic))
        await pg.evaluate(
            "() => { const g = window.__PP_GAME;"
            " g.confetti.update(0.016, true); }")
        conf = await pg.evaluate(
            "() => !!window.__PP_GAME.confetti.points.visible")
        afirmar('confeti_llueve', conf, str(conf))
        # fila RESUMEN: iconos moneda (280-356) y XP (554-632) DORADOS
        im = await lienzo(pg)
        im.save(SAL / 'setf_panel_victoria.png')
        nC, tC = cuenta(im, 280, 828, 356, 904, test=es_dorado)
        nX, tX = cuenta(im, 554, 828, 632, 904, test=es_dorado)
        afirmar('icono_monedas_dorado', nC >= 60, f'{nC}/{tC}')
        afirmar('icono_xp_dorado', nX >= 60, f'{nX}/{tX}')
        # los textos +250 / +75 XP siguen (blancos junto a los iconos)
        nT, _ = cuenta(im, 400, 850, 500, 890, paso=1,
                       test=lambda q: q[0] > 215 and q[1] > 215 and q[2] > 215)
        afirmar('texto_250_blanco', nT >= 25, f'{nT}')
        nT2, _ = cuenta(im, 672, 850, 810, 890, paso=1,
                        test=lambda q: q[0] > 215 and q[1] > 215 and q[2] > 215)
        afirmar('texto_xp_blanco', nT2 >= 25, f'{nT2}')

        # ══ 3 · PANEL DE DERROTA: la copa se DESINTEGRA ══
        # ENFRENTAMIENTO NUEVO (matchT0 nuevo → _finResetAcum) + DOS juegos
        # perdidos → serie 0-2 → 'over' → panel (camino real)
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g.rules.startMatch('match');
          g.rules.bestOf = 3;
          g.resetToss();
        }""")
        await pg.wait_for_timeout(600)
        for _ in range(2):
            await pg.evaluate("""() => {
              const g = window.__PP_GAME;
              g.rules.scorePlayer = 0; g.rules.scoreAi = 11;
              g.rules.applyPoint('ai', 'out');
            }""")
            await pg.wait_for_timeout(300)
            await pg.evaluate("""() => {
              const g = window.__PP_GAME;
              for (let i = 0; i < 6; i++)
                g.processIntents(g.rules.update(0.5));
            }""")
        await pg.evaluate(
            "() => { const g = window.__PP_GAME;"
            " for (let i = 0; i < 6; i++) g._finVigila(0.5); }")
        await pg.wait_for_timeout(700)
        rder = await pg.evaluate("""() => {
          const g = window.__PP_GAME, fb = g.fanfareBanner;
          return { state: g.rules.state, modo: fb.mode,
            vis: !!fb.group.visible, fx: { activo: fb.fx.activo,
              t: fb.fx.t, piezas: fb.fx.piezas ? fb.fx.piezas.length : 0 } };
        }""")
        afirmar('derrota_panel_over',
                rder.get('state') == 'over' and rder.get('modo') == 'panel'
                and rder.get('vis'), str(rder))
        afirmar('desintegracion_arrancada',
                rder.get('fx', {}).get('activo') is True and
                rder.get('fx', {}).get('piezas') == 84, str(rder))
        afirmar('derrota_sin_confeti',
                await pg.evaluate("() => window.__PP_GAME.fanfareWin")
                is False, '')
        im0 = await lienzo(pg)
        im0.save(SAL / 'setf_panel_derrota_0.png')
        # la copa ENTERA al abrir (región 314..727 × 71..364 con arte ≠ fondo)
        nA, tA = cuenta(im0, 400, 100, 640, 340, test=es_fondo)
        afirmar('copa_entera_al_abrir', nA < tA * 0.5, f'fondo {nA}/{tA}')
        # banda ¡DERROTA! intacta: parche de control (450,520)
        banda0 = [im0.getpixel((450, 520)), im0.getpixel((600, 560)),
                  im0.getpixel((340, 470))]
        # avanza la desintegración hasta el FINAL (retraso 0,55 + dur 1,9
        # + vida 1,05 + margen → 3,8 s) — el bucle vivo también empuja:
        # es determinista por t, bombear hasta fx.fin
        for _ in range(260):
            hecho = await pg.evaluate("""() => {
              const g = window.__PP_GAME;
              g.fanfareBanner.updatePanelFx(1/60);
              return g.fanfareBanner.fx.fin;
            }""")
            if hecho:
                break
        await pg.wait_for_timeout(200)
        im2 = await lienzo(pg)
        im2.save(SAL / 'setf_derrota_fin.png')
        nF, tF = cuenta(im2, 314, 71, 727, 364, test=es_fondo)
        afirmar('copa_desaparecida_azul', nF >= tF * 0.94, f'{nF}/{tF}')
        banda1 = [im2.getpixel((450, 520)), im2.getpixel((600, 560)),
                  im2.getpixel((340, 470))]
        banda_ok = all(abs(a[0]-b[0]) < 3 and abs(a[1]-b[1]) < 3 and
                       abs(a[2]-b[2]) < 3 for a, b in zip(banda0, banda1))
        afirmar('banda_derrota_intacta', banda_ok,
                f'{banda0} → {banda1}')
        # la desintegración SOBREVIVE a una repinta de hover (determinista)
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g._finHover = [0, -1];
          g.fanfareBanner.repinta();
        }""")
        im3 = await lienzo(pg)
        nR, tR = cuenta(im3, 314, 71, 727, 364, test=es_fondo)
        afirmar('desintegracion_sobrevive_repinta', nR >= tR * 0.94,
                f'{nR}/{tR}')

        res['errores_n'] = len(res['errores'])
        afirmar('pageerrors_0', not res['errores'],
                ' · '.join(res['errores'][:3]))

    print('\n═══ SONDA SETF1 · fase 220 ═══')
    ok = 0
    for k, v in res.items():
        if k == 'errores':
            continue
        marca = '✓' if v == 'PASS' else ('·' if k in
                                         ('version', 'errores_n') else '✗')
        print(f'  {marca} {k}: {v}')
        if v == 'PASS':
            ok += 1
    total = sum(1 for k, v in res.items()
                if k not in ('errores', 'version', 'errores_n'))
    print(f'RESULTADO: {ok}/{total} PASS' +
          (f' · FALLOS: {fallos}' if fallos else ''))
    raise SystemExit(1 if fallos else 0)


if __name__ == '__main__':
    asyncio.run(main())
