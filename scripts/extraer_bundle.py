#!/usr/bin/env python3
"""Extrae los bloques <script> inline del game.html de INT7 a archivos .js planos
para que los agentes de auditoría puedan analizarlos con grep/Read sin pelearse
con líneas de 59KB."""
import re, os

SRC = "/home/z/my-project/int7-audit/game_int7.html"
OUT = "/home/z/my-project/int7-audit"

html = open(SRC, encoding="utf-8", errors="replace").read()
print(f"HTML total: {len(html)} bytes")

# Buscar bloques <script ...>...</script>
blocks = []
for m in re.finditer(r'<script([^>]*)>', html):
    attrs = m.group(1)
    start = m.end()
    end = html.find('</script>', start)
    if end == -1:
        continue
    body = html[start:end]
    if len(body) > 500:  # solo bloques grandes (JS real)
        blocks.append((m.start(), attrs.strip(), body))

print(f"Bloques <script> grandes: {len(blocks)}")
for i, (pos, attrs, body) in enumerate(blocks):
    # dividir el cuerpo en líneas de ~5000 chars para navegación cómoda
    chunk = body.replace('\r', '')
    # envolver: insertar saltos cada 4000 chars SOLO si la línea es gigante
    lines = chunk.split('\n')
    if max((len(l) for l in lines), default=0) > 4000:
        wrapped = []
        for l in lines:
            while len(l) > 4000:
                wrapped.append(l[:4000])
                l = l[4000:]
            wrapped.append(l)
        chunk = '\n'.join(wrapped)
        note = " (envuelto a 4000 chars/línea)"
    else:
        note = ""
    fn = os.path.join(OUT, f"script_{i:02d}.js")
    with open(fn, 'w', encoding='utf-8') as f:
        f.write(chunk)
    print(f"  script_{i:02d}.js  offset_html={pos}  attrs={attrs[:80]!r}  bytes={len(body)}{note}")

# Guardar un índice byte-offset -> contenido para mapear hallazgos al HTML original
with open(os.path.join(OUT, "INDICE.txt"), 'w') as f:
    f.write(f"Fuente: {SRC} ({len(html)} bytes)\n")
    for i, (pos, attrs, body) in enumerate(blocks):
        f.write(f"script_{i:02d}.js -> offset HTML {pos}, {len(body)} bytes, attrs: {attrs[:120]}\n")
print("INDICE.txt escrito")
