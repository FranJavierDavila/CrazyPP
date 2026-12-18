#!/usr/bin/env node
/* PROBE FIS7 · valida los 5 escenarios nuevos ANTES de sellar el golden:
 *  · la cinta realmente PATEA con el signo físico (topspin adelante, backspin freno)
 *  · el cruce cae en la BANDA (rama cinta: vz mantiene signo) y no en la tela
 *  · la matadora amplitud: salida topspin > plana > backspin con e ±15 % saturado */
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { CH2_TUNE } from '../../src/game/modules/physics_engine.js';
if (typeof process !== 'undefined' && process.env && process.env.CH2_ON === '1') CH2_TUNE.enabled = 1;

globalThis.window = globalThis.window || globalThis;
let _seed = 0x9e3779b9;
Math.random = () => {
  _seed |= 0; _seed = (_seed + 0x6d2b79f5) | 0;
  let t = Math.imul(_seed ^ (_seed >>> 15), 1 | _seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ (t >>> 14) >>> 0;
  return t / 4294967296;
};

const { c05, c04, DIMS } = await (async () => {
  const m5 = await import(fileURLToPath(new URL('./c05_ch2.mjs', import.meta.url)));
  const m4 = await import(fileURLToPath(new URL('./c04_ch2.mjs', import.meta.url)));
  const m2 = await import(fileURLToPath(new URL('../../src/game/core/c02_cfg_escena.js', import.meta.url)));
  return { c05: m5, c04: m4, DIMS: m2.DIMS };
})();

let fails = 0;
const chk = (c, l) => { console.log((c ? '  ✓ ' : '  ✗ FALLO: ') + l); if (!c) fails++; };

/* --- cinta: tiro con vy pre-damping capturado en el frame del evento ---- */
function tiroCinta(wx) {
  const C = DIMS.tableCenterZ;
  const b = { pos: new THREE.Vector3(0, 0.9434, C - 0.04), vel: new THREE.Vector3(0, -1.5, 3.0),
    spin: new THREE.Vector3(wx, 0, 0), __ppRestIdx: -1 };
  const ev = [];
  let netEv = null, post = null;
  for (let f = 0; f < 30; f++) {
    c05.stepPhysics(1 / 60, b, [], ev);
    if (ev.length && !netEv) {
      netEv = ev.find(e => e.type === 'net') || null;
      post = { vz: b.vel.z, vy: b.vel.y, wx: b.spin.x, z: b.pos.z };
    }
    ev.length = 0;
  }
  return { netEv, post, fin: { z: b.pos.z, vz: b.vel.z } };
}

console.log('\n— FIS7 · patada de cinta');
const ts = tiroCinta(120), bs = tiroCinta(-120), pl = tiroCinta(0);
for (const [n, r] of [['topspin', ts], ['backspin', bs], ['plana', pl]]) {
  chk(!!r.netEv, `${n}: evento 'net' emitido (la bola toca la red)`);
  if (r.post) chk(r.post.vz > 0, `${n}: mantiene vz>0 tras el roce → rama CINTA (no tela): vz=${r.post.vz.toFixed(3)}`);
}
if (ts.post && bs.post && pl.post) {
  chk(ts.post.vz > pl.post.vz + 0.1, `topspin PROPULSA: vz ${ts.post.vz.toFixed(3)} > plana ${pl.post.vz.toFixed(3)} (patada +${(ts.post.vz - pl.post.vz).toFixed(3)} m/s)`);
  chk(bs.post.vz < pl.post.vz - 0.1, `backspin AHOGA: vz ${bs.post.vz.toFixed(3)} < plana ${pl.post.vz.toFixed(3)} (freno ${(bs.post.vz - pl.post.vz).toFixed(3)} m/s)`);
  chk(ts.post.wx < 60, `giro comido por la cinta: ωx topspin 120 → ${ts.post.wx.toFixed(1)} (frotado ×0,5 + acoplo Δω)`);
}

/* --- matadora: misma pala/golpe, cambia SOLO ωx entrante ---------------- */
function golpeMat(wx) {
  const C = DIMS.tableCenterZ;
  const b = { pos: new THREE.Vector3(0, 0.9, C + 0.45), vel: new THREE.Vector3(0, 0, 2.2),
    spin: new THREE.Vector3(wx, 0, 0), __ppRestIdx: -1 };
  const p = c04.createPaddleSim('player', 0);
  p.pos.set(0, 0.9, C + 0.72); p.prev.copy(p.pos);
  p.active = true; p.serveFlight = false; p.intercambio = false; p.extraReach = 0;
  const ev = [];
  let evPad = null, vSal = null;
  for (let f = 0; f < 20; f++) {
    c05.stepPhysics(1 / 60, b, [p], ev);
    if (ev.length && !evPad) {
      const e = ev.find(x => x.type === 'paddle');
      if (e) { evPad = e; vSal = b.vel.length(); }
    }
    ev.length = 0;
  }
  return { evPad, vSal };
}

console.log('\n— FIS7 · goma matadora (restitución por giro entrante)');
const mTS = golpeMat(120), mBS = golpeMat(-120), mPL = golpeMat(0);
for (const [n, r] of [['topspin', mTS], ['backspin', mBS], ['plana', mPL]]) {
  chk(!!r.evPad, `${n}: golpe de pala registrado`);
}
if (mTS.vSal && mBS.vSal && mPL.vSal) {
  chk(mTS.vSal > mPL.vSal * 1.05, `topspin CATAPULTA: salida ${mTS.vSal.toFixed(3)} > plana ${mPL.vSal.toFixed(3)} (+${((mTS.vSal / mPL.vSal - 1) * 100).toFixed(1)} %)`);
  chk(mBS.vSal < mPL.vSal * 0.95, `backspin AHOGA: salida ${mBS.vSal.toFixed(3)} < plana ${mPL.vSal.toFixed(3)} (${((mBS.vSal / mPL.vSal - 1) * 100).toFixed(1)} %)`);
  const asim = Math.abs((mTS.vSal - mPL.vSal) + (mBS.vSal - mPL.vSal));
  chk(asim < 0.05, `simetría ±kMat: |Δtopspin + Δbackspin| = ${asim.toFixed(4)} < 0.05`);
}

console.log(fails ? `\nPROBE FIS7: ${fails} FALLOS` : '\nPROBE FIS7: TODO OK');
process.exit(fails ? 1 : 0);
