#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
probe_diag_guardia_algebra.py — fase 328 · PRUEBA EN VIVO de la inercia de
la GUARDIA UNIVERSAL DE MESA (fase 326) y del hueco que deja en el caso
testigo del dueño (wizard en rally).

Para CADA frame con cuerpo visible evalúa sobre los huesos REALES:
  · prof_corregida = profundidad del hueso torso DENTRO de la huella desde
    el borde PROPIO del rival (sideSign −1 → borde lejano −2.97): lo que la
    guardia DEBERÍA empujar;
  · prof_actual    = la fórmula servida (bordeS = cZS − side·hLS ·
    profS = side<0 ? bone.z − bordeS : bordeS − bone.z): lo que la guardia
    ACTUALmente empujaría;
  · raíz z (el clamp de cadera puede moverla; la GUARDIA no — inercia).
PASS de diagnóstico (informativo): prof_actual==0 SIEMPRE (inerte) y
prof_corregida>0 en ≥1 muestra (hueco real reproducido).
Uso: python3 probe_diag_guardia_algebra.py <base> <etiqueta> [pasadas]
"""
import asyncio
import json
import sys
from playwright.async_api import async_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:3143/game.html'
ETIQUETA = sys.argv[2] if len(sys.argv) > 2 else 'DIAG-ALG'
PASADAS = int(sys.argv[3]) if len(sys.argv) > 3 else 3

MUESTRA = r'''() => {
    const G = window.__PP_GAME, av = G._avatGlb;
    if (!av || !av.root || !av.listo || !window.__MESA_BOX) return null;
    const M = window.__MESA_BOX, ctx = av.ctx || {};
    av.root.updateMatrixWorld(true);
    const _v = av.root.position.clone();
    const huesos = [];
    av.root.traverse((o) => {
        if (o.isBone) { o.getWorldPosition(_v);
            huesos.push({ n: o.name, x: _v.x, y: _v.y, z: _v.z }); }
    });
    const [x0, x1] = M.fx, [z0, z1] = M.fz;   // z0 = borde lejano (rival)
    const dentroXZ = (x, z) => x >= x0 && x <= x1 && z >= z0 && z <= z1;
    const torso = /hip|spine|chest|pelvis|torso|abdomen|neck|head|shoulder|clav/i;
    let vis = !!av.root.visible;
    for (let p = av.root.parent; p && vis; p = p.parent) vis = !!p.visible;
    const side = ctx.sideSign >= 0 ? 1 : -1;
    const cZ = ctx.tableCenterZ ?? (z0 + z1) / 2;
    const hL = ctx.tableHalfLength ?? (z1 - z0) / 2;
    const bordeActual = cZ - side * hL;      // fórmula servida (fase 326)
    let corD = 0, corH = '', corY = 0, actD = 0;
    if (vis) {
      for (const b of huesos) {
        if (!dentroXZ(b.x, b.z) || !torso.test(b.n)) continue;
        const dc = b.z - z0;                 // borde PROPIO del rival
        if (dc > corD) { corD = dc; corH = b.n; corY = b.y; }
        const da = (side < 0) ? (b.z - bordeActual) : (bordeActual - b.z);
        if (da > actD) actD = da;
      }
    }
    return {
        st: G.rules.state, vis: vis, side,
        raizZ: +av.root.position.z.toFixed(3),
        cor: +corD.toFixed(3), corH, corY: +corY.toFixed(2),
        act: +actD.toFixed(3),
    };
}'''


async def pasada(pagina, skin, n):
    await pagina.evaluate(
        '''(id) => { const G = window.__PP_GAME, av = G._avatGlb;
            av._skinReq = id; G._avCargarSkin(av, id); }''', skin)
    await pagina.wait_for_function(
        f'() => window.__PP_GAME && window.__PP_GAME._avatGlb && '
        f'window.__PP_GAME._avatGlb.skinId === "{skin}" && '
        f'window.__PP_GAME._avatGlb.listo === true && '
        f'!!window.__PP_GAME._avatGlb.root && '
        f'!!window.__PP_GAME._avatGlb.atado', timeout=60000)
    filas = []
    for _ in range(n):
        m = await pagina.evaluate(MUESTRA)
        if m:
            filas.append(m)
        await pagina.wait_for_timeout(125)
    return filas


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
            const G = window.__PP_GAME; const ts = [];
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

        todas = []
        for i in range(PASADAS):
            f = await pasada(pagina, 'wizard', 240)
            estados = {}
            for r in f:
                estados[r['st']] = estados.get(r['st'], 0) + 1
            cor_max = max((r['cor'] for r in f), default=0)
            cor_n = sum(1 for r in f if r['vis'] and r['cor'] > 0)
            act_max = max((r['act'] for r in f), default=0)
            raiz_min = min((r['raizZ'] for r in f if r['vis']), default=0)
            print(f"  pasada{i+1} wizard n={len(f)} estados={estados} "
                  f"cor_max={cor_max:.3f} cor_n={cor_n} act_max={act_max:.3f} "
                  f"raiz_min={raiz_min}")
            todas.extend(f)

        viol = [r for r in todas if r['vis'] and r['cor'] > 0]
        act_pos = [r for r in todas if r['vis'] and r['act'] > 0]
        print(f'{ETIQUETA}: TOTAL muestras={len(todas)} '
              f'viol_corregida={len(viol)} fórmula_actual>0={len(act_pos)}')
        if viol:
            peor = max(viol, key=lambda r: r['cor'])
            print(f'{ETIQUETA}: PEOR viol cor={peor["cor"]} hueso='
                  f'{peor["corH"]} y={peor["corY"]} raiz={peor["raizZ"]} '
                  f'st={peor["st"]}')
            print(f'{ETIQUETA}: raiz en muestras de violación (primeras 12): '
                  f'{[r["raizZ"] for r in viol[:12]]}')
        print(f'{ETIQUETA}: pageerrors={len(errs)}', errs[:3] or '')
        json.dump({'losa': det, 'filas': todas, 'pageerrors': len(errs)},
                  open('/home/z/my-project/scripts/probe_out/diag_algebra.json',
                       'w', encoding='utf-8'), indent=1)
        await browser.close()
        # diagnóstico INFORMATIVO: éxito = inercia demostrada (act==0 siempre)
        # con hueco reproducido (viol>0) — no depende de rc para el fix
        ok = (not errs) and (not act_pos)
        print(f'{ETIQUETA}: INERCIA_DEMOSTRADA={"SI" if ok else "NO"} '
              f'HUECO_REPRODUCIDO={"SI" if viol else "NO"}')
        sys.exit(0 if ok else 1)


asyncio.run(main())
