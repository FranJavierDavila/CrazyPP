/* ==== CRAZY PING PONG · c05_ch2 (WRAPPER MOD90 · solo-Node · PROTO CH2) ==
 * Gemelo del wrapper c05 real (importa c00 (T) EN PRIMER LUGAR — la carga
 * de c00 consume UN draw del PRNG sembrado por los arneses: sin esta
 * importación la secuencia del arnés c05 se desplazaría y el golden
 * diferiría) pero enchufado al PROTOTIPO physics_engine_ch2.js.
 * ====================================================================== */
import { T } from '../../src/game/core/c00_pre_three.js';
import { DIMS, SERVE_TUNE } from '../../src/game/core/c02_cfg_escena.js';
import { initPhysicsEngine, CH2_TUNE } from './physics_engine_ch2.js';
initPhysicsEngine({ DIMS, SERVE_TUNE, T });
// CH2 · gancho SOLO de arneses (ver c04_ch2.mjs).
if (typeof process !== 'undefined' && process.env && process.env.CH2_ON === '1') CH2_TUNE.enabled = 1;
export * from './physics_engine_ch2.js';
