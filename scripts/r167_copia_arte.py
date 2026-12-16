#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""r167 · arte de los botones de ENTRENAMIENTO (entrenamiento.zip del
dueño) → assets/ui/UI_Default/Entrena/ con las 4 variantes de la
convención r161: base, _on (del zip), _en y _on_en (copias idénticas —
el arte no hornea texto, T() manda; la precarga con idioma en las pide)."""
import os
import shutil

ORIGEN = '/home/z/my-project/upload/entrenamiento_zip'
DEST = '/home/z/my-project/public/assets/ui/UI_Default/Entrena'
os.makedirs(DEST, exist_ok=True)

BOTONES = ['btn_direccion', 'btn_altura', 'btn_efecto', 'btn_saque',
  'btn_ritmo', 'btn_reto_semanal']
for nom in BOTONES:
    b = os.path.join(ORIGEN, nom + '.png')
    on = os.path.join(ORIGEN, nom + '_on.png')
    assert os.path.isfile(b) and os.path.getsize(b) > 1000, 'falta ' + b
    assert os.path.isfile(on) and os.path.getsize(on) > 1000, 'falta ' + on
    shutil.copyfile(b, os.path.join(DEST, nom + '.png'))
    shutil.copyfile(on, os.path.join(DEST, nom + '_on.png'))
    shutil.copyfile(b, os.path.join(DEST, nom + '_en.png'))     # gemela es
    shutil.copyfile(on, os.path.join(DEST, nom + '_on_en.png'))  # gemela on
    print('✓', nom, '(4 variantes)')
print('total archivos en Entrena/:', len(os.listdir(DEST)))
