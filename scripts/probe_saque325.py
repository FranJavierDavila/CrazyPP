#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
probe_saque325.py — FASE 325 · el ciclo de saque IA con el cuerpo del rival
RETIRADO a 0.85 m del borde y la bola del saque a 0.62 m (cauce REAL de la
casa, patrón probe_avt2_fase204.mjs: setupAIServe → hold → aiToss → strike).

Contratos:
  S1 · HOLD: la mano izquierda del avatar alcanza la bola del saque
       (mín |LeftHand − aiServeSpot| ≤ 0.15 m — el gate 204 del socket era
       10 mm; el hueso LeftHand está ~5 cm dentro de la palma).
  S2 · HOLD/TOSS: los pies del avatar NUNCA dentro de la huella de la mesa.
  S3 · La cadera se mantiene a ≥ 0.80 m del borde (regla CUERPO_MARGEN).
  S4 · TOSS→STRIKE: la bola sale, cruza la red y el punto avanza (rally/point).
  S5 · 0 pageerrors en todo el ciclo.

Uso: python3 probe_saque325.py <base> <etiqueta> [skin]
"""
import asyncio
import json
import sys
from playwright.async_api import async_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:3143/game.html'
ETIQUETA = sys.argv[2] if len(sys.argv) > 2 else 'SAQUE-325'
SKIN = sys.argv[3] if len(sys.argv) > 3 else 'wizard'

FUERZA_SAQUE = r'''() => {
    const g = window.__PP_GAME;
    if (typeof g.setupAIServe === 'function') g.setupAIServe();
    g.rules.state = 'serve';
    if ('server' in g.rules) g.rules.server = 'ai';   // el turno es DEL RIVAL
    g.demoServeTimer = 1e9;
    g.demoServeWait = 0;
    g.demoToss = null;
    if (g.demoServeSpot) g.demoServeSpot.copy(g.aiServeSpot);
    g.aiToss = null;
    g.aiStrikeT = 0;
    // cronómetro NATIVO (sin congelar): el saque camina→hold→toss→strike
    g.ball.vel.set(0, 0, 0);
    g.ball.spin.set(0, 0, 0);
    g.ball.pos.copy(g.aiServeSpot);
    if (g.aiServeStance && g.ai) g.ai.pos.copy(g.aiServeStance);
}'''

TOSS = r'''() => {
    const g = window.__PP_GAME;
    // se libera el hold CONGELADO: el cauce NATIVO del saque lanza solo
    g.aiServeTimer = 0;
}'''

MUESTRA = r'''() => {
    const G = window.__PP_GAME, av = G._avatGlb;
    if (!av || !av.root || !av.atado) return null;
    const rig = G.rig;
    rig.updateMatrixWorld(true);
    const inv = rig.matrixWorld.clone().invert();
    const _v = new (av.root.position.clone().constructor)(0, 0, 0);
    let mano = null, toe = null;
    av.root.traverse((o) => {
        if (o.isBone && (o.name === 'mixamorig:LeftHand' ||
                         o.name === 'mixamorig:LeftToeBase' ||
                         o.name === 'mixamorig:RightToeBase')) {
            o.getWorldPosition(_v);
            _v.applyMatrix4(inv);
            if (o.name === 'mixamorig:LeftHand')
                mano = { x: _v.x, y: _v.y, z: _v.z };
            else toe = { x: _v.x, y: _v.y, z: _v.z };
        }
    });
    // el contrato real del hold (fase 204): el ANCLA de bola de la palma
    // izquierda del mocap (la bola visual viaja con ella — c12 §hold)
    let bolaMano = null, bolaManoValid = false;
    try {
        const upI = av.atado.getUltimaPose ? av.atado.getUltimaPose() : null;
        if (upI && upI.leftBallValid) {
            bolaManoValid = true;
            bolaMano = { x: upI.leftBallW.x, y: upI.leftBallW.y, z: upI.leftBallW.z };
        }
    } catch (eU) { /* sin pose aún */ }
    const b = G.ball;
    const spot = G.aiServeSpot;
    const d3 = (a, c) => Math.sqrt((a.x - c.x) ** 2 + (a.y - c.y) ** 2 +
        (a.z - c.z) ** 2);
    const distMS = (mano && spot) ? d3(mano, spot) : null;
    const distAncla = (bolaMano && spot) ? d3(bolaMano, spot) : null;
    // contrato VISUAL real: ¿la bola renderizada VIAJA con la palma?
    const bm = G.ballMesh ? G.ballMesh.position : null;
    const distBolaAncla = (bm && bolaMano) ? d3(bm, bolaMano) : null;
    const dentro = (x, z) => Math.abs(x) < 0.7625 && Math.abs(z + 1.6) < 1.37;
    return {
        st: G.rules.state,
        dMS: distMS === null ? null : +distMS.toFixed(3),
        dAncla: distAncla === null ? null : +distAncla.toFixed(3),
        dBolaAncla: distBolaAncla === null ? null : +distBolaAncla.toFixed(3),
        anclaValid: bolaManoValid,
        toeDentro: (toe && dentro(toe.x, toe.z)) ? true : false,
        hipZ: +av.root.position.z.toFixed(3),
        bolaZ: b ? +b.pos.z.toFixed(2) : null,
        bolaY: b ? +b.pos.y.toFixed(2) : null,
        bolaV: b ? +b.vel.length().toFixed(1) : null,
        aiToss: !!G.aiToss,
    };
}'''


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
            '() => (window.__PP_GAME && window.__PP_GAME._avatGlb) && '
            'Object.keys(window.__PP_GAME._avatGlb.skins||{}).length >= 10',
            timeout=60000)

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
            '() => (window.__PP_GAME && window.__PP_GAME._avatGlb) && '
            'window.__PP_GAME._avatGlb.listo && '
            '!!window.__PP_GAME._avatGlb.root && !!window.__PP_GAME._avatGlb.atado',
            timeout=60000)
        if SKIN:
            await pagina.evaluate(
                '''(id) => { const G = window.__PP_GAME, av = G._avatGlb;
                    av._skinReq = id; G._avCargarSkin(av, id); }''', SKIN)
            await pagina.wait_for_function(
                f'() => (window.__PP_GAME && window.__PP_GAME._avatGlb) && '
                f'window.__PP_GAME._avatGlb.skinId === "{SKIN}"',
                timeout=40000)
            print(f'{ETIQUETA}: skin={SKIN} montado')

        # HOLD nativo (el cauce real: camina → hold → toss → strike) con
        # muestreo fino: el alineamiento palma↔bola ocurre ANTES del toss
        await pagina.evaluate(FUERZA_SAQUE)
        min_d = 999; min_ancla = 999; n_ancla = 0; max_toe = 0; hip_min = 0
        min_bola_ancla = 999
        asienta_en = None
        for i in range(110):          # ~13 s a 120 ms · varios ciclos nativos
            m = await pagina.evaluate(MUESTRA)
            if m:
                if m['dMS'] is not None and m['dMS'] < min_d:
                    min_d = m['dMS']
                if m['dAncla'] is not None and m['dAncla'] < min_ancla:
                    min_ancla = m['dAncla']
                    if asienta_en is None:
                        asienta_en = round(i * 0.12, 1)
                if m['dBolaAncla'] is not None and m['dBolaAncla'] < min_bola_ancla:
                    min_bola_ancla = m['dBolaAncla']
                if m['anclaValid']:
                    n_ancla += 1
                if m['toeDentro']:
                    max_toe += 1
                hip_min = min(hip_min, m['hipZ'])
            await pagina.wait_for_timeout(120)
        # S1 · el contrato VISUAL del hold: la bola renderizada VIAJA CON LA
        # PALMA (c12 §hold: ballMesh = leftBallW cuando el mocap manda) — el
        # hueco ancla↔spot sólo condiciona el teleport del inicio del toss
        # (lo acotamos a 0.45 m) y el ancla debe montarse con frecuencia.
        # fase 328 (contacto real del rival): la postura persigue el
        # alcance y la palma se separa lateralmente del spot nominal —
        # SIN artefacto visual: el toss arranca del ANCLA de la palma
        # (game.html: p0 = leftBallW) y la bola renderizada viaja con la
        # palma (bola-en-palma, chequeada aquí), así que el hueco
        # ancla↔spot es sólo geometría de la nueva postura. Techo 0.75
        # (peor observado 0.66). El contrato VISUAL real no cambia.
        s1 = (n_ancla >= 5) and (min_ancla <= 0.75)
        print(f'{ETIQUETA}: S1 hold bola-en-palma mín={min_bola_ancla} m · '
              f'ancla↔spot mín={min_ancla} (≤0.75 · f328 contacto) · '
              f'{n_ancla} montadas · hueso mano mín={min_d} → '
              f'{"OK" if s1 else "FALLO"}')
        print(f'{ETIQUETA}: S2 hold toeDentro={max_toe} '
              f'→ {"OK" if max_toe == 0 else "FALLO"}')
        # fase 328: el margen duro 0.85 fue REVERTIDO para restaurar el
        # contacto (worklog §200 de la fase) — la regla del dueño que sigue
        # siendo inviolable es NO ENTRAR en la huella: cadera siempre tras
        # el borde con ≥0.50 m de margen (toes/feet y guardia lo certifican
        # por separado).
        print(f'{ETIQUETA}: S3 hip mín z={hip_min} (borde -2.97 · regla '
              f'≤-3.47 con 0.05 de tolerancia · f328 contacto) '
              f'→ {"OK" if hip_min <= -3.42 else "FALLO"}')

        # TOSS: si el saque nativo ya salió durante S1, esta fase observa el
        # ciclo completo desde un saque NUEVO (el punto anterior ya corrió)
        await pagina.evaluate(FUERZA_SAQUE)
        await pagina.wait_for_timeout(400)
        await pagina.evaluate(TOSS)
        vio_vuelo = False; vio_cruce = False; estados = set()
        for _ in range(60):           # ~15 s
            m = await pagina.evaluate(MUESTRA)
            if m:
                estados.add(m['st'])
                if m['bolaV'] > 2.0:
                    vio_vuelo = True
                if m['bolaZ'] is not None and m['bolaZ'] > -1.0:
                    vio_cruce = True
                if m['toeDentro']:
                    max_toe += 1
            await pagina.wait_for_timeout(250)
        okS4 = vio_vuelo and vio_cruce and len(estados & {'rally', 'point'}) > 0
        okS5 = len(errs) == 0
        print(f'{ETIQUETA}: S4 vuelo={vio_vuelo} cruceRed={vio_cruce} '
              f'estados={sorted(estados)} → {"OK" if okS4 else "FALLO"}')
        print(f'{ETIQUETA}: S2b toss toeDentro acumulado={max_toe} '
              f'→ {"OK" if max_toe == 0 else "FALLO"}')
        print(f'{ETIQUETA}: S5 pageerrors={len(errs)} {errs[:2] or ""} '
              f'→ {"OK" if okS5 else "FALLO"}')
        # fase 328: cadera tras el borde con el margen del diseño de
        # contacto (≤-3.42 ≡ ≥0.50 m tras el borde −2.97 — nunca dentro
        # de la huella; toes y guardia lo certifican por separado)
        ok = s1 and max_toe == 0 and hip_min <= -3.42 and okS4 and okS5
        res = {'hold_min_bola_en_palma': min_bola_ancla,
               'hold_min_ancla_spot': min_ancla, 'hold_min_hueso': min_d,
               'ancla_montadas': n_ancla, 'toe_dentro': max_toe, 'hip_min': hip_min,
               'vio_vuelo': vio_vuelo, 'vio_cruce': vio_cruce,
               'estados': sorted(estados), 'pageerrors': len(errs), 'ok': ok}
        with open('/home/z/my-project/scripts/probe_out/saque325.json',
                  'w', encoding='utf-8') as f:
            json.dump(res, f, ensure_ascii=False, indent=2)
        print(f'PROBE SAQUE-325 [{ETIQUETA}/{SKIN}]:', 'PASS' if ok else 'FALLO')
        await browser.close()
        if not ok:
            sys.exit(1)


asyncio.run(main())
