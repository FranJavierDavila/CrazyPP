/* ==== CRAZY PING PONG · c04_ch2 (WRAPPER MOD90 · solo-Node · PROTO CH2) ==
 * Gemelo del wrapper c04 real pero enchufado al PROTOTIPO
 * scripts/ch2_proto/physics_engine_ch2.js (copia del motor 3.15.0-CH1 con
 * las optimizaciones de camino caliente tras palanca CH2_TUNE, default 0).
 * Existe SOLO para los arneses del encargo de auditoría/benchmark: los
 * goldens corren contra ESTE wrapper y comparan contra LOS MISMOS JSON
 * de golden del árbol (scripts/fisica_golden*.json) — el veredicto
 * byte-exacto se emite sobre el prototipo, sin tocar el árbol real.
 * ====================================================================== */
import { DIMS, SERVE_TUNE } from '../../src/game/core/c02_cfg_escena.js';
import { initPhysicsEngine, CH2_TUNE } from './physics_engine_ch2.js';
initPhysicsEngine({ DIMS, SERVE_TUNE });
// CH2 · gancho SOLO de arneses: CH2_ON=1 enciende la palanca del prototipo
// para los goldens/equivalencia con optimizaciones activas (el árbol real
// nunca lee esta variable).
if (typeof process !== 'undefined' && process.env && process.env.CH2_ON === '1') CH2_TUNE.enabled = 1;
export * from './physics_engine_ch2.js';
