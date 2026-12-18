#!/usr/bin/env node
/* =====================================================================
 * BENCH A/B CH2 · ANTES (módulo real) vs DESPUÉS (prototipo, palanca ON)
 * ---------------------------------------------------------------------
 * Un SOLO proceso importa los DOS motores como instancias ESM separadas
 * (URL distinta ⇒ estado propio) y mide cada bloque INTERCALADO
 * A→B→A→B…: la deriva térmica/frecuencia afecta a ambos por igual y la
 * mediana emparejada es comparable al bit.
 *
 * Uso: node --expose-gc --no-warnings scripts/ch2_proto/bench_ab_ch2.mjs
 * (la palanca del prototipo se enciende con CH2_ON=1 o por defecto aquí)
 * ===================================================================== */
import { fileURLToPath } from 'node:url';

const mReal = await import(fileURLToPath(new URL('./physics_engine_legado_3150.mjs', import.meta.url)));
const m2 = await import(fileURLToPath(new URL('../../src/game/core/c02_cfg_escena.js', import.meta.url)));
const mProto = await import(fileURLToPath(new URL('../../src/game/modules/physics_engine.js', import.meta.url)));
// la copia legada clavada NO tiene init de importación (el core real lo hace
// al importar porque es un wrapper): aquí la enchufamos a mano.
mReal.initPhysicsEngine({ DIMS: m2.DIMS, SERVE_TUNE: m2.SERVE_TUNE });
mProto.initPhysicsEngine({ DIMS: m2.DIMS, SERVE_TUNE: m2.SERVE_TUNE });
if (process.env.CH2_ON === '0') mProto.CH2_TUNE.enabled = 0;
else mProto.CH2_TUNE.enabled = 1;            // A/B enciende por defecto

const { DIMS } = m2;
const C = DIMS.tableCenterZ;
const NT = DIMS.netTopY;
const DT = 1 / 60;
const FRAMES = 900;
const REPS = 11;

const ETIQUETA_A = 'ANTES (legado 3.15.0-CH1 clavado de HEAD)';
const ETIQUETA_B = 'DESPUÉS (motor promovido 3.15.1-CH2 · palanca ' + (mProto.CH2_TUNE.enabled ? 'ON' : 'OFF') + ')';

import * as THREE from 'three';
function bola(x, y, z, vx, vy, vz, wx = 0, wy = 0, wz = 0) {
  return {
    pos: new THREE.Vector3(x, y, z),
    vel: new THREE.Vector3(vx, vy, vz),
    spin: new THREE.Vector3(wx, wy, wz),
    __ppRestIdx: -1,
  };
}
function pala(eng, who, index, x, y, z, vx = 0, vy = 0, vz = 0) {
  const p = eng.createPaddleSim(who, index);
  p.pos.set(x, y, z);
  p.prev.copy(p.pos);
  p.vel.set(vx, vy, vz);
  p.active = true;
  p.serveFlight = false;
  p.intercambio = false;
  p.extraReach = 0;
  p.cooldown = 0; p.physLockT = 0; p.backFaceLockT = 0;
  return p;
}

/* — fábricas de escenarios por motor ————————————————————————————————— */
const escenarios = {
  'stepPhysics vuelo puro (sin palas)': (eng) => {
    const b = bola(0.3, 1.10, C - 1.2, -0.2, -0.5, 5.0);
    const ev = [];
    return () => {
      for (let f = 0; f < FRAMES; f++) {
        if (f % 40 === 0) { b.pos.set(0.3, 1.10, C - 1.2); b.vel.set(-0.2, -0.5, 5.0); b.spin.set(0, 0, 0); b.__ppAcc = 0; b.__ppMesa = 0; b.__ppRestIdx = -1; }
        eng.stepPhysics(DT, b, [], ev);
        ev.length = 0;
      }
    };
  },
  'stepPhysics rally 2 palas lejos': (eng) => {
    const b = bola(0.3, 1.10, C - 1.2, -0.2, -0.5, 5.0);
    const p1 = pala(eng, 'player', 0, 0.2, 1.0, 0.4);
    const p2 = pala(eng, 'ai', 1, -0.1, 1.0, C - 3.4);
    const ev = [];
    return () => {
      for (let f = 0; f < FRAMES; f++) {
        if (f % 40 === 0) { b.pos.set(0.3, 1.10, C - 1.2); b.vel.set(-0.2, -0.5, 5.0); b.spin.set(0, 0, 0); b.__ppAcc = 0; b.__ppMesa = 0; b.__ppRestIdx = -1; }
        eng.stepPhysics(DT, b, [p1, p2], ev);
        ev.length = 0;
      }
    };
  },
  'stepPhysics rally pala cerca': (eng) => {
    const b = bola(0.3, 1.10, C - 1.2, -0.2, -0.5, 5.0);
    const p1 = pala(eng, 'player', 0, 0.3, 1.02, C - 0.72);
    const ev = [];
    return () => {
      for (let f = 0; f < FRAMES; f++) {
        if (f % 40 === 0) { b.pos.set(0.3, 1.10, C - 1.2); b.vel.set(-0.2, -0.5, 5.0); b.spin.set(0, 0, 0); b.__ppAcc = 0; b.__ppMesa = 0; b.__ppRestIdx = -1; }
        eng.stepPhysics(DT, b, [p1], ev);
        ev.length = 0;
      }
    };
  },
  'stepPhysics bote en mesa': (eng) => {
    const b = bola(0, 1.15, C - 0.5, 0.3, -2.5, 1.2, 30, 0, 0);
    const ev = [];
    return () => {
      for (let f = 0; f < FRAMES; f++) {
        if (f % 25 === 0) { b.pos.set(0, 1.15, C - 0.5); b.vel.set(0.3, -2.5, 1.2); b.spin.set(30, 0, 0); b.__ppAcc = 0; b.__ppMesa = 0; b.__ppRestIdx = -1; }
        eng.stepPhysics(DT, b, [], ev);
        ev.length = 0;
      }
    };
  },
  'stepPhysics roce CINTA (FIS7)': (eng) => {
    const b = bola(0, NT + 0.012, C - 0.06, 0.4, -0.4, 10);
    const ev = [];
    return () => {
      for (let f = 0; f < FRAMES; f++) {
        if (f % 4 === 0) { b.pos.set(0, NT + 0.012, C - 0.06); b.vel.set(0.4, -0.4, 10); b.spin.set(0, 0, 0); b.__ppAcc = 0; b.__ppMesa = 0; b.__ppRestIdx = -1; }
        eng.stepPhysics(DT, b, [], ev);
        ev.length = 0;
      }
    };
  },
  'stepPhysics roce TELA (softNet)': (eng) => {
    const b = bola(0, NT - 0.03, C - 0.06, 0.4, -0.4, 10);
    const ev = [];
    return () => {
      for (let f = 0; f < FRAMES; f++) {
        if (f % 4 === 0) { b.pos.set(0, NT - 0.03, C - 0.06); b.vel.set(0.4, -0.4, 10); b.spin.set(0, 0, 0); b.__ppAcc = 0; b.__ppMesa = 0; b.__ppRestIdx = -1; }
        eng.stepPhysics(DT, b, [], ev);
        ev.length = 0;
      }
    };
  },
  'bounceOnTable (con giro)': (eng) => {
    const vel = new THREE.Vector3(1.2, 0, 3.5);
    const spin = new THREE.Vector3(80, 0, 15);
    return () => {
      for (let i = 0; i < 200000; i++) { vel.y = -3.2; eng.bounceOnTable(vel, spin, 3.2); }
    };
  },
  'sweepBallVsBlade hit': (eng) => {
    const R = DIMS.bladeRadius, hT = 0.004, rB = DIMS.ballRadius;
    return () => {
      for (let i = 0; i < 200000; i++) eng.sweepBallVsBlade(0, 0, 0.12, 0, 0, -0.12, R, hT, rB);
    };
  },
  'sweepBallVsBlade lejos (1 iter)': (eng) => {
    const R = DIMS.bladeRadius, hT = 0.004, rB = DIMS.ballRadius;
    return () => {
      for (let i = 0; i < 200000; i++) eng.sweepBallVsBlade(0.35, 0.30, 0.28, 0.35, 0.30, 0.20, R, hT, rB);
    };
  },
  'computeShotVelocityReal caché HIT': (eng) => {
    const from = new THREE.Vector3(0.2, 1.0, C - 0.8);
    const target = new THREE.Vector3(-0.15, DIMS.tableTopY + DIMS.ballRadius, C + 0.9);
    const spin = new THREE.Vector3(55, 0, 0);
    return () => {
      for (let i = 0; i < 15000; i++) eng.computeShotVelocityReal(from, target, 0.62, 9, spin);
    };
  },
};

const bloqueA = {}, bloqueB = {};
for (const [nombre, fabrica] of Object.entries(escenarios)) {
  bloqueA[nombre] = fabrica({ ...mReal, stepPhysics: mReal.stepPhysics, bounceOnTable: mReal.bounceOnTable, sweepBallVsBlade: mReal.sweepBallVsBlade, computeShotVelocityReal: mReal.computeShotVelocityReal, createPaddleSim: mReal.createPaddleSim });
  bloqueB[nombre] = fabrica({ ...mProto, stepPhysics: mProto.stepPhysics, bounceOnTable: mProto.bounceOnTable, sweepBallVsBlade: mProto.sweepBallVsBlade, computeShotVelocityReal: mProto.computeShotVelocityReal, createPaddleSim: mProto.createPaddleSim });
}

const medirPar = (bloque) => {
  const A = [], B = [];
  for (let k = 0; k < REPS; k++) {
    if (global.gc) global.gc();
    bloque.A(); if (global.gc) global.gc();      // calentamiento
    bloque.B(); if (global.gc) global.gc();
    let t0 = process.hrtime.bigint();
    bloque.A();
    let t1 = process.hrtime.bigint();
    A.push(Number(t1 - t0) / 1e6);
    t0 = process.hrtime.bigint();
    bloque.B();
    t1 = process.hrtime.bigint();
    B.push(Number(t1 - t0) / 1e6);
  }
  const med = (arr) => { const s = [...arr].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
  return { A: med(A), B: med(B) };
};

console.log(`BENCH A/B CH2 · ${ETIQUETA_A} vs ${ETIQUETA_B}`);
console.log(`reps: ${REPS} mediana pareada intercalada A→B→A→B… · frames/bloque: ${FRAMES} · gc entre reps\n`);
console.log('BLOQUE'.padEnd(36) + 'ns/sub A'.padStart(10) + 'ns/sub B'.padStart(10) + '   Δ');

const substeps = FRAMES * 8;
for (const nombre of Object.keys(escenarios)) {
  const { A, B } = medirPar({ A: bloqueA[nombre], B: bloqueB[nombre] });
  // unidades: stepPhysics → por subpaso · bounceOnTable → por llamada (200k)
  // sweep → por llamada (200k) · solver → por llamada (15k)
  let uA, uB, uni;
  if (nombre.startsWith('stepPhysics')) { uA = (A * 1e6) / substeps; uB = (B * 1e6) / substeps; uni = 'ns/sub'; }
  else if (nombre.startsWith('bounceOnTable')) { uA = (A * 1e6) / 200000; uB = (B * 1e6) / 200000; uni = 'ns/llam'; }
  else if (nombre.startsWith('sweep')) { uA = (A * 1e6) / 200000; uB = (B * 1e6) / 200000; uni = 'ns/llam'; }
  else { uA = (A * 1e6) / 15000; uB = (B * 1e6) / 15000; uni = 'ns/llam'; }
  const d = ((uB - uA) / uA * 100);
  console.log(nombre.padEnd(36) + uA.toFixed(1).padStart(10) + uB.toFixed(1).padStart(10) + (d >= 0 ? '  +' : '  ') + d.toFixed(1) + '%  (' + uni + ')');
}
