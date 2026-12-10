/* ==== CRAZY PING PONG · c09b (WRAPPER MOD90 · solo-Node) ================
 * El código vive en src/game/modules/net_engine.js (junto a NetLink).
 * Reexporta PPNET para que test_red_nucleo / test_r130 / test_r128 y
 * compañía sigan importando su ruta de siempre. NO se ensambla. ======== */
export * from '../modules/net_engine.js';
