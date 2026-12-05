/* ==== CRAZY PING PONG · c04 (WRAPPER MOD90 · solo-Node) =================
 * El código vive en src/game/modules/physics_engine.js (artefacto de
 * scripts/gen_mod90.py). Este wrapper NO se ensambla (fuera del ORDER de
 * build_game.py): existe para que los ARNESES ESM sigan importando
 * '../src/game/core/c04_fisica_ccd.js' y recibiendo EXACTAMENTE la misma
 * API, con la config real del repo (c02) ya enchufada. ================== */
import { DIMS, SERVE_TUNE } from './c02_cfg_escena.js';
import { initPhysicsEngine } from '../modules/physics_engine.js';
initPhysicsEngine({ DIMS, SERVE_TUNE });
export * from '../modules/physics_engine.js';
