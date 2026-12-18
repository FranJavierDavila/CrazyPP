#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
ch2_gemelos_promo.py — Gemelos del árbol PROMOVIDO (v3.15.1-CH2).

Crea en scripts/ch2_proto/ los wrappers y arneses gemelos *_promo que
corren contra EL MOTOR PROMOVIDO A PRODUCCIÓN
(src/game/modules/physics_engine.js · CH2_TUNE.enabled = 1 de fábrica)
y comparan contra LOS MISMOS goldens del árbol (scripts/fisica_golden*.json).

  c04_promo.mjs / c05_promo.mjs          → wrappers (gancho CH2_OFF=1 para
                                           el kill-switch en caliente).
  test_fisica_promo.mjs                  → c04 goldens (12) sobre el motor.
  test_fisica_c05_promo.mjs              → c05 goldens (22) sobre el motor.
  test_rest_fisica_promo.mjs             → REST_FISICA (8) sobre el motor.
  test_mod90_bloque_b_promo.mjs          → ITTF MOD90 B (8) sobre el motor.
  equivalencia_promo.mjs                 → adversarial ON(default) vs OFF
                                           en vivo sobre EL MISMO fichero.
  probe_ch1_promo.mjs / probe_fis7_promo.mjs → capas CH1/FIS7 intactas.
"""
import os
import sys

RAIZ = os.environ.get('CPP_RAIZ') or '/home/z/my-project'
P = os.path.join(RAIZ, 'scripts', 'ch2_proto')
ENGINE = '../../src/game/modules/physics_engine.js'

os.chdir(P)

def lee(f):
    return open(f, encoding='utf-8').read()

def escribe(f, t):
    open(f, 'w', encoding='utf-8', newline='').write(t)
    print(f'  ✓ {f}')

# ── wrappers c04/c05 promo ────────────────────────────────────────────
c4 = lee('c04_ch2.mjs')
c4 = c4.replace("c04_ch2 (WRAPPER MOD90 · solo-Node · PROTO CH2)",
                "c04_promo (WRAPPER MOD90 · solo-Node · MOTOR PROMOVIDO v3.15.1-CH2)")
c4 = c4.replace(" * Gemelo del wrapper c04 real pero enchufado al PROTOTIPO\n"
                " * scripts/ch2_proto/physics_engine_ch2.js (copia del motor 3.15.0-CH1 con\n"
                " * las optimizaciones de camino caliente tras palanca CH2_TUNE, default 0).\n"
                " * Existe SOLO para los arneses del encargo de auditoría/benchmark: los\n"
                " * goldens corren contra ESTE wrapper y comparan contra LOS MISMOS JSON\n"
                " * de golden del árbol (scripts/fisica_golden*.json) — el veredicto\n"
                " * byte-exacto se emite sobre el prototipo, sin tocar el árbol real.",
                " * Gemelo del wrapper c04 real pero enchufado AL MOTOR PROMOVIDO\n"
                " * src/game/modules/physics_engine.js (v3.15.1-CH2, CH2_TUNE.enabled = 1\n"
                " * de fábrica). Los goldens corren contra ESTE wrapper y comparan contra\n"
                " * LOS MISMOS JSON del árbol (scripts/fisica_golden*.json): el veredicto\n"
                " * byte-exacto se emite SOBRE EL ARTÍCULO DE PRODUCCIÓN.\n"
                " * Kill-switch en caliente: CH2_OFF=1 pone enabled = 0 EN VIVO (sin\n"
                " * rebuild) y los mismos goldens deben seguir clavados.")
c4 = c4.replace("import { initPhysicsEngine, CH2_TUNE } from './physics_engine_ch2.js';",
                f"import {{ initPhysicsEngine, CH2_TUNE }} from '{ENGINE}';")
c4 = c4.replace("// CH2 · gancho SOLO de arneses: CH2_ON=1 enciende la palanca del prototipo\n"
                "// para los goldens/equivalencia con optimizaciones activas (el árbol real\n"
                "// nunca lee esta variable).\n"
                "if (typeof process !== 'undefined' && process.env && process.env.CH2_ON === '1') CH2_TUNE.enabled = 1;",
                "// CH2 · gancho SOLO de arneses: CH2_OFF=1 apaga la palanca EN VIVO\n"
                "// (kill-switch sin rebuild) para verificar que los goldens del árbol\n"
                "// se mantienen byte a byte también con el camino legado.\n"
                "if (typeof process !== 'undefined' && process.env && process.env.CH2_OFF === '1') CH2_TUNE.enabled = 0;")
c4 = c4.replace("export * from './physics_engine_ch2.js';",
                f"export * from '{ENGINE}';")
escribe('c04_promo.mjs', c4)

c5 = lee('c05_ch2.mjs')
c5 = c5.replace(" * diferiría) pero enchufado al PROTOTIPO physics_engine_ch2.js.",
                " * diferiría) pero enchufado AL MOTOR PROMOVIDO v3.15.1-CH2 (ver c04_promo).")
c5 = c5.replace("import { initPhysicsEngine, CH2_TUNE } from './physics_engine_ch2.js';",
                f"import {{ initPhysicsEngine, CH2_TUNE }} from '{ENGINE}';")
c5 = c5.replace("// CH2 · gancho SOLO de arneses (ver c04_ch2.mjs).\n"
                "if (typeof process !== 'undefined' && process.env && process.env.CH2_ON === '1') CH2_TUNE.enabled = 1;",
                "// CH2 · gancho SOLO de arneses (ver c04_promo.mjs): CH2_OFF=1 = kill-switch.\n"
                "if (typeof process !== 'undefined' && process.env && process.env.CH2_OFF === '1') CH2_TUNE.enabled = 0;")
c5 = c5.replace("export * from './physics_engine_ch2.js';",
                f"export * from '{ENGINE}';")
escribe('c05_promo.mjs', c5)

# ── runners gemelos: una sola línea de import cambia ──────────────────
SWAPS = [
    ('test_fisica_ch2.mjs', 'test_fisica_promo.mjs',
     [("./c04_ch2.mjs", "./c04_promo.mjs")]),
    ('test_fisica_c05_ch2.mjs', 'test_fisica_c05_promo.mjs',
     [("./c05_ch2.mjs", "./c05_promo.mjs")]),
    ('test_rest_fisica_ch2.mjs', 'test_rest_fisica_promo.mjs',
     [("./c05_ch2.mjs", "./c05_promo.mjs")]),
    ('test_mod90_bloque_b_ch2.mjs', 'test_mod90_bloque_b_promo.mjs',
     [("./c05_ch2.mjs", "./c05_promo.mjs")]),
    ('equivalencia_ch2.mjs', 'equivalencia_promo.mjs',
     [("./physics_engine_ch2.js", ENGINE)]),
    ('probe_ch1_ch2.mjs', 'probe_ch1_promo.mjs',
     [("./physics_engine_ch2.js", ENGINE)]),
    ('probe_fis7_ch2.mjs', 'probe_fis7_promo.mjs',
     [("./physics_engine_ch2.js", ENGINE)]),
]
for origen, destino, swaps in SWAPS:
    t = lee(origen)
    for a, b in swaps:
        n = t.count(a)
        if n < 1:
            sys.exit(f'✗ {origen}: no encuentro el import {a!r}')
        t = t.replace(a, b)
    escribe(destino, t)

print('✓ gemelos promo creados (mismo código que los gemelos del proto, otro motor)')
