/* MOD90 · SHIM del monolito: puentea los TRES MOTORES (cargados como
 * módulos ES justo antes de este script — 05a_modules.html) al ÚNICO
 * ámbito compartido que game.html ha tenido siempre. Los 30 nombres que
 * c01/c06/c07/c12/c13 esperaban venir de c03/c04/c05/c09/c09b nacen aquí
 * como const locales con LAS MISMAS referencias exactas (mismos objetos
 * tmp y GEOM, mismas funciones y clases) — cero cambios de comportamiento.
 * El análisis de símbolos (unión de los bloques DEPS-FASE2 del resto de
 * subsistemas) está amparado por el arnés scripts/test_mod90_bloque_b.mjs.
 * Después se enchufa la config del núcleo a los motores: DIMS/SERVE_TUNE
 * tras ejecutarse c02 — el MISMO timing relativo que tenía la carga inline
 * (foto CANTO1 de HIT_ASSIST_BASE intacta). try/catch por motor: un motor
 * que falle su init nunca muere el arranque (el watchdog de 04_boot ya
 * cubre el caso de un módulo que no llegó a cargar). */
if (!globalThis.PP_PHYS || !globalThis.PP_AUDIO || !globalThis.PP_NET) {
  console.error('[MOD90] falta un motor: PP_PHYS=' + !!globalThis.PP_PHYS +
    ' PP_AUDIO=' + !!globalThis.PP_AUDIO + ' PP_NET=' + !!globalThis.PP_NET +
    ' (¿404 de modules/*.js? el watchdog mostrará el panel)');
}
/* AVT2 · módulo OPCIONAL del avatar skinned (GLB Tripo/Mixamo): si no
 * llegó, no es error — el rival procedural de AVT1 sigue mandando. */
if (!globalThis.PP_AVIK) {
  console.info('[AVT2] avatar_ik.js no llegó a cargar — rival procedural AVT1');
}
const _ppApi = Object.assign({},
  globalThis.PP_PHYS && globalThis.PP_PHYS.api,
  globalThis.PP_AUDIO && globalThis.PP_AUDIO.api,
  globalThis.PP_NET && globalThis.PP_NET.api);
/* r228 · RESP_TUNE se suma al puente (fase 228: la respuesta de contacto
 * pasa a ser datos en physics_engine; c13 la cuelga en __ppDebug.respTune). */
const { PADDLE_GEOM, tmpD, tmpT, tmpTarget, tmpV, tmpMountQ, tmpPrev,
  CCD_TUNE, RESP_TUNE, applyAerodynamics, createPaddleSim, updatePaddleSim,
  sweepBallVsBlade, sweepBallVsCapsuleY, bladeNormalLocal, sdfBlade,
  setPaddleBasis, collidePaddle, collidePaddleSweep, stepPhysics,
  testPaddleContact, predictStrike, computeShotVelocity,
  computeShotVelocityReal, simulateServePath, findServeVelocity,
  applyServeProgressiveAssist, __ppServeTelemetry, GameAudio, NetLink,
  PPNET } = _ppApi;
try { globalThis.PP_PHYS && globalThis.PP_PHYS.init({
  DIMS, SERVE_TUNE, T,
}); } catch (e) { console.error('[MOD90] init física:', e); }
try { globalThis.PP_AUDIO && globalThis.PP_AUDIO.init({
  TLang, CONFIG_AUDIO,
  vozES: () => VOICE_B64, vozEN: () => VOICE_B64_EN,
}); } catch (e) { console.error('[MOD90] init audio:', e); }
try { globalThis.PP_NET && globalThis.PP_NET.init({
  T, DIMS, mountQuatFor,
  PALA_BLADE_Y, PALA_GRIP_Y, PALA_SCALE,
  // el const VERSION vive en el ámbito de la IIFE de c00 (__PP_TELE) —
  // NO en el ámbito compartido: el sello vivo equivalente es
  // window.__PP_VERSION (c00 lo cuelga ANTES de este shim: mismo valor
  // que el `typeof VERSION` del monolito legado).
  VERSION: (typeof window !== 'undefined' && window.__PP_VERSION) || '',
}); } catch (e) { console.error('[MOD90] init red:', e); }
try { globalThis.PP_SRV && globalThis.PP_SRV.init({ T, DIMS }); } catch (e) { console.error('[MOD90] init servidor:', e); }
