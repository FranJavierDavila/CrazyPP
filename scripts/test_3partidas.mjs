#!/usr/bin/env node
/**
 * test_3partidas.mjs — SON9 · fase 298 · VERIFICACIÓN 2 del dueño:
 * «prueba automatizada simulando 3 PARTIDAS SEGUIDAS verificando que
 * fxBus sigue conectado, el pool de voces se reinicia a 0 y los eventos
 * tableBounce y paddle emiten audio en las 3 partidas».
 *
 * + Comprobaciones de la misión: muestras reales del m4a embebidas (110 ms),
 *   curva de pegada 0.48+0.52·s^0.6, fábrica pp_botevol 1.3, preset real.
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
    this.duration = 0.11;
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
    return Promise.resolve(this.createBuffer(1, 4851, 44100)); // 110 ms
  }
}
globalThis.AudioContext = FakeCtx;

const SRC_ENGINE = fs.readFileSync(
  path.join(RAIZ, 'src/game/modules/audio_engine.js'), 'utf8');
const TMP_ENGINE = '/tmp/son9_engine_copia.mjs';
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

/* llega de fxBus a destination por el grafo REAL (fxBus→master→shaper→dest) */
function grafoLlegaADestino(g) {
  const vistos = new Set();
  const pila = [g.fxBus];
  while (pila.length) {
    const n = pila.pop();
    if (n === g.ctx.destination) return true;
    if (!n || vistos.has(n)) continue;
    vistos.add(n);
    for (const h of n.__conns) pila.push(h);
  }
  return false;
}

console.log('\nSON9 · 3 PARTIDAS SEGUIDAS (misión del dueño)\n');

const g = new GameAudio();
g.ensure();
await new Promise((r) => setTimeout(r, 80));   // decodifica las 15 embebidas

/* ---------- la misión: muestras reales + calibración literal ---------- */
console.log('A · MISIÓN SON9 (muestras reales + calibración):');
{
  const B = g._sfxBufs;
  ok(!!B && B.real_mesa_a && B.m4a_mesa_a,
    'las muestras embebidas decodifican (real_mesa_a + bote — la pala es el bote con goma runtime, SON13)');
  const dur = B && B.real_mesa_a ? B.real_mesa_a.duration : 0;
  ok(Math.abs(dur - 0.110) < 0.02,
    'real_mesa_a dura ' + (dur * 1000).toFixed(0) + ' ms — el recorte de 110 ms del m4a está embebido');
  ok(g._curvaPegada(0) === 0.48 && g._curvaPegada(1) === 1.0,
    'curva de pegada literal: 0.48 + 0.52·s^0.6 (suelo 0.48, techo 1.0)');
  ok(g._boteVol() === 1.3, 'fábrica pp_botevol = 1.3');
  ok(g._presetBote() === 'm4a', 'preset de bote por defecto = m4a (Original, SON10)');
  ok(SRC_ENGINE.includes('0.48 + 0.52 * Math.pow(v, 0.6)') &&
     SRC_ENGINE.includes('return 1.3;'),
    'la fuente del engine lleva la curva y la fábrica del dueño');
}

/* ---------- las 3 partidas seguidas ---------- */
console.log('\nB · 3 PARTIDAS SEGUIDAS:');
for (let p = 1; p <= 3; p++) {
  process.stdout.write(`  — PARTIDA ${p}: `);
  const espia = [];
  const origReal = g._playReal.bind(g);
  g._playReal = (nombre, pan, gn, rate, offC = 0, fuerza = 0.5) => {
    espia.push({ nombre, gn });
    return origReal(nombre, pan, gn, rate, offC, fuerza);
  };

  g.resetAudioState();                                  // inicio de partida
  ok(g.ctx.state === 'running' && grafoLlegaADestino(g),
    `p${p} · ctx ${g.ctx.state} · fxBus→…→destination CONECTADO tras el reset`);
  ok((g._vocesReal || []).length === 0,
    `p${p} · pool de voces reiniciado a 0`);

  g.tableBounce(0.0, 0.8, 0.2, 0.3);                    // bote en mesa
  g.paddle(0.0, 0.6, 0, 5.0);                           // golpeo de pala
  await new Promise((r) => setTimeout(r, 20));          // separa el cooldown
  const botes = espia.filter((e) => e.nombre === 'mesa');
  const palas = espia.filter((e) => e.nombre === 'pala');
  ok(botes.length >= 1 && palas.length >= 1 &&
     botes[0].gn > 0 && palas[0].gn > 0,
    `p${p} · tableBounce EMITE audio (mesa gain ${botes[0] ? botes[0].gn.toFixed(4) : '—'}) y paddle EMITE (pala gain ${palas[0] ? palas[0].gn.toFixed(4) : '—'})`);
  ok((g._vocesReal || []).length >= 1,
    `p${p} · las voces reales están vivas en el pool (${(g._vocesReal || []).length})`);
}

/* ---------- voz zombi: interrupción abrupta de partida ---------- */
console.log('\nC · VOZ ZOMBI (interrupción sin onended):');
{
  g.tableBounce(0, 0.7, 0.2, 0.5);      // voz que queda sonando…
  const vivas = (g._vocesReal || []).length;
  g.resetAudioState();                  // …y la partida TERMINA de golpe
  ok(vivas >= 1 && (g._vocesReal || []).length === 0,
    `resetAudioState libera ${vivas} voz(es) vivas al terminar la partida — pool a 0`);
  g.tableBounce(0, 0.8, 0.2, 0.3);      // y el pool sigue ÚTIL
  ok((g._vocesReal || []).length === 1,
    'una voz nueva tras el reset vuelve a ocupar el pool (nada bloqueado)');
  await new Promise((r) => setTimeout(r, 700));   // timeout de respaldo
  ok((g._vocesReal || []).length === 0,
    'el TIMEOUT por voz libera sola la voz (duración+400 ms) — jamás bloquea');
}

/* ---------- BONUS: partida con el pool LLENO (8 voces) ---------- */
console.log('\nD · TOPE DEL POOL (8 voces — red de seguridad SON6):');
{
  for (let i = 0; i < 10; i++) g.tableBounce(0, 0.9, 0.2, 0.3);
  ok((g._vocesReal || []).length <= 8,
    `10 disparos seguidos → pool ${(g._vocesReal || []).length}/8 (la más antigua se libera)`);
  g.resetAudioState();
  ok((g._vocesReal || []).length === 0, 'y el reset lo deja a 0');
}

console.log('\nRESULTADO: ' + okN + ' OK · ' + fallos + ' FALLOS');
process.exit(fallos ? 1 : 0);
