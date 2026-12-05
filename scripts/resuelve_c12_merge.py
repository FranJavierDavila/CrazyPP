#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Resuelve los 6 hunks de c12 tomando SIEMPRE HEAD (AJUS2 retiró el bloque
AJUS1 que el lado remoto conserva). Verifica: 0 marcadores al salir y que
el bloque AJUS1 no queda residual."""
import re
import sys

F = '/home/z/my-project/src/game/core/c12_pingponggame.js'
txt = open(F, encoding='utf-8').read()

pat = re.compile(r'<<<<<<< HEAD\n(.*?)=======\n.*?>>>>>>> origin/main\n',
                 re.DOTALL)
txt2, n = pat.subn(lambda m: m.group(1), txt)
print('hunks resueltos:', n)
assert n == 6, f'esperaba 6 hunks, hay {n}'
assert '<<<<<<<' not in txt2 and '>>>>>>>' not in txt2, 'quedan marcadores'
assert '_updateAjustesCartela' not in txt2, 'residuo AJUS1 update'
assert 'showAjustesCartela' not in txt2, 'residuo AJUS1 show'
assert 'hideAjustesCartela' not in txt2, 'residuo AJUS1 hide'
assert '_ajusPulsa' not in txt2, 'residuo AJUS1 pulsa'
assert 'AJUS2' in txt2, 'el lado HEAD (AJUS2) debe seguir presente'
assert 'champCartela' in txt2 and 'showChampCartela' in txt2, 'CHMP intacto'
open(F, 'w', encoding='utf-8').write(txt2)
print('c12 OK · AJUS1 fuera · AJUS2 + CHMP intactos')
