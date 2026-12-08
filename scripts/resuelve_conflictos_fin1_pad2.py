#!/usr/bin/env python3
"""Resuelve los bloques de conflicto del rebase FIN1↔PAD2 por modo:
   theirs = conserva HEAD (línea remota PAD2) · ours = conserva el bloque
   de FIN1 · union = conserva ambos lados (solo quita marcadores)."""
import sys, re

MARK = re.compile(r'^<{7} [^\n]*\n(.*?)^={7}\n(.*?)^>{7} [^\n]*\n', re.S | re.M)

def resuelve(path, modo):
    t = open(path, encoding='utf-8').read()
    def rep(m):
        head, ours = m.group(1), m.group(2)
        if modo == 'theirs':
            return head
        if modo == 'ours':
            return ours
        return head + ours          # union
    t2, n = MARK.subn(rep, t)
    open(path, 'w', encoding='utf-8').write(t2)
    print(f'{path}: {n} bloque(s) {modo}')

for path, modo in [('src/game/03_body.html', 'theirs'),
                   ('src/game/core/c06_logros_stats_ia_rival.js', 'ours'),
                   ('worklog.md', 'union')]:
    resuelve(path, modo)
