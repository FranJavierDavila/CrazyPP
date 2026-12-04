#!/usr/bin/env node
/* per-finger sweep: para cada dedo (Middle/Ring/Pinky) barrer su mult y
 * medir joint2-al-eje · punta-al-eje · punta-al-ancla — elegir el mult
 * que pegue la falange al eje del túnel (assert < 28 mm) con la punta
 * envolviendo la madera. REST PRISTINO (antes del bind). */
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

const GLB_AVAT = fileURLToPath(new URL('../public/assets/avatares/basico.glb', import.meta.url));
const AVIK = await import(fileURLToPath(new URL('../src/game/modules/avatar_ik.js', import.meta.url)));
const buf = readFileSync(GLB_AVAT);
const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
const escAv = await new Promise((res, rej) =>
  new GLTFLoader().parse(ab, '', (g) => res(g.scene), rej));
escAv.traverse((o) => {
  const org = o.userData && o.userData.name;
  if (typeof org === 'string' && org.indexOf('mixamorig:') === 0) o.name = org;
});
const restPristino = {};
escAv.traverse((o) => { if (o.isBone) restPristino[o.name] = o.quaternion.clone(); });
const atado = AVIK.createSkinnedAvatarSystem(THREE).bindGlbAvatar(escAv, { ...AVIK.AVATAR_PRESETS.basico });
const dbg = atado.getDebugState();
const ejes = dbg.socket.ejesFlexion;
const S = dbg.socket.escala;
const sk = dbg.socket;
const _qD = new THREE.Quaternion();
const EJE_X = new THREE.Vector3(1, 0, 0), EJE_Z = new THREE.Vector3(0, 0, 1);
const BASE = { Middle: [1.15, 1.35, 0.85], Ring: [1.15, 1.35, 0.85], Pinky: [1.15, 1.35, 0.85] };

function aplicaDedo(dedo, mult) {
  for (let j = 1; j <= 3; j++) {
    const b = atado.bones[`mixamorig:RightHand${dedo}${j}`];
    if (!b) continue;
    const ej = ejes && ejes[dedo] ? ejes[dedo][j - 1] : null;
    _qD.setFromAxisAngle(ej && ej.ax === 1 ? EJE_Z : EJE_X,
      BASE[dedo][j - 1] * mult * (ej ? ej.sg : 1));
    b.quaternion.copy(restPristino[b.name]).multiply(_qD);
  }
}
function mideDedo(dedo) {
  atado.root.updateMatrixWorld(true);
  const bHand = atado.bones['mixamorig:RightHand'];
  bHand.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(bHand.matrixWorld).invert();
  const loc = (b) => new THREE.Vector3().setFromMatrixPosition(b.matrixWorld).applyMatrix4(inv);
  const gs = new THREE.Vector3(...sk.posLocal);
  const dirT = new THREE.Vector3(...sk.dirTunel).normalize();
  const out = {};
  for (const j of [2, 3, 4]) {
    const b = atado.bones[`mixamorig:RightHand${dedo}${j}`];
    if (!b) continue;
    const w = loc(b).sub(gs);
    const perp = w.clone().addScaledVector(dirT, -w.dot(dirT));
    out['j' + j + 'eje'] = (perp.length() * S * 1000).toFixed(1);
    out['j' + j + 'ancla'] = (loc(b).distanceTo(gs) * S * 1000).toFixed(1);
  }
  return out;
}
console.log('per-finger sweep (rest pristino; los DEMÁS dedos a mult 1.15):');
for (const dedo of ['Middle', 'Ring', 'Pinky']) {
  console.log(`— ${dedo} —`);
  for (const mult of [0.75, 0.9, 1.0, 1.1, 1.15, 1.25, 1.4]) {
    // restaurar TODOS los dedos a 1.15 y aplicar sólo este
    for (const d2 of ['Middle', 'Ring', 'Pinky']) aplicaDedo(d2, d2 === dedo ? mult : 1.15);
    const m = mideDedo(dedo);
    console.log(`  mult ${mult.toFixed(2)} → j2eje ${m.j2eje} · j3eje ${m.j3eje} · j4eje ${m.j4eje} · j4ancla ${m.j4ancla} mm`);
  }
}
console.log('FIN');
