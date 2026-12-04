#!/usr/bin/env node
/* EXPERIMENTO · signo de la goma del socket (fh = ±ePalm): demanda
 * anatómica y fidelidad del socket en poses representativas del juego */
globalThis.window = globalThis;
globalThis.document = {
  hidden: false, visibilityState: 'visible',
  addEventListener: () => {}, removeEventListener: () => {},
  getElementById: () => null,
  createElement: (tag) => {
    if (tag === 'canvas') {
      const ctx = new Proxy({}, { get: () => () => {}, set: () => true });
      return { width: 0, height: 0, getContext: () => ctx, style: {} };
    }
    return { style: {}, addEventListener() {}, appendChild() {}, setAttribute() {} };
  },
};
try { globalThis.navigator = { userAgent: 'node-avt2', language: 'es' }; } catch (e) { /* */ }
globalThis.localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {}, clear: () => {} };
globalThis.Image = globalThis.Image || class { constructor() { this.style = {}; }
  setAttribute() {} addEventListener() {} removeEventListener() {} };
globalThis.self = globalThis.self || globalThis;
{
  const CBS = Symbol('ppImgCbs');
  const mkImg = () => ({
    style: {}, crossOrigin: null, [CBS]: {},
    addEventListener(t, fn) { (this[CBS][t] = this[CBS][t] || []).push(fn); },
    removeEventListener(t, fn) { const a = this[CBS][t]; if (a) { const i = a.indexOf(fn); if (i >= 0) a.splice(i, 1); } },
    set src(v) { this._ppSrc = v; const a = this[CBS].load || []; setTimeout(() => a.forEach((f) => f()), 0); },
    get src() { return this._ppSrc; },
  });
  globalThis.document.createElementNS = (ns, tag) => (tag === 'img' ? mkImg()
    : globalThis.document.createElement(tag));
}
globalThis.addEventListener = globalThis.addEventListener || (() => {});
globalThis.removeEventListener = globalThis.removeEventListener || (() => {});
globalThis.requestAnimationFrame = globalThis.requestAnimationFrame || ((fn) => setTimeout(() => fn(Date.now()), 16));
globalThis.__pp2DPlay = true;

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const FLIP = process.argv.includes('--flip');
if (FLIP) globalThis.__PP_FH_FLIP = true;

const GLB = fileURLToPath(new URL('../public/assets/avatares/basico.glb', import.meta.url));
const AVIK = await import(fileURLToPath(new URL('../src/game/modules/avatar_ik.js', import.meta.url)));
const buf = readFileSync(GLB);
const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
const esc = await new Promise((res, rej) =>
  new GLTFLoader().parse(ab, '', (g) => res(g.scene), rej));
esc.traverse((o) => {
  const org = o.userData && o.userData.name;
  if (typeof org === 'string' && org.indexOf('mixamorig:') === 0) o.name = org;
});
const atado = AVIK.createSkinnedAvatarSystem(THREE).bindGlbAvatar(esc, { ...AVIK.AVATAR_PRESETS.basico });

/* poses de pala representativas (dir_p, fh_p) — el eje mango→hoja y la
 * normal de la goma de derecha, como el bladePose r90 del juego */
const POSES = [
  ['guardia (dirY .85)', new THREE.Vector3(0.18, 0.85, 0.49), new THREE.Vector3(0, 0, 1)],
  ['react horiz (dirY .23)', new THREE.Vector3(0.9, 0.22, 0.0).normalize(), new THREE.Vector3(0, 0, 1)],
  ['strike f.drive (dirY .32)', new THREE.Vector3(-0.42, 0.25, 0.87).normalize(), new THREE.Vector3(0, 0.35, 1).normalize()],
  ['strike revés (dirY .30)', new THREE.Vector3(0.45, 0.28, -0.85).normalize(), new THREE.Vector3(0, 0.3, -1).normalize()],
  ['vertical (dirY 1)', new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)],
];
const GRIPS = [
  ['centro', new THREE.Vector3(0, 1.15, -3.40)],
  ['derecha', new THREE.Vector3(-0.55, 1.15, -3.38)],
  ['revés', new THREE.Vector3(0.55, 1.16, -3.42)],
];
const baseCtx = {
  tableCenterZ: -1.6, tableHalfLength: 1.37, tableHalfWidth: 0.7625,
  tableTopY: 0.76, sideSign: -1,
  targetHandQuat: new THREE.Quaternion(),
  paddleBladeCenterW: new THREE.Vector3(),
  ballPosWorld: new THREE.Vector3(0, 1.3, -2.7),
  strokePhase: 'swing', strokeType: 'drive', isBackhand: false, tossLift: 0,
  shotSpeedMs: 9,
};
const setFromAxis = (dirP, fhP) => {
  const side = new THREE.Vector3().crossVectors(dirP, fhP).normalize();
  const fh = new THREE.Vector3().crossVectors(side, dirP).normalize();
  const m = new THREE.Matrix4().makeBasis(side, dirP, fh);
  return new THREE.Quaternion().setFromRotationMatrix(m);
};
console.log(`— signo de la goma del socket: fh = ${FLIP ? '−ePalm (flip)' : '+ePalm (natural)'} —`);
console.log('pose | agarre | I | socket↔grip mm | déficit ° | aplicado tw/fl/dv');
let peor = 0;
for (const [nP, dirP, fhP] of POSES) {
  for (const [nG, grip] of GRIPS) {
    // asentar: 90 frames swing con esta pose
    const ctx = { ...baseCtx, targetHandWorld: grip.clone(),
      paddleHandleToBladeDirW: dirP.clone(), paddleForehandNormalW: fhP.clone() };
    for (let f = 0; f < 90; f++) atado.update(1 / 60, ctx);
    const pose = atado.getUltimaPose();
    const d = pose.socketW.distanceTo(ctx.targetHandWorld) * 1000;
    peor = Math.max(peor, d);
    console.log(`${nP} | ${nG} | ${pose.intensidad} | ${d.toFixed(1)} | ${pose.deficitMaxDeg} | ${pose.aplicadoDeg.tw}/${pose.aplicadoDeg.fl}/${pose.aplicadoDeg.dv}`);
  }
}
console.log(`PEOR fidelidad: ${peor.toFixed(1)} mm`);
console.log('FIN EXPERIMENTO');
