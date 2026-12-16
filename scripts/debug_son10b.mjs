#!/usr/bin/env node
/** debug_son10.mjs — por qué el 2º disparo (preset real, rate 1.3) no aplica. */
import fs from 'node:fs';
import url from 'node:url';

globalThis.window = globalThis;
globalThis.addEventListener = () => {};
globalThis.removeEventListener = () => {};
const LS = new Map();
globalThis.localStorage = {
  getItem: (k) => (LS.has(k) ? LS.get(k) : null),
  setItem: (k, v) => LS.set(k, String(v)),
};
globalThis.document = { addEventListener: () => {}, hidden: false };
const origWarn = console.warn;
console.warn = (...a) => console.log('[WARN]', ...a);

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
  stop() {}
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
    return Promise.resolve(this.createBuffer(1, 7276, 44100));
  }
}
globalThis.AudioContext = FakeCtx;

const SRC = fs.readFileSync(
  '/home/z/my-project/src/game/modules/audio_engine.js', 'utf8');
fs.writeFileSync('/tmp/son10_dbg.mjs', SRC);
const { GameAudio, initAudioEngine } = await import(
  url.pathToFileURL('/tmp/son10_dbg.mjs').href);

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

const g = new GameAudio();
g.ensure();
await new Promise((r) => setTimeout(r, 80));
console.log('bufs:', Object.keys(g._sfxBufs || {}).join(','));
console.log('preset1:', g._presetBote());

const r1 = g._playReal('mesa', 0, 1, 1.3, 0, 0.8);
console.log('disparo m4a →', r1, '· srcs:', g.ctx.__started.length);

LS.set('pp_sfxbote_v1', 'real');
console.log('preset2:', g._presetBote());
const r2 = g._playReal('mesa', 0, 1, 1.3, 0, 0.8);
console.log('disparo real →', r2, '· srcs:', g.ctx.__started.length);
const srcs = g.ctx.__started.filter((n) => n.__kind === 'src');
console.log('rates:', srcs.map((s) => s.playbackRate.value));
origWarn('fin');
