#!/usr/bin/env node
/* =====================================================================
 * EQUIVALENCIA CH2 · prototipo con palanca ON vs legado (palanca OFF)
 * ---------------------------------------------------------------------
 * PRUEBA CRÍTICA de la cota conservadora pre-CCD (CH2 · OPT-A): correr
 * los MISMOS escenarios deterministas con CH2_TUNE.enabled = 0 y = 1 y
 * comparar el estado de la bola/palas y los eventos FRAME A FRAME al
 * bit. Si la cota saltara un solo contacto (o el armado de la gracia
 * FEEL1), el hash diverge y el arnés FALLA.
 *
 * Escenarios adversariales (los que podrían colar un salto):
 *   E1 vuelo puro · E2 rally 2 palas lejos · E3 pala cerca del camino
 *   E4 golpe directo (bola entera a la cara) · E5 smash cruzando el
 *   camino (pala con prev≠pos ancho) · E6 microbote lowSpeedJuggle con
 *   physLockT · E7 saque con gracia FEEL1 (armado justo en el margen)
 *   E8 red: tela + cinta + bote + apoyo · E9 dobles (2 palas cerca a la
 *   vez) · E10 rally largo mixto (bote+red+pala en 1200 frames).
 *
 * Uso: node --no-warnings scripts/ch2_proto/equivalencia_ch2.mjs
 * ===================================================================== */
import * as THREE from 'three';
import { fileURLToPath } from 'node:url';

const mPE = await import(fileURLToPath(new URL('../../src/game/modules/physics_engine.js', import.meta.url)));
const m2 = await import(fileURLToPath(new URL('../../src/game/core/c02_cfg_escena.js', import.meta.url)));
const { DIMS } = m2;
mPE.initPhysicsEngine({ DIMS, SERVE_TUNE: m2.SERVE_TUNE });

const C = DIMS.tableCenterZ;
const NT = DIMS.netTopY;

function bolaBase(x, y, z, vx, vy, vz, wx = 0, wy = 0, wz = 0) {
  return {
    pos: new THREE.Vector3(x, y, z),
    vel: new THREE.Vector3(vx, vy, vz),
    spin: new THREE.Vector3(wx, wy, wz),
    __ppRestIdx: -1,
  };
}
function palaBase(who, index, x, y, z, vx = 0, vy = 0, vz = 0) {
  const p = mPE.createPaddleSim(who, index);
  p.pos.set(x, y, z);
  p.prev.copy(p.pos);
  p.vel.set(vx, vy, vz);
  p.active = true;
  p.serveFlight = false;
  p.intercambio = false;
  p.extraReach = 0;
  p.cooldown = 0;
  p.physLockT = 0;
  p.backFaceLockT = 0;
  p.glitchT = 0;
  return p;
}

const r9 = (n) => Number(n.toFixed(9));

/* PRNG determinista del arnés: los escenarios con golpes de canto disparan
 * el edgeJitter del motor (Math.random, FIS2) — SIN semilla común las dos
 * corridas divergen por azar y no por la cota. La misma semilla antes de
 * cada corrida convierte el consumo de randoms en PARTE del contrato: si
 * la cota saltara un golpe (y sus draws), la secuencia se desplazaría y
 * el arnés lo vería. LCG simple, reproducible. */
let _seed = 1;
function siembraPRNG(s = 20260101) {
  _seed = s >>> 0;
  Math.random = () => {
    _seed = (_seed * 1664525 + 1013904223) >>> 0;
    return _seed / 4294967296;
  };
}
const snapEstado = (b) => [b.pos.x, b.pos.y, b.pos.z, b.vel.x, b.vel.y, b.vel.z,
  b.spin.x, b.spin.y, b.spin.z, b.__ppAcc, b.__ppMesa || 0, b.__ppRestIdx,
  b.__ppRestLock || 0, b.__serveGrace || 0, b.__floorRest || 0].map(r9);
const snapPala = (p) => [p.pos.x, p.pos.y, p.pos.z, p.vel.x, p.vel.y, p.vel.z,
  p.cooldown, p.physLockT, p.backFaceLockT, p.__serveGrace || 0].map(r9);
const snapEv = (ev) => ev.map(e => {
  const o = { t: e.type };
  if ('speed' in e) o.s = r9(e.speed);
  if ('side' in e) o.sd = e.side;
  if ('who' in e) o.w = e.who;
  if ('edge' in e) o.ed = e.edge;
  if (e.pos) o.p = [r9(e.pos.x), r9(e.pos.y), r9(e.pos.z)];
  return o;
});

/* corre un escenario con la palanca en `on` y devuelve la traza completa */
function correr(escenario, on) {
  mPE.CH2_TUNE.enabled = on ? 1 : 0;
  siembraPRNG(20260101);                 // MISMA semilla en las dos corridas
  const b = escenario.bola();
  const palas = escenario.palas();
  const ev = [];
  const traza = [];
  for (let f = 0; f < escenario.frames; f++) {
    if (escenario.reset) escenario.reset(b, palas, f);
    mPE.stepPhysics(escenario.dt || 1 / 60, b, palas, ev, escenario.extra);
    traza.push({ f, est: snapEstado(b), ev: snapEv(ev),
      palas: palas.map(snapPala) });
    ev.length = 0;
  }
  return traza;
}

/* comparación byte a byte de dos trazas */
function comparar(t0, t1) {
  if (t0.length !== t1.length) return { ok: false, donde: `longitud ${t0.length} vs ${t1.length}` };
  for (let i = 0; i < t0.length; i++) {
    const a = JSON.stringify(t0[i]), b = JSON.stringify(t1[i]);
    if (a !== b) {
      // localizar la primera diferencia para el diagnóstico
      const fa = t0[i], fb = t1[i];
      let campo = 'est';
      for (let k = 0; k < fa.est.length; k++) if (fa.est[k] !== fb.est[k]) { campo = 'est[' + k + ']'; break; }
      if (JSON.stringify(fa.ev) !== JSON.stringify(fb.ev)) campo = 'eventos';
      return { ok: false, donde: `frame ${i} campo ${campo}` };
    }
  }
  return { ok: true };
}

/* — escenarios ——————————————————————————————————————————————————————— */
const escenarios = {
  E1_vueloPuro: {
    frames: 600,
    bola: () => bolaBase(0.3, 1.10, C - 1.2, -0.2, -0.5, 5.0, 0, 0, 0),
    palas: () => [],
    reset: (b, _, f) => { if (f % 40 === 0) { b.pos.set(0.3, 1.10, C - 1.2); b.vel.set(-0.2, -0.5, 5.0); b.spin.set(0, 0, 0); b.__ppAcc = 0; } },
  },
  E2_rallyLejos: {
    frames: 600,
    bola: () => bolaBase(0.3, 1.10, C - 1.2, -0.2, -0.5, 5.0, 0, 0, 0),
    palas: () => [palaBase('player', 0, 0.2, 1.0, 0.4), palaBase('ai', 1, -0.1, 1.0, C - 3.4)],
    reset: (b, _, f) => { if (f % 40 === 0) { b.pos.set(0.3, 1.10, C - 1.2); b.vel.set(-0.2, -0.5, 5.0); b.spin.set(0, 0, 0); b.__ppAcc = 0; } },
  },
  E3_palaCerca: {
    frames: 600,
    bola: () => bolaBase(0.3, 1.10, C - 1.2, -0.2, -0.5, 5.0, 0, 0, 0),
    palas: () => {
      const p = palaBase('player', 0, 0.3, 1.02, C - 0.72);
      return [p];
    },
    reset: (b, _, f) => { if (f % 40 === 0) { b.pos.set(0.3, 1.10, C - 1.2); b.vel.set(-0.2, -0.5, 5.0); b.spin.set(0, 0, 0); b.__ppAcc = 0; } },
  },
  E4_golpeDirecto: {
    frames: 120,
    bola: () => bolaBase(0, 1.02, C - 1.5, 0, -0.2, 8.5, 45, 0, 0),
    palas: () => [palaBase('ai', 1, 0, 1.00, C - 1.0)],
    reset: (b, palas, f) => {
      if (f % 30 === 0) {
        b.pos.set(0, 1.02, C - 1.5); b.vel.set(0, -0.2, 8.5); b.spin.set(45, 0, 0);
        b.__ppAcc = 0; b.__ppMesa = 0; b.__ppRestIdx = -1;
        palas[0].cooldown = 0; palas[0].physLockT = 0;
      }
    },
  },
  E5_smashCruce: {
    frames: 120,
    bola: () => bolaBase(0.1, 1.05, C - 1.2, 0, 0, 7.0),
    palas: () => [palaBase('ai', 1, 0.1, 1.02, C - 0.9)],
    reset: (b, palas, f) => {
      if (f % 20 === 0) {
        b.pos.set(0.1, 1.05, C - 1.2); b.vel.set(0, 0, 7.0); b.spin.set(0, 0, 0);
        b.__ppAcc = 0; b.__ppMesa = 0; b.__ppRestIdx = -1;
        palas[0].cooldown = 0; palas[0].physLockT = 0;
        // la pala BARRE el camino en el frame (prev ancho → pos): el
        // segmento de pala cruza la trayectoria de la bola
        palas[0].prev.set(0.1, 1.02, C - 1.35);
        palas[0].pos.set(0.1, 1.02, C - 0.75);
        palas[0].vel.set(0, 0, 18);
      }
    },
  },
  E6_microbote: {
    frames: 300,
    bola: () => bolaBase(0.05, 0.90, C - 0.5, 0.1, -0.6, 0.8),
    palas: () => [palaBase('player', 0, 0.05, 0.86, C - 0.42)],
    reset: (b, palas, f) => {
      if (f % 100 === 0) {
        b.pos.set(0.05, 0.90, C - 0.5); b.vel.set(0.1, -0.6, 0.8); b.spin.set(0, 0, 0);
        b.__ppAcc = 0; b.__ppMesa = 0; b.__ppRestIdx = -1;
        palas[0].cooldown = 0; palas[0].physLockT = 0;
      }
    },
  },
  E7_graciaSaque: {
    frames: 240,
    bola: () => bolaBase(0.06, 0.98, C - 0.30, 0.02, -1.5, 1.2),
    palas: () => {
      const p = palaBase('player', 0, 0.06, 0.93, C - 0.28);
      p.serveFlight = true;
      p.extraReach = 0.045;
      return [p];
    },
    reset: (b, palas, f) => {
      if (f % 60 === 0) {
        b.pos.set(0.06, 0.98, C - 0.30); b.vel.set(0.02, -1.5, 1.2); b.spin.set(0, 0, 0);
        b.__ppAcc = 0; b.__ppMesa = 0; b.__ppRestIdx = -1; b.__serveGrace = 0;
        palas[0].cooldown = 0; palas[0].physLockT = 0;
        palas[0].prev.copy(palas[0].pos);
      }
    },
  },
  E8_redYApoyo: {
    frames: 600,
    bola: () => bolaBase(0.1, NT + 0.055, C - 0.10, 0, -1.4, 3.2, 60, 0, 0),
    palas: () => [],
  },
  E9_dobles: {
    frames: 300,
    bola: () => bolaBase(0, 1.03, C - 1.3, 0, -0.3, 6.5, 30, 0, 0),
    palas: () => [
      palaBase('ai', 1, 0.0, 1.01, C - 1.05),
      palaBase('ai', 2, 0.02, 1.00, C - 1.00),
    ],
    reset: (b, palas, f) => {
      if (f % 50 === 0) {
        b.pos.set(0, 1.03, C - 1.3); b.vel.set(0, -0.3, 6.5); b.spin.set(30, 0, 0);
        b.__ppAcc = 0; b.__ppMesa = 0; b.__ppRestIdx = -1;
        for (const p of palas) { p.cooldown = 0; p.physLockT = 0; }
      }
    },
  },
  E10_rallyLargoMixto: {
    frames: 1200,
    dt: 1 / 45,
    bola: () => bolaBase(0.2, 1.0, C - 1.1, -0.3, -0.8, 6.2, 50, 10, -20),
    palas: () => [palaBase('player', 0, 0.15, 0.95, 0.2), palaBase('ai', 1, -0.15, 1.0, C - 3.2)],
  },
};

/* — comparación ——————————————————————————————————————————————————————— */
let ok = 0, fails = 0;
console.log('EQUIVALENCIA CH2 · palanca ON vs OFF (bit a bit, frame a frame, PRNG sembrado)\n');

for (const [nombre, esc] of Object.entries(escenarios)) {
  const t0 = correr(esc, false);
  const t1 = correr(esc, true);
  const r = comparar(t0, t1);
  if (r.ok) { ok++; console.log(`  ✓ ${nombre.padEnd(22)} idéntico bit a bit (${esc.frames} frames)`); }
  else { fails++; console.log(`  ✗ ${nombre.padEnd(22)} DIVERGENCIA: ${r.donde}`); }
}

console.log(`\n  · barridos CCD por subpaso y pala que la cota exterior salta a más de\n    0.52 m: medidos como ns/bloque en bench_camino_caliente (ganancia real)`);

console.log(`\n═══ EQUIVALENCIA CH2: ${ok} escenarios idénticos · ${fails} divergencias ═══`);
process.exit(fails ? 1 : 0);
