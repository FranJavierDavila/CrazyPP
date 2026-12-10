#!/usr/bin/env python3
"""QA DIRIGIDA r241 · ECON1 · PERFILES MÚLTIPLES EN EL DISPOSITIVO.

1 · Arranque limpio (0 pageerrors) con __PP_PERFILES instalado ANTES del
    boot (el proxy de localStorage arranca en la primera línea de c00).
2 · Migración legada: el registro pp_perfiles_v1 existe FUERA del prefijo
    y las claves del juego viven bajo «pp1:…» (ppxr_stats_v1 incluido).
3 · Prefijo vivo: setItem del juego → clave nativa pp<activo>:pp_qa_probe.
4 · AISLAMIENTO REAL entre perfiles: crear pp2 · cambiar (recarga) · el
    mismo juego escribe B · volver a pp1 · el valor sigue siendo A y el
    MONEDERO del juego (ppxr_stats_v1) también se separa.
5 · Renombrar y borrar (guardas: el activo y el último no se borran).
6 · Las páginas nuevas ECONOMÍA y PERFILES pintan sin excepción.

Uso: python3 scripts/qa_r241_perfiles.py  (necesita dev :3000)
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

        # ── 1 · arranque limpio ──────────────────────────────────────────
        await page.wait_for_timeout(2500)
        chk(len(errs) == 0, '1 · arranque sin pageerrors (%d)' % len(errs))
        for e in errs[:3]:
            print('      · ' + e[:160])
        vivo = await page.evaluate('() => !!(window.__PP_PERFILES && window.__PP_PERFILES.lista)')
        chk(vivo, '1 · __PP_PERFILES vivo con API completa')

        # ── 2 · migración y registro ─────────────────────────────────────
        reg_raw = await page.evaluate('() => window.__PP_LS_NATIVO.getItem("pp_perfiles_v1")')
        reg = json.loads(reg_raw) if reg_raw else None
        chk(bool(reg and reg.get('perfiles')), '2 · registro pp_perfiles_v1 FUERA del prefijo')
        await page.evaluate('() => window.__game.stats.save()')   # primera escritura del monedero
        stats_nat = await page.evaluate(
            '() => window.__PP_LS_NATIVO.getItem((window.__PP_PERFILES._qa.prefijo()) + "ppxr_stats_v1")')
        chk(stats_nat is not None and '"monedas"' in stats_nat,
            '2 · el monedero del juego vive bajo el prefijo del perfil')

        # ── 3 · el prefijo del perfil activo envuelve al juego ──────────
        await page.evaluate('() => localStorage.setItem("pp_qa_probe", "A")')
        pre = await page.evaluate('() => window.__PP_PERFILES._qa.prefijo()')
        nat = await page.evaluate('() => window.__PP_LS_NATIVO.getItem(%s + "pp_qa_probe")'
                                  % json.dumps(pre))
        chk(nat == 'A', '3 · setItem del juego = clave nativa %spp_qa_probe' % pre)
        activo0 = await page.evaluate('() => window.__PP_PERFILES.actual().id')

        # ── 4 · aislamiento real: crear pp2, cambiar, escribir B ─────────
        id2 = await page.evaluate('() => window.__PP_PERFILES.crear()')
        chk(bool(id2) and id2 != activo0, '4 · perfil nuevo creado (%s)' % id2)
        mon1 = await page.evaluate('() => window.__game.stats.data.monedas | 0')
        # r241 · el bloque {} es OBLIGATORIO: una arrow de expresión seguida
        # de otra sentencia haría que la asignación NUNCA se ejecutara
        await page.evaluate(
            '() => { window.__game.stats.data.monedas = 777; window.__game.stats.save(); }')
        try:
            await page.evaluate('() => window.__PP_PERFILES.cambiar(%s)' % json.dumps(id2))
        except Exception:
            pass   # la recarga destruye el contexto de evaluación: normal
        # esperar el DOCUMENTO NUEVO: el marcador sobrevive a la navegación
        await page.wait_for_function(
            '() => !!window.__PP_PERFILES && !!window.__PP_GAME && '
            'window.__PP_PERFILES.actual().id === ' + json.dumps(id2), timeout=45000)
        await page.wait_for_timeout(1500)
        act2 = await page.evaluate('() => window.__PP_PERFILES.actual().id')
        chk(act2 == id2, '4 · tras la recarga el perfil activo es %s' % id2)
        probe_b = await page.evaluate('() => localStorage.getItem("pp_qa_probe")')
        chk(probe_b is None, '4 · el perfil nuevo NO ve el valor del otro (B vacío)')
        mon2 = await page.evaluate('() => window.__game.stats.data.monedas | 0')
        chk(mon2 == 0, '4 · el monedero del perfil nuevo = 0 (no 777)')
        await page.evaluate('() => localStorage.setItem("pp_qa_probe", "B")')
        pre2 = await page.evaluate('() => window.__PP_PERFILES._qa.prefijo()')
        chk(pre2 == id2 + ':', '4 · el prefijo vivo cambió a %s' % pre2)

        # ── volver al perfil original: A y el monedero intactos ─────────
        try:
            await page.evaluate('() => window.__PP_PERFILES.cambiar(%s)' % json.dumps(activo0))
        except Exception:
            pass
        await page.wait_for_function(
            '() => !!window.__PP_PERFILES && !!window.__PP_GAME && '
            'window.__PP_PERFILES.actual().id === ' + json.dumps(activo0), timeout=45000)
        await page.wait_for_timeout(1500)
        probe_a = await page.evaluate('() => localStorage.getItem("pp_qa_probe")')
        chk(probe_a == 'A', '4 · de vuelta al perfil original: pp_qa_probe = A')
        mon1b = await page.evaluate('() => window.__game.stats.data.monedas | 0')
        chk(mon1b == 777, '4 · el monedero del original conserva sus 777')

        # ── 5 · renombrar y borrar con guardas ───────────────────────────
        ren = await page.evaluate(
            '() => { window.__PP_PERFILES.renombrar(%s, "  QA Dos  "); return window.__PP_PERFILES.nombre(%s); }'
            % (json.dumps(id2), json.dumps(id2)))
        chk(ren == 'QA Dos', '5 · renombrar sanea y guarda («QA Dos»)')
        del_act = await page.evaluate('() => window.__PP_PERFILES.borrar(%s)' % json.dumps(activo0))
        chk(del_act is False, '5 · el perfil ACTIVO no se puede borrar')
        del_otro = await page.evaluate('() => window.__PP_PERFILES.borrar(%s)' % json.dumps(id2))
        chk(del_otro is True, '5 · el perfil INACTIVO se borra')
        nat_borrada = await page.evaluate(
            '() => window.__PP_LS_NATIVO.getItem(%s + "pp_qa_probe")' % json.dumps(id2 + ':'))
        chk(nat_borrada is None, '5 · las claves prefijadas del borrado desaparecen')

        # ── 6 · las páginas nuevas pintan sin excepción ─────────────────
        pinta = await page.evaluate(r"""() => {
          const G = window.__game;
          const out = { eco: false, perfiles: false };
          try { G.menuPage = 'eco'; G.drawMenu(); out.eco = true; } catch (e) { out.err1 = String(e); }
          try { G.menuPage = 'perfiles'; G.drawMenu(); out.perfiles = true; } catch (e) { out.err2 = String(e); }
          G.menuPage = 'main';
          try { G.drawMenu(); } catch (e) { /* */ }
          return out;
        }""")
        chk(bool(pinta.get('eco')), '6 · página ECONOMÍA pinta sin excepción'
            + ('' if pinta.get('eco') else ' · ' + str(pinta.get('err1'))[:120]))
        chk(bool(pinta.get('perfiles')), '6 · página PERFILES pinta sin excepción'
            + ('' if pinta.get('perfiles') else ' · ' + str(pinta.get('err2'))[:120]))

        # ── 7 · LOS BOTONES DESPACHAN DE VERDAD (fase 242) ───────────────
        # La fase 241 pintaba las páginas por llamada directa y NO probaba
        # el camino del toque: 'page:eco'/'page:perfiles' faltaban en la
        # LISTA BLANCA del case 'page' del despachador — el rect existía,
        # el blip sonaba y el bloque se saltaba (botón muerto, lección r79
        # de 'hallpick'). Aquí se pulsa como el mando: menuClick por RECT.
        taps = await page.evaluate(r"""() => {
          const G = window.__game;
          const idxDe = (id) => {
            G.drawMenu();
            const rects = G.menuRects || [];
            for (let i = 0; i < rects.length; i++) if (rects[i] && rects[i].id === id) return i;
            return -1;
          };
          const out = {};
          // el toque desde la ficha MI PERFIL
          G.menuPage = 'perfil'; G.drawMenu();
          const iEco = idxDe('page:eco');
          out.hayEco = iEco >= 0;
          if (iEco >= 0) { G.menuClick(iEco, 0); out.despachaEco = G.menuPage === 'eco'; }
          // volver a MI PERFIL: los rects existen POR PÁGINA, buscar en la
          // equivocada devolvería -1 (artefacto de la fase anterior del QA)
          G.menuPage = 'perfil'; G.drawMenu();
          const iPf = idxDe('page:perfiles');
          out.hayPf = iPf >= 0;
          if (iPf >= 0) { G.menuClick(iPf, 0); out.despachaPf = G.menuPage === 'perfiles'; }
          // el botón ATRÁS de la página PERFILES devuelve a MI PERFIL
          const iBack = idxDe('page:perfil');
          out.hayBack = iBack >= 0;
          if (iBack >= 0) { G.menuClick(iBack, 0); out.vuelvePerfil = G.menuPage === 'perfil'; }
          return out;
        }""")
        chk(bool(taps.get('hayEco')), '7 · el rect de ECONOMÍA existe en MI PERFIL')
        chk(bool(taps.get('despachaEco')), '7 · TOQUE REAL page:eco → abre ECONOMÍA')
        chk(bool(taps.get('hayPf')), '7 · el rect de PERFILES existe en MI PERFIL')
        chk(bool(taps.get('despachaPf')), '7 · TOQUE REAL page:perfiles → abre PERFILES')
        chk(bool(taps.get('hayBack')), '7 · el rect ATRÁS existe en PERFILES')
        chk(bool(taps.get('vuelvePerfil')), '7 · TOQUE REAL page:perfil → vuelve a MI PERFIL')
        # pfnew / pfren / pfdel por toque real (sin recarga)
        ops = await page.evaluate(r"""() => {
          const G = window.__game;
          const idxDe = (id) => {
            G.drawMenu();
            const rects = G.menuRects || [];
            for (let i = 0; i < rects.length; i++) if (rects[i] && rects[i].id === id) return i;
            return -1;
          };
          const out = {};
          const antes = window.__PP_PERFILES.lista().length;
          G.menuPage = 'perfiles'; G.drawMenu();
          const iNew = idxDe('pfnew');
          if (iNew >= 0) G.menuClick(iNew, 0);
          out.crea = window.__PP_PERFILES.lista().length === antes + 1;
          const nuevo = window.__PP_PERFILES.lista().find((p) => !p.activo);
          if (nuevo) {
            const iRen = idxDe('pfren:' + nuevo.id);
            if (iRen >= 0) G.menuClick(iRen, 0);
            out.teclado = G.menuPage === 'name' && G._namePerfilId === nuevo.id;
            // r241 fase 242 · el OK del teclado con renombrado pendiente:
            // el nombre va al REGISTRO (no a pp_player_name) y vuelve
            try {
              G._nameBuf = 'QA Renom';
              const iOk = idxDe('nkey:ok');
              if (iOk >= 0) { G.menuClick(iOk, 0); }
              out.okRenombra = G.menuPage === 'perfiles' &&
                window.__PP_PERFILES.nombre(nuevo.id) === 'QA Renom' &&
                G._namePerfilId === null;
            } catch (eOK) { out.okErr = String(eOK); }
            G.menuPage = 'perfiles'; G.drawMenu();
            const iDel = idxDe('pfdel:' + nuevo.id);
            if (iDel >= 0) G.menuClick(iDel, 0);
            out.borra = window.__PP_PERFILES.lista().length === antes;
          }
          G.menuPage = 'perfil'; G.drawMenu();
          return out;
        }""")
        chk(bool(ops.get('crea')), '7 · TOQUE REAL pfnew → crea el perfil')
        chk(bool(ops.get('teclado')), '7 · TOQUE REAL pfren → abre el teclado al registro')
        chk(bool(ops.get('okRenombra')), '7 · TOQUE REAL nkey:ok → renombra el perfil y vuelve'
            + ('' if ops.get('okRenombra') else ' · ' + str(ops.get('okErr'))[:120]))
        chk(bool(ops.get('borra')), '7 · TOQUE REAL pfdel → borra el perfil')

        await browser.close()

    print('RESULTADO: %d OK · %d fallos' % (ok_n[0], fail_n[0]))
    return 1 if fail_n[0] else 0


if __name__ == '__main__':
    sys.exit(asyncio.run(main()))
