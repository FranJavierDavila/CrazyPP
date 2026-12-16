"""Vuelca el texto de la hoja de ruta FX8 para revisar qué queda pendiente tras FX9."""
from docx import Document

d = Document('/home/z/my-project/download/hoja_de_ruta_mejoras_fase282_FX8.docx')
for p in d.paragraphs:
    t = p.text.strip()
    if t:
        print(t)
print('--- TABLAS:', len(d.tables))
for tb in d.tables:
    for row in tb.rows:
        print(' | '.join(c.text.strip() for c in row.cells))
