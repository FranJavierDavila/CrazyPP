/* ==== CRAZY PING PONG · c09 (WRAPPER MOD90 · solo-Node) =================
 * El código vive en src/game/modules/net_engine.js (PPNET + NetLink,
 * artefacto de scripts/gen_mod90.py). En Node VERSION llega '' — el MISMO
 * valor que veía el arnés hasta hoy (typeof VERSION === 'undefined' en
 * ESM). NO se ensambla (fuera del ORDER de build_game.py). ============== */
import { T } from './c00_pre_three.js';
import { DIMS, mountQuatFor } from './c02_cfg_escena.js';
import { PALA_BLADE_Y, PALA_GRIP_Y, PALA_SCALE } from './c01_modelos_3d.js';
import { initPhysicsEngine } from '../modules/physics_engine.js';
import { initNetEngine } from '../modules/net_engine.js';
initPhysicsEngine({ DIMS, SERVE_TUNE: undefined });
initNetEngine({ T, DIMS, mountQuatFor, PALA_BLADE_Y, PALA_GRIP_Y,
  PALA_SCALE, VERSION: '' });
export * from '../modules/net_engine.js';
