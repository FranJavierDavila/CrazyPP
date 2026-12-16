#!/usr/bin/env node
/**
 * test_son11.mjs — SON11 · fase 300 · PALA REAL + SAQUE CON GOLPE + el par
 * de variantes MUY distintas:
 * 1) pala_a/b son las NUEVAS (golpeos.mp3: cortas, secas, ~3.5 kHz),
 * 2) serve() golpea con la pala real (no el ruido de 650 Hz),
 * 3) cemento_mesa_a/b/c decodifican (~266 ms, derivada fiel),
 * 4) cristal_mesa_a/b/c se GENERAN en runtime (0 KB),
 * 5) tono fijo también con cemento; las 7 variantes en Ajustes,
 * 6) el tono de la pala queda estrecho (0.96-1.06).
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
  decodeAudioData(ab) {
    // los WAV del bloque: pala ~120 ms · cemento ~266 ms · resto 165 ms
    const n = Math.round(0.165 * 44100);
    return Promise.resolve(this.createBuffer(1, n, 44100));
  }
}
globalThis.AudioContext = FakeCtx;

const SRC_ENGINE = fs.readFileSync(
  path.join(RAIZ, 'src/game/modules/audio_engine.js'), 'utf8');
const SRC_C02 = fs.readFileSync(
  path.join(RAIZ, 'src/game/core/c02_cfg_escena.js'), 'utf8');
const SRC_B64 = fs.readFileSync(
  path.join(RAIZ, 'scripts/sfx_son13/base64.json'), 'utf8');
const TMP_ENGINE = '/tmp/son11_engine_copia.mjs';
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
    pala: { nivel: 0.72, piso: 0.15, tonoMin: 0.96, tonoMax: 1.06,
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

console.log('\nSON11 · PALA REAL + SAQUE CON GOLPE + PAR MUY DISTINTO\n');

const g = new GameAudio();
g.ensure();
await new Promise((r) => setTimeout(r, 80));

console.log('A · LA PALA ES EL BOTE CON LA GOMA (SON13 — sin muestras aparte):');
{
  const B = g._sfxBufs;
  ok(!!B && B.m4a_mesa_a && B.m4a_mesa_b && B.m4a_mesa_c,
    'el bote decodifica — la pala usa SU buffer (misma familia de sonido)');
  const b64 = JSON.parse(SRC_B64);
  ok(!b64.pala_a && !b64.pala_b,
    'sin claves pala_a/b en la fuente íntegra (SON13: «no uses otro sonido de ningún lado»)');
  ok(SRC_ENGINE.includes('GOMA') || SRC_ENGINE.includes('goma'),
    'el engine documenta la receta del dueño (bote amortiguado por la goma)');
}

console.log('\nB · EL SAQUE SOLO SUENA AL GOLPEAR (SON13):');
{
  const vistos = [];
  const orig = g._playReal.bind(g);
  g._playReal = (n, pan, gain, rate, offC, fuerza) => {
    vistos.push([n, gain, rate]);
    return orig(n, pan, gain, rate, offC, fuerza);
  };
  const antes = g.ctx.__started.length;
  g.serve();
  ok(vistos.length === 0 && g.ctx.__started.length === antes,
    'serve() es MUDO — lanzar la bola al aire no golpea nada');
  const antesP = g.ctx.__started.length;
  vistos.length = 0;
  g.paddle(0, 0.8, 0, 7);
  ok(vistos.length >= 1 && vistos[0][0] === 'pala' &&
     g.ctx.__started.length > antesP,
    'paddle() SUENA — el golpe real (el saque golpea por aquí, como el rally)');
}

console.log('\nC · EL PAR MUY DISTINTO (Cemento + Cristal):');
{
  const B = g._sfxBufs;
  ok(!!B && B.cemento_mesa_a && B.cemento_mesa_b && B.cemento_mesa_c,
    'cemento_mesa_a/b/c decodifican (derivada fiel ×0.62 del m4a)');
  ok(!!B && B.cristal_mesa_a && B.cristal_mesa_b && B.cristal_mesa_c,
    'cristal_mesa_a/b/c GENERADOS en runtime (0 KB en el HTML)');
  LS.set('pp_sfxbote_v1', 'cristal');
  g.tableBounce(0, 0.6, 0.2, 0.3);
  ok(g.ctx.__started.length >= 1, 'el bote con cristal suena');
  LS.set('pp_sfxbote_v1', 'cemento');
  g._playReal('mesa', 0, 1, 1.3, 0, 0.8);
  const srcs = g.ctx.__started.filter((n) => n.__kind === 'src');
  ok(srcs.length >= 1 && Math.abs(srcs[srcs.length - 1].playbackRate.value - 1) < 1e-9,
    'cemento con TONO FIJO (derivada fiel de la grabación)');
  LS.set('pp_sfxbote_v1', 'm4a');
}

console.log('\nD · AJUSTES: 7 VARIANTES + PALA SIN DEFORMAR:');
{
  const m = SRC_C02.match(/export const SFX_BOTES = \[([\s\S]*?)\];/);
  const ids = m ? (m[1].match(/id: '(\w+)'/g) || []) : [];
  ok(ids.length === 7, 'SFX_BOTES tiene 7 variantes (m4a · cemento · cristal · torneo · real · son1 · clasico)');
  ok(SRC_C02.includes("es: 'Cemento (mesa exterior)'") &&
     SRC_C02.includes("es: 'Cristal (bola de vidrio)'"),
    'nombres es del par nuevo (Cemento · Cristal)');
  ok(SRC_ENGINE.includes("v === 'cemento' ||") &&
     SRC_ENGINE.includes("v === 'cristal'"),
    'el motor acepta cemento y cristal en _presetBote');
  ok(SRC_C02.includes('tonoMin: 0.96, tonoMax: 1.06'),
    'tono de pala ESTRECHO 0.96-1.06 (la fuerza la lleva el volumen)');
}

console.log('\nRESULTADO: ' + okN + ' OK · ' + fallos + ' FALLOS');
process.exit(fallos ? 1 : 0);
