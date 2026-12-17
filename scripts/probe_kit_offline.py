#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
probe_kit_offline.py — SONDA del KIT OFFLINE de la Plantilla Guiada (fase 316).

Verifica el kit GENERADO (plantilla_campeonatos_offline/) abriendo su HTML
por file:// sin servidor y con TODO el tráfico http(s) PROHIBIDO:
  · carga sin pageerrors · cero requests de red.
  · sello KIT OFFLINE + __PRESETS_OFFLINE__ con los campeonatos embebidos.
  · contenido del kit en disco (LEEME, recursos, schema, _plantilla).
  · plantilla clásica de 5 etapas al abrir y al «empezar de cero».
  · «cargar del juego» EMBEBIDO funciona sin red (magia).
  · SIMULADOR: abre la ventana, maqueta renderiza, marcar un recurso la
    decora EN VIVO, orbitar cambia la cámara, cerrar persiste pp_ugc_sim3.

Uso: python3 scripts/probe_kit_offline.py   (tras kit_offline_ugc.py)
Salida: 0 OK / 1 fallo.
"""
import asyncio
import json
import os
import sys
from pathlib import Path

KIT = Path(os.environ.get('CPP_KIT_DEST')
           or '/home/z/my-project/download/plantilla_campeonatos_offline')
HTML = KIT / 'taller-ugc-3.0-plantilla-guiada.html'

ok_n = 0
ko_n = 0


def afirma(nombre, cond, extra=''):
    global ok_n, ko_n
    if cond:
        ok_n += 1
        print(f'  ✓ {nombre}' + (f' · {extra}' if extra else ''))
    else:
        ko_n += 1
        print(f'  ✗ FALLO {nombre}' + (f' · {extra}' if extra else ''))


async def main():
    from playwright.async_api import async_playwright
    red = {'n': 0}

    async def corta(route):
        if str(route.request.url).startswith(('http://', 'https://')):
            red['n'] += 1
            await route.abort()
        else:
            await route.continue_()

    async with async_playwright() as pw:
        b = await pw.chromium.launch()
        ctx = await b.new_context()
        await ctx.route('**/*', corta)
        pg = await ctx.new_page()
        errores = []
        pg.on('pageerror', lambda e: errores.append(str(e)))

        await pg.goto('file://' + str(HTML), wait_until='domcontentloaded')
        await pg.wait_for_timeout(900)

        # 1 · carga limpia por file://
        afirma('A · abre por file:// sin pageerrors', not errores, '; '.join(errores[:2]))
        # 2 · cero red
        afirma('B · cero requests http(s) — todo offline', red['n'] == 0, f'{red["n"]} intentos')
        # 3 · sello + embebidos
        embs = await pg.evaluate("() => Object.keys(window.__PRESETS_OFFLINE__ || {})")
        titulo = await pg.title()
        afirma('C · sello KIT OFFLINE + manifests embebidos',
               'KIT OFFLINE' in titulo and len(embs) >= 6,
               f'{titulo[:44]} · {len(embs)} champs')
        # 4 · contenido del kit en disco
        espera = [KIT / 'LEEME-PRIMERO.txt', KIT / 'recursos/championship.schema.json',
                  KIT / 'recursos/championships.json',
                  KIT / 'recursos/campeonato-plantilla/index.js',
                  KIT / 'recursos/campeonato-plantilla/manifest.json',
                  KIT / 'recursos/campeonato-plantilla/assets/LEEME-ARTE.txt',
                  KIT / 'recursos/manifiestos-ejemplo/halloween.json',
                  KIT / 'recursos/manifiestos-ejemplo/magia.json']
        falta = [str(x.name) for x in espera if not x.is_file()]
        afirma('D · LEEME + recursos en disco', not falta, ', '.join(falta) or f'{len(espera)} ficheros')
        leeme = (KIT / 'LEEME-PRIMERO.txt').read_text(encoding='utf-8')
        afirma('D2 · el LEEME documenta los 11 pasos y el SIMULADOR',
               '11 pasos' in leeme and 'SIMULADOR' in leeme and 'KIT' in leeme)
        # 5 · plantilla clásica al abrir
        n_et = await pg.evaluate("() => (MAN.stages || []).length")
        aviso0 = await pg.inner_text('#estado')
        afirma('E · plantilla clásica de 5 etapas al abrir',
               n_et == 5 and 'PLANTILLA LISTA' in aviso0, f'{n_et} etapas')
        # 6 · empezar de cero (offline)
        await pg.click('#btnPlantilla')
        await pg.click('#btnReset')
        await pg.wait_for_timeout(200)
        f_id = await pg.input_value('#f_id')
        n_et2 = await pg.evaluate("() => (MAN.stages || []).length")
        afirma('F · «Empezar de cero» carga la plantilla clásica offline',
               f_id == 'mi_campeonato' and n_et2 == 5, f'{f_id} · {n_et2} etapas')
        # 7 · cargar del juego EMBEBIDO sin red
        await pg.click('#btnPlantilla')
        await pg.select_option('#selVivos', 'magia')
        await pg.click('#btnCargarVivo')
        await pg.wait_for_timeout(500)
        f_id3 = await pg.input_value('#f_id')
        titulo3 = await pg.input_value('#f_titulo_es')
        afirma('G · «cargar del juego» embebido SIN red (magia)',
               f_id3 == 'magia' and bool(titulo3), f'{f_id3} · {titulo3}')
        # 8 · SIMULADOR abre + maqueta renderiza
        await pg.click('#btnSim')
        await pg.wait_for_timeout(400)
        piezas = await pg.evaluate(
            "() => document.querySelectorAll('#simMundo > div').length")
        mesa = await pg.evaluate("() => !!document.querySelector('#simMundo .simMesaTop')")
        cont = await pg.inner_text('#simCont')
        afirma('H · el SIMULADOR abre con la maqueta de la estancia',
               await pg.is_visible('#simWin') and piezas >= 18 and mesa,
               f'{piezas} piezas · {cont}')
        # 9 · marcar un recurso decora EN VIVO — magia no cita planos de sala
        #     (room: null) pero SÍ la BSO: el altavoz de la maqueta pasa a
        #     MONTADO y aparecen las notas.
        antes = await pg.evaluate(
            "() => document.querySelectorAll('#simMundo .montado').length")
        await pg.evaluate("""() => {
  const row = document.querySelector('[data-lista="audio"] .recRow input[type=checkbox]');
  if (row) row.click();
}""")
        await pg.wait_for_timeout(650)
        despues = await pg.evaluate(
            "() => document.querySelectorAll('#simMundo .montado').length")
        notas = await pg.evaluate(
            "() => document.querySelectorAll('#simMundo .simNota').length")
        afirma('I · marcar «✓ lo tengo» decora la maqueta EN VIVO',
               despues == antes + 1 and notas >= 2, f'{antes} → {despues} · {notas} notas')
        # 10 · orbitar
        tr0 = await pg.evaluate(
            "() => document.getElementById('simMundo').style.transform")
        caja = await pg.query_selector('.simVista')
        bb = await caja.bounding_box()
        await pg.mouse.move(bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2)
        await pg.mouse.down()
        await pg.mouse.move(bb['x'] + bb['width'] / 2 - 100,
                            bb['y'] + bb['height'] / 2 + 30, steps=5)
        await pg.mouse.up()
        await pg.wait_for_timeout(150)
        tr1 = await pg.evaluate(
            "() => document.getElementById('simMundo').style.transform")
        afirma('J · orbitar (drag) cambia la cámara', tr0 != tr1 and 'rotateY' in tr1)
        # 11 · cerrar + persistencia
        await pg.click('#simCerrar')
        await pg.wait_for_timeout(180)
        ls = await pg.evaluate("() => localStorage.getItem('pp_ugc_sim3') || ''")
        oculto = await pg.evaluate("() => document.getElementById('simWin').hidden")
        afirma('K · cerrar la ventana persiste la vista (pp_ugc_sim3)',
               oculto and 'abierto' in ls, ls[:60])

        await b.close()

    print('-' * 70)
    print(f'PROBE KIT OFFLINE (plantilla guiada): {ok_n} OK · {ko_n} fallos')
    return 0 if ko_n == 0 else 1


if __name__ == '__main__':
    sys.exit(asyncio.run(main()))
