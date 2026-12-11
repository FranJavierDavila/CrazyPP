#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""post_toc_footers.py — parche WPS del docx del informe:
  1 · pie de la sección de índice (romanos): instrText PAGE → PAGE \* ROMAN
  2 · pie del cuerpo (arábigos): instrText PAGE → PAGE \* arabic
  3 · elimina <w:pgNumType/> vacíos (portada)
Distingue los pies por el fmt de la sección: el footerX.xml referenciado por
la sección con UPPER_ROMAN lleva ROMAN; los demás, arabic.
"""
import re
import shutil
import sys
import zipfile
from pathlib import Path

RUTA = Path(sys.argv[1])
TMP = RUTA.with_suffix('.tmp.docx')

with zipfile.ZipFile(RUTA) as z:
    nombres = z.namelist()
    doc = z.read('word/document.xml').decode('utf-8')
    pies = {n: z.read(n).decode('utf-8') for n in nombres
            if re.match(r'word/footer\d+\.xml', n)}

# 1 · ¿qué footer usa cada sección? document.xml contiene las sectPr en orden:
#     portada (sin footer), índice (UPPER_ROMAN), cuerpo (DECIMAL)
sect_prs = re.findall(r'<w:sectPr.*?</w:sectPr>|<w:sectPr[^>]*/>', doc, re.S)
fmt_por_footer = {}
for sp in sect_prs:
    fmt = 'arabic'
    m = re.search(r'<w:pgNumType[^>]*w:fmt="([^"]+)"', sp)
    if m and 'oman' in m.group(1):
        fmt = 'roman'
    for rf in re.findall(r'<w:footerReference[^>]*r:id="(rId\d+)"', sp):
        fmt_por_footer[rf] = fmt

# mapear rId → fichero footer vía document.xml.rels
rels = None
with zipfile.ZipFile(RUTA) as z:
    if 'word/_rels/document.xml.rels' in z.namelist():
        rels = z.read('word/_rels/document.xml.rels').decode('utf-8')
rid_a_fichero = dict(re.findall(r'Id="(rId\d+)"[^>]*Target="(footer\d+\.xml)"', rels or ''))

parches = 0
for rid, fmt in fmt_por_footer.items():
    fich = rid_a_fichero.get(rid)
    if not fich:
        continue
    clave = 'word/' + fich
    if clave not in pies:
        continue
    xml = pies[clave]
    sw = 'ROMAN' if fmt == 'roman' else 'arabic'
    nuevo = re.sub(r'(<w:instrText[^>]*>)\s*PAGE\s*(</w:instrText>)',
                   r'\1 PAGE \\* ' + sw + r' \\* MERGEFORMAT \2', xml)
    if nuevo != xml:
        pies[clave] = nuevo
        parches += 1
        print(f'  parche {clave} → {sw}')

# 2 · pgNumType vacío fuera
antes = doc
doc = doc.replace('<w:pgNumType/>', '')
if doc != antes:
    print('  pgNumType vacíos eliminados')

with zipfile.ZipFile(RUTA) as zin, zipfile.ZipFile(TMP, 'w', zipfile.ZIP_DEFLATED) as zout:
    for n in zin.namelist():
        if n == 'word/document.xml':
            zout.writestr(n, doc)
        elif n in pies:
            zout.writestr(n, pies[n])
        else:
            zout.writestr(n, zin.read(n))
shutil.move(str(TMP), str(RUTA))
print(f'post_toc_footers OK · {parches} pies parcheados')
