/* ==== CRAZY PING PONG · c05 (WRAPPER MOD90 · solo-Node) =================
 * El código vive en src/game/modules/physics_engine.js (junto al de c04:
 * comparten la ÚNICA ecuación física, doctrina FIS1). Reexporta TODO el
 * motor; los arneses reciben su API de siempre con la c02 real enchufada.
 * initPhysicsEngine es idempotente (importarlo junto a c04 no duplica).
 * IMPORTA c00 (T) EN PRIMER LUGAR — igual que el c05 original: los arneses
 * siembran Math.random ANTES de importar y la carga de c00 (sid de
 * __PP_TELE) consume UN draw del PRNG — sin esta importación la secuencia
 * del arnés c05 se desplazaría y el golden diferiría. NO se ensambla.
 * ====================================================================== */
import { T } from './c00_pre_three.js';
import { DIMS, SERVE_TUNE } from './c02_cfg_escena.js';
import { initPhysicsEngine } from '../modules/physics_engine.js';
initPhysicsEngine({ DIMS, SERVE_TUNE, T });
export * from '../modules/physics_engine.js';
