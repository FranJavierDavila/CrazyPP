/* ==== CRAZY PING PONG · c04_promo (WRAPPER MOD90 · solo-Node · MOTOR PROMOVIDO v3.15.1-CH2) ==
 * Gemelo del wrapper c04 real pero enchufado AL MOTOR PROMOVIDO
 * src/game/modules/physics_engine.js (v3.15.1-CH2, CH2_TUNE.enabled = 1
 * de fábrica). Los goldens corren contra ESTE wrapper y comparan contra
 * LOS MISMOS JSON del árbol (scripts/fisica_golden*.json): el veredicto
 * byte-exacto se emite SOBRE EL ARTÍCULO DE PRODUCCIÓN.
 * Kill-switch en caliente: CH2_OFF=1 pone enabled = 0 EN VIVO (sin
 * rebuild) y los mismos goldens deben seguir clavados.
 * ====================================================================== */
import { DIMS, SERVE_TUNE } from '../../src/game/core/c02_cfg_escena.js';
import { initPhysicsEngine, CH2_TUNE } from '../../src/game/modules/physics_engine.js';
initPhysicsEngine({ DIMS, SERVE_TUNE });
// CH2 · gancho SOLO de arneses: CH2_OFF=1 apaga la palanca EN VIVO
// (kill-switch sin rebuild) para verificar que los goldens del árbol
// se mantienen byte a byte también con el camino legado.
if (typeof process !== 'undefined' && process.env && process.env.CH2_OFF === '1') CH2_TUNE.enabled = 0;
export * from '../../src/game/modules/physics_engine.js';
