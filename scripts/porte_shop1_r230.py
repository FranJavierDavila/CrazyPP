#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""porte_shop1_r230.py — PORTA el trabajo único SHOP1 (fase 218 del linaje
local, commit 2a82a22) sobre el linaje de PRODUCCIÓN (origin/main ·
v3.11.37-R258 · fase 229), que ya cubre por su cuenta CHMP/AJUS/FIN7/BTN1/
SETF1/MAPA1/MUS1 (las mismas peticiones del dueño, implementadas por el otro
linaje y YA desplegadas). El porte añade SÓLO lo que producción NO tiene:

  c12 · (1) _uiNom y (2) _uiArteLlego aprenden 'tienda'
       · (3) el montaje Main inyecta la panela L (ladosCart)
       · (4) el pintor de 'main' cuelga _uiShopCartela (art + hit)
       · (5) la página 'tienda' se pinta con el montaje común VACÍO
       · (6) precarga temprana añade _shopArte()
       · (7) bloque SHOP estático + _shopArte/_shopCargaPromos/
             _uiShopCartela/_shopHaloTex/_shopMalla/_shopTick
       · (8) menuFxTick cuelga _shopTick (flotación + halo 10 s + rotación)
       · (9) REVERSOS de campeonatos: tinta oscura sobre papel claro
         (#402a10 · #4a3618 · #8a5c14 · respaldo #f7eed8 — petición del
         dueño que producción aún no llevaba)
  c02 · (10) def Tienda (data-driven, montaje común, sólo Volver)
       · (11) CONFIG_SECCIONES.lados.tienda = ['C']

Cada ancla se aserta EXACTA (count esperado); cualquier desvío ABORTA sin
escribir. Basado en /tmp/c12_mio.js y /tmp/c02_mio.js (git show 2a82a22).
"""
import sys

C12 = 'src/game/core/c12_pingponggame.js'
C02 = 'src/game/core/c02_cfg_escena.js'
MIO12 = '/tmp/c12_mio.js'
MIO02 = '/tmp/c02_mio.js'


def trocea(txt, ini, fin):
    """Subcadena de txt entre el índice de `ini` y el de `fin` (exclusivo)."""
    a = txt.index(ini)
    b = txt.index(fin, a)
    return txt[a:b]


def aplica(txt, edits, fichero):
    for old, new, esperado in edits:
        n = txt.count(old)
        if n != esperado:
            sys.exit(f'ABORTA {fichero}: ancla con {n} apariciones '
                     f'(esperaba {esperado}):\n---\n{old[:160]}\n---')
        txt = txt.replace(old, new)
    return txt


# ── bloques fuente del linaje local (2a82a22) ─────────────────────────
c12m = open(MIO12, encoding='utf-8').read()
c02m = open(MIO02, encoding='utf-8').read()

BLOQUE_SHOP = trocea(
    c12m,
    '  /* =====================================================================\n'
    '   *  fase 218 · SHOP1 · LA TIENDA FLOTANTE (shop.png) — encargo del dueño',
    '  /** r164 · la selección del recurso Jugar es EVENTO (no bucle): el hover\n')

BLOQUE_TIENDA_PAG = trocea(
    c12m,
    "    // fase 218 · SHOP1 · CARTELA TIENDA: se abre desde la shop flotante y",
    "    if (this.menuPage === 'multi') {")

BLOQUE_TIENDA_DEF = trocea(
    c02m,
    '        // fase 218 · CARTELA TIENDA (encargo del dueño): el MISMO MONTAJE',
    "      },\n    },\n  },\n};")  # hasta el cierre del bloque lados de CONFIG_MENUS
# el trocea de arriba coge también los cierres del objeto padre: recorta al
# cierre propio de la def Tienda
BLOQUE_TIENDA_DEF = BLOQUE_TIENDA_DEF[:BLOQUE_TIENDA_DEF.index(
    "          atras: { x: 44, y: 28, d: 128, img: 'Jugar/btn_volver' },\n"
    "        },\n") + len(
    "          atras: { x: 44, y: 28, d: 128, img: 'Jugar/btn_volver' },\n"
    "        },\n")]

ENTRADA_LADOS = ('    // fase 218 · TIENDA: cartela vacía con el Volver de '
                 'SIEMPRE (la C)\n    tienda: [\'C\'],\n')

# ── c12 · edits sobre el estado remoto ────────────────────────────────
c12 = open(C12, encoding='utf-8').read()

ED12 = [
    # (1)+(2) · _uiNom y _uiArteLlego aprenden 'tienda' (2 apariciones)
    ("      : this.menuPage === 'opts' ? 'Ajustes' : null;   // AJUS2 · fase 214\n",
     "      : this.menuPage === 'opts' ? 'Ajustes'   // AJUS2 · fase 214\n"
     "      : this.menuPage === 'tienda' ? 'Tienda' : null;   // fase 218 · SHOP1\n",
     2),
    # (3) · el montaje de la cartela Main inyecta la panela L (la shop vive
    #       ahí; tangente a la C por la fórmula r69, la C sigue al frente)
    ("      this._menuArco(uiCart && this._uiModo(_uiNom)\n"
     "        ? (uiCart.lados || ['C']) : ladosPag);\n",
     "      // fase 218 · SHOP1 · la cartela Main COMPARTE el arco con la\n"
     "      // cartela shop flotante (mockup del dueño: «al lado de la cartela\n"
     "      // principal»): la Main monta TAMBIÉN la L — tangente a la C por la\n"
     "      // fórmula r69 (la C sigue AL FRENTE, yaw 0, ancla intacta). La L\n"
     "      // queda vacía en las demás cartelas (cero impacto).\n"
     "      let ladosCart = (uiCart && this._uiModo(_uiNom))\n"
     "        ? (uiCart.lados || ['C']) : ladosPag;\n"
     "      if (_uiNom === 'Main' && ladosCart.indexOf('L') < 0) {\n"
     "        ladosCart = ['L'].concat(ladosCart);\n"
     "      }\n"
     "      this._menuArco(ladosCart);\n",
     1),
    # (4) · el pintor de la cartela Main cuelga la shop flotante
    ("      if (this._uiModo('Main') && this._uiCartela('Main', rects)) {\n"
     "        this.menuRects = rects;\n",
     "      if (this._uiModo('Main') && this._uiCartela('Main', rects)) {\n"
     "        // fase 218 · SHOP1 · la CARTELA SHOP FLOTANTE al lado izquierdo de\n"
     "        // la Main (panela L del arco — mockup del dueño): arte shop.png\n"
     "        // RECORTADO a su alfa + hit que abre la cartela TIENDA. Las alertas\n"
     "        // promo_*.png viven en mallas vivas hijas de la L (_shopTick:\n"
     "        // flotación + halo que destella cada 10 s + rotación de la lista).\n"
     "        this._uiShopCartela(rects);\n"
     "        this.menuRects = rects;\n",
     1),
    # (5) · la página 'tienda' antes del multi (desaparecen TODAS las cartelas)
    ("    if (this.menuPage === 'multi') {\n"
     "      this.drawMenuMulti(rects);\n",
     BLOQUE_TIENDA_PAG +
     "    if (this.menuPage === 'multi') {\n"
     "      this.drawMenuMulti(rects);\n",
     1),
    # (6) · precarga temprana del arte de la tienda
    ("    setTimeout(() => { try { this._uiPrecarga(); } catch (eUIPC) { /* */ } }, 900);\n",
     "    setTimeout(() => {\n"
     "      try { this._uiPrecarga(); } catch (eUIPC) { /* */ }\n"
     "      // fase 218 · SHOP1 · el arte de la tienda flotante camino YA\n"
     "      try { this._shopArte(); } catch (eSHPC) { /* */ }\n"
     "    }, 900);\n",
     1),
    # (7) · bloque SHOP (static + 6 métodos) delante de _uiJugarResuelve
    ("  /** r164 · la selección del recurso Jugar es EVENTO (no bucle): el hover\n",
     BLOQUE_SHOP +
     "  /** r164 · la selección del recurso Jugar es EVENTO (no bucle): el hover\n",
     1),
    # (8) · menuFxTick: latido por fotograma de la tienda flotante
    ("    this._uiVivasTick(ahora);  // r164 · vaivén + crossfade en mallas (GPU pura)\n",
     "    this._uiVivasTick(ahora);  // r164 · vaivén + crossfade en mallas (GPU pura)\n"
     "    this._shopTick(ahora);     // fase 218 · tienda flotante: promo + halo 10 s\n",
     1),
    # (9) · REVERSOS OSCUROS (petición del dueño, fase 218 local — producción
    #      aún pinta oro/azul claro sobre el papel del dorso)
    ("        c.fillStyle = '#0a1120'; c.fillRect(0, 0, 690, 986);",
     "        c.fillStyle = '#f7eed8'; c.fillRect(0, 0, 690, 986);", 1),
    ("    } catch (eD0) { c.fillStyle = '#0a1120'; c.fillRect(0, 0, 690, 986); }",
     "    } catch (eD0) { c.fillStyle = '#f7eed8'; c.fillRect(0, 0, 690, 986); }", 1),
    ("      // título del dorso (bajo el emblema de la copa, zona y≈600)\n"
     "      let ts = 40;\n"
     "      c.fillStyle = '#ffd257';\n",
     "      // título del dorso (bajo el emblema de la copa, zona y≈600) — tinta oscura\n"
     "      let ts = 40;\n"
     "      c.fillStyle = '#402a10';\n", 1),
    ("      c.fillStyle = '#cfe0ff';\n"
     "      c.font = '500 23px Outfit, system-ui, sans-serif';\n",
     "      c.fillStyle = '#4a3618';\n"
     "      c.font = '500 23px Outfit, system-ui, sans-serif';\n", 1),
    ("      // lista de premios\n"
     "      c.fillStyle = '#8fd8ff';\n",
     "      // lista de premios (acento ámbar oscuro, legible sobre el papel)\n"
     "      c.fillStyle = '#8a5c14';\n", 1),
    ("      c.fillStyle = '#cfe0ff';\n"
     "      c.font = '500 20px Outfit, system-ui, sans-serif';\n",
     "      c.fillStyle = '#4a3618';\n"
     "      c.font = '500 20px Outfit, system-ui, sans-serif';\n", 1),
]
c12 = aplica(c12, ED12, C12)

# ── c02 · edits sobre el estado remoto ────────────────────────────────
c02 = open(C02, encoding='utf-8').read()

ED02 = [
    # (10) · def Tienda tras el cierre de la def Ajustes (montaje común,
    #       VACÍA: sólo el Volver de SIEMPRE arriba-izquierda)
    ("            { id: 'page:optsPala', img: 'Ajustes/btn_pala',\n"
     "              x: 116, y: 1220, w: 1240, h: 150,\n"
     "              etiquetaKey: 'cat_pala', tx: 73, fFija: 50 },\n"
     "          ],\n"
     "          // mismo Volver de SIEMPRE, mismo tamaño que Jugar (r205: d 128,\n"
     "          // nativo del arte 300×128) → la Cartela Principal (page:main).\n"
     "          atras: { x: 44, y: 28, d: 128, img: 'Jugar/btn_volver' },\n"
     "        },\n",
     "            { id: 'page:optsPala', img: 'Ajustes/btn_pala',\n"
     "              x: 116, y: 1220, w: 1240, h: 150,\n"
     "              etiquetaKey: 'cat_pala', tx: 73, fFija: 50 },\n"
     "          ],\n"
     "          // mismo Volver de SIEMPRE, mismo tamaño que Jugar (r205: d 128,\n"
     "          // nativo del arte 300×128) → la Cartela Principal (page:main).\n"
     "          atras: { x: 44, y: 28, d: 128, img: 'Jugar/btn_volver' },\n"
     "        },\n"
     + BLOQUE_TIENDA_DEF,
     1),
    # (11) · lados de la página tienda (la C sola)
    ("    desafio: ['C'],\n",
     "    desafio: ['C'],\n"
     "    // fase 218 · TIENDA: cartela vacía con el Volver de SIEMPRE (la C)\n"
     "    tienda: ['C'],\n",
     1),
]
c02 = aplica(c02, ED02, C02)

open(C12, 'w', encoding='utf-8').write(c12)
open(C02, 'w', encoding='utf-8').write(c02)

print('porte SHOP1 aplicado:')
print(f'  {C12}: {len(ED12)} edits · bloque SHOP {len(BLOQUE_SHOP)} B · '
      f'página tienda {len(BLOQUE_TIENDA_PAG)} B')
print(f'  {C02}: {len(ED02)} edits · def Tienda {len(BLOQUE_TIENDA_DEF)} B')
print('verificación de símbolos:')
for pat in ('static SHOP = {', '_uiShopCartela(', '_shopArte(', '_shopTick(',
            "menuPage === 'tienda'", '#402a10', '#f7eed8'):
    print(f'  c12 {pat!r}: {c12.count(pat)}')
for pat in ('Tienda: {', "tienda: ['C']"):
    print(f'  c02 {pat!r}: {c02.count(pat)}')
