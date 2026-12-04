#!/usr/bin/env node
/* Diagnóstico RAW del GLB nativo (sin bind del módulo): huesos, Hips,
 * facing de malla con skinning fresco — para el c12/ORDEN 1 del dueño. */
globalThis.window = globalThis;
globalThis.document = {
  hidden: false, visibilityState: 'visible',
  addEventListener: () => {}, removeEventListener: () => {},
  getElementById: () => null,
  createElement: () => ({ style: {}, getContext: () => ({}), addEventListener() {} }),
  createElementNS: (ns, tag) => ({
    style: {}, crossOrigin: null, _cbs: {},
    addEventListener(t, fn) { (this._cbs[t] = this._cbs[t] || []).push(fn); },
    removeEventListener() {},
    set src(v) { setTimeout(() => (this._cbs.load || []).forEach((f) => f()), 0); },
    get src() { return this._ppSrc; },
  }),
};
try { globalThis.navigator = { userAgent: 'node-diag', language: 'es' }; } catch (e) {}
globalThis.self = globalThis.self || globalThis;
globalThis.localStorage = { _m: new Map(), getItem(k) { return this._m.get(k) ?? null; }, setItem(k, v) { this._m.set(k, String(v)); }, clear() { this._m.clear(); } };
globalThis.addEventListener = () => {}; globalThis.removeEventListener = () => {};

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const GLB = fileURLToPath(new URL('../public/assets/avatares/basico.glb', import.meta.url));
const buf = readFileSync(GLB);
const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
const scene = await new Promise((res, rej) =>
  new GLTFLoader().parse(ab, '', (g) => res(g.scene), rej));
scene.traverse((o) => {
  const org = o.userData && o.userData.name;
  if (typeof org === 'string' && org.indexOf('mixamorig:') === 0) o.name = org;
});

scene.updateMatrixWorld(true);
const bones = {};
scene.traverse((o) => { if (o.isBone || o.name.startsWith('mixamorig:')) bones[o.name] = o; });

const hips = bones['mixamorig:Hips'];
console.log('— HIPS —');
console.log('  quaternion local:', hips.quaternion.toArray().map((v) => +v.toFixed(5)).join(', '));
const ang = 2 * Math.acos(Math.abs(hips.quaternion.w)) * Math.sign(hips.quaternion.y || 1);
console.log('  ángulo Y implícito:', (ang * 180 / Math.PI).toFixed(1), '°');

console.log('\n— POSICIONES NATIVAS (mundo = local, holder identidad) —');
for (const n of ['RightShoulder', 'RightArm', 'RightForeArm', 'RightHand',
                 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand',
                 'Spine2', 'Neck', 'Head', 'Hips']) {
  const b = bones['mixamorig:' + n];
  if (!b) { console.log('  ' + n + ': AUSENTE'); continue; }
  const p = new THREE.Vector3(); b.getWorldPosition(p);
  console.log(`  ${n.padEnd(13)} x=${p.x.toFixed(4)}  y=${p.y.toFixed(4)}  z=${p.z.toFixed(4)}`);
}

// orientación mundo de algunos huesos (quaternion)
console.log('\n— QUATERNION MUNDO (bind) —');
for (const n of ['Hips', 'Spine2', 'RightArm', 'LeftArm']) {
  const b = bones['mixamorig:' + n];
  const q = new THREE.Quaternion(); b.getWorldQuaternion(q);
  const e = new THREE.Euler().setFromQuaternion(q, 'YXZ');
  console.log(`  ${n.padEnd(10)} eul(YXZ): y=${(e.y * 180 / Math.PI).toFixed(1)}° x=${(e.x * 180 / Math.PI).toFixed(1)}° z=${(e.z * 180 / Math.PI).toFixed(1)}°`);
}

// facing de malla con skinning fresco (holder identidad)
let skinned = null;
scene.traverse((o) => { if (o.isSkinnedMesh && !skinned) skinned = o; });
const posA = skinned.geometry.attributes.position;
const _v = new THREE.Vector3();
const pts = [];
for (let i = 0; i < posA.count; i += 7) {
  skinned.getVertexPosition(i, _v);
  skinned.localToWorld(_v);
  pts.push([_v.x, _v.y, _v.z]);
}
let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9, minZ = 1e9, maxZ = -1e9;
for (const p of pts) {
  minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]);
  minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]);
  minZ = Math.min(minZ, p[2]); maxZ = Math.max(maxZ, p[2]);
}
console.log('\n— MALLA NATIVA (skinning fresco, holder identidad) —');
console.log(`  bounds x[${minX.toFixed(4)},${maxX.toFixed(4)}] y[${minY.toFixed(4)},${maxY.toFixed(4)}] z[${minZ.toFixed(4)},${maxZ.toFixed(4)}]`);
console.log(`  eje delgado: ${(maxX - minX) < (maxZ - minZ) ? 'X (frontal=±X)' : 'Z (frontal=±Z)'}`);

const yN = new THREE.Vector3(); bones['mixamorig:Neck'].getWorldPosition(yN);
const yH = new THREE.Vector3(); bones['mixamorig:Head'].getWorldPosition(yH);
const yS = new THREE.Vector3(); bones['mixamorig:Spine2'].getWorldPosition(yS);
function banda(y0, y1, tag) {
  let nPos = 0, nNeg = 0, ePos = -1e9, eNeg = 1e9;
  for (const p of pts) {
    if (p[1] < y0 || p[1] > y1) continue;
    if (p[2] >= 0) { nPos++; if (p[2] > ePos) ePos = p[2]; }
    else { nNeg++; if (p[2] < eNeg) eNeg = p[2]; }
  }
  console.log(`  ${tag.padEnd(10)} n=${String(nPos + nNeg).padStart(4)} +z:${String(nPos).padStart(4)} (ext ${ePos.toFixed(4)}) · −z:${String(nNeg).padStart(4)} (ext ${eNeg.toFixed(4)})`);
}
console.log('  bandas (z del mundo nativo):');
banda(yH.y - 0.045, yN.y + (maxY - yN.y) * 0.35, 'cara/ojos');
banda(yN.y - 0.05, yN.y + 0.03, 'boca');
banda(yS.y + 0.02, yN.y - 0.02, 'pecho');
banda(yN.y + (maxY - yN.y) * 0.55, maxY, 'coleta/cabeza');

// textura: UVs de los vértices frontales del pecho — ¿dónde caen?
console.log('\n— FRENTE según vértices con UV del logo (pecho +z extremo) —');
const uvA = skinned.geometry.attributes.uv;
if (uvA) {
  // vértices con z > 0.15 en la banda del pecho (el extremo frontal) y sus UV
  let n = 0, uSum = 0, vSum = 0;
  for (let i = 0; i < posA.count; i += 1) {
    skinned.getVertexPosition(i, _v);
    skinned.localToWorld(_v);
    if (_v.y > yS.y + 0.02 && _v.y < yN.y - 0.02 && _v.z > 0.14) {
      uSum += uvA.getX(i); vSum += uvA.getY(i); n++;
    }
  }
  if (n) console.log(`  vértices pecho frontal (+z): ${n} · UV medio u=${(uSum / n).toFixed(3)} v=${(vSum / n).toFixed(3)}`);
  let m = 0, uB = 0, vB = 0;
  for (let i = 0; i < posA.count; i += 1) {
    skinned.getVertexPosition(i, _v);
    skinned.localToWorld(_v);
    if (_v.y > yS.y + 0.02 && _v.y < yN.y - 0.02 && _v.z < -0.05) {
      uB += uvA.getX(i); vB += uvA.getY(i); m++;
    }
  }
  if (m) console.log(`  vértices espalda (−z):        ${m} · UV medio u=${(uB / m).toFixed(3)} v=${(vB / m).toFixed(3)}`);
}
console.log('\nFIN DIAGNÓSTICO RAW');
