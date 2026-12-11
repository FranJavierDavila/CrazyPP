#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""AUDIT8 · bump SIN hub (replica el procedimiento del sello AUDIT7: el hub
/descargas sigue anclado a los ZIPs del último RELEASE real y no se toca —
qa_version exige su auto-coherencia, no la versión en desarrollo).
Parchea: c00 (const VERSION) · 03_body (#verBadge) · sw.js (CACHE) ·
VERSION.json (versión/fase/faseNombre/hub/fecha/tamaño/golden) ·
GOLDEN_SHA256.txt (sha256 del game.html YA construido)."""
import hashlib
import json
import re
import sys
from pathlib import Path

RAIZ = Path('/home/z/audit8-work')
SRC = RAIZ / 'src' / 'game'
NUEVA = '3.11.61-AUDIT8'
ANTERIOR = '3.11.60-AUDIT7'
FASE = 270
FASE_NOMBRE = ('AUDIT8 · reloj NUNCA desaparece (renderOrder panel 10 / '
               'reloj-mensaje 11 + tick 1 Hz ANTES de la puerta del panel) + '
               'mensaje dedicado del marcador (canvas 1504x128 — el panel '
               '2048x512 deja de repintar y re-subir ~4 MB con cada aviso)')
# AUDIT8 no genera ZIPs nuevos: el hub /descargas sigue anclado al último
# release real (v31159-audit6, procedimiento AUDIT7) y el campo hub de
# VERSION.json vuelve a la coherencia FASE 144 (el sello que la página
# anuncia de verdad, ≥3 menciones).
HUB_NUEVO = 'v31159-audit6'

def main():
    # 1 · golden del game.html YA reconstruido
    game = RAIZ / 'public' / 'game.html'
    sha = hashlib.sha256(game.read_bytes()).hexdigest()
    tam = game.stat().st_size

    # 2 · c00 (idempotente: ya puede estar sellado si un intento previo
    # falló a mitad — los pasos 3+ se re-ejecutan sin duplicar sellos)
    p = SRC / 'core' / 'c00_pre_three.js'
    t = p.read_text(encoding='utf-8')
    n_antes = t.count(f"const VERSION = '{ANTERIOR}'")
    n_nuevos = t.count(f"const VERSION = '{NUEVA}'")
    assert n_antes + n_nuevos == 1, f'c00: sellos inesperados ({n_antes}+{n_nuevos})'
    if n_antes == 1:
        p.write_text(t.replace(f"const VERSION = '{ANTERIOR}'",
                               f"const VERSION = '{NUEVA}'"), encoding='utf-8')

    # 3 · badge (el texto lleva prefijo V: >V3.11.61-AUDIT8</span>)
    p = SRC / '03_body.html'
    t = p.read_text(encoding='utf-8')
    n_antes = t.count(f'>V{ANTERIOR}</span>')
    n_nuevos = t.count(f'>V{NUEVA}</span>')
    assert n_antes + n_nuevos == 1, f'badge: sellos inesperados ({n_antes}+{n_nuevos})'
    if n_antes == 1:
        p.write_text(t.replace(f'>V{ANTERIOR}</span>', f'>V{NUEVA}</span>'),
                     encoding='utf-8')

    # 4 · sw.js (idempotente · el CACHE también lleva prefijo v)
    p = RAIZ / 'public' / 'sw.js'
    t = p.read_text(encoding='utf-8')
    n_antes = t.count(f"const CACHE = 'crazypp-v{ANTERIOR}'")
    n_nuevos = t.count(f"const CACHE = 'crazypp-v{NUEVA}'")
    assert n_antes + n_nuevos == 1, f'sw: sellos inesperados ({n_antes}+{n_nuevos})'
    if n_antes == 1:
        p.write_text(t.replace(f"const CACHE = 'crazypp-v{ANTERIOR}'",
                               f"const CACHE = 'crazypp-v{NUEVA}'"),
                     encoding='utf-8')

    # 5 · VERSION.json
    p = SRC / 'VERSION.json'
    v = json.loads(p.read_text(encoding='utf-8'))
    v['version'] = NUEVA
    v['fase'] = FASE
    v['faseNombre'] = FASE_NOMBRE
    v['fecha'] = '2026-12-12'
    v['hub'] = HUB_NUEVO
    v['tamano'] = tam
    v['golden'] = sha
    v['nota'] = ('AUDIT8 sobre AUDIT7 · el juego cambia SOLO en el marcador: '
                 '(1) el temporizador dedicado deja de desaparecer — dos '
                 'causas raíz: three ordena transparentes por la profundidad '
                 'del ORIGEN (el reloj, a +13,1 cm del centro del panel y '
                 'solo 3 mm al frente, se quedaba DETRÁS del panel opaco '
                 'desde el lado izquierdo del tablero → tapado) y el tick '
                 '1 Hz había quedado DETRÁS de la puerta del panel (entre '
                 'punto y mensaje se congelaba); cura: renderOrder explícito '
                 '(panel 10 · reloj/mensaje 11) + ticks antes de la puerta. '
                 '(2) MENSAJE DEDICADO pedido por el dueño: la banda de malla '
                 'deja el canvas 2048x512 y vive en canvas propio 1504x128 '
                 'con la misma tipografía/ténca/color/baseline — cada aviso '
                 'pasa de re-subir ~4,2 MB del panel entero a ~0,73 MB, y el '
                 'panel grande solo repinta ya con punto/saque/set/nombre/'
                 'ping de decena · restos: hub sigue anclado a los ZIPs del '
                 'último release real (procedimiento AUDIT7)')
    p.write_text(json.dumps(v, indent=2, ensure_ascii=False) + '\n',
                 encoding='utf-8')

    # 6 · GOLDEN
    p = SRC / 'GOLDEN_SHA256.txt'
    p.write_text(
        f'# SHA256 del game.html que produjo esta división ({NUEVA}, fase '
        f'{FASE} · {FASE_NOMBRE}; sello actualizado\n'
        f'# por procedimiento bump sin hub (hub anclado al último release '
        f'real, procedimiento AUDIT7) desde {ANTERIOR})\n'
        f'{sha}\n', encoding='utf-8')

    print(f'✓ sellos → {NUEVA} · game {tam:,} B · golden {sha[:16]}…')

if __name__ == '__main__':
    sys.exit(main())
