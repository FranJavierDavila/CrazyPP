/*
 * AVT2 · PROBE DEL FRENTE EN ESCENA (three.js REAL + GLB REAL del dueño)
 * · v2 · CORRECCIÓN DEFINITIVA (c12, ORDEN 1 del dueño)
 *
 * VERDAD VERIFICADA EN ESCENA (renders three.js desde +Z/−Z/lateral +
 * textura): el GLB real «Basico_Male.glb» mira a +Z en pose bind — cara,
 * cuello en V, franjas celestes/blancas, logo blanco en el pectoral
 * izquierdo y manguito negro en el brazo IZQUIERDO (que cae en +X). El
 * rig NO viene espejado: mixamorig:Hips trae −90° en Y
 * ([0, −0.7071, 0, 0.7071]) y por eso RightShoulder/RightArm caen en −X
 * (brazo derecho DESNUDO, izquierda de pantalla visto de frente) y
 * LeftShoulder/LeftArm en +X (brazo izquierdo CON MANGUITO, derecha de
 * pantalla). El antiguo detector por votos votaba −Z CONTAMINADO (coleta
 * en la banda superior del cráneo + brazos dentro de la banda del pecho)
 * y su corrección de −π ponía al rival DE ESPALDAS — RETIRADO.
 *
 * Este probe FALLA si:
 *  · el moduleHolder deja de estar a identidad (rot 0,0,0);
 *  · los hombros reales del GLB cambian de lado (RightArm.x ≥ −0.10 /
 *    LeftArm.x ≤ +0.10 en root-local);
 *  · el frente de la malla del pecho (medido por diferencia de mitades,
 *    sólo torso) deja de mirar a +Z con dot > 0.85;
 *  · las cadenas dejan de ir por NOMBRE (diestro → Right*, zurdo → Left*).
 *
 * Uso: node --no-warnings scripts/probe_avt2_facing.mjs
 */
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
try { globalThis.navigator = { userAgent: 'node-avt2-probe', language: 'es' }; } catch (e) {}
globalThis.self = globalThis.self || globalThis;
globalThis.localStorage = {
  _m: new Map(),
  getItem(k) { return this._m.has(k) ? this._m.get(k) : null; },
  setItem(k, v) { this._m.set(k, String(v)); },
  removeItem(k) { this._m.delete(k); },
  clear() { this._m.clear(); },
};
globalThis.self = globalThis.self || globalThis;
globalThis.addEventListener = globalThis.addEventListener || (() => {});
globalThis.removeEventListener = globalThis.removeEventListener || (() => {});
globalThis.requestAnimationFrame = globalThis.requestAnimationFrame ||
  ((fn) => setTimeout(() => fn(Date.now()), 16));

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const MODS = (f) => fileURLToPath(new URL(`../src/game/modules/${f}`, import.meta.url));
const GLB = fileURLToPath(new URL('../public/assets/avatares/basico.glb', import.meta.url));

let ok = 0, fallos = 0;
const chk = (c, l) => { console.log((c ? '  ✓ ' : '  ✗ FALLO: ') + l); if (c) ok++; else fallos++; };

const AVIK = await import(MODS('avatar_ik.js'));
const SYS = AVIK.createSkinnedAvatarSystem(THREE);

const buf = readFileSync(GLB);
const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
const escena = await new Promise((res, rej) =>
  new GLTFLoader().parse(ab, '', (g) => res(g.scene), rej));
escena.traverse((o) => {
  const org = o.userData && o.userData.name;
  if (typeof org === 'string' && org.indexOf('mixamorig:') === 0) o.name = org;
});

const atado = SYS.bindGlbAvatar(escena, { ...AVIK.AVATAR_PRESETS.basico });
atado.root.updateMatrixWorld(true);

console.log('— 1 · ORDEN 1 · HOLDER A IDENTIDAD (sin detección, sin −π) —');
const st = atado.getDebugState();
const holder = atado.root.children.find((c) => c.name === 'pp_avatar_model_holder');
chk(!!holder && holder.rotation.x === 0 && holder.rotation.y === 0 && holder.rotation.z === 0,
  `modelHolder rotation (0, 0, 0): [${holder ? holder.rotation.toArray().slice(0, 3).map((v) => +v.toFixed(3)).join(', ') : 'AUSENTE'}]`);
chk(st.facing && st.facing.holderYawRad === 0,
  'getDebugState().facing.holderYawRad === 0');
chk(!readFileSync(MODS('avatar_ik.js'), 'utf8').includes('facingYawRad'),
  'el módulo ya NO contiene heurística de frente (facingYawRad retirado)');

console.log('\n— 2 · DATOS NATIVOS DEL GLB (Hips −90° Y · hombros sin espejar) —');
const hips = atado.bones['mixamorig:Hips'];
const qH = new THREE.Quaternion();
hips.getWorldQuaternion(qH);
chk(Math.abs(qH.y + 0.7071) < 0.001 && Math.abs(qH.w - 0.7071) < 0.001,
  `mixamorig:Hips trae −90° en Y: quat (${qH.x.toFixed(4)}, ${qH.y.toFixed(4)}, ${qH.z.toFixed(4)}, ${qH.w.toFixed(4)})`);
const pRA = new THREE.Vector3(), pLA = new THREE.Vector3();
atado.bones['mixamorig:RightArm'].getWorldPosition(pRA);
atado.bones['mixamorig:LeftArm'].getWorldPosition(pLA);
chk(pRA.x < -0.10 && pLA.x > 0.10,
  `RightArm.x ${pRA.x.toFixed(4)} < −0.10 (brazo DESNUDO a −X) · LeftArm.x ${pLA.x.toFixed(4)} > +0.10 (MANGUITO a +X) — rig NO espejado`);

console.log('\n— 3 · ORDEN 5 · ASSERT 1 · FRENTE REAL DEL BUSTO EN MALLA —');
let skinned = null;
atado.root.traverse((o) => { if (o.isSkinnedMesh && !skinned) skinned = o; });
const posA = skinned.geometry.attributes.position;
const _v = new THREE.Vector3();
const yS = atado.bones['mixamorig:Spine2'].getWorldPosition(new THREE.Vector3()).y;
const yN = atado.bones['mixamorig:Neck'].getWorldPosition(new THREE.Vector3()).y;
const banda = [];
for (let i = 0; i < posA.count; i += 2) {
  skinned.getVertexPosition(i, _v);
  skinned.localToWorld(_v);
  if (_v.y > yS + 0.03 && _v.y < yN - 0.03 && Math.abs(_v.x) < 0.20) {
    banda.push([_v.x, _v.y, _v.z]);
  }
}
banda.sort((a, b) => a[2] - b[2]);
const mit = Math.floor(banda.length / 2);
const medio = (arr) => {
  const s = [0, 0, 0];
  arr.forEach((p) => { s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; });
  return s.map((x) => x / Math.max(1, arr.length));
};
const mBk = medio(banda.slice(0, mit));
const mFr = medio(banda.slice(mit));
const frente = new THREE.Vector3(mFr[0] - mBk[0], 0, mFr[2] - mBk[2]).normalize();
chk(banda.length > 20 && frente.z > 0.85,
  `frente del pecho (diferencia de mitades, ${banda.length} vértices del torso): (${frente.x.toFixed(3)}, ${frente.y.toFixed(3)}, ${frente.z.toFixed(3)}) → dot con +Z/mesa ${frente.z.toFixed(4)} > 0.85`);
console.log('  (bandas por densidad/extremo aisladas engañaban: coleta + brazos —');
console.log('   la diferencia de mitades sobre el torso puro es la métrica honesta)');

console.log('\n— 4 · CADENAS POR NOMBRE (diestro → Right*, zurdo → Left*) —');
chk(st.facing.cadenas.dom === 'mixamorig:RightArm' &&
    st.facing.cadenas.off === 'mixamorig:LeftArm' &&
    st.facing.domSideX === -1 && st.facing.offSideX === 1,
  `diestro: dom=${st.facing.cadenas.dom} (sideX ${st.facing.domSideX}) · libre=${st.facing.cadenas.off} (sideX ${st.facing.offSideX})`);
atado.setHandedness('left');
const stZurdo = atado.getDebugState();
chk(stZurdo.facing.cadenas.dom === 'mixamorig:LeftArm' &&
    stZurdo.facing.cadenas.off === 'mixamorig:RightArm' &&
    stZurdo.facing.domSideX === 1,
  `zurdo (wizard): dom=${stZurdo.facing.cadenas.dom} (sideX ${stZurdo.facing.domSideX}) · libre=${stZurdo.facing.cadenas.off}`);
atado.setHandedness('right');

console.log('\n— 5 · BOUNDS (escala data-driven, se conserva) —');
atado.root.updateMatrixWorld(true);
const vB = new THREE.Vector3();
let minYB = Infinity, maxYB = -Infinity;
for (let i = 0; i < posA.count; i += 5) {
  skinned.getVertexPosition(i, vB);
  skinned.localToWorld(vB);
  if (vB.y < minYB) minYB = vB.y;
  if (vB.y > maxYB) maxYB = vB.y;
}
chk(Math.abs(maxYB - 1.80) < 0.01 && Math.abs(minYB - 1.80 * 0.322) < 0.01,
  `coronilla ${maxYB.toFixed(3)} m ≈ 1.80 · corte ${minYB.toFixed(3)} m ≈ h·0.322`);

console.log(`\nPROBE FACING v2: ${ok} OK · ${fallos} FALLOS`);
process.exit(fallos ? 1 : 0);
