#!/usr/bin/env node
/* Diagnóstico del pin procedural (8c): por qué la muñeca queda a 13 cm */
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
const gltf = await cargaGlb(PUB + 'assets/avatares/basico.glb');
gltf.scene.traverse((o) => { const org = o.userData?.name; if (org?.startsWith('mixamorig:')) o.name = org; });
const sys = AVIK.createSkinnedAvatarSystem(THREE);
const atado = sys.bindGlbAvatar(gltf.scene, AVIK.AVATAR_PRESETS.basico);

function ctxMin() {
  return {
    tableCenterZ: 0, tableHalfLength: 1.37, tableHalfWidth: 1.525 * 0.5,
    tableTopY: 0.76, sideSign: -1, hmdHeightM: 1.80,
    targetHandWorld: new THREE.Vector3(0.3, 0.95, -1.75),
    targetHandQuat: new THREE.Quaternion(),
    paddleHandleToBladeDirW: new THREE.Vector3(0, 1, 0),
    paddleForehandNormalW: new THREE.Vector3(0, 0, 1),
    paddleBladeCenterW: new THREE.Vector3(),
    paddleCanonQuatW: new THREE.Quaternion(),
    paddleGripCanonW: new THREE.Vector3(),
    ballPosWorld: new THREE.Vector3(0.25, 1.0, -1.7),
    strokePhase: 'idle', strokeType: 'drive', isBackhand: false, tossLift: 0,
    shotSpeedMs: 5, serveStage: 'none',
    serveSpotW: new THREE.Vector3(0.2, 0.9, -2.0),
    playerHeadWorld: new THREE.Vector3(0, 1.6, 1.8),
    gazeHmdK: 0, offHandMood: '', moodRestante: 0,
    prevScoreP: 0, prevScoreA: 0,
  };
}
const ctx = ctxMin();
ctx.strokePhase = 'swing';
const OBJ = new THREE.Vector3();
const dt = 1 / 60;
for (let i = 0; i < 60; i++) {
  atado.getChains().dom.shoulder.getWorldPosition(OBJ);
  OBJ.x -= 0.05; OBJ.y -= 0.22; OBJ.z += 0.30;
  ctx.targetHandWorld.copy(OBJ);
  atado.update(dt, ctx);
}
const OBJF = OBJ.clone();
console.log('OBJF =', OBJF.toArray().map((v) => v.toFixed(3)).join(', '));
const pW = new THREE.Vector3();
let peor = 0;
for (let i = 0; i < 60; i++) {
  ctx.targetHandWorld.copy(OBJF);
  atado.update(dt, ctx);
  atado.getChains().dom.hand.getWorldPosition(pW);
  const d = pW.distanceTo(OBJF);
  if (d > peor) peor = d;
  if (i < 6 || i % 20 === 0) {
    const sh = new THREE.Vector3();
    atado.getChains().dom.shoulder.getWorldPosition(sh);
    console.log(`f${i}: dist=${(d * 100).toFixed(2)}cm wrist=(${pW.x.toFixed(3)},${pW.y.toFixed(3)},${pW.z.toFixed(3)}) sh=(${sh.x.toFixed(3)},${sh.y.toFixed(3)},${sh.z.toFixed(3)}) root=(${atado.root.position.x.toFixed(3)},${atado.root.position.y.toFixed(3)},${atado.root.position.z.toFixed(3)})`);
  }
}
console.log('peor:', (peor * 100).toFixed(2), 'cm');
