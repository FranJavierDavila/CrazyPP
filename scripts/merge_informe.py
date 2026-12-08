# -*- coding: utf-8 -*-
"""Fusiona portada (html2poster) + cuerpo (ReportLab) en el PDF final."""
from pypdf import PdfReader, PdfWriter

A4_W, A4_H = 595.28, 841.89


def normaliza(page):
    """Escala SIEMPRE a A4 exacto (evita diferencias sub-punto tras el merge)."""
    box = page.mediabox
    w, h = float(box.width), float(box.height)
    if abs(w - A4_W) > 0.1 or abs(h - A4_H) > 0.1:
        page.scale_to(A4_W, A4_H)
    return page


writer = PdfWriter()
writer.add_page(normaliza(PdfReader(
    "/home/z/my-project/scripts/cover_auditoria.pdf").pages[0]))
for page in PdfReader("/home/z/my-project/scripts/informe_body.pdf").pages:
    writer.add_page(normaliza(page))
writer.add_metadata({
    "/Title": "Auditoría data-driven del código de Crazy Ping Pong",
    "/Author": "Z.ai",
    "/Creator": "Z.ai",
    "/Subject": "Verificación de parámetros data-driven vs hardcodeados "
                "(v3.11.35-R258, fase 227, commit bed802d)",
})
salida = "/home/z/my-project/download/Auditoria_datadriven_CrazyPingPong.pdf"
with open(salida, "wb") as f:
    writer.write(f)
print("OK final:", salida, "· páginas:", len(writer.pages))
