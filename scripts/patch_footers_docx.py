"""patch_footers_docx.py — parche de compatibilidad WPS para pies de página.
1) Sustituye el campo PAGE desnudo por 'PAGE \\* ROMAN/\\* arabic \\* MERGEFORMAT'
   según el fmt del pgNumType de la sección que referencia cada footer.
2) Elimina <w:pgNumType/> vacíos (los emite docx-js en la sección de portada).
Uso: python3 patch_footers_docx.py <fichero.docx>
"""
import re
import shutil
import sys
import zipfile

def main(path):
    tmp = path + ".tmp"
    zin = zipfile.ZipFile(path, "r")
    doc = zin.read("word/document.xml").decode("utf-8")

    # mapa rId -> fichero footer
    rels = zin.read("word/_rels/document.xml.rels").decode("utf-8")
    rid_a_fichero = dict(re.findall(
        r'<Relationship[^>]*Id="([^"]+)"[^>]*Target="(footer\d+\.xml)"', rels))
    # también el orden Target/Id invertido que a veces emite docx-js
    for m in re.finditer(r'<Relationship[^>]*Target="(footer\d+\.xml)"[^>]*Id="([^"]+)"', rels):
        rid_a_fichero[m.group(2)] = m.group(1)

    roman_rids, arabic_rids = set(), set()
    for sect in re.findall(r"<w:sectPr[ >].*?</w:sectPr>", doc, re.S):
        fmt = None
        m = re.search(r'<w:pgNumType[^>]*w:fmt="([^"]+)"', sect)
        if m:
            fmt = m.group(1)
        for rid in re.findall(r'<w:footerReference[^>]*r:id="([^"]+)"', sect):
            if fmt == "upperRoman":
                roman_rids.add(rid)
            elif fmt == "decimal":
                arabic_rids.add(rid)

    doc = doc.replace("<w:pgNumType/>", "")

    zout = zipfile.ZipFile(tmp, "w", zipfile.ZIP_DEFLATED)
    for item in zin.infolist():
        data = zin.read(item.filename)
        if item.filename == "word/document.xml":
            data = doc.encode("utf-8")
        elif item.filename.startswith("word/footer"):
            nombre = item.filename.split("/")[-1]
            rid = next((r for r, f in rid_a_fichero.items() if f == nombre), None)
            if rid in roman_rids or rid in arabic_rids:
                xml = data.decode("utf-8")
                formato = "ROMAN" if rid in roman_rids else "arabic"
                xml = re.sub(
                    r"(<w:instrText[^>]*>)\s*PAGE\s*(</w:instrText>)",
                    r"\1 PAGE \\* " + formato + r" \\* MERGEFORMAT \2",
                    xml)
                data = xml.encode("utf-8")
        zout.writestr(item, data)
    zout.close()
    zin.close()
    shutil.move(tmp, path)
    print(f"OK footers: roman={sorted(roman_rids)} arabic={sorted(arabic_rids)}")

if __name__ == "__main__":
    main(sys.argv[1])
