#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Capturas visuales del SIMULADOR del taller (verificación de ojos, fase 316)."""
import pathlib
from playwright.sync_api import sync_playwright

RAIZ = pathlib.Path('/home/z/my-project/prod-repo')
HTML = RAIZ / 'public/ugc/index.html'

with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={'width': 1500, 'height': 950})
    pg.goto('file://' + str(HTML))
    pg.wait_for_timeout(800)
    pg.click('#btnSim')
    pg.wait_for_timeout(600)
    pg.locator('#simWin').screenshot(path='/tmp/sim_fantasma.png')
    # marcar TODOS los recursos citados directamente en el store (captura fiel)
    pg.evaluate("""() => {
      const s = {};
      recursosDe(MAN).forEach((x) => { s[MAN.id + '|' + x.path] = 1; });
      localStorage.setItem('pp_ugc_rec3', JSON.stringify(s));
      simFirma = null; simTick();
    }""")
    pg.wait_for_timeout(900)
    pg.locator('#simWin').screenshot(path='/tmp/sim_montado.png')
    # vista orbitada (cámara desde el lado del jugador, más baja)
    pg.evaluate("() => { simYaw = 0.15; simPitch = 0.18; simAplicaVista(); }")
    pg.wait_for_timeout(250)
    pg.locator('#simWin').screenshot(path='/tmp/sim_orbitada.png')
    b.close()
print('capturas: /tmp/sim_fantasma.png /tmp/sim_montado.png /tmp/sim_orbitada.png')
