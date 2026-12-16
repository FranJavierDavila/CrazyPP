#!/usr/bin/env python3
"""QA DIRIGIDA r243 · PIN1 · PROTECCIÓN DE PERFILES POR PIN + INVITADO.

1 · Arranque limpio con el API pin* completo en __PP_PERFILES.
2 · Motor: formato 4 dígitos, hash SHA-256+sal NUNCA en claro, misma clave
    en dos perfiles = hashes distintos (sal), pinVerifica sí/no.
3 · Desbloqueo de SESIÓN: desbloqueado() true tras verificar; muere con la
    página (recarga → false).
4 · TOQUE REAL pfpin (perfil sin PIN): alta con confirmación — cifras
    cortas, «no coincide», alta válida → candado en la lista.
5 · TOQUE REAL pfgo con PIN: 3 intentos malos = a la lista SIN cambiar;
    el correcto = recarga y entra.
6 · Cambiar PIN (pide el actual tras recarga) y QUITAR (sesión demostrada).
7 · TOQUE REAL pfdel con PIN: malo = no borra; bueno = borra.
8 · INVITADO: entrada fija, JUGAR sin PIN, sin persistencia (el vaciado de
    arranque), sin borrado, pfpin = no-op.
9 · ¿OLVIDASTE EL PIN? → armado a dos toques → resetDispositivo (borra
    TODOS los perfiles; arranca migración limpia).

Uso: python3 scripts/qa_r243_pin.py  (necesita dev :3000)
Salida: RESULTADO: N OK · N fallos · exit 0/1
"""
import asyncio
import json
import sys

from playwright.async_api import async_playwright

BASE = 'http://localhost:3000'
ok_n = [0]
fail_n = [0]


def chk(cond, label):
    if cond:
        ok_n[0] += 1
        print('  ✓ ' + label)
    else:
        fail_n[0] += 1
        print('  ✗ FALLO: ' + label)


async def main():
    errs = []
    async with async_playwright() as pw:
        browser = await pw.chromium.launch()
        page = await browser.new_page()
        page.on('pageerror', lambda e: errs.append(str(e)))
        await page.goto(BASE, wait_until='domcontentloaded', timeout=60000)
        try:
            await page.wait_for_function('() => !!window.__PP_PERFILES && !!window.__PP_GAME',
                                         timeout=45000)
        except Exception:
            pass
        await page.wait_for_timeout(2500)
        chk(len(errs) == 0, '1 · arranque sin pageerrors (%d)' % len(errs))
        for e in errs[:3]:
            print('      · ' + e[:160])

        # ── 1 · API de PIN completa ──────────────────────────────────────
        api_ok = await page.evaluate("""() => {
          const A = window.__PP_PERFILES || {};
          return ['pinTiene', 'pinPon', 'pinVerifica', 'desbloqueado',
                  'pinCambia', 'pinQuita', 'pinQuitaSesion',
                  'resetDispositivo'].every((k) => typeof A[k] === 'function');
        }""")
        chk(bool(api_ok), '1 · __PP_PERFILES expone el API de PIN completo')
        activo0 = await page.evaluate('() => window.__PP_PERFILES.actual().id')

        # ── 2 · motor: formato, hash con sal, verificación ───────────────
        fmt = await page.evaluate("""() => {
          const A = window.__PP_PERFILES;
          const id = A.crear();
          return {
            id,
            mal1: A.pinPon(id, '12a'),
            mal2: A.pinPon(id, '12345'),
            mal3: A.pinPon(id, '123'),
            mal4: A.pinPon(id, ''),
            bien: A.pinPon(id, '0123'),
            tiene: A.pinTiene(id),
          };
        }""")
        chk(not fmt['mal1'] and not fmt['mal2'] and not fmt['mal3'] and not fmt['mal4'],
            '2 · pinPon rechaza 12a / 12345 / 123 / vacío')
        chk(bool(fmt['bien']), '2 · pinPon acepta 4 dígitos con cero delante (0123)')
        chk(bool(fmt['tiene']), '2 · pinTiene ve el PIN puesto')
        hashq = await page.evaluate("""() => {
          const raw = window.__PP_LS_NATIVO.getItem('pp_perfiles_v1');
          const r = JSON.parse(raw);
          const p = r.perfiles.find((x) => x.id === %s);
          return {
            hash: (p.pinHash || '').slice(0, 12), salt: p.pinSalt || '',
            hex: /^[0-9a-f]{64}$/.test(p.pinHash || ''),
            sal: /^[0-9a-f]{32}$/.test(p.pinSalt || ''),
            claro: raw.indexOf('0123') >= 0,
          };
        }""" % json.dumps(fmt['id']))
        chk(hashq['hex'] and hashq['sal'], '2 · registro guarda pinHash(64 hex) + pinSalt(32 hex)')
        chk(not hashq['claro'], '2 · el PIN NO aparece en claro en el registro')
        sal_dif = await page.evaluate("""() => {
          const A = window.__PP_PERFILES;
          const id2 = A.crear();
          A.pinPon(id2, '0123');
          const r = JSON.parse(window.__PP_LS_NATIVO.getItem('pp_perfiles_v1'));
          const a = r.perfiles.find((x) => x.id === %s);
          const b = r.perfiles.find((x) => x.id === id2);
          return { dif: a.pinHash !== b.pinHash, id2 };
        }""" % json.dumps(fmt['id']))
        chk(bool(sal_dif['dif']), '2 · el mismo PIN en dos perfiles = hashes distintos (sal)')
        ver = await page.evaluate("""() => {
          const A = window.__PP_PERFILES;
          return { si: A.pinVerifica(%s, '0123'), no: A.pinVerifica(%s, '9999') };
        }""" % (json.dumps(fmt['id']), json.dumps(fmt['id'])))
        chk(bool(ver['si']) and not bool(ver['no']),
            '2 · pinVerifica acierta y rechaza')

        # ── 3 · el desbloqueo vive en SESIÓN ─────────────────────────────
        desb = await page.evaluate(
            '() => window.__PP_PERFILES.desbloqueado(%s)' % json.dumps(fmt['id']))
        chk(bool(desb), '3 · pinVerifica correcta desbloquea para la sesión')

        # ── 4 · TOQUE REAL pfpin: alta con confirmación ──────────────────
        idp = fmt['id']
        # recarga para arrancar la sesión de página limpia (el Set muere)
        await page.reload(wait_until='domcontentloaded')
        await page.wait_for_function('() => !!window.__PP_PERFILES && !!window.__PP_GAME',
                                     timeout=45000)
        await page.wait_for_timeout(1500)
        desb2 = await page.evaluate(
            '() => window.__PP_PERFILES.desbloqueado(%s)' % json.dumps(idp))
        chk(not desb2, '3 · tras recargar el desbloqueo de sesión MURIÓ')
        # quitar el PIN de la sección 2: esta prueba necesita un perfil SIN
        # PIN para validar el ALTA completa (nuevo → confirm)
        quitado0 = await page.evaluate(
            '() => window.__PP_PERFILES.pinQuita(%s, "0123")' % json.dumps(idp))
        chk(bool(quitado0), '4 · pinQuita con la clave correcta deja el perfil sin PIN')
        # el perfil de la prueba = el activo pfpin (gestiona su propio PIN)
        await page.evaluate(
            '() => window.__PP_PERFILES.cambiar(%s)' % json.dumps(idp))
        await page.wait_for_function(
            '() => !!window.__PP_PERFILES && !!window.__PP_GAME && '
            'window.__PP_PERFILES.actual().id === ' + json.dumps(idp), timeout=45000)
        await page.wait_for_timeout(1500)
        abre = await page.evaluate("""() => {
          const G = window.__game;
          G.menuPage = 'perfiles'; G.drawMenu();
          const rects = G.menuRects || [];
          const i = rects.findIndex((r) => r.id === 'pfpin:' + G._pinTargetTap || r.id === %s);
          return i;
        }""" % json.dumps('pfpin:' + idp))
        chk(abre is not None and abre >= 0,
            '4 · el botón PIN del perfil ACTIVO está en su fila')
        await page.evaluate("""() => {
          const G = window.__game;
          G.menuPage = 'perfiles'; G.drawMenu();
          const idx = (G.menuRects || []).findIndex((r) => r && r.id === %s);
          G.menuClick(idx, 0);
        }""" % json.dumps('pfpin:' + idp))
        modo0 = await page.evaluate(
            "() => ({ p: window.__game.menuPage, m: window.__game._pinMode, q: !!window.__game._pinQuita })")
        chk(modo0 and modo0['p'] == 'pin' and modo0['m'] == 'nuevo' and not modo0['q'],
            '4 · TOQUE pfpin sin PIN → página PIN en modo NUEVO (sin QUITAR)')
        corta = await page.evaluate("""() => {
          const G = window.__game;
          const idx = (t) => { G.drawMenu(); return (G.menuRects || []).findIndex((r) => r && r.id === t); };
          ['pinkey:1', 'pinkey:2', 'pinkey:3'].forEach((t) => G.menuClick(idx(t), 0));
          G.menuClick(idx('pinkey:ok'), 0);
          return { av: G._pinAviso, p: G.menuPage, m: G._pinMode };
        }""")
        chk(corta and corta['m'] == 'nuevo' and corta['p'] == 'pin',
            '4 · 3 cifras + OK = «FALTAN CIFRAS» (no avanza)')
        dist = await page.evaluate("""() => {
          const G = window.__game;
          const idx = (t) => { G.drawMenu(); return (G.menuRects || []).findIndex((r) => r && r.id === t); };
          ['pinkey:1', 'pinkey:2', 'pinkey:3', 'pinkey:4'].forEach((t) => G.menuClick(idx(t), 0));
          G.menuClick(idx('pinkey:ok'), 0);
          const m1 = G._pinMode;
          ['pinkey:9', 'pinkey:9', 'pinkey:9', 'pinkey:9'].forEach((t) => G.menuClick(idx(t), 0));
          G.menuClick(idx('pinkey:ok'), 0);
          return { m1, m2: G._pinMode, av: G._pinAviso };
        }""")
        chk(dist and dist['m1'] == 'confirm',
            '4 · 4 cifras + OK = REPITE EL PIN (confirm)')
        chk(dist and dist['m2'] == 'nuevo',
            '4 · la repetición distinta → vuelve al NUEVO con aviso')
        puesto = await page.evaluate("""() => {
          const G = window.__game;
          const idx = (t) => { G.drawMenu(); return (G.menuRects || []).findIndex((r) => r && r.id === t); };
          // primera entrada (el flujo vino de 'nuevo' tras el desliz)
          ['pinkey:1', 'pinkey:2', 'pinkey:3', 'pinkey:4'].forEach((t) => G.menuClick(idx(t), 0));
          G.menuClick(idx('pinkey:ok'), 0);
          // REPETICIÓN + OK → guarda
          ['pinkey:1', 'pinkey:2', 'pinkey:3', 'pinkey:4'].forEach((t) => G.menuClick(idx(t), 0));
          G.menuClick(idx('pinkey:ok'), 0);
          return { p: G.menuPage, av: G._pinAviso,
                   tiene: window.__PP_PERFILES.pinTiene(%s) };
        }""" % json.dumps(idp))
        chk(puesto and puesto['p'] == 'perfiles' and puesto['tiene'],
            '4 · confirmación igual → PIN GUARDADO (candado en el registro)')
        # r243 · el navegador limpio arranca en EN: «PIN SAVED» — el texto
        # se compara agnóstico (T() no es global: es export de módulo)
        chk(puesto and puesto['av'] in ('PIN GUARDADO', 'PIN SAVED'),
            '4 · aviso «PIN GUARDADO» en la lista')
        pin_fila = await page.evaluate("""() => {
          window.__game.menuPage = 'perfiles'; window.__game.drawMenu();
          return window.__PP_PERFILES.lista().find((p) => p.id === %s).pin;
        }""" % json.dumps(idp))
        chk(bool(pin_fila), '4 · lista() marca pin:true (el candado se dibuja)')

        # ── 5 · TOQUE REAL pfgo con PIN: 3 intentos, luego el bueno ──────
        # crear el perfil destino PROTEGIDO + recargar para sesión limpia
        idg = await page.evaluate("""() => {
          const A = window.__PP_PERFILES;
          const id = A.crear();
          A.pinPon(id, '1234');
          return id;
        }""")
        await page.reload(wait_until='domcontentloaded')
        await page.wait_for_function('() => !!window.__PP_PERFILES && !!window.__PP_GAME',
                                     timeout=45000)
        await page.wait_for_timeout(1500)
        fallos = await page.evaluate("""() => {
          const G = window.__game;
          G.menuPage = 'perfiles'; G.drawMenu();
          // r243 · el helper NO re-fuerza menuPage: dentro del flujo del
          // pad la página es 'pin' y forzarla destruiría sus rects
          const idx = (t) => (G.menuRects || []).findIndex((r) => r && r.id === t);
          const tecla = (t) => { G.drawMenu(); G.menuClick(idx(t), 0); };
          G.menuClick(idx(%s), 0);                    // pfgo → página PIN
          const m0 = { p: G.menuPage, m: G._pinMode };
          ['pinkey:9', 'pinkey:9', 'pinkey:9', 'pinkey:9'].forEach(tecla);
          tecla('pinkey:ok');                          // intento 1
          const a1 = { av: G._pinAviso, m: G._pinMode, p: G.menuPage };
          ['pinkey:9', 'pinkey:9', 'pinkey:9', 'pinkey:9'].forEach(tecla);
          tecla('pinkey:ok');                          // intento 2
          const a2 = { av: G._pinAviso };
          ['pinkey:9', 'pinkey:9', 'pinkey:9', 'pinkey:9'].forEach(tecla);
          tecla('pinkey:ok');                          // intento 3
          const a3 = { p: G.menuPage, av: G._pinAviso,
                       act: window.__PP_PERFILES.actual().id };
          return { m0, a1, a2, a3 };
        }""" % json.dumps('pfgo:' + idg))
        chk(fallos and fallos['m0']['p'] == 'pin' and fallos['m0']['m'] == 'go',
            '5 · TOQUE pfgo protegido → página PIN en modo DESBLOQUEAR')
        chk(fallos and fallos['a1']['m'] == 'go' and fallos['a1']['p'] == 'pin',
            '5 · 1.er intento malo → aviso QUEDAN 2 (sigue en la página)')
        chk(fallos and '2' in str(fallos['a1']['av'] or ''), '5 · el aviso cuenta los intentos')
        chk(fallos and fallos['a3']['p'] == 'perfiles',
            '5 · 3.er fallo → devuelve a la lista SIN cambiar de perfil')
        chk(fallos and fallos['a3']['act'] != idg, '5 · el activo NO cambió tras el bloqueo')
        # ahora el correcto (recarga al abrir el otro perfil: el contexto
        # de evaluación muere — esperado y gestionado)
        try:
            await page.evaluate("""() => {
          const G = window.__game;
          G.menuPage = 'perfiles'; G.drawMenu();
          const idx = (t) => (G.menuRects || []).findIndex((r) => r && r.id === t);
          const tecla = (t) => { G.drawMenu(); G.menuClick(idx(t), 0); };
          G.menuClick(idx(%s), 0);
          ['pinkey:1', 'pinkey:2', 'pinkey:3', 'pinkey:4'].forEach(tecla);
          tecla('pinkey:ok');
        }""" % json.dumps('pfgo:' + idg))
        except Exception:
            pass   # la recarga destruye el contexto: normal
        await page.wait_for_function(
            '() => !!window.__PP_PERFILES && !!window.__PP_GAME && '
            'window.__PP_PERFILES.actual().id === ' + json.dumps(idg), timeout=45000)
        await page.wait_for_timeout(1500)
        chk(True, '5 · PIN correcto → recarga y ENTRA al perfil protegido')

        # ── 6 · cambiar PIN (pide el actual tras recarga) + QUITAR ───────
        camb = await page.evaluate("""() => {
          const G = window.__game;
          G.menuPage = 'perfiles'; G.drawMenu();
          const idx = (t) => (G.menuRects || []).findIndex((r) => r && r.id === t);
          const tecla = (t) => { G.drawMenu(); G.menuClick(idx(t), 0); };
          G.menuClick(idx(%s), 0);                     // pfpin (sesión nueva)
          const m0 = { p: G.menuPage, m: G._pinMode };
          ['pinkey:1', 'pinkey:2', 'pinkey:3', 'pinkey:4'].forEach(tecla);
          tecla('pinkey:ok');                          // el actual
          const m1 = { p: G.menuPage, m: G._pinMode };
          const hayQuit = idx('pinkey:quit') >= 0;
          ['pinkey:7', 'pinkey:7', 'pinkey:7', 'pinkey:7'].forEach(tecla);
          tecla('pinkey:ok');
          ['pinkey:7', 'pinkey:7', 'pinkey:7', 'pinkey:7'].forEach(tecla);
          tecla('pinkey:ok');
          return { m0, m1, hayQuit,
                   p: G.menuPage, nuevo: window.__PP_PERFILES.pinVerifica(%s, '7777') };
        }""" % (json.dumps('pfpin:' + idg), json.dumps(idg)))
        chk(camb and camb['m0']['m'] == 'cambiar',
            '6 · pfpin con PIN y sesión nueva → pide el PIN ACTUAL')
        chk(camb and camb['m1']['m'] == 'nuevo' and camb['hayQuit'],
            '6 · actual correcto → NUEVO con QUITAR visible')
        chk(camb and camb['nuevo'], '6 · el PIN cambió a 7777 (verifica)')
        quita = await page.evaluate("""() => {
          const G = window.__game;
          G.menuPage = 'perfiles'; G.drawMenu();
          const idx = (t) => (G.menuRects || []).findIndex((r) => r && r.id === t);
          G.menuClick(idx(%s), 0);                     // pfpin: ya demostrado
          const m0 = { m: G._pinMode, q: !!G._pinQuita };
          G.drawMenu();
          G.menuClick(idx('pinkey:quit'), 0);
          return { m0, p: G.menuPage, tiene: window.__PP_PERFILES.pinTiene(%s) };
        }""" % (json.dumps('pfpin:' + idg), json.dumps(idg)))
        chk(quita and quita['m0']['m'] == 'nuevo' and quita['m0']['q'],
            '6 · pfpin con la sesión ya demostrada → NUEVO sin pedir el actual')
        chk(quita and not quita['tiene'] and quita['p'] == 'perfiles',
            '6 · QUITAR PIN → sin candado y de vuelta a la lista')

        # ── 7 · TOQUE REAL pfdel con PIN ─────────────────────────────────
        # el activo = idg; crear un tercero protegido e intentar borrarlo
        idx3 = await page.evaluate("""() => {
          const A = window.__PP_PERFILES;
          const id = A.crear();
          A.pinPon(id, '4321');
          return id;
        }""")
        await page.reload(wait_until='domcontentloaded')
        await page.wait_for_function('() => !!window.__PP_PERFILES && !!window.__PP_GAME',
                                     timeout=45000)
        await page.wait_for_timeout(1500)
        delq = await page.evaluate("""() => {
          const G = window.__game;
          G.menuPage = 'perfiles'; G.drawMenu();
          const idx = (t) => (G.menuRects || []).findIndex((r) => r && r.id === t);
          const tecla = (t) => { G.drawMenu(); G.menuClick(idx(t), 0); };
          G.menuClick(idx(%s), 0);                     // pfdel protegido
          const m0 = { p: G.menuPage, m: G._pinMode };
          ['pinkey:1', 'pinkey:1', 'pinkey:1', 'pinkey:1'].forEach(tecla);
          tecla('pinkey:ok');                          // mal
          const sigue = window.__PP_PERFILES.lista().some((p) => p.id === %s);
          ['pinkey:4', 'pinkey:3', 'pinkey:2', 'pinkey:1'].forEach(tecla);
          tecla('pinkey:ok');                          // bien
          return { m0, sigue, p: G.menuPage,
                   fuera: !window.__PP_PERFILES.lista().some((p) => p.id === %s) };
        }""" % (json.dumps('pfdel:' + idx3), json.dumps(idx3), json.dumps(idx3)))
        chk(delq and delq['m0']['p'] == 'pin' and delq['m0']['m'] == 'del',
            '7 · TOQUE pfdel protegido → página PIN en modo AUTORIZAR BORRADO')
        chk(delq and delq['sigue'], '7 · PIN malo → el perfil NO se borra')
        chk(delq and delq['fuera'] and delq['p'] == 'perfiles',
            '7 · PIN bueno → el perfil se borra')

        # ── 8 · INVITADO ─────────────────────────────────────────────────
        inv = await page.evaluate("""() => {
          const A = window.__PP_PERFILES;
          const fila = A.lista().find((p) => p.id === 'invitado');
          return { hay: !!fila, inv: !!(fila && fila.invitado),
                   pin: A.pinTiene('invitado'), borra: A.borrar('invitado') };
        }""")
        chk(inv and inv['hay'] and inv['inv'],
            '8 · la lista SIEMPRE tiene la fila INVITADO')
        chk(inv and not inv['pin'] and not inv['borra'],
            '8 · el invitado no tiene PIN ni se borra')
        no_op = await page.evaluate("""() => {
          const G = window.__game;
          const idx = (t) => { G.menuPage = 'perfiles'; G.drawMenu();
            return (G.menuRects || []).findIndex((r) => r && r.id === t); };
          G.menuClick(idx('pfpin:invitado'), 0);
          return G.menuPage;
        }""")
        chk(no_op == 'perfiles', '8 · pfpin sobre el invitado = no-op (sigue en la lista)')
        # jugar como invitado y comprobar que NADA se conserva
        await page.evaluate("""() => {
          const G = window.__game;
          const idx = (t) => { G.menuPage = 'perfiles'; G.drawMenu();
            return (G.menuRects || []).findIndex((r) => r && r.id === t); };
          G.menuClick(idx('pfgo:invitado'), 0);
        }""")
        await page.wait_for_function(
            '() => !!window.__PP_PERFILES && !!window.__PP_GAME && '
            'window.__PP_PERFILES.actual().id === "invitado"', timeout=45000)
        await page.wait_for_timeout(1500)
        chk(True, '8 · TOQUE pfgo invitado → recarga y entra SIN PIN')
        await page.evaluate('() => { localStorage.setItem("pp_qa_probe", "G"); }')
        pre_inv = await page.evaluate('() => window.__PP_PERFILES._qa.prefijo()')
        chk(pre_inv == 'invitado:', '8 · la sesión invitado vive bajo invitado:')
        nat_g = await page.evaluate(
            '() => window.__PP_LS_NATIVO.getItem("invitado:pp_qa_probe")')
        chk(nat_g == 'G', '8 · durante la sesión el invitado escribe con normalidad')
        await page.reload(wait_until='domcontentloaded')
        await page.wait_for_function(
            '() => !!window.__PP_PERFILES && !!window.__PP_GAME && '
            'window.__PP_PERFILES.actual().id === "invitado"', timeout=45000)
        await page.wait_for_timeout(1500)
        nat_g2 = await page.evaluate(
            '() => window.__PP_LS_NATIVO.getItem("invitado:pp_qa_probe")')
        chk(nat_g2 is None,
            '8 · al ARRANCAR como invitado su prefijo se vacía (nada persiste)')
        # volver a un perfil real para la prueba final
        await page.evaluate('() => window.__PP_PERFILES.cambiar(%s)' % json.dumps(activo0))
        await page.wait_for_function(
            '() => !!window.__PP_PERFILES && !!window.__PP_GAME && '
            'window.__PP_PERFILES.actual().id === ' + json.dumps(activo0), timeout=45000)
        await page.wait_for_timeout(1500)

        # ── 9 · ¿OLVIDASTE EL PIN? → reset del dispositivo ───────────────
        # proteger el perfil ACTIVO y usar el enlace armado a dos toques
        await page.evaluate(
            '() => window.__PP_PERFILES.pinPon(%s, "1234")' % json.dumps(activo0))
        await page.reload(wait_until='domcontentloaded')
        await page.wait_for_function('() => !!window.__PP_PERFILES && !!window.__PP_GAME',
                                     timeout=45000)
        await page.wait_for_timeout(1500)
        n_antes = await page.evaluate('() => window.__PP_PERFILES.lista().length')
        await page.evaluate("""() => {
          const G = window.__game;
          G.menuPage = 'perfiles'; G.drawMenu();
          const idx = (t) => (G.menuRects || []).findIndex((r) => r && r.id === t);
          G.menuClick(idx(%s), 0);                     // pfpin → cambiar
          G.drawMenu();
          G.menuClick(idx('pinkey:reset'), 0);         // 1.er toque: ARMAR
        }""" % json.dumps('pfpin:' + activo0))
        arm = await page.evaluate('() => !!window.__game._pinReset')
        chk(arm, '9 · 1.er toque en RESTABLECER = arma (sin borrar nada)')
        chk(n_antes >= 2, '9 · hay %d perfiles antes del reset' % (n_antes or 0))
        try:
            await page.evaluate('() => window.__game.menuClick('
                '(window.__game.menuRects || []).findIndex((r) => r && r.id === "pinkey:reset"), 0)')
        except Exception:
            pass   # el reset recarga el documento: el contexto muere, normal
        await page.wait_for_function(
            '() => !!window.__PP_PERFILES && !!window.__PP_GAME && '
            'window.__PP_PERFILES.lista().length === 2 && '
            'window.__PP_PERFILES.actual().id === %s' % json.dumps(activo0),
            timeout=45000)
        await page.wait_for_timeout(1500)
        fresco = await page.evaluate("""() => {
          const A = window.__PP_PERFILES;
          const r = JSON.parse(window.__PP_LS_NATIVO.getItem('pp_perfiles_v1'));
          const p = r.perfiles[0];
          return { n: A.lista().length, act: A.actual().id,
                   pin: A.pinTiene(%s), nom: p.nombre };
        }""" % json.dumps(activo0))
        chk(fresco and fresco['n'] == 2 and fresco['act'] == activo0,
            '9 · tras el reset: migración limpia (el perfil + INVITADO)')
        chk(fresco and not fresco['pin'], '9 · los PIN murieron con el dispositivo')
        chk(len(errs) == 0, '9 · la batería completa sin pageerrors (%d)' % len(errs))
        for e in errs[:3]:
            print('      · ' + e[:160])

        await browser.close()
    print('RESULTADO: %d OK · %d fallos' % (ok_n[0], fail_n[0]))
    return 1 if fail_n[0] else 0


if __name__ == '__main__':
    sys.exit(asyncio.run(main()))
