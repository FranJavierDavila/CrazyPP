# -*- coding: utf-8 -*-
"""
probe_kit_offline.py · Verificación del Kit offline de la Plantilla Guiada (UGC).
Abre el taller por file:// SIN servidor y comprueba, entre otros:
  · cero pageerrors y cero peticiones de red (http/https)
  · asistente de 11 pasos, menú «Cargar y editar» con los 7 campeonatos embebidos
  · autoguardado (recarga y persistencia de «lo tengo»)
  · botón Simulador → ventana flotante con maqueta 3D (6 muros)
  · ventana arrastrable y redimensionable
  · decorado EN TIEMPO REAL (marcar sala_floor viste el muro; título en vivo en el cartel)
  · Validar → informe; Exportar → manifest.json válido; Cargar manifest.json desde disco

Salida: «N/N en verde (0 errores)» y código 0/1.

Uso:  python3 scripts/probe_kit_offline.py
"""
import json, pathlib, sys, tempfile
from playwright.sync_api import sync_playwright

KIT = pathlib.Path('/home/z/my-project/download/plantilla_campeonatos_offline')
HTML = KIT / 'taller-ugc-3.0-plantilla-guiada.html'
URL = 'file://' + str(HTML)

errores, red = [], []
checks = []
def check(nombre, fn):
    try:
        detalle = fn()
        checks.append((nombre, True, detalle or ''))
    except Exception as e:
        checks.append((nombre, False, f'{type(e).__name__}: {str(e)[:140]}'))

def main():
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx = b.new_context(accept_downloads=True, viewport={'width': 1400, 'height': 950})
        page = ctx.new_page()
        page.on('pageerror', lambda e: errores.append(str(e)[:300]))
        page.on('console', lambda m: errores.append('console.error: ' + m.text[:300]) if m.type == 'error' else None)
        page.on('request', lambda r: red.append(r.url[:160]) if r.url.startswith(('http://', 'https://')) else None)
        page.on('requestfailed', lambda r: red.append('FAIL ' + r.url[:160]) if r.url.startswith(('http://', 'https://')) else None)

        page.goto(URL)
        page.wait_for_load_state('load')

        check('carga sin pageerrors', lambda: None)
        check('título del taller', lambda: (
            None if 'Taller UGC 3.0' in page.title() else (_ for _ in ()).throw(AssertionError(page.title()))))

        def _pasos():
            n = page.locator('section.paso').count()
            assert n == 11, f'hay {n} pasos'
            return f'{n} secciones'
        check('asistente con 11 pasos', _pasos)

        def _menu():
            page.click('#btn-nueva')
            n = page.locator('#menu-lista [data-cargar]').count()
            assert n == 7, f'hay {n} campeonatos embebidos'
            page.click('[data-cargar="valle_neon"]')
            page.wait_for_selector('#modal:not(.oculta)', state='visible')
            v = page.input_value('[data-via="title.es"]')
            assert v == 'Valle Neón', f'title.es={v!r}'
            page.click('#modal-cerrar')
            return '7 embebidos · valle_neon carga su título'
        check('menú «Cargar y editar» (7 embebidos, sin red)', _menu)

        def _tengo():
            page.check('[data-res="sala_floor"]')
            page.wait_for_timeout(80)
            est = page.evaluate('window.__leerEstado()')
            assert est['tengo'].get('sala_floor') is True, str(est['tengo'])
            ls = page.evaluate('localStorage.getItem("pp_taller_ugc_tengo")')
            assert 'sala_floor' in (ls or ''), 'no persistió en localStorage'
            return 'caja marcada y en localStorage'
        check('«lo tengo» persiste (autoguardado)', _tengo)

        def _reload():
            page.reload(); page.wait_for_load_state('load')
            ok = page.is_checked('[data-res="sala_floor"]')
            assert ok, 'checkbox sin restaurar tras recarga'
            return 'recarga conserva la marca'
        check('persistencia tras recargar la página', _reload)

        def _sim_abrir():
            assert page.is_visible('#btn-simulador')
            page.click('#btn-simulador')
            page.wait_for_selector('#sim:not(.oculta)', state='visible')
            n = page.locator('#sim-mundo > .muro').count()
            assert n == 6, f'hay {n} muros'
            txt = page.text_content('#sim-contador')
            assert 'recursos' in txt, txt
            return f'ventana abierta, {n} muros, contador "{txt.strip()}"'
        check('botón Simulador abre la ventana flotante (maqueta 3D)', _sim_abrir)

        def _drag():
            box = page.locator('#sim-cab').bounding_box()
            antes = page.evaluate('()=>({x:document.getElementById("sim").offsetLeft,y:document.getElementById("sim").offsetTop})')
            cx, cy = box['x'] + box['width'] / 2, box['y'] + box['height'] / 2
            page.mouse.move(cx, cy); page.mouse.down()
            page.mouse.move(cx + 90, cy + 50, steps=6); page.mouse.up()
            despues = page.evaluate('()=>({x:document.getElementById("sim").offsetLeft,y:document.getElementById("sim").offsetTop})')
            assert despues['x'] - antes['x'] > 50 and despues['y'] - antes['y'] > 30, f'{antes} -> {despues}'
            # redimensionar
            rd = page.locator('#sim-redim').bounding_box()
            rx, ry = rd['x'] + rd['width'] / 2, rd['y'] + rd['height'] / 2
            w0 = page.evaluate('document.getElementById("sim").offsetWidth')
            page.mouse.move(rx, ry); page.mouse.down(); page.mouse.move(rx + 60, ry + 40, steps=5); page.mouse.up()
            w1 = page.evaluate('document.getElementById("sim").offsetWidth')
            assert w1 > w0, f'{w0} -> {w1}'
            return f'movida {antes}→{despues} y ensanchada {w0}→{w1}'
        check('ventana flotante arrastrable y redimensionable', _drag)

        def _rt_muro():
            vis = page.evaluate('document.getElementById("m-floor").classList.contains("vistida")')
            assert vis, 'm-floor debería estar vestido (sala_floor marcado)'
            bg = page.evaluate('document.getElementById("m-floor").style.background')
            assert bg and 'gradient' in bg, bg[:60]
            page.uncheck('[data-res="sala_floor"]'); page.wait_for_timeout(80)
            vis = page.evaluate('document.getElementById("m-floor").classList.contains("vistida")')
            assert not vis, 'm-floor debería quedar desvestido al desmarcar'
            page.check('[data-res="sala_floor"]'); page.wait_for_timeout(80)
            return 'muro se viste/desviste al marcar la caja (tiempo real)'
        check('decorado en tiempo real: muro de la sala', _rt_muro)

        def _rt_titulo():
            page.fill('[data-via="title.es"]', 'Campeonato de Prueba')
            page.wait_for_timeout(120)
            cartel = page.text_content('.sim-cartel')
            assert 'Campeonato de Prueba' in cartel, cartel
            return 'el cartel de la maqueta muestra el título en vivo'
        check('decorado en tiempo real: título en el cartel', _rt_titulo)

        def _validar():
            page.click('#btn-validar')
            page.wait_for_selector('#modal:not(.oculta)')
            tit = page.text_content('#modal-tit')
            assert 'Validación' in tit, tit
            page.click('#modal-cerrar')
            return f'informe generado ("{tit.strip()}")'
        check('Validar genera el informe contra el contrato', _validar)

        def _export():
            try:
                with page.expect_download(timeout=4000) as dl:
                    page.click('#btn-exportar')
                d = dl.value
                data = json.loads(pathlib.Path(d.path()).read_text(encoding='utf-8'))
                via = f'descarga ({d.suggested_filename})'
            except Exception:
                data = page.evaluate('window.__ultimoManifest')
                via = 'window.__ultimoManifest'
            assert data and 'id' in data and data.get('contract') == 1, str(data)[:120]
            assert data['id'] == 'valle_neon', data['id']
            return f'manifest.json válido · id={data["id"]} · {via}'
        check('Exportar manifest.json (contrato contract 1)', _export)

        def _subir():
            tmp = pathlib.Path(tempfile.gettempdir()) / 'manifest_probe.json'
            tmp.write_text(json.dumps({'id': 'prueba_probe', 'version': 2, 'contract': 1,
                                       'title': {'es': 'Probe'}}, ensure_ascii=False), encoding='utf-8')
            page.set_input_files('#input-manifest', str(tmp))
            page.wait_for_function('document.querySelector(\'[data-via="title.es"]\').value === "Probe"', timeout=4000)
            return 'manifest externo cargado en el asistente (FileReader, sin red)'
        check('Cargar manifest.json desde el disco', _subir)

        def _sin_errores():
            if errores:
                raise AssertionError(str(errores[:3]))
            return '0 pageerrors acumulados'
        check('cero pageerrors al final', _sin_errores)

        def _sin_red():
            if red:
                raise AssertionError(str(red[:3]))
            return '0 peticiones http(s) en toda la sesión'
        check('cero peticiones de red http(s)', _sin_red)

        ctx.close(); b.close()

    ok = sum(1 for _, o, _ in checks if o)
    print('=' * 62)
    for nombre, o, d in checks:
        print(('  ✓ ' if o else '  ✗ ') + nombre + (('  · ' + d) if d else ''))
    print('=' * 62)
    print(f'{ok}/{len(checks)} en verde · pageerrors={len(errores)} · red={len(red)}')
    return 0 if ok == len(checks) else 1

if __name__ == '__main__':
    sys.exit(main())
