#!/usr/bin/env node
/* AVT2 · ORDEN 1 (4.ª revisión) · AFINADO de Index/Thumb para PREGAR LAS
 * GOMAS: barrido de ángulos candidatos midiendo los asserts de contacto
 * (I2/I3 al plano de la cara < 22 mm · I3 a bladeCenter < 95 mm · T3 al
 * lado +fh · túnel con dots correctos). */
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

const GLB_PALA = fileURLToPath(new URL('../public/assets/pala/pala.glb', import.meta.url));
const GLB_AVAT = fileURLToPath(new URL('../public/assets/avatares/basico.glb', import.meta.url));
const C01 = await import(fileURLToPath(new URL('../src/game/core/c01_modelos_3d.js', import.meta.url)));
const AVIK = await import(fileURLToPath(new URL('../src/game/modules/avatar_ik.js', import.meta.url)));
const { calibratePaddleGeom, makePaddleVisual } = C01;

const parse = async (fich) => {
  const buf = readFileSync(fich);
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  return new Promise((res, rej) => new GLTFLoader().parse(ab, '', (g) => res(g.scene), rej));
};
/* ── pala: neck/butt/gripMid/fh (frame clon) ── */
const escPala = await parse(GLB_PALA);
calibratePaddleGeom(escPala);
const G = (typeof window !== 'undefined' && window.__PP_PADDLE_GEOM) || null;
const distBlade = G ? Math.hypot(G.bladeOffX, G.bladeOffY, G.bladeOffZ) : 0.130299;
const pala = makePaddleVisual(escPala, 'center');
pala.updateMatrixWorld(true);
const inv = new THREE.Matrix4().copy(pala.matrixWorld).invert();
const mRel = new THREE.Matrix4();
const v = new THREE.Vector3();
let butt = new THREE.Vector3(0, -0.18, 0), neck = new THREE.Vector3(0, -0.06, 0);
let buttY = Infinity, neckY = -Infinity;
const meshesMango = [];
pala.traverse((o) => {
  if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
  const mats = Array.isArray(o.material) ? o.material : [o.material];
  let nomMango = false, bboxMaxY = -Infinity;
  mRel.multiplyMatrices(inv, o.matrixWorld);
  const pos = o.geometry.attributes.position;
  for (let i = 0; i < pos.count; i += Math.max(1, Math.floor(pos.count / 2000))) {
    v.fromBufferAttribute(pos, i).applyMatrix4(mRel);
    if (v.y > bboxMaxY) bboxMaxY = v.y;
  }
  for (const m of mats) if (m && m.name && /handle|paddle|wood|mango|grip|asta/i.test(m.name)) nomMango = true;
  if (nomMango || bboxMaxY < 0) meshesMango.push(o);
});
for (const o of meshesMango) {
  mRel.multiplyMatrices(inv, o.matrixWorld);
  const pos = o.geometry.attributes.position;
  for (let i = 0; i < pos.count; i += Math.max(1, Math.floor(pos.count / 3000))) {
    v.fromBufferAttribute(pos, i).applyMatrix4(mRel);
    if (v.y < buttY) { buttY = v.y; butt.copy(v); }
    if (v.y > neckY) { neckY = v.y; neck.copy(v); }
  }
}
const neckLen = neck.length();
console.log(`pala: distBlade ${(distBlade * 1000).toFixed(1)} mm · neckLen ${(neckLen * 1000).toFixed(1)} mm · d1 = ${((distBlade - neckLen) * 1000).toFixed(1)} mm`);

/* ── avatar + pose de dedos candidata ── */
const escAv = await parse(GLB_AVAT);
escAv.traverse((o) => {
  const org = o.userData && o.userData.name;
  if (typeof org === 'string' && org.indexOf('mixamorig:') === 0) o.name = org;
});
/* REST PRISTINO: capturar ANTES de bind (el módulo aplica la pose al bindear) */
const restPristino = {};
escAv.traverse((o) => { if (o.isBone) restPristino[o.name] = o.quaternion.clone(); });
const sys = AVIK.createSkinnedAvatarSystem(THREE);
const atado = sys.bindGlbAvatar(escAv, { ...AVIK.AVATAR_PRESETS.basico });
const dbg0 = atado.getDebugState();
const ejes = dbg0.socket.ejesFlexion.Right || dbg0.socket.ejesFlexion;
const S = atado.root.children.find((c) => c.name === 'pp_avatar_model_holder').scale.x;
const bHand = atado.bones['mixamorig:RightHand'];
const restQ = restPristino;   // REST PRISTINO (antes del bind)
const _qD = new THREE.Quaternion();
const EJE_X = new THREE.Vector3(1, 0, 0), EJE_Z = new THREE.Vector3(0, 0, 1);

function aplicaDedo(dedo, ang) {
  for (let j = 1; j <= 3; j++) {
    const b = atado.bones[`mixamorig:RightHand${dedo}${j}`];
    if (!b || !restQ[b.name]) continue;
    const ej = ejes && ejes[dedo] ? ejes[dedo][j - 1] : null;
    _qD.setFromAxisAngle(ej && ej.ax === 1 ? EJE_Z : EJE_X, ang[j - 1] * (ej ? ej.sg : 1));
    b.quaternion.copy(restQ[b.name]).multiply(_qD);
  }
}
function aplicaDedoL(dedo, ang) {
  for (let j = 1; j <= 3; j++) {
    const b = atado.bones[`mixamorig:LeftHand${dedo}${j}`];
    if (!b || !restQ[b.name]) continue;
    const ej = ejes && ejes[dedo] ? ejes[dedo][j - 1] : null;
    _qD.setFromAxisAngle(ej && ej.ax === 1 ? EJE_Z : EJE_X, ang[j - 1] * (ej ? ej.sg : -1));
    b.quaternion.copy(restQ[b.name]).multiply(_qD);
  }
}

function mide(idxAng, thmAng, multMRP) {
  /* restaura la pose completa de dedos: M/R/P 1.15/1.35/0.85 × mult + candidatos */
  for (const [dedo, ang] of [['Middle', [1.15 * multMRP, 1.35 * multMRP, 0.85 * multMRP]],
    ['Ring', [1.15 * multMRP, 1.35 * multMRP, 0.85 * multMRP]],
    ['Pinky', [1.15 * multMRP, 1.35 * multMRP, 0.85 * multMRP]],
    ['Index', idxAng], ['Thumb', thmAng]]) {
    aplicaDedo(dedo, ang);
    aplicaDedoL(dedo, [0.28, 0.38, 0.25].includes(ang[0]) ? ang : [0.28, 0.38, 0.25]);
  }
  atado.root.updateMatrixWorld(true);
  const localDe = (b) => {
    const p = new THREE.Vector3();
    b.getWorldPosition(p);
    return bHand.worldToLocal(p);
  };
  const P = {};
  for (const [k, n] of Object.entries({
    I1: 'RightHandIndex1', I2: 'RightHandIndex2', I3: 'RightHandIndex3', I4: 'RightHandIndex4',
    M1: 'RightHandMiddle1', M2: 'RightHandMiddle2',
    R1: 'RightHandRing1', R2: 'RightHandRing2',
    P1: 'RightHandPinky1', P2: 'RightHandPinky2',
    T2: 'RightHandThumb2', T3: 'RightHandThumb3',
  })) P[k] = localDe(atado.bones['mixamorig:' + n]);
  const eFinger = new THREE.Vector3().copy(P.M1).normalize();
  const eRadial = new THREE.Vector3().subVectors(P.I1, P.P1).normalize();
  const ePalm = new THREE.Vector3().crossVectors(eFinger, eRadial).normalize();
  if (ePalm.dot(new THREE.Vector3().subVectors(P.T2, P.M1)) < 0) ePalm.negate();
  eRadial.crossVectors(ePalm, eFinger).normalize();
  const pLowerGrip = new THREE.Vector3().addVectors(P.P1, P.R2).multiplyScalar(0.5).addScaledVector(ePalm, 0.014 / S);
  const pWeb = new THREE.Vector3().addVectors(P.I1, P.T2).multiplyScalar(0.5).addScaledVector(ePalm, 0.012 / S);
  const dir = new THREE.Vector3().subVectors(pWeb, pLowerGrip);
  const tunLen = dir.length() * S;
  dir.normalize();
  const d1Local = (distBlade - neckLen) / S;
  const socketOr = new THREE.Vector3().copy(pWeb).addScaledVector(dir, -d1Local);
  const bladeC = new THREE.Vector3().copy(socketOr).addScaledVector(dir, distBlade / S);
  const fh = new THREE.Vector3().copy(ePalm).addScaledVector(dir, -ePalm.dot(dir)).normalize();
  const distSeg = (p, a, b2) => {
    const ab = new THREE.Vector3().subVectors(b2, a);
    const t = THREE.MathUtils.clamp(new THREE.Vector3().subVectors(p, a).dot(ab) / Math.max(1e-9, ab.lengthSq()), 0, 1);
    return new THREE.Vector3().copy(a).addScaledVector(ab, t).distanceTo(p) * S;
  };
  const distLin = (p, o, d) => {
    const w = new THREE.Vector3().subVectors(p, o);
    return w.addScaledVector(d, -w.dot(d)).length() * S;
  };
  const gripMid = new THREE.Vector3().copy(socketOr).addScaledVector(dir, (distBlade - new THREE.Vector3().addVectors(butt, neck).multiplyScalar(0.5).length()) / S);
  const cara = (p) => Math.abs(new THREE.Vector3().subVectors(p, bladeC).dot(fh)) * S;
  return {
    idx: idxAng.join('/'), thm: thmAng.join('/'),
    tunLen: (tunLen * 1000).toFixed(1),
    dotF: dir.dot(eFinger).toFixed(3), dotR: dir.dot(eRadial).toFixed(3),
    gripMidSeg: (distSeg(gripMid, pLowerGrip, pWeb) * 1000).toFixed(1),
    axis: ['M2', 'R2', 'P2'].map((k) => (distLin(P[k], socketOr, dir) * 1000).toFixed(1)).join('/'),
    caraI: [cara(P.I2), cara(P.I3)].map((x) => (x * 1000).toFixed(1)).join('/'),
    i3Blade: (P.I3.distanceTo(bladeC) * S * 1000).toFixed(1),
    i4Blade: (P.I4.distanceTo(bladeC) * S * 1000).toFixed(1),
    t3Blade: (P.T3.distanceTo(bladeC) * S * 1000).toFixed(1),
    t3FH: fh.dot(new THREE.Vector3().subVectors(P.T3, bladeC).normalize()).toFixed(3),
    i3FH: fh.dot(new THREE.Vector3().subVectors(P.I3, bladeC).normalize()).toFixed(3),
  };
}

const IDX = [[0.28, 0.18, 0.10], [0.62, 0.46, 0.30], [0.75, 0.55, 0.35], [0.85, 0.62, 0.40], [1.00, 0.72, 0.45], [1.15, 0.85, 0.52]];
const THM = [[0.22, 0.14, 0.08], [0.30, 0.20, 0.12], [0.42, 0.28, 0.16]];
console.log('\nidx | thm | mult | túnel mm | dotF/dotR | gripMidSeg | M2/R2/P2 eje | I2/I3 cara | I3 hoja | I4 hoja | T3 hoja | T3fh/I3fh');
for (const ia of IDX) for (const ta of THM) for (const mult of [1.0, 1.15]) {
  const m = mide(ia, ta, mult);
  console.log(`${m.idx} | ${m.thm} | ${mult.toFixed(2)} | ${m.tunLen} | ${m.dotF}/${m.dotR} | ${m.gripMidSeg} | ${m.axis} | ${m.caraI} | ${m.i3Blade} | ${m.i4Blade} | ${m.t3Blade} | ${m.t3FH}/${m.i3FH}`);
}
console.log('\nFIN AFINADO');
