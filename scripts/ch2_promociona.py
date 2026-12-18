#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
ch2_promociona.py — CH2 (v3.15.1-CH2) · Giro de producción de CH2_TUNE.

Toma el prototipo VALIDADO de la auditoría post-CH1
(scripts/ch2_proto/physics_engine_ch2.js · WORKLOG §181) y lo promueve al
motor de verdad del árbol (src/game/modules/physics_engine.js + espejo
CrazyPP/public/modules/physics_engine.js — public/ es symlink del mismo
fichero) con EXACTAMENTE tres clases de cambio sobre el prototipo:

  1. Cabecera del módulo: CH2 deja de ser «PROTO … NO es el módulo del
     árbol» y pasa a describirse como promoción a producción.
  2. Bloque de la palanca: default de fábrica enabled = 1 (producción),
     documentando el kill-switch EN CALIENTE (window.__ppCH2TUNE.enabled
     = 0 sin rebuild).
  3. CH2_TUNE.enabled: 0 → 1.

El CÓDIGO EJECUTABLE de los caminos ON/OFF queda INTACTO byte a byte
respecto del prototipo validado (equivalencia adversarial 10/10 y goldens
del árbol en ambas posiciones: WORKLOG §181.4/§181.5).

Uso: python3 scripts/ch2_promociona.py
"""
import os
import shutil
import hashlib
import sys

RAIZ = os.environ.get('CPP_RAIZ') or '/home/z/my-project'
PROTO = os.path.join(RAIZ, 'scripts', 'ch2_proto', 'physics_engine_ch2.js')
SRC = os.path.join(RAIZ, 'src', 'game', 'modules', 'physics_engine.js')
ESPEJO = os.path.join(RAIZ, 'CrazyPP', 'public', 'modules', 'physics_engine.js')

text = open(PROTO, encoding='utf-8').read()

CAMBIOS = [
    # (1) cabecera del módulo · CH2 pasa a producción
    (" * · CH2 (PROTO de auditoría post-CH1 · NO es el módulo del árbol) ·\n"
     " *   optimizaciones de camino caliente de bajo riesgo tras la palanca\n"
     " *   CH2_TUNE (default 0 = camino legado BYTE A BYTE):",
     " * · CH2 (v3.15.1-CH2) · PROMOCIÓN A PRODUCCIÓN de las optimizaciones\n"
     " *   de camino caliente auditadas post-CH1 · palanca CH2_TUNE\n"
     " *   (default de fábrica 1; 0 en vivo = camino legado BYTE A BYTE):"),

    # (2) cabecera · nota de linaje de la auditoría
    (" *   El prototipo vive en scripts/ch2_proto/ y los arneses gemelos (c04_ch2\n"
     " *   /c05_ch2) validan contra LOS MISMOS goldens del árbol.",
     " *   Auditado en scripts/ch2_proto/ (gemelos c04_ch2/c05_ch2 contra LOS\n"
     " *   MISMOS goldens del árbol); equivalencia adversarial 10/10 y bench\n"
     " *   A/B pareado en WORKLOG §181. Kill-switch EN VIVO (sin rebuild):\n"
     " *   window.__ppCH2TUNE.enabled = 0 restaura el camino legado al bit."),

    # (3) bloque de la palanca · encabezado
    (" *  CH2 (PROTO post-CH1) · PALANCA DEL CAMINO CALIENTE · default 0\n"
     " *  ---------------------------------------------------------------------\n"
     " *  Kill-switch del encargo de auditoría: enabled = 0 ejecuta el camino\n"
     " *  legado BYTE A BYTE (todos los goldens de árbol aplican sin tocar\n"
     " *  nada); enabled = 1 activa:",
     " *  CH2 (v3.15.1-CH2) · PALANCA DEL CAMINO CALIENTE · PRODUCCIÓN: 1\n"
     " *  ---------------------------------------------------------------------\n"
     " *  Giro a producción del encargo de auditoría (WORKLOG §181/§182):\n"
     " *  enabled = 1 (default SHIPPED) activa las optimizaciones y\n"
     " *  enabled = 0 EN CALIENTE — window.__ppCH2TUNE.enabled = 0, sin\n"
     " *  rebuild — restaura el camino legado BYTE A BYTE (equivalencia\n"
     " *  adversarial 10/10 al bit contra los goldens del árbol):"),

    # (4) el default de la palanca: 0 → 1
    ("  enabled: 0,             // 0 = camino legado byte a byte · 1 = optimizaciones",
     "  enabled: 1,             // PRODUCCIÓN · 0 en vivo = camino legado byte a byte"),
]

for viejo, nuevo in CAMBIOS:
    n = text.count(viejo)
    if n != 1:
        sys.exit(f'✗ ancla esperada ×1, encontrada ×{n}: {viejo[:60]!r}…')
    text = text.replace(viejo, nuevo)

if '  enabled: 1,' not in text or '  enabled: 0,' in text:
    sys.exit('✗ la palanca no quedó en enabled: 1 (o quedó un enabled: 0)')

sha = lambda p: hashlib.sha256(open(p, 'rb').read()).hexdigest()
antes = sha(PROTO)

open(SRC, 'w', encoding='utf-8', newline='').write(text)
shutil.copyfile(SRC, ESPEJO)
os.chmod(SRC, 0o755)
os.chmod(ESPEJO, 0o664)

print(f'· prototipo fuente : {antes[:16]}…')
print(f'· motor promovido  : {sha(SRC)[:16]}… ({os.path.getsize(SRC):,} B)')
print(f'· espejo CrazyPP   : {sha(ESPEJO)[:16]}…')
print('✓ promoción escrita (código ON/OFF intacto respecto del prototipo validado)')
