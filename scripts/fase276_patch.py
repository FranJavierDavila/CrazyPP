#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""fase276_patch.py — parchea /tmp/cp8/src/game/core/c12_pingponggame.js
con los 4 fixes del informe del dueño «los efectos de comprar no se
visualizan: contador, monedas volando y sonido»:

  1 · el modal de compra VIVE durante el vuelo del FX (el 275 lo borraba
      en el mismo instante de pulsar Comprar: _tiendaCompra a null → el
      pintor del modal retornaba → contador/saldo/velo jamás visibles).
  2 · CANCELAR aborta SIEMPRE la tanda (el guard tc&& del 275 lo dejaba
      muerto durante el vuelo).
  3 · la puerta del hit-test también con fx vivo (sólo shop:si/shop:no
      responden durante el vuelo — nada de comprar/clicar debajo).
  4 · el latido blanco→amarillo VUELVE a blanco al expirar el flash
      (repintado dirigido de la línea de saldo).

Cada parche exige coincidencia EXACTA y única; si algo no casa, aborta
sin escribir (sin estados a medias).
"""
import sys
from pathlib import Path

F = Path('/tmp/cp8/src/game/core/c12_pingponggame.js')
src = F.read_text(encoding='utf-8')

PARCHES = [
    # ── 1 · modal vivo durante el vuelo ──────────────────────────────
    ("""  _tiendaModal(c, rects, T2) {
    const tc = this._tiendaCompra;
    if (!tc) return;""",
     """  _tiendaModal(c, rects, T2) {
    // fase 276 · el modal VIVE durante el vuelo del FX: al pulsar Comprar
    // el case 'shop' anula _tiendaCompra y el 275 borraba el modal entero
    // en el MISMO instante — el velo, el saldo con icono y el CONTADOR que
    // descuenta jamás llegaban a verse (informe del dueño: «no se
    // visualiza lo del contador de monedas»). Con la tanda en vuelo se
    // pinta con tc = fx.tc (el monAct/latido ya estaba codificado abajo).
    const tc = this._tiendaCompra ||
      (this._compraFx && this._compraFx.tc) || null;
    if (!tc) return;"""),

    # ── 2 · Cancelar aborta siempre ──────────────────────────────────
    ("""        if (tc && arg === 'no') {
          // fase 275 · CANCELAR funciona siempre — y si la tanda de monedas
          // está en vuelo la aborta SIN compra (nada se cobró todavía).
          this._compraFxCierra();
        }""",
     """        if (arg === 'no') {
          // fase 276 · CANCELAR aborta SIEMPRE (con o sin tanda en vuelo):
          // durante el vuelo _tiendaCompra ya es null y el guard tc&& del
          // 275 dejaba el Cancelar muerto justo cuando más importa.
          this._compraFxCierra();
        }"""),

    # ── 3 · puerta del hit-test también en vuelo ─────────────────────
    ("""          idx = this.menuRects.findIndex((r) =>
            (this._tiendaCompra && r.id !== 'shop:si' && r.id !== 'shop:no')
              ? false   // fase 275 · modal de compra ABIERTO: sólo sus dos
                        // botones reciben el punto — el findIndex global
                        // hacía ganar a la rejilla de debajo (informe del
                        // dueño: «al darle a comprar me compró un avatar
                        // que estaba debajo del botón» y Cancelar muerto)
              : (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h));""",
     """          idx = this.menuRects.findIndex((r) =>
            ((this._tiendaCompra || this._compraFx) &&
              r.id !== 'shop:si' && r.id !== 'shop:no')
              ? false   // fase 276 · modal ABIERTO o TANDA EN VUELO: sólo
                        // sus dos botones reciben el punto — el findIndex
                        // global hacía ganar a la rejilla de debajo (informe
                        // del dueño: «al darle a comprar me compró un avatar
                        // que estaba debajo del botón», Cancelar muerto y,
                        // desde el 275, también muerto DURANTE el vuelo)
              : (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h));"""),

    # ── 4 · latido vuelve a blanco ───────────────────────────────────
    ("""    if (t >= 2600) {   // tanda completa → la compra REAL del cauce r85""",
     """    // fase 276 · el latido VUELVE a blanco: cada llegada deja la cifra
    // amarilla 380 ms — al expirar el flash un repintado dirigido de la
    // línea de saldo la devuelve a blanco (sino quedaba amarilla hasta el
    // salto siguiente; el dueño pidió «variando entre blanco y amarillo»).
    if (fx.flash && performance.now() >= fx.flash) {
      fx.flash = 0;
      const yL2 = (CONFIG_MENUS.lienzo.alto - 430) / 2 + 40 + 190;
      this.drawMenu({ x: CONFIG_MENUS.lienzo.ancho / 2 - 320,
        y: yL2 - 46, w: 640, h: 92 });
    }
    if (t >= 2600) {   // tanda completa → la compra REAL del cauce r85"""),
]

for i, (viejo, nuevo) in enumerate(PARCHES, 1):
    n = src.count(viejo)
    if n != 1:
        print(f'FALLO parche {i}: {n} coincidencias (esperaba 1)')
        sys.exit(1)
    src = src.replace(viejo, nuevo)
    print(f'  parche {i} aplicado (coincidencia única)')

F.write_text(src, encoding='utf-8')
print('OK · c12 parcheado ·', len(src), 'bytes')
