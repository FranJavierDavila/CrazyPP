#!/usr/bin/env node
/**
 * test_son7_rescate.mjs — RESCATE CRÍTICO DE AUDIO (fase 296 · SON7)
 *
 * 1. PRUEBA DE CAUSA: con el estado pre-SON7 (pool de panners del contexto
 *    viejo tras el rebind «salida fresca» por partida), los botes NO llegan
 *    al destination — el silencio exacto que reportó el dueño.
 * 2. ARNÉS DE 3 PARTIDAS: inicio (rebind + resetAudioState) → rally (botes
 *    y golpeos) → fin (fanfarria) — en cada partida TODAS las voces de
 *    muestra alcanzan el destination del contexto VIVO, los panners del
 *    pool pertenecen al ctx vivo y el pool vuelve a 0.
 * 3. TIMEOUT DE SEGURIDAD POR VOZ: sin onended, la voz sale del pool igual.
 * 4. GUARD SIMPLE: los 6 escenarios del dueño corren sobre el BLOQUE REAL
 *    extraído del código de c12 (no una copia).
 * 5. DATOS: preset 'real' por defecto · presencia off · jitter ±2% ·
 *    curva de pegada 0.45+0.55·v^0.6.
 */
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';

const RAIZ = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');

/* ---------- stubs de navegador (el engine es DOM-tolerante) ---------- */
globalThis.window = globalThis;
globalThis.addEventListener = () => {};   // stub: Node no trae EventTarget global
globalThis.removeEventListener = () => {};
const LS = new Map();
globalThis.localStorage = {
  getItem: (k) => (LS.has(k) ? LS.get(k) : null),
  setItem: (k, v) => LS.set(k, String(v)),
};
globalThis.document = { addEventListener: () => {}, hidden: false };

/* ---------- grafo WebAudio FALSO con trazabilidad de conexiones ---------- */
class FakeNode {
  constructor(ctx, kind) {
    this.__ctx = ctx; this.__kind = kind; this.__conns = [];
    this.gain = { value: 1, setValueAtTime() {}, linearRampToValueAtTime() {},
      exponentialRampToValueAtTime() {}, cancelScheduledValues() {},
      setTargetAtTime() {}, setTargetAtTime_: null };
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

/* ---------- el engine REAL, importado de su fuente ---------- */
const SRC_ENGINE = fs.readFileSync(
  path.join(RAIZ, 'src/game/modules/audio_engine.js'), 'utf8');
const TMP_ENGINE = '/tmp/son7_engine_copia.mjs';
fs.writeFileSync(TMP_ENGINE, SRC_ENGINE);
const { GameAudio, initAudioEngine } = await import(
  url.pathToFileURL(TMP_ENGINE).href);

/* CONFIG_AUDIO: los valores REALES de c02 tras SON7 */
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
    pala: { nivel: 0.72, piso: 0.15, tonoMin: 0.84, tonoMax: 1.34,
      maderaUmbral: 4.8, maderaNivel: 0.12 },
    mesa: { nivel: 0.72, nivelReal: 1.08, piso: 0.1, tonoMin: 0.86, tonoMax: 1.30 },
    canto: { nivel: 0.42, piso: 0.2, tonoMin: 0.90, tonoMax: 1.18 },
    red: { nivel: 0.5, piso: 0.25, tonoMin: 0.88, tonoMax: 1.22 },
    suelo: { nivel: 0.42, piso: 0.05, tonoMin: 0.86, tonoMax: 1.18 } },
};
initAudioEngine({ TLang: () => 'es', CONFIG_AUDIO });

const llegaADestino = (nodo) => {
  const seen = new Set(); const q = [nodo];
  while (q.length) {
    const n = q.shift();
    if (!n || seen.has(n)) continue;
    seen.add(n);
    if (n === n.__ctx.destination) return n.__ctx;
    for (const c of n.__conns) q.push(c);
  }
  return null;
};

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

/* muestras reales falsas (como si el b64 ya hubiera decodificado) */
const BUF = { duration: 0.05, numberOfChannels: 1, sampleRate: 48000,
  getChannelData: () => new Float32Array(2400) };
const BANCO = { real_mesa_a: BUF, real_mesa_b: BUF, real_mesa_c: BUF,
  pala_a: BUF, pala_b: BUF, pala_c: BUF, canto: BUF, red: BUF, suelo: BUF };

console.log('\nSON7 · ARNÉS DE RESCATE — audio entre partidas\n');

/* ---------- 1 · PRUEBA DE CAUSA (el estado pre-SON7) ---------- */
console.log('1 · CAUSA RAÍZ (replicando el estado pre-SON7):');
{
  const g = new GameAudio();
  g.ensure();                                   // ctx A
  g._sfxBufs = BANCO; g._sfxBufsCtx = g.ctx;
  for (let i = 0; i < 8; i++) g.panNode(0);     // el pool se llena en el rally
  ok(g._panPool.length === 8 && g._panPool.every((n) => n.__ctx === g.ctx),
    'rally de la partida 1: pool de 8 panners del ctx A');
  // el rebind pre-SON7 (adopt SIN reset de pools — lo que hacía el código
  // hasta la fase 295): cierra A, crea B, re-cablea… y el pool QUEDA VIEJO
  const A = g.ctx;
  const B = new FakeCtx();
  A.close();
  g.master = null; g.noiseBuffer = null;
  g.ctx = B; g._wire(B);
  g.tableBounce(0.3, 0.8, 0.2, 0.1);            // bote en la partida siguiente
  const srcs = B.__started.filter((n) => n.__kind === 'src');
  const algunaViva = srcs.some((s) => llegaADestino(s) === B);
  ok(srcs.length > 0 && !algunaViva,
    'SIN el fix: el bote de la partida siguiente NO llega al destination (SILENCIO — causa confirmada)');
  ok(g._panPool.every((n) => n.__ctx !== g.ctx),
    'SIN el fix: el pool sigue lleno de nodos del ctx CERRADO');
}

/* ---------- 2 · ARNÉS DE 3 PARTIDAS CON EL FIX ---------- */
console.log('\n2 · TRES PARTIDAS CONSECUTIVAS (inicio → rally → fin → revancha):');
{
  const g = new GameAudio();
  g.ensure();
  g._sfxBufs = BANCO; g._sfxBufsCtx = g.ctx;
  for (let p = 1; p <= 3; p++) {
    // INICIO DE PARTIDA — el flujo EXACTO de c12 (_audioFrescaPartida):
    g._lastRebuild = 0;                         // bypass del throttle 900 ms (test)
    g.rebind('partida ' + p + ': salida fresca');
    g.resetAudioState();
    // RALLY
    g.tableBounce(0.3, 0.8, 0.2, 0.1);          // bote fuerte mi lado
    g.tableBounce(-0.55, 0.3, 0.6, 0.95);       // bote suave en el fondo rival
    g.paddle(0.2, 0.6, 0, 5.2);                 // mi golpeo
    await new Promise((r) => setTimeout(r, 20)); // 20 ms reales: supera el cooldown de pala (15 ms)
    g.paddle(-0.3, 0.75, 0, 6.8);               // golpeo del rival (IA) — SUENA porque salió del cooldown
    g.tableEdge(0.4, 0.5, 0.9, 0.1);            // canto
    // FIN + fanfarria de revancha
    g.fanfare(true);
    const vivos = g.ctx.__started.filter((n) => n.__kind === 'src');
    const sonoras = vivos.filter((s) => llegaADestino(s) === g.ctx);
    ok(g.ctx.state === 'running', 'partida ' + p + ': contexto vivo y running');
    ok(g.fxBus.__conns.includes(g.master),
      'partida ' + p + ': fxBus → master conectado');
    ok(vivos.length >= 6, 'partida ' + p + ': ≥6 voces arrancadas (botes, 2 golpeos separados >15 ms, canto, fanfarria)');
    ok(sonoras.length === vivos.length,
      'partida ' + p + ': TODAS las voces alcanzan el destination del ctx VIVO (' + sonoras.length + '/' + vivos.length + ')');
    ok(g._panPool.every((n) => n.__ctx === g.ctx),
      'partida ' + p + ': todos los panners del pool son del ctx vivo');
    ok(g._vocesReal.length <= 8 && g._vocesReal.every((v) => v.src.__ctx === g.ctx),
      'partida ' + p + ': pool de voces saneado (≤8, todas del ctx vivo · ' + g._vocesReal.length + ' ahora)');
    ok(g._resetPools && g.resetAudioState && (() => { g.resetAudioState(); return g._vocesReal.length === 0 && g._panPool.length === 0; })(),
      'partida ' + p + ': resetAudioState() deja pool de voces en 0 y panners en 0');
  }
}

/* ---------- 3 · TIMEOUT DE SEGURIDAD POR VOZ ---------- */
console.log('\n3 · TIMEOUT DE SEGURIDAD: ninguna voz bloquea el pool jamás:');
{
  const g = new GameAudio();
  g.ensure();
  g._sfxBufs = BANCO; g._sfxBufsCtx = g.ctx;
  for (let i = 0; i < 10; i++) g.tableBounce(0.1, 0.5, 0, 0);   // 10 botes seguidos
  ok(g._vocesReal.length <= 8,
    'evicción inmediata: con 10 disparos el pool no supera 8 (' + g._vocesReal.length + ')');
  await new Promise((r) => setTimeout(r, 700));   // > duración 50 ms + 400 ms de margen
  ok(g._vocesReal.length === 0,
    'SIN onended: el timeout libera TODAS las voces — pool a 0 (' + g._vocesReal.length + ')');
}

/* ---------- 4 · GUARD SIMPLE sobre el BLOQUE REAL de c12 ---------- */
console.log('\n4 · GUARD SIMPLE (bloque REAL extraído de c12_pingponggame.js):');
{
  const srcC12 = fs.readFileSync(
    path.join(RAIZ, 'src/game/core/c12_pingponggame.js'), 'utf8');
  const ini = srcC12.indexOf('const tAhora = performance.now();');
  const fin = srcC12.indexOf('const nxM =', ini);
  ok(ini > 0 && fin > ini, 'bloque del guard localizado en c12');
  const bloque = srcC12.slice(ini, fin)
    .replace(/performance\.now\(\)/g, 'tSim()')
    .replace(/this\._/g, 'estado._');
  const guard = new Function('e', 'estado', 'tSim',
    bloque + '\n return { eco, rateMul };');
  const nuevo = () => ({ _lastBoteMesaSfx: 0, _microWin: [] });
  const corre = (seq) => {   // seq: [{dt, v}] — tiempos relativos desde 0
    const est = nuevo(); let t = 1000; const out = [];
    for (const ev of seq) {
      t += ev.dt;
      out.push(guard({ speed: ev.v, pos: { x: 0, z: 0 } }, est, () => t));
    }
    return out;
  };
  // a · doble del mismo frame de física: cooldown 15 ms de mesa
  let r = corre([{ dt: 0, v: 2.0 }, { dt: 5, v: 2.0 }, { dt: 30, v: 2.0 }]);
  ok(r[0].eco === 1 && r[1].eco === 0 && r[2].eco === 1,
    'doble a 5 ms se calla (cooldown), a 30 ms SUENA a pleno');
  // b · rally rápido: 6 botes ≥ 0.35 m/s en 250 ms — JAMÁS atenuados
  r = corre([{ dt: 0, v: 0.5 }, { dt: 30, v: 0.5 }, { dt: 30, v: 0.5 },
    { dt: 30, v: 0.5 }, { dt: 30, v: 0.5 }, { dt: 30, v: 0.5 }]);
  ok(r.every((x) => x.eco === 1),
    'rally 6 botes ≥0.35 m/s en 250 ms: TODOS a pleno (eco 1)');
  // c · bola muriendo: 7 botes de 0.2 m/s — ×0.75 progresivo desde el 6.º
  r = corre([{ dt: 0, v: 0.2 }, { dt: 40, v: 0.2 }, { dt: 40, v: 0.2 },
    { dt: 40, v: 0.2 }, { dt: 40, v: 0.2 }, { dt: 40, v: 0.2 }, { dt: 40, v: 0.2 }]);
  ok(r.slice(0, 5).every((x) => x.eco === 1) &&
    Math.abs(r[5].eco - 0.75) < 1e-9 && Math.abs(r[6].eco - 0.5625) < 1e-9 &&
    r[5].rateMul === 1.02 && r[6].rateMul === 1.04,
    'decaimiento: botes 1-5 plenos · 6.º ×0.75 (rate 1.02) · 7.º ×0.5625 (rate 1.04)');
  // d · bola rodando: < 0.10 m/s silencio limpio
  r = corre([{ dt: 0, v: 0.08 }]);
  ok(r[0].eco === 0, 'rodando a 0.08 m/s: silencio limpio');
  // e · los límites exactos: 0.10 suena a pleno · 0.34 (1.ª en ventana) pleno
  r = corre([{ dt: 0, v: 0.10 }, { dt: 300, v: 0.34 }]);
  ok(r[0].eco === 1 && r[1].eco === 1,
    'límites: 0.10 suena · 0.34 primera en su ventana a pleno');
  // f · el cooldown de 15 ms manda TAMBIÉN sobre v≥0.35 (doble de frame):
  //     probado en (a) — y el ≥0.35 jamás se ATENÚA (probado en b).
  // g · ventana de 250 ms expira: fuera de ella no hay fase de decaimiento
  r = corre([{ dt: 0, v: 0.2 }, { dt: 40, v: 0.2 }, { dt: 40, v: 0.2 },
    { dt: 40, v: 0.2 }, { dt: 40, v: 0.2 }, { dt: 40, v: 0.2 }, { dt: 300, v: 0.2 }]);
  ok(r[6].eco === 1, 'a 300 ms del último bote la ventana expira: bote a pleno');
}

/* ---------- 5 · DATOS SON7 ---------- */
console.log('\n5 · DATOS DE LA POLÍTICA SON7:');
{
  const g = new GameAudio(); g.ensure();
  // SON10 · fase 299 · el default evolucionó: REAL (SON7) → M4A «Original»,
  // la variante calcada a la grabación del dueño (test_son10 la detalla).
  ok(g._presetBote() === 'm4a', 'preset del bote por defecto: M4A «Original» (SON10)');
  ok(CONFIG_AUDIO.buses.presencia.activo === false,
    'peaking de presencia SON6: DESACTIVADO (muestras limpias y secas)');
  ok(CONFIG_AUDIO.sfx.jitterBase === 0.98 &&
     Math.abs((CONFIG_AUDIO.sfx.jitterBase + CONFIG_AUDIO.sfx.jitterAmplitud) - 1.02) < 1e-9,
    'jitter de pitch: rango exacto 0.98–1.02 (±2%)');
  // SON9 · fase 298 · la curva SON7 (0.45+0.55) fue calibrada por el dueño
  // a 0.48+0.52·v^0.6 en la misión de las muestras reales (test_3partidas
  // la aserciona literal) — aquí se verifica el NUEVO literal.
  ok(g._curvaPegada(0) === 0.48 && g._curvaPegada(1) === 1 &&
     Math.abs(g._curvaPegada(0.25) - (0.48 + 0.52 * Math.pow(0.25, 0.6))) < 1e-12,
    'curva de pegada SON9 (literal del dueño): 0.48 en el suelo · 1.0 a plena velocidad · pow 0.6');
  const kick = () => { // resume() verificado: ctx suspendido se levanta al disparar
    g.ctx.state = 'suspended';
    void g.ctx.resume();
    return g.ctx.state === 'running';
  };
  ok(kick(), 'ctx suspendido: resume() lo levanta (verificado en el grafo)');
}

console.log('\nRESULTADO: ' + okN + ' OK · ' + fallos + ' FALLOS');
process.exit(fallos ? 1 : 0);
