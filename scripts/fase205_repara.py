#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""FASE 205 · reparación de las 4 inserciones de la parte 1 que duplicaron
ancla/cierre (game.html + src c02). Cada arreglo exige exactamente 1 ancla.
"""
import io
import shutil
import sys

RAIZ = '/home/z/my-project'
FICHEROS = [RAIZ + '/CrazyPP/public/game.html',
            RAIZ + '/src/game/core/c02_cfg_escena.js']

ARREGLOS = [
    ('lados: cerrar tras las entradas nuevas',
     "finpartido: ['L', 'C', 'R'],\n  },\n    // FASE 205 · LA TIENDA: cartela en pieza dedicada",
     "finpartido: ['L', 'C', 'R'],\n    // FASE 205 · LA TIENDA: cartela en pieza dedicada"),
    ('avatares: nordico duplicado',
     ("img: 'b23.png' },\n];  { id: 'nordico', es: 'Nórdico', en: 'Norse', "
      "coste: 2000, lock: null, img: 'b23.png' },\n  // FASE 205 · AVATAR CYBER"),
     "img: 'b23.png' },\n  // FASE 205 · AVATAR CYBER"),
    ('bolas: saturno duplicado',
     ("ring: true },\n];  { id: 'saturno', lock: 'wins10', coste: 500, "
      "nameKey: 'bola_asp_saturno', tex: 'saturno',\n    color: 0xffffff, "
      "rough: 0.45, metal: 0.0, emis: 0x554a30, emisInt: 0.3,\n    "
      "trail: [0.9, 0.78, 0.5], ring: true },\n  // FASE 205 · BOLA PLASMA"),
     "ring: true },\n  // FASE 205 · BOLA PLASMA"),
    ('shell: cerrar tras las entradas nuevas',
     "dinamico: 'carreradiv' },\n  },    // FASE 205 · LA TIENDA: la cartela",
     "dinamico: 'carreradiv' },\n    // FASE 205 · LA TIENDA: la cartela"),
]

for f in FICHEROS:
    txt = io.open(f, encoding='utf-8').read()
    ok = True
    for nombre, roto, bien in ARREGLOS:
        n = txt.count(roto)
        if n == 1:
            txt = txt.replace(roto, bien, 1)
            print('OK   %-42s %s' % (nombre, f.split('/')[-1]))
        elif n == 0:
            print('SKIP %-42s %s (ya reparado)' % (nombre, f.split('/')[-1]))
        else:
            print('FATAL %-41s %s x%d' % (nombre, f.split('/')[-1], n))
            ok = False
    if not ok:
        sys.exit(1)
    shutil.copy(f, f + '.bak_f205_repara')
    io.open(f, 'w', encoding='utf-8').write(txt)
print('reparación completada')
