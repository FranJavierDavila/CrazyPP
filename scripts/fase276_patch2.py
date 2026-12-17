#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""fase276_patch2.py — parche E del informe del dueño («los efectos de
comprar no se visualizan»): el vuelo del fx pasa a PILOTARSE POR EL BUCLE
DE RENDER (setAnimationLoop → animate()), porque el rAF de la página no
corre en sesión XR (página oculta) y los timers van estrangulados — la
tanda del 275 jamás animó en el casco. El relevo por timer queda como red
de seguridad para completar la compra siempre.

  E1 · fuera el driver pasoRaf (requestAnimationFrame de página) del arma.
  E2 · hook en animate(): tick del fx por frame, con defensa fina propia.
"""
import sys
from pathlib import Path

F = Path('/tmp/cp8/src/game/core/c12_pingponggame.js')
src = F.read_text(encoding='utf-8')

PARCHES = [
    # ── E1 · fuera el driver rAF de página ───────────────────────────
    ("""      monAct: mon0, pasos, hechos: 0, salidas: 0, flash: 0, rep: -1000 };
    const pasoRaf = () => {
      if (!this._compraFx || this.disposed) return;
      try { this._compraFxTick(); } catch (eCFT) { this._compraFxCierra(); }
      if (this._compraFx) {
        this._compraFxRaf = requestAnimationFrame(pasoRaf);
      }
    };
    this._compraFxRaf = requestAnimationFrame(pasoRaf);
    // relevo por TIMER: con la pestaña oculta el rAF se congela entero y la
    // tanda (y la compra REAL al final) nunca llegaría — el relé de 250 ms
    // garantiza que el descuento y la compra completan SIEMPRE; el vuelo
    // se repinta cuando el rAF vuelve (los saltos son por tiempo real).""",
     """      monAct: mon0, pasos, hechos: 0, salidas: 0, flash: 0, rep: -1000 };
    // fase 276 · PILOTO POR EL BUCLE DE RENDER: el rAF de la PÁGINA no corre
    // en sesión XR (página oculta — document.hidden) y los timers van
    // estrangulados: la tanda del 275 jamás animó en el casco (ni contador,
    // ni monedas, ni sonido — la compra completaba en silencio al primer
    // tick suelto; informe del dueño: «no se visualizan los efectos de
    // comprar»). El setAnimationLoop del renderizador llama ahora a
    // _compraFxTick en animate() — el ÚNICO reloj que vive SIEMPRE (72-90 Hz
    // XR, 60 Hz 2D). El relevo por timer queda como RED DE SEGURIDAD para
    // completar la compra aunque el bucle entero se congele (pestaña oculta
    // en 2D)."""),

    # ── E2 · hook en animate() ───────────────────────────────────────
    ("""    // LIVE-TV: telemetría del anfitrión (solo lectura, fuera del camino crítico)
    try { if (window.__PP_LIVE) window.__PP_LIVE.frame(this, now); } catch { /* */ }""",
     """    // LIVE-TV: telemetría del anfitrión (solo lectura, fuera del camino crítico)
    try { if (window.__PP_LIVE) window.__PP_LIVE.frame(this, now); } catch { /* */ }

    // fase 276 · FX DE COMPRA: tick del vuelo desde el bucle de render —
    // corre en CADA frame del setAnimationLoop (XR incluida, donde el rAF
    // de página está muerto). Defensa fina propia: un fallo del fx cierra
    // la tanda sin arrastrar el frame (la compra la asegura el relevo).
    try { if (this._compraFx) this._compraFxTick(); } catch (eCFXa) {
      this._compraFxCierra();
    }"""),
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
