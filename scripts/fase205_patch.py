#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""FASE 205 · LA TIENDA — parche del juego.

Aplica las ediciones de la FASE 205 a public/game.html (el artefacto vivo)
y, cuando el ancla existe también en src/game/core/, mantiene el ESPEJO
(c02/c12/c00) para el futuro ensamblador. Idempotente: cada edición busca
su marca FASE 205 y se salta si ya está aplicada. Verifica cada ancla
(exactamente una vez) y reporta el estado por edición y por fichero.
"""
import io
import re
import shutil
import sys

RAIZ = '/home/z/my-project'
G = RAIZ + '/CrazyPP/public/game.html'
S2 = RAIZ + '/src/game/core/c02_cfg_escena.js'
S12 = RAIZ + '/src/game/core/c12_pingponggame.js'
S0 = RAIZ + '/src/game/core/c00_pre_three.js'

STATS = []


def lee(f):
    with io.open(f, 'r', encoding='utf-8') as fh:
        return fh.read()


def escribe(f, txt):
    shutil.copy(f, f + '.bak_f205')
    with io.open(f, 'w', encoding='utf-8') as fh:
        fh.write(txt)


def aplica(nombre, ficheros, ancla, nuevo, marca, modo='despues',
           obligatorio=True):
    """Inserta `nuevo` junto a `ancla`. modo: 'despues'|'antes'|'sustituye'.
    `marca` es el identificador FASE 205 que hace la edición idempotente."""
    for f in ficheros:
        txt = lee(f)
        tag = f.split('/')[-1]
        if marca in txt:
            STATS.append((nombre, tag, 'ya aplicada'))
            continue
        n = txt.count(ancla)
        if n != 1:
            STATS.append((nombre, tag,
                          'ANCLA %s (%d)' % ('NO única' if n else 'ausente', n)))
            if obligatorio and f == G:
                STATS.append((nombre, tag, 'FATAL en game.html'))
                sys.exit(1)
            continue
        if modo == 'despues':
            txt2 = txt.replace(ancla, ancla + nuevo, 1)
        elif modo == 'antes':
            txt2 = txt.replace(ancla, nuevo + ancla, 1)
        else:
            txt2 = txt.replace(ancla, nuevo, 1)
        escribe(f, txt2)
        STATS.append((nombre, tag, 'OK'))


# =====================================================================
# 1 · c02 — DATOS Y CONFIGURACIÓN
# =====================================================================

aplica(
    '1.1 ICONOS_MENUS: tienda',
    [G, S2],
    "    desafio: { src: 'assets/externos/icono_desafio.png', escala: 1.0 },",
    "\n    // FASE 205 · LA TIENDA (menú principal → shop.png del dueño)\n"
    "    tienda: { src: 'assets/externos/shop.png', escala: 1.0 },",
    "FASE 205 · LA TIENDA (menú principal",
)

aplica(
    '1.2 paneles casa: tarjeta tienda',
    [G, S2],
    "        { id: 'page:hallpick', icono: 'vestibulo', etiquetaKey: 'hall_pick_btn',",
    "        // FASE 205 · LA TIENDA: entrada del menú principal (shop.png)\n"
    "        { id: 'page:tienda', icono: 'tienda', etiquetaKey: 'tienda_t',\n"
    "          gradiente: ['#ffca1e', '#d88c00'] },\n",
    "id: 'page:tienda', icono: 'tienda'",
    modo='antes',
)

aplica(
    '1.3 lados de sección (tienda + categorías)',
    [G, S2],
    "    finpartido: ['L', 'C', 'R'],\n  },",
    "\n    // FASE 205 · LA TIENDA: cartela en pieza dedicada; categorías en C\n"
    "    tienda: ['C'],\n"
    "    tiendav: ['C'], tiendama: ['C'], tiendabo: ['C'],\n"
    "    tiendapa: ['C'], tiendaha: ['C'], tiendame: ['C'],\n"
    "    tiendaav3: ['C'], tiendapo: ['C'], tiendarec: ['C'],\n  },",
    "FASE 205 · LA TIENDA: cartela en pieza dedicada",
)

aplica(
    '1.4 shell de sección (títulos y volver)',
    [G, S2],
    ("    carreradiv: { tituloKey: '', icono: 'carrera', volver: 'carrera:abre',\n"
     "      dinamico: 'carreradiv' },\n  },"),
    ("    // FASE 205 · LA TIENDA: la cartela usa su arte (sin shell) pero\n"
     "    // el fallback legado y las categorías necesitan concha propia.\n"
     "    tienda: { tituloKey: 'tienda_t', icono: 'tienda', volver: 'page:main' },\n"
     "    tiendav: { tituloKey: 'tienda_av_t', icono: 'usuario', volver: 'page:tienda' },\n"
     "    tiendama: { tituloKey: 'tienda_ma_t', icono: 'ojo', volver: 'page:tienda' },\n"
     "    tiendabo: { tituloKey: 'tienda_bo_t', icono: 'partido', volver: 'page:tienda' },\n"
     "    tiendapa: { tituloKey: 'tienda_pa_t', icono: 'partido', volver: 'page:tienda' },\n"
     "    tiendaha: { tituloKey: 'tienda_ha_t', icono: 'vestibulo', volver: 'page:tienda' },\n"
     "    tiendame: { tituloKey: 'tienda_me_t', icono: 'mesa', volver: 'page:tienda' },\n"
     "    tiendaav3: { tituloKey: 'tienda_av3_t', icono: 'usuario', volver: 'page:tienda' },\n"
     "    tiendapo: { tituloKey: 'tienda_po_t', icono: 'arcano', volver: 'page:tienda' },\n"
     "    tiendarec: { tituloKey: 'tienda_rec_t', icono: 'plus', volver: 'page:tienda' },\n"
     "  },"),
    "tienda: { tituloKey: 'tienda_t', icono: 'tienda'",
)

aplica(
    '1.5 AVATARES: Cyber (más vendido del mockup)',
    [G, S2],
    ("  { id: 'nordico', es: 'Nórdico', en: 'Norse', coste: 2000, lock: null, img: 'b23.png' },\n];"),
    ("  { id: 'nordico', es: 'Nórdico', en: 'Norse', coste: 2000, lock: null, img: 'b23.png' },\n"
     "  // FASE 205 · AVATAR CYBER — el «más vendido» del mockup de la TIENDA\n"
     "  // (1.200 monedas, sin candado: se compra y se equipa como el resto).\n"
     "  { id: 'cyber', es: 'Cyber', en: 'Cyber', coste: 1200, lock: null, img: 'b24.png' },\n];"),
    "id: 'cyber', es: 'Cyber'",
)

aplica(
    '1.6 BOLA_ASPECTOS: Plasma + precios de poderes',
    [G, S2],
    ("  { id: 'saturno', lock: 'wins10', coste: 500, nameKey: 'bola_asp_saturno', tex: 'saturno',\n"
     "    color: 0xffffff, rough: 0.45, metal: 0.0, emis: 0x554a30, emisInt: 0.3,\n"
     "    trail: [0.9, 0.78, 0.5], ring: true },\n];"),
    ("  { id: 'saturno', lock: 'wins10', coste: 500, nameKey: 'bola_asp_saturno', tex: 'saturno',\n"
     "    color: 0xffffff, rough: 0.45, metal: 0.0, emis: 0x554a30, emisInt: 0.3,\n"
     "    trail: [0.9, 0.78, 0.5], ring: true },\n"
     "  // FASE 205 · BOLA PLASMA — la «Bola Plasma 450» del mockup de la\n"
     "  // TIENDA (reutiliza la textura neón con tinte violeta: cero nueva\n"
     "  // textura, misma maquinaria r21 de _bolaTinte).\n"
     "  { id: 'plasma', lock: null, coste: 450, nameKey: 'bola_asp_plasma', tex: 'neon',\n"
     "    color: 0xb44dff, rough: 0.2, metal: 0.1, emis: 0x8a2be2, emisInt: 1.0,\n"
     "    trail: [0.72, 0.3, 1.0], ring: false },\n];\n"
     "\n"
     "/* FASE 205 · TIENDA › SUPERPODERES — precio en monedas de cada poder\n"
     " * bloqueado (la TIENDA los vende; la coronación de campeonatos sigue\n"
     " * liberando al azar como siempre). La BOLA LOCA nace libre (no está\n"
     " * aquí: su ficha sale sin precio y sin candado en la tienda). */\n"
     "const TIENDA_PODER_PRECIO = {\n"
     "  mega: 250, efecto: 250, iman: 250, portal: 300, clon: 300, red: 300,\n"
     "  elec: 400, fenix: 400, crono: 400, oscuridad: 450, prisma: 450,\n"
     "  onda: 450, salva: 500, ancla: 500, cripto: 800,\n"
     "};"),
    "id: 'plasma', lock: null, coste: 450",
)

TIENDA_DEF = (
    "        // FASE 205 · CARTERA TIENDA (encargo del dueño): pieza DEDICADA\n"
    "        // (unaPieza, como la Escalera) con el ARTE COMPUESTO del dueño\n"
    "        // (tienda_es/en.png → Tienda/fondo.png / fondo_en.png, 2600×1400).\n"
    "        // El arte trae banner TIENDA, caja de monedas, MÁS VENDIDOS con\n"
    "        // 3 paneles, RECARGAR MONEDAS y las 8 categorías; el contenido\n"
    "        // vivo (monedas, ítems, promos, máscara y volver) lo pinta\n"
    "        // _uiTiendaContenido. Sin título/atras: el arte los trae.\n"
    "        Tienda: {\n"
    "          panela: 'C',\n"
    "          lados: ['L', 'C', 'R'],\n"
    "          unaPieza: true,\n"
    "          fondo: 'Tienda/fondo.png',\n"
    "          tienda: true,\n"
    "        },\n"
)


def aplica_cartela():
    """Inserta la cartela Tienda al final del bloque cartelas del tema
    (antes del cierre `      },\n    },\n  },\n};` que precede a la concha
    de secciones)."""
    fin = ("\n/* =====================================================================\n"
           " *  r68 · FASE 162 · CONFIG_SECCIONES — CONCHA DE LOS SUBAPARTADOS")
    for f in [G, S2]:
        txt = lee(f)
        tag = f.split('/')[-1]
        if 'CARTERA TIENDA (encargo del dueño)' in txt:
            STATS.append(('1.7 cartela Tienda', tag, 'ya aplicada'))
            continue
        i = txt.find(fin)
        if i < 0:
            STATS.append(('1.7 cartela Tienda', tag, 'ANCLA ausente'))
            continue
        cabeza = txt[:i]
        j = cabeza.rfind('      },\n    },\n  },\n};')
        if j < 0:
            STATS.append(('1.7 cartela Tienda', tag, 'CIERRE no hallado'))
            continue
        txt2 = (txt[:j] + '\n' + TIENDA_DEF + txt[j:])
        escribe(f, txt2)
        STATS.append(('1.7 cartela Tienda', tag, 'OK'))


aplica_cartela()

# =====================================================================
# 2 · c00 — TEXTOS ES/EN
# =====================================================================

ES_KEYS = """    // FASE 205 · LA TIENDA (cartela del dueño + categorías)
    tienda_t: 'Tienda',
    tienda_sub: 'Equipamiento: avatares, marcos, bolas, halls y superpoderes',
    tienda_av_t: 'Avatares',
    tienda_ma_t: 'Marcos',
    tienda_bo_t: 'Bolas',
    tienda_pa_t: 'Palas',
    tienda_ha_t: 'Halls',
    tienda_me_t: 'Mesas',
    tienda_av3_t: 'Avatares 3D',
    tienda_po_t: 'Superpoderes',
    tienda_rec_t: 'Recargar monedas',
    tienda_mon: 'monedas',
    tienda_prox_t: 'Próximamente',
    tienda_prox_sub: 'Esta sección llegará con contenido nuevo en una próxima fase.',
    tienda_masvend: 'MÁS VENDIDOS',
    tienda_recarga: 'RECARGAR MONEDAS',
    tienda_packs_t: 'Packs y temporadas',
    tienda_packs_sub: 'Compra directa con dinero real: de momento sólo está disponible el apoyo al proyecto.',
    tienda_pack1_t: 'Pack del Defensor',
    tienda_pack1_sub: '−30 % · 4,99 € (antes 6,99 €)',
    tienda_pack2_t: 'Temporada de Invierno',
    tienda_pack2_sub: 'Temporada · 6,99 €',
    tienda_ganar: 'Las monedas se ganan jugando: logros, retos y campeonatos llenan el monedero.',
    tienda_kofi: '☕ Apoyar en Ko-fi',
    tienda_ver: 'Ver en la tienda',
    tienda_equipado: 'Equipado',
"""

EN_KEYS = """    // FASE 205 · THE SHOP (owner cartela + categories)
    tienda_t: 'Shop',
    tienda_sub: 'Gear up: avatars, frames, balls, halls and superpowers',
    tienda_av_t: 'Avatars',
    tienda_ma_t: 'Frames',
    tienda_bo_t: 'Balls',
    tienda_pa_t: 'Paddles',
    tienda_ha_t: 'Halls',
    tienda_me_t: 'Tables',
    tienda_av3_t: '3D Avatars',
    tienda_po_t: 'Superpowers',
    tienda_rec_t: 'Reload coins',
    tienda_mon: 'coins',
    tienda_prox_t: 'Coming soon',
    tienda_prox_sub: 'This section will arrive with new content in an upcoming phase.',
    tienda_masvend: 'BEST SELLERS',
    tienda_recarga: 'RELOAD COINS',
    tienda_packs_t: 'Packs and seasons',
    tienda_packs_sub: 'Real-money packs: for now only project support is available.',
    tienda_pack1_t: 'Defender Pack',
    tienda_pack1_sub: '−30% · €4.99 (was €6.99)',
    tienda_pack2_t: 'Winter Season',
    tienda_pack2_sub: 'Season · €6.99',
    tienda_ganar: 'Coins are earned by playing: achievements, challenges and championships fill your wallet.',
    tienda_kofi: '☕ Support on Ko-fi',
    tienda_ver: 'See in shop',
    tienda_equipado: 'Equipped',
"""

aplica(
    '2.1 i18n ES (tienda)',
    [G, S0],
    "    shop_hint: 'Los candados se abren con hitos o comprándolos con monedas',",
    "\n" + ES_KEYS,
    "tienda_t: 'Tienda',",
)

# EN: la segunda aparición de shop_hint es el bloque inglés — inserción
# por índice (aplica() exige unicidad y aquí hay dos).
def aplica_en():
    for f in [G, S0]:
        txt = lee(f)
        tag = f.split('/')[-1]
        if "tienda_t: 'Shop'," in txt:
            STATS.append(('2.2 i18n EN (tienda)', tag, 'ya aplicada'))
            continue
        ids = [m.start() for m in re.finditer(r"shop_hint: '", txt)]
        if len(ids) < 2:
            STATS.append(('2.2 i18n EN (tienda)', tag,
                          'shop_hint EN no hallado'))
            continue
        fin_linea = txt.find('\n', ids[1])
        txt2 = txt[:fin_linea + 1] + EN_KEYS + txt[fin_linea + 1:]
        escribe(f, txt2)
        STATS.append(('2.2 i18n EN (tienda)', tag, 'OK'))


aplica_en()

print('PARTE 1 (datos + i18n) aplicada:')
for n, t, s in STATS:
    print('  %-42s %-12s %s' % (n, t, s))
