#!/usr/bin/env node
/* =====================================================================
 * BENCH CAMINO CALIENTE · POST-CH1 (encargo benchmark A/B)
 * ---------------------------------------------------------------------
 * Mide ns/substep y ns/bote del motor físico sobre escenarios
 * deterministas SIN asignar nada dentro de los bucles cronometrados.
 * Motor agnóstico: `--modulo <wrapper.mjs>` apunta a CUALQUIER copia
 * inicializada (default: el c04 real del árbol → baseline ANTES;
 * el prototipo CH2 se mide con su wrapper propio → DESPUÉS).
 *
 * Métricas:
 *   · ns/substep de stepPhysics: vuelo puro, rally con 2 palas lejos,
 *     rally con pala cerca, bote en mesa, roce cinta, roce tela.
 *   · ns/bote: bounceOnTable directo (con y sin giro) + eventos table/s.
 *   · ns/graze: eventos net por segundo en los escenarios de red.
 *   · ns/sweep: sweepBallVsBlade directo (hit / cerca / lejos).
 *   · ns/solver: computeShotVelocityReal (caché hit / caché miss).
 *
 * Uso:
 *   node --expose-gc --no-warnings scripts/bench_camino_caliente.mjs
 *   node --expose-gc --no-warnings scripts/bench_camino_caliente.mjs \
 *        --modulo scripts/ch2_proto/c04_ch2.mjs --etiqueta PROTO
 * ===================================================================== */
import { performance } from 'node:perf_hooks';
import * as THREE from 'three';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const getArg = (k, d) => {
  const i = args.indexOf(k);
  return i >= 0 && args[i + 1] ? args[i + 1] : d;
};
const WRAPPER = getArg('--modulo', '../src/game/core/c04_fisica_ccd.js');
const ETIQUETA = getArg('--etiqueta', 'ANTES');
const REPS = parseInt(getArg('--reps', '9'), 10);

const m4 = await import(fileURLToPath(new URL(WRAPPER, import.meta.url)));
const m2 = await import(fileURLToPath(new URL('../src/game/core/c02_cfg_escena.js', import.meta.url)));
const { DIMS } = m2;
const { stepPhysics, bounceOnTable, sweepBallVsBlade, computeShotVelocityReal } = m4;

const C = DIMS.tableCenterZ;
const NT = DIMS.netTopY;
const H = 1 / 480;                     // subpaso fijo MOD90
const DT = 1 / 60;                     // frame nominal (8 subpasos exactos)

function bolaBase(x, y, z, vx, vy, vz, wx = 0, wy = 0, wz = 0) {
  return {
    pos: new THREE.Vector3(x, y, z),
    vel: new THREE.Vector3(vx, vy, vz),
    spin: new THREE.Vector3(wx, wy, wz),
    __ppRestIdx: -1,
  };
}
function palaBase(who, index, x, y, z, vx = 0, vy = 0, vz = 0) {
  const p = m4.createPaddleSim(who, index);
  p.pos.set(x, y, z);
  p.prev.copy(p.pos);
  p.vel.set(vx, vy, vz);
  p.active = true;
  p.serveFlight = false;
  p.intercambio = false;
  p.extraReach = 0;
  return p;
}

/* — cronometraje: mediana de REPS repeticiones · gc entre bloques ———— */
const medir = (bloque) => {
  const muestras = [];
  for (let k = 0; k < REPS; k++) {
    if (global.gc) global.gc();
    bloque();                                    // calentamiento del bloque
    if (global.gc) global.gc();
    const n0 = process.hrtime.bigint();
    bloque();
    const n1 = process.hrtime.bigint();
    muestras.push(Number(n1 - n0) / 1e6);        // ms
  }
  muestras.sort((a, b) => a - b);
  return muestras[Math.floor(muestras.length / 2)];
};

const F = (x, d = 1) => x.toFixed(d);
const filas = [];
const fila = (nombre, ms, unidades, nsPorU) =>
  filas.push({ bloque: nombre, ms: F(ms, 2), unidades, 'ns/unidad': F(nsPorU, 1) });

/* ====================================================================
 * ESCENARIOS stepPhysics (cada bloque = FRAMES frames completos)
 * ==================================================================== */
const FRAMES = 900;                    // 15 s físicos por bloque

function escenarioVuelo(sinPalas, cerca) {
  const b = bolaBase(0.3, 1.10, C - 1.2, -0.2, -0.5, 5.0, 0, 0, 0);
  const p1 = palaBase('player', 0, 0.2, 1.0, 0.4);
  const p2 = palaBase('ai', 1, -0.1, 1.0, C - 3.4);
  const palas = sinPalas ? [] : (cerca ? [p1] : [p1, p2]);
  if (cerca) p1.pos.set(0.3, 1.02, C - 0.72), p1.prev.copy(p1.pos);  // cerca del camino
  const ev = [];
  const reset = () => {
    b.pos.set(0.3, 1.10, C - 1.2); b.vel.set(-0.2, -0.5, 5.0); b.spin.set(0, 0, 0);
    b.__ppAcc = 0; b.__ppMesa = 0; b.__ppRestLock = 0; b.__floorRest = 0; b.__ppRestIdx = -1;
  };
  return () => {
    reset();
    for (let f = 0; f < FRAMES; f++) {
      if (f % 40 === 0) reset();               // vuelo perpetuo determinista
      stepPhysics(DT, b, palas, ev);
      ev.length = 0;
    }
  };
}

function escenarioBote() {
  const b = bolaBase(0, 1.15, C - 0.5, 0.3, -2.5, 1.2, 30, 0, 0);
  const ev = [];
  let eventos = 0;
  const reset = () => {
    b.pos.set(0, 1.15, C - 0.5); b.vel.set(0.3, -2.5, 1.2); b.spin.set(30, 0, 0);
    b.__ppAcc = 0; b.__ppMesa = 0; b.__ppRestLock = 0; b.__floorRest = 0; b.__ppRestIdx = -1;
  };
  return () => {
    reset(); eventos = 0;
    for (let f = 0; f < FRAMES; f++) {
      if (f % 25 === 0) { reset(); }           // botes perpetuos deterministas
      stepPhysics(DT, b, [], ev);
      for (let i = 0; i < ev.length; i++) if (ev[i].type === 'table') eventos++;
      ev.length = 0;
    }
    escenarioBote._ev = eventos;
  };
}

function escenarioRed(y0, vy) {
  const b = bolaBase(0, y0, C - 0.06, 0.4, vy, 10);
  const ev = [];
  let eventos = 0;
  const reset = () => {
    b.pos.set(0, y0, C - 0.06); b.vel.set(0.4, vy, 10); b.spin.set(0, 0, 0);
    b.__ppAcc = 0; b.__ppMesa = 0; b.__ppRestLock = 0; b.__floorRest = 0; b.__ppRestIdx = -1;
  };
  return () => {
    reset(); eventos = 0;
    for (let f = 0; f < FRAMES; f++) {
      if (f % 4 === 0) reset();                // un cruce cada ~4 frames
      stepPhysics(DT, b, [], ev);
      for (let i = 0; i < ev.length; i++) if (ev[i].type === 'net') eventos++;
      ev.length = 0;
    }
    escenarioRed._ev = eventos;
  };
}

/* ====================================================================
 * MICRO-BENCHMARKS directos (sin stepPhysics)
 * ==================================================================== */
function benchBounceOnTable(conGiro) {
  const vel = new THREE.Vector3(1.2, 0, 3.5);
  const spin = conGiro ? new THREE.Vector3(80, 0, 15) : new THREE.Vector3(0, 0, 0);
  const impact = 3.2;
  return () => {
    for (let i = 0; i < 300000; i++) {
      vel.y = -impact;
      bounceOnTable(vel, spin, impact);
    }
  };
}

function benchSweep(modo) {
  const R = DIMS.bladeRadius, hT = 0.004, rB = DIMS.ballRadius;
  // rayos canónicos: hit centrado / canto / esquina / cerca (multi-iter) / lejos
  const rayos = {
    hit:    [0, 0, 0.12, 0, 0, -0.12],
    cerca:  [0.055, 0.02, 0.09, 0.055, 0.02, -0.09],
    lejos:  [0.35, 0.30, 0.28, 0.35, 0.30, 0.20],
  };
  const r = rayos[modo];
  return () => {
    for (let i = 0; i < 300000; i++) sweepBallVsBlade(r[0], r[1], r[2], r[3], r[4], r[5], R, hT, rB);
  };
}

function benchSolver(cache) {
  const from0 = new THREE.Vector3(0.2, 1.0, C - 0.8);
  const target = new THREE.Vector3(-0.15, DIMS.tableTopY + DIMS.ballRadius, C + 0.9);
  const spin = new THREE.Vector3(55, 0, 0);
  const fromN = [];
  for (let i = 0; i < 120; i++) fromN.push(new THREE.Vector3(0.2 + (i % 10) * 0.003, 1.0 + (i % 7) * 0.004, C - 0.8 + (i % 11) * 0.005));
  return () => {
    if (cache) {
      for (let i = 0; i < 20000; i++) computeShotVelocityReal(from0, target, 0.62, 9, spin);
    } else {
      for (let i = 0; i < 2000; i++) computeShotVelocityReal(fromN[i % 120], target, 0.62 + (i % 5) * 0.01, 9, spin);
    }
  };
}

/* ====================================================================
 * MEDICIÓN
 * ==================================================================== */
console.log(`BENCH CAMINO CALIENTE · etiqueta ${ETIQUETA} · módulo ${WRAPPER}`);
console.log(`reps por bloque: ${REPS} (mediana) · frames por bloque: ${FRAMES} · subpasos por frame: 8\n`);

const substeps = FRAMES * 8;

const vuelo = medir(escenarioVuelo(true, false));
fila('stepPhysics vuelo puro (sin palas)', vuelo, `${substeps} sub`, (vuelo * 1e6) / substeps);

const rally = medir(escenarioVuelo(false, false));
fila('stepPhysics rally 2 palas lejos', rally, `${substeps} sub`, (rally * 1e6) / substeps);

const cerca = medir(escenarioVuelo(false, true));
fila('stepPhysics rally pala cerca', cerca, `${substeps} sub`, (cerca * 1e6) / substeps);

const bote = medir(escenarioBote());
const evBote = escenarioBote._ev || 0;
fila('stepPhysics bote en mesa', bote, `${substeps} sub`, (bote * 1e6) / substeps);

const cinta = medir(escenarioRed(NT + 0.012, -0.4));
const evCinta = escenarioRed._ev || 0;
fila('stepPhysics roce CINTA (FIS7)', cinta, `${substeps} sub`, (cinta * 1e6) / substeps);

const tela = medir(escenarioRed(NT - 0.03, -0.4));
const evTela = escenarioRed._ev || 0;
fila('stepPhysics roce TELA (softNet)', tela, `${substeps} sub`, (tela * 1e6) / substeps);

const bSin = medir(benchBounceOnTable(false));
fila('bounceOnTable sin giro', bSin, '300k llamadas', (bSin * 1e6) / 300000);
const bCon = medir(benchBounceOnTable(true));
fila('bounceOnTable con giro', bCon, '300k llamadas', (bCon * 1e6) / 300000);

const sHit = medir(benchSweep('hit'));
fila('sweepBallVsBlade hit', sHit, '300k llamadas', (sHit * 1e6) / 300000);
const sCerca = medir(benchSweep('cerca'));
fila('sweepBallVsBlade cerca (multi-iter)', sCerca, '300k llamadas', (sCerca * 1e6) / 300000);
const sLejos = medir(benchSweep('lejos'));
fila('sweepBallVsBlade lejos (1 iter)', sLejos, '300k llamadas', (sLejos * 1e6) / 300000);

const sHitC = medir(benchSolver(true));
fila('computeShotVelocityReal caché HIT', sHitC, '20k llamadas', (sHitC * 1e6) / 20000);
const sMiss = medir(benchSolver(false));
fila('computeShotVelocityReal caché MISS', sMiss, '2k llamadas', (sMiss * 1e6) / 2000);

/* — resumen ————————————————————————————————————————————————————————— */
console.log('\n' + 'BLOQUE'.padEnd(38) + 'ms/bloque'.padStart(11) + '  unidades'.padStart(14) + 'ns/unidad'.padStart(12));
for (const f of filas) {
  console.log(f.bloque.padEnd(38) + f.ms.padStart(11) + '  ' + String(f.unidades).padStart(14) + f['ns/unidad'].padStart(12));
}
console.log('\neventos por bloque: table = ' + evBote + ' · net cinta = ' + evCinta + ' · net tela = ' + evTela);
if (evBote) console.log('ns/bote end-to-end (bloque bote): ' + F((bote * 1e6) / Math.max(1, evBote), 0) + ' ns por evento table (incluye vuelo entre botes)');
if (evCinta) console.log('ns/graze cinta end-to-end: ' + F((cinta * 1e6) / Math.max(1, evCinta), 0) + ' ns por evento net');
console.log('\nnote: mediana de ' + REPS + ' reps · GC forzado entre reps · escenarios deterministas sin asignación en bucle');
