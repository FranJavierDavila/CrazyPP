#!/usr/bin/env node
/* SONDA · frame local del clon de la pala respecto al socket (F205 T1/T2):
 * dónde queda el CENTRO DE LA HOJA y el borde inferior del clon montado
 * nativo (PaddleSocket) con el avatar en reposo y el ROOT en origen. */
globalThis.__pp2DPlay = true;
globalThis.window = globalThis;
globalThis.document = {
  hidden: false, visibilityState: 'visible',
  addEventListener: () => {}, removeEventListener: () => {},
  getElementById: () => null,
  createElement: () => ({ style: {}, addEventListener() {}, appendChild() {}, setAttribute() {} }),
};
try { globalThis.navigator = { userAgent: 'node-probe', language: 'es' }; } catch (e) { /* */ }
globalThis.localStorage = {
  _m: new Map(),
  getItem(k) { return this._m.has(k) ? this._m.get(k) : null; },
  setItem(k, v) { this._m.set(k, String(v)); },
  removeItem(k) { this._m.delete(k); },
  clear() { this._m.clear(); },
};
globalThis.Image = globalThis.Image || class { constructor() { this.style = {}; }
  setAttribute() { /* */ } addEventListener() { /* */ } removeEventListener() { /* */ } };
globalThis.self = globalThis.self || globalThis;
{
  const CBS = Symbol('ppImgCbs');
  const mkImg = () => ({
    style: {}, crossOrigin: null, [CBS]: {},
    addEventListener(t, fn) { (this[CBS][t] = this[CBS][t] || []).push(fn); },
    removeEventListener(t, fn) {
      const a = this[CBS][t]; if (a) { const i = a.indexOf(fn); if (i >= 0) a.splice(i, 1); }
    },
    set src(v) { this._ppSrc = v; const a = this[CBS].load || [];
      setTimeout(() => a.forEach((f) => f()), 0); },
    get src() { return this._ppSrc; },
  });
  globalThis.document.createElementNS = (ns, tag) => (tag === 'img' ? mkImg()
    : globalThis.document.createElement(tag));
}
globalThis.addEventListener = globalThis.addEventListener || (() => {});
globalThis.removeEventListener = globalThis.removeEventListener || (() => {});

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const MODS = (f) => fileURLToPath(new URL(`../src/game/modules/${f}`, import.meta.url));
const PUB = fileURLToPath(new URL('../CrazyPP/public/', import.meta.url));
const AVIK = await import(MODS('avatar_ik.js'));
const SYS = AVIK.createSkinnedAvatarSystem(THREE);

async function cargaGlb(ruta) {
  const buf = readFileSync(ruta);
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  return await new Promise((res, rej) => {
    new GLTFLoader().parse(ab, '', (g) => res(g), (e) => rej(e));
  });
}

const gltf = await cargaGlb(PUB + 'assets/avatares/basico.glb');
gltf.scene.traverse((o) => {
  const org = o.userData && o.userData.name;
  if (typeof org === 'string' && org.indexOf('mixamorig:') === 0) o.name = org;
});
const atado = SYS.bindGlbAvatar(gltf.scene, AVIK.AVATAR_PRESETS.basico);
const pala = await cargaGlb(PUB + 'assets/pala/pala.glb');
console.log('pala.glb escena lista; animations:', pala.animations ? pala.animations.length : 0);

// montar la pala NATIVA (el camino real del juego con basico.glb)
const clon = pala.scene;
const okMont = atado.montarPalaNativa ? atado.montarPalaNativa(clon) : false;
console.log('montarPalaNativa:', okMont);

// ctx mínimo y unos frames de update (pose del clip idle o rest)
const ctx = {
  tableCenterZ: 0, tableHalfLength: 1.37, tableHalfWidth: 0.7625,
  tableTopY: 0.76, sideSign: -1, hmdHeightM: 1.80,
  targetHandWorld: new THREE.Vector3(0.25, 0.95, -1.75),
  targetHandQuat: new THREE.Quaternion(),
  paddleHandleToBladeDirW: new THREE.Vector3(0, 1, 0),
  paddleForehandNormalW: new THREE.Vector3(0, 0, 1),
  paddleBladeCenterW: new THREE.Vector3(0.25, 0.95, -1.75),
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
for (let i = 0; i < 30; i++) atado.update(1 / 60, ctx);

const sock = atado.paddleSocket;
const vSock = new THREE.Vector3();
sock.getWorldPosition(vSock);
const qSock = new THREE.Quaternion();
sock.getWorldQuaternion(qSock);
const caja = new THREE.Box3().setFromObject(clon);
const vC = new THREE.Vector3();
caja.getCenter(vC);
const bajo = caja.min.y;
console.log('socket mundo:', vSock.toArray().map((v) => v.toFixed(4)).join(', '));
console.log('bbox clon en MUNDO: min', caja.min.toArray().map((v) => v.toFixed(4)).join(', '),
  'max', caja.max.toArray().map((v) => v.toFixed(4)).join(', '));
console.log('centro bbox en mundo:', vC.toArray().map((v) => v.toFixed(4)).join(', '));
console.log('borde inferior mundo y =', bajo.toFixed(4));
const dif = vC.clone().sub(vSock);
console.log('centro − socket (mundo):', dif.toArray().map((v) => v.toFixed(4)).join(', '),
  ' |dif| =', dif.length().toFixed(4));
// eje +Y del clon en mundo (¿hacia la hoja?)
const yAx = new THREE.Vector3(0, 1, 0).applyQuaternion(
  clon.getWorldQuaternion(new THREE.Quaternion()));
console.log('+Y clon en mundo:', yAx.toArray().map((v) => v.toFixed(3)).join(', '));
// banda MÁS ANCHA del clon (la hoja) en el frame LOCAL del clon:
// recorre vértices con mRel = inv(matrixWorld clon) · matrixWorld malla
{
  clon.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(clon.matrixWorld).invert();
  const mRel = new THREE.Matrix4();
  const v = new THREE.Vector3();
  const NS = 30;
  const franjas = [];
  for (let s = 0; s < NS; s++) franjas.push({ n: 0, mn: 1e9, mx: -1e9, y: 0 });
  let gminY = 1e9, gmaxY = -1e9;
  clon.traverse((o) => {
    if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
    mRel.multiplyMatrices(inv, o.matrixWorld);
    const pos = o.geometry.attributes.position;
    const paso = Math.max(1, Math.floor(pos.count / 3000));
    for (let i = 0; i < pos.count; i += paso) {
      v.fromBufferAttribute(pos, i).applyMatrix4(mRel);
      if (v.y < gminY) gminY = v.y;
      if (v.y > gmaxY) gmaxY = v.y;
    }
  });
  const hTot = gmaxY - gminY;
  clon.traverse((o) => {
    if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
    mRel.multiplyMatrices(inv, o.matrixWorld);
    const pos = o.geometry.attributes.position;
    const paso = Math.max(1, Math.floor(pos.count / 3000));
    for (let i = 0; i < pos.count; i += paso) {
      v.fromBufferAttribute(pos, i).applyMatrix4(mRel);
      const s = Math.min(NS - 1, Math.max(0,
        Math.floor((v.y - gminY) / Math.max(1e-6, hTot) * NS)));
      const f = franjas[s];
      f.n++; f.y += v.y;
      const ext = Math.sqrt(v.x * v.x + v.z * v.z);
      if (ext < f.mn) f.mn = ext;
      if (ext > f.mx) f.mx = ext;
    }
  });
  let mejor = -1, anchoMejor = -1;
  for (let s = 0; s < NS; s++) {
    const f = franjas[s];
    if (!f.n) continue;
    const ancho = f.mx - f.mn;
    if (ancho > anchoMejor) { anchoMejor = ancho; mejor = s; }
  }
  const yLocal = franjas[mejor].y / franjas[mejor].n;
  console.log('hoja: banda', mejor + '/' + NS, 'yLocal(m) =', yLocal.toFixed(4),
    '· minY', gminY.toFixed(4), '· maxY', gmaxY.toFixed(4), '· ancho', anchoMejor.toFixed(4));
  // centro de la hoja en MUNDO: (0, yLocal, 0) del clon
  const hojaW = new THREE.Vector3(0, yLocal, 0).applyMatrix4(clon.matrixWorld);
  console.log('centro hoja (mundo):', hojaW.toArray().map((v) => v.toFixed(4)).join(', '));
  const distSock = hojaW.distanceTo(vSock);
  console.log('|hoja − socket| =', distSock.toFixed(4),
    '· +Y·dist →', vSock.clone().addScaledVector(yAx, distSock)
      .distanceTo(hojaW).toFixed(4));
  // borde inferior del clon en mundo (aprox: punto local más bajo en Y de la hoja)
  console.log('estimación goma con distBlade medido:',
    vSock.clone().addScaledVector(yAx, distSock).distanceTo(hojaW).toFixed(5));
}
