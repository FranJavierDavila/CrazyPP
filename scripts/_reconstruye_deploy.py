#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Reconstruye deploy_pages.py desde el tool-result de la sesión anterior."""
import re, sys

SRC = '/home/z/my-project/tool-results/read_1796282746564_c29dc2309a4a.txt'
DST = '/home/z/my-project/scripts/deploy_pages.py'

prefijo = re.compile(r'^\s*\d+→?')
lineas_out = []
esperada = 1
for raw in open(SRC, encoding='utf-8'):
    m = re.match(r'^(\s*)(\d+)→(.*)$', raw.rstrip('\n'))
    if m:
        n = int(m.group(2))
        contenido = m.group(3)
        if n != esperada:
            print(f'AVISO: hueco de numeración esperada {esperada}, hallada {n}')
        esperada = n + 1
    else:
        contenido = raw.rstrip('\n')
    lineas_out.append(contenido)

texto = '\n'.join(lineas_out) + '\n'
open(DST, 'w', encoding='utf-8').write(texto)

larga = max(len(l) for l in lineas_out)
print(f'Líneas: {len(lineas_out)} · línea más larga: {larga} chars')
if larga >= 1990:
    print('PELIGRO: posible línea truncada por el límite de 2000 chars del Read')
import py_compile
try:
    py_compile.compile(DST, doraise=True)
    print('SINTAXIS OK')
except py_compile.PyCompileError as e:
    print('ERROR SINTAXIS:', e)
