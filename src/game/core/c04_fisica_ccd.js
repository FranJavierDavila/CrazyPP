export const MAX_SUBSTEP_DT = 1 / 480;
/* DEPS-FASE2-INICIO (generado por scripts/mod_fase2_generar.mjs — no editar a mano) */
import { DIMS, SERVE_TUNE } from './c02_cfg_escena.js';
import * as THREE from 'three';
/* DEPS-FASE2-FIN */
export const tmpPrev = new THREE.Vector3();
export const padPos = new THREE.Vector3();
const relPrev = new THREE.Vector3();
const relNow = new THREE.Vector3();
export const crossPoint = new THREE.Vector3();
export const relVel = new THREE.Vector3();
export const tmpN = new THREE.Vector3();
export const tmpM = new THREE.Vector3();
// r102 · §7.5 · tmps del integrador RK4 de vuelo (cero asignaciones por paso)
const _rkA1 = new THREE.Vector3(), _rkA2 = new THREE.Vector3(),
  _rkA3 = new THREE.Vector3(), _rkA4 = new THREE.Vector3(),
  _rkV = new THREE.Vector3(), _rkSum = new THREE.Vector3();
const _rkMag = new THREE.Vector3();
export const tmpS = new THREE.Vector3();
export const tmpT = new THREE.Vector3();
export const tmpD = new THREE.Vector3();
export const tmpV = new THREE.Vector3();
export const tmpSurf = new THREE.Vector3();
export const tmpR = new THREE.Vector3();
const tmpDeltaQ = new THREE.Quaternion();
export const tmpMountQ = new THREE.Quaternion();
const VEL_WINDOW = 0.045;  // v3.1.0-SRV2: el filtro vivo es SERVE_TUNE.velWindow (mismo valor)
// v2.29: base del paso anterior para la colisión barrida CON ROTACIÓN
// (antes solo se interpolaba la posición: en saques con mucha rotación de
// muñeca la hoja "giraba" entre subpasos y el cruce se detectaba tarde)
export const ipNormal = new THREE.Vector3();
export const ipRight = new THREE.Vector3();
export const ipUp = new THREE.Vector3();
export const tmpTarget = new THREE.Vector3();
const tmpShoulder = new THREE.Vector3();
const tmpDir = new THREE.Vector3();

/* =====================================================================
 *  v3.1.2-CCD1 · CCD POR SDF — BARRIDO BOLA↔PALA EN EL ESPACIO LOCAL
 *  ---------------------------------------------------------------------
 *  Requisito del dueño: «me falta precisión en la detección del contacto».
 *  Diagnóstico (túnel): a 90 Hz una bola de 25 m/s avanza 28 cm por frame
 *  (7 diámetros) y la zona de contacto mide ±26 mm — la detección discreta
 *  sólo acierta ~19 % de las veces aunque la pala esté quieta.
 *  Solución: CCD EXACTA. El segmento de la bola (inicio y fin del intervalo)
 *  se transforma al espacio LOCAL de la pala en su pose al inicio (τa) y al
 *  fin (τb) del intervalo — así se absorben DE UNA VEZ el movimiento y la
 *  rotación de la pala — y ahí se resuelve «segmento (con radio) contra una
 *  forma fija» con el SDF del disco con grosor y avance conservador (el SDF
 *  es 1-Lipschitz: dar un paso igual a la distancia libre NUNCA se salta la
 *  superficie). Exacto en caras, bordes y canto; pocas operaciones; sin
 *  motor físico; CERO asignaciones por frame.
 *  LA RESPUESTA DE LA BOLA NO CAMBIA (FIS1 intacto): sólo cómo se detecta
 *  el contacto. Velocidades de la pala SIN suavizar para la geometría
 *  (pad.prev→pad.pos son las poses reales del frame; el filtro de la mano
 *  de updatePaddleSim sigue sólo en el impulso, como siempre).
 *  Todo configurable en CCD_TUNE (vivo en window.__ppDebug.ccdTune).
 * ===================================================================== */
export const CCD_TUNE = {
  bladeHalfT: 0.004,      // semigrosor de la hoja (m) — el VISOR dibuja halfT 0.004
  hanY0: -0.22,           // REST2 · extremo inferior del mango (frame centro-de-hoja)
  hanY1: -0.096,          // REST2 · cuello del mango: hanY1 + hanR = -0.080 < -bladeRadius
                          // (-0.0795) → la cápsula queda ESTRICTAMENTE por debajo del
                          // borde real de la hoja: CERO solape entre volúmenes
  hanR: 0.016,            // REST2 · radio real del mango (~3,2 cm diámetro)
  eps: 1e-5,              // 0.01 mm: umbral de contacto del barrido
  maxIter: 32,            // iteraciones máximas del avance conservador
  glaze: 2e-4,            // tras maxIter, rasante < 0.2 mm cuenta como contacto
  faceK: 0.7,             // |z| ≥ halfT + r·faceK ⇒ golpe «por la cara» (normal de cara,
                          // idéntica al detector antiguo); menos ⇒ rim (normal SDF)
  leadTime: 0.005,        // v3.7.1-FEEL2 · compensación de latencia WebXR
                          // (5 ms) sólo con Kalman convergido
  leadMinSpeed: 0.5,      // bajo 0.5 m/s no proyecta (evita micro-jitter
                          // con pala quieta)
};

/* =====================================================================
 *  v3.7.5-PAD1 · PADDLE_GEOM — ÚNICA FUENTE DE VERDAD de la geometría
 *  física de la pala del JUGADOR, DERIVADA DEL GLB REAL al cargar
 *  (calibratePaddleGeom en c01 mide assets/pala/pala.glb — y el GLB de
 *  skin con modelUrl, pala_pro.glb — y escribe aquí los milímetros
 *  medidos: centro/semiejes de la hoja elíptica, cápsula del mango y
 *  volumen del mando/puño). Sin GLB (fallback procedural o headless)
 *  los valores por defecto REPRODUCEN el colisionador de siempre
 *  (0, bladeCenterUp, 0 · bladeRadius circular · cápsula CCD_TUNE) y
 *  `calibrated` queda en false: c05 usa el camino legado byte a byte
 *  (golden bd20988e intacto). Los valores son en el FRAME CENTRO-DE-HOJA
 *  de la pala del jugador (el mismo frame de lx/dyy/lhz del CCD).
 *  QA: window.__PP_PADDLE_GEOM expone el objeto en vivo.
 *
 *  v3.7.6-PAD2 · el mango pasa a ser una CÁPSULA ORIENTADA de segmento
 *  3D A→B (hanAx…hanBz: extremo superior = cuello bajo la hoja, extremo
 *  inferior = base, con el tilt REAL del GLB — 21,5° en pala.glb) y el
 *  radio real hanR sale del P75 perpendicular AL SEGMENTO, acotado
 *  estrictamente a [0.013, 0.018] m (la semianchura del bbox inflaba
 *  pala_pro.glb a 42,1 mm). El mando/puño (gripR 0.026, antes 0.036
 *  invadía la hoja) vive SOBRE EL EJE del mango a ≥ 48 mm de A hacia B:
 *  su volumen expandido por el radio de la bola JAMÁS solapa la hoja.
 *  Los campos PAD1 (hanOffX/hanOffZ/hanY0/hanY1) siguen escribiéndose
 *  para QA/telemetría, pero el colisionador ya no los consume.
 * ===================================================================== */
export const PADDLE_GEOM = {
  bladeOffX: 0,                  // offset X del centro real de la hoja respecto al origen grip (m)
  bladeOffY: 0.14,               // offset Y del centro real de la hoja (DIMS.bladeCenterUp; se actualiza con el GLB)
  bladeOffZ: 0,                  // offset Z del plano medio de la hoja respecto al origen grip (m)
  bladeRx: 0.0795,               // semieje X real de la hoja (m) (DIMS.bladeRadius; se actualiza con el GLB)
  bladeRy: 0.0795,               // semieje Y real de la hoja (m)
  bladeHalfT: 0.0055,            // semigrosor real de la hoja en Z (m)
  hanOffX: 0,                    // (PAD1, QA) centro X del mango en coords de centro de hoja (m)
  hanOffZ: 0,                    // (PAD1, QA) centro Z del mango en coords de centro de hoja (m)
  hanY0: -0.22,                  // (PAD1, QA) extremo inferior del mango (coords de centro de hoja)
  hanY1: -0.072,                 // (PAD1, QA) cuello del mango (unión continua con la hoja)
  hanAx: 0, hanAy: -0.086, hanAz: 0, // PAD2 · extremo superior del mango (cuello, bajo la hoja)
  hanBx: 0, hanBy: -0.185, hanBz: 0, // PAD2 · extremo inferior del mango (base)
  hanR: 0.015,                   // PAD2 · radio real del mango (acotado [0.013, 0.018] m)
  gripOffX: 0, gripOffY: -0.14, gripOffZ: 0, // centro del mando/puño (coords centro de hoja)
  gripR: 0.026,                  // PAD2 · radio compacto del puño/mando (antes 0.036 invadía la hoja)
  calibrated: false,
};
try { window.__PP_PADDLE_GEOM = PADDLE_GEOM; } catch (e) { /* headless: QA por import */ }

/* =====================================================================
 *  r56 · FASE 150 · BOTE_TUNE — LOS NÚMEROS FINOS DEL BOTE Y DEL GIRO
 *  ---------------------------------------------------------------------
 *  Directiva del dueño («todo data-driven», extendida a la física):
 *  los números que antes vivían DENTRO de las funciones ahora son DATOS
 *  aquí, junto a su hermana CCD_TUNE. Valores IDÉNTICOS a los de siempre
 *  (el golden de trayectorias test_fisica.mjs manda): moverlos no cambia
 *  ni un milímetro la simulación — afinarlos ahora es editar UNA fila.
 *  ===================================================================== */
export const BOTE_TUNE = {
  spinDecayBote: 0.72,    // applyBounceSpin: giro que sobrevive al bote (ruta legada)
  gripImpactRef: 4.5,     // bounceOnTable: impacto (m/s) que satura el agarre de la mesa
  cascaronInercia: 0.4,   // m_eff/m = 2/5 de la bola reglamentaria HUECA (impulso tangencial)
  cascaronAcoplo: 1.5,    // 3/2: acoplo cascarón Δω = (3/2r)·Δv (topspin patea y conserva)
  omegaLerp: 0.5,         // updatePaddleSim: suavizado del giro de muñeca (media con el anterior)
  omegaDecay: 8,          // updatePaddleSim: decaimiento del giro sin movimiento (por segundo)
};

/* =====================================================================
 *  r102 · §6 DEL ESTUDIO — SOLVER_TUNE · MICRO-SOLVER COMPLIANT
 *  ---------------------------------------------------------------------
 *  La pieza que quedaba en cola del estudio de simulación (R87: «Hunt–
 *  Crossley/Cundall–Strack ✗ impulso + parches»): APOYO PERSISTENTE EN
 *  MESA. Un impacto flojo (< mesaEnter) no rebota por impulso: entra en
 *  contacto continuo muelle-amortiguador (penetración δ, F = k·δ + c·δ̇,
 *  F ≥ 0) con fricción de Coulomb REGULARIZADA sobre el deslizamiento del
 *  cascarón (misma convención de bounceOnTable: ux = vx + r·ωz, uz =
 *  vz − r·ωx, acoplo Δω = (3/2r)·Δv) — la bola se POSA, rueda con su
 *  topspin/backspin real y responde al empuje en continuo. Adiós al
 *  micro-bote zombi de restitución 0,935 (que además goteaba pocks r66).
 *  El bote REAL (impacto ≥ mesaEnter) sigue siendo impulso slip-coupled:
 *  el arnés ITTF (rebote 240,7 mm · terminal 8,8 m/s · túnel 10k) manda.
 *  Presupuesto del estudio: 20 µs/frame — aquí son ~40 escalares por
 *  subpaso, cero asignaciones.
 *  ===================================================================== */
export const SOLVER_TUNE = {
  mesaEnter: 1.0,       // impacto (m/s) bajo el cual el bote es APOYO, no impulso
  mesaK: 40000,         // rigidez del apoyo (1/s² · unidad de masa): δ_eq ≈ 0,25 mm
  mesaC: 200,           // amortiguación (1/s): ζ ≈ 0,5 — se posa en 1-2 micro-botes
  mesaMu: 0.28,         // Coulomb de la mesa en apoyo (tapa la fricción tangencial)
  mesaKT: 600,          // regularización tangencial (1/s²): rigidez del deslizamiento
  mesaRueda: 0.40,      // resistencia a la rodadura (1/s) sobre el deslizamiento residual
  mesaDespega: 0.006,   // altura (m) sobre topR a la que el apoyo se suelta —
                        // ≥ δ_max de la entrada (1,0 m/s → 5 mm): el amorti-
                        // guador come el rebote DENTRO del apoyo (r102)
};

/* =====================================================================
 *  r102 · §7.2 DEL ESTUDIO — KF_TUNE · KALMAN POR EJE DE LA PALA
 *  ---------------------------------------------------------------------
 *  Segunda pieza en cola (R87: «Kalman §7.2 ✗ diferencias finitas»):
 *  la velocidad suavizada de la pala (ps.vel, la que decide el impulso
 *  del golpe y el transporte del apoyo) deja de ser media-móvil de
 *  diferencias finitas y pasa a un FILTRO DE KALMAN constante-velocidad
 *  por eje (forma escalar cerrada, cero matrices, cero asignaciones):
 *  estado (p, v), medida = pose del tracking, R = jitter del casco,
 *  Q = aceleración humana. GATING DE INNOVACIÓN: una medida fuera de
 *  puerta (re-centrado, re-contacto) RE-NACE el filtro — convivencia con
 *  el §7.5-LITE (cuarentena de glitch) que sigue mandando primero.
 *  La media-móvil de 70 ms queda como arranque en frío (3 ticks).
 *  ===================================================================== */
export const KF_TUNE = {
  r: 6.25e-6,           // varianza de la medida (2,5 mm de jitter de tracking)²
  qa: 225,              // varianza de aceleración humana ((15 m/s²)²) — sigue
                        // el vaivén real sin dejar pasar el jitter (r102)
  gateBase: 0.10,       // puerta mínima de innovación (m)
  gateVelMul: 1.0,      // × paddleVelClamp × dt: un desplazamiento al tope
                        // de velocidad (smash real O re-centrado) re-nace
  warmN: 3,             // ticks hasta que el KF manda sobre la media-móvil
};

/* SDF del disco con grosor (pala), en espacio LOCAL (origen = centro de la
 * hoja, eje Z = normal de cara). Devuelve distancia con signo al sólido.
 * Fórmula exacta para el cilindro: cara (qy), canto (qx) y esquina
 * (hipotenusa); interior por max. */
export function sdfBlade(x, y, z, R, hT) {
  const qx = Math.hypot(x, y) - R;
  const qy = Math.abs(z) - hT;
  const ox = qx > 0 ? qx : 0, oy = qy > 0 ? qy : 0;
  return Math.min(Math.max(qx, qy), 0) + Math.hypot(ox, oy);
}

/* SDF de cápsula vertical (mango), espacio local del centro de hoja. */
function sdfCapsuleY(x, y, z, y0, y1, r) {
  const cy = y < y0 ? y0 : y > y1 ? y1 : y;
  return Math.hypot(x, y - cy, z) - r;
}

/* Barrido conservador del segmento [a→b] contra el SDF de la HOJA expandido
 * por el radio de la bola. Devuelve t ∈ [0,1] del PRIMER contacto o -1.
 * (Bucle especializado sin closures: CERO asignaciones.) */
export function sweepBallVsBlade(ax, ay, az, bx, by, bz, R, hT, ballR) {
  const eps = CCD_TUNE.eps, maxIter = CCD_TUNE.maxIter;
  const dx = bx - ax, dy = by - ay, dz = bz - az;
  const len = Math.hypot(dx, dy, dz);
  if (sdfBlade(ax, ay, az, R, hT) - ballR <= eps) return 0; // ya en contacto/penetrando
  if (len < 1e-9) return -1;
  let t = 0, dist = 0;
  for (let i = 0; i < maxIter; i++) {
    dist = sdfBlade(ax + dx * t, ay + dy * t, az + dz * t, R, hT) - ballR;
    if (dist <= eps) return t;
    t += dist / len;                 // avance conservador: nunca se salta la superficie
    if (t > 1) return -1;
  }
  return dist < CCD_TUNE.glaze ? t : -1;   // casi rasante tras maxIter: contacto
}

/* Barrido bola↔mango (cápsula vertical), mismas garantías. */
export function sweepBallVsCapsuleY(ax, ay, az, bx, by, bz, y0, y1, r, ballR) {
  const eps = CCD_TUNE.eps, maxIter = CCD_TUNE.maxIter;
  const dx = bx - ax, dy = by - ay, dz = bz - az;
  const len = Math.hypot(dx, dy, dz);
  if (sdfCapsuleY(ax, ay, az, y0, y1, r) - ballR <= eps) return 0;
  if (len < 1e-9) return -1;
  let t = 0, dist = 0;
  for (let i = 0; i < maxIter; i++) {
    dist = sdfCapsuleY(ax + dx * t, ay + dy * t, az + dz * t, y0, y1, r) - ballR;
    if (dist <= eps) return t;
    t += dist / len;
    if (t > 1) return -1;
  }
  return dist < CCD_TUNE.glaze ? t : -1;
}

/* Normal LOCAL del SDF del disco (gradiente analítico): cara, canto o
 * esquina redondeada. Se escribe en el Vector3 `n`. */
export function bladeNormalLocal(x, y, z, R, hT, n) {
  const rho = Math.hypot(x, y);
  const qx = rho - R, qy = Math.abs(z) - hT;
  const sz = z >= 0 ? 1 : -1;
  if (qx > 0 && qy > 0 && rho > 1e-9) {            // esquina redondeada
    n.set(qx * x / rho, qx * y / rho, qy * sz).normalize();
  } else if (qx > qy && rho > 1e-9) {              // canto
    n.set(x / rho, y / rho, 0);
  } else {                                         // cara
    n.set(0, 0, sz);
  }
  return n;
}

/* Normal LOCAL del SDF de la cápsula vertical del mango (gradiente analítico):
 * cara lateral (perpendicular al eje desde el punto más cercano) o tapa.
 * Se escribe en el Vector3 `n` (CERO asignaciones). */
export function capsuleNormalLocal(x, y, z, y0, y1, n) {
  const cy = y < y0 ? y0 : y > y1 ? y1 : y;
  const dx = x, dy = y - cy, dz = z;
  const len = Math.hypot(dx, dy, dz);
  if (len > 1e-9) n.set(dx / len, dy / len, dz / len);
  else n.set(0, 0, 1);
  return n;
}

/* =====================================================================
 *  v3.7.5-PAD1 · SDFs EXACTOS DEL GLB REAL (elípticos + unión sólida)
 *  ---------------------------------------------------------------------
 *  La hoja real NO es un disco perfecto: el GLB mide rx ≠ ry y su centro
 *  vive en (bladeOffX, bladeOffY, bladeOffZ) del grip. Estas variantes
 *  elípticas (1-Lipschitz seguras: la elipse 2D aproximada de IQ es
 *  exacta en los ejes y conservadora fuera de ellos) sustituyen al disco
 *  circular SOLO para la pala del jugador CALIBRADA (PADDLE_GEOM.
 *  calibrated): la pala de la IA y los headless sin GLB siguen en el
 *  camino circular legado byte a byte (golden intacto).
 *  CERO asignaciones y CERO closures (el min-SDF del mango+mando va
 *  inline en el barrido — una closure por llamada rompería el contrato
 *  del bucle caliente).
 * ===================================================================== */

/* SDF de hoja elíptica con grosor (origen = centro real de la hoja,
 * Z = normal). Distancia euclídea aproximada a la elipse 2D (exacta en
 * ejes, 1-Lipschitz segura). */
export function sdfBladeElliptic(x, y, z, Rx, Ry, hT) {
  const k0 = Math.hypot(x / Rx, y / Ry);
  const k1 = Math.hypot(x / (Rx * Rx), y / (Ry * Ry));
  const qx = k0 > 1e-9 ? (k0 * (k0 - 1)) / Math.max(k1, 1e-9) : -Math.min(Rx, Ry);
  const qy = Math.abs(z) - hT;
  const ox = qx > 0 ? qx : 0, oy = qy > 0 ? qy : 0;
  return Math.min(Math.max(qx, qy), 0) + Math.hypot(ox, oy);
}

/* Gradiente analítico de la hoja elíptica (cara / canto / esquina
 * redondeada). Se escribe en el Vector3 `n` (CERO asignaciones). */
export function bladeNormalEllipticLocal(x, y, z, Rx, Ry, hT, n) {
  const k0 = Math.hypot(x / Rx, y / Ry);
  const k1 = Math.hypot(x / (Rx * Rx), y / (Ry * Ry));
  const qx = k0 > 1e-9 ? (k0 * (k0 - 1)) / Math.max(k1, 1e-9) : -Math.min(Rx, Ry);
  const qy = Math.abs(z) - hT;
  const sz = z >= 0 ? 1 : -1;
  // Gradiente normalizado de la elipse en el plano XY
  const gx = x / (Rx * Rx), gy = y / (Ry * Ry);
  const gLen = Math.hypot(gx, gy);
  if (qx > 0 && qy > 0 && gLen > 1e-9) {
    n.set(qx * (gx / gLen), qx * (gy / gLen), qy * sz).normalize();
  } else if (qx > qy && gLen > 1e-9) {
    n.set(gx / gLen, gy / gLen, 0);
  } else {
    n.set(0, 0, sz);
  }
  return n;
}

/* SDF de cápsula desplazada (hx, hz) a lo largo de Y en [y0, y1]
 * (el mango real del GLB, cuyo eje no pasa por x = 0). */
export function sdfCapsuleAt(x, y, z, hx, hz, y0, y1, r) {
  const cy = y < y0 ? y0 : y > y1 ? y1 : y;
  return Math.hypot(x - hx, y - cy, z - hz) - r;
}

/* Normal analítica de la cápsula desplazada (mango real). CERO asignaciones. */
export function capsuleNormalAt(x, y, z, hx, hz, y0, y1, n) {
  const cy = y < y0 ? y0 : y > y1 ? y1 : y;
  const dx = x - hx, dy = y - cy, dz = z - hz;
  const len = Math.hypot(dx, dy, dz);
  if (len > 1e-9) n.set(dx / len, dy / len, dz / len);
  else n.set(0, 0, 1);
  return n;
}

/* Barrido conservador de bola contra hoja ELÍPTICA (mismas garantías que
 * sweepBallVsBlade: avance 1-Lipschitz, sin asignaciones). */
export function sweepBallVsBladeElliptic(ax, ay, az, bx, by, bz, Rx, Ry, hT, ballR) {
  const eps = CCD_TUNE.eps, maxIter = CCD_TUNE.maxIter;
  const dx = bx - ax, dy = by - ay, dz = bz - az;
  const len = Math.hypot(dx, dy, dz);
  if (sdfBladeElliptic(ax, ay, az, Rx, Ry, hT) - ballR <= eps) return 0;
  if (len < 1e-9) return -1;
  let t = 0, dist = 0;
  for (let i = 0; i < maxIter; i++) {
    dist = sdfBladeElliptic(ax + dx * t, ay + dy * t, az + dz * t, Rx, Ry, hT) - ballR;
    if (dist <= eps) return t;
    t += dist / len;                 // avance conservador: nunca se salta la superficie
    if (t > 1) return -1;
  }
  return dist < CCD_TUNE.glaze ? t : -1;
}

/* Barrido contra el conjunto SÓLIDO mango + mando/empuñadura (unión
 * min-SDF de la cápsula desplazada del mango y la ESFERA del mando/puño).
 * Sin GLB no se usa (camino legado sweepBallVsCapsuleY). Cero closures:
 * el min-SDF va inline en el bucle. */
export function sweepBallVsHandleGrip(ax, ay, az, bx, by, bz,
                                      hx, hz, y0, y1, hr,
                                      gx, gy, gz, gr, ballR) {
  const eps = CCD_TUNE.eps, maxIter = CCD_TUNE.maxIter;
  const dx = bx - ax, dy = by - ay, dz = bz - az;
  const len = Math.hypot(dx, dy, dz);
  // evalD inline (min-SDF) en (ax, ay, az)
  {
    const cy0 = ay < y0 ? y0 : ay > y1 ? y1 : ay;
    const dHan0 = Math.hypot(ax - hx, ay - cy0, az - hz) - hr;
    const dGrip0 = Math.hypot(ax - gx, ay - gy, az - gz) - gr;
    if ((dHan0 < dGrip0 ? dHan0 : dGrip0) - ballR <= eps) return 0;
  }
  if (len < 1e-9) return -1;
  let t = 0, dist = 0;
  for (let i = 0; i < maxIter; i++) {
    const px = ax + dx * t, py = ay + dy * t, pz = az + dz * t;
    const cy = py < y0 ? y0 : py > y1 ? y1 : py;
    const dHan = Math.hypot(px - hx, py - cy, pz - hz) - hr;
    const dGrip = Math.hypot(px - gx, py - gy, pz - gz) - gr;
    dist = (dHan < dGrip ? dHan : dGrip) - ballR;
    if (dist <= eps) return t;
    t += dist / len;
    if (t > 1) return -1;
  }
  return dist < CCD_TUNE.glaze ? t : -1;
}

/* =====================================================================
 *  v3.7.6-PAD2 · MANGO ORIENTADO A→B Y BARRIDO SÓLIDO UNIFICADO
 *  ---------------------------------------------------------------------
 *  El mango deja de ser una cápsula vertical: es un SEGMENTO 3D A→B con
 *  el tilt real del GLB. El barrido del jugador pasa a ser UNA SOLA
 *  pasada sobre el sólido completo — d(p) = min(dBlade, dMangoAB, dMando)
 *  − ballR — de modo que el PRIMER impacto real siempre se encuentra,
 *  aunque un volumen tape a otro (las etapas separadas se peleaban entre
 *  sí en la línea de unión hoja↔mango: micro-teleports y contactos
 *  fantasma). Todo 100 % escalar: CERO asignaciones y CERO closures (la
 *  evaluación del min-SDF va INLINE en el bucle — una closure por
 *  llamada rompería el contrato del bucle caliente).
 * ===================================================================== */

/* SDF exacto de segmento-cápsula 3D A→B (1-Lipschitz). La proyección del
 * punto sobre el segmento se clampea a [0,1]; la distancia es la euclídea
 * al punto proyectado menos el radio. Cero asignaciones. */
export function sdfCapsuleAB(x, y, z, ax, ay, az, bx, by, bz, r) {
  const pax = x - ax, pay = y - ay, paz = z - az;
  const bax = bx - ax, bay = by - ay, baz = bz - az;
  const ba2 = bax * bax + bay * bay + baz * baz;
  let h = ba2 > 1e-12 ? (pax * bax + pay * bay + paz * baz) / ba2 : 0;
  if (h < 0) h = 0; else if (h > 1) h = 1;
  return Math.hypot(pax - bax * h, pay - bay * h, paz - baz * h) - r;
}

/* Normal analítica de cápsula 3D A→B (gradiente del SDF exacto: radial
 * al segmento). Escribe en el Vector3 `n` (CERO asignaciones). */
export function capsuleABNormalLocal(x, y, z, ax, ay, az, bx, by, bz, n) {
  const pax = x - ax, pay = y - ay, paz = z - az;
  const bax = bx - ax, bay = by - ay, baz = bz - az;
  const ba2 = bax * bax + bay * bay + baz * baz;
  let h = ba2 > 1e-12 ? (pax * bax + pay * bay + paz * baz) / ba2 : 0;
  if (h < 0) h = 0; else if (h > 1) h = 1;
  const dx = pax - bax * h, dy = pay - bay * h, dz = paz - baz * h;
  const len = Math.hypot(dx, dy, dz);
  if (len > 1e-9) n.set(dx / len, dy / len, dz / len);
  else n.set(0, 0, 1);
  return n;
}

/* Resultado reutilizable del barrido unificado (CERO asignaciones):
 *  · t      — fracción del segmento en el primer impacto (−1 = sin golpe)
 *  · part   — componente GANADORA: 0 hoja · 1 mango A→B · 2 mando/puño
 *  · dBlade/dHan/dGrip — SDF de cada componente en el último punto evaluado */
export const _solidHit = { t: -1, part: 0, dBlade: 0, dHan: 0, dGrip: 0 };
export const _solidN2 = new THREE.Vector3();

/* Barrido conservador UNIFICADO contra toda la pala sólida:
 * d(p) = min(dBlade, dHandleAB, dGrip) − ballR. Avance 1-Lipschitz (el
 * min de SDFs 1-Lipschitz lo es): dar un paso igual a la distancia libre
 * NUNCA se salta la superficie. Garantiza encontrar el PRIMER impacto
 * real sin que un volumen oculte a otro. `_solidHit` queda escrito con
 * t, la componente ganadora y las tres distancias del punto de contacto. */
export function sweepBallVsPaddleSolid(ax, ay, az, bx, by, bz, Rx, Ry, hT, G, ballR) {
  const eps = CCD_TUNE.eps, maxIter = CCD_TUNE.maxIter;
  const dx = bx - ax, dy = by - ay, dz = bz - az;
  const len = Math.hypot(dx, dy, dz);
  // evaluación INLINE del min-SDF (sin closures) en el punto de partida
  {
    const db = sdfBladeElliptic(ax, ay, az, Rx, Ry, hT);
    const dh = sdfCapsuleAB(ax, ay, az, G.hanAx, G.hanAy, G.hanAz, G.hanBx, G.hanBy, G.hanBz, G.hanR);
    const dg = Math.hypot(ax - G.gripOffX, ay - G.gripOffY, az - G.gripOffZ) - G.gripR;
    let d = db, part = 0;
    if (dh < d) { d = dh; part = 1; }
    if (dg < d) { d = dg; part = 2; }
    _solidHit.dBlade = db; _solidHit.dHan = dh; _solidHit.dGrip = dg; _solidHit.part = part;
    if (d - ballR <= eps) { _solidHit.t = 0; return _solidHit; }
  }
  if (len < 1e-9) { _solidHit.t = -1; return _solidHit; }
  let t = 0, dist = 0;
  for (let i = 0; i < maxIter; i++) {
    const px = ax + dx * t, py = ay + dy * t, pz = az + dz * t;
    const db = sdfBladeElliptic(px, py, pz, Rx, Ry, hT);
    const dh = sdfCapsuleAB(px, py, pz, G.hanAx, G.hanAy, G.hanAz, G.hanBx, G.hanBy, G.hanBz, G.hanR);
    const dg = Math.hypot(px - G.gripOffX, py - G.gripOffY, pz - G.gripOffZ) - G.gripR;
    let d = db, part = 0;
    if (dh < d) { d = dh; part = 1; }
    if (dg < d) { d = dg; part = 2; }
    _solidHit.dBlade = db; _solidHit.dHan = dh; _solidHit.dGrip = dg; _solidHit.part = part;
    dist = d - ballR;
    if (dist <= eps) { _solidHit.t = t; return _solidHit; }
    t += dist / len;                 // avance conservador: nunca se salta la superficie
    if (t > 1) { _solidHit.t = -1; return _solidHit; }
  }
  _solidHit.t = dist < CCD_TUNE.glaze ? t : -1;
  return _solidHit;
}

/* Scratches de la CCD (preasignados: CERO asignaciones por frame). */
export const ccdPosA = new THREE.Vector3(), ccdPosB = new THREE.Vector3();
export const ccdNrmA = new THREE.Vector3(), ccdNrmB = new THREE.Vector3();
export const ccdRgtA = new THREE.Vector3(), ccdRgtB = new THREE.Vector3();
export const ccdUpA = new THREE.Vector3(), ccdUpB = new THREE.Vector3();
export const ccdC0 = new THREE.Vector3(), ccdC1 = new THREE.Vector3();
export const ccdP = new THREE.Vector3();
export const ccdNL = new THREE.Vector3();

export function createPaddleSim(who, index) {
  return {
    pos: new THREE.Vector3(),
    prev: new THREE.Vector3(),
    // v3.7.1-FEEL2 · pose CRUDA anterior (sin la proyección de latencia):
    // glitch, velInst y Kalman se alimentan SIEMPRE de ella para que la
    // predicción de 5 ms jamás se realimente a sí misma
    rawPrev: new THREE.Vector3(),
    vel: new THREE.Vector3(),
    velInst: new THREE.Vector3(),   // v2.29: velocidad instantánea (sin media móvil)
    omega: new THREE.Vector3(),
    prevQuat: new THREE.Quaternion(),
    quatInit: false,
    velBuf: [],
    prevT: -1,
    normal: new THREE.Vector3(0, 0, 1),
    right: new THREE.Vector3(1, 0, 0),
    up: new THREE.Vector3(0, 1, 0),
    // v2.29: base del frame anterior (colisión barrida con rotación)
    prevNormal: new THREE.Vector3(0, 0, 1),
    prevRight: new THREE.Vector3(1, 0, 0),
    prevUp: new THREE.Vector3(0, 1, 0),
    cooldown: 0,
    glitchT: 0,   // r87 §7.5-lite: s de cuarentena de contactos tras un glitch
    // v3.7.5-PAD1 · separación de TRES relojes que REST2 tenía fundidos en
    // `cooldown`: el bloqueo FÍSICO anti-chatter (physLockT, 10-35 ms — el
    // empujón sobre un microbote NUNCA atraviesa la hoja), el bloqueo de la
    // CARA TRASERA (backFaceLockT, 220 ms — sin doble golpe fantasma al frenar
    // el brazo) y el enfriamiento de EVENTO/ÁRBITRO (cooldown, sin cambios).
    physLockT: 0,      // anti-chatter físico mínimo (10 ms en cara, 35 ms mango/canto)
    backFaceLockT: 0,  // impide doble golpe por la cara trasera al frenar el brazo (220 ms)
    lastFaceSide: 0,   // +1 | -1 última cara golpeada (0 = ninguna/mango/canto)
    who,
    index,
    active: false,
  };
}

export function setPaddleBasis(p, q) {
  p.normal.set(0, 0, 1).applyQuaternion(q);
  p.right.set(1, 0, 0).applyQuaternion(q);
  p.up.set(0, 1, 0).applyQuaternion(q);
}

/** Aerodinámica (arrastre + Magnus + decaimiento del giro) compartida
 *  por la física real y TODOS los simuladores: una sola ecuación. */
export function applyAerodynamics(vel, spin, h, dragMul, magnusMul) {
  // v2.102: dragMul — la bola-bomba PESA (0.30 en el asedio): corta el aire
  // y los tiros altos llegan a la diana (el drag 0.142 del ping-pong se
  // comía la mitad de la velocidad en 1 s y la bomba caía 2-4 m antes).
  // v3.6.36 · SÚPER EFECTO: magnusMul amplifica el Magnus SOLO en la bola
  // marcada (ball.ppEfecto); los simuladores no la marcan → 1 (sin cambio).
  const dm = (dragMul === undefined) ? 1 : dragMul;
  const mm = (magnusMul === undefined) ? 1 : magnusMul;
  const sp = vel.length();
  if (sp > 1e-6) {
    vel.multiplyScalar(Math.max(0, 1 - DIMS.airDragK * dm * sp * h));
  }
  if (spin.lengthSq() > 1e-4) {
    tmpM.crossVectors(spin, vel).multiplyScalar(DIMS.magnus * mm * h);
    vel.add(tmpM);
    spin.multiplyScalar(Math.max(0, 1 - DIMS.spinDecayAir * h));
  }
}

/** r102 · §7.5 DEL ESTUDIO · INTEGRADOR DE VUELO RK4 (verificación R87:
 *  «integrador Euler a dt de frame, RK4 ✗» — adoptado). Derivada del vuelo:
 *  dx/dt = v · dv/dt = g + a_aero(v, spin) con el spin CONGELADO en el paso
 *  (su decaimiento es lento y sigue aplicándose UNA vez por paso, igual que
 *  hacía applyAerodynamics — mismo contrato, mejor orden). Consumida por
 *  stepPhysics Y por los simuladores (predictor IA + solver de saque):
 *  UNA sola ecuación compartida — doctrina v3.0.5-FIS1. Cero asignaciones. */
function _aeroAccel(v, spin, dm, mm, out) {
  out.set(0, DIMS.gravity, 0);
  const sp = v.length();
  const wLen = spin.length();
  // FIS2 · parámetro adimensional de spin S = (r·ω)/v (régimen aerodinámico
  // real, bola de 40 mm): el arrastre y el Magnus dejan de ser constantes y
  // dependen del RÉGIMEN. Nota: con spin = 0 (tests ITTF), S = 0 →
  // dragSpinMul = 1 y magSat = 1 (invariante ITTF byte a byte).
  const S = (sp > 0.25 && wLen > 1e-2)
    ? (DIMS.ballRadius * wLen) / sp : 0;
  if (sp > 1e-6) {
    // Arrastre inducido por rotación: el topspin intenso cae al final de
    // la mesa (la gota característica del looper)
    const dragSpinMul = 1 + Math.min(0.45, 0.38 * S);
    out.addScaledVector(v, -DIMS.airDragK * dm * dragSpinMul * sp);
  }
  if (wLen > 1e-2 && sp > 1e-6) {
    // Saturación natural del coeficiente Magnus en giros altos (evita la
    // flotación irreal de ω gigantes)
    const magSat = 1 / (1 + 0.42 * S);
    _rkMag.crossVectors(spin, v).multiplyScalar(DIMS.magnus * mm * magSat);
    out.add(_rkMag);
  }
}
export function integraVuelo(pos, vel, spin, h, dragMul, magnusMul) {
  const dm = (dragMul === undefined) ? 1 : dragMul;
  const mm = (magnusMul === undefined) ? 1 : magnusMul;
  _aeroAccel(vel, spin, dm, mm, _rkA1);                       // k1v = a(v)
  _rkV.copy(vel).addScaledVector(_rkA1, h * 0.5);
  _aeroAccel(_rkV, spin, dm, mm, _rkA2);                      // k2v = a(v+h/2·k1v)
  _rkV.copy(vel).addScaledVector(_rkA2, h * 0.5);
  _aeroAccel(_rkV, spin, dm, mm, _rkA3);                      // k3v = a(v+h/2·k2v)
  _rkV.copy(vel).addScaledVector(_rkA3, h);
  _aeroAccel(_rkV, spin, dm, mm, _rkA4);                      // k4v = a(v+h·k3v)
  // x += h·v + h²/6·(k1v+k2v+k3v)  (RK4 exacto con k1x=v, k2x=v+h/2·k1v…)
  _rkSum.copy(_rkA1).add(_rkA2).add(_rkA3);
  pos.addScaledVector(vel, h).addScaledVector(_rkSum, h * h / 6);
  // v += h/6·(k1v + 2k2v + 2k3v + k4v)
  _rkSum.copy(_rkA1).addScaledVector(_rkA2, 2).addScaledVector(_rkA3, 2).add(_rkA4);
  vel.addScaledVector(_rkSum, h / 6);
  // decaimiento del giro: UNA vez por paso (contrato applyAerodynamics)
  if (spin.lengthSq() > 1e-4) {
    spin.multiplyScalar(Math.max(0, 1 - DIMS.spinDecayAir * h));
  }
}

/**
 * Seguimiento de precisión del mando:
 *  - velocidad lineal = media móvil en una ventana de 70 ms (estable ante
 *    el jitter del tracking, imprescindible para golpes reproducibles);
 *  - velocidad angular (rad/s) a partir del delta de cuaterniones, para
 *    poder dar efecto con la muñeca como con una pala real.
 * r57 · CONTRATO (auditoría R1): `dt` es la base temporal de la FÍSICA —
 * el dtFis del frame (PASO_TUNE.fisMax, cap 1/12), la misma con la que
 * integra la bola. NUNCA el dt de UI (cap 1/30): con frames caídos de
 * 33-83 ms dividir el Δpos real por 1/30 infla el swing y el golpe pasa a
 * depender del lag del casco. Llamador: c12, tick de mandos.
 */
// r102 · §7.2 · UN EJE del Kalman: estado [p, v, P11, P12, P22] en a[o..o+4],
// medida z, arranque en frío compartido a[15]. Forma escalar cerrada.
const _kfEje = function (a, o, z, vInst, dt) {
  const dt2 = dt * dt;
  // predict: p⁻ = p + v·dt · P⁻ con ruido de aceleración humana (QA)
  const p = a[o] + a[o + 1] * dt;
  const P11 = a[o + 2] + 2 * a[o + 3] * dt + a[o + 4] * dt2 +
    KF_TUNE.qa * dt2 * dt2 * 0.25;
  const P12 = a[o + 3] + a[o + 4] * dt + KF_TUNE.qa * dt2 * dt * 0.5;
  const P22 = a[o + 4] + KF_TUNE.qa * dt2;
  const y = z - p;
  const gate = Math.max(KF_TUNE.gateBase,
    DIMS.paddleVelClamp * KF_TUNE.gateVelMul * dt);
  if (Math.abs(y) > gate) {
    // RE-NACE: la medida manda, la incertidumbre vuelve a nacer ancha
    a[o] = z;
    a[o + 1] = vInst;
    a[o + 2] = KF_TUNE.r * 10;
    a[o + 3] = 0;
    a[o + 4] = DIMS.paddleVelClamp * DIMS.paddleVelClamp;
    a[15] = 0;
  } else {
    const S = P11 + KF_TUNE.r;
    const K1 = P11 / S, K2 = P12 / S;
    a[o] = p + K1 * y;
    a[o + 1] += K2 * y;
    a[o + 2] = P11 - K1 * P11;
    a[o + 3] = P12 - K1 * P12;
    a[o + 4] = P22 - K2 * P12;
    if (a[15] < KF_TUNE.warmN) a[15]++;
  }
};

export function updatePaddleSim(ps, pos, quat, now, dt) {
  ps.prev.copy(ps.pos);
  // v2.29: conservar la base ORIENTADA del frame anterior (barrido con giro)
  ps.prevNormal.copy(ps.normal);
  ps.prevRight.copy(ps.right);
  ps.prevUp.copy(ps.up);
  ps.pos.copy(pos);
  setPaddleBasis(ps, quat);

  // r87 · §7.5-LITE · DETECCIÓN DEL GLITCH ANTES DE DERIVAR VELOCIDAD: si la
  // muestra salta más de paddleGlitchSpeed·dt (re-centrado, hitch del casco,
  // pérdida momentánea de tracking), esta ventana de velocidad está
  // CONTAMINADA por completo — se descarta, se limpia el buffer y la pala
  // entra en cuarentena de contactos (paddleGlitchT, consume collidePaddleSweep).
  // Cero asignaciones: tres escalares + un length = 0.
  const _gDt = (ps.prevT > 0 && dt > 0 && dt < 0.2) ? dt : 0;
  // v3.7.1-FEEL2 · el glitch se juzga sobre la pose CRUDA (pos vs rawPrev):
  // comparar contra ps.prev (pose proyectada el frame anterior) metería la
  // propia predicción en la medición — bucle de realimentación prohibido.
  const _gGlitch = _gDt > 0 &&
    pos.distanceToSquared(ps.rawPrev) > DIMS.paddleGlitchSpeed * DIMS.paddleGlitchSpeed * _gDt * _gDt;
  if (_gGlitch) {
    ps.glitchT = DIMS.paddleGlitchT;
    ps.velBuf.length = 0;
    ps.vel.set(0, 0, 0);     // FIS2: la velocidad heredada TAMBIÉN está
                             // contaminada por el salto de tracking
    ps.omega.set(0, 0, 0);   // el Δω del salto también está contaminado
  }
  if (ps.glitchT > 0) ps.glitchT = Math.max(0, ps.glitchT - dt);

  if (ps.prevT > 0 && dt > 0 && !_gGlitch) {
    tmpV.copy(pos).sub(ps.rawPrev).divideScalar(dt);   // FIS2-FEEL2: pose cruda
    // v2.29: velocidad INSTANTÁNEA disponible (con techo anti-picos)
    ps.velInst.copy(tmpV);
    if (ps.velInst.length() > DIMS.paddleVelClamp) ps.velInst.setLength(DIMS.paddleVelClamp);
    ps.velBuf.push({ t: now, x: tmpV.x, y: tmpV.y, z: tmpV.z });
  }
  while (ps.velBuf.length && now - ps.velBuf[0].t > SERVE_TUNE.velWindow) ps.velBuf.shift();

  // FIS2 · KALMAN POR EJE SIN RETARDO DE FASE (evolución del r102 §7.2):
  // el filtro corre SIEMPRE (aun con el buffer vacío en cuarentena) y un
  // glitch de tracking REINICIA su calentamiento (kfArr[15] = 0) para que
  // el posterior viejo no siga mandando con datos contaminados. Convergido,
  // el POSTERIOR se lee DIRECTO en ps.vel (sin lerp: cero lag de fase);
  // la media-móvil queda sólo como ARRANQUE EN FRÍO. Cero asignaciones
  // (el estado nace UNA vez por pala). GATING DE INNOVACIÓN dentro de
  // _kfEje: medida fuera de puerta ⇒ el filtro RE-NACE con la medida,
  // conviviendo con el §7.5-LITE (cuarentena de glitch).
  const kfArr = ps.kfArr || (ps.kfArr = new Float64Array(16));
  if (_gGlitch) {
    kfArr[15] = 0;          // reinicio limpio tras glitch de tracking
  } else if (_gDt > 0) {
    _kfEje(kfArr, 0, pos.x, ps.velInst.x, _gDt);
    _kfEje(kfArr, 5, pos.y, ps.velInst.y, _gDt);
    _kfEje(kfArr, 10, pos.z, ps.velInst.z, _gDt);
  }

  if (kfArr[15] >= KF_TUNE.warmN) {
    // Kalman convergido: lectura directa del estado posterior sin retardo
    ps.vel.set(kfArr[1], kfArr[6], kfArr[11]);
    if (ps.vel.length() > DIMS.paddleVelClamp) ps.vel.setLength(DIMS.paddleVelClamp);
  } else if (ps.velBuf.length) {
    // arranque en frío: media-móvil de la ventana (comportamiento v2.29)
    tmpV.set(0, 0, 0);
    for (const s of ps.velBuf) {
      tmpV.x += s.x; tmpV.y += s.y; tmpV.z += s.z;
    }
    tmpV.divideScalar(ps.velBuf.length);
    ps.vel.lerp(tmpV, SERVE_TUNE.velLerp);
    if (ps.vel.length() > DIMS.paddleVelClamp) ps.vel.setLength(DIMS.paddleVelClamp);
  }

  // v3.7.1-FEEL2 · COMPENSACIÓN DE LATENCIA WEBXR (~5 ms): en Quest 3 hay
  // 11-16 ms entre la lectura de pose y el compositor — proyectar ps.pos
  // leadTime hacia delante con la velocidad del KALMAN CONVERGIDO hace el
  // contacto visual y táctil 1:1. Puertas: sólo pala del jugador, sin
  // glitch, filtro templado y velocidad ≥ leadMinSpeed (bajo ella no
  // proyecta: micro-jitter con pala quieta). CRÍTICO: la MEDIDA (glitch,
  // velInst, _kfEje) siguió arriba con la pose cruda pos vs rawPrev — la
  // proyección jamás entra en el filtro (sin realimentación).
  if (ps.who === 'player' && !_gGlitch && kfArr[15] >= KF_TUNE.warmN &&
      CCD_TUNE.leadTime > 0) {
    if (ps.vel.lengthSq() >= CCD_TUNE.leadMinSpeed * CCD_TUNE.leadMinSpeed) {
      ps.pos.addScaledVector(ps.vel, CCD_TUNE.leadTime);
    }
  }
  ps.rawPrev.copy(pos);

  if (!ps.quatInit) {
    ps.prevQuat.copy(quat);
    ps.quatInit = true;
  }
  tmpDeltaQ.copy(ps.prevQuat).invert().premultiply(quat);
  if (tmpDeltaQ.w < 0) tmpDeltaQ.set(-tmpDeltaQ.x, -tmpDeltaQ.y, -tmpDeltaQ.z, -tmpDeltaQ.w);
  const ang = 2 * Math.acos(Math.min(1, tmpDeltaQ.w));
  // r87: en el frame del glitch el Δω del salto NUNCA entra (omega ya a cero)
  if (ang > 1e-4 && dt > 0 && !_gGlitch) {
    const s = Math.sqrt(Math.max(1e-12, 1 - tmpDeltaQ.w * tmpDeltaQ.w));
    tmpV.set(tmpDeltaQ.x / s, tmpDeltaQ.y / s, tmpDeltaQ.z / s).multiplyScalar(ang / dt);
    ps.omega.lerp(tmpV, BOTE_TUNE.omegaLerp);
  } else {
    ps.omega.multiplyScalar(Math.max(0, 1 - dt * BOTE_TUNE.omegaDecay));
  }
  ps.prevQuat.copy(quat);
  ps.prevT = now;
}

/** Efecto del giro al botar en la mesa: topspin acelera, backspin frena, lateral desvía.
 *  v3.6.36 · kickMul (ruta legada, física < 0.5): amplifica el pateo SOLO
 *  en la bola marcada por el SÚPER EFECTO. */
export function applyBounceSpin(vel, spin, kickMul) {
  const km = (kickMul === undefined) ? 1 : kickMul;
  vel.x -= DIMS.bounceSpinKick * km * spin.z;
  vel.z += DIMS.bounceSpinKick * km * spin.x;
  spin.multiplyScalar(BOTE_TUNE.spinDecayBote);
}

/** v3.0.5-FIS1 · P2 — BOTE FÍSICO con deslizamiento (slip-coupled).
 *  UNA sola ecuación COMPARTIDA por collideTable (física real),
 *  predictStrike (IA) y simulateServePath (solver de saque): los tres
 *  predicen con la MISMA física nueva, sin réplicas a mano.
 *  · velocidad de la superficie de contacto: ux = vx + r·ωz, uz = vz − r·ωx
 *  · impulso tangencial que frena el deslizamiento con inercia de CASCARÓN
 *    (m_eff = 2/5·m para la bola reglamentaria hueca)
 *  · agarre de la mesa según el IMPACTO (grip 0,22 → 0,60) + tope de Coulomb
 *  · Δω = (rc × J)/I con I = 2/3·m·r² → Δωx = −(3/2r)·Δvz · Δωz = +(3/2r)·Δvx
 *  Resultado: el TOPSPIN patea al botar y conserva/gana giro, el BACKSPIN
 *  frena en seco y la mesa le come el efecto, el LATERAL desvía — y todo
 *  ESCALA con la velocidad de impacto. `impact` = |vel.y| de entrada. */
export function bounceOnTable(vel, spin, impact, coupleMul) {
  // v3.6.36 · SÚPER EFECTO: coupleMul amplifica el acople giro-mesa SOLO
  // en la bola marcada (topspin patea más hacia delante, backspin frena
  // más, lateral desvía más). El TOPE de Coulomb sigue mandando: la
  // desviación extra queda LIMITADA y dependiente del spin (petición del
  // dueño: «el rival hábil debe poder contrarrestarlo»). Predicción de la
  // IA y solver de saque no marcan → 1 (predicen con la física de siempre).
  const cm = (coupleMul === undefined) ? 1 : coupleMul;
  const r = DIMS.ballRadius;
  vel.y = impact * DIMS.tableRestitution;
  const ux = vel.x + r * spin.z * cm;
  const uz = vel.z - r * spin.x * cm;
  const g = DIMS.bounceGripMin + (DIMS.bounceGripMax - DIMS.bounceGripMin) *
            Math.min(1, impact / BOTE_TUNE.gripImpactRef);
  // Δv (por unidad de masa) que anularía el deslizamiento: −u·m_eff/m = −u·cascaronInercia
  // con tope de Coulomb: |Δv| ≤ grip·(1+e)·impacto
  let dvx = -ux * BOTE_TUNE.cascaronInercia * g;
  let dvz = -uz * BOTE_TUNE.cascaronInercia * g;
  const dvm = Math.hypot(dvx, dvz);
  const cap = g * (1 + DIMS.tableRestitution) * impact;
  if (dvm > cap) { const s = cap / dvm; dvx *= s; dvz *= s; }
  vel.x += dvx;
  vel.z += dvz;
  // acoplo giro-velocidad del cascarón: Δωx = −(cascaronAcoplo/r)·Δvz · Δωz = +(cascaronAcoplo/r)·Δvx
  const kf = BOTE_TUNE.cascaronAcoplo / r;
  spin.x += -kf * dvz;
  spin.z += +kf * dvx;
}

/* =====================================================================
 *  v3.0.5-FIS1 · PALAS CON CARÁCTER
 *  Las skins del PRO TRAINING (conseguidas con puntos) ya son JUEGO:
 *  cada goma modula el golpe del JUGADOR (la IA siempre juega neutra).
 *    spin    → multiplicador de efecto (brush + agarre tangencial de la goma)
 *    power   → multiplicador de potencia (restitución + empuje del cuerpo)
 *    control → >1 el canto PERDONA (menos penalización de punto dulce),
 *              <1 el canto castiga más
 *    dual    → DOBLE GOMA: cada CARA de la hoja tiene su propia goma
 *              (cara de la normal = «A», cara trasera = «B»), como las
 *              palas reales de goma roja/negra
 *  Interruptor DIMS.paddlePerks (0 = todas las palas neutras, como siempre).
 *  La skin equipada vive en el perfil del entrenamiento (ppxr_train_v1) y
 *  el módulo la sincroniza con __PP_SET_PADDLE_SKIN; aquí además se lee al
 *  arrancar por si el módulo aún no ha despertado.
 * ===================================================================== */
const PADDLE_PERKS = {
  clasica:  { tag: 'perk_eq', col: '#8fa0b8', spin: 1.00, power: 1.00, control: 1.00 },
  fuego:    { tag: 'perk_of', col: '#ff7a4a', spin: 1.08, power: 1.12, control: 0.85 },
  hielo:    { tag: 'perk_de', col: '#63c8f0', spin: 1.00, power: 0.90, control: 1.30 },
  oro:      { tag: 'perk_po', col: '#f2c14e', spin: 0.94, power: 1.16, control: 1.00 },
  arcoiris: { tag: 'perk_ef', col: '#c07aff', spin: 1.22, power: 0.96, control: 1.00 },
  carbon:   { tag: 'perk_dg', col: '#ff2d2d', spin: 1.06, power: 1.06, control: 1.06,
              dual: { '1': { spin: 1.20, power: 1.00 },     // cara A: goma de GIRO
                     '-1': { spin: 0.92, power: 1.18 } } }, // cara B: goma DURA
};
let __ppEquippedSkin = 'clasica';
try {
  window.__PP_PADDLE_PERKS = PADDLE_PERKS;
  window.__PP_SET_PADDLE_SKIN = __ppSetPaddleSkin;
} catch (e) { /* */ }
function __ppSetPaddleSkin(id) {
  __ppEquippedSkin = (PADDLE_PERKS[id] ? id : 'clasica');
  try { window.__PP_PADDLE_SKIN = __ppEquippedSkin; } catch (e) { /* */ }
}
try {
  const rawSk = localStorage.getItem('ppxr_train_v1');
  if (rawSk) __ppSetPaddleSkin((JSON.parse(rawSk).skin) || 'clasica');
} catch (e) { /* sin localStorage: clásica */ }
/** Perks del golpe actual. `faceSide` = cara de la hoja que golpea
 *  (+1 = la que mira la normal de la pala, −1 = la trasera). */
export function paddlePerkFor(who, faceSide) {
  if (who !== 'player' || DIMS.paddlePerks < 0.5) return null;
  const p = PADDLE_PERKS[__ppEquippedSkin] || PADDLE_PERKS.clasica;
  if (p.dual) {
    const f = p.dual[faceSide] || {};
    return { spin: f.spin || 1, power: f.power || 1, control: p.control || 1 };
  }
  return { spin: p.spin, power: p.power, control: p.control };
}

/** v3.1.2-CCD1 · envoltorio compatible con la firma antigua: pose única en k
 *  (labs de QA, solver hook, rutas online). */
