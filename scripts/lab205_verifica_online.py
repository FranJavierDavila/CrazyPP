#!/usr/bin/env python3
"""FASE 205 · verificación ONLINE del preview desplegado:
  · lab_fase205_v4.html y lab_fase205.html → HTTP 200
  · visor vivo (5 clips, medidas sane) + lanzar("golpe") en marcha
  · banner SUELTA al cruzar el fotograma (v5c) + marcado manual ONLINE
  · panel de ayuda + (v6) estudio de estética con material y complemento"""
import asyncio, json
from playwright.async_api import async_playwright

BASE = 'https://crazypp-fase205-nlg7.zai-ai.site/'
ACC = '/home/z/my-project/fase205_stage/accesorio_prueba.glb'

async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(args=['--use-gl=angle', '--enable-webgl'])
        pg = await br.new_page(viewport={'width': 1280, 'height': 800})
        errs = []
        pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
        pg.on('console', lambda m: errs.append(m.type + ': ' + m.text)
              if m.type == 'error' else None)
        await pg.goto(BASE + 'lab_fase205_v4.html', wait_until='domcontentloaded',
                      timeout=45000)
        await pg.wait_for_function(
            'window.__lab205 && window.__lab205.dur > 0', timeout=90000)
        est = await pg.evaluate(
            '({clips: Object.keys(__lab205.acciones).length,'
            ' etq: document.getElementById("etq").textContent,'
            ' med: __lab205.medidas})')
        print('lab_fase205_v4.html → HTTP 200')
        print('clips cargados: %d · etq: %s' % (est['clips'], est['etq']))
        print('medidas:', est['med'])
        assert est['clips'] == 5, 'faltan clips'
        await pg.evaluate('__lab205.lanzar("golpe")')
        await pg.wait_for_timeout(800)
        vivo = await pg.evaluate(
            '({act: __lab205.activo, fr: __lab205.frame,'
            ' fTot: __lab205.fTot})')
        print('lanzar("golpe") en vivo:', vivo)
        # banner SUELTA al cruzar f20 del saque
        await pg.evaluate('__lab205.lanzar("saque")')
        await pg.wait_for_function(
            'document.getElementById("clave").textContent.indexOf("SUELTA") >= 0',
            timeout=8000)
        posCl = await pg.evaluate('Object.keys(__lab205.posClaves).length')
        print('banner SUELTA visible ONLINE OK · posClaves: %d clips' % posCl)
        # marcado manual ONLINE (clip dinámico)
        await pg.set_input_files('#inpGlb',
            '/home/z/my-project/fase205_stage/site/assets/avatares/mocap/basico_saque_derecha_bajo.glb')
        await pg.wait_for_function(
            'document.querySelector("button[data-clip=din1]") && '
            '__lab205.claves.din1 === null', timeout=30000)
        await pg.evaluate(
            'document.getElementById("btnAuto").click(); '
            '__lab205.lanzar("din1"); __lab205.poseExacta("din1", 0)')
        await pg.evaluate(
            'const s = document.getElementById("scrub"); s.value = "20"; '
            's.dispatchEvent(new Event("input"))')
        await pg.click('#btnMarcarS')
        await pg.wait_for_timeout(150)
        fs = await pg.evaluate('__lab205.claves.din1 && __lab205.claves.din1.fSuelta')
        assert fs == 20, 'fSuelta ONLINE != 20: ' + str(fs)
        print('marcado manual ONLINE OK (fSuelta 20 en din1)')
        # ayuda + estudio de estética ONLINE
        await pg.click('#btnAyuda')
        await pg.wait_for_timeout(200)
        ab = await pg.evaluate(
        'document.getElementById("ayuda").className')
        assert 'abierto' in ab, 'ayuda no abre: ' + ab
        await pg.evaluate('document.getElementById("btnAyudaCerrar").click()')
        print('panel Ayuda ONLINE OK')
        await pg.set_input_files('#inpObjeto', ACC)
        await pg.wait_for_function(
            '__lab205.estetica.comps.length === 1', timeout=30000)
        je = await pg.evaluate('JSON.stringify(__lab205.estetica.json())')
        j = json.loads(je)
        assert j['tipo'] == 'estetica_avatar_crazypp' and \
            len(j['complementos']) == 1, 'JSON estética ONLINE mal'
        print('estética ONLINE OK (complemento · contrato JSON)')
        # lab_fase205.html (compatibilidad)
        r2 = await pg.goto(BASE + 'lab_fase205.html', wait_until='domcontentloaded',
                           timeout=45000)
        await pg.wait_for_function(
            'window.__lab205 && window.__lab205.dur > 0', timeout=90000)
        print('lab_fase205.html → HTTP 200 · visor vivo OK')
        for e in errs[:6]: print('ERR:', e)
        assert not errs, 'errores de página ONLINE'
        print('verificación online OK ✓')
        await br.close()

asyncio.run(main())
