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

        await b.close()

    print('-' * 70)
    print(f'PROBE TALLER UGC 2.0: {ok_n} OK · {ko_n} fallos')
    return 0 if ko_n == 0 else 1


if __name__ == '__main__':
    sys.exit(asyncio.run(main()))
