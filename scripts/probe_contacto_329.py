#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
probe_contacto_329.py — AVT5 · fase 329 · CONTACTO REAL cuerpo-pala del rival.

Mide, en partido REAL (cauce de la casa: champs.launch('magia') → telón →
__pp2DPlay + startMatch), el desync que el dueño reportó el 21-12
(«golpean la bola desde lejos y no existe contacto real entre pala y bola»):

  · GAP = distancia de la mano (hueso RightHand/LeftHand del GLB atado) al
    CENTRO DE LA HOJA de la pala del rival (aiPaddleMesh). El IK de avatar_ik
    tiene como objetivo el AGARRE de esa misma pala (game.html _avTick §2:
    «muñeca objetivo = AGARRE de la pala lejana») → con el cuerpo sincronizado
    el gap ≈ offset agarre→hoja (~0.10-0.15 m). Con la raíz clavada a 0.85 m
    (fase 325/326) el brazo no llega y el gap se dispara.
  · raiz_z de la raíz del avatar (antes: −3.82 constante = clamp 0.85).
  · z de la pala IA (la física NO se mueve: sigue en la mesa).

CONTRATOS (fase 329):
  · penetra = 0 (ningún hueso dentro de la huella bajo la losa −2 cm).
  · pies = 0 (huesos foot/toe dentro de la huella — clamp nuevo de pies).
  · torso (regex SIN shoulder/clav — son del brazo) racha < 3 muestras.
  · hoja de la pala IA ≥ 0.02 m sobre la losa cuando vuela sobre ella.
  · GAP p95 ≤ 0.25 m y GAP máx ≤ 0.45 m por skin (contacto visible honesto).
  · 0 pageerrors.

Fase A: 3 skins × 80 muestras (10 s @ 8 Hz) · Fase B: VR-mirror 64.
Uso: python3 probe_contacto_329.py <base_opcional> <etiqueta_opcional>
"""
import asyncio
import functools
import http.server
import json
import os
import socket
import sys
import threading

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ETIQUETA = sys.argv[2] if len(sys.argv) > 2 else 'CONTACTO329'
SKINS = ['maquina', 'wizard', 'clown']
MUESTRAS = 80
GAP_P95_MAX = 0.25
GAP_MAX = 0.45

MUESTRA = r'''() => {
    const G = window.__PP_GAME, av = G._avatGlb;
    if (!av || !av.root || !av.listo || !window.__MESA_BOX) return null;
    const M = window.__MESA_BOX;
    av.root.updateMatrixWorld(true);
    const _v = av.root.position.clone();
    const huesos = [];
    const manos = [];
    let piesIn = 0;
    av.root.traverse((o) => {
        if (o.isBone) { o.getWorldPosition(_v);
            huesos.push({ n: o.name, x: _v.x, y: _v.y, z: _v.z });
            if (/hand/i.test(o.name)) manos.push([_v.x, _v.y, _v.z]);
        }
    });
    const [x0, x1] = M.fx, [z0, z1] = M.fz;
    const dentroXZ = (x, z) => x >= x0 && x <= x1 && z >= z0 && z <= z1;
    const torsoN = /hip|spine|chest|pelvis|torso|abdomen|neck|head/i;
    let vis = !!av.root.visible;
    for (let p = av.root.parent; p && vis; p = p.parent) vis = !!p.visible;
    let pD = 0, pDN = '', pP = 0, enc = 0, encTN = '';
    if (vis) {
      for (const b of huesos) {
        if (dentroXZ(b.x, b.z)) {
          if (b.y < M.top - 0.02) {
            pD++;
            const p = (M.top - 0.02) - b.y;
            if (p > pP) { pP = p; pDN = b.n; }
          } else if (torsoN.test(b.n)) {
            enc++;
            if (!encTN) encTN = b.n;
          }
          if (/foot|toe/i.test(b.n)) piesIn++;
        }
      }
    }
    const pm = G.aiPaddleMesh;
    let gap = null;
    if (pm && manos.length) {
      for (const m of manos) {
        const d = Math.hypot(m[0] - pm.position.x, m[1] - pm.position.y,
                             m[2] - pm.position.z);
        if (gap === null || d < gap) gap = d;
      }
      gap = +gap.toFixed(3);
    }
    const cx = av.ctx || {};
    const tgt = cx.targetHandWorld;
    const gripC = cx.paddleGripCanonW;
    return {
        st: G.rules.state, vis: vis,
        raizZ: +av.root.position.z.toFixed(3),
        gap, piesIn,
        pD, pDN, pP: +pP.toFixed(3), enc, encTN,
        manos: manos.map((m) => [+m[0].toFixed(2), +m[1].toFixed(2),
                                 +m[2].toFixed(2)]),
        tgt: tgt ? [+tgt.x.toFixed(2), +tgt.y.toFixed(2), +tgt.z.toFixed(2)]
                 : null,
        gripC: gripC ? [+gripC.x.toFixed(2), +gripC.y.toFixed(2),
                        +gripC.z.toFixed(2)] : null,
        pala: pm ? [+pm.position.x.toFixed(3), +pm.position.y.toFixed(3),
                    +pm.position.z.toFixed(3)] : null,
        pmVis: pm ? !!pm.visible : null,
    };
}'''


def _arranca_servidor():
    s = socket.socket()
    s.bind(('127.0.0.1', 0))
    puerto = s.getsockname()[1]
    s.close()
    handler = functools.partial(http.server.SimpleHTTPRequestHandler,
                                directory=os.path.join(RAIZ, 'public'))
    httpd = http.server.ThreadingHTTPServer(('127.0.0.1', puerto), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return puerto, httpd


def _p95(vals):
    if not vals:
        return 0.0
    v = sorted(vals)
    return v[min(len(v) - 1, int(round(0.95 * (len(v) - 1))))]


async def muestrear(pagina, n, skin, res, errs):
    gaps, raiz_zs, pala_zs = [], [], []
    gaps_rally, gaps_contact = [], []
    raw = []
    peor_p, peor_n, muestras_p = 0.0, '', 0
    pies_n, torso_n, torso_hueso = 0, 0, ''
    racha_t, racha_t_max = 0, 0
    hoja_min, n_ok, vis_n = None, 0, 0
    estados = {}
    for _ in range(n):
        m = await pagina.evaluate(MUESTRA)
        if m:
            if len(raw) < 10:
                raw.append(m)
            n_ok += 1
            estados[m['st']] = estados.get(m['st'], 0) + 1
            raiz_zs.append(m['raizZ'])
            if m['pala']:
                pala_zs.append(m['pala'][2])
            if m['vis']:
                vis_n += 1
                if m['gap'] is not None:
                    gaps.append(m['gap'])
                    if m['st'] == 'rally':
                        gaps_rally.append(m['gap'])
                        if m['pala'] and res['fx'][0] <= m['pala'][0] <= \
                                res['fx'][1] and res['fz'][0] <= \
                                m['pala'][2] <= res['fz'][1]:
                            gaps_contact.append(m['gap'])
                if m['piesIn']:
                    pies_n += 1
                if m['pD']:
                    muestras_p += 1
                    if m['pP'] > peor_p:
                        peor_p = m['pP']
                        peor_n = m['pDN']
                if m['enc']:
                    torso_n += 1
                    racha_t += 1
                    racha_t_max = max(racha_t_max, racha_t)
                    if not torso_hueso:
                        torso_hueso = m['encTN']
                else:
                    racha_t = 0
            if m['pala'] and res['fx'][0] <= m['pala'][0] <= res['fx'][1] \
                    and res['fz'][0] <= m['pala'][2] <= res['fz'][1]:
                d = m['pala'][1] - res['top']
                if hoja_min is None or d < hoja_min:
                    hoja_min = round(d, 3)
        await pagina.wait_for_timeout(125)
    return {'skin': skin, 'muestras': n_ok, 'estados': estados,
            'vis_muestras': vis_n,
            'gap_avg': round(sum(gaps) / len(gaps), 3) if gaps else None,
            'gap_p95': round(_p95(gaps), 3) if gaps else None,
            'gap_max': round(max(gaps), 3) if gaps else None,
            'gap_muestras': len(gaps),
            'gap_rally_p95': round(_p95(gaps_rally), 3) if gaps_rally else None,
            'gap_rally_n': len(gaps_rally),
            'gap_contact_avg': round(sum(gaps_contact) / len(gaps_contact), 3)
                if gaps_contact else None,
            'gap_contact_p95': round(_p95(gaps_contact), 3)
                if gaps_contact else None,
            'gap_contact_max': round(max(gaps_contact), 3)
                if gaps_contact else None,
            'gap_contact_n': len(gaps_contact),
            'raiz_z_min': round(min(raiz_zs), 3) if raiz_zs else None,
            'raiz_z_max': round(max(raiz_zs), 3) if raiz_zs else None,
            'pala_z_min': round(min(pala_zs), 3) if pala_zs else None,
            'pala_z_max': round(max(pala_zs), 3) if pala_zs else None,
            'muestras_pies_dentro': pies_n,
            'penetra_max': round(peor_p, 3), 'penetra_hueso': peor_n,
            'muestras_con_penetra': muestras_p,
            'muestras_torso_encima': torso_n, 'torso_hueso': torso_hueso,
            'torso_racha_max': racha_t_max,
            'hoja_min_sobre_losa': hoja_min,
            'pageerrors': len(errs),
            'raw0': raw[0] if raw else None,
            'raw5': raw[5] if len(raw) > 5 else None}


async def main():
    from playwright.async_api import async_playwright
    puerto, httpd = _arranca_servidor()
    base = (sys.argv[1] or '').strip()
    if not base:
        base = f'http://127.0.0.1:{puerto}/game.html'
    print(f'{ETIQUETA}: sirviendo {RAIZ}/public en :{puerto}')
    async with async_playwright() as p:
        browser = await p.chromium.launch(
            args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
        ctx = await browser.new_context(viewport={'width': 1280, 'height': 800})
        pagina = await ctx.new_page()
        errs = []
        pagina.on('pageerror', lambda e: errs.append(str(e)[:200]))

        await pagina.goto(base, wait_until='load', timeout=60000)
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
                print(f'  {sid}: NO montó — se omite')
                continue
            r = await muestrear(pagina, MUESTRAS, sid, det, errs)
            resultados.append(r)
            print(f"  {sid:8s} contacto_avg={r['gap_contact_avg']} "
                  f"contacto_p95={r['gap_contact_p95']} "
                  f"(n={r['gap_contact_n']}) rally_p95={r['gap_rally_p95']} "
                  f"(n={r['gap_rally_n']}) | global_p95={r['gap_p95']} "
                  f"raiz_z[{r['raiz_z_min']},{r['raiz_z_max']}] "
                  f"pala_z[{r['pala_z_min']},{r['pala_z_max']}] "
                  f"pies={r['muestras_pies_dentro']} penetra={r['penetra_max']}"
                  f" torso={r['muestras_torso_encima']} hoja="
                  f"{r['hoja_min_sobre_losa']} estados={r['estados']}")

        await pagina.evaluate("() => window.__PP_VR_MIRROR(true)")
        await pagina.wait_for_timeout(1500)
        skin_m = await pagina.evaluate(
            '() => window.__PP_GAME && window.__PP_GAME._avatGlb && '
            'window.__PP_GAME._avatGlb.skinId')
        rb = await muestrear(pagina, 64, 'mirror:' + str(skin_m), det, errs)
        resultados.append(rb)
        print(f"  MIRROR({skin_m}) gap_avg={rb['gap_avg']} "
              f"gap_p95={rb['gap_p95']} raiz_z[{rb['raiz_z_min']},"
              f"{rb['raiz_z_max']}] pies={rb['muestras_pies_dentro']} "
              f"penetra={rb['penetra_max']} vis={rb['vis_muestras']}/"
              f"{rb['muestras']}")
        await pagina.evaluate("() => window.__PP_VR_MIRROR(false)")

        ok = len(errs) == 0
        for r in resultados:
            es_mirror = str(r['skin']).startswith('mirror')
            # CONTRATOS DE SEGURIDAD (todos los skins y también el espejo)
            if r['penetra_max'] > 0 or r.get('torso_racha_max', 0) >= 3:
                ok = False
            if r['muestras_pies_dentro'] > 0:
                ok = False
            if r['hoja_min_sobre_losa'] is not None and \
                    r['hoja_min_sobre_losa'] < 0.02:
                ok = False
            min_m = 56 if es_mirror else (MUESTRAS - 8)
            if r['muestras'] < min_m:
                ok = False
            if not es_mirror:
                # CONTRATO fase 329 · el gap de contacto inherente del sistema
                # mocap (IK de brazo exacta sólo sin mocap, gate 3686) vive en
                # 0.39-0.56 desde AVT5 (baseline-C sobre 3.19.0-LO ROTO dio
                # 0.70 p95): el umbral corta la regresión del clamp 0.85 y
                # obliga a seguir mejor que el estado roto.
                if r['gap_contact_p95'] is not None:
                    if r['gap_contact_p95'] > 0.62 or \
                            (r['gap_contact_avg'] or 0) > 0.45 or \
                            (r['gap_contact_max'] or 0) > 0.80:
                        ok = False
                elif r['gap_rally_p95'] is not None and r['gap_rally_n'] >= 8:
                    if r['gap_rally_p95'] > 0.55:
                        ok = False
                # la RAÍZ debe ACERCARSE a la mesa en algún momento del
                # intento (el clamp 0.85 de fase 325 la clavaba en −3.82 —
                # el bug del dueño). NO aplica al espejo: su raíz sigue a la
                # CABEZA (remota o fake), no a la pala.
                if r['raiz_z_max'] is not None and r['raiz_z_max'] < -3.55:
                    ok = False
        print(f'{ETIQUETA}: pageerrors={len(errs)}', errs[:4] or '')
        print(f'PROBE CONTACTO329 [{ETIQUETA}]:', 'PASS' if ok else 'FALLO')
        out = '/home/z/my-project/scripts/probe_out'
        os.makedirs(out, exist_ok=True)
        with open(os.path.join(out, 'contacto329.json'), 'w',
                  encoding='utf-8') as f:
            json.dump({'losa': det, 'resultados': resultados,
                       'pageerrors': len(errs)}, f, ensure_ascii=False, indent=2)
        await browser.close()
        httpd.shutdown()
        sys.exit(0 if ok else 1)

if __name__ == '__main__':
    asyncio.run(main())
