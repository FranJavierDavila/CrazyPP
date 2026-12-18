#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Merge portada + cuerpo -> PDF final en download/ (normalizado a A4)."""
from pypdf import PdfReader, PdfWriter

A4_W, A4_H = 595.28, 841.89
SRC = '/home/z/my-project/scripts/doc_sonido'
DST = '/home/z/my-project/download/CrazyPP_Especificaciones_Sistema_Sonido_v3.11.82-SON5.pdf'


def normalize(page):
    box = page.mediabox
    w, h = float(box.width), float(box.height)
    if abs(w - A4_W) > 0.1 or abs(h - A4_H) > 0.1:
        page.scale_to(A4_W, A4_H)
    return page


writer = PdfWriter()
writer.add_page(normalize(PdfReader(f'{SRC}/portada_sonido.pdf').pages[0]))
for p in PdfReader(f'{SRC}/cuerpo_sonido.pdf').pages:
    writer.add_page(normalize(p))
writer.add_metadata({
    '/Title': 'CrazyPP - Especificaciones del Sistema de Sonido v3.11.82-SON5',
    '/Author': 'Z.ai',
    '/Creator': 'Z.ai',
    '/Subject': 'Especificaciones del motor de audio y ajustes del jugador - '
                'CrazyPP v3.11.82-SON5 (fase 294d)',
})
with open(DST, 'wb') as f:
    writer.write(f)
print('PDF final OK ->', DST, len(writer.pages), 'paginas')
