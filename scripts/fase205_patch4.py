#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""FASE 205 · parte final: Mi Perfil SOLO libre/comprado + versión 3.12.0-AVT2.
"""
import io
import shutil
import sys

RAIZ = '/home/z/my-project'
G = RAIZ + '/CrazyPP/public/game.html'
S12 = RAIZ + '/src/game/core/c12_pingponggame.js'
STATS = []


def lee(f):
    with io.open(f, 'r', encoding='utf-8') as fh:
        return fh.read()


def escribe(f, txt):
    shutil.copy(f, f + '.bak_f205')
    with io.open(f, 'w', encoding='utf-8') as fh:
        fh.write(txt)


def sustituye(nombre, ficheros, ancla, nuevo, marca, espera=1,
              obligatorio=True):
    for f in ficheros:
        txt = lee(f)
        tag = f.split('/')[-1]
        if marca in txt:
            STATS.append((nombre, tag, 'ya aplicada'))
            continue
        n = txt.count(ancla)
        if n != espera:
            STATS.append((nombre, tag,
                          'ANCLA x%d (esperaba %d)' % (n, espera)))
            if obligatorio and f == G:
                for nn, tt, ss in STATS:
                    print('  %-40s %-14s %s' % (nn, tt, ss))
                sys.exit(1)
            continue
        escribe(f, txt.replace(ancla, nuevo))
        STATS.append((nombre, tag, 'OK'))


# ── 5.1 · MI PERFIL › EDITAR: la rejilla avatar/marco muestra SÓLO lo
#          libre o comprado (el resto vive en la TIENDA)
sustituye(
    '5.1 Mi Perfil: sólo libre o comprado',
    [G, S12],
    "      const lista = tab === 'avatar' ? AVATARES : MARCOS;\n"
    "      const filasT = Math.ceil(lista.length / 3);",
    "      // FASE 205 · MI PERFIL muestra SÓLO lo libre o comprado (orden\n"
    "      // del dueño: «el resto estarán en la tienda»): los candados\n"
    "      // con precio viven ahora en la TIENDA › AVATARES / MARCOS.\n"
    "      const lista = (tab === 'avatar' ? AVATARES : MARCOS)\n"
    "        .filter((it) => this._perfilLibre(tab, it));\n"
    "      const filasT = Math.ceil(lista.length / 3);",
    "FASE 205 · MI PERFIL muestra SÓLO lo libre o comprado",
)

# ── 5.2 · versión de la FASE 205
sustituye(
    '5.2 versión 3.12.0-AVT2',
    [G],
    "  const VERSION = '3.11.0-AVT2';",
    "  // FASE 205 · LA TIENDA (encargo del dueño): cartela con el arte\n"
    "  // tienda_es/en.png compuesto (banner, monedas vivas, MÁS VENDIDOS\n"
    "  // con ítems reales — Bola Plasma y Avatar Cyber nuevos —, RECARGAR,\n"
    "  // promos del mockup y 8 categorías con máscara amarilla al apuntar\n"
    "  // y su sonidito) · Avatares/Marcos/Bolas/Halls/Superpoderes con el\n"
    "  // montaje de MI PERFIL: candado, precio ◉, sello COMPRADO y compra\n"
    "  // de dos toques (Bola Plasma 450 y Avatar Cyber 1.200 entran al\n"
    "  // catálogo; los poderes se DESBLOQUEAN de verdad al comprarlos) ·\n"
    "  // PALAS/MESAS/AVATARES 3D «Próximamente» · Mi Perfil muestra SÓLO\n"
    "  // lo libre o comprado y la galería del Arcano ídem · física c04/c05\n"
    "  // y assets intocables SIN CAMBIOS.\n"
    "  const VERSION = '3.12.0-AVT2';",
    "const VERSION = '3.12.0-AVT2';",
)

# ── 5.3 · sello estático del badge (lo sobreescribe el runtime, pero
#          que el HTML no mienta)
sustituye(
    '5.3 verBadge estático',
    [G],
    ">V3.10.0-AVT2</span>",
    ">V3.12.0-AVT2</span>",
    ">V3.12.0-AVT2</span>",
)

print('PARTE FINAL aplicada:')
for n, t, s in STATS:
    print('  %-40s %-14s %s' % (n, t, s))
