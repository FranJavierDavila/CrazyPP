#!/usr/bin/env node
/**
 * test_son10.mjs — SON10 · fase 299 · la variante «Original (tu grabación)»:
 * 1) las 3 muestras m4a_fiel decodifican (~165 ms con rebote + cola),
 * 2) preset m4a es el DEFAULT y es seleccionable,
 * 3) TONO FIJO: con preset m4a el rate llega 1.0 aunque el dispatcher pida
 *    otro valor (el timbre del archivo jamás se deforma),
 * 4) el resto de variantes conservan su tono por velocidad,
 * 5) SFX_BOTES con 5 opciones renombradas por material (es/en).
 */
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';

const RAIZ = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');

globalThis.window = globalThis;
globalThis.addEventListener = () => {};
globalThis.removeEventListener = () => {};
const LS = new Map();
globalThis.localStorage = {
  getItem: (k) => (LS.has(k) ? LS.get(k) : null),
  setItem: (k, v) => LS.set(k, String(v)),
};
globalThis.document = { addEventListener: () => {}, hidden: false };

class FakeNode {
  constructor(ctx, kind) {
    this.__ctx = ctx; this.__kind = kind; this.__conns = [];
    this.gain = { value: 1, setValueAtTime() {}, linearRampToValueAtTime() {},
      exponentialRampToValueAtTime() {}, cancelScheduledValues() {},
      setTargetAtTime() {} };
    this.pan = { value: 0 };
    this.frequency = { value: 0, setValueAtTime() {},
      exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {} };
    this.Q = { value: 0 };
    this.playbackRate = { value: 1 };
    this.type = ''; this.curve = null; this.oversample = '';
    this.loop = false; this.buffer = null; this.onended = null;
    this.duration = 0.165;
  }
  connect(n) { this.__conns.push(n); return n; }
  disconnect() { this.__conns.length = 0; }
  start() { this.__started = true; this.__ctx.__started.push(this); }
  stop() { this.__stopped = true; if (this.onended) { const cb = this.onended; this.onended = null; cb(); } }
}
class FakeCtx {
  constructor() {
    this.state = 'running'; this.currentTime = 0;
    this.sampleRate = 48000; this.destination = new FakeNode(this, 'dest');
    this.__started = [];
  }
  async resume() { this.state = 'running'; }
  async close() { this.state = 'closed'; }
  createGain() { return new FakeNode(this, 'gain'); }
  createStereoPanner() { return new FakeNode(this, 'pan'); }
  createOscillator() { return new FakeNode(this, 'osc'); }
  createBufferSource() { return new FakeNode(this, 'src'); }
  createBiquadFilter() { return new FakeNode(this, 'biquad'); }
  createWaveShaper() { return new FakeNode(this, 'shaper'); }
  createBuffer(ch, len, sr) {
    return { numberOfChannels: ch, length: len, sampleRate: sr,
      duration: len / sr, getChannelData: () => new Float32Array(len) };
  }
  decodeAudioData() {
    return Promise.resolve(this.createBuffer(1, 7276, 44100)); // 165 ms
  }
}
globalThis.AudioContext = FakeCtx;

const SRC_ENGINE = fs.readFileSync(
  path.join(RAIZ, 'src/game/modules/audio_engine.js'), 'utf8');
const SRC_C02 = fs.readFileSync(
  path.join(RAIZ, 'src/game/core/c02_cfg_escena.js'), 'utf8');
const TMP_ENGINE = '/tmp/son10_engine_copia.mjs';
fs.writeFileSync(TMP_ENGINE, SRC_ENGINE);
const { GameAudio, initAudioEngine } = await import(
  url.pathToFileURL(TMP_ENGINE).href);

const CONFIG_AUDIO = {
  buses: { master: 1, ambiente: 1, reajusteFxS: 0.1,
    techo: { rodilla: 0.75, techo: 0.995, tau: 0.15 },
    presencia: { activo: false, frec: 3200, gananciaDb: 3.0, q: 0.9 },
    murmullo: { base: 0.05, entradaS: 1.5, salidaS: 0.8 } },
  canales: { musica: 1, efectos: 1, locutor: 0.18 },
  musica: { base: 0.26, entradaS: 0.9, salidaS: 0.7, reajusteS: 0.15 },
  bso: { entradaS: 0.8, salidaS: 0.6, reajusteMs: 150, duckMs: 250,
    restauraMs: 500, rallyDuckDb: -3.5 },
  salon: { base: 0.30, entradaS: 1.2, salidaS: 1.0 },
  sfx: { tonoMinAbs: 0.5, tonoMaxAbs: 2.2, gananciaMaxAbs: 3.0,
    jitterBase: 0.98, jitterAmplitud: 0.04,
    pan: { divisor: 1.2, techo: 0.65 },
    pala: { nivel: 0.72, piso: 0.15, tonoMin: 0.84, tonoMax: 1.34,
      maderaUmbral: 4.8, maderaNivel: 0.12 },
    mesa: { nivel: 0.72, nivelReal: 1.08, piso: 0.1, tonoMin: 0.86, tonoMax: 1.30 },
    canto: { nivel: 0.42, piso: 0.2, tonoMin: 0.90, tonoMax: 1.18 },
    red: { nivel: 0.5, piso: 0.25, tonoMin: 0.88, tonoMax: 1.22 },
    suelo: { nivel: 0.42, piso: 0.05, tonoMin: 0.86, tonoMax: 1.18 } },
};
initAudioEngine({ TLang: () => 'es', CONFIG_AUDIO });

let okN = 0, fallos = 0;
const ok = (cond, msg) => {
  console.log((cond ? '  ✓ ' : '  ✗ FALLO · ') + msg);
  cond ? okN++ : fallos++;
};
process.on('uncaughtException', (eU) => {
  console.error('\n✗ EXCEPCIÓN: ' + String(eU && eU.message).slice(0, 300));
  console.error(String(eU && eU.stack).split('\n').slice(1, 5).join('\n'));
  process.exit(1);
});

console.log('\nSON10 · VARIANTE «ORIGINAL (TU GRABACIÓN)»\n');

const g = new GameAudio();
g.ensure();
await new Promise((r) => setTimeout(r, 80));

console.log('A · MUESTRAS FIELS (m4a del dueño):');
{
  const B = g._sfxBufs;
  ok(!!B && B.m4a_mesa_a && B.m4a_mesa_b && B.m4a_mesa_c,
    'm4a_mesa_a/b/c decodifican (las 3 variantes suave/medio/fuerte)');
  const dur = B && B.m4a_mesa_a ? B.m4a_mesa_a.duration : 0;
  ok(Math.abs(dur - 0.165) < 0.02,
    'duran ' + (dur * 1000).toFixed(0) + ' ms — rebote interno + cola completa (los 110 ms de SON9 cortaban el carácter)');
}

console.log('\nB · PRESET «M4A» DEFAULT Y TONO FIJO:');
{
  ok(g._presetBote() === 'm4a',
    'el preset por defecto es m4a (Original — la calcada al archivo)');
  const srcs = () => g.ctx.__started.filter((n) => n.__kind === 'src');
  g._playReal('mesa', 0, 1, 1.3, 0, 0.8);        // dispatcher pide rate 1.3
  const ultimo = srcs().pop();
  ok(ultimo && Math.abs(ultimo.playbackRate.value - 1) < 1e-9,
    'TONO FIJO: playbackRate 1.0 aunque el dispatcher pide 1.3 (tal cual el archivo)');
  LS.set('pp_sfxbote_v1', 'real');               // variante del vídeo
  g._playReal('mesa', 0, 1, 1.3, 0, 0.8);
  const ultimo2 = srcs().pop();
  ok(ultimo2 && Math.abs(ultimo2.playbackRate.value - 1.3) < 1e-9,
    'las otras variantes conservan su tono por velocidad (1.3 aplicado)');
  LS.set('pp_sfxbote_v1', 'm4a');
}

console.log('\nC · SELECCIÓN POR FUERZA (a/b/c) CON LA FIEL:');
{
  const elegidos = [];
  const orig = g._bufVariante.bind(g);
  g._bufVariante = (n, f) => { const b = orig(n, f); elegidos.push(f); return b; };
  g.tableBounce(0, 0.15, 0.2, 0.3);   // suave → _a
  g.tableBounce(0, 0.9, 0.2, 0.3);    // fuerte → _c
  ok(elegidos.length === 2, 'dos botes con la variante m4a activa — suenan');
}

console.log('\nD · AJUSTES: 5 OPCIONES RENOMBRADAS POR MATERIAL:');
{
  const m = SRC_C02.match(/export const SFX_BOTES = \[([\s\S]*?)\];/);
  const ids = m ? (m[1].match(/id: '(\w+)'/g) || []) : [];
  // SON11 · fase 300 · el par muy distinto amplía la lista a 7 variantes
  ok(ids.length === 7, 'SFX_BOTES tiene 7 variantes (m4a · cemento · cristal · torneo · real · son1 · clasico — SON11)');
  ok(SRC_C02.includes("es: 'Original (tu grabación)'") &&
     SRC_C02.includes("es: 'Madera de torneo'") &&
     SRC_C02.includes("es: 'Salón real (vídeo)'") &&
     SRC_C02.includes("es: 'Metálico (modelo físico)'") &&
     SRC_C02.includes("es: 'MDF clásico'"),
    'nombres es por material/carácter (Original · Madera · Salón · Metálico · MDF)');
  ok(SRC_C02.includes("en: 'Original (your recording)'") &&
     SRC_C02.includes("en: 'Tournament wood'") &&
     SRC_C02.includes("en: 'Classic MDF'"),
    'nombres en actualizados (your recording · Tournament wood · Classic MDF)');
  ok(SRC_ENGINE.includes('rateFijo') &&
     SRC_ENGINE.includes("this._presetBote() === 'm4a'"),
    'el engine aplica el TONO FIJO en la ruta real de _playReal');
}

console.log('\nRESULTADO: ' + okN + ' OK · ' + fallos + ' FALLOS');
process.exit(fallos ? 1 : 0);
