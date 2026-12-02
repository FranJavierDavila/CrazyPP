/* ==== CRAZY PING PONG · c03 (WRAPPER MOD90 · solo-Node) =================
 * El código vive en src/game/modules/audio_engine.js (artefacto de
 * scripts/gen_mod90.py). Los getters de voz son VIVOS: c00 reasigna
 * VOICE_B64/VOICE_B64_EN al aterrizar voz_*.json y el módulo lee SIEMPRE
 * el banco actual. NO se ensambla (fuera del ORDER de build_game.py). == */
import { TLang, VOICE_B64, VOICE_B64_EN } from './c00_pre_three.js';
import { CONFIG_AUDIO } from './c02_cfg_escena.js';
import { initAudioEngine } from '../modules/audio_engine.js';
initAudioEngine({
  TLang, CONFIG_AUDIO,
  vozES: () => VOICE_B64, vozEN: () => VOICE_B64_EN,
});
export * from '../modules/audio_engine.js';
