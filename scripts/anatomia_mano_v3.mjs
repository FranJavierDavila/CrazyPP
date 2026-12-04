#!/usr/bin/env node
/* AVT2 · anatomía de la mano derecha en BIND (root/world) para calibrar
 * el túnel de agarre pLowerGrip/pWeb de la 4.ª revisión. */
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
const atado = AVIK.createSkinnedAvatarSystem(THREE).bindGlbAvatar(escAv, { ...AVIK.AVATAR_PRESETS.basico });
atado.root.updateMatrixWorld(true);
const bHand = atado.bones['mixamorig:RightHand'];
const localDe = (b) => {
  const p = new THREE.Vector3();
  b.getWorldPosition(p);
  const l = bHand.worldToLocal(p.clone());
  const w = p.clone();
  const r = w.clone();
  atado.root.worldToLocal(r);
  return { l, w, r };
};
const NOMBRES = [
  'RightHand', 'RightHandIndex1', 'RightHandIndex2', 'RightHandIndex3', 'RightHandIndex4',
  'RightHandMiddle1', 'RightHandMiddle2', 'RightHandMiddle3',
  'RightHandRing1', 'RightHandRing2',
  'RightHandPinky1', 'RightHandPinky2', 'RightHandPinky3',
  'RightHandThumb1', 'RightHandThumb2', 'RightHandThumb3',
  'RightForeArm', 'RightArm',
];
console.log('— MANO DERECHA en bind (root-local: avatar mira +Z · RightArm en −X) —');
const P = {};
for (const n of NOMBRES) {
  const b = atado.bones['mixamorig:' + n];
  if (!b) { console.log('  FALTA', n); continue; }
  P[n] = localDe(b);
  const r = P[n].r;
  console.log(`  ${n.padEnd(20)} root (${r.x.toFixed(4)}, ${r.y.toFixed(4)}, ${r.z.toFixed(4)})  hand-local (${P[n].l.x.toFixed(4)}, ${P[n].l.y.toFixed(4)}, ${P[n].l.z.toFixed(4)})`);
}
/* interpretación anatómica en root-local */
const d = (a, b2) => new THREE.Vector3().subVectors(P[b2].r, P[a].r);
const eFingerW = d('RightHand', 'RightHandMiddle1').normalize();
const eRadW = d('RightHandPinky1', 'RightHandIndex1').normalize();
console.log('\n— interpretación —');
console.log(`  Hand→Middle1 (eje palma, root): (${eFingerW.x.toFixed(3)}, ${eFingerW.y.toFixed(3)}, ${eFingerW.z.toFixed(3)}) — dedos ${eFingerW.y < 0 ? 'ABAJO' : 'ARRIBA'}`);
console.log(`  Pinky1→Index1 (ulnar→radial, root): (${eRadW.x.toFixed(3)}, ${eRadW.y.toFixed(3)}, ${eRadW.z.toFixed(3)})`);
const idxMenosPinky = d('RightHandPinky1', 'RightHandIndex1');
console.log(`  Index1−Pinky1 root: (${idxMenosPinky.x.toFixed(4)}, ${idxMenosPinky.y.toFixed(4)}, ${idxMenosPinky.z.toFixed(4)}) — índice está a ${idxMenosPinky.x < 0 ? '−X' : '+X'} del meñique`);
const thumbV = d('RightHandIndex1', 'RightHandThumb2');
console.log(`  Thumb2−Index1 root: (${thumbV.x.toFixed(4)}, ${thumbV.y.toFixed(4)}, ${thumbV.z.toFixed(4)}) — pulgar al lado del índice`);
/* palma: ¿a dónde mira? cross(eFinger, eRadial) con test del pulgar */
const ePalmW = new THREE.Vector3().crossVectors(eFingerW, eRadW).normalize();
const tDir = d('RightHandMiddle1', 'RightHandThumb2').normalize();
if (ePalmW.dot(tDir) < 0) ePalmW.negate();
console.log(`  ePalm (interior de la palma, root): (${ePalmW.x.toFixed(3)}, ${ePalmW.y.toFixed(3)}, ${ePalmW.z.toFixed(3)}) — palma mira a ${Math.abs(ePalmW.x) > Math.abs(ePalmW.z) ? (ePalmW.x > 0 ? '+X (cuerpo)' : '−X (fuera)') : (ePalmW.z > 0 ? '+Z (mesa)' : '−Z (atrás)')}`);
/* túnel medido en root: pLowerGrip/pWeb */
const S = atado.root.children.find((c) => c.name === 'pp_avatar_model_holder').scale.x;
const toRoot = (l) => {
  const v = l.clone();
  bHand.localToWorld(v);
  atado.root.worldToLocal(v);
  return v;
};
const pLowerL = new THREE.Vector3().addVectors(P['RightHandPinky1'].l, P['RightHandRing2'].l).multiplyScalar(0.5);
const pWebL = new THREE.Vector3().addVectors(P['RightHandIndex1'].l, P['RightHandThumb2'].l).multiplyScalar(0.5);
console.log(`  pLowerGrip root: (${toRoot(pLowerL).x.toFixed(4)}, ${toRoot(pLowerL).y.toFixed(4)}, ${toRoot(pLowerL).z.toFixed(4)})`);
console.log(`  pWeb root:       (${toRoot(pWebL).x.toFixed(4)}, ${toRoot(pWebL).y.toFixed(4)}, ${toRoot(pWebL).z.toFixed(4)})`);
const tunnelW = new THREE.Vector3().subVectors(toRoot(pWebL), toRoot(pLowerL)).normalize();
console.log(`  túnel pLower→pWeb root: (${tunnelW.x.toFixed(3)}, ${tunnelW.y.toFixed(3)}, ${tunnelW.z.toFixed(3)}) — hacia ${tunnelW.x > 0 ? '+X' : '−X'}${tunnelW.y > 0.3 ? '+ARRIBA' : tunnelW.y < -0.3 ? ' ABAJO' : ''}`);
/* añadir offsets ePalm y re-medir */
const eFingerL = new THREE.Vector3().copy(P['RightHandMiddle1'].l).normalize();
const eRadialL = new THREE.Vector3().subVectors(P['RightHandIndex1'].l, P['RightHandPinky1'].l).normalize();
const ePalmL = new THREE.Vector3().crossVectors(eFingerL, eRadialL).normalize();
const tL = new THREE.Vector3().subVectors(P['RightHandThumb2'].l, P['RightHandMiddle1'].l);
if (ePalmL.dot(tL) < 0) ePalmL.negate();
eRadialL.crossVectors(ePalmL, eFingerL).normalize();
console.log(`  ePalm hand-local: (${ePalmL.x.toFixed(3)}, ${ePalmL.y.toFixed(3)}, ${ePalmL.z.toFixed(3)})`);
const pLowerGripL = pLowerL.clone().addScaledVector(ePalmL, 0.014 / S);
const pWebGripL = pWebL.clone().addScaledVector(ePalmL, 0.012 / S);
const dirL = new THREE.Vector3().subVectors(pWebGripL, pLowerGripL).normalize();
const dirRoot = toRoot(pWebGripL).sub(toRoot(pLowerGripL)).normalize();
console.log(`  handleDirL root (con offsets piel): (${dirRoot.x.toFixed(3)}, ${dirRoot.y.toFixed(3)}, ${dirRoot.z.toFixed(3)})`);
console.log(`  ¿el túnel sale hacia el índice/pulgar (radial) o hacia el meñique (ulnar)?`);
console.log(`    dot(túnel, ulnar→radial root) = ${tunnelW.dot(eRadW).toFixed(3)} (positivo = hacia el índice ✓)`);
console.log(`    dot(túnel, eje palma root)    = ${tunnelW.dot(eFingerW).toFixed(3)} (positivo = hacia los dedos ✓)`);
console.log('\nFIN');
