#!/usr/bin/env python3
"""MJ1c · aplica la GEOMETRÍA (c02: panelas del arco + paneles del hub) y
las CLAVES i18n (c00: mj_modo_norm / mj_modo_duel ES+EN) perdidas/restauradas.
Cada sustitución exige coincidencia EXACTA y ÚNICA; si no, aborta sin escribir."""
from pathlib import Path

RAIZ = Path('/home/z/my-project')

C02 = RAIZ / 'src/game/core/c02_cfg_escena.js'
C00 = RAIZ / 'src/game/core/c00_pre_three.js'

SUST_C02 = [
    # panelas del arco: C 1472→1800, L/R 1112→948 (centro C queda en 1848)
    ("      { id: 'L', x: 0, w: 1112, altoM: 1.20, dist: 2.00 },\n"
     "      { id: 'C', x: 1112, w: 1472, altoM: 1.20, dist: 2.00 },\n"
     "      { id: 'R', x: 2584, w: 1112, altoM: 1.20, dist: 2.00 },",
     "      { id: 'L', x: 0, w: 948, altoM: 1.20, dist: 2.00 },\n"
     "      { id: 'C', x: 948, w: 1800, altoM: 1.20, dist: 2.00 },\n"
     "      { id: 'R', x: 2748, w: 948, altoM: 1.20, dist: 2.00 },"),
    # paneles del hub re-derivados para las nuevas anchuras
    ("    { id: 'compite', tituloKey: 'vest_compite', x: 40, y: 250, w: 1032, h: 1100,",
     "    { id: 'compite', tituloKey: 'vest_compite', x: 40, y: 250, w: 848, h: 1100,"),
    ("    { id: 'jugar', tituloKey: 'vest_jugar', x: 1152, y: 250, w: 1392, h: 1100,",
     "    { id: 'jugar', tituloKey: 'vest_jugar', x: 1008, y: 250, w: 1680, h: 1100,"),
    ("    { id: 'casa', tituloKey: 'vest_casa', x: 2624, y: 250, w: 1032, h: 1100,",
     "    { id: 'casa', tituloKey: 'vest_casa', x: 2788, y: 250, w: 848, h: 1100,"),
]

SUST_C00 = [
    # ES: claves del mockup (estado de sala de las tarjetas)
    ("    mj_online_n: '{n} en línea',\n    mj_col_elo: 'ELO',",
     "    mj_online_n: '{n} en línea',\n    mj_modo_norm: 'NORMAL',\n"
     "    mj_modo_duel: 'DUELOS',\n    mj_col_elo: 'ELO',"),
    # EN
    ("    mj_online_n: '{n} online',\n    mj_col_elo: 'ELO',",
     "    mj_online_n: '{n} online',\n    mj_modo_norm: 'NORMAL',\n"
     "    mj_modo_duel: 'DUELS',\n    mj_col_elo: 'ELO',"),
]

def aplica(ruta, susts, etiqueta):
    txt = ruta.read_text(encoding='utf-8')
    for viejo, nuevo in susts:
        n = txt.count(viejo)
        if n != 1:
            raise SystemExit(f'ABORTA {etiqueta}: patrón hallado {n} veces '
                             f'(esperaba 1): {viejo[:60]!r}…')
        txt = txt.replace(viejo, nuevo, 1)
    ruta.write_text(txt, encoding='utf-8')
    print(f'✓ {etiqueta}: {len(susts)} sustituciones aplicadas')

aplica(C02, SUST_C02, 'c02 (arco + hub)')
aplica(C00, SUST_C00, 'c00 (i18n ES+EN)')
print('geometría e i18n listas')
