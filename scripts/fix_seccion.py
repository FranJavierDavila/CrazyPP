# -*- coding: utf-8 -*-
"""Convierte los story.extend([H(...), pN]) a seccion(story, ...) y
repara la línea multilínea del capítulo 5."""
RUTA = "/home/z/my-project/scripts/gen_informe_auditoria.py"
with open(RUTA, encoding="utf-8") as f:
    txt = f.read()

pares = [
    ('story.extend([H("Resumen ejecutivo y veredicto", 0), p1])',
     'seccion(story, "Resumen ejecutivo y veredicto", p1)'),
    ('story.extend([H("Alcance y método de auditoría", 0), p2])',
     'seccion(story, "Alcance y método de auditoría", p2)'),
    ('story.extend([H("La capa de datos: lo que sí es data-driven", 0), p3])',
     'seccion(story, "La capa de datos: lo que sí es data-driven", p3)'),
    ('story.extend([H("Lo que sigue hardcodeado, área por área", 0), p4])',
     'seccion(story, "Lo que sigue hardcodeado, área por área", p4)'),
    ('story.extend([H("Evaluación global y hoja de ruta", 0), p6])',
     'seccion(story, "Evaluación global y hoja de ruta", p6)'),
    ('story.extend([H("Anexo: verificación numérica reproducible", 0), pax])',
     'seccion(story, "Anexo: verificación numérica reproducible", pax)'),
    ('seccion(story, "Duplicados peligrosos: el mismo parámetro, dos veces",\n'
     '              p5])',
     'seccion(story, "Duplicados peligrosos: el mismo parámetro, dos veces", '
     'p5)'),
]
for viejo, nuevo in pares:
    if viejo in txt:
        txt = txt.replace(viejo, nuevo)
        print("convertido:", nuevo[:60])
    else:
        print("NO encontrado:", viejo[:60])

with open(RUTA, "w", encoding="utf-8") as f:
    f.write(txt)
print("listo")
