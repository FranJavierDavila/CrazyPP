#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""FASE 205 · pulido final: i18n Plasma, diseños f de los 25 avatares
(procedural cuando falta el arte b*.png) y textos-pie sin solape."""
import io
import re
import shutil
import sys

RAIZ = '/home/z/my-project'
G = RAIZ + '/CrazyPP/public/game.html'
S2 = RAIZ + '/src/game/core/c02_cfg_escena.js'
S0 = RAIZ + '/src/game/core/c00_pre_three.js'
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
            STATS.append((nombre, tag, 'ANCLA x%d' % n))
            if obligatorio and f == G:
                for nn, tt, ss in STATS:
                    print('  %-38s %-12s %s' % (nn, tt, ss))
                sys.exit(1)
            continue
        escribe(f, txt.replace(ancla, nuevo))
        STATS.append((nombre, tag, 'OK'))


# ── 6.1 · i18n: nombre de la Bola Plasma (ES y EN)
sustituye(
    '6.1 i18n bola_asp_plasma ES',
    [G, S0],
    "    tienda_ver: 'Ver en la tienda',",
    ("    tienda_ver: 'Ver en la tienda',\n"
     "    bola_asp_plasma: 'Plasma',"),
    "bola_asp_plasma: 'Plasma',",
)
# EN (segunda aparición de tienda_ver)
def aplica_en_plasma():
    for f in [G, S0]:
        txt = lee(f)
        tag = f.split('/')[-1]
        if txt.count("bola_asp_plasma: 'Plasma',") >= 2:
            STATS.append(('6.1b i18n plasma EN', tag, 'ya aplicada'))
            continue
        ids = [m.start() for m in re.finditer(r"tienda_ver: '", txt)]
        if len(ids) < 2:
            STATS.append(('6.1b i18n plasma EN', tag, 'ancla EN ausente'))
            continue
        fin = txt.find('\n', ids[1])
        txt2 = txt[:fin + 1] + "    bola_asp_plasma: 'Plasma',\n" + txt[fin + 1:]
        escribe(f, txt2)
        STATS.append(('6.1b i18n plasma EN', tag, 'OK'))


aplica_en_plasma()

# ── 6.2 · diseños procedurales de los 25 avatares (el arte b*.png del
#          dueño no está en este espacio de trabajo: sin `f`, todos los
#          bustos salen pingüino por defecto en tienda y perfil)
F_DESIGN = {
    'robot': ("robot", '#4a5872', '#ffd257'),
    'as': ("ninja", '#3b3f4f', '#e05252'),
    'promesa': ("mono", '#8a6a4a', '#ffd9a8'),
    'gafas': ("panda", '#2b3440', '#f2f6ff'),
    'visera': ("zorro", '#c96a2b', '#ffe0b8'),
    'veterano': ("leon", '#8f6a2e', '#ffd257'),
    'sonrisas': ("gato", '#5a7a8f', '#cfe6ff'),
    'hielo': ("panda", '#6fb8e8', '#eaf7ff'),
    'rosa': ("gato", '#e88ab8', '#fff0f6'),
    'clasico': ("robot", '#6a7a8a', '#d0d8e0'),
    'veloz': ("tigre", '#e8912b', '#3b2a14'),
    'tranquilo': ("panda", '#5a8f6a', '#e8fff0'),
    'jefa': ("leon", '#a84a5f', '#ffd9e0'),
    'rayo': ("tigre", '#ffd257', '#1c2b4a'),
    'foco': ("ninja", '#2b4a8f', '#8fb6ff'),
    'barba': ("zorro", '#7a5a3f', '#e8d0b0'),
    'picara': ("zorro", '#8f4a6a', '#ffd0e0'),
    'intocable': ("ninja", '#1c2b3f', '#ffd257'),
    'profe': ("panda", '#4a5a8f', '#d0e8ff'),
    'sol': ("leon", '#e8b83a', '#fff4c8'),
    'maestro': ("robot", '#8f5a2b', '#ffd9a8'),
    'novata': ("mono", '#6a8f5a', '#e0ffe8'),
    'zen': ("dragon", '#2b8f7a', '#c8ffe8'),
    'nordico': ("fantasma", '#b8c8e8', '#f2f8ff'),
    'cyber': ("astro", '#2b3f8f', '#8fd0ff'),
}


def aplica_f_avatares():
    for f in [G, S2]:
        txt = lee(f)
        tag = f.split('/')[-1]
        if "FASE 205 · diseños f de los bustos" in txt:
            STATS.append(('6.2 f de avatares', tag, 'ya aplicada'))
            continue
        hechos = 0
        for aid, (tipo, c1, c2) in F_DESIGN.items():
            pat = re.compile(
                r"(\{ id: '" + aid + r"',[^{}]*?img: 'b\d+\.png' \})")
            m = pat.search(txt)
            if not m:
                STATS.append(('6.2 f de avatares', tag,
                              'avatar ausente: ' + aid))
                continue
            nuevo = m.group(1)[:-1] + (
                ", f: { tipo: '%s', c1: '%s', c2: '%s' } }" % (tipo, c1, c2))
            txt = txt[:m.start()] + nuevo + txt[m.end():]
            hechos += 1
        escribe(f, txt)
        STATS.append(('6.2 f de avatares (%d)' % hechos, tag, 'OK'))


aplica_f_avatares()

# ── 6.3 · el pie de las rejillas no pisa el hint de la concha (1348)
sustituye(
    '6.3 pie poderes sin solape',
    [G, S12],
    "c.fillText(T('shop_hint'), x0, Math.min(y0 + 3 * 330 + 40, 1356));",
    "c.fillText(T('shop_hint'), x0, Math.min(y0 + 3 * 330 + 12, 1322));",
    "y0 + 3 * 330 + 12, 1322",
)
sustituye(
    '6.3b pie halls sin solape',
    [G, S12],
    "c.fillText(T('shop_hint'), x0, 1330);",
    "c.fillText(T('shop_hint'), x0, 1318);",
    "T('shop_hint'), x0, 1318",
)

print('PARTE PULIDO aplicada:')
for n, t, s in STATS:
    print('  %-38s %-12s %s' % (n, t, s))
