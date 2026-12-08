#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""MAPA1 · fase 221 · sonda del GATE «NUEVO SET» + PUNTITOS que se CALIENTAN
+ BOTÓN DETALLE + MAPA DE CALOR REAL (peticiones del dueño):
  · «debemos asegurar que la partida no se reanude hasta que el cartel haya
    salido de pantalla y al menos 2 segundos más tarde podrá reanudarse el
    juego» → gate de dos fases: cartel EN PANTALLA (fase 1) y gracia de 2 s
    (fase 2); tossFromHand cerrado mientras el gate dura (física intacta).
  · «en el panel de estadísticas el mapa de calor los puntitos deberían ser
    más pequeños y cuando unos coinciden encima de otros deberían ir
    "calentándose", es decir pasado de un tono azulado a un tono cálido
    llegando al rojo» → heatRadP 16 (era 30) + densidad local con saturación
    1-exp(-n/k) sobre el gradiente térmico continuo (azul→cian→verde→
    amarillo→naranja→rojo): 1 bote azul-cian · 6 apilados rojo.
  · «al lado de la mesa podemos disponer de un botón que diga Detalle y que
    construya un verdadero mapa de calor» → botón fin:detalle en la cartela
    (azul → naranja al apuntar) + createHeatmapMesa: anillo de impactos con
    el PUNTO REAL DE CONTACTO (e.contacto de la física, sin tocar CCD),
    rejilla 128×64, gaussiano separable, CanvasTexture 512×256 sobre plano
    de las dimensiones EXACTAS de la mesa a +4,5 mm, modos todos/tu/rival,
    reset sin recargar y rehorneado ≤10 Hz sólo visible+ sucio.
Camino REAL (probe_setf_r220): partido contra la CPU a bestOf 3; la
trayectoria del SET se bombea con dt exactos (tic congelado) — determinista.
Salidas: scripts/probe_out/mapa_*.png + resumen PASS/FAIL."""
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
PUERTO = 3122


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


def es_azulado(px):
    r, g, b = px
    return b > r and g >= r


def es_caliente(px):
    # blanco saturado (núcleo del apilado aditivo) o anillo rosa-rojo
    r, g, b = px
    return r >= 250 and r >= b and r - g > 40


def es_fondo_mesa(px):
    r, g, b = px
    return abs(r - 20) <= 10 and abs(g - 69) <= 10 and abs(b - 156) <= 10


def es_naranja(px):
    r, g, b = px
    return r > 200 and 110 < g < 200 and b < 120


def es_pildora_azul(px):
    r, g, b = px
    return b > r and b > 110


# maqueta de la cartela SOBRE el banner 1024×1024 (misma aritmética del
# pintor _finCartela: hC 1008 · wC 708 · kC 708/972)
HC, YC = 1008, 8
WC = round(HC * 0.7025)
XC = (1024 - WC) / 2
KC = WC / 972
ZY = YC + HC * 0.595
ZH = round(HC * 0.0477)
MY = ZY + ZH + 8
MW = round(WC * 0.296)
MH = round(MW / 0.612)
MX = XC + round(WC * 0.5183)
HW, HL, CZ = 0.7625, 1.37, -1.6
# puntos del partido (mundo): 1 aislado (mitad RIVAL) · 6 apilados (mitad TÚ)
X_SOLO, Z_SOLO = 0.3, CZ - 1.0
X_API, Z_API = -0.3, CZ + 1.0


def dot_px(x, z):
    """mapeo EXACTO del pintor _finHeatDibuja (padding 10 fijo)."""
    px = MX + MW / 2 + (x / HW) * (MW / 2 - 10)
    py = MY + MH / 2 + ((z - CZ) / HL) * (MH / 2 - 10)
    return int(px), int(py)


def heat_px(x, z):
    """mapeo de la textura 512×256 del mapa REAL (top = mitad RIVAL)."""
    px = (x + HW) / (HW * 2) * 512
    py = ((z - CZ) + HL) / (HL * 2) * 256
    return int(px), int(py)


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
        afirmar('version_mapa1', res['version'] == '3.11.28-BLINDAJE1',
                res['version'])

        # ══ 1 · GATE «NUEVO SET»: fuera de pantalla + 2 s ANTES de reanudar ══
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
          // congela el tic del banner (trayectoria determinista por dt)
          g.__setUpdReal = g.setBanner.update;
          g.setBanner.update = () => {};
        }""")
        await pg.wait_for_timeout(900)
        # gana el SET 1 (11-0): gameNo++ SIN cerrar la serie
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g.rules.scorePlayer = 11; g.rules.scoreAi = 0;
          g.rules.applyPoint('player', 'out');
        }""")
        await pg.wait_for_timeout(300)
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          for (let i = 0; i < 6; i++) g.processIntents(g.rules.update(0.5));
          g._setBannerVigila();
        }""")
        g1 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          return { no: g.rules.gameNo, fase: g._setGateFase,
            act: g._setGateActivo() };
        }""")
        afirmar('gate_fase1_al_cambiar_set',
                g1['no'] == 2 and g1['fase'] == 1 and g1['act'], str(g1))
        # el SAQUE está cerrado mientras el cartel cruza la pantalla
        await pg.evaluate("() => { window.__PP_GAME.tossed = false; }")
        await pg.evaluate(
            "() => window.__PP_GAME.tossFromHand(0, true)")
        t1 = await pg.evaluate("() => window.__PP_GAME.tossed")
        afirmar('gate_bloquea_toss_en_pantalla', t1 is False, str(t1))
        # el cartel sigue EN pantalla (tic congelado): la fase NO se abre sola
        await pg.evaluate("() => window.__PP_GAME._setGateTic(0.5)")
        f1b = await pg.evaluate("() => window.__PP_GAME._setGateFase")
        afirmar('gate_espera_salida_real', f1b == 1, str(f1b))
        # el cartel SALTA por dt exactos (1,1 + 2,0 + 1,1)
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const upd = g.__setUpdReal;
          upd(1.11); upd(2.01); upd(1.11);
        }""")
        await pg.evaluate("() => window.__PP_GAME._setGateTic(0.016)")
        g2 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          return { fase: g._setGateFase, t: g._setGateT,
            act: g._setGateActivo(), fuera: g.setBanner.fuera() };
        }""")
        afirmar('gate_fase2_2s_tras_salir',
                g2['fase'] == 2 and 1.3 < g2['t'] <= 2.01 and g2['act'] and
                g2['fuera'], str(g2))
        # aún NO se reanuda: los 2 s de gracia no han pasado
        await pg.evaluate("() => { window.__PP_GAME.tossed = false; }")
        await pg.evaluate(
            "() => window.__PP_GAME.tossFromHand(0, true)")
        t2 = await pg.evaluate("() => window.__PP_GAME.tossed")
        afirmar('gate_bloquea_toss_gracia_2s', t2 is False, str(t2))
        # pasados los 2 s: la partida SE REANUDA (el toss sale)
        await pg.evaluate("() => window.__PP_GAME._setGateTic(2.01)")
        await pg.evaluate(
            "() => window.__PP_GAME.tossFromHand(0, true)")
        t3 = await pg.evaluate(
            "() => window.__PP_GAME.tossed")
        g3 = await pg.evaluate("() => window.__PP_GAME._setGateFase")
        afirmar('gate_abre_tras_2s', t3 is True and g3 == 0,
                f'tossed={t3} fase={g3}')
        # guardias de los TIMERS de saque (CPU y demo espectadora) en el build
        src = (RAIZ / 'public' / 'game.html').read_text(encoding='utf-8')
        afirmar('gate_timer_cpu_con_guardia',
                '!this.menuOpen && !this._setGateActivo() &&' in src)
        afirmar('gate_timer_demo_con_guardia',
                'if (!this._setGateActivo() && (near || this.demoServeWait > 3))' in src)
        afirmar('gate_toss_unico_choke',
                src.count('if (this._setGateActivo()) return;') == 1)

        # ══ 2 · MAPA DE CALOR REAL: recogida, dedupe, modos, textura ══
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g.rules.startMatch('match');     // partido nuevo: datos a cero
          g.rules.bestOf = 3;
          g.resetToss();
        }""")
        hm0 = await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          const m = g.tableGroup.getObjectByName('ppHeatMesa');
          return { hay: !!g.heatMesa, enMesa: !!m,
            vis: m ? !!m.visible : null,
            w: m ? m.geometry.parameters.width : null,
            h: m ? m.geometry.parameters.height : null,
            y: m ? m.position.y : null };
        }""")
        afirmar('mapa_plano_en_mesa', hm0['hay'] and hm0['enMesa'] and
                hm0['vis'] is False, str(hm0))
        afirmar('mapa_dimensiones_exactas',
                abs(hm0['w'] - HW * 2) < 1e-6 and abs(hm0['h'] - HL * 2) < 1e-6
                and abs(hm0['y'] - 0.7645) < 1e-6, str(hm0))
        # eventos 'table' SINTÉTICOS por el camino REAL (processEvents)
        evs = """() => {
          const g = window.__PP_GAME;
          const ev = (x, z, side, contacto) => ({ type: 'table', speed: 3,
            pos: { x, y: 0.78, z }, side,
            contacto: contacto || { x, z } });
          g.processEvents([ev(%.4f, %.4f, 'ai')]);            // 1 bote
          g.processEvents([ev(%.4f, %.4f, 'ai')]);            // ráfaga: dedupe
          g._heatUltT = 0;
          g.processEvents([ev(%.4f, %.4f, 'ai')]);            // bote real 2
          g.processEvents([ev(0.1, -3.6, 'ai')]);             // FUERA: no cuenta
          g._heatUltT = 0;
          for (let i = 0; i < 6; i++) {                        // 6 apilados
            g.processEvents([ev(%.4f, %.4f, 'player')]);
            g._heatUltT = 0;
          }
        }""" % (X_SOLO, Z_SOLO, X_SOLO, Z_SOLO, X_SOLO, Z_SOLO, X_API, Z_API)
        await pg.evaluate(evs)
        e1 = await pg.evaluate(
            "() => window.__PP_GAME.heatMesa.estado()")
        afirmar('mapa_cada_bote_una_vez', e1['total'] == 8, str(e1))
        afirmar('mapa_modo_inicial', e1['modo'] == 'todos', str(e1))
        # textura: visible + update → píxeles pintados (y frías fuera)
        await pg.evaluate(
            "() => { const g = window.__PP_GAME;"
            " g.heatMesa.ver(true); g.heatMesa.update(); }")
        b64t = await pg.evaluate(
            "() => window.__PP_GAME.heatMesa.canvas.toDataURL('image/png')")
        imt = Image.open(io.BytesIO(
            base64.b64decode(b64t.split(',', 1)[1]))).convert('RGBA')
        imt.save(SAL / 'mapa_textura_todos.png')
        hx, hy = heat_px(X_API, Z_API)
        sx, sy = heat_px(X_SOLO, Z_SOLO)
        apil = imt.getpixel((hx, hy))
        solo = imt.getpixel((sx, sy))
        frio = imt.getpixel((6, 6))
        afirmar('mapa_apilado_caliente',
                apil[3] > 100 and apil[0] > apil[2] and apil[0] > 140,
                str(apil))
        afirmar('mapa_solo_azulado',
                solo[3] > 50 and solo[2] > solo[0], str(solo))
        afirmar('mapa_vacio_transparente', frio[3] == 0, str(frio))
        # modos: 'rival' deja la mitad TÚ sin pintar · reset sin recargar
        await pg.evaluate("""() => { const g = window.__PP_GAME;
          g.heatMesa.setModo('rival'); g.heatMesa.update(); }""")
        m1 = await pg.evaluate(
            "() => window.__PP_GAME.heatMesa.estado()['modo']")
        apil2 = imt2 = None
        b64t2 = await pg.evaluate(
            "() => window.__PP_GAME.heatMesa.canvas.toDataURL('image/png')")
        imt2 = Image.open(io.BytesIO(
            base64.b64decode(b64t2.split(',', 1)[1]))).convert('RGBA')
        imt2.save(SAL / 'mapa_textura_rival.png')
        apil2 = imt2.getpixel((hx, hy))
        solo2 = imt2.getpixel((sx, sy))
        afirmar('mapa_modo_rival', m1 == 'rival', str(m1))
        afirmar('mapa_rival_filtra_mitad_tu',
                apil2[3] == 0 and solo2[3] > 50, f'{apil2} {solo2}')
        await pg.evaluate(
            "() => window.__PP_GAME.heatMesa.reset()")
        e2 = await pg.evaluate(
            "() => window.__PP_GAME.heatMesa.estado()['total']")
        afirmar('mapa_reset_sin_recargar', e2 == 0, str(e2))

        # ══ 3 · CARTELA: puntitos PEQUEÑOS que se CALIENTAN + botón DETALLE ══
        await pg.evaluate("""() => {
          const g = window.__PP_GAME;
          g._finDatos = { win: true, sp: 11, sa: 0, gp: 1, ga: 0,
            esSerie: true,
            pNombre: 'XAVIER', pAvatar: 'pinguino', pMarco: 'bronce',
            rNombre: 'RIVAL', rAvatar: 'robot', rMarco: 'bronce',
            mon: 250, xp: 75, vmax: 5.0, best: 3, aces: 1, golpes: 12,
            seg: 95, guest: false, pPais: 'ES', rPais: '',
            heat: [
              { x: %.4f, z: %.4f },                       // 1 aislado
              { x: %.4f, z: %.4f }, { x: %.4f, z: %.4f }, // 6 apilados
              { x: %.4f, z: %.4f }, { x: %.4f, z: %.4f },
              { x: %.4f, z: %.4f }, { x: %.4f, z: %.4f },
            ] };
          g.fanfareBanner.drawStats(g._finDatos);
        }""" % (X_SOLO, Z_SOLO, X_API, Z_API, X_API, Z_API, X_API, Z_API,
                X_API, Z_API, X_API, Z_API, X_API, Z_API))
        im = await lienzo(pg)
        im.save(SAL / 'mapa_cartela_stats.png')
        dpx, dpy = dot_px(X_SOLO, Z_SOLO)
        apx, apy = dot_px(X_API, Z_API)
        afirmar('puntito_solo_azulado',
                es_azulado(im.getpixel((dpx, dpy))),
                str(im.getpixel((dpx, dpy))))
        # apilados: núcleo SATURADO (blanco caliente) + anillo rosa-rojo
        # (el aditivo 'lighter' satura el centro con 6 gradientes apilados)
        cen = im.getpixel((apx, apy))
        anillo = max(
            (r - g for r, g, _b in (
                im.getpixel((apx + dx, apy + dy))
                for dx in range(-9, 10, 3) for dy in range(-9, 10, 3)
                if not (dx == 0 and dy == 0)
            ) if r >= 250), default=-1)
        afirmar('puntitos_apilados_calientes',
                cen[0] >= 250 and cen[0] >= cen[2] and anillo >= 40,
                f'centro={cen} anillo_max_rg={anillo}')
        afirmar('puntitos_pequenos',
                'heatRadP: 16' in src and 'heatRad: 30' in src)
        # radio del grano PEQUEÑO: a 20 px del centro NO hay tinte (fondo
        # puro) — el grano antiguo (30·k=21,8) sí alcanzaba aquí
        afirmar('grano_menos_grande_que_antes',
                es_fondo_mesa(im.getpixel((dpx + 20, dpy))),
                str(im.getpixel((dpx + 20, dpy))))
        # botón DETALLE junto a la mesa (rects del banner)
        rects = await pg.evaluate(
            "() => window.__PP_GAME.fanfareBanner.rects"
            ".map((r, i) => ({ i, id: r.id, x: r.x, y: r.y, w: r.w, h: r.h }))"
        )
        det = next((r for r in rects if r['id'] == 'fin:detalle'), None)
        afirmar('detalle_rect_existe', det is not None, str(rects))
        if det:
            # a la DERECHA de la mesa y dentro de la tarjeta
            afirmar('detalle_al_lado_de_la_mesa',
                    det['x'] > MX + MW - 8 and
                    det['x'] + det['w'] < XC + WC + 4 and
                    det['y'] > MY - 8 and det['y'] < MY + MH,
                    f"{det} mesa {MX}..{MX+MW} · {MY}..{MY+MH}")
            cx, cy = int(det['x'] + det['w'] / 2), int(det['y'] + det['h'] / 2)
            # muestra DENTRO de la píldora, fuera del rótulo blanco DETALLE
            mx_s, my_s = int(det['x'] + 12), cy
            afirmar('detalle_azul_en_reposo',
                    es_pildora_azul(im.getpixel((mx_s, my_s))),
                    str(im.getpixel((mx_s, my_s))))
            # hover → NARANJA (estado al apuntar, como los otros botones)
            await pg.evaluate(
                "() => window.__PP_GAME.fanfareBanner"
                ".drawStats(window.__PP_GAME._finDatos,"
                f" [{det['i']}, -1])")
            im2 = await lienzo(pg)
            im2.save(SAL / 'mapa_cartela_hover.png')
            afirmar('detalle_naranja_apuntado',
                    es_naranja(im2.getpixel((mx_s, my_s))),
                    str(im2.getpixel((mx_s, my_s))))
        # ciclo del botón: off → todos → tu → rival → off (mapa real 3D)
        ciclo = []
        for _ in range(4):
            r4 = await pg.evaluate("""() => {
              const g = window.__PP_GAME;
              g.finBannerClick('fin:detalle', 0);
              const e = g.heatMesa.estado();
              return { modo: e.modo, vis: e.vis };
            }""")
            ciclo.append(r4)
        afirmar('detalle_ciclo_modos',
                ciclo[0]['vis'] is True and ciclo[0]['modo'] == 'todos' and
                ciclo[1]['modo'] == 'tu' and
                ciclo[2]['modo'] == 'rival' and
                ciclo[3]['vis'] is False and
                ciclo[3]['modo'] == 'rival',   # apagado conserva el modo
                str(ciclo))
        # rótulo del modo bajo el botón (texto vivo T())
        afirmar('rotulos_modo_en_build',
                "T('fin_heat_todos')" in src and "T('fin_heat_apagado')" in src
                and "T('fin_detalle')" in src)
        # el panel cerrado apaga el mapa (los datos persisten)
        await pg.evaluate("""() => { const g = window.__PP_GAME;
          g.finBannerClick('fin:detalle', 0);
          g._finCierra(true); }""")
        vis3 = await pg.evaluate(
            "() => window.__PP_GAME.heatMesa.estado()['vis']")
        afirmar('mapa_se_apaga_con_el_panel', vis3 is False, str(vis3))
        await pg.wait_for_timeout(500)
        afirmar('cero_errores_de_pagina', not res['errores'],
                str(res['errores'][:3]))

    await b.close()
    print(f"VER {res['version']}")
    npass = sum(1 for k, v in res.items()
                if k not in ('errores', 'version') and v == 'PASS')
    for k, v in res.items():
        if k in ('errores', 'version'):
            continue
        print(f"  {'✓' if v == 'PASS' else '✗'} {k}: {v}")
    print(f"RESULTADO: {npass} PASS · {len(fallos)} FAIL")
    if fallos:
        print('FALLOS:', fallos)
    return 1 if fallos else 0


if __name__ == '__main__':
    import sys
    sys.exit(asyncio.run(main()))
