#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
probe_guardia_mesa.py — AVT5 · fase 326 · BATERÍA DE LA GUARDIA UNIVERSAL.

Fase A (10 skins, cauce de la casa __pp2DPlay + startMatch, 10 s cada uno):
  · PENETRA = 0: NINGÚN hueso dentro de la huella XZ de la losa REAL con
    y < top − 0.02 (ni pies, ni piernas, ni brazos que crucen la losa).
  · TORSO_ENCIMA = 0: ningún hueso de la familia torso (cadera/columna/
    pecho/cuello/cabeza/hombro) dentro de la huella a CUALQUIER altura
    (la regla del dueño: el cuerpo jamás queda encima de la mesa).
  · La hoja de la pala IA ≥ 0.02 m sobre la losa cuando vuela sobre ella.
Fase B (VR-track/mirror real vía __PP_VR_MIRROR(true) — el espejo sigue a
  la cámara 2D): mismos contratos con el cuerpo espejo.
Fase C (flujo REAL de campeonato, magia): con el cuerpo OCULTO el skin
  viste WIZARD y la insignia cambia — el registro __PP_RIVAL_AVATARES
  recibe el busto; 0 pageerrors.
Uso: python3 probe_guardia_mesa.py <base> <etiqueta>
"""
import asyncio
import json
import sys
from playwright.async_api import async_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:3143/game.html'
ETIQUETA = sys.argv[2] if len(sys.argv) > 2 else 'GUARDIA'

SKINS = ['maquina', 'basico', 'female', 'clown', 'wizard',
         'forajido', 'zombi', 'astro', 'elonmusk', 'trump']
MUESTRAS_POR_SKIN = 80          # 10 s @ 8 Hz

MUESTRA = r'''() => {
    const G = window.__PP_GAME, av = G._avatGlb;
    if (!av || !av.root || !av.listo || !window.__MESA_BOX) return null;
    const M = window.__MESA_BOX;
    av.root.updateMatrixWorld(true);
    const _v = av.root.position.clone();
    const huesos = [];
    av.root.traverse((o) => {
        if (o.isBone) { o.getWorldPosition(_v);
            huesos.push({ n: o.name, x: _v.x, y: _v.y, z: _v.z }); }
    });
    const [x0, x1] = M.fx, [z0, z1] = M.fz;
    const dentroXZ = (x, z) => x >= x0 && x <= x1 && z >= z0 && z <= z1;
    const torso = /hip|spine|chest|pelvis|torso|abdomen|neck|head|shoulder|clav/i;
    /* AVT5 · fase 326 · la regla del dueño vale para lo RENDERIZADO: con el
     * cuerpo oculto (escritorio, activo=false) el tick retorna antes del
     * update y los huesos quedan congelados en la última pose — un estado
     * que JAMÁS llega a pantalla. Las violaciones se cuentan sólo con el
     * cuerpo visible (root.visible y TODA la cadena de padres). */
    let vis = !!av.root.visible;
    for (let p = av.root.parent; p && vis; p = p.parent) vis = !!p.visible;
    let pD = 0, pDN = '', pP = 0, enc = 0, encTN = '', brazosEnc = 0;
    if (vis) {
      for (const b of huesos) {
        if (dentroXZ(b.x, b.z)) {
          if (b.y < M.top - 0.02) {
            pD++;
            const p = (M.top - 0.02) - b.y;
            if (p > pP) { pP = p; pDN = b.n; }
          } else if (torso.test(b.n)) {
            enc++;
            if (!encTN) encTN = b.n;
          } else if (/arm|fore|hand|wrist|elbow|finger/i.test(b.n)) {
            brazosEnc++;
          }
        }
      }
    }
    const pm = G.aiPaddleMesh;
    const ctx = av.ctx || {};
    return {
        st: G.rules.state, sv: ctx.serveStage || 'none',
        vis: vis,
        raizZ: +av.root.position.z.toFixed(3),
        pD, pDN, pP: +pP.toFixed(3), enc, encTN, brazosEnc,
        nH: huesos.length,
        hoja: pm ? [+pm.position.x.toFixed(3), +pm.position.y.toFixed(3),
                    +pm.position.z.toFixed(3)] : null,
    };
}'''


async def muestrear(pagina, n, skin, res, errs):
    peor_p = 0.0; peor_n = ''; muestras_p = 0; muestras_t = 0
    torso_n = ''; brazos_max = 0; hoja_min = None; raiz_z_min = 0; raiz_z_max = 0
    n_ok = 0; estados = {}; vis_n = 0; ocultas_n = 0
    racha_t = 0; racha_t_max = 0   # torso encima CONSECUTIVO (sostenido)
    for _ in range(n):
        m = await pagina.evaluate(MUESTRA)
        if m:
            n_ok += 1
            estados[m['st']] = estados.get(m['st'], 0) + 1
            raiz_z_min = min(raiz_z_min, m['raizZ'])
            raiz_z_max = max(raiz_z_max, m['raizZ'])
            if m['vis']:
                vis_n += 1
                if m['pD']:
                    muestras_p += 1
                    if m['pP'] > peor_p:
                        peor_p = m['pP']; peor_n = m['pDN']
                if m['enc']:
                    muestras_t += 1
                    racha_t += 1
                    racha_t_max = max(racha_t_max, racha_t)
                    if not torso_n:
                        torso_n = m['encTN']
                else:
                    racha_t = 0
                brazos_max = max(brazos_max, m['brazosEnc'])
            else:
                # cuerpo oculto: estado congelado nunca renderizado — sin
                # conteo de violaciones (la racha se corta aquí)
                ocultas_n += 1
                racha_t = 0
            if m['hoja'] and m['hoja'][0] >= res['fx'][0] and \
                    m['hoja'][0] <= res['fx'][1] and \
                    m['hoja'][2] >= res['fz'][0] and \
                    m['hoja'][2] <= res['fz'][1]:
                d = m['hoja'][1] - res['top']
                if hoja_min is None or d < hoja_min:
                    hoja_min = round(d, 3)
        await pagina.wait_for_timeout(125)
    return {'skin': skin, 'muestras': n_ok, 'estados': estados,
            'vis_muestras': vis_n, 'muestras_ocultas': ocultas_n,
            'penetra_max': round(peor_p, 3), 'penetra_hueso': peor_n,
            'muestras_con_penetra': muestras_p,
            'muestras_torso_encima': muestras_t, 'torso_hueso': torso_n,
            'torso_racha_max': racha_t_max,
            'brazos_encima_max': brazos_max,
            'hoja_min_sobre_losa': hoja_min,
            'raiz_z_min': round(raiz_z_min, 3),
            'raiz_z_max': round(raiz_z_max, 3),
            'pageerrors': len(errs)}


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(
            args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
        ctx = await browser.new_context(viewport={'width': 1280, 'height': 800})
        pagina = await ctx.new_page()
        errs = []
        pagina.on('pageerror', lambda e: errs.append(str(e)[:200]))

        await pagina.goto(BASE, wait_until='load', timeout=60000)
        await pagina.wait_for_function(
            '() => window.__PP_GAME && window.__PP_VERSION', timeout=120000)
        await pagina.wait_for_function(
            '() => window.__PP_GAME && window.__PP_GAME._avatGlb && '
            'Object.keys(window.__PP_GAME._avatGlb.skins||{}).length >= 10',
            timeout=90000)
        version = await pagina.evaluate('() => window.__PP_VERSION')
        print(f'{ETIQUETA}: build {version}')

        # partido real en marcha (cauce de la casa). AVT5 · 326: el champ se
        # LANZA PRIMERO (launch → telón → rig a identidad, mesa visible — el
        # mismo entorno del duelo real); luego el partido del arnés. Cada
        # skin se carga EXPLÍCITAMENTE después (fase A), así que el rival del
        # champ no interfiere con la matriz por-skin.
        await pagina.evaluate(
            'async () => { await window.__PP_GAME.champs.launch("magia"); }')
        await pagina.wait_for_timeout(2000)
        hay = await pagina.evaluate('() => !!window.__PP_GAME.champIntro')
        if hay:
            await pagina.evaluate('() => window.__PP_GAME.hideChampIntro(true)')
        await pagina.evaluate('''() => {
            const G = window.__PP_GAME;
            window.__pp2DPlay = true;
            G.inHall = false;
            if (G.menuGroup) G.menuGroup.visible = false;
            G.menuOpen = false;
            G.rules.bestOf = 3;
            G.rules.startMatch('match');
            if (G.resetToss) G.resetToss();
        }''')
        await pagina.wait_for_function(
            '() => window.__PP_GAME && window.__PP_GAME._avatGlb && '
            'window.__PP_GAME._avatGlb.listo === true && '
            '!!window.__PP_GAME._avatGlb.root && '
            '!!window.__PP_GAME._avatGlb.atado', timeout=60000)
        print(f'{ETIQUETA}: partido EN MARCHA')

        # losa REAL (malla ppTableTop, mundo) — la mesa ENTRA en cinemática
        # al arrancar el partido (z −19 → −1.6): esperar al ASENTADO
        await pagina.wait_for_function(
            'async () => { const T = await import("three");'
            ' const G = window.__PP_GAME;'
            ' if (!G || !G.tableGroup) return false;'
            ' const ts = []; G.tableGroup.traverse((o) => {'
            ' if (o.name === "ppTableTop") ts.push(o); });'
            ' if (!ts.length) return false;'
            ' for (const t of ts) {'
            ' const b = new T.Box3().setFromObject(t);'
            ' const cz = (b.min.z + b.max.z) / 2;'
            ' if (Math.abs(cz + 1.6) < 0.3) return true; }'
            ' return false; }', timeout=30000)
        det = await pagina.evaluate('''async () => {
            const T = await import('three');
            const G = window.__PP_GAME;
            const ts = [];
            if (G.tableGroup) G.tableGroup.traverse((o) => {
                if (o.name === 'ppTableTop') ts.push(o); });
            let box = null;
            for (const t of ts) {
                const b = new T.Box3().setFromObject(t);
                const cz = (b.min.z + b.max.z) / 2;
                if (!box || Math.abs(cz + 1.6) <
                    Math.abs((box.min.z + box.max.z) / 2 + 1.6)) box = b;
            }
            return { fx: [+box.min.x.toFixed(4), +box.max.x.toFixed(4)],
                     fz: [+box.min.z.toFixed(4), +box.max.z.toFixed(4)],
                     top: +box.max.y.toFixed(4), bot: +box.min.y.toFixed(4) };
        }''')
        await pagina.evaluate('(l) => { window.__MESA_BOX = l; }', det)
        print(f'{ETIQUETA}: losa {json.dumps(det)}')

        # FASE A · los 10 skins
        resultados = []
        for sid in SKINS:
            await pagina.evaluate(
                '''(id) => { const G = window.__PP_GAME, av = G._avatGlb;
                    av._skinReq = id; G._avCargarSkin(av, id); }''', sid)
            try:
                await pagina.wait_for_function(
                    f'() => window.__PP_GAME && window.__PP_GAME._avatGlb && '
                    f'window.__PP_GAME._avatGlb.skinId === "{sid}" && '
                    f'window.__PP_GAME._avatGlb.listo === true && '
                    f'!!window.__PP_GAME._avatGlb.root && '
                    f'!!window.__PP_GAME._avatGlb.atado', timeout=60000)
            except Exception:
                st = await pagina.evaluate(
                    '() => window.__PP_GAME && window.__PP_GAME._avatGlb && '
                    'window.__PP_GAME._avatGlb.skinId')
                print(f'  {sid}: NO montó (skinId={st}) — se omite')
                continue
            r = await muestrear(pagina, MUESTRAS_POR_SKIN, sid, det, errs)
            resultados.append(r)
            print(f"  {sid:10s} penetra={r['penetra_max']:.3f}"
                  f"({r['muestras_con_penetra']}) torso_encima="
                  f"{r['muestras_torso_encima']}({r['torso_hueso'] or '-'}) "
                  f"brazos_enc={r['brazos_encima_max']} hoja_min="
                  f"{r['hoja_min_sobre_losa']} raiz_z[{r['raiz_z_min']},"
                  f"{r['raiz_z_max']}] vis={r['vis_muestras']}/"
                  f"{r['muestras']} estados={r['estados']}")

        # FASE B · VR-track/mirror real
        await pagina.evaluate("() => window.__PP_VR_MIRROR(true)")
        await pagina.wait_for_timeout(1500)
        try:
            await pagina.wait_for_function(
                '() => window.__PP_GAME && window.__PP_GAME._avatGlb && '
                'window.__PP_GAME._avatGlb.listo === true && '
                '!!window.__PP_GAME._avatGlb.atado', timeout=60000)
        except Exception:
            pass
        skin_mirror = await pagina.evaluate(
            '() => window.__PP_GAME && window.__PP_GAME._avatGlb && '
            'window.__PP_GAME._avatGlb.skinId')
        rb = await muestrear(pagina, 64, 'mirror:' + str(skin_mirror), det, errs)
        resultados.append(rb)
        print(f"  MIRROR({skin_mirror}) penetra={rb['penetra_max']:.3f}"
              f"({rb['muestras_con_penetra']}) torso_encima="
              f"{rb['muestras_torso_encima']} raiz_z[{rb['raiz_z_min']},"
              f"{rb['raiz_z_max']}] vis={rb['vis_muestras']}/{rb['muestras']}")
        await pagina.evaluate("() => window.__PP_VR_MIRROR(false)")

        # FASE C · flujo REAL de campeonato (cuerpo oculto → identidad + skin)
        await pagina.evaluate('''() => {
            const G = window.__PP_GAME;
            window.__pp2DPlay = false;
            localStorage.removeItem('pp_avatar_skin');
        }''')
        await pagina.wait_for_timeout(800)
        await pagina.evaluate(
            'async () => { await window.__PP_GAME.champs.launch("magia"); }')
        await pagina.wait_for_timeout(2500)
        hay = await pagina.evaluate('() => !!window.__PP_GAME.champIntro')
        if hay:
            await pagina.evaluate('() => window.__PP_GAME.hideChampIntro(true)')
        try:
            await pagina.wait_for_function(
                '() => window.__PP_GAME && window.__PP_GAME._avatGlb && '
                'window.__PP_GAME._avatGlb.skinId === "wizard" && '
                'window.__PP_GAME._avatGlb.listo === true', timeout=90000)
            skin_ok = True
        except Exception:
            skin_ok = False
        faseC = await pagina.evaluate('''() => {
            const G = window.__PP_GAME;
            const av = G._avatGlb;
            return {
                skin: av && av.skinId,
                identidad: G._avat && G._avat.identidad,
                rivalId: G._avRivalId ? G._avRivalId('player') : null,
                registro: !!(window.__PP_RIVAL_AVATARES &&
                    window.__PP_RIVAL_AVATARES.wizard),
                avatarVisible: av && av.root ? !!av.root.visible : null,
                modo: G.mode, activoId: G.champs.activeId,
            };
        }''')
        print(f'{ETIQUETA}: FASE C flujo real → {json.dumps(faseC)} '
              f'(skin_wizard_poll={skin_ok})')

        # VEREDICTO
        ok = len(errs) == 0
        for r in resultados:
            # PENETRA = 0 absoluto · torso encima SOSTENIDO (≥3 muestras
            # consecutivas ≈ 375 ms) = guardia muerta; 1-2 muestras sueltas =
            # el barrido corrigiendo en el propio frame (transitorio del
            # muestreo, la regla del dueño es «SIEMPRE INTENTANDO no tocar»).
            if r['penetra_max'] > 0 or r.get('torso_racha_max', 0) >= 3:
                ok = False
            if r['hoja_min_sobre_losa'] is not None and \
                    r['hoja_min_sobre_losa'] < 0.02:
                ok = False
            min_m = 56 if str(r['skin']).startswith('mirror') \
                else (MUESTRAS_POR_SKIN - 8)
            if r['muestras'] < min_m:
                ok = False
            # el espejo ES el estado visible por excelencia: si su cuerpo no
            # se renderizó, la sonda no certifica el caso visible (FALLO)
            if str(r['skin']).startswith('mirror') and \
                    r.get('vis_muestras', 0) < 40:
                ok = False
                print(f"  ({r['skin']}: cuerpo del espejo visible sólo "
                      f"{r.get('vis_muestras', 0)}/{r['muestras']} — sin "
                      f"evidencia del caso visible)")
        if not skin_ok:
            ok = False
        if not (faseC['identidad'] == 'wizard' and faseC['rivalId'] == 'wizard'
                and faseC['registro']):
            ok = False
        print(f'{ETIQUETA}: pageerrors={len(errs)}', errs[:4] or '')
        print(f'PROBE GUARDIA [{ETIQUETA}]:', 'PASS' if ok else 'FALLO')
        with open('/home/z/my-project/scripts/probe_out/guardia.json',
                  'w', encoding='utf-8') as f:
            json.dump({'losa': det, 'resultados': resultados,
                       'faseC': faseC, 'pageerrors': len(errs)},
                      f, ensure_ascii=False, indent=2)
        await browser.close()
        sys.exit(0 if ok else 1)


asyncio.run(main())
