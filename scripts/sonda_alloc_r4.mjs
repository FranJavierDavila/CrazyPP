#!/usr/bin/env node
/* Sonda de allocations: compara 12 lotes × 500 update() con mixer vivo
 * (clips) vs sin mixer (procedural). Diagnóstico §7 del arnés. */
globalThis.__pp2DPlay = true;
globalThis.window = globalThis;
globalThis.document = {
  hidden: false, visibilityState: 'visible',
  addEventListener: () => {}, removeEventListener: () => {},
  getElementById: () => null,
  createElement: () => ({ style: {}, addEventListener() {}, appendChild() {}, setAttribute() {} }),
};
try { globalThis.navigator = { userAgent: 'node-probe', language: 'es' }; } catch (e) {}
globalThis.localStorage = { _m: new Map(), getItem(k) { return this._m.get(k) ?? null; }, setItem(k, v) { this._m.set(k, v); }, removeItem(k) { this._m.delete(k); }, clear() { this._m.clear(); } };
globalThis.Image = globalThis.Image || class { constructor() { this.style = {}; } setAttribute() {} addEventListener() {} removeEventListener() {} };
globalThis.self = globalThis.self || globalThis;
{
  const CBS = Symbol('cbs');
  const mkImg = () => ({ style: {}, crossOrigin: null, [CBS]: {},
    addEventListener(t, fn) { (this[CBS][t] = this[CBS][t] || []).push(fn); },
    removeEventListener() {},
    set src(v) { this._s = v; setTimeout(() => (this[CBS].load || []).forEach((f) => f()), 0); },
    get src() { return this._s; } });
  globalThis.document.createElementNS = (ns, tag) => (tag === 'img' ? mkImg() : globalThis.document.createElement(tag));
}
globalThis.addEventListener = globalThis.addEventListener || (() => {});
globalThis.removeEventListener = globalThis.removeEventListener || (() => {});

import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

async function cargaGlb(ruta) {
  const buf = readFileSync(ruta);
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  return await new Promise((res, rej) => new GLTFLoader().parse(ab, '', (g) => res(g), (e) => rej(e)));
}
const PUB = '/home/z/my-project/CrazyPP/CrazyPP/public/';
const AVIK = await import('/home/z/my-project/CrazyPP/src/game/modules/avatar_ik.js');

async function escenario(conClips) {
  const gltf = await cargaGlb(PUB + 'assets/avatares/basico.glb');
  gltf.scene.traverse((o) => { const org = o.userData?.name; if (org?.startsWith('mixamorig:')) o.name = org; });
  const sys = AVIK.createSkinnedAvatarSystem(THREE);
  const atado = sys.bindGlbAvatar(gltf.scene, AVIK.AVATAR_PRESETS.basico);
  if (conClips) for (const id of ['idle', 'golpe', 'reves', 'defensivo', 'saque']) {
    const g = await cargaGlb(PUB + 'assets/avatares/mocap/basico_' + ({ idle: 'idle', golpe: 'golpe_derechas', reves: 'bloqueo_reves', defensivo: 'bloqueo_derecha_defensivo', saque: 'saque_derecha_bajo' }[id]) + '.glb');
    atado.mocapAdjuntar(id, g);
  }
  const ctx = {
    tableCenterZ: -1.6, tableHalfLength: 1.37, tableHalfWidth: 0.7625,
    tableTopY: 0.76, sideSign: -1,
    targetHandWorld: new THREE.Vector3(-0.3, 1.02, -2.75),
    targetHandQuat: new THREE.Quaternion(),
    ballPosWorld: new THREE.Vector3(0, 1.25, -2.9),
    strokePhase: 'swing', strokeType: 'drive', isBackhand: false, tossLift: 0,
  };
  atado.mocapGolpear('golpe', 0.4, true);
  for (let i = 0; i < 60; i++) atado.update(1 / 60, ctx);
  let peor = 0;
  for (let lote = 0; lote < 12; lote++) {
    if (globalThis.gc) globalThis.gc();
    const base = process.memoryUsage().heapUsed;
    for (let i = 0; i < 500; i++) atado.update(1 / 60, ctx);
    if (globalThis.gc) globalThis.gc();
    const crece = (process.memoryUsage().heapUsed - base) / 1024;
    if (lote > 0 && crece > peor) peor = crece;
  }
  return peor;
}
console.log('con clips (mixer):', await escenario(true), 'KB/lote');
console.log('sin clips (proc): ', await escenario(false), 'KB/lote');

/* anexo: retención de 200 triggers (patrón §7b del arnés) */
async function triggers() {
  const gltf = await cargaGlb(PUB + 'assets/avatares/basico.glb');
  gltf.scene.traverse((o) => { const org = o.userData?.name; if (org?.startsWith('mixamorig:')) o.name = org; });
  const sys = AVIK.createSkinnedAvatarSystem(THREE);
  const atado = sys.bindGlbAvatar(gltf.scene, AVIK.AVATAR_PRESETS.basico);
  for (const id of ['idle', 'golpe', 'reves', 'defensivo', 'saque']) {
    const g = await cargaGlb(PUB + 'assets/avatares/mocap/basico_' + ({ idle: 'idle', golpe: 'golpe_derechas', reves: 'bloqueo_reves', defensivo: 'bloqueo_derecha_defensivo', saque: 'saque_derecha_bajo' }[id]) + '.glb');
    atado.mocapAdjuntar(id, g);
  }
  const ctx = {
    tableCenterZ: -1.6, tableHalfLength: 1.37, tableHalfWidth: 0.7625,
    tableTopY: 0.76, sideSign: -1,
    targetHandWorld: new THREE.Vector3(-0.3, 1.02, -2.75),
    targetHandQuat: new THREE.Quaternion(),
    ballPosWorld: new THREE.Vector3(0, 1.25, -2.9),
    strokePhase: 'swing', strokeType: 'drive', isBackhand: false, tossLift: 0,
  };
  atado.mocapGolpear('golpe', 0.4, true);
  for (let i = 0; i < 60; i++) atado.update(1 / 60, ctx);
  let mejor = Infinity;
  for (let ronda = 0; ronda < 2; ronda++) {
    if (globalThis.gc) globalThis.gc();
    const base = process.memoryUsage().heapUsed;
    for (let g = 0; g < 200; g++) {
      atado.mocapGolpear(['golpe', 'reves', 'defensivo'][g % 3], 0.35, true);
      for (let i = 0; i < 8; i++) atado.update(1 / 60, ctx);
      if (g % 3 === 0) atado.mocapAIdle();
    }
    if (globalThis.gc) globalThis.gc();
    const c = (process.memoryUsage().heapUsed - base) / 1048576;
    if (c < mejor) mejor = c;
  }
  return mejor;
}
console.log('200 triggers (mejor de 2):', await triggers(), 'MB');
