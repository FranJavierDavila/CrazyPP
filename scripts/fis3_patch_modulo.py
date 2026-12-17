#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""FIS3 · PARTE 1+2 física — parche quirúrgico de src/game/modules/physics_engine.js.
Cada ancla debe aparecer EXACTAMENTE una vez; aborta sin escribir si no."""
import sys
from pathlib import Path

MOD = Path('/tmp/cp8/src/game/modules/physics_engine.js')
txt = MOD.read_text(encoding='utf-8')
orig = txt

EDITS = [
# 1) RESP_TUNE · constantes FIS3 de red
("""  lockCaraVel: 1.5,        // impacto (m/s) que activa el lock largo
};""",
"""  lockCaraVel: 1.5,        // impacto (m/s) que activa el lock largo
  // --- FIS3 · red: anti doble-evento + RED BLANDA (sólo se activa con
  // DIMS.softNet ≥ 0.5; los multiplicadores soft con soft = 0 son 1).
  netLockT: 0.02,          // enfriamiento de la red (s): dos cruces en 20 ms
                           //   son el MISMO roce de cinta, no dos toques
  netSoftDip: 0.010,       // cesión de la cinta que cede (m): la bola se hunde
                           //   ≤10 mm en el plano — el centro JAMÁS lo cruza
  netSoftFlexK: 0.5,       // peso del meneo visual del CUERPO frente a la cinta
};"""),

# 2) bounceOnTable · skid-grip (gate spin≠0 → invariante ITTF)
("""  const g = DIMS.bounceGripMin + (DIMS.bounceGripMax - DIMS.bounceGripMin) *
            Math.min(1, impact / BOTE_TUNE.gripImpactRef);
  // Δv (por unidad de masa) que anularía el deslizamiento: −u·m_eff/m = −u·cascaronInercia
  // con tope de Coulomb: |Δv| ≤ grip·(1+e)·impacto
  let dvx = -ux * BOTE_TUNE.cascaronInercia * g;""",
"""  let g = DIMS.bounceGripMin + (DIMS.bounceGripMax - DIMS.bounceGripMin) *
          Math.min(1, impact / BOTE_TUNE.gripImpactRef);
  // FIS3 · RESBALÓN DE LA MESA (skid) según el deslizamiento REAL del
  // cascarón: una bola cargada que llega rodando (slip ≈ 0) MORDIJA la
  // mesa con el grip pleno (la patada del topspin de FIS2 queda intacta);
  // un tiro RÁPIDO con gran desajuste giro/avance micro-desliza antes de
  // agarrar y sale BAJO y esquivo (el «skid» real de la mesa). Auto-
  // limitado (×0.31 mínimo en slip extremo) y el tope de Coulomb manda.
  // Gate: sólo con giro entrañado (spin ≠ 0) — con spin = 0 el
  // multiplicador NO se aplica y el bote queda BYTE A BYTE (invariante
  // ITTF §12.1). ux/uz ya llevan el acople cm: el perfil arcade resbala más.
  if (spin.lengthSq() > 1e-6) {
    const slipU = Math.hypot(ux, uz);
    g /= 1 + 0.18 * Math.max(0, slipU - 2.5);
  }
  // Δv (por unidad de masa) que anularía el deslizamiento: −u·m_eff/m = −u·cascaronInercia
  // con tope de Coulomb: |Δv| ≤ grip·(1+e)·impacto
  let dvx = -ux * BOTE_TUNE.cascaronInercia * g;"""),

# 3) bounceOnTable · patada del topspin escalada por avance existente
("""    if (spin.x < 0) {
      const dy = vel.y * 0.07 * w;              // hasta ×0.93 en ωx ≈ −140
      vel.y -= dy;
      vel.z += (vel.z >= 0 ? dy : -dy);         // acelera el avance real
    } else {""",
"""    if (spin.x < 0) {
      const dy = vel.y * 0.07 * w;              // hasta ×0.93 en ωx ≈ −140
      vel.y -= dy;
      // FIS3 · la patada del topspin sólo empuja el avance que YA existe
      // (la fricción de la mesa no inventa velocidad horizontal en una
      // bola casi muerta al entrar en apoyo): escala con |vel.z| hasta
      // 0,8 m/s — por encima, patada plena (idéntico a FIS2).
      vel.z += (vel.z >= 0 ? dy : -dy) *
               Math.min(1, Math.abs(vel.z) / 0.8);
    } else {"""),

# 4) collidePaddleSweep · retención dinámica del giro entrante
("""    ball.spin.multiplyScalar(0.35 * (PK ? PK.spinRead : 1))
      .addScaledVector(tmpS, spinMul);""",
"""    // FIS3 · RETENCIÓN DINÁMICA por impacto: un toque SUAVE LEE el giro
    // entrante (la goma cede bajo la bola y lo devuelve cargado: hasta
    // 0,455·spinRead a impacto 0) y un smash lo TRITURA (0,35·spinRead:
    // la esponja comprimida no da tiempo al agarre). Responder a topspin/
    // backspin/sidespin sigue exigiendo cerrar/abrir el ángulo — y con
    // impacto ≥ 2,5 m/s la ecuación queda EXACTA como FIS2.
    ball.spin.multiplyScalar(0.35 * (1 + 0.30 *
        THREE.MathUtils.clamp((2.5 - impactSpeed) / 2.5, 0, 1)) *
      (PK ? PK.spinRead : 1))
      .addScaledVector(tmpS, spinMul);"""),

# 5) collideNet · enfriamiento anti doble-evento
("""function collideNet(ball, prevZ, prev, events) {
  const { pos, vel, spin } = ball;
  const nz = DIMS.tableCenterZ;
  const from = prevZ - nz;
  const to = pos.z - nz;
  if (from > 0 === to > 0) return;""",
"""function collideNet(ball, prevZ, prev, events) {
  const { pos, vel, spin } = ball;
  const nz = DIMS.tableCenterZ;
  // FIS3 · enfriamiento de la red: un roce de cinta que invierte vel.z
  // (netCintaVelZ = −0.18) puede RECRUZAR el plano en el subpaso siguiente
  // → toc-toc doble, doble evento al árbitro/sonido. 20 ms de lock tras
  // cada toque: la MISMA colisión, jamás dos. Con y sin red blanda (los
  // cruces limpios por encima e impactos separados >20 ms, intactos).
  if ((ball.__netCdT || 0) > 0) return;
  const from = prevZ - nz;
  const to = pos.z - nz;
  if (from > 0 === to > 0) return;"""),

# 6) collideNet · red blanda + carga útil del evento
("""  const impactZ = Math.abs(vel.z);
  // BLOC1 · PARTE 3.2 · el roce de la red lleva TAMBIÉN su componente
  // tangencial medida en el MISMO instante que impactZ (antes de tocar
  // vel) — c03 modula la resonancia corta de la tela (roce vs seco).
  const tangNet = Math.hypot(vel.x, vel.y);
  if (yC < DIMS.netTopY) {
    pos.z = nz + Math.sign(from) * (DIMS.ballRadius + RESP_TUNE.netCintaPad);
    vel.z *= RESP_TUNE.netCintaVelZ;
    vel.x *= RESP_TUNE.netCintaVelX;
    vel.y *= RESP_TUNE.netCintaVelY;
    spin.multiplyScalar(RESP_TUNE.netCintaSpin);
    events.push({ type: 'net', speed: impactZ, tang: tangNet, pos: pos.clone() });
  } else {
    vel.z *= RESP_TUNE.netCuerpoVelZ;
    vel.y *= RESP_TUNE.netCuerpoVelY;
    spin.multiplyScalar(RESP_TUNE.netCuerpoSpin);
    events.push({ type: 'net', speed: impactZ, tang: tangNet, pos: pos.clone() });
  }
}""",
"""  const impactZ = Math.abs(vel.z);
  // BLOC1 · PARTE 3.2 · el roce de la red lleva TAMBIÉN su componente
  // tangencial medida en el MISMO instante que impactZ (antes de tocar
  // vel) — c03 modula la resonancia corta de la tela (roce vs seco).
  const tangNet = Math.hypot(vel.x, vel.y);
  ball.__netCdT = RESP_TUNE.netLockT;
  // FIS3 · RED BLANDA (DIMS.softNet): la tela CEDE — absorción local
  // controlada proporcional al golpe (soft 0..1) y cesión de posición en
  // la cinta. Con softNet = 0, soft es 0 y CADA multiplicador y la
  // posición quedan IDÉNTICOS a la red de siempre (byte a byte). El cruce
  // limpio por encima no pasa por aquí (sin colisión) — intacto.
  const soft = (DIMS.softNet >= 0.5) ? Math.min(1, impactZ * 0.35) : 0;
  if (yC < DIMS.netTopY) {
    // cinta: la bola se HUNDE unos mm en la tela antes de salir (standoff
    // ≥ r − 6 mm: el centro JAMÁS cruza el plano) — el visual la acompaña.
    pos.z = nz + Math.sign(from) * (DIMS.ballRadius + RESP_TUNE.netCintaPad -
      RESP_TUNE.netSoftDip * soft);
    vel.z *= RESP_TUNE.netCintaVelZ * (1 - 0.45 * soft);
    vel.x *= RESP_TUNE.netCintaVelX * (1 - 0.10 * soft);
    vel.y *= RESP_TUNE.netCintaVelY * (1 - 0.15 * soft);
    spin.multiplyScalar(RESP_TUNE.netCintaSpin * (1 - 0.15 * soft));
    // carga útil para la respuesta visual/sonora (el cliente decide):
    // point/normal en el instante del cruce (r144) + dirZ del meneo.
    events.push({ type: 'net', speed: impactZ, tang: tangNet, pos: pos.clone(),
      isTape: true, point: { x: xC, y: yC }, normal: Math.sign(from) || 1,
      dirZ: -(Math.sign(from) || 1), flexImpulse: soft });
  } else {
    // cuerpo: la tela viva absorbe algo más de empuje y giro residual.
    vel.z *= RESP_TUNE.netCuerpoVelZ * (1 - 0.25 * soft);
    vel.y *= RESP_TUNE.netCuerpoVelY * (1 - 0.15 * soft);
    spin.multiplyScalar(RESP_TUNE.netCuerpoSpin * (1 - 0.10 * soft));
    events.push({ type: 'net', speed: impactZ, tang: tangNet, pos: pos.clone(),
      isTape: false, point: { x: xC, y: yC }, normal: Math.sign(from) || 1,
      dirZ: -(Math.sign(from) || 1),
      flexImpulse: soft * RESP_TUNE.netSoftFlexK });
  }
}"""),

# 7) stepPhysics · drenaje del enfriamiento de red
("""    // v3.1.1-FEEL1 · la gracia del saque caduca con el tiempo físico
    if (ball.__serveGrace > 0) ball.__serveGrace -= h;""",
"""    // v3.1.1-FEEL1 · la gracia del saque caduca con el tiempo físico
    if (ball.__serveGrace > 0) ball.__serveGrace -= h;
    // FIS3 · el enfriamiento de la red drena con el tiempo FÍSICO (el mismo
    // h de 1/480 que integra la bola: ventana idéntica en todo framerate)
    if (ball.__netCdT > 0) ball.__netCdT -= h;"""),
]

for i, (a, b) in enumerate(EDITS, 1):
    n = txt.count(a)
    if n != 1:
        sys.exit(f'FALLO ancla {i}: {n} coincidencias (esperaba 1)')
    txt = txt.replace(a, b, 1)

MOD.write_text(txt, encoding='utf-8')
print(f'OK módulo parcheado: {len(EDITS)} ediciones · {len(orig)} → {len(txt)} bytes')
