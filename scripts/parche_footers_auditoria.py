#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""parche_footers_auditoria.py — compatibilidad WPS para el informe de auditoría:
1) footer de la sección romana → instrText PAGE \\* ROMAN; sección del cuerpo → \\* arabic
2) elimina <w:pgNumType/> vacíos del XML principal (docx-js los emite en la portada)
docx-js emite el número como fldChar begin + instrText PAGE (+ separate/end)."""
import re
import shutil
import sys
import zipfile

RUTA = sys.argv[1]
TMP = RUTA + ".tmp"

zin = zipfile.ZipFile(RUTA)
names = zin.namelist()

# identificar footers por sección: document.xml referencia footerN en orden
doc = zin.read("word/document.xml").decode("utf-8")
# orden de footers según aparición de sectPr (portada sin footer, TOC romano, cuerpo arábigo)
refs = re.findall(r'<w:footerReference[^>]*r:id="(rId\d+)"', doc)
rels = zin.read("word/_rels/document.xml.rels").decode("utf-8")
rid_a_fichero = dict(re.findall(r'Id="(rId\d+)"[^>]*Target="(footer\d+\.xml)"', rels))
orden = [rid_a_fichero[r] for r in refs if r in rid_a_fichero]
print("footers en orden de sección:", orden)
formato_por_footer = {}
if len(orden) >= 2:
    formato_por_footer[orden[0]] = "ROMAN"    # sección del índice (primera con footer)
    for f in orden[1:]:
        formato_por_footer[f] = "arabic"      # cuerpo

con_parche = {}
for name in names:
    data = zin.read(name)
    if name.startswith("word/footer") and name.endswith(".xml"):
        xml = data.decode("utf-8")
        fmt = formato_por_footer.get(name.split("/")[-1])
        if fmt:
            xml2 = re.sub(r'(<w:instrText[^>]*>)\s*PAGE\s*(</w:instrText>)',
                          rf'\1 PAGE \\* {fmt} \\* MERGEFORMAT \2', xml)
            if xml2 != xml:
                print(f"· {name}: instrText PAGE → \\* {fmt}")
            data = xml2.encode("utf-8")
    elif name == "word/document.xml":
        xml2 = doc.replace("<w:pgNumType/>", "")
        if xml2 != doc:
            print("· document.xml: pgNumType vacíos eliminados:", doc.count("<w:pgNumType/>"))
        # entrada-caché huérfana del campo TOC: docx-js emite una 1.ª entrada
        # con PAGEREF de resultado VACÍO → línea del índice sin número de página,
        # duplicando la 1.ª entrada real de los placeholders. Se elimina el
        # párrafo completo (el único PAGEREF del documento).
        m = re.search(r'<w:p>(?:(?!</w:p>).)*?PAGEREF _Toc1(?:(?!</w:p>).)*?</w:p>', xml2, re.S)
        if m:
            xml2 = xml2[:m.start()] + xml2[m.end():]
            print("· document.xml: entrada-caché huérfana del TOC eliminada (PAGEREF vacío)")
        data = xml2.encode("utf-8")
    con_parche[name] = data
zin.close()

with zipfile.ZipFile(TMP, "w", zipfile.ZIP_DEFLATED) as zout:
    for name, data in con_parche.items():
        zout.writestr(name, data)
shutil.move(TMP, RUTA)
print("OK parche guardado en", RUTA)
