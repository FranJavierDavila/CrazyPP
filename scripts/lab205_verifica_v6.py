#!/usr/bin/env python3
"""FASE 205 · verificación v5b del lab STANDALONE en los tres contextos:
  A · file://      (doble clic del dueño) — la más completa
  B · http site/   (así se sirve en el preview)
  C · ?modo=captura (rejilla QA determinista, window.__listo)

Nuevo en v5b:
  · FOTOGRAMAS CLAVE: posClaves (posición mundial de ambas manos en
    suelta/impacto), marcas en el scrubber (ticks), ficha #claves y
    banner #clave al cruzar SUELTA f20 / IMPACTO f37 en saque.
  · CARGADOR DE AVATARES: avatar de prueba (basico.glb con huesos
    renombrados «Hips/LeftArm/…» sin prefijo mixamorig) → retarget de
    los 5 clips al nuevo esqueleto + AUTO vivo + pies en el suelo.
  · Clip DINÁMICO cargado DESPUÉS del cambio de avatar (regresión)."""
import asyncio, functools, http.server, socketserver, threading, os, sys
from playwright.async_api import async_playwright

STANDALONE = '/home/z/my-project/download/lab_fase205_v4.html'
SITE = '/home/z/my-project/fase205_stage/site'
AVATAR_TEST = '/home/z/my-project/fase205_stage/avatar_prueba_nombres.glb'
CLIP_TEST = SITE + '/assets/avatares/mocap/basico_saque_derecha_bajo.glb'
PUERTO = 8793
SALIDA = '/tmp/diag205v6'
FPS = 30

MUESTRAS = [
    ('idle', 30 / FPS, 'guardia'),
    ('golpe', 19 / FPS, 'golpe_f19'),
    ('reves', 16 / FPS, 'reves_f16'),
    ('defensivo', 12 / FPS, 'defensivo_f12'),
    ('saque', 20 / FPS, 'saque_f20'),
    ('saque', 37 / FPS, 'saque_f37'),
]

def pie_de(med):
    for tok in med.split('·'):
        if 'pie' in tok:
            try: return float(tok.strip().split()[1])
            except Exception: return None
    return None

def cabeza_de(med):
    try: return float(med.split('cabeza')[1].strip().split()[0])
    except Exception: return None

async def chequea_visor(pg, tag, cap):
    """poses base + medidas + ciclo AUTO (regresión v4)"""
    await pg.wait_for_function(
        'window.__lab205 && window.__lab205.dur > 0', timeout=90000)
    est = await pg.evaluate(
        '({etq: document.getElementById("etq").textContent, '
        'yaw: __lab205.YAW, esc: __lab205.ESCALA, '
        'avatar: __lab205.avatar, '
        'durs: Object.fromEntries(Object.entries(__lab205.acciones)'
        '.map(([k,a]) => [k, +a.getClip().duration.toFixed(4)])), '
        'nHuesos: __lab205.rigBase.size})')
    print('  etq: "%s"' % est['etq'])
    print('  avatar=%s · yaw=%.3f rad · escala=%.4f · huesos=%d' %
          (est['avatar'], est['yaw'], est['esc'], est['nHuesos']))
    print('  duraciones:', est['durs'])
    assert len(est['durs']) == 5, 'FALTAN CLIPS: %d/5' % len(est['durs'])
    ok = True
    for idc, t, eti in MUESTRAS:
        med = await pg.evaluate(
            f'(function(){{ __lab205.poseExacta("{idc}", {t:.6f});'
            f' __lab205.mixer.update(0);'
            f' return __lab205.medidas; }})()')
        p = pie_de(med)
        estado = 'OK' if (p is not None and p >= -0.02) else 'HUNDE'
        print(f'  {eti:14s} → {med}  [{estado}]')
        if estado != 'OK': ok = False
        await pg.screenshot(path=f'{SALIDA}/{cap}_{eti}.png')
    await pg.evaluate('__lab205.lanzar("idle")')
    await pg.wait_for_timeout(2600)
    vivo = await pg.evaluate(
        '({activo: __lab205.activo, fase: __lab205.fase, '
        'frame: __lab205.frame, fTot: __lab205.fTot})')
    print('  AUTO tras 2.6 s:', vivo)
    await pg.screenshot(path=f'{SALIDA}/{cap}_ciclo.png')
    return ok

async def chequea_claves(pg, tag, cap, con_banner=True):
    """fotogramas clave: datos + ticks + ficha + banner (v5b)"""
    pc = await pg.evaluate('''(() => {
      const p = __lab205.posClaves, k = __lab205.claves;
      const tr = (v) => v && {x:+v.x.toFixed(3), y:+v.y.toFixed(3),
        z:+v.z.toFixed(3)};
      const fuera = {};
      for (const id of Object.keys(p)) {
        fuera[id] = {};
        for (const kk of Object.keys(p[id])) {
          fuera[id][kk] = { d: tr(p[id][kk].d), i: tr(p[id][kk].i) };
        }
      }
      return fuera;
    })()''')
    print('  posClaves:', pc)
    esperado = [('golpe', 'f'), ('reves', 'f'), ('defensivo', 'f'),
                ('saque', 'fSuelta'), ('saque', 'fImpacto')]
    for idc, kk in esperado:
        e = pc.get(idc, {}).get(kk)
        assert e and e.get('d'), f'falta posClaves.{idc}.{kk}.d'
        for mano in ('d', 'i'):
            v = e[mano]
            assert v and 0.15 <= v['y'] <= 2.30, \
                f'{idc}.{kk}.{mano}.y fuera de rango: {v}'
            assert abs(v['x']) <= 1.6 and abs(v['z']) <= 1.6, \
                f'{idc}.{kk}.{mano} fuera de rango: {v}'
    print('  posClaves: 5 claves con manos D+I en rango OK')
    # activa el saque por su BOTÓN (fija clipAuto internamente)
    await pg.evaluate('document.querySelector(\'button[data-clip="saque"]\').click()')
    await pg.wait_for_timeout(300)
    nticks = await pg.evaluate('document.querySelectorAll("#ticks i").length')
    print('  ticks en el scrubber con saque:', nticks)
    assert nticks == 2, 'se esperaban 2 marcas (f20 y f37)'
    ficha = await pg.evaluate(
        'document.getElementById("claves").textContent')
    print('  ficha CLAVES:', ficha.replace('\n', ' | '))
    assert 'f20' in ficha and 'f37' in ficha, 'la ficha no muestra f20/f37'
    if not con_banner:
        return
    # banner al CRUZAR suelta (f20, t≈0.667 s) y luego impacto (f37, t≈1.233 s)
    await pg.evaluate(
        'document.querySelector(\'button[data-clip="saque"]\').click()')
    try:
        await pg.wait_for_function(
            'document.getElementById("clave").style.opacity === "1" && '
            'document.getElementById("clave").textContent.indexOf("SUELTA") >= 0',
            timeout=4500)
        print('  banner SUELTA visible OK')
    except Exception:
        txt = await pg.evaluate(
            'document.getElementById("clave").textContent + " · op=" + '
            'document.getElementById("clave").style.opacity')
        raise AssertionError('banner SUELTA no apareció (' + txt + ')')
    await pg.wait_for_function(
        'document.getElementById("clave").textContent.indexOf("IMPACTO") >= 0 '
        '&& document.getElementById("clave").style.opacity === "1"',
        timeout=4500)
    print('  banner IMPACTO visible OK')
    await pg.screenshot(path=f'{SALIDA}/{cap}_banner.png')

async def chequea_avatar(pg, tag, cap):
    """cargador de avatares con huesos renombrados (sin prefijo mixamorig)"""
    await pg.set_input_files('#inpAvatar', AVATAR_TEST)
    await pg.wait_for_function(
        '__lab205.avatar === "avatar_prueba_nombres"', timeout=40000)
    est = await pg.evaluate(
        '({huesos: __lab205.rigBase.size, '
        'nAcc: Object.keys(__lab205.acciones).length, '
        'esc: __lab205.ESCALA, yaw: __lab205.YAW, '
        'etq: document.getElementById("etq").textContent, '
        'saque: __lab205.posClaves.saque ? '
        '{d: {x:+__lab205.posClaves.saque.fSuelta.d.x.toFixed(3), '
        'y:+__lab205.posClaves.saque.fSuelta.d.y.toFixed(3), '
        'z:+__lab205.posClaves.saque.fSuelta.d.z.toFixed(3)}} : null})')
    print('  tras avatar:', est)
    assert est['huesos'] >= 40, 'rig del avatar incompleto: %d' % est['huesos']
    assert est['nAcc'] == 5, 'clips re-retargetizados: %d/5' % est['nAcc']
    assert 'ERROR' not in est['etq'].upper(), 'etq con error: ' + est['etq']
    assert est['saque'] and 0.15 <= est['saque']['d']['y'] <= 2.3, \
        'posClaves no recalculadas para el avatar: ' + str(est['saque'])
    # pose exacta del golpe sobre el NUEVO cuerpo: pie en el suelo + cabeza
    med = await pg.evaluate(
        '(function(){ __lab205.poseExacta("golpe", 19/30);'
        ' __lab205.mixer.update(0); return __lab205.medidas; })()')
    print('  golpe f19 con avatar:', med)
    p, c = pie_de(med), cabeza_de(med)
    assert p is not None and p >= -0.02, 'avatar se hunde: ' + med
    assert c is not None and c >= 1.30, 'avatar demasiado bajo: ' + med
    await pg.screenshot(path=f'{SALIDA}/{cap}_avatar.png')
    # AUTO sigue vivo con el nuevo cuerpo
    f1 = await pg.evaluate('__lab205.frame')
    await pg.wait_for_timeout(700)
    f2 = await pg.evaluate('__lab205.frame')
    print('  AUTO vivo tras avatar: frame %s → %s' % (f1, f2))
    assert f1 != f2, 'el mixer no avanza tras el cambio de avatar'
    # botón Girar 180°
    y0 = await pg.evaluate('__lab205.raiz.rotation.y')
    await pg.evaluate('document.getElementById("btnGirar").click()')
    y1 = await pg.evaluate('__lab205.raiz.rotation.y')
    giro = abs(abs(y1 - y0) - 3.14159)
    print('  Girar 180°: Δ=%.3f rad' % abs(y1 - y0))
    assert giro < 0.01, 'el giro 180° no aplicó'
    await pg.evaluate('document.getElementById("btnGirar").click()')
    await pg.wait_for_timeout(200)

async def chequea_clip_dinamico(pg, tag, cap):
    """clip dinámico DESPUÉS del cambio de avatar (regresión del workflow)"""
    await pg.set_input_files('#inpGlb', CLIP_TEST)
    await pg.wait_for_function(
        'Object.keys(__lab205.acciones).length === 6', timeout=40000)
    est = await pg.evaluate(
        '({nAcc: Object.keys(__lab205.acciones).length, '
        'activo: __lab205.activo, dur: +__lab205.dur.toFixed(4), '
        'botones: document.querySelectorAll("button[data-clip]").length})')
    print('  clip dinámico tras avatar:', est)
    assert est['nAcc'] == 6 and est['botones'] == 6, \
        'el clip dinámico no se montó: ' + str(est)
    f1 = await pg.evaluate('__lab205.frame')
    await pg.wait_for_timeout(700)
    f2 = await pg.evaluate('__lab205.frame')
    assert f1 != f2, 'el clip dinámico no avanza'
    print('  clip dinámico avanza: frame %s → %s OK' % (f1, f2))
    await pg.screenshot(path=f'{SALIDA}/{cap}_dinamico.png')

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

            print('A · file:// (dueño: doble clic)')
            pg = await br.new_page(viewport={'width': 1280, 'height': 800})
            vigila(pg, 'A')
            await pg.goto('file://' + STANDALONE, wait_until='domcontentloaded',
                          timeout=30000)
            if not await chequea_visor(pg, 'file', 'A'): falla = True
            try:
                await chequea_claves(pg, 'file', 'A')
                await chequea_avatar(pg, 'file', 'A')
                await chequea_clip_dinamico(pg, 'file', 'A')
            except AssertionError as e:
                print('  FALLO A:', e); falla = True
            await pg.close()

            print('B · http site/')
            pg = await br.new_page(viewport={'width': 1280, 'height': 800})
            vigila(pg, 'B')
            await pg.goto(f'http://127.0.0.1:{PUERTO}/lab_fase205_v4.html',
                          wait_until='domcontentloaded', timeout=30000)
            if not await chequea_visor(pg, 'http', 'B'): falla = True
            try:
                await chequea_claves(pg, 'http', 'B')
            except AssertionError as e:
                print('  FALLO B:', e); falla = True
            await pg.close()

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
            print('\nverificación v5b completa OK (file:// + http + captura)')

asyncio.run(main())
