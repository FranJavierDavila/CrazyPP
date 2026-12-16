#!/usr/bin/env node
/**
 * test_son8_igualdad.mjs — IGUALDAD DE VOLUMEN EN TODA LA MESA (fase 297)
 *
 * Orden del dueño: «no atenuar el sonido en la zona del rival, dejándolo
 * prácticamente igual de volumen que en nuestro lado de la mesa».
 *
 * 1. ENERGÍA CONSTANTE del equal-power: L²+R² = 1 en TODO el rango del pan
 *    (0 dB de diferencia entre lados — la matemática del StereoPannerNode).
 * 2. GANANCIA INDEPENDIENTE DEL LADO: mismo speed en nuestro lado y en el
 *    del rival → el mismo gain exacto llega a _playReal (el motor no tiene
 *    ni Z ni lado en el camino de ganancia).
 * 3. _panDe con el BLOQUE REAL de c12: mapeo exacto, clamp, y la perilla
 *    por datos (techo 0.45 sin tocar el motor).
 * 4. ESTÁTICO: cero mapeos viejos (x/2.5 a ±1), 11 usos de _panDe, el
 *    despacho no referencia pos.z para ganancia, dato en c02.
 * 5. MOTOR: panNode honra el techo del dato (±0.65) sin recortarlo.
 */
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';

const RAIZ = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');

/* ---------- stubs de navegador ---------- */
globalThis.window = globalThis;
globalThis.addEventListener = () => {};
globalThis.removeEventListener = () => {};
const LS = new Map();
globalThis.localStorage = {
  getItem: (k) => (LS.has(k) ? LS.get(k) : null),
  setItem: (k, v) => LS.set(k, String(v)),
};
globalThis.document = { addEventListener: () => {}, hidden: false };

/* ---------- grafo WebAudio falso ---------- */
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
  }
  connect(n) { this.__conns.push(n); return n; }
  disconnect() { this.__conns.length = 0; }
  start() { this.__started = true; this.__ctx.__started.push(this); }
  stop() { this.__stopped = true; if (this.onended) { const cb = this.onended; this.onended = null; cb(); } }
}
class FakeCtx {
  static N = 0;
  constructor() {
    this.__id = ++FakeCtx.N; this.state = 'running'; this.currentTime = 0;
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
  decodeAudioData() { return Promise.resolve(this.createBuffer(1, 4800, 48000)); }
}
globalThis.AudioContext = FakeCtx;

/* ---------- engine REAL ---------- */
const SRC_ENGINE = fs.readFileSync(
  path.join(RAIZ, 'src/game/modules/audio_engine.js'), 'utf8');
const TMP_ENGINE = '/tmp/son8_engine_copia.mjs';
fs.writeFileSync(TMP_ENGINE, SRC_ENGINE);
const { GameAudio, initAudioEngine } = await import(
  url.pathToFileURL(TMP_ENGINE).href);

/* CONFIG_AUDIO: valores REALES de c02 tras SON8 (pan por datos) */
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

console.log('\nSON8 · IGUALDAD DE VOLUMEN EN TODA LA MESA\n');

/* ---------- 1 · energía constante del equal-power ---------- */
console.log('1 · ENERGÍA CONSTANTE (la ley del StereoPannerNode):');
{
  const energia = (pan) => {
    const t = (pan + 1) * Math.PI / 4;   // mapeo equal-power del spec WebAudio
    return Math.cos(t) ** 2 + Math.sin(t) ** 2;
  };
  const pans = [-0.65, -0.4, 0, 0.4, 0.65];
  const es = pans.map(energia);
  ok(es.every((E) => Math.abs(E - 1) < 1e-9),
    'L²+R² = 1.0 EXACTO en todo el rango ±0.65 (0 dB entre lados)');
  const c = energia(0);
  ok(Math.abs(c - 1) < 1e-9 && pans.every((p) => energia(p) === c),
    'el centro y los extremos del rival tienen la MISMA energía');
  const dB = (p) => 10 * Math.log10(energia(p));
  ok(Math.abs(dB(0.65) - dB(0)) < 1e-6,
    'fondo del rival (pan 0.65): ' + dB(0.65).toFixed(1) + ' dB — idéntico a nuestro lado (' + dB(0).toFixed(1) + ' dB)');
}

/* ---------- 2 · ganancia independiente del lado (engine real) ---------- */
console.log('\n2 · GANANCIA IDÉNTICA A IGUAL VELOCIDAD, EN AMBOS LADOS:');
{
  const g = new GameAudio();
  g.ensure();
  await new Promise((r) => setTimeout(r, 60));   // deja aterrizar el b64 embebido
  const captura = [];
  const origReal = g._playReal.bind(g);
  g._playReal = (nombre, pan, gn, rate, offC = 0, fuerza = 0.5) => {
    captura.push({ nombre, pan, gn });
    return origReal(nombre, pan, gn, rate, offC, fuerza);
  };
  g.tableBounce(0.0, 0.8, 0.2, 0.3);   // bote a 0.8: NUESTRO lado, centro X
  g.tableBounce(0.65, 0.8, 0.2, 0.95); // bote a 0.8: EXTREMO del lado rival
  const mesas = captura.filter((c) => c.nombre === 'mesa');
  ok(mesas.length === 2 &&
     mesas[0].gn === mesas[1].gn,
    'bote v=0.8 en el fondo rival → el MISMO gain exacto (' + mesas[1].gn.toFixed(4) + ') que en nuestro lado (' + mesas[0].gn.toFixed(4) + ')');
  ok(mesas[0].pan === 0 && mesas[1].pan === 0.65,
    'sólo cambia el PAN estéreo (' + mesas[0].pan + ' → ' + mesas[1].pan + '), nunca la ganancia');
  captura.length = 0;
  g.paddle(0.0, 0.6, 0, 5.0);          // mi golpeo, centro
  await new Promise((r) => setTimeout(r, 20));   // supera el cooldown de pala
  g.paddle(0.65, 0.6, 0, 5.0);         // golpeo del rival en su extremo
  const palas = captura.filter((c) => c.nombre === 'pala');
  ok(palas.length === 2 && palas[0].gn === palas[1].gn,
    'golpeo v=5.0: gain del rival (' + palas[1].gn.toFixed(4) + ') === gain nuestro (' + palas[0].gn.toFixed(4) + ')');
}

/* ---------- 3 · _panDe con el BLOQUE REAL de c12 ---------- */
console.log('\n3 · _panDe (bloque REAL de c12_pingponggame.js):');
{
  const srcC12 = fs.readFileSync(
    path.join(RAIZ, 'src/game/core/c12_pingponggame.js'), 'utf8');
  const ini = srcC12.indexOf('  _panDe(x) {');
  const fin = srcC12.indexOf('\n  }', ini);
  ok(ini > 0 && fin > ini, 'helper _panDe localizado en c12');
  const cuerpo = srcC12.slice(ini, fin);
  const panDe = new Function('CONFIG_AUDIO', 'THREE',
    cuerpo.replace('  _panDe(x) {', 'return function _panDe(x) {') + '}')(
      CONFIG_AUDIO,
      { MathUtils: { clamp: (v, a, b) => Math.max(a, Math.min(b, v)) } });
  ok(panDe(0) === 0, 'centro de la mesa → pan 0 (idéntico ambos lados)');
  ok(Math.abs(panDe(0.5) - 0.5 / 1.2) < 1e-12, 'x=0.5 → ' + panDe(0.5).toFixed(4) + ' (divisor del dato)');
  ok(panDe(3) === 0.65 && panDe(-3) === -0.65,
    'clamp del dato: ±0.65 como techo (nunca ±1)');
  const C45 = JSON.parse(JSON.stringify(CONFIG_AUDIO));
  C45.sfx.pan.techo = 0.45;
  const panDe45 = new Function('CONFIG_AUDIO', 'THREE',
    cuerpo.replace('  _panDe(x) {', 'return function _panDe(x) {') + '}')(
      C45, { MathUtils: { clamp: (v, a, b) => Math.max(a, Math.min(b, v)) } });
  ok(panDe45(3) === 0.45,
    'la PERILLA por datos funciona: techo 0.45 sin tocar el motor');
}

/* ---------- 4 · estático: sin atenuación ni mapeos viejos ---------- */
console.log('\n4 · ESTÁTICO (fuente real):');
{
  const srcC12 = fs.readFileSync(
    path.join(RAIZ, 'src/game/core/c12_pingponggame.js'), 'utf8');
  const srcC02 = fs.readFileSync(
    path.join(RAIZ, 'src/game/core/c02_cfg_escena.js'), 'utf8');
  ok(!/x \/ 2\.5, -1, 1/.test(srcC12),
    'cero mapeos viejos x/2.5 a ±1 en todo c12 (despacho, palas, swish y efectos)');
  const nUses = (srcC12.match(/this\._panDe\(/g) || []).length;
  ok(nUses === 13, '13 llamadas a _panDe (despacho + 7 palas + swish + 2 efectos + los 2 saques SON15: jugador y IA) — ' + nUses + ' encontradas');
  const linPan = srcC12.indexOf('const pan = this._panDe(e.pos.x);');
  ok(linPan > 0, 'el despacho de eventos usa _panDe');
  const zonaDespacho = srcC12.slice(srcC12.indexOf('processEvents(events)'), linPan);
  ok(!zonaDespacho.includes('pos.z'),
    'el despacho NO referencia la profundidad Z del rival para el sonido');
  ok(srcC02.includes('pan: { divisor: 1.2, techo: 0.65 }'),
    'el dato vive en c02 (CONFIG_AUDIO.sfx.pan) — ajustable sin tocar el motor');
  ok(!/PositionalAudio|AudioListener|createPanner|rolloffFactor/.test(srcC12 + srcC02),
    'cero audio 3D en el juego: nada de rolloff por distancia');
}

/* ---------- 5 · el motor honra el techo del dato ---------- */
console.log('\n5 · MOTOR (panNode):');
{
  const g = new GameAudio(); g.ensure();
  const p1 = g.panNode(0.65);
  const p2 = g.panNode(-0.65);
  ok(Math.abs(p1.pan.value - 0.65) < 1e-12 && Math.abs(p2.pan.value + 0.65) < 1e-12,
    'panNode pasa el techo del dato (±0.65) sin recortar');
  ok(p1.__conns.includes(g.fxBus) && p1.__ctx === g.ctx,
    'el panner está conectado al fxBus del contexto VIVO (herencia SON7 intacta)');
}

console.log('\nRESULTADO: ' + okN + ' OK · ' + fallos + ' FALLOS');
process.exit(fallos ? 1 : 0);
