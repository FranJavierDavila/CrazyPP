#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
probe_diag_wizard_rally.py — fase 328 · diagnóstico del hueco de la GUARDIA
UNIVERSAL DE MESA en el caso testigo del dueño (wizard en rally).

La fase 326 dejó la guardia con `bordeS = cZS - side*hLS`, que para el
rival (sideSign −1 = extremo lejano, cabecera §30 del módulo) elige el borde
CERCANO (−0.23) en vez del propio (−2.97): profS = bone.z − bordeS ≤ 0 para
TODO hueso dentro de la huella → pushS=0 → la guardia jamás empuja.

Esta sonda mide, con el CUERPO VISIBLE y en el mundo:
  · profundidad máxima de huesos TORSO dentro de la huella medida desde el
    borde PROPIO del rival (fz[0]) — el empuje que la guardia debería dar;
  · raíz z (para ver si la corrección vino del clamp de cadera, no de la
    guardia);
  · la fórmula ACTUAL evaluada en vivo (profS_actual = bordeS_actual − bone.z
    para side=+1… — aquí side del rival es −1: bordeS_actual = cZS − side·hLS).
Uso: python3 probe_diag_wizard_rally.py <base> <etiqueta>
"""
import asyncio
import json
import sys
from playwright.async_api import async_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:3143/game.html'
ETIQUETA = sys.argv[2] if len(sys.argv) > 2 else 'DIAG-WIZ'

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
    const [x0, x1] = M.fx, [z0, z1] = M.fz;   // z0 = borde lejano (rival)
    const dentroXZ = (x, z) => x >= x0 && x <= x1 && z >= z0 && z <= z1;
    const torso = /hip|spine|chest|pelvis|torso|abdomen|neck|head|shoulder|clav/i;
    let vis = !!av.root.visible;
    for (let p = av.root.parent; p && vis; p = p.parent) vis = !!p.visible;
    let profPropia = 0, profHueso = '', profAltura = 0;
    if (vis) {
      for (const b of huesos) {
        if (dentroXZ(b.x, b.z) && torso.test(b.n)) {
          const d = b.z - z0;          // dentro desde el borde PROPIO (rival)
          if (d > profPropia) { profPropia = d; profHueso = b.n;
                                profAltura = b.y; }
        }
      }
    }
    return {
        st: G.rules.state, vis: vis,
        raizZ: +av.root.position.z.toFixed(3),
        profPropia: +profPropia.toFixed(3), profHueso, profAltura: +profAltura.toFixed(3),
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
            '() => window.__PP_GAME && window.__PP_GAME._avatGlb && '
            'Object.keys(window.__PP_GAME._avatGlb.skins||{}).length >= 10',
            timeout=90000)
        version = await pagina.evaluate('() => window.__PP_VERSION')
        print(f'{ETIQUETA}: build {version}')

        # mismo cauce del probe guardia: el champ se LANZA primero (el duelo
        # real asienta la mesa en −1.6 y arma el rig), luego el arnés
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
            const av = G._avatGlb;
            av._skinReq = 'wizard'; G._avCargarSkin(av, 'wizard');
        }''')
        await pagina.wait_for_function(
            '() => window.__PP_GAME && window.__PP_GAME._avatGlb && '
            'window.__PP_GAME._avatGlb.skinId === "wizard" && '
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

        # esperar a que el punto real arranque (el saque IA pasa a rally) —
        # el caso testigo del dueño es la ZANCADA del rally, no el serve
        try:
            await pagina.wait_for_function(
                '() => window.__PP_GAME && window.__PP_GAME.rules && '
                'window.__PP_GAME.rules.state === "rally"', timeout=60000)
            print(f'{ETIQUETA}: rally EN MARCHA')
        except Exception:
            print(f'{ETIQUETA}: sin rally en 60 s — se muestrea igualmente')

        filas = []
        racha = 0; racha_max = 0
        # ESTRÉS DETERMINISTA: bola profunda + zancada mocap forzada cada
        # ~1.5 s — el caso testigo del dueño (lunge sobre la mesa) deja de
        # depender de la varianza del IA. La física del vuelo no se evalúa
        # aquí: sólo el posicionamiento/animación del cuerpo.
        for i in range(96):
            if i % 12 == 0:
                await pagina.evaluate('''() => {
                    const G = window.__PP_GAME, av = window.__PP_GAME._avatGlb;
                    /* bola CORTA en el lado IA (tras la red, z −0.55, baja):
                     * el lunge profundo del cuerpo (el caso testigo del
                     * dueño) dispara contra bolas cortas — el IA debe
                     * estirarse sobre la mesa para alcanzarla */
                    if (G.ball && G.ball.pos) {
                        G.ball.pos.set(0.05, 0.80, -0.55);
                        if (G.ball.vel) G.ball.vel.set(0, 0, 0);
                    }
                    if (av && av.atado && av.atado.mocapGolpear) {
                        try { av.atado.mocapGolpear('lob', 0.30, true); }
                        catch (eM) { /* */ }
                    }
                }''')
            m = await pagina.evaluate(MUESTRA)
            if m:
                filas.append(m)
                if m['vis'] and m['profPropia'] > 0:
                    racha += 1; racha_max = max(racha_max, racha)
                else:
                    racha = 0
            await pagina.wait_for_timeout(125)
        prof_max = max((f['profPropia'] for f in filas), default=0)
        con_prof = sum(1 for f in filas if f['profPropia'] > 0)
        raiz_min = min((f['raizZ'] for f in filas if f['vis']), default=0)
        peor = max(filas, key=lambda f: f['profPropia'])
        estados = {}
        for f in filas:
            estados[f['st']] = estados.get(f['st'], 0) + 1
        print(f'{ETIQUETA}: muestras={len(filas)} estados={estados}')
        print(f'{ETIQUETA}: PROF_PROPIA_MAX={prof_max:.3f} m '
              f'(hueso={peor["profHueso"]} a y={peor["profAltura"]}) '
              f'muestras_con_prof={con_prof} racha_max={racha_max} '
              f'raiz_z_min={raiz_min} pageerrors={len(errs)}')
        print(f'{ETIQUETA}: muestras con prof>0 y raiz clavada en −3.82: '
              f'{sum(1 for f in filas if f["profPropia"] > 0 and f["raizZ"] > -3.83)}')
        json.dump({'losa': det, 'filas': filas,
                   'pageerrors': len(errs)},
                  open('/home/z/my-project/scripts/probe_out/diag_wizard.json',
                       'w', encoding='utf-8'), indent=1)
        await browser.close()
        sys.exit(1 if (errs or prof_max > 0) else 0)


asyncio.run(main())
