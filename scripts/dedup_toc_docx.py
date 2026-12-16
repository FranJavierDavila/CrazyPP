"""dedup_toc_docx.py — elimina entradas de TOC duplicadas que el inyector de
placeholders deja como párrafo plano gemelo de la primera entrada (hipervínculo
con PAGEREF). Solo toca párrafos con pStyle TOC1/2/3 SIN hyperlink cuyo texto
(etiqueta sin el número de página final) ya exista como entrada de hipervínculo.
Uso: python3 dedup_toc_docx.py <fichero.docx>
Orden del pipeline: node generador → add_toc_placeholders --auto →
patch_footers_docx → dedup_toc_docx → postcheck.
"""
import re
import shutil
import sys
import zipfile

def textos_hyperlink(xml):
    etiquetas = set()
    for m in re.finditer(r"<w:hyperlink\b.*?</w:hyperlink>", xml, re.S):
        partes = re.findall(r"<w:t[^>]*>([^<]*)</w:t>", m.group(0))
        # la entrada con PAGEREF sucio no lleva nodo de número de página:
        # la etiqueta es la concatenación completa de los <w:t>
        if partes:
            etiquetas.add("".join(partes).strip())
    return etiquetas

def main(path):
    tmp = path + ".tmp"
    zin = zipfile.ZipFile(path, "r")
    xml = zin.read("word/document.xml").decode("utf-8")

    etiquetas = textos_hyperlink(xml)
    borrados = 0

    def quita(m):
        nonlocal borrados
        parrafo = m.group(0)
        if "<w:hyperlink" in parrafo:
            return parrafo
        partes = re.findall(r"<w:t[^>]*>([^<]*)</w:t>", parrafo)
        if len(partes) < 2:
            return parrafo
        etiqueta = "".join(partes[:-1]).strip()
        if etiqueta and etiqueta in etiquetas:
            borrados += 1
            return ""
        return parrafo

    xml = re.sub(
        r'<w:p><w:pPr><w:pStyle w:val="TOC[123]"/>(?:(?!</w:p>).)*?</w:p>',
        quita, xml, flags=re.S)

    zout = zipfile.ZipFile(tmp, "w", zipfile.ZIP_DEFLATED)
    for item in zin.infolist():
        data = zin.read(item.filename)
        if item.filename == "word/document.xml":
            data = xml.encode("utf-8")
        zout.writestr(item, data)
    zout.close()
    zin.close()
    shutil.move(tmp, path)
    print(f"OK dedup: {borrados} párrafo(s) plano(s) duplicado(s) eliminado(s)")

if __name__ == "__main__":
    main(sys.argv[1])
