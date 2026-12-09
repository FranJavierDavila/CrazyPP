#!/usr/bin/env python3
"""FASE 205 · verificación del lab v4 STANDALONE (v6 estudio de estética)
en los tres contextos:
  A · file://      (doble clic del dueño — era el caso roto)
  B · http site/   (así se sirve en el preview)
  C · ?modo=captura (rejilla QA determinista, window.__listo)
Comprueba: etq viva, duraciones de los 5 clips, medidas (pies ≥ 0), ciclo
AUTO, cero errores de página · MARCADO manual (v5c): clip cargado → paso a
fotograma → Marcar suelta/impacto → ticks/CLAVES/JSON → avatar conserva
marcas → PERSISTENCIA (v5d) → Borrar · ESTÉTICA (v6): material por malla
(color) + accesorio .glb anclado a hueso (pos/rot/hueso) + JSON estética +
persistencia tras recarga + re-anclaje al cambiar de avatar + drop que
distingue accesorio de avatar → Quitar + Restaurar todo."""
import asyncio, functools, http.server, socketserver, threading, os, sys
from playwright.async_api import async_playwright

STANDALONE = '/home/z/my-project/download/lab_fase205_v4.html'
SITE = '/home/z/my-project/fase205_stage/site'
PUERTO = 8793
SALIDA = '/tmp/diag205std'
FPS = 30
GLB_CLIP = SITE + '/assets/avatares/mocap/basico_saque_derecha_bajo.glb'
GLB_AVATAR = '/home/z/my-project/fase205_stage/avatar_prueba_nombres.glb'
GLB_ACCESORIO = '/home/z/my-project/fase205_stage/accesorio_prueba.glb'

MUESTRAS = [
    ('idle', 30 / FPS, 'guardia'),
    ('golpe', 19 / FPS, 'golpe_f19'),
    ('reves', 16 / FPS, 'reves_f16'),
    ('defensivo', 12 / FPS, 'defensivo_f12'),
    ('saque', 20 / FPS, 'saque_f20'),
    ('saque', 37 / FPS, 'saque_f37'),
]

def pie_min(med):
    # «cabeza 1.79 · cadera 0.97 · pie 0.04 m · escala …»
    for tok in med.split('·'):
        if 'pie' in tok:
            try: return float(tok.strip().split()[1])
            except Exception: return None
    return None

async def chequea_visor(pg, tag, cap):
    await pg.wait_for_function(
        'window.__lab205 && window.__lab205.dur > 0', timeout=90000)
    est = await pg.evaluate(
        '({etq: document.getElementById("etq").textContent, '
        'yaw: __lab205.YAW, esc: __lab205.ESCALA, '
        'durs: Object.fromEntries(Object.entries(__lab205.acciones)'
        '.map(([k,a]) => [k, +a.getClip().duration.toFixed(4)])), '
        'nHuesos: __lab205.rigBase.size})')
    print('  etq: "%s"' % est['etq'])
    print('  yaw=%.3f rad (%.0f deg) · escala=%.4f · huesos=%d' %
          (est['yaw'], est['yaw'] * 180 / 3.14159, est['esc'], est['nHuesos']))
    print('  duraciones:', est['durs'])
    assert len(est['durs']) == 5, 'FALTAN CLIPS: %d/5' % len(est['durs'])
    ok = True
    for idc, t, eti in MUESTRAS:
        med = await pg.evaluate(
            f'(function(){{ __lab205.poseExacta("{idc}", {t:.6f});'
            f' __lab205.mixer.update(0);'
            f' return __lab205.medidas; }})()')
        p = pie_min(med)
        estado = 'OK' if (p is not None and p >= -0.02) else 'HUNDE'
        print(f'  {eti:14s} → {med}  [{estado}]')
        if estado != 'OK': ok = False
        await pg.screenshot(path=f'{SALIDA}/{cap}_{eti}.png')
    # ciclo AUTO en marcha
    await pg.evaluate('__lab205.lanzar("idle")')
    await pg.wait_for_timeout(2600)
    vivo = await pg.evaluate(
        '({activo: __lab205.activo, fase: __lab205.fase, '
        'frame: __lab205.frame, fTot: __lab205.fTot})')
    print('  AUTO tras 2.6 s:', vivo)
    await pg.screenshot(path=f'{SALIDA}/{cap}_ciclo.png')
    return ok

def mano_ok(m):
    # evaluate serializa THREE.Vector3 como {x, y, z}
    return bool(m) and all(k in m for k in ('x', 'y', 'z')) and all(
        -1.5 < m[k] < 2.0 for k in ('x', 'y', 'z'))

async def chequea_marcado(pg, tag):
    """v5c · flujo completo de MARCADO manual sobre un clip cargado."""
    # 1 · cargar el saque como clip DINÁMICO (sin marcas conocidas)
    await pg.set_input_files('#inpGlb', GLB_CLIP)
    await pg.wait_for_function(
        'document.querySelector("button[data-clip=din1]") && '
        '__lab205.claves.din1 === null', timeout=30000)
    print('  clip dinámico cargado (sin marcas) OK')
    # 2 · AUTO fuera + pose congelada en f0 (determinista)
    await pg.evaluate(
        'document.getElementById("btnAuto").click(); '
        '__lab205.lanzar("din1"); __lab205.poseExacta("din1", 0)')
    await pg.wait_for_timeout(300)
    f0 = await pg.evaluate('__lab205.frame')
    assert f0 == 0, 'pose congelada no está en f0: ' + str(f0)
    # 3 · teclado: → f1, ← f0 (paso a paso)
    await pg.keyboard.press('ArrowRight')
    await pg.wait_for_timeout(200)
    f1 = await pg.evaluate('__lab205.frame')
    assert f1 == 1, 'ArrowRight no avanza 1 fotograma: %s' % f1
    await pg.keyboard.press('ArrowLeft')
    await pg.wait_for_timeout(200)
    f2 = await pg.evaluate('__lab205.frame')
    assert f2 == 0, 'ArrowLeft no retrocede: %s' % f2
    print('  paso a fotograma por teclado OK (→ 1, ← 0)')
    # 4 · scrubber a f20 + Marcar suelta
    await pg.evaluate(
        'const s = document.getElementById("scrub"); s.value = "20"; '
        's.dispatchEvent(new Event("input"))')
    await pg.click('#btnMarcarS')
    await pg.wait_for_timeout(150)
    mk = await pg.evaluate(
        '({fs: __lab205.claves.din1 && __lab205.claves.din1.fSuelta, '
        'banner: document.getElementById("clave").textContent, '
        'claves: document.getElementById("claves").textContent})')
    assert mk['fs'] == 20, 'fSuelta marcado != 20: ' + str(mk)
    assert 'MARCADA SUELTA' in mk['banner'], 'banner sin confirmación: ' + mk['banner']
    assert 'SUELTA  f20' in mk['claves'], 'panel CLAVES sin SUELTA f20'
    # 5 · scrubber a f37 + Marcar impacto
    await pg.evaluate(
        'const s = document.getElementById("scrub"); s.value = "37"; '
        's.dispatchEvent(new Event("input"))')
    await pg.click('#btnMarcarI')
    await pg.wait_for_timeout(150)
    mk2 = await pg.evaluate(
        '({fi: __lab205.claves.din1 && __lab205.claves.din1.fImpacto, '
        'claves: document.getElementById("claves").textContent, '
        'mano: __lab205.posClaves.din1 && __lab205.posClaves.din1.fImpacto '
        '&& __lab205.posClaves.din1.fImpacto.d})')
    assert mk2['fi'] == 37, 'fImpacto marcado != 37: ' + str(mk2)
    assert 'IMPACTO f37' in mk2['claves'], 'panel CLAVES sin IMPACTO f37'
    assert mano_ok(mk2['mano']), 'manoD fuera de rango: ' + str(mk2['mano'])
    print('  marcas suelta f20 + impacto f37 OK · manoD',
          {k: round(mk2['mano'][k], 3) for k in ('x', 'y', 'z')})
    # 6 · ticks de color en el scrubber (1 amarillo + 1 rojo)
    nt = await pg.evaluate(
        '({s: document.querySelectorAll("#ticks i.s").length, '
        'i: document.querySelectorAll("#ticks i.i").length})')
    assert nt['s'] == 1 and nt['i'] == 1, 'ticks de color: ' + str(nt)
    # 7 · datosJuego() + botón Copiar JSON
    dj = await pg.evaluate(
        'JSON.stringify(__lab205.datosJuego().clips.din1)')
    import json as _j
    d1 = _j.loads(dj)
    assert d1['suelta']['f'] == 20 and d1['impacto']['f'] == 37, \
        'datosJuego din1 mal: ' + dj[:200]
    await pg.click('#btnCopiar')
    await pg.wait_for_timeout(400)
    cop = await pg.evaluate(
        '({banner: document.getElementById("clave").textContent, '
        'abierto: document.getElementById("jsonBox").className, '
        'json: document.getElementById("jsonTxt").value.length})')
    ok_copiar = 'portapapeles' in cop['banner'] or 'abierto' in cop['abierto']
    assert ok_copiar, 'ni banner ni modal tras Copiar JSON: ' + str(cop)
    if 'abierto' in cop['abierto']:
        assert cop['json'] > 300, 'JSON de datos vacío en modal: ' + str(cop)
    print('  Copiar JSON OK (%s)' %
          ('portapapeles' if 'portapapeles' in cop['banner'] else 'modal'))
    await pg.screenshot(path=f'{SALIDA}/{tag}_marcado.png')
    # 8 · cambio de AVATAR conservando las marcas del clip dinámico
    await pg.set_input_files('#inpAvatar', GLB_AVATAR)
    await pg.wait_for_function(
        '__lab205.avatar === "avatar_prueba_nombres"', timeout=30000)
    await pg.wait_for_timeout(600)
    av = await pg.evaluate(
        '({fs: __lab205.claves.din1 && __lab205.claves.din1.fSuelta, '
        'fi: __lab205.claves.din1 && __lab205.claves.din1.fImpacto, '
        'mano: __lab205.posClaves.din1 && __lab205.posClaves.din1.fSuelta '
        '&& __lab205.posClaves.din1.fSuelta.d, med: __lab205.medidas, '
        'nClips: Object.keys(__lab205.acciones).length})')
    assert av['fs'] == 20 and av['fi'] == 37, \
        'marcas no sobreviven al avatar: ' + str(av)
    assert mano_ok(av['mano']), \
        'mano recalculada fuera de rango: ' + str(av['mano'])
    p = pie_min(av['med'])
    assert p is not None and p >= -0.02, 'avatar se hunde: ' + av['med']
    assert av['nClips'] == 6, 'clips tras avatar: %d' % av['nClips']
    print('  avatar montado · marcas conservadas ·', av['med'])
    await pg.screenshot(path=f'{SALIDA}/{tag}_avatar.png')
    # 8b · PERSISTENCIA (v5d): recargar la página y volver a cargar el
    #      mismo .glb → las marcas (guardadas por NOMBRE) vuelven solas
    await pg.reload(wait_until='domcontentloaded')
    await pg.wait_for_function(
        'window.__lab205 && window.__lab205.dur > 0', timeout=90000)
    await pg.set_input_files('#inpGlb', GLB_CLIP)
    await pg.wait_for_function(
        'document.querySelector("button[data-clip=din1]") && '
        '__lab205.claves.din1 && __lab205.claves.din1.fSuelta === 20',
        timeout=30000)
    din = await pg.evaluate(
        '({fs: __lab205.claves.din1.fSuelta, fi: __lab205.claves.din1.fImpacto})')
    assert din['fs'] == 20 and din['fi'] == 37, \
        'marcas no restauradas al recargar: ' + str(din)
    print('  persistencia al recargar OK (din1 f20/f37 restauradas solas)')
    # 9 · Borrar marcas
    await pg.click('button[data-clip="din1"]')
    await pg.click('#btnBorrar')
    await pg.wait_for_timeout(150)
    bo = await pg.evaluate(
        '({sin: "din1" in __lab205.claves, '
        'txt: document.getElementById("claves").textContent})')
    assert not bo['sin'], 'borrarMarcas no borró din1'
    assert 'sin marcas' in bo['txt'], 'CLAVES sin estado sin marcas'
    print('  Borrar marcas OK')

async def chequea_estetica(pg, tag):
    """v6 · flujo completo del ESTUDIO DE ESTÉTICA."""
    # 1 · panel visible por defecto + lista de mallas poblada
    await pg.wait_for_function(
        'window.__lab205 && window.__lab205.estetica && '
        'window.__lab205.estetica.mats.length > 0', timeout=30000)
    vis = await pg.evaluate(
        '({abierto: document.getElementById("estetica")'
        '.classList.contains("abierto"), '
        'nMallas: __lab205.estetica.mats.length, '
        'nOps: document.querySelectorAll("#selMalla option").length, '
        'nHuesos: document.querySelectorAll("#selHueso option").length})')
    assert vis['abierto'], 'panel estética no visible al arrancar'
    assert vis['nMallas'] == vis['nOps'] and vis['nMallas'] > 0, \
        'lista de mallas vacía: ' + str(vis)
    assert vis['nHuesos'] > 40, 'select de huesos vacío: ' + str(vis)
    print('  panel estética OK · mallas %d · huesos %d' %
          (vis['nMallas'], vis['nHuesos']))
    # 2 · MATERIAL: color rojo en la 1ª malla vía el input de color
    await pg.evaluate(
        'const i = document.getElementById("matColor"); '
        'i.value = "#ff0000"; i.dispatchEvent(new Event("input"))')
    await pg.wait_for_timeout(150)
    m1 = await pg.evaluate(
        '({hex: __lab205.estetica.mats[0].mat.color.getHexString(), '
        'cfg: __lab205.estetica.mats[0].cfg, '
        'med: __lab205.medidas})')
    assert m1['hex'] == 'ff0000', 'color no aplicado: ' + str(m1)
    assert m1['cfg'] and m1['cfg']['color'] == '#ff0000', \
        'cfg no registrada: ' + str(m1)
    assert pie_min(m1['med']) is not None, 'medidas rotas tras material'
    print('  material: color rojo aplicado + cfg OK')
    # 3 · restaurar
    await pg.click('#btnMatRestaurar')
    await pg.wait_for_timeout(150)
    m2 = await pg.evaluate(
        '({hex: __lab205.estetica.mats[0].mat.color.getHexString(), '
        'cfg: __lab205.estetica.mats[0].cfg})')
    assert m2['cfg'] is None and m2['hex'] != 'ff0000', \
        'restaurar malla no volvió al original: ' + str(m2)
    print('  Restaurar malla OK (base %s)' % m2['hex'])
    # 4 · COMPLEMENTO: cargar el accesorio de prueba
    await pg.set_input_files('#inpObjeto', GLB_ACCESORIO)
    await pg.wait_for_function(
        '__lab205.estetica.comps.length === 1', timeout=30000)
    await pg.wait_for_timeout(300)
    c1 = await pg.evaluate(
        '(function(){ const p = __lab205.estetica.comps[0];'
        ' const e = __lab205.rigBase.get(p.hueso);'
        ' const V = p.pivot.position.constructor;'
        ' __lab205.raiz.updateMatrixWorld(true);'
        ' const w = new V(); p.pivot.getWorldPosition(w);'
        ' const o = new V(); e.nodo.getWorldPosition(o);'
        ' return {nombre: p.nombre, hueso: p.hueso,'
        ' delta: +Math.hypot(w.x-o.x, w.y-o.y, w.z-o.z).toFixed(3),'
        ' y: +w.y.toFixed(2)}; })()')
    assert c1['nombre'] == 'accesorio_prueba', 'nombre: ' + str(c1)
    assert c1['hueso'] == 'mixamorighead', \
        'hueso por defecto no es Head: ' + str(c1)
    assert c1['delta'] < 0.05, \
        'accesorio no está en el origen del hueso: ' + str(c1)
    print('  complemento en mixamorig:Head OK (delta %.3f m · y %.2f)' %
          (c1['delta'], c1['y']))
    # 5 · slider pos Y +0.15 METROS → el pivot queda a 0.15 m del hueso
    # (aserto LOCAL al frame: con la animación en marcha la Y absoluta del
    # hueso oscila — comparar contra una medida de otro instante es inválido)
    await pg.evaluate(
        'const s = document.getElementById("cPy"); s.value = "0.15"; '
        's.dispatchEvent(new Event("input"))')
    await pg.wait_for_timeout(150)
    mv = await pg.evaluate(
        '(function(){ const p = __lab205.estetica.comps[0];'
        ' const e = __lab205.rigBase.get(p.hueso);'
        ' const V = p.pivot.position.constructor;'
        ' __lab205.raiz.updateMatrixWorld(true);'
        ' const w = new V(); p.pivot.getWorldPosition(w);'
        ' const o = new V(); e.nodo.getWorldPosition(o);'
        ' return {py: p.pos[1],'
        ' delta: +Math.hypot(w.x-o.x, w.y-o.y, w.z-o.z).toFixed(3)}; })()')
    assert mv['py'] == 0.15, 'pos métrica no guardada: ' + str(mv)
    assert abs(mv['delta'] - 0.15) < 0.03, \
        'pos Y +0.15 m no dejó el accesorio a 0.15 m del hueso: ' + str(mv)
    print('  slider pos Y métrico OK (delta %.3f m)' % mv['delta'])
    # 6 · pos a 0 y cambiar hueso a la mano derecha → pivot en la mano
    await pg.evaluate(
        'const s = document.getElementById("cPy"); s.value = "0"; '
        's.dispatchEvent(new Event("input"))')
    await pg.wait_for_timeout(100)
    await pg.evaluate(
        'const s = document.getElementById("selHueso"); '
        's.value = "mixamorigrighthand"; '
        's.dispatchEvent(new Event("change"))')
    await pg.wait_for_timeout(200)
    mano = await pg.evaluate(
        '(function(){ const p = __lab205.estetica.comps[0];'
        ' const e = __lab205.rigBase.get(p.hueso);'
        ' const V = p.pivot.position.constructor;'
        ' __lab205.raiz.updateMatrixWorld(true);'
        ' const w = new V(); p.pivot.getWorldPosition(w);'
        ' const o = new V(); e.nodo.getWorldPosition(o);'
        ' const b2 = __lab205.rigBase.get("mixamorigrighthand");'
        ' const h = new V(); b2.nodo.getWorldPosition(h);'
        ' return {hueso: p.hueso, selVal: document.getElementById("selHueso").value,'
        ' padre: p.pivot.parent ? p.pivot.parent.type : "null",'
        ' delta: +Math.hypot(w.x-o.x, w.y-o.y, w.z-o.z).toFixed(3),'
        ' distMano: +Math.hypot(w.x-h.x, w.y-h.y, w.z-h.z).toFixed(3)}; })()')
    assert mano['hueso'] == 'mixamorigrighthand', \
        'el cambio de hueso no se aplicó: ' + str(mano)
    assert mano['delta'] < 0.05, \
        'accesorio no sigue al hueso mano: ' + str(mano)
    print('  re-ancla a mixamorig:RightHand OK (delta %.3f m)' % mano['delta'])
    # 7 · JSON estética (contrato del juego)
    await pg.click('#btnEstJson')
    await pg.wait_for_timeout(400)
    je = await pg.evaluate(
        '({banner: document.getElementById("clave").textContent, '
        'abierto: document.getElementById("jsonBox").className, '
        'txt: document.getElementById("jsonTxt").value})')
    import json as _j
    if 'abierto' in je['abierto'] and je['txt']:
        j = _j.loads(je['txt'])
    else:
        j = _j.loads(await pg.evaluate('JSON.stringify(__lab205.estetica.json())'))
    assert j['tipo'] == 'estetica_avatar_crazypp', str(j)[:120]
    # el hueso sale con el nombre de nodo REAL que ve el juego (three
    # sanea «mixamorig:RightHand» → «mixamorigRightHand»): comparación canónica
    hj = j['complementos'][0]['hueso'].replace(':', '').replace('.', '').lower()
    assert len(j['complementos']) == 1 and hj == 'mixamorigrighthand', \
        'JSON complementos mal: ' + str(j['complementos'])
    assert len(j['materiales']) == 0, \
        'JSON materiales debe estar vacío tras restaurar: ' + str(j['materiales'])
    print('  JSON estética OK (complemento mixamorig:RightHand)')
    await pg.screenshot(path=f'{SALIDA}/{tag}_estetica.png')
    # 8 · PERSISTENCIA: recargar → material + complemento (base64) vuelven
    await pg.reload(wait_until='domcontentloaded')
    await pg.wait_for_function(
        'window.__lab205 && window.__lab205.dur > 0 && '
        '__lab205.estetica && __lab205.estetica.comps.length === 1',
        timeout=90000)
    pr = await pg.evaluate(
        '(function(){ const p = __lab205.estetica.comps[0];'
        ' const V = p.pivot.position.constructor;'
        ' const w = new V(), o = new V();'
        ' p.pivot.getWorldPosition(w);'
        ' const py = w.y;'
        ' const b = __lab205.rigBase.get(p.hueso);'
        ' b.nodo.getWorldPosition(o);'
        ' const d = Math.hypot(w.x - o.x, w.y - o.y, w.z - o.z);'
        ' return {hueso: p.hueso, dist: +d.toFixed(3), py: +py.toFixed(2)}; })()')
    assert pr['hueso'] == 'mixamorigrighthand' and pr['dist'] < 0.05, \
        'complemento no restaurado/re-anclado: ' + str(pr)
    print('  persistencia estética OK (complemento en mano tras recarga)')
    # 9 · cambio de AVATAR con complemento montado → re-anclaje
    pre = await pg.evaluate(
        '(function(){ const h = __lab205.raiz.children.find('
        'o => o.name === "lab205_holder");'
        ' const e = __lab205.rigBase.get("mixamorighips");'
        ' const V = e.nodo.position.constructor;'
        ' const p = new V(); e.nodo.getWorldPosition(p);'
        ' const acc = __lab205.acciones[__lab205.activo];'
        ' let t = null;'
        ' if (acc) { const trs = acc.getClip().tracks;'
        '   for (const tr of trs) if (tr.name.indexOf(".position") > 0) {'
        '     let mn = 1e9, mx = -1e9;'
        '     for (let i = 1; i < tr.values.length; i += 3) {'
        '       mn = Math.min(mn, tr.values[i]); mx = Math.max(mx, tr.values[i]); }'
        '     t = {mn: +mn.toFixed(4), mx: +mx.toFixed(4)}; } }'
        ' return {holderY: +h.position.y.toFixed(3), med: __lab205.medidas,'
        ' comps: __lab205.estetica.comps.length, act: __lab205.activo,'
        ' hipsMundo: +p.y.toFixed(3), hipsLocal: +e.nodo.position.y.toFixed(4),'
        ' hipsTrack: t}; })()')
    await pg.set_input_files('#inpAvatar', GLB_AVATAR)
    await pg.wait_for_function(
        '__lab205.avatar === "avatar_prueba_nombres"', timeout=30000)
    await pg.wait_for_timeout(500)
    ra = await pg.evaluate(
        '(function(){ const p = __lab205.estetica.comps[0];'
        ' const e = __lab205.rigBase.get(p.hueso);'
        ' const V = p.pivot.position.constructor;'
        ' const h = __lab205.raiz.children.find(o => o.name === "lab205_holder");'
        ' const w = new V(); p.pivot.getWorldPosition(w);'
        ' const o = new V(); e.nodo.getWorldPosition(o);'
        ' return {holderY: +h.position.y.toFixed(3), hueso: p.hueso,'
        ' padre: p.pivot.parent ? (p.pivot.parent.type + "/" +'
        ' (p.pivot.parent.name || "?")) : "null",'
        ' delta: +Math.hypot(w.x-o.x, w.y-o.y, w.z-o.z).toFixed(3),'
        ' med: __lab205.medidas}; })()')
    if ra['holderY'] < 0.3 or ra['delta'] >= 0.3:
        print('  DIAG avatar: pre =', pre, '· post =', ra)
    assert ra['delta'] < 0.3 and ra['holderY'] > 0.3, \
        'complemento no re-anclado al avatar nuevo: ' + str(ra)
    await pg.screenshot(path=f'{SALIDA}/{tag}_estetica_avatar.png')
    # 10 · el DROP también distingue accesorio (vía inpGlb) → 2º comp
    await pg.set_input_files('#inpGlb', GLB_ACCESORIO)
    await pg.wait_for_function(
        '__lab205.estetica.comps.length === 2', timeout=30000)
    n2 = await pg.evaluate(
        '__lab205.estetica.comps[1].nombre')
    assert n2 == 'accesorio_prueba', 'drop de accesorio mal: ' + str(n2)
    print('  drop accesorio → complemento OK (2 complementos)')
    # 11 · Quitar complemento (2 veces) + Restaurar todo
    await pg.click('#btnCompQuitar')
    await pg.wait_for_timeout(150)
    await pg.click('#btnCompQuitar')
    await pg.wait_for_function(
        '__lab205.estetica.comps.length === 0', timeout=10000)
    ls = await pg.evaluate(
        'JSON.parse(localStorage.getItem("lab205_estetica_v1") || "{}")')
    assert not ls.get('comps'), 'LS con complementos tras quitar: ' + str(ls)
    print('  Quitar complemento OK · LS limpio')

async def main():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=SITE)
    socketserver.TCPServer.allow_reuse_address = True
    os.makedirs(SALIDA, exist_ok=True)
    TODOS_ERRS = []
    def vigila(pg, tag):
        pg.on('pageerror', lambda e: TODOS_ERRS.append(tag + ' pageerror: ' + str(e)))
        pg.on('console', lambda m: TODOS_ERRS.append(tag + ' ' + m.type + ': ' + m.text)
              if m.type == 'error' else None)
    with socketserver.TCPServer(('127.0.0.1', PUERTO), handler) as httpd:
        threading.Thread(target=httpd.serve_forever, daemon=True).start()
        async with async_playwright() as p:
            br = await p.chromium.launch(args=['--use-gl=angle', '--enable-webgl'])
            falla = False

            # A · file:// (el caso del dueño: doble clic)
            print('A · file://')
            pg = await br.new_page(viewport={'width': 1280, 'height': 800})
            vigila(pg, 'A')
            await pg.goto('file://' + STANDALONE, wait_until='domcontentloaded',
                          timeout=30000)
            if not await chequea_visor(pg, 'file', 'A'):
                falla = True
            print('D · marcado manual (file://)')
            try:
                await chequea_marcado(pg, 'A')
            except Exception as e:
                print('  FALLO marcado:', e); falla = True
            print('E · estética (file://)')
            try:
                await chequea_estetica(pg, 'A')
            except Exception as e:
                print('  FALLO estética:', e); falla = True
            await pg.evaluate(
                'try{localStorage.removeItem("lab205_estetica_v1")}catch(e){}')
            await pg.close()

            # B · http desde site/ (raíz del preview)
            print('B · http site/')
            pg = await br.new_page(viewport={'width': 1280, 'height': 800})
            vigila(pg, 'B')
            await pg.goto(f'http://127.0.0.1:{PUERTO}/lab_fase205_v4.html',
                          wait_until='domcontentloaded', timeout=30000)
            if not await chequea_visor(pg, 'http', 'B'):
                falla = True
            print('D · marcado manual (http)')
            try:
                await chequea_marcado(pg, 'B')
            except Exception as e:
                print('  FALLO marcado:', e); falla = True
            print('E · estética (http)')
            try:
                await chequea_estetica(pg, 'B')
            except Exception as e:
                print('  FALLO estética:', e); falla = True
            await pg.evaluate(
                'try{localStorage.removeItem("lab205_estetica_v1")}catch(e){}')
            await pg.close()

            # C · modo captura (rejilla QA 3x2)
            print('C · ?modo=captura')
            pg = await br.new_page(viewport={'width': 1620, 'height': 1140})
            vigila(pg, 'C')
            await pg.goto(
                f'http://127.0.0.1:{PUERTO}/lab_fase205_v4.html?modo=captura',
                wait_until='domcontentloaded', timeout=30000)
            await pg.wait_for_function('window.__listo === true', timeout=90000)
            await pg.screenshot(path=SALIDA + '/C_rejilla_qa.png')
            print('  rejilla QA OK')
            await pg.close()

            await br.close()
            for e in TODOS_ERRS[:10]: print('ERR:', e)
            if falla or TODOS_ERRS:
                print('\nVERIFICACIÓN CON FALLOS'); sys.exit(1)
            print('\nverificación completa OK (file:// + http + captura) ✓')

asyncio.run(main())
