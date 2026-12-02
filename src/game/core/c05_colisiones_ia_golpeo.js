export function collidePaddle(ball, pad, k, events) {
  return collidePaddleSweep(ball, pad, k, k, events, 0);
}
/* DEPS-FASE2-INICIO (generado por scripts/mod_fase2_generar.mjs — no editar a mano) */
import { T } from './c00_pre_three.js';
import { DIMS, SERVE_TUNE } from './c02_cfg_escena.js';
import { BOTE_TUNE, CCD_TUNE, MAX_SUBSTEP_DT, PADDLE_GEOM, SOLVER_TUNE, _solidHit, _solidN2, applyBounceSpin, bladeNormalEllipticLocal, bladeNormalLocal, bounceOnTable, capsuleABNormalLocal, capsuleNormalLocal, ccdC0, ccdC1, ccdNL, ccdNrmA, ccdNrmB, ccdP, ccdPosA, ccdPosB, ccdRgtA, ccdRgtB, ccdUpA, ccdUpB, crossPoint, integraVuelo, ipNormal, ipRight, ipUp, padPos, paddlePerkFor, relVel, sdfBlade, sdfBladeElliptic, sdfCapsuleAB, sweepBallVsBlade, sweepBallVsBladeElliptic, sweepBallVsCapsuleY, sweepBallVsPaddleSolid, tmpD, tmpM, tmpN, tmpPrev, tmpR, tmpS, tmpSurf, tmpT } from './c04_fisica_ccd.js';
import * as THREE from 'three';
/* DEPS-FASE2-FIN */

// r113 · temporales de la DIRECCIÓN AL OBJETIVO (módulo-local, cero colisión
// con los temporales compartidos de c04)
const tmpAim = new THREE.Vector3();
const tmpAim2 = new THREE.Vector3();

// CANTO1 · BASE NORMATIVA del margen de detección: foto de DIMS.hitAssistRadius
// AL CARGAR el módulo (c02 la define 0.05). Los poderes —Súper Pala ×1,38 y el
// GIGANTE de Duelos Locos, c12— la elevan EN CALIENTE y la restauran a ESTE
// mismo valor (el _BASE_HIT de c12 captura el mismo número al construirse), de
// modo que DIMS > base ⇒ hay un poder vivo. Constante de módulo: cero
// allocations en el bucle caliente.
const HIT_ASSIST_BASE = DIMS.hitAssistRadius;

/* v3.1.2-CCD1 · DETECCIÓN CCD POR SDF (reemplaza al cruce de plano + disco).
 * Barrido del segmento de bola [tmpPrev → ball.pos] contra la pala barrida
 * entre las poses kA y kB del frame (pad.prev → pad.pos). kA/kB son las
 * fracciones del frame de cada extremo del SUBPASO (spec D: subpasos
 * alineados con P0→P1, no acumulador fijo). La pala se mueve y GIRA dentro
 * del subpaso y el barrido la absorbe de una vez (spec C: el inicio del
 * segmento se transforma con la pose τa y el fin con la pose τb).
 * Devuelve true si hubo golpe (respuesta clásica ya aplicada). */
export function collidePaddleSweep(ball, pad, kA, kB, events, h = 0) {
  let imanAimUsado = false;   // v3.6.49: el golpe de este subpaso fue GUIADO por el Súper Imán
  // r87 · §7.5-LITE · CUARENTENA: con la pala en glitch (salto de tracking
  // recién detectado) NO hay contacto — el par prev→pos cruza el espacio y
  // el barrido fabricaría un golpe imposible. Los test headless fijan pos a
  // mano sin updatePaddleSim: glitchT indefinido ⇒ undefined > 0 = false.
  if (pad.glitchT > 0) return false;
  // --- poses A (kA) y B (kB) de la pala dentro del frame (nlerp como v2.29) ---
  ccdPosA.copy(pad.prev).lerp(pad.pos, kA);
  ccdNrmA.copy(pad.prevNormal).lerp(pad.normal, kA).normalize();
  ccdRgtA.copy(pad.prevRight).lerp(pad.right, kA).normalize();
  ccdUpA.copy(pad.prevUp).lerp(pad.up, kA).normalize();
  ccdPosB.copy(pad.prev).lerp(pad.pos, kB);
  ccdNrmB.copy(pad.prevNormal).lerp(pad.normal, kB).normalize();
  ccdRgtB.copy(pad.prevRight).lerp(pad.right, kB).normalize();
  ccdUpB.copy(pad.prevUp).lerp(pad.up, kB).normalize();

  // v3.1.0-SRV2 · margen extra de detección SOLO en el vuelo del saque
  // (bola recién lanzada): tolerancia PEQUEÑA, sin golpes a distancia.
  const extra = pad.extraReach || 0;
  // REST2 · Asistencia en plano SOLO en swings vivos, bolas rápidas o vuelo
  // de saque. A baja velocidad (equilibrio/rodadura/botes lentos ≤ 1.2 m/s)
  // assistK = 0 → la zona de detección coincide al milímetro con la pala
  // visual (cero plataforma en el aire: adiós al halo invisible en reposo
  // y al peloteo lento que golpeaba donde no hay pala).
  const actSpeed = Math.max(pad.vel.length(), ball.vel.length());
  const assistK = pad.serveFlight ? 1 : THREE.MathUtils.clamp((actSpeed - 1.2) / 1.8, 0, 1);
  // CANTO1 · CANTO 1:1 REALISTA SIN HALO INVISIBLE EN RALLY (espec del dueño):
  // la pala CALIBRADA del jugador (mismo gate que G más abajo: who==='player'
  // && PADDLE_GEOM.calibrated) coincide en peloteo con su perímetro visual
  // real (RxReal/RyReal, hT) — el margen automático de 5 cm × assistK muere:
  // el radio efectivo del canto es estrictamente RxReal/RyReal + extraReach.
  // SOLO un poder activo (DIMS.hitAssistRadius > base normativa: Súper Pala /
  // GIGANTE lo elevan ×1,38 en caliente desde c12) re-enciende el halo legado
  // COMPLETO con su misma rampa assistK — la superficie de contacto del poder
  // queda byte a byte. extraReach (escalón de saque, c12) y la gracia FEEL1
  // intactos; IA y headless sin calibrar: byte a byte (golden test_fisica/c05).
  // Nota de la espec: Super Pala NO viaja por extraReach (ese canal es del
  // escalón de saque, c12 serveTier) sino por DIMS — el test 17 de
  // rest_fisica cubre AMBOS canales.
  const inPlane = pad.serveFlight
    ? SERVE_TUNE.serveFlightAssist
    : ((pad.who === 'player' && PADDLE_GEOM.calibrated)
      ? (DIMS.hitAssistRadius > HIT_ASSIST_BASE + 1e-9
        ? DIMS.hitAssistRadius * assistK     // poder activo: halo legado completo
        : 0)                                  // rally puro: canto 1:1 con el visual
      : DIMS.hitAssistRadius * assistK);      // IA/legado byte a byte (golden)
  // v3.1.1-FEEL1 · GRACE del saque: ventana viva ⇒ el radio en el plano
  // crece lateInPlane durante el barrido (lo que se ve, cuenta).
  const grace = pad.serveFlight && (ball.__serveGrace || 0) > 0;
  const assistRad = inPlane + extra + (grace ? SERVE_TUNE.lateInPlane : 0);

  // Radio de la HOJA en el plano: REST2 separa la HOJA VISUAL REAL (Rreal,
  // prioridad 1) del halo de asistencia (solo con swings vivos). El SDF
  // expansiona por el radio de la bola APARTE — equivalente al reach
  // antiguo (que sumaba ballR al radio del disco).
  // PAD1 · geometría REAL del GLB (solo pala del jugador CALIBRADA):
  // centro real de la hoja (bladeOffX/Y/Z), semiejes ELÍPTICOS (bladeRx/Ry)
  // y semigrosor medidos por calibratePaddleGeom. La IA y los entornos sin
  // GLB (calibrated=false) siguen EXACTOS en el camino legado (golden).
  const G = (pad.who === 'player' && PADDLE_GEOM.calibrated) ? PADDLE_GEOM : null;
  const bxG = G ? G.bladeOffX : 0;
  const byG = G ? G.bladeOffY : DIMS.bladeCenterUp;
  const bzG = G ? G.bladeOffZ : 0;
  const RxReal = G ? G.bladeRx : DIMS.bladeRadius;
  const RyReal = G ? G.bladeRy : DIMS.bladeRadius;
  const Rreal = DIMS.bladeRadius;
  const Rb = Rreal + assistRad;
  const hT = G ? G.bladeHalfT : CCD_TUNE.bladeHalfT;
  const rB = DIMS.ballRadius;

  // Centros de hoja en mundo: C = pos + rgt·bx + up·by + nrm·bz (con el GLB
  // el centro real vive DESVIADO del eje del grip — se mide, no se supone;
  // pala.glb: +23.9 mm en X). Sin calibrar: pos + up·bladeCenterUp legado.
  ccdC0.copy(ccdPosA).addScaledVector(ccdRgtA, bxG).addScaledVector(ccdUpA, byG).addScaledVector(ccdNrmA, bzG);
  ccdC1.copy(ccdPosB).addScaledVector(ccdRgtB, bxG).addScaledVector(ccdUpB, byG).addScaledVector(ccdNrmB, bzG);
  // --- segmento de la bola al espacio LOCAL de la pala ---
  ccdP.copy(tmpPrev).sub(ccdC0);
  const a0x = ccdP.dot(ccdRgtA), a0y = ccdP.dot(ccdUpA), a0z = ccdP.dot(ccdNrmA);
  ccdP.copy(ball.pos).sub(ccdC1);
  const b1x = ccdP.dot(ccdRgtB), b1y = ccdP.dot(ccdUpB), b1z = ccdP.dot(ccdNrmB);

  // PAD1 · Prioridad estricta sin solapes (3 volúmenes, spec defecto 2):
  // 1) Hoja visual real ELÍPTICA (semiejes medidos del GLB)
  // 2) Unión SÓLIDA mango (cápsula desplazada) + MANDO/puño (esfera del grip)
  //    — sin huecos ni saltos, el cuello del GLB es continuo
  // 3) Halo de asistencia (solo con asistencia activa y FUERA del corredor
  //    del mango — jamás inventa impactos junto al mango)
  // SRV1 · FIX del GOLPE FANTASMA del saque (regresión PAD1→PAD2, informe
  // del dueño: «la bola se queda pegada en la mano o cae directa al suelo»).
  // `t` nacía a 0 y en la pala CALIBRADA quedaba SIN asignar cuando el
  // barrido sólido falla (_solidHit.t = −1) y el halo de asistencia se salta
  // por el corredor del mango (inHandleZone: bola bajo el fondo de la hoja y
  // en su eje — el emplazamiento EXACTO de la bola de saque a partir de los
  // 3,5 cm de subida, tossMinRise). Con t=0 el `if (t < 0)` no salta y el
  // código reconstruía un impacto de hoja FANTASMA en el arranque del
  // subpaso: la bola se teleportaba a la cara con impulso de canto, c12 la
  // cantaba (hint_toss_high / hint_behind → resetToss → bola pegada a la
  // mano) o beginServeRally con salida basura (muerta al suelo). NETAAA
  // asignaba t en la PRIMERA instrucción (imposible el fantasma) — aquí t
  // arranca en −1: sin volumen ganador NO hay golpe (la gracia FEEL1 se
  // arma y el halo puede conectar legítimamente en el subpaso siguiente;
  // el diseño PAD1/PAD2 de prioridades y corredor queda intacto).
  let t = -1, onHandle = false;
  let rxHit = RxReal, ryHit = RyReal;
  let hitPart = 0;   // PAD2 · componente ganadora: 0 hoja · 1 mango A→B · 2 mando
  if (G) {
    // PAD2 · BARRIDO UNIFICADO en UNA pasada: d(p) = min(dBlade, dMangoAB,
    // dMando) − ballR. Garantiza encontrar el PRIMER impacto real aunque un
    // volumen oculte a otro (las etapas separadas se peleaban entre sí en la
    // línea de unión hoja↔mango: micro-teleports y contactos fantasma).
    sweepBallVsPaddleSolid(a0x, a0y, a0z, b1x, b1y, b1z, RxReal, RyReal, hT, G, rB);
    if (_solidHit.t >= 0) {
      t = _solidHit.t;
      hitPart = _solidHit.part;
      onHandle = hitPart !== 0;
      rxHit = RxReal;
      ryHit = RyReal;
    } else if (assistRad > 1e-4) {
      const inHandleZone = Math.abs(b1x - G.hanOffX) < (G.hanR + rB + 0.025) && b1y < -RyReal;
      if (!inHandleZone) {
        t = sweepBallVsBladeElliptic(a0x, a0y, a0z, b1x, b1y, b1z,
          RxReal + assistRad, RyReal + assistRad, hT, rB);
        if (t >= 0) { rxHit = RxReal + assistRad; ryHit = RyReal + assistRad; }
      }
    }
  } else {
    t = sweepBallVsBlade(a0x, a0y, a0z, b1x, b1y, b1z, Rreal, hT, rB);
    if (t < 0) {
      t = sweepBallVsCapsuleY(a0x, a0y, a0z, b1x, b1y, b1z,
        CCD_TUNE.hanY0, CCD_TUNE.hanY1, CCD_TUNE.hanR, rB);
      if (t >= 0) onHandle = true;
    }
    if (t < 0 && assistRad > 1e-4) {
      const inHandleZone = Math.abs(b1x) < (CCD_TUNE.hanR + rB + 0.025) && b1y < -Rreal;
      if (!inHandleZone) {
        t = sweepBallVsBlade(a0x, a0y, a0z, b1x, b1y, b1z, Rb, hT, rB);
        if (t >= 0) rxHit = Rb;
      }
    }
  }
  if (t < 0) {
    // v3.1.1-FEEL1 · armar la GRACE: golpe muy justo junto al borde, SOLO en
    // el vuelo del saque — misma condición que FEEL1 (pegada al plano en el
    // margen lateSkin y junto al borde en lateInPlane); la ventana caduca
    // sola (unos ms) y no inventa golpes a distancia.
    if (pad.serveFlight && !grace) {
      const reach0 = DIMS.bladeRadius + inPlane + extra;
      // el umbral incluye el radio de la bola (el SDF lo expansiona aparte,
      // pero el ARMADO se mide sobre el centro de la bola — semántica FEEL1:
      // reach antiguo = bladeR + ballR + asistencia)
      const nearBlade = Math.hypot(b1x, b1y) <=
        rB + reach0 + SERVE_TUNE.lateInPlane;
      const nearPlane = Math.abs(b1z) <= rB + SERVE_TUNE.skin +
        (extra ? SERVE_TUNE.skinServe : 0) + SERVE_TUNE.lateSkin;
      if (nearBlade && nearPlane) ball.__serveGrace = SERVE_TUNE.lateMs / 1000;
    }
    return false;
  }

  // ---- reconstrucción del impacto: pose de la pala en el instante t ----
  padPos.copy(ccdPosA).lerp(ccdPosB, t);
  ipNormal.copy(ccdNrmA).lerp(ccdNrmB, t).normalize();
  ipRight.copy(ccdRgtA).lerp(ccdRgtB, t).normalize();
  ipUp.copy(ccdUpA).lerp(ccdUpB, t).normalize();
  // Centro de la bola en el impacto y coordenadas locales (origen = agarre,
  // como el detector antiguo: lx en el plano, ly desde el agarre, dyy desde
  // el centro de la hoja).
  crossPoint.copy(tmpPrev).lerp(ball.pos, t);
  // PAD1 · centro real de la hoja en el instante t (con GLB: desviado del eje)
  ccdC1.copy(padPos).addScaledVector(ipRight, bxG).addScaledVector(ipUp, byG).addScaledVector(ipNormal, bzG);
  ccdP.copy(crossPoint).sub(ccdC1);
  const lx = ccdP.dot(ipRight);
  const dyy = ccdP.dot(ipUp);
  const ly = dyy + byG;   // altura del contacto desde el AGARRE (brazo de palanca)

  // Normal de contacto (spec C). Golpe «por la cara» (llegó a la cara, no
  // rozó el rim): normal de CARA firmada por POSICIÓN — idéntico al FEEL1
  // (en reposo la posición manda; una bola que se separa no contacta y el
  // flip por velocidad ya no teleporta nada). Rim LATERAL (entradas que el
  // detector antiguo perdía): gradiente del SDF = canto exacto.
  const lhz = a0z + (b1z - a0z) * t;
  // FIS2 · velocidad REAL de la superficie de la pala en el punto exacto
  // de impacto: v_grip + ω × r_contacto (antes sólo v_grip: el giro de la
  // muñeca no entraba en la reflexión, el suelo de salida ni la fricción)
  // PAD1 · brazo de palanca REAL desde el grip (ccdPos(t) → crossPoint):
  // con el GLB el contacto también vive desviado en el eje normal (bzG + lhz).
  // Sin calibrar: brazo legado (lx, ly) byte a byte.
  if (G) {
    tmpR.set(0, 0, 0)
      .addScaledVector(ipRight, bxG + lx)
      .addScaledVector(ipUp, ly)
      .addScaledVector(ipNormal, bzG + lhz);
  } else {
    tmpR.set(0, 0, 0).addScaledVector(ipRight, lx).addScaledVector(ipUp, ly);
  }
  tmpSurf.copy(pad.omega).cross(tmpR).add(pad.vel);

  relVel.copy(ball.vel).sub(tmpSurf);
  // REST1/REST2 · normal REAL de contacto: el mango usa el gradiente analítico
  // de SU cápsula (antes la normal de cara de la hoja — la cápsula fingía ser
  // un muro plano y las bolas rasantes rebotaban en direcciones inventadas);
  // canto de hoja = normal SDF del radio REAL golpeado (rHit: hoja visual o
  // halo de asistencia); cara = normal de cara firmada por posición.
  // PAD2 · en la pala CALIBRADA isFaceHit exige estar DENTRO del área real de
  // la hoja (qxRim ≤ 0): elimina el estante plano invisible fuera del borde
  // (en cuanto qxRim > 0 la normal se inclina suavemente siguiendo el canto).
  let isFaceHit = !onHandle && Math.abs(lhz) >= hT + rB * CCD_TUNE.faceK;
  if (G) {
    // qxRim: distancia 2D FIRMADA a la elipse real (rxHit/ryHit) en (lx, dyy)
    const k0e = Math.hypot(lx / rxHit, dyy / ryHit);
    const k1e = Math.hypot(lx / (rxHit * rxHit), dyy / (ryHit * ryHit));
    const qxRim = k0e > 1e-9 ? (k0e * (k0e - 1)) / Math.max(k1e, 1e-9) : -Math.min(rxHit, ryHit);
    isFaceHit = !onHandle && qxRim <= 0 && Math.abs(lhz) >= hT;
    // Normal LOCAL exacta según la componente GANADORA del barrido unificado:
    // 0 cara/canto de hoja elíptica · 1 cápsula orientada del mango A→B ·
    // 2 radial del mando desde su centro.
    if (hitPart === 1) {
      capsuleABNormalLocal(lx, dyy, lhz, G.hanAx, G.hanAy, G.hanAz, G.hanBx, G.hanBy, G.hanBz, ccdNL);
    } else if (hitPart === 2) {
      const gx2 = lx - G.gripOffX, gy2 = dyy - G.gripOffY, gz2 = lhz - G.gripOffZ;
      const gLen = Math.hypot(gx2, gy2, gz2);
      if (gLen > 1e-9) ccdNL.set(gx2 / gLen, gy2 / gLen, gz2 / gLen);
      else ccdNL.set(0, 0, 1);
    } else if (isFaceHit) {
      ccdNL.set(0, 0, lhz >= 0 ? 1 : -1);
    } else {
      bladeNormalEllipticLocal(lx, dyy, lhz, rxHit, ryHit, hT, ccdNL);
    }
    // PAD2 · SUAVIZADO DE COSTURA hoja↔mango: en la zona de unión cuello-hoja
    // (|dB − dH| < 5 mm) las dos normales se mezclan por CERCANÍA y se
    // normalizan — contacto 100 % continuo y predecible, sin saltos de 90°.
    if (hitPart !== 2) {
      const dB2 = sdfBladeElliptic(lx, dyy, lhz, RxReal, RyReal, hT);
      const dH2 = sdfCapsuleAB(lx, dyy, lhz, G.hanAx, G.hanAy, G.hanAz, G.hanBx, G.hanBy, G.hanBz, G.hanR);
      if (Math.abs(dB2 - dH2) < 0.005) {
        const wSum = dB2 + dH2;
        if (hitPart === 0) {
          capsuleABNormalLocal(lx, dyy, lhz, G.hanAx, G.hanAy, G.hanAz, G.hanBx, G.hanBy, G.hanBz, _solidN2);
          const wB = wSum > 1e-9 ? dH2 / wSum : 1;    // más cerca de la hoja ⇒ más hoja
          ccdNL.multiplyScalar(wB).addScaledVector(_solidN2, 1 - wB).normalize();
        } else {
          bladeNormalEllipticLocal(lx, dyy, lhz, RxReal, RyReal, hT, _solidN2);
          const wH = wSum > 1e-9 ? dB2 / wSum : 1;    // más cerca del mango ⇒ más mango
          ccdNL.multiplyScalar(wH).addScaledVector(_solidN2, 1 - wH).normalize();
        }
      }
    }
    tmpN.set(0, 0, 0)
      .addScaledVector(ipRight, ccdNL.x)
      .addScaledVector(ipUp, ccdNL.y)
      .addScaledVector(ipNormal, ccdNL.z);
  } else if (onHandle) {
    capsuleNormalLocal(lx, dyy, lhz, CCD_TUNE.hanY0, CCD_TUNE.hanY1, ccdNL);
    tmpN.set(0, 0, 0)
      .addScaledVector(ipRight, ccdNL.x)
      .addScaledVector(ipUp, ccdNL.y)
      .addScaledVector(ipNormal, ccdNL.z);
  } else if (isFaceHit) {
    tmpN.copy(ipNormal);
    if (lhz < 0) tmpN.negate();
  } else {
    bladeNormalLocal(lx, dyy, lhz, rxHit, hT, ccdNL);
    tmpN.set(0, 0, 0)
      .addScaledVector(ipRight, ccdNL.x)
      .addScaledVector(ipUp, ccdNL.y)
      .addScaledVector(ipNormal, ccdNL.z);
  }
  const vRelN = relVel.dot(tmpN);
  if (vRelN >= 0) return false;   // ya se separan: no es un golpe (spec F)

  /* ================================================================
   * r100/r101 · CONTACTO DE REPOSO pala-bola (el estándar Eleven).
   * r100 lo estrenó con umbral dual 0,95 (pala lenta) / 0,65 (pala
   * viva) y el dueño lo devolvió: «no has sabido resolver lo del
   * contacto de la bola parada y has estropeado los saques» — con
   * 0,95 la pala SECUESTRABA botes legítimos (botar la bola sobre la
   * pala moría al tercer toque; llegadas suaves quedaban pegadas en
   * pleno intercambio). r101: umbral ÚNICO 0,25 m/s — se posa SÓLO
   * una bola realmente quieta (el redil de gravedad por frame ~0,14
   * m/s a 72 Hz queda dentro: el apoyo re-captura en silencio cada
   * frame, sin trompicones) y todo lo que llegue con vida BOTA por la
   * vía de golpe normal (restitución, spin y suelo FEEL1 de siempre,
   * byte a byte). El transporte en stepPhysics (bloque r100) sigue
   * arrastrando la bola apoyada 1:1 y el swing la suelta limpio:
   * levantar la pala la lanza al aire — Eleven. */
  // r86 · P0-3 · la captura exige además PALA QUIETA (restPadSpeed, el mismo
  // test del cooldown en stepPhysics): un levantamiento con intención (scoop,
  // pala subiendo) atraviesa a la vía de golpe normal y el suelo escalado le
  // da el toque suave — antes el secuestro de reposo se lo quedaba MUDO
  // (por debajo de restEventMin ni evento ni árbitro: «golpear la bola por
  // debajo de la altura de la mesa falla»).
  // REST1 · Contacto de reposo (solo bola realmente lenta sobre cara superior
  // dentro de la hoja): la captura exige normal DE CARA SUPERIOR (tmpN.y > 0.35
  // — una bola rasante que roza el canto lateral ya no se secuestra), punto de
  // contacto dentro del disco útil (restBladeLim) y relVel lenta TOTAL (no sólo
  // la componente normal: una bola viva en diagonal entra por la vía de golpe).
  // REST2 · el disco útil de captura de reposo llega hasta 2 mm del borde
  // REAL (7,75 cm): la rodadura en stepPhysics llega hasta el borde exacto
  // (7,95 cm) — sin banda muerta trampa entre ambas zonas.
  const restBladeLim = DIMS.bladeRadius - 0.002;
  if (pad.who === 'player' && !pad.serveFlight && !onHandle &&
      !ball.__ghost &&                       // r144 · H6: la bola del RIVAL no se captura en reposo — mi pala quieta la MUTEABA (restTouch no lo consume nadie) y la mutaba mientras la autoridad del rival seguía volando → desync visual y disputas en cada dejada lenta
      !(ball.__ppRestLock > 0) &&            // PAD1: recién salida por el borde (restLock 70 ms) NO recaptura — cae al mango/mando y CHOCA
      tmpN.y > 0.35 &&                       // REST1: sólo cara superior mirando arriba
      Math.abs(lhz) >= hT &&
      (lx * lx + dyy * dyy) <= restBladeLim * restBladeLim &&
      -vRelN <= DIMS.paddleRestSpeed &&
      relVel.lengthSq() <= 0.65 * 0.65 &&    // REST1: bola realmente quieta (no rasante viva)
      pad.vel.lengthSq() <= SERVE_TUNE.restPadSpeed * SERVE_TUNE.restPadSpeed) {
    // Colocar estrictamente fuera del semigrosor de la hoja (hT + rB + 1 mm)
    // PAD2 · reconstrucción EXACTA con el centro REAL de la hoja (bxG/bzG):
    // lx/dyy viven en el frame centro-de-hoja del CCD — reconstruir desde el
    // grip SIN bxG desplazaba la captura 18,2 mm (pala.glb) con un salto de
    // ida y vuelta al tomar el apoyo (micro-teleport en la línea de unión).
    // Legado: bxG = bzG = 0 → byte a byte.
    ball.pos.copy(padPos).addScaledVector(tmpN, hT + rB + 0.001)
      .addScaledVector(ipRight, bxG + lx).addScaledVector(ipUp, ly)
      .addScaledVector(ipNormal, bzG);
    // anular la aproximación normal (la bola comparte la normal de la pala)
    ball.vel.addScaledVector(tmpN, -vRelN);
    const nuevo = ball.__ppRestIdx !== pad.index ||
      (ball.__ppRestT === undefined) || ball.__ppRestT > DIMS.paddleRestDrop;
    ball.__ppRestIdx = pad.index;
    ball.__ppRestSide = tmpN.dot(ipNormal) >= 0 ? 1 : -1;
    ball.__ppRestLx = lx;
    ball.__ppRestDy = dyy;
    ball.__ppRestT = 0;
    // REST1 · memoria del APOYO para la rodadura/despegue newtoniano:
    // velocidad normal de la superficie (detección de despegue) y su pico
    // (lanzar con la velocidad real acumulada), más la velocidad tangencial
    // de la superficie (inercia 2/5 de la esfera hueca).
    ball.__ppRestVN = tmpSurf.dot(tmpN);
    ball.__ppRestPeakVN = ball.__ppRestVN;
    ball.__ppRestSx = tmpSurf.x;
    ball.__ppRestSy = tmpSurf.y;
    ball.__ppRestSz = tmpSurf.z;
    if (nuevo) {
      ball.__ppRestPush = 0;   // r86 P0-4: apoyo NUEVO = compresión a cero
      events.push({ type: 'restTouch', speed: -vRelN, pos: crossPoint.clone() });
    }
    return true;   // padHit: el subpaso aplaza mesa/red (la bola está en la pala)
  }

  // v3.0.5 P1: PUNTO DULCE — offC: 0 = centro de la hoja, 1 = canto.
  // El canto pega «sordo» (menos restitución), dispersa y da menos efecto.
  // El anillo de asistencia del saque (fuera de la hoja) penalización fija
  // suave para no castigar el saque asistido; el mango, zona muerta moderada.
  const bladeDist = Math.hypot(lx, dyy);
  let offC;
  if (onHandle) offC = 0.8;
  else if (G) {
    // PAD1 · radio elíptico NORMALIZADO (0 = centro real de la hoja GLB,
    // 1 = canto real); fuera del disco (halo de asistencia) → 0.55 fijo.
    offC = Math.sqrt((lx / RxReal) * (lx / RxReal) + (dyy / RyReal) * (dyy / RyReal));
    if (offC > 1) offC = 0.55;
  } else if (bladeDist > DIMS.bladeRadius) offC = 0.55;
  else offC = bladeDist / DIMS.bladeRadius;
  // v3.0.5 · PALAS CON CARÁCTER: cara golpeada (+1 normal / −1 trasera) y
  // goma del jugador (null = IA o interruptor off → todo neutro como v2.x)
  const faceSide = tmpN.dot(ipNormal) >= 0 ? 1 : -1;
  // PAD1 · anti DOBLE GOLPE FANTASMA por la cara trasera al frenar el brazo
  // (v2.29): si la pala acaba de golpear con una cara y la bola vuelve por la
  // OPUESTA dentro de backFaceLockT (220 ms), el contacto no responde. Los
  // tres relojes son INDEPENDIENTES: physLockT (física), backFaceLockT
  // (cara trasera) y cooldown (evento/árbitro) ya no se pisan.
  if (pad.backFaceLockT > 0 && pad.lastFaceSide !== 0 &&
      faceSide !== pad.lastFaceSide && !onHandle) {
    return false;
  }
  const PK = (DIMS.physicsRealism >= 0.5) ? paddlePerkFor(pad.who, faceSide) : null;
  const ctl = PK ? PK.control : 1;
  const FIS = DIMS.physicsRealism >= 0.5;

  // FIS2 · ESPONJA NO LINEAL (goma tensor real):
  //  · toques suaves (< 1,5 m/s): la esponja ABSORBE (e ≈ 0,68) — dejadas
  //    y bloqueos ya no catapultan;
  //  · golpe medio (~4 m/s): catapulta de goma (e ≈ 0,85);
  //  · smash (> 8 m/s): bottoming-out contra la madera (e ≈ 0,90).
  // Curva smoothstep sobre la velocidad de impacto; con FIS off la
  // restitución queda EXACTA como v2.x (invariante del interruptor).
  const impactSpeed = -vRelN;
  let spongeRest = DIMS.paddleRestitution;
  if (FIS) {
    const tSponge = THREE.MathUtils.clamp((impactSpeed - 0.8) / 6.5, 0, 1);
    spongeRest = 0.68 + 0.22 * (tSponge * tSponge * (3 - 2 * tSponge));
  }

  const ePad = spongeRest * (PK ? PK.power : 1) *
               (1 - (FIS ? DIMS.edgeRestLoss : 0) * offC * offC / ctl);

  // PAD2 · CAÍDA NATURAL POR EL BORDE / ROCES SUAVES EN MANGO: bajo 0.28 m/s
  // con pala quieta la restitución decae a 0 (rampa lineal hasta 0.73 m/s)
  // para que la bola RUEDA sobre el canto redondeado / el mango y caiga limpia
  // bajo la gravedad — sin microbotes al caer por el perímetro. Sólo en
  // contactos que NO son de cara limpia (canto/cuello/mango/mando) o que
  // acaban de salir del apoyo de reposo. Regla inquebrantable: SOLO en la
  // pala del jugador CALIBRADA (G) — la IA y el camino legado quedan byte a
  // byte (golden bd20988e intacto).
  const slowPad = pad.vel.lengthSq() <= SERVE_TUNE.restPadSpeed * SERVE_TUNE.restPadSpeed;
  let eEff = ePad;
  if (FIS && G && pad.who === 'player' && !pad.serveFlight && slowPad &&
      (!isFaceHit || onHandle || (ball.__ppRestLock || 0) > 0)) {
    const bounceK = THREE.MathUtils.clamp((impactSpeed - 0.28) / 0.45, 0, 1);
    eEff = ePad * bounceK;
  }

  // BLOC1 · PARTE 0 — CIERRE DE CUELLO (spec del dueño): la ZONA CENTRAL
  // del mango/cuello (onHandle, hitPart ≠ 0) con impacto LENTO deja de dar
  // el «empujoncito». Disparador operativo: onHandle && impactSpeed < 1.2
  // (aclaración del punto 1 de la spec — el umbral RELATIVO ya cubre el
  // caso pala lenta del encabezado, y una bola VIVA sobre el mango sigue
  // botando como exige el arnés REST test 4). Sólo en la pala del JUGADOR
  // CALIBRADA (G): la IA y el camino legado quedan byte a byte (golden).
  //  · eEff = 0: el rebote elástico muere (la normal del cuello ya no
  //    catapulta la bola hacia arriba);
  //  · SIN exitFloor (ya lo era: el suelo es sólo de golpes de cara), SIN
  //    edgeJitter (estructuralmente imposible aquí: el jitter exige
  //    impactSpeed > 1.5), SIN imán/imanAim (gate más abajo) y SIN impulso
  //    de lanzamiento/despegue;
  //  · SOLO amortiguación: freno tangencial suave tras la reflexión.
  const handleSoft = !!(G && onHandle && impactSpeed < 1.2);
  if (handleSoft) eEff = 0;

  // Reflexión física EXACTA contra la superficie real (tmpSurf ya lleva
  // v_grip + ω × r_contacto: el empuje de la mano y el giro de la muñeca
  // entran por la puerta física — el bloque padN «con cuerpo» de r113
  // sobraba y se retira con la misma energía que aportaba).
  ball.vel.addScaledVector(tmpN, -(1 + eEff) * vRelN);

  // BLOC1 · PARTE 0 · AMORTIGUACIÓN LIMPIA del cuello: con eEff = 0 la
  // componente normal ya no rebota; el roce tangencial pierde parte de su
  // velocidad relativa (freno suave, JAMÁS se invierte: el freno nunca
  // cambia el signo del deslizamiento) — la bola se frena deslizando sobre
  // el mango sin saltos hacia arriba ni salida lanzada. Cero allocations:
  // tmpT es el temporal preasignado del módulo.
  if (handleSoft) {
    tmpT.copy(relVel).addScaledVector(tmpN, -vRelN);
    const slipSoft = tmpT.length();
    if (slipSoft > 1e-4) {
      const freno = Math.min(slipSoft * 0.45, slipSoft);
      ball.vel.addScaledVector(tmpT, -freno / slipSoft);
    }
  }

  // v3.0.5 P1: bamboleo del canto — golpes cerca del borde dispersan.
  // REST2 · escalado por ENERGÍA del impacto: sólo con impacto > 1.5 m/s y
  // proporcional — los roces lentos de canto o mango ya no disparan el
  // bamboleo (fin del zumbido y de las dispersiones inventadas).
  if (FIS && offC > 0.7 && impactSpeed > 1.5) {
    const jEnergy = THREE.MathUtils.clamp((impactSpeed - 1.5) / 4.0, 0, 1);
    const j = DIMS.edgeJitter * jEnergy * (offC - 0.7) / 0.3 / ctl;
    ball.vel.x += (Math.random() * 2 - 1) * j;
    ball.vel.z += (Math.random() * 2 - 1) * j;
  }

  // Velocidad mínima de salida para jugabilidad (golpes siempre sólidos).
  // v3.1.0-SRV2 · en el VUELO DEL SAQUE el suelo es serveMinExit: un roce
  // sale flojo y el árbitro lo juzga (falta) — el suelo pleno de 2,3 m/s
  // disfrazaba los roces como saques válidos.
  // v3.1.1-FEEL1 · el suelo es de los GOLPES, no del rebote (requisito del
  // dueño): escala con la velocidad de la pala — quieta => sin suelo y los
  // botes decaen con la restitución natural hasta pararse; swing real =>
  // suelo pleno de 2,3 m/s INTACTO (el resto del juego no cambia).
  const vn = ball.vel.dot(tmpN);
  // FIS2 · el suelo escala con la velocidad de la SUPERFICIE de contacto
  // (tmpSurf: v_grip + ω × r_contacto) — respeta los botes pasivos en
  // reposo (superficie quieta → sin suelo) igual que hacía pad.vel, pero
  // ahora la muñeca en giro también sostiene el golpe
  const surfSpeed = tmpSurf.length();
  // REST2 · el suelo es SOLO de los golpes de CARA (isFaceHit && !onHandle):
  // en canto o mango el suelo es 0 — un roce lento JAMÁS sale lanzado por
  // un suelo artificial (fin de los lanzamientos erráticos del canto).
  let exitFloor = 0;
  if (isFaceHit && !onHandle) {
    if (pad.serveFlight) {
      exitFloor = SERVE_TUNE.serveMinExit;
    } else {
      const floorK = THREE.MathUtils.clamp(
        (surfSpeed - SERVE_TUNE.exitFloorFrom) /
        (SERVE_TUNE.exitFloorTo - SERVE_TUNE.exitFloorFrom), 0, 1);
      exitFloor = DIMS.minExitSpeed * floorK;
    }
  }
  if (vn < exitFloor) ball.vel.addScaledVector(tmpN, exitFloor - vn);

  // FIS2 · ASISTENCIA DIRECCIONAL CONFIGURABLE (evolución del r113): la
  // mezcla hacia el swing ahora depende de DIMS.aimAssist (0 = manual puro,
  // 0.12 = sutil) y sigue a la velocidad de la SUPERFICIE real (tmpSurf),
  // no sólo al desplazamiento del grip. Puertas intactas: jugador only,
  // nunca en vuelo de saque, sólo en intercambio y con FIS.
  if (DIMS.aimAssist > 0 && pad.who === 'player' && !pad.serveFlight &&
      pad.intercambio !== false && FIS) {
    if (surfSpeed > 2.5) {
      const kAim = DIMS.aimAssist * Math.min(1, (surfSpeed - 2.5) / 6);
      tmpAim.copy(tmpSurf); tmpAim.y = 0;
      if (tmpAim.lengthSq() > 1e-6) {
        tmpAim.normalize();
        tmpAim2.set(ball.vel.x, 0, ball.vel.z);
        const spH = tmpAim2.length();
        if (spH > 1e-4) {
          tmpAim2.divideScalar(spH).lerp(tmpAim, kAim).normalize();
          // guardia: el giro JAMÁS invierte el sentido de cruce (la salida
          // hacia el lado rival se conserva: mismo signo de z)
          if (tmpAim2.z * ball.vel.z >= 0) {
            ball.vel.x = tmpAim2.x * spH;
            ball.vel.z = tmpAim2.z * spH;
          }
        }
      }
    }
  }

  // Límite de velocidad
  const sp = ball.vel.length();
  if (sp > DIMS.maxBallSpeed) ball.vel.multiplyScalar(DIMS.maxBallSpeed / sp);

  // FIS2 · Efecto por velocidad de superficie REAL: tmpSurf ya es la
  // velocidad del punto de contacto (v_grip + ω × r_contacto, medida al
  // inicio del impacto) — fuera la aproximación ω × (up·bladeCenterUp) ×
  // paddleWristSpin: el barrido de muñeca real imprime el lift/slice.
  tmpS.copy(tmpSurf).cross(tmpN).multiplyScalar(DIMS.spinImpulse);
  // v3.6.36 · SÚPER EFECTO: ×2 al brush GENERADO por el golpe del jugador
  // (pad.ppEfectoMul lo pone el núcleo SOLO con el poder activo) — NUNCA
  // al giro acumulado que ya traía la bola — con tope de seguridad 2×
  // spinMax. Sin poder el multiplicador es 1: física IDÉNTICA (golden).
  // v3.6.47 · EL EFECTO SOLO VIVE EN EL INTERCAMBIO (spec del dueño, r55):
  // «SOLO debe aplicar el efecto durante el intercambio de pelotas NUNCA
  // sobre el saca ni mío ni del rival» — con la pala EN VUELO DE SAQUE
  // (pad.serveFlight, mi saca) o FUERA DEL RALLY (pad.intercambio en false:
  // ventana del rival, arkanoid, punto muerto) la pala es HONESTA: sin
  // brush ×2, sin marca, sin clasificación — todo juego normal.
  const eMul = (pad.ppEfectoMul || 1) > 1 && !pad.serveFlight &&
    pad.intercambio !== false ? pad.ppEfectoMul : 1;
  const eTope = DIMS.spinMax * (eMul > 1 ? (DIMS.efectoSpinTope || 2) : 1);
  if (eMul > 1) tmpS.multiplyScalar(eMul);
  if (tmpS.length() > eTope) tmpS.setLength(eTope);

  if (FIS) {
    // v3.0.5 P1a · REVERSIÓN PARCIAL del spin entrante: la goma NO limpia el
    // efecto que llega — lo invierte parcialmente (−35 %) y el brush nuevo se
    // suma. Bloquear un topspin devuelve la bola «cargada» (lucha contra el
    // efecto en lugar de borrarlo). El punto dulce atenúa el brush nuevo.
    const spinMul = (PK ? PK.spin : 1) *
                    (1 - DIMS.edgeSpinLoss * offC * offC / ctl);
    // FIS2 · ATENUACIÓN RESIDUAL LEVE (0.15: conserva un 15 % del giro
    // entrante en su signo) — la INVERSIÓN física la hace ahora el impulso
    // de Coulomb sobre la superficie real; el brush nuevo se suma.
    ball.spin.multiplyScalar(0.15).addScaledVector(tmpS, spinMul);
    // v3.6.36 · tope de seguridad sobre el RESULTADO con el súper efecto
    // activo (reversión −35 % del giro entrante + brush duplicado) y
    // MARCA de la bola: Magnus y bote amplificados hasta que la IA la
    // golpee (c06 limpia la marca) o el efecto acabe.
    if (eMul > 1) {
      if (ball.spin.length() > eTope) ball.spin.setLength(eTope);
      ball.ppEfecto = true;
    }

    // v3.0.5 P1b · FRICCIÓN TANGENCIAL de la goma (impulso de contacto con
    // I de cascarón, m_eff = 2/5·m): rozar ARRASTRA la bola, no sólo le da
    // efecto. Deslizamiento de la superficie de contacto incluyendo el giro
    // de la bola (por eso el bloque del topspin «lucha»: Δω de reversión).
    tmpM.copy(ball.vel).sub(tmpSurf);                       // relativa pala↔bola
    tmpT.copy(ball.spin).cross(tmpD.copy(tmpN).multiplyScalar(-DIMS.ballRadius));
    tmpM.add(tmpT);                                         // + superficie por giro
    tmpM.addScaledVector(tmpN, -tmpM.dot(tmpN));            // parte tangencial
    const slip = tmpM.length();
    if (slip > 1e-4) {
      // PAD1 · AGARRE DE GOMA EN ROCES LENTOS (spec tarea 3b): a < 2.5 m/s la
      // goma MUERDE de verdad — boost de arrastre hasta ×1.65 y techo de
      // Coulomb ×1.7 — cepillar la bola botándola en la pala genera giro
      // visible al instante. Golpes rápidos (≥ 2.5 m/s): boost 1 y mu
      // original — byte a byte con el golden de siempre.
      const lowBrushBoost = 1 + 0.65 *
        THREE.MathUtils.clamp(1 - impactSpeed / 2.5, 0, 1);
      const muEff = DIMS.rubberMu * (impactSpeed < 2.5 ? 1.7 : 1.0);
      // FIS2 · el agarre de la goma crece con la COMPRESIÓN de la esponja
      // (golpe fuerte = más goma mordida) y el techo usa la restitución
      // REAL del golpe (ePad) sobre la velocidad de impacto
      const compGrip = 0.75 + 0.45 *
        THREE.MathUtils.clamp(impactSpeed / 5.0, 0, 1);
      const gripR = DIMS.rubberGrip * compGrip * (PK ? PK.spin : 1) / ctl;
      let dv = slip * 0.42 * gripR * lowBrushBoost;
      const cap = muEff * (1 + eEff) * impactSpeed;   // PAD2 · techo con la restitución EFECTIVA
      if (dv > cap) dv = cap;
      tmpM.setLength(-dv);                                  // Δv tangencial
      ball.vel.add(tmpM);
      // Δω = −(3/2r)·(N × Δv): el mismo roce que arrastra imprime el giro
      ball.spin.addScaledVector(tmpD.copy(tmpN).cross(tmpM), -1.5 / DIMS.ballRadius);
    }
  } else {
    ball.spin.copy(tmpS);
    if (eMul > 1) ball.ppEfecto = true;   // v3.6.36: bola marcada
  }

  // v3.6.46 · CLASIFICACIÓN del SPIN (ronda 54, spec del dueño): con el
  // Súper Efecto activo, el movimiento REAL de la pala al golpear decide
  // el tipo — barrido de abajo hacia arriba = TOPSPIN (liftado), de arriba
  // hacia abajo = BACKSPIN (cortado), lateral = SIDESPIN (lado del barrido,
  // +x = derecha del jugador). Golpe SIN barrido claro (recto o por debajo
  // del umbral) no lleva tipo: bote FÍSICO PURO (el acople ×2,4 de la r51
  // quedó RETIRADO en la r57 — un bote amplificado podía salir «amable»
  // y favorecer al rival; la ventaja del bote es SÓLO la firma tipificada).
  // El tipo viaja en la bola y lo traduce el BOTE en c05/collideTable; la
  // marca la limpia la IA al devolver.
  if (eMul > 1) {
    const pvx = pad.vel.x, pvy = pad.vel.y;
    const avx = Math.abs(pvx), avy = Math.abs(pvy);
    if (Math.max(avx, avy) <= (DIMS.efectoTipoUmbral || 0.55)) {
      ball.ppEfectoTipo = '';
      ball.ppEfectoLado = 0;
    } else if (avy >= avx) {
      ball.ppEfectoTipo = pvy > 0 ? 'top' : 'back';
      ball.ppEfectoLado = 0;
    } else {
      ball.ppEfectoTipo = 'side';
      ball.ppEfectoLado = pvx > 0 ? 1 : -1;
    }
  } else {
    ball.ppEfectoTipo = '';
    ball.ppEfectoLado = 0;
  }
  // v3.6.49 · PALA HONESTA TOTAL (bug del dueño, r57: «persiste más allá
  // del tiempo indicado»): un golpe SIN poder activo (eMul = 1) MATA la
  // marca vieja que la bola pudiera arrastrar (ventana expirada, saque,
  // rebote loco). La marca nace SOLO de un golpe con la ventana viva y
  // muere con el reloj (c12/_efectoFin), con la devolución de la IA (c06)
  // y con CUALQUIER golpe honesto — jamás sobrevive a los 10 s.
  if (eMul <= 1 && ball.ppEfecto) ball.ppEfecto = false;

  // REST2 · Colocar bola ESTRICTAMENTE FUERA del volumen SDF (elimina la
  // re-penetración en el siguiente subpaso): mango → fuera de la cápsula REAL
  // (hanR + rB + 3 mm a lo largo de su normal analítica); cara → tangente a
  // la cara (hT + rB + 2 mm); canto/esquina → empuje exacto desde crossPoint
  // hacia fuera del SDF del radio golpeado (conserva lhz).
  if (G) {
    // PAD2 · RECOLOCACIÓN SIN TELEPORTS para la pala calibrada: SDF unificado
    // exacto en el punto de contacto → dCur = min(dB, dH, dG) − rB.
    const dB3 = sdfBladeElliptic(lx, dyy, lhz, RxReal, RyReal, hT);
    const dH3 = sdfCapsuleAB(lx, dyy, lhz, G.hanAx, G.hanAy, G.hanAz, G.hanBx, G.hanBy, G.hanBz, G.hanR);
    const dG3 = Math.hypot(lx - G.gripOffX, dyy - G.gripOffY, lhz - G.gripOffZ) - G.gripR;
    const dCur = Math.min(dB3, dH3, dG3) - rB;
    if (isFaceHit && !onHandle) {
      // cara: tangente a la cara (1,5 mm — sin re-empujar dentro del mango)
      const front = hT + DIMS.ballRadius + 0.0015;
      ball.pos
        .copy(padPos)
        .addScaledVector(tmpN, front)
        .addScaledVector(ipRight, bxG + lx)
        .addScaledVector(ipUp, byG + dyy)
        .addScaledVector(ipNormal, bzG);
    } else {
      // canto, cuello, mango o mando: empuje desde crossPoint por la normal de
      // contacto, ACOTADO a 12 mm — cualquier efecto de teleportación a otra
      // zona de la pala es físicamente imposible.
      const clearMargin = impactSpeed < 0.45 ? 0.0004 : 0.0018;
      const pushOut = Math.min(0.012, Math.max(0, -dCur) + clearMargin);
      ball.pos.copy(crossPoint).addScaledVector(tmpN, pushOut);
    }
  } else if (onHandle) {
    const cy = Math.max(CCD_TUNE.hanY0, Math.min(CCD_TUNE.hanY1, dyy));
    ball.pos
      .copy(padPos)
      .addScaledVector(ipUp, DIMS.bladeCenterUp + cy)
      .addScaledVector(tmpN, CCD_TUNE.hanR + DIMS.ballRadius + 0.003);
  } else if (isFaceHit) {
    const front = hT + DIMS.ballRadius + 0.002;
    ball.pos
      .copy(padPos)
      .addScaledVector(tmpN, front)
      .addScaledVector(ipRight, bxG + lx)
      .addScaledVector(ipUp, byG + dyy)
      .addScaledVector(ipNormal, bzG);
  } else {
    // Canto o esquina: empuje exacto desde crossPoint hacia fuera del SDF
    const dCur = sdfBlade(lx, dyy, lhz, rxHit, hT) - rB;
    ball.pos.copy(crossPoint).addScaledVector(tmpN, Math.max(0, -dCur) + 0.002);
  }
  // r100 · un GOLPE rompe cualquier apoyo previo (el transporte r100 en
  // stepPhysics jamás persigue una bola ya golpeada)
  ball.__ppRestIdx = -1;
  ball.__ppRestT = 0;

  // v3.6.49 · SÚPER IMÁN — GUÍA DE TIRO EN EL GOLPE (spec literal r57):
  // la trayectoria real del golpe se prolonga hacia la mitad rival y se
  // CLAMPA dentro de la mesa (LA corrección de dirección del dueño);
  // computeShotVelocityReal — el solver de la casa, con arrastre real y
  // despeje de red garantizado, el mismo que usa la IA — reconstruye la
  // velocidad para BOTAR EXACTAMENTE en el objetivo (bote correcto
  // asegurado). Potencia: piso fuerte + empuje ×1,2 con tope honesto.
  // GUARDAS: sólo pala del jugador (ppImanAim la arma el núcleo SOLO con
  // la ventana viva), NUNCA en vuelo de saque (serveFlight), NUNCA fuera
  // del rally (intercambio) y sólo tiros hacia la mitad rival (vel.z <
  // −0,4): el saque propio y los tiros hacia atrás son juego normal.
  // Simuladores y golden jamás lo ven (ventana apagada — patrón r56).
  if (pad.ppImanAim && pad.who === 'player' && !pad.serveFlight &&
      pad.intercambio !== false && !handleSoft &&
      ball.vel.z < (DIMS.imanAimVzMin || -0.4)) {
    const tz0 = DIMS.tableCenterZ -
      DIMS.tableHalfLength * (DIMS.imanAimProfundidad || 0.62);
    let tx0 = ball.pos.x + ball.vel.x * ((tz0 - ball.pos.z) / ball.vel.z);
    const lim0 = DIMS.tableHalfWidth - DIMS.ballRadius - 0.05;
    tx0 = THREE.MathUtils.clamp(tx0, -lim0, lim0);   // LA corrección de dirección
    _imObjetivo.set(tx0, DIMS.tableTopY + DIMS.ballRadius, tz0);
    const sp0 = ball.vel.length();
    const vMax0 = Math.min(DIMS.maxBallSpeed * (DIMS.imanAimTopeFrac || 0.8),
      Math.max(sp0 * (DIMS.imanAimEmpuje || 1.2), DIMS.imanAimPisoVel || 9.5));
    const D0 = Math.hypot(_imObjetivo.x - ball.pos.x, _imObjetivo.z - ball.pos.z);
    const T0 = THREE.MathUtils.clamp(D0 / (vMax0 * 0.82), 0.32, 0.85);
    // FIS2 · topspin CONTROLADO del misil guiado: el solver recibe la
    // rotación (−32 rad/s) y traza con Magnus/arrastre reales — la bola
    // CONSERVA giro (rotación visual + bote agresivo) en vez de salir
    // muerta como antes (spin nulo)
    ball.spin.set(-32, 0, 0);
    ball.vel.copy(computeShotVelocityReal(ball.pos, _imObjetivo, T0, vMax0, ball.spin));
    ball.ppEfecto = false;               // el imán manda la trayectoria: bola limpia
    ball.ppEfectoTipo = '';
    ball.ppEfectoLado = 0;
    imanAimUsado = true;
  }

  // v3.7.1-FEEL2 · AVANCE POST-IMPACTO: el contacto ocurrió en el instante
  // t del subpaso, pero la pala se renderiza al final del frame — en smashes
  // la pala visual ATRAVIESA la bola 1-2 frames. Consumir el resto del
  // subpaso (1 - t)·h con la velocidad de salida ya calculada despega la
  // bola de la pala EN EL MISMO frame. Sin h (rutas legadas/wrapper) no hace
  // nada: comportamiento anterior byte a byte.
  if (h > 0 && t < 0.999) {
    ball.pos.addScaledVector(ball.vel, (1 - t) * h);
  }

  // v3.1.1-FEEL1 · el evento (audio, háptica, árbitro, contadores) sólo
  // existe si el impacto es de verdad: los micro-contactos de REPOSO (botes
  // decrecientes sobre pala quieta) son mudos y no alimentan a nadie. En el
  // VUELO DEL SAQUE el evento SIEMPRE emite: el árbitro y la conversión del
  // lanzamiento necesitan ver TAMBIÉN los roces flojos (semántica SRV2).
  // r144 · H3 (agente de física, 9ª pasada): el evento AHORA EMITE SIEMPRE
  // que la física aplicó impulso (soft: true por debajo de restEventMin) —
  // antes un cierre 0.25-0.35 m/s aplicaba el impulso REAL sin registrar:
  // lastHitter no cambiaba, rallyHits no subía y el HIT no salía por red →
  // el rival seguía simulando la bola sin mi toque (divergencia garantizada
  // del fantasma y claims de lados opuestos). El flag soft deja el nivel
  // sensorial en manos de quien lo consume.
  // REST1 · Cooldown escalado: completo (0.24 s) en golpes de rally
  // (>= 2.5 m/s) y toques de mango; reducido proporcionalmente en toques
  // suaves de peloteo para que levantar la pala tras un bote bajo JAMÁS
  // atraviese la bola (el cooldown largo era la ventana del túnel).
  // REST2 · nunca 0 ms en canto/mango (0.08 s: la bola de roce lento cae
  // limpia sin ráfaga de subpasos); en cara el suelo es 25 ms — menor que
  // el vuelo mínimo de cualquier bote > 0.25 m/s (~36 ms), pero impide
  // absolutamente el re-disparo en subpasos consecutivos.
  // PAD1 · TRES RELOJES SEPARADOS (spec defecto 3) al cerrar el contacto:
  //  · physLockT — bloqueo FÍSICO mínimo: en peloteo lento la solidez espera
  //    SOLO esto (10 ms cara · 35 ms mango/canto): levantar la pala sobre un
  //    microbote NUNCA atraviesa la hoja.
  //  · backFaceLockT — sin doble golpe fantasma por la cara trasera (220 ms
  //    en golpes de cara vivos ≥ 1.5 m/s, 50 ms en el resto).
  //  · cooldown — enfriamiento de EVENTO/ÁRBITRO: si ya estaba vivo, este
  //    toque es soft y NO renueva la regla (ruleBlocked). El bloqueo físico
  //    y el enfriamiento del árbitro ya no se pisan.
  // BLOC1 · PARTE 0 · el contacto SOSTENIDO del cuello (handleSoft: la bola
  // ya no sale despedida, se APOYA contra el mango) usa la ventana CORTA de
  // la cara (10 ms): con los 35 ms del mango la bola caería en libertad
  // 2-3 subpasos (≈ 6 mm de hundimiento por ciclo — hormigueo visible).
  // Con 10 ms el ciclo de apoyo es ≈ 0.5 mm: resting liso contra el cuello.
  // Los golpes VIVOS de mango/canto (≥ 1.2 m/s) conservan su 35 ms intacto.
  pad.physLockT = handleSoft ? 0.010 : (onHandle || !isFaceHit) ? 0.035 : 0.010;
  pad.backFaceLockT = (isFaceHit && !onHandle && impactSpeed >= 1.5) ? 0.22 : 0.05;
  pad.lastFaceSide = isFaceHit ? faceSide : 0;
  const ruleBlocked = pad.cooldown > 0;
  if (!ruleBlocked) {
    if (onHandle || !isFaceHit) {
      pad.cooldown = impactSpeed >= 2.5 ? DIMS.paddleHitCooldown : 0.06;
    } else {
      pad.cooldown = impactSpeed >= 2.5
        ? DIMS.paddleHitCooldown
        : Math.max(0.03, DIMS.paddleHitCooldown * (impactSpeed / 2.5));
    }
  }
  // FIS2 · el evento lleva offC (punto dulce 0 = centro, 1 = canto) para
  // la firma háptica; speed = impactSpeed (mismo valor, nombre del spec).
  // PAD1 · ruleBlocked marca SOFT: el impulso físico SÍ se aplicó (r144 H3:
  // el evento emite siempre que hubo impulso — lastHitter/HIT por red) pero
  // el árbitro no lo cuenta y c12 lo deja mudo (micro-roces sin sonido).
  events.push({ type: 'paddle', who: pad.who, speed: impactSpeed, offC,
    soft: ruleBlocked || !(pad.serveFlight || impactSpeed >= SERVE_TUNE.restEventMin),
    pos: ball.pos.clone(), paddleIndex: pad.index, imanAim: imanAimUsado });
  return true;
}

/* ================================================================
 * r102 · §6 DEL ESTUDIO · APOYO PERSISTENTE EN MESA (micro-solver
 * compliant). Consume SOLVER_TUNE. La bola en apoyo NO rebota por
 * impulso: contacto continuo muelle-amortiguador en la vertical
 * (F = k·δ + c·δ̇, F ≥ 0, gravitación incluida UNA vez: el vuelo
 * RK4 ya aplicó la suya y aquí se compensa) y fricción de Coulomb
 * REGULARIZADA sobre el deslizamiento del cascarón con el MISMO
 * convenio de bounceOnTable (ux = vx + r·ωz, uz = vz − r·ωx, acoplo
 * Δω = (3/2r)·Δv). La bola se posa, RUEDA con su efecto real
 * (topspin acelera y rueda, backspin frena), responde al empuje en
 * continuo y sale rodando por el borde. El árbitro ve UN bote (el
 * de la entrada) — ningún evento mientras dura el apoyo.
 * Cero asignaciones; ~40 escalares por subpaso (presupuesto 20 µs).
 * ================================================================ */
function apoyoMesa(ball, h) {
  const topR = DIMS.tableTopY + DIMS.ballRadius;
  const { pos, vel, spin } = ball;
  // despegues: voló (golpe de pala), rodó fuera del tablero o quedó en vuelo
  if (pos.y > topR + SOLVER_TUNE.mesaDespega ||
      Math.abs(pos.x) > DIMS.tableHalfWidth + DIMS.ballRadius * 0.5 ||
      Math.abs(pos.z - DIMS.tableCenterZ) > DIMS.tableHalfLength) {
    ball.__ppMesa = 0;
    return;
  }
  const delta = topR - pos.y;                        // penetración (≥0 en contacto)
  if (delta < -0.012) { ball.__ppMesa = 0; return; } // teletransporte/reset: fuera
  // vertical: el RK4 ya metió la gravedad — se compensa y aquí manda el muelle
  vel.y -= DIMS.gravity * h;
  const dDot = -vel.y;                               // velocidad de compresión
  let Fn = SOLVER_TUNE.mesaK * delta;
  if (delta > 0 && dDot > 0) Fn += SOLVER_TUNE.mesaC * dDot;
  if (Fn < 0) Fn = 0;
  vel.y += (DIMS.gravity + Fn) * h;
  // tangencial: Coulomb regularizado sobre el deslizamiento del cascarón
  const r = DIMS.ballRadius;
  const ux = vel.x + r * spin.z;
  const uz = vel.z - r * spin.x;
  const uLen = Math.hypot(ux, uz);
  if (uLen > 1e-6) {
    const Ft = Math.min(SOLVER_TUNE.mesaMu * Fn, SOLVER_TUNE.mesaKT * uLen);
    const dvx = -Ft * (ux / uLen) * h;
    const dvz = -Ft * (uz / uLen) * h;
    vel.x += dvx;
    vel.z += dvz;
    const kAc = (BOTE_TUNE.cascaronAcoplo / r);
    spin.x += -kAc * dvz;
    spin.z += +kAc * dvx;
  }
  // rodadura: resistencia lineal al deslizamiento residual (se posa sin vibrar)
  const rr = Math.max(0, 1 - SOLVER_TUNE.mesaRueda * h);
  vel.x *= rr;
  vel.z *= rr;
  ball.__ppMesa += h;
}

function collideTable(ball, prevY, prev, events) {
  // v2.98: el ASEDIO juega SIN mesa (sólo la mesita de madera del
  // módulo): la bola puede DESACTIVAR la mesa del núcleo igual que
  // hace con la red (ball.ignoreNet)
  if (ball.ignoreTable) return;
  const topR = DIMS.tableTopY + DIMS.ballRadius;
  const { pos, vel, spin } = ball;
  const C = DIMS.tableCenterZ;
  // r144 · H2 (agente de física, 9ª pasada): la huella se evalúa con la
  // X/Z INTERPOLADAS en la fracción del cruce vertical — antes usaba la
  // posición de FIN de subpaso: una bola que cruzaba el plano dentro de
  // la huella y salía de ella en el mismo subpaso (smash ≥ ~9.6 m/s)
  // perdía el bote y caía al suelo → causa out/noret en un extremo y
  // bote válido en el otro (h más fino) → atribución opuesta del punto.
  const fC = (pos.y - prevY) !== 0 ? (topR - prevY) / (pos.y - prevY) : 0;
  const xC = prev.x + (pos.x - prev.x) * fC;
  const zC = prev.z + (pos.z - prev.z) * fC;
  const inX = Math.abs(xC) <= DIMS.tableHalfWidth + DIMS.ballRadius * 0.5;
  const inZ = Math.abs(zC - C) <= DIMS.tableHalfLength;

  if (vel.y < 0 && prevY >= topR && pos.y < topR && inX && inZ && !ball.__ppMesa) {
    pos.y = topR;
    const impact = -vel.y;
    // v3.6.46 · con TIPO claro (top/back/side) el bote lleva la FIRMA
    // tipificada de abajo. Las bolas marcadas SIN tipo bote FÍSICO PURO:
    // v3.6.49 (r57, regla del dueño «la ventaja del bote sólo es para el
    // jugador, el perjudicado siempre es el rival») RETIRA el acople
    // ×2,4 de la r51 — un bote amplificado dependía del giro real y
    // podía salir amable (bola muerta o bote alto y cómodo) y BENEFICIAR
    // AL RIVAL. La ventaja del efecto en los botes es hoy SÓLO la firma
    // tipificada, que siempre castiga: top acelera y achica, back mata
    // el ritmo en su campo, side patada lateral a perseguir.
    // v3.6.47 · «siempre en el bote sobre la MESA DEL RIVAL» (spec r55):
    // TODO el Súper Efecto vive SOLO en la mitad del rival (z < C); un
    // bote en NUESTRA mitad (mishit, bola loca) es juego normal.
    const boteRival = pos.z < C;
    // r102 · §6 · impacto FLOJO ⇒ APOYO PERSISTENTE (micro-solver compliant):
    // el impulso rebotaría hasta el infinito (rest 0,935 → micro-bote zombi
    // que además goteaba pocks r66); el apoyo muelle-amortiguador lo POSA,
    // lo hace RODAR con su efecto real y responde al empuje en continuo.
    // El evento de bote sale igual abajo (el árbitro cuenta el contacto).
    if (impact < SOLVER_TUNE.mesaEnter) {
      ball.__ppMesa = 1e-6;
      vel.y = 0;
    } else if (DIMS.physicsRealism >= 0.5) {
      // v3.0.5-FIS1 · P2: bote físico con deslizamiento (slip-coupled)
      bounceOnTable(vel, spin, impact);
    } else {
      vel.y = impact * DIMS.tableRestitution;
      vel.x *= DIMS.tableFriction;
      vel.z *= DIMS.tableFriction;
      applyBounceSpin(vel, spin);
    }
    // v3.6.46 · SPIN TIPIFICADO — el bote traduce el giro (spec literal
    // del dueño, ronda 54):
    //   TOPSPIN  → «al botar la pelota sale muy acelerada hacia delante
    //              del bote» (y baja: bote tenso de ataque);
    //   BACKSPIN → «la pelota prácticamente se queda parada con muy poca
    //              velocidad» (bola muerta en la mesa del rival);
    //   SIDESPIN → «dependiendo del lado exagera el bote en la dirección
    //              del efecto» (patada lateral proporcional al vuelo).
    // v3.6.47 · las tres firmas SOLO en la mitad del RIVAL (boteRival).
    if (boteRival && ball.ppEfectoTipo === 'top') {
      const vz0 = vel.z;
      if (Math.abs(vz0) > 1e-3) {
        const fwd = vz0 > 0 ? 1 : -1;
        vel.z = fwd * Math.min(
          Math.abs(vz0) * (DIMS.efectoBoteTopAvance || 1.55) + 0.4,
          DIMS.maxBallSpeed);
        vel.y *= (DIMS.efectoBoteTopVy || 0.62);
      }
    } else if (boteRival && ball.ppEfectoTipo === 'back') {
      vel.z *= (DIMS.efectoBoteBackH || 0.16);
      vel.x *= (DIMS.efectoBoteBackFx || 0.35);
      vel.y *= (DIMS.efectoBoteBackVy || 0.32);
    } else if (boteRival && ball.ppEfectoTipo === 'side') {
      const lado = ball.ppEfectoLado || 1;
      const kick = THREE.MathUtils.clamp(
        Math.abs(vel.z) * (DIMS.efectoBoteSideKick || 0.42),
        0.45, DIMS.efectoBoteSideMax || 1.5);
      vel.x += lado * kick;
    }
    events.push({ type: 'table', side: pos.z > C ? 'player' : 'ai', speed: impact, pos: pos.clone() });
    return;
  }

  const botY = DIMS.tableTopY - DIMS.tableThickness - DIMS.ballRadius;
  if (vel.y > 0 && prevY <= botY && pos.y > botY && inX && inZ) {
    pos.y = botY;
    vel.y = -vel.y * 0.45;
    spin.multiplyScalar(0.5);
    return;
  }

  const insideSlab =
    Math.abs(pos.x) < DIMS.tableHalfWidth + DIMS.ballRadius &&
    Math.abs(pos.z - C) < DIMS.tableHalfLength + DIMS.ballRadius &&
    pos.y > DIMS.tableTopY - DIMS.tableThickness - DIMS.ballRadius &&
    pos.y < topR;
  if (insideSlab && !ball.__ppMesa) {
    // r102 §6 · una bola EN APOYO descansa a topR−δ (dentro de la banda por
    // definición): no es «dentro de la losa» — el micro-solver la gobierna.
    // r86 · P0-5 · resolución por MÍNIMA PENETRACIÓN en los TRES ejes (x, z
    // e y-arriba/y-abajo): una bola golpeada desde debajo del tablero (o
    // soltada dentro de la banda) sale por la cara más CERCANA — antes sólo
    // se resolvía x/z y la bola era expulsada DE LADO aunque el fondo estuviese
    // a un centímetro («golpear la bola por debajo de la altura de la mesa
    // falla»: la pala la mandaba arriba y la mesa la teleportaba lateral).
    // Los cantos de siempre se conservan: el eje y sólo gana cuando su
    // penetración es ESTRICTAMENTE menor que x y z.
    const penX = DIMS.tableHalfWidth + DIMS.ballRadius - Math.abs(pos.x);
    const penZ = DIMS.tableHalfLength + DIMS.ballRadius - Math.abs(pos.z - C);
    const botY = DIMS.tableTopY - DIMS.tableThickness - DIMS.ballRadius;
    const penUp = topR - pos.y;            // salir por ENCIMA (queda sobre la mesa)
    const penDown = pos.y - botY;          // salir por DEBAJO (queda bajo la mesa)
    let eje = 'x';
    let penMin = penX;
    if (penZ < penMin) { penMin = penZ; eje = 'z'; }
    if (penUp < penMin) { penMin = penUp; eje = 'up'; }
    if (penDown < penMin) { penMin = penDown; eje = 'down'; }
    if (eje === 'x') {
      pos.x += Math.sign(pos.x) * penX;
      vel.x *= -0.45;
    } else if (eje === 'z') {
      pos.z = C + Math.sign(pos.z - C) * (DIMS.tableHalfLength + DIMS.ballRadius);
      vel.z *= -0.45;
    } else if (eje === 'up') {
      pos.y = topR;                        // emerge SOBRE la mesa y ahí cae/bota
      vel.y = -Math.abs(vel.y) * 0.45;
    } else {
      pos.y = botY;                        // devuelve POR DEBAJO (la mesa bloquea)
      vel.y = -Math.abs(vel.y) * 0.45;
    }
    spin.multiplyScalar(0.6);
    // Regla ITTF: tocar el canto cuenta como bote válido
    // r62: el evento lleva edge:true — el sonido del CANTO es el «ping»
    // metálico con cola (muestra física propia en c03.tableEdge)
    events.push({ type: 'table', edge: true, side: pos.z > C ? 'player' : 'ai', speed: 1.5, pos: pos.clone() });
  }
}

function collideNet(ball, prevZ, prev, events) {
  const { pos, vel, spin } = ball;
  const nz = DIMS.tableCenterZ;
  const from = prevZ - nz;
  const to = pos.z - nz;
  if (from > 0 === to > 0) return;
  // r144 · H1 (agente de física, 9ª pasada): la banda de la cinta se
  // evalúa con la Y/X INTERPOLADAS en la fracción de cruce del plano
  // (el patrón que simulateBounceUntilTable ya usa) — antes se miraba
  // la posición de FIN de subpaso: un smash que cruzaba DENTRO de la
  // banda pero acababa el subpaso por encima de netTopY+r atravesaba la
  // cinta sin evento (y a otro framerate la misma trayectoria daba
  // roce) → causas opuestas en los dos extremos, disputas espurias y
  // la bola atravesando la red visualmente.
  const f = (pos.z - prevZ) !== 0 ? (nz - prevZ) / (pos.z - prevZ) : 0;
  const yC = prev.y + (pos.y - prev.y) * f;
  const xC = prev.x + (pos.x - prev.x) * f;
  if (Math.abs(xC) > DIMS.netHalfWidth) return;
  if (yC <= DIMS.tableTopY || yC >= DIMS.netTopY + DIMS.ballRadius) return;

  // FIS2 · la velocidad de impacto en la red se mide ANTES de modificar
  // vel.z (antes el evento reportaba |vel.z| POST-rebote: un roce suave
  // sonaba/háptica como un cruce fuerte)
  const impactZ = Math.abs(vel.z);
  // BLOC1 · PARTE 3.2 · el roce de la red lleva TAMBIÉN su componente
  // tangencial medida en el MISMO instante que impactZ (antes de tocar
  // vel) — c03 modula la resonancia corta de la tela (roce vs seco).
  const tangNet = Math.hypot(vel.x, vel.y);
  if (yC < DIMS.netTopY) {
    pos.z = nz + Math.sign(from) * (DIMS.ballRadius + 0.004);
    vel.z *= -0.18;
    vel.x *= 0.55;
    vel.y *= 0.75;
    spin.multiplyScalar(0.4);
    events.push({ type: 'net', speed: impactZ, tang: tangNet, pos: pos.clone() });
  } else {
    vel.z *= 0.35;
    vel.y *= 0.4;
    spin.multiplyScalar(0.5);
    events.push({ type: 'net', speed: impactZ, tang: tangNet, pos: pos.clone() });
  }
}

function collideWorld(ball, events) {
  const { pos, vel, spin } = ball;
  const r = DIMS.ballRadius;

  // r144 · H4: el flag de asentamiento silencioso se limpia al volver a
  // volar (>1 cm sobre el suelo) para que el PRÓXIMO aterrizaje emita.
  if (pos.y > r + 0.01) ball.__floorRest = 0;
  if (pos.y < r && vel.y < 0) {
    const impact = -vel.y;
    pos.y = r;
    // r74 · ZONA MUERTA DEL SUELO (el «sonido de la bola con el bote
    // infinito» del dueño): una bola en reposo vuelve a tocar el suelo CADA
    // SUBPASO — la gravedad la hunde unas centésimas, la colisión la
    // devuelve y cada toque disparaba un «thud» (y un evento con su
    // pos.clone(): basura por frame). Con bola APARCADA bajo el suelo
    // (salas de campeonato) además rebotaba hacia la sala en bucle.
    // Ahora, con impacto despreciable la bola SE POSA: sin evento, sin
    // sonido, sin rebote fantasma. Un bote real (>= 0,3 m/s ≈ caída de
    // 4,6 mm — el golden de física juega con velocidades de metros/segundo)
    // suena exactamente igual que siempre.
    if (impact < 0.3) {
      vel.y = 0;
      vel.x *= 0.9;
      vel.z *= 0.9;
      spin.multiplyScalar(0.5);
      // r144 · H4 (agente de física, 9ª pasada): el asentamiento silencioso
      // emitía CERO floor — el árbitro nunca veía el punto y el rallye
      // quedaba colgado para siempre (bola posada en el suelo sin bote
      // válido). UN evento por aterrizaje: el flag se limpia cuando la bola
      // vuelve a volar (r > 1 cm) o al botar de verdad. Fuera del rallye el
      // árbitro lo ignora (bolas aparcadas de salas de campeonato).
      if (!ball.__floorRest) {
        ball.__floorRest = 1;
        events.push({ type: 'floor', speed: impact, pos: pos.clone() });
      }
    } else {
      vel.y = impact * 0.45;
      vel.x *= 0.85;
      vel.z *= 0.85;
      spin.multiplyScalar(0.35);
      ball.__floorRest = 0;
      events.push({ type: 'floor', speed: impact, pos: pos.clone() });
    }
  }
  // v2.101: ball.ignoreWalls — las PRUEBAS al AIRE LIBRE (asedio del oeste)
  // juegan SIN los muros invisibles de la sala (roomHalfX ±3,05 tapaba las
  // dianas de los edificios extremos: la bola rebotaba/explotaba ANTES de
  // llegar). El SUELO sigue siempre activo (la bomba estalla en la arena).
  if (!ball.ignoreWalls) {
    if (pos.y > DIMS.roomHeight - r && vel.y > 0) {
      pos.y = DIMS.roomHeight - r;
      vel.y *= -0.4;
      events.push({ type: 'wall', speed: Math.abs(vel.y), pos: pos.clone() });
    }
    for (const sx of [-1, 1]) {
      if (pos.x * sx > DIMS.roomHalfX - r && vel.x * sx > 0) {
        pos.x = sx * (DIMS.roomHalfX - r);
        vel.x *= -0.4;
        events.push({ type: 'wall', speed: Math.abs(vel.x), pos: pos.clone() });
      }
    }
    if (pos.z > DIMS.roomBackZ - r && vel.z > 0) {
      pos.z = DIMS.roomBackZ - r;
      vel.z *= -0.4;
      events.push({ type: 'wall', speed: Math.abs(vel.z), pos: pos.clone() });
    }
    if (pos.z < DIMS.roomFrontZ + r && vel.z < 0) {
      pos.z = DIMS.roomFrontZ + r;
      vel.z *= -0.4;
      events.push({ type: 'wall', speed: Math.abs(vel.z), pos: pos.clone() });
    }
  }

  if (
    Math.abs(pos.x) > 30 || Math.abs(pos.z) > 30 || pos.y < -5 ||
    !Number.isFinite(pos.x) || !Number.isFinite(pos.y) || !Number.isFinite(pos.z)
  ) {
    // r86 · P0-6 · el punto de rescate sale de la huella del tablero: antes
    // teleportaba a (0 · 0,5 · centro de mesa) — DEBAJO del tablero y dentro
    // de su huella — y la bola reaparecía oculta y empujada lateralmente por
    // la banda insideSlab («no funciona y desaparece la bola»). Ahora nace
    // VISIBLE detrás de la línea de fondo del jugador, a la altura del pecho.
    pos.set(0, 1.0, DIMS.tableCenterZ + DIMS.tableHalfLength + 0.5);
    vel.set(0, 0, 0);
    // r74 · SIN evento: el rescate es un TELETRANSPORTE, no un bote — sonar
    // aquí era uno de los «thud» fantasma del bote infinito (la bola
    // aparcada a -10 m saltaba aquí y caía botando audible e invisible).
  }
}

/* ---------- v3.6.49 (ronda 57) · SÚPER IMÁN REESCRITO — GUÍA DE TIRO ----------
 *  El dueño retira el gancho y el freno («olvidemos el efecto anterior de
 *  atracción y ralentización»): el nuevo Súper Imán «asegura que nuestros
 *  ataques den SIEMPRE en la mesa del rival corrigiendo su dirección y
 *  permitiendo golpes muy fuertes y a gran velocidad; aunque la dirección
 *  sea errónea (siempre que se dirija hacia la parte de la mesa rival)
 *  acertarán sobre su mesa mediante una corrección de su trayectoria…
 *  el poder asegura un bote correcto sobre la mesa del rival (10 segundos
 *  de duración)».
 *  La mecánica ya NO es un campo por subpaso: es GUÍA DE TIRO EN EL GOLPE
 *  y vive DENTRO de collidePaddleSweep (ver el bloque r57 allí): el
 *  solver de la casa computeShotVelocityReal reconstruye la velocidad para
 *  botar EN LA MESA DEL RIVAL con despeje de red garantizado. Sin marcas
 *  por subpaso, sin gasto de cargas por asistencia — la ventana vive SUS
 *  10 s (regla del dueño) y el golden de física jamás la ve. */
const _imObjetivo = new THREE.Vector3();   // objetivo de la guía del imán

/* r100 · TEMPORALES del transporte del apoyo (una pasada por frame: CERO
 * asignaciones en el camino caliente). */
const _rsBase = new THREE.Vector3();
const _rsN = new THREE.Vector3();
const _rsG = new THREE.Vector3();
const _rsSlip = new THREE.Vector3();
const _rsOm = new THREE.Vector3();
// r103 · §6 REAL · tmps del apoyo en el MUNDO (superficie de la pala bajo la bola)
const _rsSurf = new THREE.Vector3();
const _rsU = new THREE.Vector3();
const _rsOff = new THREE.Vector3();

export function stepPhysics(dt, ball, paddles, events, extra) {
  /* ================================================================
   * REST1 · FÍSICA DEL APOYO REESCRITA (rodadura real + despegue
   * newtoniano). La bola apoyada en la pala del jugador ya no es un
   * glue soldado: es una ESFERA HUECA (I = 2/3·m·r²) rodando sobre la
   * cara — acelera cuesta abajo con a_t = (3/5)·g_t + (2/5)·a_surf,t
   * (rueda desde cualquier inclinación sutil, sin girar clavada en el
   * sitio), cabalga la cara mientras ésta la empuja (aceleración
   * ascendente = acompañamiento) y DESPEGA NEWTONIANAMENTE cuando la
   * superficie deja de sostenerla (deceleración / pala vertical o boca
   * abajo): conserva su velocidad pico real y sale DELANTE de la cara
   * actual — nunca la atraviesa y el cooldown corto (40 ms) evita el
   * secuestro inverso. Mientras rueda, los subpasos de vuelo NO
   * ejecutan (el barrido CCD la re-capturaría n veces por frame
   * aplastando su rodadura): guardia _restPinned con drenaje de
   * cooldown/gracia y extra(). Despegues: pala ausente/glitch,
   * rodó fuera del disco, suelo/mesa bajo la bola.
   * Cero asignaciones: reutiliza los tmps _rs* de siempre.            */
  let _restPinned = false;
  if (ball.__ppRestIdx >= 0) {
    let rp = null;
    for (const p of paddles) if (p && p.index === ball.__ppRestIdx) { rp = p; break; }
    if (!rp || !rp.active || rp.who !== 'player' || rp.glitchT > 0) {
      ball.__ppRestIdx = -1;
      ball.__ppRestPush = 0;
    } else {
      ball.__ppMesa = 0;
      _rsN.copy(rp.normal).multiplyScalar(ball.__ppRestSide || 1);
      _rsG.set(0, DIMS.gravity, 0);
      const gn = _rsG.dot(_rsN);                    // negativa si la cara mira arriba
      const Fn = -gn;                               // soporte gravitatorio normal
      _rsG.addScaledVector(_rsN, -gn);              // gravedad tangencial (cuesta abajo)

      // PAD1 · geometría REAL del GLB para el apoyo (centro de hoja medido:
      // desviado del eje del grip) — legado byte a byte sin calibrar.
      const Gr = (rp.who === 'player' && PADDLE_GEOM.calibrated) ? PADDLE_GEOM : null;
      const bxR = Gr ? Gr.bladeOffX : 0;
      const byR = Gr ? Gr.bladeOffY : DIMS.bladeCenterUp;
      const bzR = Gr ? Gr.bladeOffZ : 0;
      const hTR = Gr ? Gr.bladeHalfT : CCD_TUNE.bladeHalfT;

      const rCx = ball.__ppRestLx || 0, rCy = ball.__ppRestDy || 0;
      _rsOff.set(0, 0, 0)
        .addScaledVector(rp.right, bxR + rCx)
        .addScaledVector(rp.up, byR + rCy)
        .addScaledVector(rp.normal, bzR);
      _rsSurf.copy(rp.vel);
      if (rp.omega && rp.omega.lengthSq() > 1e-8) {
        _rsOm.copy(rp.omega).cross(_rsOff);
        _rsSurf.add(_rsOm);
      }

      // Aceleración normal de la superficie de la pala (detección newtoniana de despegue)
      const vSurfN = _rsSurf.dot(_rsN);
      const prevVN = (ball.__ppRestVN !== undefined) ? ball.__ppRestVN : vSurfN;
      const aN = dt > 1e-5 ? (vSurfN - prevVN) / dt : 0;
      const FnEff = Fn + aN;
      const prevBallN = ball.vel.dot(_rsN);

      // PAD1 · el acople tangencial con la superficie lo hace ahora la
      // FRICCIÓN REAL de goma (u_c con ω dentro, impulso + par exactos):
      // fuera el parche simplificado del delta de superficie (2/5).

      // ¿La pala se puso vertical/boca abajo o deceleró hacia abajo/arriba dejando despegar la bola?
      const wantsLiftOff = (Fn <= 0.15) ||
        (FnEff <= 0 && (prevBallN - vSurfN) > 0.07);

      if (wantsLiftOff) {
        // DESPEGUE LIMPIO: conserva la velocidad acumulada de la bola (pico del impulso)
        // y la sitúa estrictamente delante de la cara actual sin cooldown largo.
        const launchN = Math.max(prevBallN, ball.__ppRestPeakVN || prevBallN);
        const curN = ball.vel.dot(_rsN);
        if (launchN > curN) ball.vel.addScaledVector(_rsN, launchN - curN);
        if (launchN > 0.45) {
          // Ligera devolución elástica de la esponja comprimida durante el impulso
          ball.vel.addScaledVector(_rsN, Math.min(0.35, launchN * 0.12));
        }
        _rsBase.copy(rp.pos)
          .addScaledVector(rp.right, bxR)
          .addScaledVector(rp.up, byR)
          .addScaledVector(rp.normal, bzR);
        ball.pos.copy(_rsBase)
          .addScaledVector(rp.right, rCx)
          .addScaledVector(rp.up, rCy)
          .addScaledVector(_rsN, hTR + DIMS.ballRadius + 0.004);
        ball.__ppRestIdx = -1;
        ball.__ppRestPush = 0;
        ball.__ppRestT = 0;
        rp.cooldown = 0.04;                         // solo 40 ms anti-chatter (no 240 ms)
        if (launchN > 0.65) {
          const offC = Math.min(1, Math.hypot(rCx, rCy) / DIMS.bladeRadius);
          events.push({
            type: 'paddle', who: rp.who, speed: launchN, offC,
            soft: launchN < 1.0, pos: ball.pos.clone(),
            paddleIndex: rp.index, imanAim: false,
          });
        }
      } else {
        // PAD1 · RODADURA REAL con ROZAMIENTO DE GOMA (Coulomb ω↔v, spec
        // tarea 3a): el deslizamiento del punto de contacto — velocidad
        // tangencial + ω × (−r·N) — se convierte en impulso tangencial y
        // par de giro EXACTOS de cascarón hueco (μ goma = 1.05, 2/5 anula
        // el deslizamiento en 1 paso). El spin ya no se borra con un lerp:
        // EVOLUCIONA físicamente — una bola con giro que cae en la goma
        // MUERDE y rueda/patea; al inclinar la pala el rozamiento la hace
        // girar sin borrarle el spin; al mover la pala lateralmente la goma
        // la arrastra y la hace rotar al instante.
        ball.vel.addScaledVector(_rsG, dt);           // gravedad tangencial (dt pleno)
        // Componente normal: la bola cabalga presionada sobre la cara acelerando con ella
        ball.vel.addScaledVector(_rsN, vSurfN - ball.vel.dot(_rsN));

        // Deslizamiento REAL del punto de contacto: u_c = (v − v_surf)_t + ω × (−r·N)
        _rsU.copy(ball.vel).sub(_rsSurf);
        _rsU.addScaledVector(_rsN, -_rsU.dot(_rsN));
        _rsOm.copy(_rsN).multiplyScalar(-DIMS.ballRadius);
        _rsSlip.crossVectors(ball.spin, _rsOm);
        _rsSlip.addScaledVector(_rsN, -_rsSlip.dot(_rsN));
        _rsU.add(_rsSlip);                            // u_c total
        const ucLen = _rsU.length();
        if (ucLen > 1e-6) {
          // Fricción tangencial real de goma de ping pong (μ = 1.05)
          const maxDv = 1.05 * Math.max(FnEff, 0.5) * dt;
          const idealDv = 0.4 * ucLen;                // 2/5 anula el deslizamiento en 1 paso
          const dv = Math.min(maxDv, idealDv);
          _rsSlip.copy(_rsU).multiplyScalar(-dv / ucLen);   // Δv de la bola
          ball.vel.add(_rsSlip);
          // Par exacto de cascarón hueco: Δω = −(3/2r)·(N × Δv)
          _rsOm.crossVectors(_rsN, _rsSlip).multiplyScalar(-1.5 / DIMS.ballRadius);
          ball.spin.add(_rsOm);
        }

        // Resistencia suave a la rodadura (histéresis de la goma) sobre el
        // avance relativo REAL v_t = (ball.vel − v_surf)_t...
        _rsU.copy(ball.vel).sub(_rsSurf);
        _rsU.addScaledVector(_rsN, -_rsU.dot(_rsN));
        const uLen = _rsU.length();
        if (uLen > 1e-5) {
          const damp = Math.exp(-1.2 * dt);
          ball.vel.addScaledVector(_rsU, -(1 - damp));
          _rsU.multiplyScalar(damp);                  // v_t real para el avance
        }

        // Avance del punto de apoyo en coordenadas locales de la hoja (v_t real)
        const lx2 = rCx + _rsU.dot(rp.right) * dt;
        const dy2 = rCy + _rsU.dot(rp.up) * dt;
        // REST2/PAD1 · la rodadura llega hasta el borde REAL de la hoja:
        // ELIPSE del GLB para el jugador calibrado (rx/ry medidos), disco
        // legado en los demás — sin banda muerta trampa.
        const sale = Gr
          ? ((lx2 / Gr.bladeRx) * (lx2 / Gr.bladeRx) +
             (dy2 / Gr.bladeRy) * (dy2 / Gr.bladeRy)) > 1
          : (lx2 * lx2 + dy2 * dy2 > DIMS.bladeRadius * DIMS.bladeRadius);
        // PAD2 · detección TEMPRANA del cuello del mango durante la rodadura
        // (_restPinned): con el GLB calibrado, la cápsula orientada A→B del
        // mango puede asomar DENTRO de la elipse (casquete ≤ 2 mm tras el
        // recorte anti-salto). Si la bola rodando la toca (dHanRest ≤ 1 mm),
        // suelta el apoyo ANTES de que pueda enterrarse en el mango — jamás
        // se teleporta al salir de la hoja: el subpaso con el SDF unificado
        // + roll-off inelástico (eEff = 0) la guía suavemente alrededor del
        // borde o contra el mango.
        let salePad2 = false;
        if (Gr) {
          const zLocal = (ball.__ppRestSide || 1) * (hTR + DIMS.ballRadius + 0.001);
          const dHanRest = sdfCapsuleAB(lx2, dy2, zLocal,
            Gr.hanAx, Gr.hanAy, Gr.hanAz, Gr.hanBx, Gr.hanBy, Gr.hanBz, Gr.hanR) - DIMS.ballRadius;
          if (dHanRest <= 0.001) salePad2 = true;
        }

        if (sale || salePad2) {
          // PAD1 · CAÍDA LIMPIA POR EL BORDE SIN COOLDOWN: la bola rodó más
          // allá del borde real (o toca el cuello del mango) — se actualiza su
          // posición AL BORDE rebasado (sobre la cara, fuera del semigrosor) y
          // SOLO se arma ball.__ppRestLock (impide la RE-CAPTURA de reposo):
          // SIN cooldown — si cae por el cuello hacia el mango/mando, CHOCA
          // INMEDIATAMENTE con ellos (jamás atraviesa).
          // PAD2 (calibrado) · reproyección SUAVE a hT + rB + 0.4 mm (por
          // DEBAJO de la altura de rodadura de 1 mm — jamás un saltito hacia
          // arriba de 2 mm) y restLock 0.08 s. Legado (sin GLB): byte a byte
          // PAD1 (2 mm / restLock 0.07 s).
          _rsBase.copy(rp.pos)
            .addScaledVector(rp.right, bxR)
            .addScaledVector(rp.up, byR)
            .addScaledVector(rp.normal, bzR);
          ball.pos.copy(_rsBase)
            .addScaledVector(rp.right, lx2)
            .addScaledVector(rp.up, dy2)
            .addScaledVector(_rsN, hTR + DIMS.ballRadius + (Gr ? 0.0004 : 0.002));
          ball.__ppRestIdx = -1;
          ball.__ppRestPush = 0;
          ball.__ppRestT = 0;
          ball.__ppRestLock = Gr ? 0.08 : 0.07;
        } else {
          ball.__ppRestLx = lx2;
          ball.__ppRestDy = dy2;
          ball.__ppRestT = 0;
          ball.__ppRestVN = vSurfN;
          ball.__ppRestPeakVN = vSurfN > prevVN
            ? Math.max(ball.__ppRestPeakVN || 0, vSurfN)
            : vSurfN;
          ball.__ppRestSx = _rsSurf.x;
          ball.__ppRestSy = _rsSurf.y;
          ball.__ppRestSz = _rsSurf.z;

          // Reproyección exacta a la superficie real de la hoja (hT + rB + 1 mm)
          _rsBase.copy(rp.pos)
            .addScaledVector(rp.right, bxR)
            .addScaledVector(rp.up, byR)
            .addScaledVector(rp.normal, bzR);
          ball.pos.copy(_rsBase)
            .addScaledVector(rp.right, lx2)
            .addScaledVector(rp.up, dy2)
            .addScaledVector(_rsN, hTR + DIMS.ballRadius + 0.001);

          // PAD1 · el giro de rodadura ya lo imprime la FRICCIÓN REAL de goma
          // (acople ω↔v de arriba): fuera el lerp cinemático que borraba el
          // spin entrante — la bola conserva y acopla su efecto físico.

          // Guardia por si el jugador hunde la pala apoyada contra la mesa o el suelo
          const topR = DIMS.tableTopY + DIMS.ballRadius;
          const hitFloor = ball.pos.y < DIMS.ballRadius;
          const hitTable = !ball.ignoreTable &&
            ball.pos.y < topR &&
            Math.abs(ball.pos.x) <= DIMS.tableHalfWidth + DIMS.ballRadius &&
            Math.abs(ball.pos.z - DIMS.tableCenterZ) <= DIMS.tableHalfLength + DIMS.ballRadius;
          if (hitFloor || hitTable) {
            ball.__ppRestIdx = -1;
            ball.__ppRestPush = 0;
          } else {
            _restPinned = true;
          }
        }
      }
    }
  }

  // Mientras la bola rueda apoyada en la pala, no ejecutar los subpasos de vuelo/re-captura
  // (evita que collidePaddleSweep la recapture n veces por frame destruyendo su rodadura).
  if (_restPinned) {
    // PAD1 · drenaje de los TRES relojes + restLock también durante el apoyo
    for (const p of paddles) {
      if (p.cooldown > 0) p.cooldown = Math.max(0, p.cooldown - dt);
      if (p.physLockT > 0) p.physLockT = Math.max(0, p.physLockT - dt);
      if (p.backFaceLockT > 0) p.backFaceLockT = Math.max(0, p.backFaceLockT - dt);
    }
    if (ball.__ppRestLock > 0) ball.__ppRestLock = Math.max(0, ball.__ppRestLock - dt);
    if (ball.__serveGrace > 0) ball.__serveGrace = Math.max(0, ball.__serveGrace - dt);
    if (extra) extra(ball, events);
    return;
  }

  // PAD1 · el restLock de borde (0.07 s) vive en TIEMPO FÍSICO: drena con el
  // dt real del frame (una vez por llamada, antes de los subpasos).
  if (ball.__ppRestLock > 0) ball.__ppRestLock = Math.max(0, ball.__ppRestLock - dt);

  const n = Math.max(1, Math.min(96, Math.ceil(dt / MAX_SUBSTEP_DT)));
  const h = dt / n;

  for (let i = 0; i < n; i++) {
    // PAD1 · drenaje de los TRES relojes por subpaso (física h real)
    for (const p of paddles) {
      if (p.cooldown > 0) p.cooldown -= h;
      if (p.physLockT > 0) p.physLockT = Math.max(0, p.physLockT - h);
      if (p.backFaceLockT > 0) p.backFaceLockT = Math.max(0, p.backFaceLockT - h);
    }

    tmpPrev.copy(ball.pos);
    const prevY = ball.pos.y;
    const prevZ = ball.pos.z;

    // r102 · §7.5 · VUELO RK4 (el estudio): gravedad + arrastre + Magnus con
    // orden 4 — MISMA ecuación que consumen el predictor de la IA y el solver
    // de saque (simulateBounceUntilTable): doctrina v3.0.5-FIS1 intacta.
    integraVuelo(ball.pos, ball.vel, ball.spin, h, ball.dragMul,
      ball.ppEfecto ? (DIMS.efectoMagnusMul || 1.5) : 1);   // v3.6.36: bola marcada
    // r102 · §6 · APOYO PERSISTENTE EN MESA: impactos flojos y rodadura con
    // el micro-solver compliant (muelle + Coulomb del cascarón). Cero coste
    // en vuelo libre (el flag __ppMesa solo vive en apoyos).
    if (ball.__ppMesa) apoyoMesa(ball, h);
    // v3.6.49 (r57): FUERA el campo por subpaso del imán — la guía de tiro
    // del Súper Imán vive ahora EN EL GOLPE (collidePaddleSweep, bloque
    // r57) y el golden de física no ve nada nuevo aquí.

    // v2.29: si la pala golpea en este subpaso, la bola se RECOLOCA sobre la
    // cara de la pala: evaluar mesa/red/suelo EN ESTE MISMO subpaso producía
    // eventos dobles (pala+canto) y rebotes fantasma. Se aplazan al siguiente.
    let padHit = false;
    for (const pad of paddles) {
      if (!pad.active) continue;
      // PAD1 · MICROBOTES SIN ATRAVESAR (spec defecto 3): en peloteo lento
      // (bola < 2.5 m/s, pala jugador fuera de saque) la solidez física
      // espera SOLO physLockT (10 ms en cara): levantar la pala sobre un
      // microbote NUNCA atraviesa la hoja. En rally rápido (bola ≥ 2.5 m/s)
      // el cooldown completo manda (intacto). El cooldown sigue vivo como
      // enfriamiento de EVENTO/ÁRBITRO (ruleBlocked → evento soft).
      const lowSpeedJuggle = pad.who === 'player' && !pad.serveFlight &&
        ball.vel.lengthSq() < 2.5 * 2.5;
      if (lowSpeedJuggle) {
        if (pad.physLockT > 0) continue;
      } else {
        if (pad.cooldown > 0) continue;
      }
      // v3.1.2-CCD1 · barrido SDF del subpaso: las poses de la pala se
      // interpolan EXACTAMENTE entre los extremos del subpaso (spec D:
      // subpasos alineados con P0→P1 del frame XR).
      if (collidePaddleSweep(ball, pad, i / n, (i + 1) / n, events, h)) {
        padHit = true;
        ball.__ppMesa = 0;   // r102 §6: la pala la lanza — el apoyo se suelta
      }
    }
    if (padHit) continue;
    // v3.1.1-FEEL1 · la gracia del saque caduca con el tiempo físico
    if (ball.__serveGrace > 0) ball.__serveGrace -= h;

    collideTable(ball, prevY, tmpPrev, events);
    // v2.42: la variante ARKANOID juega SIN red (ball.ignoreNet) y añade sus
    // propias colisiones (ladrillos + perímetro + bote mínimo) POR SUBPASO,
    // así no hay túneles a velocidad de smash.
    if (!ball.ignoreNet) collideNet(ball, prevZ, tmpPrev, events);
    collideWorld(ball, events);
    if (extra) extra(ball, events);
  }
}

/** v2.19 (online): test de contacto pala-bola SIN integrar la bola — cuando
 *  la bola la simula el rival (llega por red), cada lado solo comprueba si SU
 *  pala toca la bola. tmpPrev hace de posición previa para el CCD. */
export function testPaddleContact(ball, prevPos, paddles, events, dt = 1 / 60) {
  // r144 · H5 (agente de física, 9ª pasada): el drenaje era 0.016 FIJO por
  // llamada — a 90 fps drenaba 1,15 s por segundo real (el cooldown expiraba
  // antes de tiempo → ventana de doble contacto ASIMÉTRICA entre extremos,
  // HITs extra que el validador §12 rechaza en cadena). Ahora drena con el
  // dt real del frame.
  // REST2 · fin del bypass «enReposo» (mismo régimen que stepPhysics: el
  // cooldown escalado de REST2 ya no necesita la excepción).
  // PAD1 · drenaje SIMÉTRICO de los tres relojes + restLock de borde.
  for (const p of paddles) {
    if (p.cooldown > 0) p.cooldown -= dt;
    if (p.physLockT > 0) p.physLockT = Math.max(0, p.physLockT - dt);
    if (p.backFaceLockT > 0) p.backFaceLockT = Math.max(0, p.backFaceLockT - dt);
  }
  if (ball.__ppRestLock > 0) ball.__ppRestLock = Math.max(0, ball.__ppRestLock - dt);
  if (ball.__serveGrace > 0) ball.__serveGrace -= dt;   // v3.1.1-FEEL1
  tmpPrev.copy(prevPos);
  for (const pad of paddles) {
    if (!pad.active) continue;
    if (pad.cooldown > 0) continue;
    // v3.1.2-CCD1: el frame completo es el intervalo barrido (pose A = prev,
    // pose B = pos de la pala): máxima fidelidad sin integrar la bola.
    collidePaddleSweep(ball, pad, 0, 1, events);
  }
}

/** Predice el MEJOR punto de golpeo de la bola en el campo de `sign`.
 *  v2.17: `bounced` (ya botó en este campo, lo da rules.validBounce) siembra
 *  el contador de botes — antes, tras el bote la simulación no encontraba
 *  candidatos futuros y devolvía null: la IA se quedaba CIEGA justo cuando
 *  debía golpear y la bola se le pasaba (los fallos "no llega").
 *  r57 · AUDITORÍA R2: el margen de bote en X está ALINEADO con collideTable
 *  (media bola de canto: |x| ≤ halfWidth + r·0,5) — la mesa real SÍ bota una
 *  bola cuyo centro sobresale hasta media bola del canto y la IA no debía
 *  darla por perdida. Mismo margen en simulateBounceUntilTable y
 *  simulateServePath: los TRES simuladores predicen con la física REAL. */
export function predictStrike(ball, sign, bounced) {
  const C = DIMS.tableCenterZ;
  const topR = DIMS.tableTopY + DIMS.ballRadius;
  const pos = ball.pos.clone();
  const vel = ball.vel.clone();
  const spin = ball.spin ? ball.spin.clone() : new THREE.Vector3();
  const h = 1 / 240;
  let t = 0;
  let myBounces = (bounced && (pos.z - C) * sign > 0) ? 1 : 0;
  let best = null;
  let bestScore = -Infinity;
  let planePoint = null;
  const planeZ = C - sign * (DIMS.tableHalfLength + 0.18);

  while (t < 2.2) {
    const prevY = pos.y;
    const prevZ = pos.z;
    // r102 · §7.5 · RK4 compartido: la IA predice con la ecuación del motor
    integraVuelo(pos, vel, spin, h);
    t += h;

    if (vel.y < 0 && prevY >= topR && pos.y < topR &&
        Math.abs(pos.x) <= DIMS.tableHalfWidth + DIMS.ballRadius * 0.5 && Math.abs(pos.z - C) <= DIMS.tableHalfLength) {
      pos.y = topR;
      if (DIMS.physicsRealism >= 0.5) {
        // v3.0.5-FIS1 · P2: la IA predice con la MISMA física nueva
        bounceOnTable(vel, spin, -vel.y);
      } else {
        vel.y *= -DIMS.tableRestitution;
        vel.x *= DIMS.tableFriction;
        vel.z *= DIMS.tableFriction;
        applyBounceSpin(vel, spin);
      }
      if ((pos.z - C) * sign > 0) {
        myBounces++;
        if (myBounces >= 2) return { point: pos.clone(), t, urgent: true };
      }
    }
    if ((prevZ - C > 0) !== (pos.z - C > 0) && pos.y < DIMS.netTopY && pos.y > DIMS.tableTopY &&
        Math.abs(pos.x) <= DIMS.netHalfWidth) return best;
    if (pos.y < DIMS.ballRadius * 1.5) return best;
    if (!planePoint && (pos.z - planeZ) * sign <= 0 && t > 0.05) planePoint = pos.clone();

    if (myBounces >= 1 && (pos.z - C) * sign > 0 && Math.abs(pos.z - C) < DIMS.tableHalfLength + 0.8) {
      if (pos.y > 0.55 && pos.y < 1.5) {
        const score = 1.4 - Math.abs(pos.y - 1.02) - t * 0.25;
        if (score > bestScore) {
          bestScore = score;
          best = { point: pos.clone(), t };
        }
      }
    }
  }
  return best || (planePoint ? { point: planePoint, t: 1 } : null);
}

/** Velocidad parabólica hasta `target`, garantizando que pasa la red. */
export function computeShotVelocity(from, target, tIn, maxSpeed) {
  const T = Math.max(0.3, tIn);
  const ty = DIMS.tableTopY + DIMS.ballRadius;
  let vy = (ty - from.y) / T - 0.5 * DIMS.gravity * T;
  let vx = (target.x - from.x) / T;
  let vz = (target.z - from.z) / T;

  const nz = DIMS.tableCenterZ;
  if (vz !== 0) {
    const t0 = (nz - from.z) / vz;
    if (t0 > 0 && t0 < T) {
      let y0 = from.y + vy * t0 + 0.5 * DIMS.gravity * t0 * t0;
      let tries = 0;
      while (y0 < DIMS.netTopY + 0.07 && tries < 3) {
        const T2 = T + 0.09 * (tries + 1);
        vy = (ty - from.y) / T2 - 0.5 * DIMS.gravity * T2;
        vx = (target.x - from.x) / T2;
        vz = (target.z - from.z) / T2;
        const t02 = (nz - from.z) / vz;
        y0 = t02 > 0 ? from.y + vy * t02 + 0.5 * DIMS.gravity * t02 * t02 : DIMS.netTopY + 1;
        tries++;
      }
      if (y0 < DIMS.netTopY + 0.06) {
        vy += (DIMS.netTopY + 0.08 - y0) * 2;
      }
    }
  }

  const v = new THREE.Vector3(vx, vy, vz);
  const sp = v.length();
  if (sp > maxSpeed) v.multiplyScalar(maxSpeed / sp);
  return v;
}

/* ---------- Solver de tiro con FÍSICA REAL (v2.17) ----------
 * computeShotVelocity resuelve la parábola balística PURA (solo gravedad),
 * pero la bola real sufre arrastre cuadrático del aire y Magnus del efecto:
 * los tiros caían 15-27 cm cortos y la CPU parecía que "calculaba mal".
 * Este solver siembra la solución balística y la corrige por SIMULACIÓN con
 * las mismas ecuaciones de la física del juego hasta botar en el objetivo
 * (±4 cm) con holgura de red garantizada. Solo se ejecuta al golpear la IA
 * (unas pocas veces por segundo): ~4000 pasos de simulación por golpe. */
const _svPos = new THREE.Vector3();
const _svVel = new THREE.Vector3();
const _svSpin = new THREE.Vector3();
const _svRes = { land: null, t: 0, netY: null, crossed: false, fell: null };
function simulateBounceUntilTable(from, vel, spin, maxT, out) {
  const topR = DIMS.tableTopY + DIMS.ballRadius;
  const C = DIMS.tableCenterZ;
  const h = 1 / 240;
  const pos = _svPos.copy(from);
  const v = _svVel.copy(vel);
  const s = _svSpin.copy(spin);
  let t = 0;
  let netY = null;
  let crossed = false;
  out.land = null;
  out.fell = null;
  out.netY = null;
  out.crossed = false;
  while (t < maxT) {
    const prevY = pos.y;
    const prevZ = pos.z;
    // r102 · §7.5 · RK4 compartido: el simulador predice con la MISMA
    // ecuación de vuelo del motor (doctrina v3.0.5-FIS1, ahora también
    // en el integrador — Euler ✗, RK4 ✓).
    integraVuelo(pos, v, s, h);
    t += h;
    if (!crossed && (prevZ - C) * (pos.z - C) <= 0 && prevZ !== pos.z) {
      const f = (C - prevZ) / (pos.z - prevZ);
      netY = prevY + (pos.y - prevY) * f;
      crossed = true;
    }
    if (v.y < 0 && prevY >= topR && pos.y < topR &&
        Math.abs(pos.x) <= DIMS.tableHalfWidth + DIMS.ballRadius * 0.5 && Math.abs(pos.z - C) <= DIMS.tableHalfLength) {
      out.land = pos.clone();
      out.t = t;
      out.netY = netY;
      out.crossed = crossed;
      return out;
    }
    if (pos.y < DIMS.ballRadius) {
      out.fell = pos.clone();
      out.t = t;
      out.netY = netY;
      out.crossed = crossed;
      return out;
    }
  }
  out.t = t;
  out.netY = netY;
  out.crossed = crossed;
  return out;
}

/* ======================================================================
 * C1 (r129 · ola 3) · CACHÉ LRU DEL SOLVER DE TIROS
 * computeShotVelocityReal es determinista (simulación con semilla fija,
 * cero azar) y la IA repite consultas casi idénticas: el Súper Imán dentro
 * del subpaso de física, rivales en posiciones que se repiten y el
 * aplicador del disparo r99ter. Clave redondeada a 1 cm / 0,01 s / 0,1 de
 * spin — el error del redondeo queda por debajo de la tolerancia del
 * propio solver (bate a ±1,5 cm). LRU de 96 entradas: memoria acotada sin
 * fugas en partidos largos. El vector devuelto SIEMPRE es un clon — los
 * llamadores lo mutan (sesgo del swing r101) y la caché no se corrompe.
 * ===================================================================== */
const _solCache = new Map();
const _SOL_CACHE_MAX = 96;

function _solClave(from, target, tIn, maxSpeed, spin) {
  return Math.round(from.x * 100) + ',' + Math.round(from.y * 100) + ',' +
    Math.round(from.z * 100) + ',' + Math.round(target.x * 100) + ',' +
    Math.round(target.y * 100) + ',' + Math.round(target.z * 100) + ',' +
    Math.round(tIn * 100) + ',' + Math.round(maxSpeed * 10) + ',' +
    Math.round((spin ? spin.x : 0) * 10) + ',' +
    Math.round((spin ? spin.y : 0) * 10) + ',' +
    Math.round((spin ? spin.z : 0) * 10);
}

export function computeShotVelocityReal(from, target, tIn, maxSpeed, spin) {
  // C1 (r129): consulta a la caché LRU antes de simular (16+4 sims RK4).
  const claveSol = _solClave(from, target, tIn, maxSpeed, spin);
  const enCache = _solCache.get(claveSol);
  if (enCache) {
    _solCache.delete(claveSol);
    _solCache.set(claveSol, enCache);   // refresco LRU (el Mapa conserva orden)
    return enCache.clone();
  }
  const T = Math.max(0.3, tIn);
  const topR = DIMS.tableTopY + DIMS.ballRadius;
  const v = new THREE.Vector3(
    (target.x - from.x) / T,
    (topR - from.y) / T - 0.5 * DIMS.gravity * T,
    (target.z - from.z) / T,
  );
  const d0 = Math.hypot(target.x - from.x, target.z - from.z) || 1e-6;
  const ux = (target.x - from.x) / d0;
  const uz = (target.z - from.z) / d0;
  const NET_OK = DIMS.netTopY + 0.085;   // margen anti-cinta holgado
  // v2.17b: se guarda el MEJOR iterado (mínimo error de bote con red
  // superada) — las correcciones pueden oscilar con el clamp de velocidad y
  // devolver el último no era fiable (tiros que morían en la red).
  let bestV = null;
  let bestErr = Infinity;
  const cand = new THREE.Vector3();
  for (let it = 0; it < 16; it++) {
    const sp0 = v.length();
    if (sp0 > maxSpeed) v.multiplyScalar(maxSpeed / sp0);
    simulateBounceUntilTable(from, v, spin, 1.7, _svRes);
    if (_svRes.netY !== null && _svRes.netY < NET_OK) {
      v.y += (NET_OK + 0.01 - _svRes.netY) * 1.8;   // más lift para pasar la red
      continue;
    }
    if (!_svRes.land) {
      if (!_svRes.crossed) {
        v.y += 0.3;                       // ni cruzó: más de todo
        v.x *= 1.06;
        v.z *= 1.06;
      } else if (_svRes.fell && (_svRes.fell.z - target.z) * uz < 0) {
        // se quedó corta al caer al suelo: la siguiente iteración decide
      } else {
        v.x *= 0.94;                      // se fue larga: frenar
        v.z *= 0.94;
      }
      continue;
    }
    const ex = _svRes.land.x - target.x;
    const ez = _svRes.land.z - target.z;
    const err = Math.hypot(ex, ez);
    if (err < bestErr) {
      bestErr = err;
      bestV = cand.copy(v);
    }
    if (err < 0.015) break;               // clavado: no hace falta seguir
    const e = ex * ux + ez * uz;          // error a lo largo (>0: se pasó)
    const l = ex * -uz + ez * ux;         // error perpendicular
    const f = THREE.MathUtils.clamp(1 - 0.85 * e / d0, 0.7, 1.5);
    v.x *= f;
    v.z *= f;
    v.x += l * uz / T;
    v.z -= l * ux / T;
  }
  const out = bestV ? bestV : v;
  // seguridad final: el tiro DEBE pasar la red; si no, loft extra y re-sim
  for (let k = 0; k < 4; k++) {
    simulateBounceUntilTable(from, out, spin, 1.7, _svRes);
    if (_svRes.netY === null || _svRes.netY >= DIMS.netTopY + 0.02) break;
    out.y += (DIMS.netTopY + 0.05 - _svRes.netY) * 1.6;
  }
  const sp1 = out.length();
  if (sp1 > maxSpeed) out.multiplyScalar(maxSpeed / sp1);
  // C1 (r129): guarda LRU — el clon de la caché vive aparte del out que se
  // devuelve (los llamadores pueden mutarlo con el sesgo del swing).
  if (_solCache.size >= _SOL_CACHE_MAX) {
    _solCache.delete(_solCache.keys().next().value);
  }
  _solCache.set(claveSol, out.clone());
  return out;
}

/**
 * Simula un saque completo (bote propio -> red -> bote rival) con las
 * mismas constantes que la física real. Devuelve el resultado y dónde botó.
 */
export function simulateServePath(from, v0, spin, ownSign) {
  const C = DIMS.tableCenterZ;
  const topR = DIMS.tableTopY + DIMS.ballRadius;
  const pos = from.clone();
  const vel = v0.clone();
  const sp = spin.clone();
  const h = 1 / 240;
  let t = 0;
  let ownBounce = false;
  let oppBounce = false;
  let netTouch = false;
  let netY = null;   // altura al cruzar el plano de la red (margen anti-LET)

  while (t < 3.2) {
    const prevY = pos.y;
    const prevZ = pos.z;
    // r102 · §7.5 · RK4 compartido: el solver de saque predice con la
    // ecuación del motor (mismo integrador que el vuelo real)
    integraVuelo(pos, vel, sp, h);
    t += h;

    // bote en la mesa
    if (vel.y < 0 && prevY >= topR && pos.y < topR &&
        Math.abs(pos.x) <= DIMS.tableHalfWidth + DIMS.ballRadius * 0.5 && Math.abs(pos.z - C) <= DIMS.tableHalfLength) {
      pos.y = topR;
      if (DIMS.physicsRealism >= 0.5) {
        // v3.0.5-FIS1 · P2: el solver de saque usa la MISMA física nueva
        bounceOnTable(vel, sp, -vel.y);
      } else {
        vel.y *= -DIMS.tableRestitution;
        vel.x *= DIMS.tableFriction;
        vel.z *= DIMS.tableFriction;
        applyBounceSpin(vel, sp);
      }
      if ((pos.z - C) * ownSign > 0) {
        if (ownBounce) return { ok: false };           // volvió a botar en el propio
        ownBounce = true;
      } else {
        oppBounce = true;
        return { ok: ownBounce && !netTouch, ownBounce, oppBounce, netTouch, t, oppZ: pos.z, oppX: pos.x, netY };
      }
    }
    // red (misma banda que la colisión real: el centro de la bola toca cuando
    // está por debajo de netTopY + ballRadius)
    if ((prevZ - C > 0) !== (pos.z - C > 0)) {
      if (Math.abs(pos.x) <= DIMS.netHalfWidth) {
        netY = netY === null ? pos.y : Math.max(netY, pos.y);
        if (pos.y < DIMS.netTopY + DIMS.ballRadius && pos.y > DIMS.tableTopY) {
          netTouch = true;
          if (pos.y < DIMS.netTopY - 0.01) return { ok: false }; // se queda en la malla
        }
      }
    }
    // suelo sin bote rival
    if (pos.y < DIMS.ballRadius) return { ok: false };
  }
  return { ok: false };
}

/** Busca (por simulación) una velocidad de saque válida: bote propio y bote
 *  rival. Fase 1: saques RÁPIDOS con bote propio profundo -> el bote rival cae
 *  en el último tercio del campo contrario (saque largo, como los reales).
 *  Fase 2: relaja la profundidad. El saque lento bota y muere en la mesa del
 *  rival: por eso se empieza por los vuelos rápidos.
 *  v3.0.6-SRV1 · `hint` (opcional, SOLO asistencia del saque humano): {x, spd}
 *  — el objetivo lateral y el tiempo de vuelo heredan la dirección y la
 *  energía del swing del jugador (asistencia con «toque», no saque enlatado).
 *  Sin hint (IA, máquina de entrenamiento) el comportamiento es el de siempre. */
export function findServeVelocity(from, ownSign, hint) {
  const C = DIMS.tableCenterZ;
  const topR = DIMS.tableTopY + DIMS.ballRadius;
  const HL = DIMS.tableHalfLength;
  // topspin hacia la red (como un saque real con efecto)
  const spin = new THREE.Vector3(-ownSign * 9, (Math.random() - 0.5) * 4, 0);
  // hint del swing: objetivo lateral del gesto + ritmo (swing rápido = saque
  // tenso; swing suave = saque cómodo). TB escala los tiempos de vuelo.
  const hx = hint
    ? THREE.MathUtils.clamp(hint.x, -0.42, 0.42)
    : (Math.random() * 2 - 1) * 0.22;
  const tb = hint
    ? THREE.MathUtils.clamp(1.7 / Math.max(1, hint.spd), 0.78, 1.45)
    : 1;

  for (let phase = 0; phase < 2; phase++) {
    const minOppDepth = phase === 0 ? HL * 0.5 : 0;
    // bote propio profundo y vuelo rápido: el arrastre aerodinámico frena la
    // bola, así que se barre un factor multiplicador de la velocidad balística
    // hasta que el bote rival cae en la mitad profunda del campo contrario
    const depths = phase === 0 ? [0.78, 0.7, 0.84] : [0.6, 0.7, 0.5, 0.8];
    const times = phase === 0 ? [0.3, 0.24, 0.36, 0.2] : [0.3, 0.4, 0.5, 0.62, 0.75];
    const mults = phase === 0 ? [1.0, 1.15, 1.3, 1.45, 1.6, 1.75] : [1.0];
    for (const depth of depths) {
      for (const T0 of times) {
        const T = T0 * tb;
        for (const m of mults) {
          const p1 = new THREE.Vector3(hx, topR, C + ownSign * depth);
          const v = computeShotVelocity(from, p1, T, 99).multiplyScalar(m);
          if (v.length() > 9.5) continue;
          const res = simulateServePath(from, v, spin, ownSign);
          // despeje real sobre la cinta: el centro debe pasar por encima de
          // netTop + radio de bola + 6 mm -> evita LETs al rozar en la física
          // real (480 Hz) lo que la simulación daba por válido
          if (res.ok && Math.abs(res.oppZ - C) >= minOppDepth &&
              (res.netY === null || res.netY >= DIMS.netTopY + DIMS.ballRadius + 0.006)) {
            return { v, spin };
          }
        }
      }
    }
  }
  // Fallback: saque alto y profundo (casi siempre válido)
  const tz = C - ownSign * (HL * 0.75);
  const v = computeShotVelocity(from, new THREE.Vector3(0, topR, tz), 1.05, 5.5);
  return { v, spin };
}

/* =====================================================================
 *  v3.1.0-SRV2 · ASISTENCIA PROGRESIVA ACOTADA DEL SAQUE (requisito del
 *  dueño, punto D) — reemplaza a la cascada 45 % → 75 % → solver, que
 *  SUSTITUÍA el golpeo real por la velocidad del solver (exactamente lo
 *  que el requisito prohíbe: «no aplicar una fuerza correctora que
 *  redirija automáticamente la bola»).
 *
 *  Contrato (UNA sola pieza compartida por el núcleo y el entrenamiento):
 *    1) Si la trayectoria REAL ya es un saque legal (bote propio + bote
 *       rival) NO se toca nada: el gesto manda al 100 %.
 *    2) Si es un LET (doble bote válido con roce de red) tampoco: la regla
 *       es «repetir saque», no corregir.
 *    3) Si no es legal, se mide el ERROR ANGULAR entre la salida real y
 *       una referencia legal con el toque del swing (findServeVelocity con
 *       hint). Error 0 → mezcla máxima (assistMax × tier.assistMul);
 *       decae LINEALMENTE hasta 0 en el margen (assistAngle ×
 *       tier.angleMul); fuera del margen o bajo assistMinSpeed NO se
 *       corrige nada. La mezcla nunca itera ni valida después: lo que
 *       queda vuela y el árbitro juzga (punto E del requisito).
 *  Devuelve telemetría {err, w, sim} para QA/ajuste (window.__ppDebug.
 *  lastServe cuando SERVE_TUNE.debug). `from` = ball.pos, muta ball.
 * ===================================================================== */
export function applyServeProgressiveAssist(ball, pad, tier) {
  const tune = SERVE_TUNE;
  const out = { err: -1, w: 0, sim: null };
  if (tune.assistMax <= 0 || tune.assistAngle <= 0) return out;
  const sim = simulateServePath(ball.pos, ball.vel, ball.spin, 1);
  out.sim = sim;
  if (sim.ok) { out.err = 0; return out; }                       // legal: sin tocar
  if (sim.ownBounce && sim.oppBounce) { out.err = 0; return out; } // LET: regla, no corrección
  const sp = ball.vel.length();
  if (sp < 1e-3) { out.err = 9; return out; }
  // referencia legal con la energía del swing (hint: dirección lateral y
  // ritmo heredados del gesto — asistencia «con toque», nunca enlatada)
  const ref = findServeVelocity(ball.pos, 1, pad ? {
    x: ball.pos.x * 0.35 + pad.vel.x * 0.22,
    spd: pad.vel.length(),
  } : null);
  const err = ball.vel.angleTo(ref.v);   // rad, 0…π
  out.err = err;
  const margin = tune.assistAngle * ((tier && tier.angleMul) || 1);
  if (err >= margin) return out;                                 // fuera del margen: NADA
  if (sp < tune.assistMinSpeed) return out;                      // roce: NADA
  const w = tune.assistMax * ((tier && tier.assistMul) || 1) * (1 - err / margin);
  out.w = w;
  ball.vel.lerp(ref.v, w);
  ball.spin.lerp(ref.spin, w * 0.5);
  return out;
}
export function __ppServeTelemetry(res, extra) {
  if (!SERVE_TUNE.debug) return;
  try {
    window.__ppDebug.lastServe = Object.assign({ t: performance.now() / 1000,
      err: res && res.err != null ? +res.err.toFixed(4) : null,
      w: res && res.w ? +res.w.toFixed(4) : 0,
      simOk: !!(res && res.sim && res.sim.ok),
      netTouch: !!(res && res.sim && res.sim.netTouch),
      ownBounce: !!(res && res.sim && res.sim.ownBounce),
      oppBounce: !!(res && res.sim && res.sim.oppBounce) }, extra || {});
  } catch (e) { /* nunca rompe */ }
}

/* =====================================================================
 *  ESTADÍSTICAS Y LOGROS · progreso persistente en localStorage
 *  Se guardan victorias, rachas, saques directos y el mejor rallye; los
 *  logros se desbloquean una sola vez (guardan su fecha) y se celebran
 *  con megafonía + confeti dentro y fuera del visor.
 * ===================================================================== */
// v2.27: los nombres/descripciones se resuelven con T() en el punto de uso
// (renderStats, celebrate) — así cambian de idioma sin tocar los datos.
