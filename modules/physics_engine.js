/* =====================================================================
 * CRAZY PING PONG · MOD90 (v3.8.0) · MOTOR DE FÍSICA
 * =====================================================================
 * Artefacto REPRODUCIBLE generado por scripts/gen_mod90.py desde
 * c04_fisica_ccd.js + c05_colisiones_ia_golpeo.js (la fuente de verdad
 * sigue en core/). NO editar a mano: regenerar.
 *
 * · RK4 + Magnus, CCD por SDF, bote slip-coupled, solver de tiro, IA de
 *   golpeo — UNA sola ecuación física (doctrina FIS1), ahora en un módulo.
 * · En el navegador lo carga build_game.py ANTES del monolito y el shim
 *   05b enchufa DIMS/SERVE_TUNE/T tras ejecutarse c02 — el MISMO timing
 *   relativo que tenía la carga inline (foto CANTO1 intacta). En Node lo
 *   enchufan los wrappers core/c04|c05 (solo-arneses, rutas de siempre).
 * · Las referencias son LAS del núcleo (sin copias): las mutaciones en
 *   caliente de c12 (poderes sobre DIMS.hitAssistRadius, SERVE_TUNE vivo)
 *   se ven aquí porque son el mismo objeto.
 * · Registro doble: exports ES + globalThis.PP_PHYS {init, api} +
 *   globales individuales para QA. Cero asignaciones nuevas en el camino
 *   caliente (todo el código es VERBATIM de c04+c05 salvo lo anotado).
 * ===================================================================== */
import * as THREE from 'three';

/* MOD90 · config enchufable (antes: import de c02/c00). */
let DIMS = null;
let SERVE_TUNE = null;
let T = null;
export function initPhysicsEngine({ DIMS: d, SERVE_TUNE: s, T: t } = {}) {
  if (d) DIMS = d;
  if (s) SERVE_TUNE = s;
  if (t) T = t;
  if (DIMS) HIT_ASSIST_BASE = DIMS.hitAssistRadius;   // foto CANTO1
}

/* ═══════════ c04_fisica_ccd.js (verbatim) ═══════════ */

export const MAX_SUBSTEP_DT = 1 / 480;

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

/* =====================================================================
 *  r228 · FASE 228 · RESP_TUNE — LA RESPUESTA DE CONTACTO COMO DATOS
 *  ---------------------------------------------------------------------
 *  Extensión de la directiva del dueño («todo data-driven», BOTE_TUNE
 *  r56) a los literales de respuesta que aún vivían DENTRO de las
 *  funciones: rebotes de red (cinta y cuerpo), suelo en dos regímenes,
 *  muros y techo de la sala, esponja no lineal de la goma, rampa de
 *  asistencia de golpeo, umbral de captura de reposo y relojes anti
 *  doble-golpe. Valores IDÉNTICOS a los de siempre (el golden de
 *  trayectorias test_fisica.mjs manda: moverlos no cambia ni un
 *  milímetro la simulación — afinarlos ahora es editar UNA fila).
 *  Vivo en window.__ppDebug.respTune (registro de c13).
 *  ===================================================================== */
export const RESP_TUNE = {
  // --- red: cinta (yC < netTopY) y cuerpo (por encima de la cinta)
  netCintaPad: 0.004,     // separación al posar la bola EN la cinta (m)
  netCintaVelZ: -0.18,    // rebote Z contra la cinta (invierte y amortigua)
  netCintaVelX: 0.55,     // fricción tangencial X de la cinta
  netCintaVelY: 0.75,     // supervivencia vertical de la cinta
  netCintaSpin: 0.4,      // giro que sobrevive a la cinta
  netCuerpoVelZ: 0.35,    // rozado por el CUERPO de la red: Z
  netCuerpoVelY: 0.4,     // cuerpo de la red: Y
  netCuerpoSpin: 0.5,     // cuerpo de la red: giro
  // --- suelo: zona muerta (impacto despreciable, r74) y bote vivo
  sueloMuertoImpacto: 0.3, // < 0,3 m/s (caída de 4,6 mm) la bola SE POSA
  sueloMuertoFric: 0.9,    // fricción X/Z del asentamiento
  sueloMuertoSpin: 0.5,    // giro que sobrevive al asentamiento
  sueloBoteK: 0.45,        // restitución vertical del bote vivo
  sueloFric: 0.85,         // fricción X/Z del bote vivo
  sueloSpin: 0.35,         // giro que sobrevive al bote vivo
  // --- sala: techo y muros invisibles (restitución única, ×4 sitios)
  salaRest: -0.4,          // × vel normal al rebotar (techo, ±X, ±Z)
  // --- canto de la mesa (regla ITTF: el canto cuenta como bote válido)
  cantoRestXZ: -0.45,      // salida lateral (X/Z) del interior del canto
  cantoBoteK: 0.45,        // salida vertical: rebote con signo forzado
  cantoSpin: 0.6,          // giro que sobrevive al golpe de canto
  // --- esponja no lineal de la goma (FIS2), ruta con FIS on
  esponjaLoImpacto: 0.8,   // impacto (m/s) donde la curva empieza
  esponjaSpan: 6.5,        // ancho (m/s) hasta la saturación (~7,3 m/s)
  esponjaE0: 0.68,         // e con toques suaves (absorbe)
  esponjaEGanancia: 0.22,  // subida de e hasta ~0,90 (smash, bottoming-out)
  // --- rampa de asistencia de golpeo (REST2)
  asistLoVel: 1.2,         // ≤ 1,2 m/s sin halo (plataforma cero en reposo)
  asistSpanVel: 1.8,       // plena a 3,0 m/s (1,2 + 1,8)
  // --- captura de reposo (REST1): bola «realmente quieta»
  reposoCapturaVel: 0.65,  // |vRel| (m/s) bajo el cual la bola está quieta
  // --- relojes anti doble-golpe (PAD1/BLOC1)
  lockCuelloSost: 0.010,   // apoyo sostenido contra el cuello (10 ms)
  lockMango: 0.035,        // mango/canto vivo (35 ms)
  lockCaraViva: 0.22,      // cara viva ≥ lockCaraVel (220 ms)
  lockCaraRapida: 0.05,    // cara con impacto flojo (50 ms)
  lockCaraVel: 1.5,        // impacto (m/s) que activa el lock largo
  // --- FIS3 · red: anti doble-evento + RED BLANDA (sólo se activa con
  // DIMS.softNet ≥ 0.5; los multiplicadores soft con soft = 0 son 1).
  netLockT: 0.02,          // enfriamiento de la red (s): dos cruces en 20 ms
                           //   son el MISMO roce de cinta, no dos toques
  netSoftDip: 0.010,       // cesión de la cinta que cede (m): la bola se hunde
                           //   ≤10 mm en el plano — el centro JAMÁS lo cruza
  netSoftFlexK: 0.5,       // peso del meneo visual del CUERPO frente a la cinta
};

/* r-FEEL2 (fase 314) · LA PALA CON MEMORIA Y LA CINTA CON DIENTES — las dos
 * mejoras físicas PROPUESTAS del cierre FEEL1 (fase 312), decisión del dueño:
 *  · A · GOMA «MATADORA» DE BACKSPIN (restitución por giro entrante): el
 *    topsheet agarra la superficie del punto de contacto que llega girando
 *    EN CONTRA de la llegada y lanza: e gana hasta matSpinGain, saturado en
 *    matSpinRef rad/s. Topspin entrante NO castiga (sólo premia el backspin,
 *    como el encargo) — el 99 % de los rallies normales no cambia.
 *  · B · PATADA DE CINTA CON SPIN: el roce de cinta hoy ESCALA el giro
 *    (netCintaSpin) sin devolver el Δv tangencial de la fricción del tape —
 *    ahora el giro que SOBREVIVE empuja: topspin roza la cinta y sigue
 *    adelante (cae corta pero pasa), backspin la frena (se queda del lado
 *    del que golpea). Convención derivada del Magnus del módulo (topspin
 *    ⇔ ω_x·vz > 0) y de la superficie del contacto (u_bottom = −ω_x·r):
 *    Δv_z = +matKickZ·spin.x·r, acotado a matKickMax (m/s).
 *  · B2 (fase 317 · FIS7) · PATADA EN EL ROCE POR ENCIMA — completa la
 *    propuesta 3·2 en la rama que B no cubría: la bola que BESA la BANDA
 *    (yC ≥ netTopY, cruce limpio con roce) apoya su BASE sobre el tape
 *    (misma geometría que el bote en mesa — contacto abajo) y esa rama
 *    seguía ESCALANDO el giro sin Δv tangencial. La ecuación es LA MISMA
 *    de la casa (doctrina FIS1 · bounceOnTable): slip ux = vx + r·ωz ·
 *    uz = vz − r·ωx con el giro ENTRANTE al contacto (el frotado escalado
 *    es pérdida lumped, NO el slip), impulso de cascarón (m_eff = 2/5·m)
 *    con TOPE DE COULOMB cintaGrazeMu·Jn — Jn es el impulso normal que la
 *    rama YA aplica (vyPre − |vel.y| post, exacto con y sin red blanda):
 *    un roce casi horizontal
 *    apenas patan; un loop cargado SALE PROPULSADO, una cortada se AHOGA.
 *    Acoplo Δωx = −(3/2r)·Δvz · Δωz = +(3/2r)·Δvx y tope
 *    slip/(1+cascaronAcoplo) — el freno jamás invierte el deslizamiento.
 * KILL-SWITCHES VIVOS: window.__PP_FEEL2_TUNE es el MISMO objeto — poner
 * matSpinGain = 0 o matKickZ = 0 o cintaGrazeMu = 0 en runtime mata A, B
 * o B2 sin tocar nada más (y matSpinRef/matKickMax siguen siendo
 * palancas). Con FIS off la ruta A no existe (invariante del interruptor,
 * byte a byte); con matKickZ = 0 y cintaGrazeMu = 0 la red queda byte a
 * byte. QA headless: por import (sin window). */
export const FEEL2_TUNE = {
  matSpinGain: 0.07,      // A · e adicional máx por backspin entrante
  matSpinRef: 80,         // A · |ω| tangencial (rad/s) que satura el efecto
  matKickZ: 0.6,          // B · s de la patada (Δv = k·ω_x·r_ball)
  matKickMax: 0.30,       // B · techo de la patada (m/s) — sutil, nunca volleys
  cintaGrazeMu: 0.25,     // B2 · fricción bola↔cinta en el roce por encima
};                       //      (cinta lisa real: bajo la mesa 0.22→0.60 ·
                         //       0 = legado byte a byte — kill-switch)
try { window.__PP_FEEL2_TUNE = FEEL2_TUNE; } catch (e) { /* headless: QA por import */ }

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
/* FIS2 · Magnus EFECTIVO: DIMS.magnus (0.0052) es el coeficiente FIS —
 * sólo vuela con física viva (physicsRealism ≥ 0.5); en el rollback
 * legacy v2.x (physicsRealism < 0.5) se conserva el 0.0035 histórico
 * para que el interruptor de rollback siga siendo EXACTO. */
function _magnusEff() {
  return (DIMS.physicsRealism >= 0.5) ? DIMS.magnus : 0.0035;
}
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
    tmpM.crossVectors(spin, vel).multiplyScalar(_magnusEff() * mm * h);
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
    // la mesa (la gota característica del looper). FIS2: la curva sube de
    // min(0.45, 0.38·S) a min(0.55, 0.46·S) — un topspin alto aumenta
    // LIGERAMENTE la caída hacia el final de la mesa. Con spin = 0
    // (tests ITTF) S = 0 → dragSpinMul = 1 (invariante byte a byte).
    const dragSpinMul = 1 + Math.min(0.55, 0.46 * S);
    out.addScaledVector(v, -DIMS.airDragK * dm * dragSpinMul * sp);
  }
  if (wLen > 1e-2 && sp > 1e-6) {
    // Saturación natural del coeficiente Magnus en giros altos (evita la
    // flotación irreal de ω gigantes)
    const magSat = 1 / (1 + 0.42 * S);
    _rkMag.crossVectors(spin, v).multiplyScalar(_magnusEff() * mm * magSat);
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
    // r254 · FLUID2 · POOL de muestras: el push por frame ya no fabrica un
    // objeto (1-2/frame × 72-90 fps = churn de GC en pleno rally — hitches
    // del dueño); el shift() devuelve el sample al pool y el push lo
    // recicla. La forma {t,x,y,z} es idéntica: el consumidor no cambia.
    const _velPool = ps.velPool || (ps.velPool = []);
    const _vs = _velPool.pop() || {};
    _vs.t = now; _vs.x = tmpV.x; _vs.y = tmpV.y; _vs.z = tmpV.z;
    ps.velBuf.push(_vs);
  }
  while (ps.velBuf.length && now - ps.velBuf[0].t > SERVE_TUNE.velWindow) {
    const _velPool2 = ps.velPool || (ps.velPool = []);
    _velPool2.push(ps.velBuf.shift());   // r254: el sample vuelve al pool
  }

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
  let g = DIMS.bounceGripMin + (DIMS.bounceGripMax - DIMS.bounceGripMin) *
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
  let dvx = -ux * BOTE_TUNE.cascaronInercia * g;
  let dvz = -uz * BOTE_TUNE.cascaronInercia * g;
  const dvm = Math.hypot(dvx, dvz);
  const cap = g * (1 + DIMS.tableRestitution) * impact;
  if (dvm > cap) { const s = cap / dvm; dvx *= s; dvz *= s; }
  vel.x += dvx;
  vel.z += dvz;
  // FIS2 · ACOPLAMIENTO VERTICAL del bote con el giro entrañado (spin.x):
  // la mesa REDIRIGE el bote como la real. Apagado con FIS off (rollback
  // byte a byte) y con |ωx| ≤ 15 rad/s (giros de cortesía no alteran el
  // bote). Convenio del motor: spin.x < 0 = TOPSPIN (la parte superior
  // gira hacia delante — la caída del vuelo hacia −z), spin.x > 0 =
  // BACKSPIN. Intensidad rampa 15→140 rad/s (w ∈ [0,1]).
  //   · TOPSPIN: aplana el ángulo de salida (vel.y ×0.93 en giros muy
  //     altos) y la energía vertical retirada empuja el avance (vel.z
  //     acelera en su propio sentido — el bote «patea» hacia delante).
  //   · BACKSPIN: frena el avance horizontal y redondea el bote
  //     (vel.y ×1.05 capado) — la bola se queda «corta» con mucho corte.
  // Con spin = 0 (invariante ITTF) el bloque NO se ejecuta.
  if (DIMS.physicsRealism >= 0.5 && Math.abs(spin.x) > 15) {
    const w = Math.min(1, (Math.abs(spin.x) - 15) / 125);
    if (spin.x < 0) {
      const dy = vel.y * 0.14 * w;              // topspin aplana el bote y patea hacia delante
      vel.y -= dy;
      vel.z += (vel.z >= 0 ? dy : -dy) * 1.45 *
               Math.min(1, Math.abs(vel.z) / 0.8);
    } else {
      vel.y += vel.y * 0.09 * w;                // backspin redondea el bote y frena el avance
      const f = 1 - 0.24 * w;
      vel.x *= f;
      vel.z *= f;
    }
  }
  // SIDESPIN real en el bote (coherente con Magnus ω × v; spin = 0 intacto)
  if (DIMS.physicsRealism >= 0.5 && Math.abs(spin.y) > 15) {
    const wy = Math.min(1, (Math.abs(spin.y) - 15) / 125);
    const sideKick = Math.min(1.15, (0.35 + 0.80 * wy) * Math.min(1.2, impact / 3.5));
    const dirZ = vel.z < 0 ? -1 : 1;
    vel.x += Math.sign(spin.y) * dirZ * sideKick;
  }
  // acoplo giro-velocidad del cascarón: Δωx = −(cascaronAcoplo/r)·Δvz · Δωz = +(cascaronAcoplo/r)·Δvx
  const kf = BOTE_TUNE.cascaronAcoplo / r;
  spin.x += -kf * dvz;
  spin.z += +kf * dvx;
}

/* =====================================================================
 *  v3.13.0-PAL1 · SISTEMA DATA-DRIVEN DE PALAS (materiales · tier · modo)
 *  =====================================================================
 *  Evolución de «PALAS CON CARÁCTER» (v3.0.5-FIS1): la tabla deja de ser
 *  una lista de multiplicadores sueltos y pasa a ser un CATÁLOGO
 *  declarativo donde cada modelo define su MATERIAL y su TIER.
 *
 *  Campos de cada fila del PADDLE_CATALOG:
 *  ────────────────────────────────────────────────────────────────────
 *  · id (clave) · tag/col   etiqueta i18n y color de la tarjeta/tienda.
 *  · tier       'realistic' (permitida en TODOS los modos) |
 *               'fictional' (sólo arcade: DUELOS LOCOS y campeonatos con
 *               arcadeRules). En modo normal una fictional NO rompe la
 *               partida: se resuelve por FALLBACK a su equivalente
 *               realista (`fallback`) y la UI avisa.
 *  · MATERIAL (parámetros de goma/esponja/hoja):
 *    · grip        agarre tangencial de la goma — multiplica DIMS.rubberGrip
 *                  (transferencia de spin al «cepillar» la bola).
 *    · mu          coeficiente de fricción tangencial efectivo — multiplica
 *                  DIMS.rubberMu (tope de Coulomb del contacto de goma).
 *    · spin        multiplicador de efecto (brush + agarre, como FIS1).
 *    · power       multiplicador de potencia (restitución de esponja).
 *    · control     >1 el canto PERDONA (menos penalización de punto dulce),
 *                  <1 el canto castiga más (como FIS1).
 *    · spinRead    sensibilidad al giro ENTRANTE: multiplica la retención
 *                  del giro que ya trae la bola (0.35 base FIS2) — leer el
 *                  efecto obliga a cerrar/abrir el ángulo de la pala.
 *    · edgeLossMul modificador opcional de pérdida en canto/borde: escala
 *                  edgeRestLoss/edgeSpinLoss/edgeJitter.
 *  · dual        DOBLE GOMA { '1': {...}, '-1': {...} } — cada CARA de la
 *                hoja puede sobreescribir cualquier material (carbon).
 *  · fallback    (fictional) skin realistic equivalente para modos normales.
 *  · arcade      PERFIL DE EXAGERACIÓN (sólo fictional en modo arcade con
 *                arcadeRules): spinMul × brush, powerMul × restitución,
 *                magnusBoost × Magnus del vuelo de SU bola (ball.ppMagnusBoost)
 *                y bounceKick × acople del BOTE slip-coupled (ball.ppArcadeKick,
 *                consumido por bounceOnTable con el tope de Coulomb intacto).
 *
 *  Política por MODO (resolvePaddleForMode · PADDLE_MODES es DATO):
 *    match / survival / training / online / dobles → realistic only.
 *    arcade (DUELOS LOCOS, campeonatos) → fictional activa; sus valores
 *    ampliados SIEMPRE, y el perfil arcade (multipliers) sólo cuando el
 *    campeonato se configura con arcadeRules: true (los DUELOS LOCOS lo
 *    traen de serie: son los poderes locos de siempre).
 *  Interruptores intactos (no romper modos ni tests):
 *    DIMS.paddlePerks < 0.5 → todas las palas neutras (FIS1).
 *    DIMS.physicsRealism < 0.5 → sin perks en el golpe (rollback legacy).
 *  La skin equipada vive en el perfil del entrenamiento (ppxr_train_v1) y
 *  el módulo la sincroniza con __PP_SET_PADDLE_SKIN; aquí además se lee al
 *  arrancar por si el módulo aún no ha despertado. El MODO lo empuja el
 *  núcleo con __PP_SET_PADDLE_MODE(modoId, { arcadeRules }) — por defecto
 *  'match' (arneses Node deterministas: nunca dependen del DOM).
 * ===================================================================== */
const PADDLE_CATALOG = {
  /* ─────── TIER realistic — permitidas en TODOS los modos ─────── */
  clasica:  { tier: 'realistic', tag: 'perk_eq', col: '#8fa0b8',
              grip: 1.00, mu: 1.00, spin: 1.00, power: 1.00, control: 1.00,
              spinRead: 1.00, edgeLossMul: 1.00 },
  fuego:    { tier: 'realistic', tag: 'perk_of', col: '#ff7a4a',
              grip: 1.06, mu: 1.08, spin: 1.08, power: 1.12, control: 0.85,
              spinRead: 0.94, edgeLossMul: 1.12 },
  hielo:    { tier: 'realistic', tag: 'perk_de', col: '#63c8f0',
              grip: 0.94, mu: 0.92, spin: 1.00, power: 0.90, control: 1.30,
              spinRead: 1.15, edgeLossMul: 0.80 },
  oro:      { tier: 'realistic', tag: 'perk_po', col: '#f2c14e',
              grip: 0.96, mu: 0.98, spin: 0.94, power: 1.16, control: 1.00,
              spinRead: 1.00, edgeLossMul: 1.00 },
  arcoiris: { tier: 'realistic', tag: 'perk_ef', col: '#c07aff',
              grip: 1.12, mu: 1.15, spin: 1.22, power: 0.96, control: 1.00,
              spinRead: 1.08, edgeLossMul: 1.05 },
  carbon:   { tier: 'realistic', tag: 'perk_dg', col: '#ff2d2d',
              grip: 1.00, mu: 1.00, spin: 1.06, power: 1.06, control: 1.06,
              spinRead: 1.00, edgeLossMul: 1.00,
              dual: {                      // DOBLE GOMA real: cada cara, su material
                '1':  { grip: 1.10, mu: 1.08, spin: 1.20, power: 1.00,   // cara A: goma de GIRO
                        spinRead: 1.10, edgeLossMul: 1.05 },
                '-1': { grip: 0.92, mu: 0.95, spin: 0.92, power: 1.18,   // cara B: goma DURA
                        spinRead: 0.88, edgeLossMul: 0.94 } } },
  neon:     { tier: 'realistic', tag: 'perk_ne', col: '#39ff88',
              grip: 1.04, mu: 1.06, spin: 1.10, power: 0.98, control: 0.95,
              spinRead: 1.05, edgeLossMul: 1.08 },
  fantasma: { tier: 'realistic', tag: 'perk_fa', col: '#bfe9ff',
              grip: 0.92, mu: 0.90, spin: 0.96, power: 0.92, control: 1.20,
              spinRead: 1.18, edgeLossMul: 0.85 },
  campeon:  { tier: 'realistic', tag: 'perk_ch', col: '#ffd700',
              grip: 1.02, mu: 1.02, spin: 1.04, power: 1.04, control: 1.08,
              spinRead: 1.04, edgeLossMul: 0.95 },
  /* ─────── TIER fictional — SOLO arcade (duelos locos · arcadeRules) ── */
  plasma:   { tier: 'fictional', tag: 'perk_px', col: '#00d4ff',
              fallback: 'fuego',
              grip: 1.30, mu: 1.25, spin: 1.45, power: 1.30, control: 0.78,
              spinRead: 1.35, edgeLossMul: 1.35,
              arcade: { spinMul: 1.55, powerMul: 1.25, magnusBoost: 1.40,
                        bounceKick: 1.35 } },
  caos:     { tier: 'fictional', tag: 'perk_ca', col: '#ff2dd0',
              fallback: 'arcoiris',
              grip: 1.20, mu: 1.30, spin: 1.30, power: 1.25, control: 0.90,
              spinRead: 1.20, edgeLossMul: 0.60,   // el caos PERDONA el canto (ficción)
              arcade: { spinMul: 1.45, powerMul: 1.30, magnusBoost: 1.55,
                        bounceKick: 1.60 } },
};
/* PAL1 · Política por modo (DATO): true = el modo ADMITE palas fictional.
 * Modo desconocido → NO arcade (fallback seguro, jamás rompe la partida). */
const PADDLE_MODES = {
  match: false, survival: false, training: false,
  online: false, dobles: false,
  arcade: true,                    // campeonatos (arcadeRules del manifest)
  duelos: true,                    // DUELOS LOCOS: arcade con perfil de serie
};
/* Claves de material que la cara (dual) puede sobreescribir. */
const PADDLE_MAT_KEYS = ['grip', 'mu', 'spin', 'power', 'control',
  'spinRead', 'edgeLossMul'];

let __ppEquippedSkin = 'clasica';
let __ppGameMode = 'match';        // modo vivo del juego (push del núcleo)
let __ppArcadeRules = false;       // perfil arcade del modo vivo (duelos/campeonato)
try {
  window.__PP_PADDLE_PERKS = PADDLE_CATALOG;   // compat r83 (tag/col/dual intactos)
  window.__PP_SET_PADDLE_SKIN = __ppSetPaddleSkin;
  window.__PP_SET_PADDLE_MODE = __ppSetPaddleMode;
  window.__PP_RESOLVE_PADDLE = resolvePaddleForMode;
} catch (e) { /* */ }
function __ppSetPaddleSkin(id) {
  __ppEquippedSkin = (PADDLE_CATALOG[id] ? id : 'clasica');
  try { window.__PP_PADDLE_SKIN = __ppEquippedSkin; } catch (e) { /* */ }
  __ppPublicaEstado();
}
/** PAL1 · el núcleo empuja el modo (Rules.startMatch, entrenamiento,
 *  campeonatos). Modo desconocido → 'match' (seguro). Idempotente. */
function __ppSetPaddleMode(modoId, opts) {
  const arcade = PADDLE_MODES[modoId] === true;
  __ppGameMode = arcade || PADDLE_MODES[modoId] !== undefined
    ? modoId : 'match';
  __ppArcadeRules = arcade &&
    !!((opts && opts.arcadeRules) || modoId === 'duelos');
  __ppPublicaEstado();
}
/** Estado EFECTIVO para la UI (tienda, avisos): qué pala rige y por qué. */
function __ppPublicaEstado() {
  try {
    const r = resolvePaddleForMode(__ppEquippedSkin, __ppGameMode, __ppArcadeRules);
    window.__PP_PADDLE_MODE_STATE = {
      skin: __ppEquippedSkin, mode: __ppGameMode,
      arcadeRules: __ppArcadeRules,
      efectiva: r.skin, tier: r.tier,
      restringida: r.restricted, fallbackDe: r.fallbackFrom || '',
    };
  } catch (e) { /* */ }
}
try {
  const rawSk = localStorage.getItem('ppxr_train_v1');
  if (rawSk) __ppSetPaddleSkin((JSON.parse(rawSk).skin) || 'clasica');
} catch (e) { /* sin localStorage: clásica */ }

/** PAL1 · merge de MATERIAL de la CARA golpeada sobre el material base:
 *  cada clave de PADDLE_MAT_KEYS toma el valor de la cara si existe y el
 *  de la base si no (1 = neutro). faceSide +1 = cara de la normal, −1 = trasera. */
function __ppMaterialCara(p, faceSide) {
  const f = (p.dual && p.dual[String(faceSide)]) || null;
  const e = {};
  for (const k of PADDLE_MAT_KEYS) {
    e[k] = (f && f[k] !== undefined) ? f[k]
      : (p[k] !== undefined ? p[k] : 1);
  }
  return e;
}
/** PAL1 · RESOLVEDOR por modo (spec data-driven del dueño).
 *  `faceSide` = cara golpeada (+1 = normal, −1 = trasera; merge dual).
 *  Devuelve { skin, tier, params, restricted, fallbackFrom, arcadeOn } donde
 *  `params` son los parámetros EFECTIVOS del golpe (cara aplicada y perfil
 *  arcade compuesto cuando toca). Nunca lanza y nunca devuelve una pala
 *  fictional en un modo normal: fallback a su equivalente realistic. */
export function resolvePaddleForMode(skinId, gameMode, arcadeRules, faceSide) {
  const p = PADDLE_CATALOG[skinId] || PADDLE_CATALOG.clasica;
  const cara = faceSide === undefined ? 1 : faceSide;
  const modo = gameMode !== undefined ? gameMode : __ppGameMode;
  const arcade = PADDLE_MODES[modo] === true;
  const rules = arcade && (arcadeRules !== undefined
    ? !!arcadeRules : __ppArcadeRules);
  // Modo normal con pala fictional → FALLBACK a su equivalente realista
  // (la partida NO se rompe: los rangos realistic mandan y la UI avisa).
  if (p.tier === 'fictional' && !arcade) {
    const fbId = PADDLE_CATALOG[p.fallback] ? p.fallback : 'clasica';
    const fb = PADDLE_CATALOG[fbId];
    const fp = __ppMaterialCara(fb, 1);
    fp.magnusBoost = 1; fp.bounceKick = 1;
    return { skin: fbId, tier: 'realistic', params: fp,
      restricted: true, fallbackFrom: skinId, arcadeOn: false };
  }
  const params = __ppMaterialCara(p, cara);
  const esFictional = p.tier === 'fictional';
  if (esFictional && rules && p.arcade) {
    // PERFIL ARCADE (arcadeRules): los multiplicadores de exageración se
    // COMPOHEN con el material (magnusBoost/bounceKick viajan en el perk y
    // se estampan en la bola al golpear — el tope de Coulomb sigue mandando).
    const A = p.arcade;
    params.spin = params.spin * (A.spinMul || 1);
    params.power = params.power * (A.powerMul || 1);
    params.magnusBoost = A.magnusBoost || 1;
    params.bounceKick = A.bounceKick || 1;
  } else {
    params.magnusBoost = 1;
    params.bounceKick = 1;
  }
  return { skin: skinId, tier: p.tier, params, restricted: false,
    fallbackFrom: '', arcadeOn: esFictional };
}
/** Perks del golpe actual (data-driven). `faceSide` = cara de la hoja que
 *  golpea (+1 = la que mira la normal de la pala, −1 = la trasera).
 *  `context` = opcional { mode, arcadeRules } — por defecto el modo vivo
 *  que el núcleo empuja con __PP_SET_PADDLE_MODE. Los goldens de Node ven
 *  'match' (normal): la skin por defecto 'clasica' es TODO 1.0 (invariante). */
export function paddlePerkFor(who, faceSide, context) {
  if (who !== 'player' || DIMS.paddlePerks < 0.5) return null;
  const r = resolvePaddleForMode(__ppEquippedSkin,
    context && context.mode, context && context.arcadeRules, faceSide);
  return r.params;
}

/** v3.1.2-CCD1 · envoltorio compatible con la firma antigua: pose única en k
 *  (labs de QA, solver hook, rutas online). */


/* ═══════════ c05_colisiones_ia_golpeo.js (verbatim, salvo la foto CANTO1) ═══════════ */

export function collidePaddle(ball, pad, k, events) {
  return collidePaddleSweep(ball, pad, k, k, events, 0);
}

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
let HIT_ASSIST_BASE = 0.05;   // MOD90: foto REAL en initPhysicsEngine (mismo timing: tras c02)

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
  const assistK = pad.serveFlight ? 1 : THREE.MathUtils.clamp(
    (actSpeed - RESP_TUNE.asistLoVel) / RESP_TUNE.asistSpanVel, 0, 1);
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
      relVel.lengthSq() <= RESP_TUNE.reposoCapturaVel * RESP_TUNE.reposoCapturaVel &&    // REST1: bola realmente quieta (no rasante viva)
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
  // PAL1 · el perk ES data-driven: PADDLE_CATALOG + resolvePaddleForMode
  // (tier/mode) — el módulo mantiene el modo vivo (__ppSetPaddleMode).
  const PK = (DIMS.physicsRealism >= 0.5) ? paddlePerkFor(pad.who, faceSide) : null;
  const ctl = PK ? PK.control : 1;
  const edgeM = PK ? PK.edgeLossMul : 1;   // PAL1 · pérdida en canto/borde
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
    const tSponge = THREE.MathUtils.clamp(
      (impactSpeed - RESP_TUNE.esponjaLoImpacto) / RESP_TUNE.esponjaSpan, 0, 1);
    spongeRest = RESP_TUNE.esponjaE0 +
      RESP_TUNE.esponjaEGanancia * (tSponge * tSponge * (3 - 2 * tSponge));
  }

  // PAL1 · power (esponja) y edgeLossMul (pérdida en canto) del catálogo
  let ePad = spongeRest * (PK ? PK.power : 1) *
               (1 - (FIS ? DIMS.edgeRestLoss * edgeM : 0) * offC * offC / ctl);

  // r-FEEL2-A · GOMA «MATADORA» DE BACKSPIN: el giro entrante útil es la
  // proyección de ball.spin sobre el eje kick N × T (T = tangente de
  // llegada, unitaria; CERO asignaciones — aritmética escalar). Derivación
  // firmada: la superficie del contacto es u = ω × (−r·N) y su componente
  // a lo largo de T vale u·T = −r·ω_kick → u·T < 0 (superficie CONTRA la
  // llegada = backspin) ⇔ ω_kick > 0. Sólo ese caso premia; el topspin
  // entrante no castiga. El sidespin puro (eje N) da ω_kick = 0. Muerta con
  // matSpinGain = 0 o FIS off (la ruta legado queda byte a byte).
  if (FIS && FEEL2_TUNE.matSpinGain > 0) {
    const vT2 = relVel.lengthSq() - vRelN * vRelN;   // |v_tang|² de llegada
    if (vT2 > 1e-8) {
      const inv = 1 / Math.sqrt(vT2);
      const tx = (relVel.x - vRelN * tmpN.x) * inv;
      const ty = (relVel.y - vRelN * tmpN.y) * inv;
      const tz = (relVel.z - vRelN * tmpN.z) * inv;
      const wx = tmpN.y * tz - tmpN.z * ty;   // eje kick = N × T
      const wy = tmpN.z * tx - tmpN.x * tz;
      const wz = tmpN.x * ty - tmpN.y * tx;
      const wKick = ball.spin.x * wx + ball.spin.y * wy + ball.spin.z * wz;
      if (wKick > 0) {
        ePad += FEEL2_TUNE.matSpinGain *
          Math.min(wKick / FEEL2_TUNE.matSpinRef, 1);
      }
    }
  }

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
    // PAL1 · el canto dispersa según edgeLossMul de la goma (dato)
    const j = DIMS.edgeJitter * edgeM * jEnergy * (offC - 0.7) / 0.3 / ctl;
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
    // PAL1 · spinMul con pérdida en canto escalada por edgeLossMul (dato).
    const spinMul = (PK ? PK.spin : 1) *
                    (1 - DIMS.edgeSpinLoss * edgeM * offC * offC / ctl);
    // FIS2 · RETENCIÓN DINÁMICA del giro entrante: la goma conserva el
    // 35 % del efecto que llega (antes 15 %) — el deslizamiento tangencial
    // tmpM del bloque P1b (que ya incluye ball.spin × (−r·N)) empuja la
    // bola arriba/abajo al tocar la goma, OBLIGANDO a leer el efecto
    // entrante y a cerrar o abrir el ángulo de la pala como en el tenis
    // de mesa real. El brush nuevo se suma encima y la INVERSIÓN física
    // la hace el impulso de Coulomb (Δω = −(1.5/r)·N×Δv).
    // PAL1 · spinRead del material multiplica la retención: gomas «lectoras»
    // (hielo/fantasma) devuelven MÁS giro entrante; las duras (cara B del
    // carbon) lo absorben — leer el efecto importa según la goma.
    // FIS3 · RETENCIÓN DINÁMICA por impacto: un toque SUAVE LEE el giro
    // entrante (la goma cede bajo la bola y lo devuelve cargado: hasta
    // 0,455·spinRead a impacto 0) y un smash lo TRITURA (0,35·spinRead:
    // la esponja comprimida no da tiempo al agarre). Responder a topspin/
    // backspin/sidespin sigue exigiendo cerrar/abrir el ángulo — y con
    // impacto ≥ 2,5 m/s la ecuación queda EXACTA como FIS2.
    ball.spin.multiplyScalar(0.35 * (1 + 0.30 *
        THREE.MathUtils.clamp((2.5 - impactSpeed) / 2.5, 0, 1)) *
      (PK ? PK.spinRead : 1))
      .addScaledVector(tmpS, spinMul);
    // v3.6.36 · tope de seguridad sobre el RESULTADO con el súper efecto
    // activo (reversión −35 % del giro entrante + brush duplicado) y
    // MARCA de la bola: Magnus y bote amplificados hasta que la IA la
    // golpee (c06 limpia la marca) o el efecto acabe.
    if (eMul > 1) {
      if (ball.spin.length() > eTope) ball.spin.setLength(eTope);
      ball.ppEfecto = true;
    }
    // PAL1 · PERFIL ARCADE: la pala fictional EN MODO ARCADE estampa en la
    // bola sus multiplicadores de exageración — magnusBoost curva SU vuelo
    // (integraVuelo, mul de Magnus) y bounceKick amplifica el acople del
    // BOTE slip-coupled (bounceOnTable, tope de Coulomb intacto). Sin
    // perfil (arcadeOn false) las claves se LIMPIAN: cualquier golpe que no
    // renueva la marca arcade la mata — jamás sobrevive al cambio de pala
    // ni al fin del modo (la marca muere también con la IA al devolver).
    if (PK && PK.magnusBoost > 1) ball.ppMagnusBoost = PK.magnusBoost;
    if (PK && PK.bounceKick > 1) ball.ppArcadeKick = PK.bounceKick;
    if (!PK || PK.magnusBoost <= 1) ball.ppMagnusBoost = 0;
    if (!PK || PK.bounceKick <= 1) ball.ppArcadeKick = 0;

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
      const muEff = DIMS.rubberMu * (PK ? PK.mu : 1) *
                    (impactSpeed < 2.5 ? 1.7 : 1.0);   // PAL1 · mu del material
      // FIS2 · el agarre de la goma crece con la COMPRESIÓN de la esponja
      // (golpe fuerte = más goma mordida) y el techo usa la restitución
      // REAL del golpe (ePad) sobre la velocidad de impacto
      const compGrip = 0.75 + 0.45 *
        THREE.MathUtils.clamp(impactSpeed / 5.0, 0, 1);
      // PAL1 · grip del material multiplica DIMS.rubberGrip: gomas pegajosas
      // (arcoiris/plasma) muerden el cepillado; las duras (cara B, oro) resbalan.
      const gripR = DIMS.rubberGrip * (PK ? PK.grip : 1) * compGrip *
                    (PK ? PK.spin : 1) / ctl;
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
    // PAL1 · camino legacy (physicsRealism < 0.5): sin perks → la marca
    // arcade no puede existir (PK null en legacy); limpieza defensiva.
    ball.ppMagnusBoost = 0;
    ball.ppArcadeKick = 0;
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
  // PAL1 · idem para la marca arcade: el golpe honesto (sin perfil arcade
  // activo) mata el magnusBoost/bounceKick que la bola pudiera arrastrar.
  if ((!PK || PK.magnusBoost <= 1) && ball.ppMagnusBoost) ball.ppMagnusBoost = 0;
  if ((!PK || PK.bounceKick <= 1) && ball.ppArcadeKick) ball.ppArcadeKick = 0;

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
  pad.physLockT = handleSoft ? RESP_TUNE.lockCuelloSost
    : (onHandle || !isFaceHit) ? RESP_TUNE.lockMango : RESP_TUNE.lockCuelloSost;
  pad.backFaceLockT = (isFaceHit && !onHandle &&
    impactSpeed >= RESP_TUNE.lockCaraVel)
    ? RESP_TUNE.lockCaraViva : RESP_TUNE.lockCaraRapida;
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
  // SON15 · fase 304 · EL SONIDO DEL GOLPE REAL DEL JUGADOR JAMÁS CAE POR
  // ruleBlocked: el roce previo del MISMO swing (canto/halo del barrido CCD)
  // dejaba el cooldown vivo y el golpe real llegaba soft → la pala del
  // dueño NO SONABA NUNCA (la IA no sufre esto: suena por llamada directa).
  // El campo sfx marca el SONIDO independiente del árbitro: impacto VIVO
  // (≥ restEventMin — cara o canto, ambos suenan como siempre) o vuelo de
  // saque suena SIEMPRE; los micro-contactos (< restEventMin) quedan mudos
  // y el CONTACTO DEL DESPEGUE (la bola APOYADA en la pala que se levanta
  // — el lanzamiento del toss, cabalgando la cara) TAMBIÉN: al lanzar la
  // bola al aire NO suena NADA (el dueño). soft queda INTACTO: el árbitro
  // y la red no cambian ni una regla.
  // VUELO DE SAQUE: el umbral del sonido sube a 1.5 m/s — el
  // acompañamiento del despegue (la pala persigue la bola subiendo,
  // impactos 0.35-0.6) queda MUDO y solo el toque real del saque (3-8
  // m/s) suena por evento (el golpe de saque válido de c12 además suena
  // DIRECTO — el sonido del saque del dueño está garantizado).
  const SERVE_SFX_MIN = 1.5;
  // SON17 · EL SONIDO SIGUE AL GOLPE REAL, NO A LA ETIQUETA DEL CONTACTO
  // (informe del dueño sobre SON16 en VR: «solo suena el primer toque,
  // después ya no suena más»). Diagnóstico con la física REAL headless
  // (harness.mjs, módulo de producción byte a byte): el golpe natural del
  // jugador de VR ACOMPAÑA la bola — la pala va CON ella al contacto y la
  // velocidad RELATIVA del impacto es casi nula (0.05-0.30 m/s < restEventMin)
  // mientras la física aplica un golpe PLENO (la bola sale 2.3-4.5 m/s por
  // el suelo de salida minExitSpeed/exitFloor) — el árbitro y la red ven el
  // golpe, pero el emisor lo sellaba sfx:false por vRel y c12 lo dejaba
  // MUDO: el oído perdía TODO el peloteo salvo el primer toque contra pala
  // quieta (vRel alta). El criterio de sonido pasa a ser el RESULTADO: un
  // contacto sin sello de silencio que deja la bola volando a ≥ 1.0 m/s es
  // un golpe vivo y SUENA; la bola que queda casi quieta (micro-roce, apoyo,
  // posa) sigue muda (regla del dueño, REST2) y el vuelo del saque conserva
  // su umbral 1.5 intacto (el acompañamiento del toss jamás suena). La regla
  // del árbitro NO cambia: soft, cooldowns y contadores intactos.
  // SON18 · el evento lleva «salida» (velocidad REAL de la bola tras el
  // impulso, no la vRel del contacto): el oído escala el tock con la
  // pegada verdadera del tiro y c12 gana un segundo criterio de golpe vivo.
  const salidaReal = ball.vel.length();
  const sfxSonido = !(ball.__ppRestIdx === pad.index) &&
    (pad.serveFlight ? impactSpeed >= SERVE_SFX_MIN
      : (impactSpeed >= SERVE_TUNE.restEventMin || salidaReal >= 1.0));
  events.push({ type: 'paddle', who: pad.who, speed: impactSpeed, offC,
    soft: ruleBlocked || !(pad.serveFlight || impactSpeed >= SERVE_TUNE.restEventMin),
    sfx: sfxSonido,
    salida: salidaReal,   // SON18 · velocidad REAL de la bola tras el impulso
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
      // PAL1 · ppArcadeKick = bounceKick del perfil arcade: amplifica el
      // acople giro-mesa SÓLO en la bola estampada por la pala fictional;
      // sin marca (0/undefined) → mul 1 (byte a byte con el golden).
      bounceOnTable(vel, spin, impact, ball.ppArcadeKick || 1);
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
    // FASE 221 · MAPA1 · el evento lleva el PUNTO REAL DE CONTACTO con la
    // superficie (xC/zC interpolados en la fracción del cruce vertical —
    // las mismas coordenadas de la huella r144): el mapa de calor del dueño
    // exige «las coordenadas del punto real de contacto de la pelota con
    // la superficie, no la posición del centro ni una aproximación». Pure
    // CARGA ÚTIL añadida al evento: CERO cambios de comportamiento CCD —
    // la detección, los impulsos y el spin siguen byte a byte idénticos.
    events.push({ type: 'table', side: pos.z > C ? 'player' : 'ai', speed: impact, pos: pos.clone(), contacto: { x: xC, z: zC } });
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
      vel.x *= RESP_TUNE.cantoRestXZ;
    } else if (eje === 'z') {
      pos.z = C + Math.sign(pos.z - C) * (DIMS.tableHalfLength + DIMS.ballRadius);
      vel.z *= RESP_TUNE.cantoRestXZ;
    } else if (eje === 'up') {
      pos.y = topR;                        // emerge SOBRE la mesa y ahí cae/bota
      vel.y = -Math.abs(vel.y) * RESP_TUNE.cantoBoteK;
    } else {
      pos.y = botY;                        // devuelve POR DEBAJO (la mesa bloquea)
      vel.y = -Math.abs(vel.y) * RESP_TUNE.cantoBoteK;
    }
    spin.multiplyScalar(RESP_TUNE.cantoSpin);
    // Regla ITTF: tocar el canto cuenta como bote válido
    // r62: el evento lleva edge:true — el sonido del CANTO es el «ping»
    // metálico con cola (muestra física propia en c03.tableEdge)
    // FASE 221 · MAPA1 · mismo CARGA ÚTIL del contacto interpolado (canto)
    events.push({ type: 'table', edge: true, side: pos.z > C ? 'player' : 'ai', speed: 1.5, pos: pos.clone(), contacto: { x: xC, z: zC } });
  }
}

function collideNet(ball, prevZ, prev, events) {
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
    // r-FEEL2-B · PATADA DE CINTA: la fricción del tape devuelve el Δv
    // tangencial del giro que SOBREVIVE al roce (spin ya escalado arriba):
    // Δv_z = +k·ω_x·r. Signo derivado de la superficie del contacto
    // (u_bottom,z = −ω_x·r → la fricción opone y devuelve +k·ω_x·r): con
    // topspin (ω_x·vz > 0, convención del Magnus del módulo) la bola sigue
    // adelante y pasa la red rozada; con backspin se frena y cae del lado
    // del que golpeó. Acotada a matKickMax; con matKickZ = 0 byte a byte.
    const kick = THREE.MathUtils.clamp(
      FEEL2_TUNE.matKickZ * spin.x * DIMS.ballRadius,
      -FEEL2_TUNE.matKickMax, FEEL2_TUNE.matKickMax);
    vel.z += kick;
    // carga útil para la respuesta visual/sonora (el cliente decide):
    // point/normal en el instante del cruce (r144) + dirZ del meneo.
    events.push({ type: 'net', speed: impactZ, tang: tangNet, pos: pos.clone(),
      isTape: true, point: { x: xC, y: yC }, normal: Math.sign(from) || 1,
      dirZ: -(Math.sign(from) || 1), flexImpulse: soft });
  } else {
    // cuerpo: la tela viva absorbe algo más de empuje y giro residual.
    const vyPre = Math.abs(vel.y);            // impulso normal que esta rama va a aplicar
    const wxPre = spin.x, wzPre = spin.z;     // giro ENTRANTE al roce (el slip REAL del
    vel.z *= RESP_TUNE.netCuerpoVelZ * (1 - 0.25 * soft);   //  punto de contacto: la fricción
    vel.y *= RESP_TUNE.netCuerpoVelY * (1 - 0.15 * soft);   //  ve el giro completo — el
    spin.multiplyScalar(RESP_TUNE.netCuerpoSpin * (1 - 0.10 * soft));  //  escalado es pérdida
    // FIS7 (fase 317) · PATADA DE CINTA EN EL ROCE POR ENCIMA — completa la
    // propuesta 3·2 que r-FEEL2-B cubrió en la TELA (yC < netTopY). La bola
    // que BESA la BANDA apoya su BASE sobre el tape (misma geometría que el
    // bote en mesa — contacto abajo): LA MISMA ecuación de la casa (FIS1 ·
    // bounceOnTable) — slip ux = vx + r·ωz · uz = vz − r·ωx, impulso de
    // cascarón (m_eff = 2/5·m) con TOPE DE COULOMB cintaGrazeMu·Jn (Jn = el
    // impulso normal que esta rama YA aplicó) y acoplo Δωx = −(3/2r)·Δvz ·
    // Δωz = +(3/2r)·Δvx. Tope slip/(1+cascaronAcoplo): el freno JAMÁS
    // invierte el deslizamiento (doctrina BLOC1). Un loop cargado que besa
    // la banda SALE PROPULSADO (pasa rozada), una cortada se AHOGA (muere
    // en la red) y un roce casi horizontal apenas patan (el presupuesto es
    // el impulso normal real). Kill-switch: cintaGrazeMu = 0 → byte a byte.
    if (FEEL2_TUNE.cintaGrazeMu > 0) {
      const r = DIMS.ballRadius;
      const slipX = vel.x + r * wzPre;
      const slipZ = vel.z - r * wxPre;
      const slip = Math.hypot(slipX, slipZ);
      // Jn = el impulso normal REAL que esta rama aplicó (vyPre − |vy| post):
      // con soft=0 es (1−netCuerpoVelY)·|vy| de siempre; con red blanda la
      // cesión soft entra en el presupuesto (física exacta, no aproximada).
      const jN = vyPre - Math.abs(vel.y);
      if (slip > 1e-4 && jN > 1e-4) {
        let dvx = -slipX * BOTE_TUNE.cascaronInercia * FEEL2_TUNE.cintaGrazeMu;
        let dvz = -slipZ * BOTE_TUNE.cascaronInercia * FEEL2_TUNE.cintaGrazeMu;
        const dvm = Math.hypot(dvx, dvz);
        const cap = Math.min(FEEL2_TUNE.cintaGrazeMu * jN,
                             slip / (1 + BOTE_TUNE.cascaronAcoplo));
        if (dvm > cap) { const s = cap / dvm; dvx *= s; dvz *= s; }
        vel.x += dvx;
        vel.z += dvz;
        // acoplo giro-velocidad del cascarón (idéntico a bounceOnTable)
        const kf = BOTE_TUNE.cascaronAcoplo / r;
        spin.x += -kf * dvz;
        spin.z += +kf * dvx;
      }
    }
    events.push({ type: 'net', speed: impactZ, tang: tangNet, pos: pos.clone(),
      isTape: false, point: { x: xC, y: yC }, normal: Math.sign(from) || 1,
      dirZ: -(Math.sign(from) || 1),
      flexImpulse: soft * RESP_TUNE.netSoftFlexK });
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
    if (impact < RESP_TUNE.sueloMuertoImpacto) {
      vel.y = 0;
      vel.x *= RESP_TUNE.sueloMuertoFric;
      vel.z *= RESP_TUNE.sueloMuertoFric;
      spin.multiplyScalar(RESP_TUNE.sueloMuertoSpin);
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
      vel.y = impact * RESP_TUNE.sueloBoteK;
      vel.x *= RESP_TUNE.sueloFric;
      vel.z *= RESP_TUNE.sueloFric;
      spin.multiplyScalar(RESP_TUNE.sueloSpin);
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
      vel.y *= RESP_TUNE.salaRest;
      events.push({ type: 'wall', speed: Math.abs(vel.y), pos: pos.clone() });
    }
    for (const sx of [-1, 1]) {
      if (pos.x * sx > DIMS.roomHalfX - r && vel.x * sx > 0) {
        pos.x = sx * (DIMS.roomHalfX - r);
        vel.x *= RESP_TUNE.salaRest;
        events.push({ type: 'wall', speed: Math.abs(vel.x), pos: pos.clone() });
      }
    }
    if (pos.z > DIMS.roomBackZ - r && vel.z > 0) {
      pos.z = DIMS.roomBackZ - r;
      vel.z *= RESP_TUNE.salaRest;
      events.push({ type: 'wall', speed: Math.abs(vel.z), pos: pos.clone() });
    }
    if (pos.z < DIMS.roomFrontZ + r && vel.z < 0) {
      pos.z = DIMS.roomFrontZ + r;
      vel.z *= RESP_TUNE.salaRest;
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
            // SON15 · fase 304 · EL LANZAMIENTO (toss) NO SUENA NUNCA — el
            // dueño: «cuando la bola se lanza al aire NO puede sonar un
            // golpe, no tiene sentido» (el despegue del apoyo ES el
            // lanzamiento: sfx false deja el sonido fuera aunque el flag
            // soft lo dejara pasar con un toss vigoroso). El árbitro y la
            // red siguen viendo el evento (soft sin cambio).
            // SON17 · el despegue SUENA en RALLY VIVO: soltar la bola de la
            // pala con un golpe de verdad (launchN > 0.65) es un contacto
            // real que el oído debe oír (el mismo informe del dueño: «solo
            // suena el primer toque»). El LANZAMIENTO DEL SAQUE sigue MUDO
            // (regla del dueño, intacta): c12 marca pad.intercambio por pala
            // cada frame (rules.state === 'rally'), así que el toss (fase
            // 'serve') y los puntos muertos salen con sfx:false igual que hoy.
            sfx: !!(rp && rp.intercambio),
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

  // MOD90 (v3.8.0) · rejilla fija con acumulador POR BOLA: se integran
  // subpasos EXACTOS de 1/480 y el sobrante espera al siguiente frame.
  // Cero asignaciones (un número flotante en la bola). Anti-hitch extremo:
  // si el pendiente supera 96 subpasos se descarta el exceso (la bola va
  // lenta, igual que con el cap dt de c12 — jamás barrer 0,2 s de golpe).
  if (!Number.isFinite(ball.__ppAcc)) ball.__ppAcc = 0;
  ball.__ppAcc += dt;
  if (ball.__ppAcc > MAX_SUBSTEP_DT * 96) ball.__ppAcc = MAX_SUBSTEP_DT * 96;
  const n = Math.floor(ball.__ppAcc / MAX_SUBSTEP_DT);
  const h = MAX_SUBSTEP_DT;
  if (n < 1) return;            // pendiente < 1 subpaso: nada que integrar
  ball.__ppAcc -= n * h;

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
    // PAL1 · ppMagnusBoost (perfil arcade de la pala fictional) compone el
    // mul de Magnus SOLO en la bola estampada: sin marca ×1 = byte a byte.
    integraVuelo(ball.pos, ball.vel, ball.spin, h, ball.dragMul,
      (ball.ppEfecto ? (DIMS.efectoMagnusMul || 1.5) : 1) *   // v3.6.36: bola marcada
      (ball.ppMagnusBoost || 1));                             // PAL1: arcade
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
    // FIS3 · el enfriamiento de la red drena con el tiempo FÍSICO (el mismo
    // h de 1/480 que integra la bola: ventana idéntica en todo framerate)
    if (ball.__netCdT > 0) ball.__netCdT -= h;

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
  // SAQ1 · v3.14.2-SA1 · EL SPIN DEL JUGADOR ES SAGRADO (spec del dueño,
  // «game feel del saque»: el asistente NO anula el efecto intencionado).
  // ref.spin es un topspin ENLATADO de findServeVelocity (−ownSign·9 ± 2
  // rad/s): el lerp anterior diluía hasta w·0,5 (≤ 17,5 %) el brush REAL
  // del jugador hacia ese enlatado — un backspin/sidespin intencionado
  // salía «enderezado» y el Magnus del gesto se perdía. Si el giro impreso
  // es significativo (|spin| ≥ SERVE_TUNE.spinPreserveMin, 12 rad/s: por
  // debajo de EFECTO_SPIN_MIN 25 — el anillo de bote notorio — y muy por
  // encima de la referencia enlatada 9,5) el giro queda 100 % del jugador
  // y la curva la hace el Magnus del spin real sobre la velocidad mezclada;
  // roces SIN intención de efecto (|spin| < umbral) conservan el auxilio de
  // siempre (spin × w·0,5) — comportamiento histórico intacto. Determinista
  // (misma ecuación compartida), sin asignaciones y con la palanca VIVA en
  // SERVE_TUNE (window.__ppDebug.serveTune.spinPreserveMin en consola).
  if (ball.spin.length() < (SERVE_TUNE.spinPreserveMin || 12)) {
    ball.spin.lerp(ref.spin, w * 0.5);
  }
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


/* MOD90 · REGISTRO: exports ES (arriba) + namespace globalThis + globales
 * individuales (los que el shim del monolito y la QA esperan). */
const PP_PHYS_API = { MAX_SUBSTEP_DT, tmpPrev, padPos, crossPoint, relVel, tmpN, tmpM, tmpS, tmpT, tmpD, tmpV, tmpSurf, tmpR, tmpMountQ, ipNormal, ipRight, ipUp, tmpTarget, CCD_TUNE, RESP_TUNE, PADDLE_GEOM, BOTE_TUNE, SOLVER_TUNE, KF_TUNE, sdfBlade, sweepBallVsBlade, sweepBallVsCapsuleY, bladeNormalLocal, capsuleNormalLocal, sdfBladeElliptic, bladeNormalEllipticLocal, sdfCapsuleAt, capsuleNormalAt, sweepBallVsBladeElliptic, sweepBallVsHandleGrip, sdfCapsuleAB, capsuleABNormalLocal, _solidHit, _solidN2, sweepBallVsPaddleSolid, ccdPosA, ccdNrmA, ccdRgtA, ccdUpA, ccdC0, ccdP, ccdNL, createPaddleSim, setPaddleBasis, applyAerodynamics, integraVuelo, updatePaddleSim, applyBounceSpin, bounceOnTable, paddlePerkFor, resolvePaddleForMode, collidePaddle, collidePaddleSweep, stepPhysics, testPaddleContact, predictStrike, computeShotVelocity, computeShotVelocityReal, simulateServePath, findServeVelocity, applyServeProgressiveAssist, __ppServeTelemetry };
if (typeof globalThis !== 'undefined') {
  globalThis.PP_PHYS = { init: initPhysicsEngine, api: PP_PHYS_API };
  try {
    const g = globalThis;
    for (const k of ['CCD_TUNE', 'RESP_TUNE', 'PADDLE_GEOM', 'BOTE_TUNE',
      'SOLVER_TUNE', 'KF_TUNE', 'MAX_SUBSTEP_DT', 'createPaddleSim',
      'setPaddleBasis', 'integraVuelo', 'bounceOnTable', 'applyAerodynamics',
      'stepPhysics', 'collidePaddle', 'collidePaddleSweep', 'testPaddleContact',
      'predictStrike', 'computeShotVelocity', 'computeShotVelocityReal',
      'simulateServePath', 'findServeVelocity', 'applyServeProgressiveAssist',
      '__ppServeTelemetry', 'sdfBlade', 'sweepBallVsBlade',
      'paddlePerkFor', 'resolvePaddleForMode']) {
      if (PP_PHYS_API[k] !== undefined) g[k] = PP_PHYS_API[k];
    }
  } catch (e) { /* entorno sin globalThis mutable */ }
}
