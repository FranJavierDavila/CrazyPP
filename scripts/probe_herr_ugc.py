#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""r-HERR · SONDA EN VIVO del TALLER UGC 2.0 (public/ugc/index.html).
Verifica sobre el editor REAL servido (http + Playwright headless):
  · carga sin pageerrors y con la barra nueva (Nueva plantilla…).
  · PRESETS: el diálogo de plantillas abre, el clásico carga 5 etapas y
    el estado queda sin errores de validación.
  · FIX r-HERR (conectarCampos): la edición de campos BIND llega al export
    (el r85 sólo los pintaba — el manifest exportado era el de la carga).
  · el id manda: storage derivado en vivo al editar f_id.
  · CARGA DEL JUEGO: selVivos llena por fetch del índice real y halloween
    carga sus etapas para editarlas.
  · GUÍA: guiaTexto genera la guía con los assets del manifest cargado.
Uso: python3 scripts/probe_herr_ugc.py
"""
import asyncio
import functools
import http.server
import socketserver
import sys
import threading
import time
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
PUERTO = 8779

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


def sirve():
    class Silencio(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass

        def handle_one_request(self):
            try:
                super().handle_one_request()
            except (ConnectionResetError, BrokenPipeError):
                self.close_connection = True

    handler = functools.partial(Silencio, directory=str(RAIZ / 'public'))
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(('127.0.0.1', PUERTO), handler) as httpd:
        httpd.serve_forever()


async def main():
    hilo = threading.Thread(target=sirve, daemon=True)
    hilo.start()
    for _ in range(30):
        try:
            import socket as _s
            _s.create_connection(('127.0.0.1', PUERTO), 0.3).close()
            break
        except OSError:
            time.sleep(0.2)
    from playwright.async_api import async_playwright
    async with async_playwright() as p:
        b = await p.chromium.launch(args=[
            '--enable-unsafe-swiftshader',
            '--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width': 1280, 'height': 900})
        errores = []
        pg.on('pageerror', lambda e: errores.append(str(e)))
        await pg.goto(f'http://127.0.0.1:{PUERTO}/ugc/index.html',
                      wait_until='domcontentloaded')
        await pg.wait_for_timeout(400)

        # A · carga limpia y barra nueva
        afirma('A · el editor carga sin pageerrors', not errores,
               str(errores[:2]) if errores else '')
        tx_plantilla = await pg.inner_text('#btnPlantilla')
        afirma('A · botón de plantillas nuevo', 'Nueva plantilla' in tx_plantilla, tx_plantilla)
        n_vivos = await pg.evaluate("() => document.querySelectorAll('#selVivos option').length")
        afirma('A · selVivos llena por fetch del índice real', n_vivos >= 6,
               f'{n_vivos} campeonatos')

        # B · presets: clásico 5 etapas
        await pg.click('#btnPlantilla')
        vis = await pg.evaluate("() => document.getElementById('dlgPresets').open")
        afirma('B · diálogo de presets abre', vis)
        n_tarjetas = await pg.evaluate("() => document.querySelectorAll('.presetCard').length")
        afirma('B · tres tarjetas de preset', n_tarjetas == 3, f'{n_tarjetas}')
        await pg.click('[data-preset="clasico"]')
        await pg.wait_for_timeout(200)
        f_id = await pg.input_value('#f_id')
        afirma('B · preset clásico carga mi_campeonato', f_id == 'mi_campeonato', f_id)
        n_etapas = await pg.evaluate("() => document.querySelectorAll('#listaEtapas .etapa').length")
        afirma('B · 5 etapas del clásico', n_etapas == 5, f'{n_etapas}')
        cls_estado = await pg.get_attribute('#estado', 'class')
        afirma('B · validación silenciosa sin errores', 'ok' in (cls_estado or ''), cls_estado)

        # C · el fix BIND: editar título → llega al export
        await pg.fill('#f_titulo_es', 'Bosque Editado')
        await pg.click('#btnExportar')
        await pg.wait_for_timeout(200)
        pre = await pg.inner_text('#dlgJsonPre')
        afirma('C · el título EDITADO llega al manifest exportado (fix conectarCampos)',
               'Bosque Editado' in pre)
        await pg.click('#dlgJson button:last-child')  # Cerrar
        await pg.wait_for_timeout(150)

        # D · el id manda: storage derivado en vivo
        await pg.fill('#f_id', 'bosque_x')
        await pg.wait_for_timeout(150)
        st = await pg.input_value('#f_storage')
        afirma('D · storage derivado al editar el id', st == 'pp_champ_bosque_x_*', st)

        # E · validar el estado actual (manifest completo del preset editado)
        await pg.click('#btnValidar')
        await pg.wait_for_timeout(150)
        cls_estado = await pg.get_attribute('#estado', 'class')
        afirma('E · Validar en verde tras editar', 'ok' in (cls_estado or ''), cls_estado)

        # F · carga de un campeonato REAL del juego por fetch
        await pg.click('#btnPlantilla')
        await pg.select_option('#selVivos', 'halloween')
        await pg.click('#btnCargarVivo')
        await pg.wait_for_timeout(400)
        f_id = await pg.input_value('#f_id')
        afirma('F · halloween del juego carga (fetch real)', f_id == 'halloween', f_id)
        n_etapas = await pg.evaluate(
            "() => document.querySelectorAll('#listaEtapas .etapa').length")
        afirma('F · etapas de halloween en el camino', n_etapas >= 3, f'{n_etapas} etapas')

        # G · la guía adaptada (assets del manifest cargado)
        await pg.click('#btnExportar')
        await pg.wait_for_timeout(200)
        guia = await pg.evaluate(
            "() => guiaTexto(JSON.parse(document.getElementById('dlgJsonPre').textContent || '{}'))")
        afirma('G · la guía cita el id y la fábrica',
               'halloween' in guia and 'gen_campeonato.py' in guia and 'qa_plantilla.py' in guia)

        # H · r-CH1 · ventana de activación en el editor (BIND en vivo)
        await pg.evaluate("() => document.getElementById('dlgJson').close()")
        await pg.fill('#f_ventana_desde', '10-01')
        await pg.fill('#f_ventana_hasta', '11-03')
        await pg.click('#btnExportar')
        await pg.wait_for_timeout(200)
        man_json = await pg.evaluate(
            "() => JSON.parse(document.getElementById('dlgJsonPre').textContent)")
        afirma('H · la ventana editada llega al manifest exportado (BIND en vivo)',
               man_json.get('ventana', {}).get('desde') == '10-01'
               and man_json.get('ventana', {}).get('hasta') == '11-03')
        guia2 = await pg.evaluate(
            "() => guiaTexto(JSON.parse(document.getElementById('dlgJsonPre').textContent))")
        afirma('H · la guía exportada lleva la sección VENTANA',
               'VENTANA DE ACTIVACIÓN: 10-01 → 11-03' in guia2
               and 'catalogo_champs.py' in guia2)
        await pg.evaluate("() => document.getElementById('dlgJson').close()")
        await pg.fill('#f_ventana_desde', '')
        await pg.click('#btnExportar')
        await pg.wait_for_timeout(200)
        man_json = await pg.evaluate(
            "() => JSON.parse(document.getElementById('dlgJsonPre').textContent)")
        afirma('H · ventana incompleta NO se exporta (siempre activo, sin trampas)',
               'ventana' not in man_json)

        # ── r-PLANTILLA · PLANTILLA GUIADA 3.0 ─────────────────────────────
        # I · el ASISTENTE: raíl de 11 pasos, navegación y barra de progreso
        await pg.evaluate("() => document.getElementById('dlgJson').close()")
        await pg.wait_for_timeout(150)
        n_rail = await pg.evaluate("() => document.querySelectorAll('.railPaso').length")
        afirma('I · raíl con 11 pasos del asistente', n_rail == 11, f'{n_rail} pasos')
        await pg.click('#rail-paso-poderes')
        await pg.wait_for_timeout(150)
        activo = await pg.evaluate(
            "() => document.querySelector('.paso.activo').id")
        afirma('I · el raíl salta al paso PODERES', activo == 'paso-poderes', activo)
        await pg.click('#btnNext')
        await pg.wait_for_timeout(150)
        activo = await pg.evaluate(
            "() => document.querySelector('.paso.activo').id")
        afirma('I · Siguiente avanza al paso PRUEBAS', activo == 'paso-pruebas', activo)
        n_rec_cajas = await pg.evaluate(
            "() => document.querySelectorAll('.recursosCaja').length")
        afirma('I · cajas de RECURSOS en los pasos', n_rec_cajas >= 11, f'{n_rec_cajas}')
        cob = await pg.inner_text('#cobBadge2')
        import re as _re
        afirma('I · badge de cobertura de variables vivo', bool(_re.search(r'\d+/\d+', cob)), cob)

        # J · RECURSOS: el paso del rival pide las poses con checkbox persistente
        await pg.click('#rail-paso-rival')
        await pg.wait_for_timeout(200)
        n_poses = await pg.evaluate(
            "() => document.querySelectorAll('[data-lista=\"rival\"] .recRow').length")
        esperadas = await pg.evaluate(
            "() => recursosDe(MAN).filter(r => r.paso === 'rival').length")
        estados_halloween = await pg.evaluate("() => MAN.rival.states.length")
        afirma('J · el paso RIVAL pide las poses del manifest cargado',
               n_poses == esperadas and esperadas >= estados_halloween,
               f'{n_poses} filas / {esperadas} pedidas / {estados_halloween} poses')
        await pg.evaluate("""() => {
  const rows = [...document.querySelectorAll('[data-lista="rival"] .recRow')];
  const r = rows.find(x => x.querySelector('.fich').textContent === 'assets/present.webp') || rows[0];
  r.querySelector('input').click();
}""")
        await pg.wait_for_timeout(150)
        cont = await pg.inner_text('[data-cont="rival"]')
        afirma('J · marcar un recurso actualiza el contador del paso',
               cont.startswith('1/'), cont)
        ls = await pg.evaluate("() => localStorage.getItem('pp_ugc_rec3') || ''")
        afirma('J · el recurso marcado persiste en localStorage',
               'halloween|assets/' in ls and '":1' in ls, ls[:100])

        # K · NUEVAS VARIABLES del contrato con BIND en vivo
        await pg.click('#rail-paso-identidad')
        await pg.wait_for_timeout(120)
        await pg.fill('#f_assets', 'assets/')
        await pg.click('#rail-paso-final')
        await pg.wait_for_timeout(120)
        await pg.fill('#f_rew_wins', 'Ficha de latón')
        await pg.click('#rail-paso-camino')
        await pg.wait_for_timeout(120)
        await pg.fill('#f_tabla_json', '[{"aiMul":1.5,"chance":0.4,"cooldown":12,"primer":7,"warn":2}]')
        await pg.click('#rail-paso-pruebas')
        await pg.wait_for_timeout(120)
        await pg.fill('#f_pr_maxvivas', '3,5')
        await pg.click('#btnExportar')
        await pg.wait_for_timeout(250)
        man_json = await pg.evaluate(
            "() => JSON.parse(document.getElementById('dlgJsonPre').textContent)")
        afirma('K · csv maxVivas → array en el export',
               man_json.get('pruebas', {}).get('dianas', {}).get('maxVivas') == [3, 5])
        tabla = man_json.get('camino', {}).get('dificultad', {}).get('tabla')
        afirma('K · la tabla de dificultad JSON llega al export',
               isinstance(tabla, list) and tabla and tabla[0].get('aiMul') == 1.5)
        afirma('K · rewards.wins editado llega al export (BIND de coronación)',
               man_json.get('rewards', {}).get('wins') == 'Ficha de latón')
        afirma('K · playerPower presente en el export',
               man_json.get('playerPower', {}).get('kind') == 'mega_pala')
        afirma('K · assets presente en el export (contrato obligatorio)',
               isinstance(man_json.get('assets'), str) and bool(man_json.get('assets')))
        await pg.evaluate("() => document.getElementById('dlgJson').close()")

        # L · AUTOGUARDADO: recargar restaura el borrador
        await pg.reload(wait_until='domcontentloaded')
        await pg.wait_for_timeout(500)
        f_id = await pg.input_value('#f_id')
        afirma('L · el borrador se autoguarda y restaura al recargar',
               f_id == 'halloween', f_id)

        # M · la guía 3.0 lleva la lista de recursos con estado ✓/☐
        guia3 = await pg.evaluate(
            "() => guiaTexto(JSON.parse(JSON.stringify(MAN)))")
        afirma('M · la guía lista los recursos con estado',
               '☐ falta' in guia3 and 'assets/present.webp' in guia3
               and 'qa_plantilla.py' in guia3)

        # N · SIMULADOR (fase 316): botón → ventana flotante → maqueta en vivo
        await pg.click('#btnSim')
        await pg.wait_for_timeout(250)
        afirma('N · el botón 🧊 Simulador abre la ventana flotante',
               await pg.is_visible('#simWin'))
        piezas = await pg.evaluate(
            "() => document.querySelectorAll('#simMundo > div').length")
        afirma('N · la maqueta 3D renderiza la estancia (sala+mesa+props)',
               piezas >= 18, f'{piezas} piezas')
        afirma('N · la mesa ITTF está en la maqueta',
               await pg.evaluate("() => !!document.querySelector('#simMundo .simMesaTop')"))
        espera3 = await pg.evaluate("""() => {
  const r = recursosDe(MAN);
  return r.filter((x) => recMarcado(MAN.id, x.path)).length + '/' + r.length + ' montados';
}""")
        cont3 = await pg.inner_text('#simCont')
        afirma('N · el contador refleja los recursos del manifest vivo',
               cont3.startswith(espera3), f'{cont3} · esperaba {espera3}')
        antes3 = await pg.evaluate(
            "() => document.querySelectorAll('#simMundo .montado').length")
        await pg.evaluate("""() => {
  const row = document.querySelector('[data-lista="sala"] .recRow input[type=checkbox]');
  if (row) row.click();
}""")
        await pg.wait_for_timeout(650)   # > sondeo de 400 ms del simulador
        despues3 = await pg.evaluate(
            "() => document.querySelectorAll('#simMundo .montado').length")
        afirma('N · marcar «✓ lo tengo» decora la maqueta EN VIVO',
               despues3 == antes3 + 1, f'{antes3} → {despues3}')
        tr0 = await pg.evaluate(
            "() => document.getElementById('simMundo').style.transform")
        caja3 = await pg.query_selector('.simVista')
        bb3 = await caja3.bounding_box()
        await pg.mouse.move(bb3['x'] + bb3['width'] / 2, bb3['y'] + bb3['height'] / 2)
        await pg.mouse.down()
        await pg.mouse.move(bb3['x'] + bb3['width'] / 2 + 120,
                            bb3['y'] + bb3['height'] / 2 - 40, steps=6)
        await pg.mouse.up()
        await pg.wait_for_timeout(150)
        tr1 = await pg.evaluate(
            "() => document.getElementById('simMundo').style.transform")
        afirma('N · orbitar con drag cambia la cámara',
               tr0 != tr1 and 'rotateY' in tr1, tr1[:56])
        await pg.click('#simCerrar')
        await pg.wait_for_timeout(180)
        oculta3 = await pg.evaluate(
            "() => document.getElementById('simWin').hidden")
        ls3 = await pg.evaluate("() => localStorage.getItem('pp_ugc_sim3') || ''")
        afirma('N · cerrar la ventana persiste la vista (pp_ugc_sim3)',
               oculta3 and 'abierto' in ls3, ls3[:72])
        await pg.click('#btnSim')
        await pg.wait_for_timeout(220)
        afirma('N · el botón Simulador reabre la ventana',
               await pg.is_visible('#simWin'))
        await pg.click('#simCerrar')

        await b.close()

    print('-' * 70)
    print(f'PROBE TALLER UGC 3.0 (plantilla guiada): {ok_n} OK · {ko_n} fallos')
    return 0 if ko_n == 0 else 1


if __name__ == '__main__':
    sys.exit(asyncio.run(main()))
