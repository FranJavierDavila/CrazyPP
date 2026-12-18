# -*- coding: utf-8 -*-
"""Capturas del Simulador para verificación visual (no es el probe)."""
import pathlib, sys
from playwright.sync_api import sync_playwright

HTML = 'file:///home/z/my-project/download/plantilla_campeonatos_offline/taller-ugc-3.0-plantilla-guiada.html'
OUT = pathlib.Path('/tmp/render'); OUT.mkdir(exist_ok=True)

with sync_playwright() as p:
    b = p.chromium.launch()
    page = b.new_context(viewport={'width': 1400, 'height': 950}).new_page()
    page.goto(HTML); page.wait_for_load_state('load')
    # decorar: sala completa + rival + poses + decor + bso + insignia + mapa + intro + pistol
    for k in ['sala_floor','sala_ceil','sala_back','sala_front','sala_left','sala_right',
              'rival','rival_est','decor1','decor2','bso','insignia','mapa','intro','pistol','superpoder','power0','present']:
        page.check(f'[data-res="{k}"]')
    # troquel extra y título personalizado
    page.fill('[data-via="title.es"]', 'Mi Campeonato')
    page.click('#btn-simulador')
    page.wait_for_selector('#sim:not(.oculta)')
    page.wait_for_timeout(400)
    page.locator('#sim').screenshot(path=str(OUT/'sim_vista_jugador.png'))
    # vista esquina
    page.click('[data-vista="esquina"]'); page.wait_for_timeout(300)
    page.locator('#sim').screenshot(path=str(OUT/'sim_vista_esquina.png'))
    # cenital
    page.click('[data-vista="cenital"]'); page.wait_for_timeout(300)
    page.locator('#sim').screenshot(path=str(OUT/'sim_vista_cenital.png'))
    # página completa (asistente)
    page.click('#sim-cerrar')
    page.screenshot(path=str(OUT/'taller_completo.png'), full_page=False)
    b.close()
print('capturas en', OUT)
