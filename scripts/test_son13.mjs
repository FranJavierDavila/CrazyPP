#!/usr/bin/env node
/**
 * test_son13.mjs — SON13/14 · fases 302/303 · LA PALA ES EXACTAMENTE EL
 * BOTE DE LA GAMA ACTIVA, SOLO AMORTIGUADO POR LA MADERA (runtime) Y AL
 * LANZAR LA BOLA AL AIRE NO SUENA NADA:
 * 1) el bloque ya no trae muestras de pala (19 claves),
 * 2) _playReal('pala') arranca EL BUFFER DEL BOTE del preset activo con
 *    low-pass suave 2400 Hz + gain de cola al 85 % en la cadena,
 * 3) serve() es MUDO y el tick del punto muerto SALIÓ del toss (el dueño:
 *    «cuando la bola se lanza al aire NO puede sonar un golpe»),
 * 4) paddle() sí suena (el golpe real del saque pasa por ahí),
 * 5) con preset cemento la pala usa el bote de ESA gama.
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
    this.__biquads = [];
  }
  async resume() { this.state = 'running'; }
  async close() { this.state = 'closed'; }
  createGain() { return new FakeNode(this, 'gain'); }
  createStereoPanner() { return new FakeNode(this, 'pan'); }
  createOscillator() { return new FakeNode(this, 'osc'); }
  createBufferSource() { return new FakeNode(this, 'src'); }
  createBiquadFilter() {
    const n = new FakeNode(this, 'biquad');
    this.__biquads.push(n);   // los filtros no hacen start(): se rastrean aquí
    return n;
  }
  createWaveShaper() { return new FakeNode(this, 'shaper'); }
  createBuffer(ch, len, sr) {
    return { numberOfChannels: ch, length: len, sampleRate: sr,
      duration: len / sr, getChannelData: () => new Float32Array(len) };
  }
  decodeAudioData(ab) {
    const n = Math.round(0.165 * 44100);
    return Promise.resolve(this.createBuffer(1, n, 44100));
  }
}
globalThis.AudioContext = FakeCtx;

const SRC_ENGINE = fs.readFileSync(
  path.join(RAIZ, 'src/game/modules/audio_engine.js'), 'utf8');
const SRC_B64 = fs.readFileSync(
  path.join(RAIZ, 'scripts/sfx_son13/base64.json'), 'utf8');
const TMP_ENGINE = '/tmp/son13_engine_copia.mjs';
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

console.log('\nSON13 · LA PALA ES EL BOTE CON LA GOMA · SAQUE MUDO AL LANZAR\n');

const g = new GameAudio();
g.ensure();
await new Promise((r) => setTimeout(r, 80));

console.log('A · SIN MUESTRAS DE PALA APARTE:');
{
  const b64 = JSON.parse(SRC_B64);
  const claves = Object.keys(b64);
  ok(!claves.includes('pala_a') && !claves.includes('pala_b'),
    'la fuente íntegra ya no trae pala_a/b (la pala es el bote con goma)');
  ok(claves.length === 19,
    '19 claves en el bloque (m4a×3 · cemento×3 · torneo×3 · real×3 · son1×3 · clasico · canto · red · suelo)');
  ok(!SRC_ENGINE.includes('pala_a:'),
    'el engine ya no embebe muestras de pala');
}

console.log('\nB · LA PALA SUENA AL BOTE DE LA GAMA ACTIVA CON LA GOMA:');
{
  const B = g._sfxBufs;
  const srcsAntes = g.ctx.__started.length;
  const res = g._playReal('pala', 0, 1, 1.0, 0, 0.5);
  const srcs = g.ctx.__started.slice(srcsAntes);
  ok(res === true && srcs.length === 1,
    '_playReal("pala") suena');
  ok(srcs.length === 1 && srcs[0].buffer === B.m4a_mesa_b,
    'el buffer que suena es EL BOTE del preset activo (m4a_mesa_b · fuerza media — «no uses otro sonido de ningún lado»)');
  const goma = g.ctx.__biquads.find((n) => n.frequency.value === 2700);
  ok(!!goma,
    'la cadena lleva la GOMA (low-pass 2700 Hz — el brillo muere, el cuerpo del bote queda intacto)');
  const hoja = g.ctx.__biquads.find((n) => n.type === 'peaking' &&
    n.frequency.value === 1150);
  ok(!!hoja,
    'presencia de HOJA (peaking 1150 Hz +2 dB — el modo estructural del impacto bola-pala, Wyerman & Russell)');
  ok(SRC_ENGINE.includes('gomaCola.gain.linearRampToValueAtTime(0, t + buf.duration * 0.80)'),
    'la cola se corta al 80 % (la esponja absorbe un poco de resonancia)');
}

console.log('\nC · EL SAQUE SOLO SUENA AL GOLPEAR:');
{
  const antes = g.ctx.__started.length;
  g.serve();
  ok(g.ctx.__started.length === antes,
    'serve() es MUDO — el lanzamiento al aire no golpea nada');
  ok(SRC_ENGINE.includes('el toss no golpea nada — mudo'),
    'documentado en el engine');
  const SRC_C12 = fs.readFileSync(
    path.join(RAIZ, 'src/game/core/c12_pingponggame.js'), 'utf8');
  ok(!SRC_C12.includes('this.audio.tick()'),
    'el tick del punto muerto SALIÓ del toss (sonaba a golpe al lanzar — SON14)');
  ok(SRC_C12.includes('EL GOLPE REAL del saque SUENA AQUÍ'),
    'el golpe de saque válido del jugador SUENA (audio.paddle directo con la velocidad real — SON15)');
  const SRC_PHY = fs.readFileSync(
    path.join(RAIZ, 'src/game/modules/physics_engine.js'), 'utf8');
  ok(/sfx: false,\n\s*paddleIndex: rp\.index/.test(SRC_PHY),
    'el despegue del toss NO SUENA (sfx: false — «al lanzar la bola al aire no suena un golpe»)');
  ok(SRC_PHY.includes('const sfxSonido = !(ball.__ppRestIdx === pad.index)'),
    'el golpe vivo del jugador lleva sfx=true SIEMPRE (el ruleBlocked del roce previo ya no lo muda — SON15)');
  ok(SRC_C12.includes('el SAQUE de la IA SUENA en el contacto real'),
    'serveFromAI SUENA (audio.paddle — el saque del rival ya no es mudo — SON15)');
  const antesP = g.ctx.__started.length;
  g.paddle(0, 0.8, 0, 7);
  ok(g.ctx.__started.length > antesP,
    'paddle() SUENA — el golpe real (el saque golpea por aquí, igual que el rally)');
}

console.log('\nD · CADA GAMA TIENE SU PALA:');
{
  LS.set('pp_sfxbote_v1', 'cemento');
  const B = g._sfxBufs;
  const antes = g.ctx.__started.length;
  g._playReal('pala', 0, 1, 1.0, 0, 0.5);
  const srcs = g.ctx.__started.slice(antes).filter((n) => n.__kind === 'src');
  ok(srcs.length === 1 && srcs[0].buffer === B.cemento_mesa_b,
    'con gama cemento, la pala suena al BOTE cemento (misma familia · fuerza media)');
  LS.set('pp_sfxbote_v1', 'm4a');
}

console.log('\nRESULTADO: ' + okN + ' OK · ' + fallos + ' FALLOS');
process.exit(fallos ? 1 : 0);
