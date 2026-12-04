#!/usr/bin/env node
/* AVT2 · 4.ª revisión shakehand (ORDEN 1 del dueño — 3 PUNTOS DE CONTACTO
 * REALES): MEDICIÓN de la geometría real para calibrar el agarre:
 *   · pala.glb → butt/neck/gripMid/bladeCenter/fhNormalLocal en el frame
 *     centro-de-hoja del clon (makePaddleVisual 'center');
 *   · basico.glb → túnel de agarre pLowerGrip/pWeb en bind con los dedos
 *     cerrados (hand-local), handleDirL = normalize(pWeb − pLowerGrip),
 *     socket previsto (pWeb − d1·dir) y las distancias de los asserts.
 * Uso: node --no-warnings scripts/mide_contactos_v3.mjs */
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

/* ── 1 · PALA: medición en el frame del clon (centro-de-hoja) ──────── */
const escPala = await parse(GLB_PALA);
const G = calibratePaddleGeom(escPala);
const pala = makePaddleVisual(escPala, 'center');
pala.updateMatrixWorld(true);
console.log('— PALA (frame centro-de-hoja) —');
console.log('  PADDLE_GEOM: distBlade(grip→hoja)', (Math.hypot(G.gripOffX, G.gripOffY, G.gripOffZ) * 1000).toFixed(1), 'mm · calibrated', G.calibrated);
console.log('  meshes:');
const inv = new THREE.Matrix4().copy(pala.matrixWorld).invert();
const mRel = new THREE.Matrix4();
const v = new THREE.Vector3();
const fichas = [];
pala.traverse((o) => {
  if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
  const mats = Array.isArray(o.material) ? o.material : [o.material];
  const nomes = mats.map((m) => (m && m.name) || '(sin nombre)');
  const colores = mats.map((m) => m && m.color
    ? '#' + m.color.getHexString() : '-');
  let roja = false;
  for (const m of mats) if (m && m.color && !m.map && m.color.r > 0.45 && m.color.g < 0.4 && m.color.b < 0.4) roja = true;
  mRel.multiplyMatrices(inv, o.matrixWorld);
  const pos = o.geometry.attributes.position;
  const bbox = { minX: Infinity, minY: Infinity, minZ: Infinity, maxX: -Infinity, maxY: -Infinity, maxZ: -Infinity };
  const nmSum = new THREE.Vector3();
  const nrm = o.geometry.attributes.normal;
  const qR = new THREE.Quaternion();
  const nm = new THREE.Vector3();
  let nN = 0;
  const paso = Math.max(1, Math.floor(pos.count / 4000));
  for (let i = 0; i < pos.count; i += paso) {
    v.fromBufferAttribute(pos, i).applyMatrix4(mRel);
    bbox.minX = Math.min(bbox.minX, v.x); bbox.minY = Math.min(bbox.minY, v.y); bbox.minZ = Math.min(bbox.minZ, v.z);
    bbox.maxX = Math.max(bbox.maxX, v.x); bbox.maxY = Math.max(bbox.maxY, v.y); bbox.maxZ = Math.max(bbox.maxZ, v.z);
    if (roja && nrm) {
      nm.fromBufferAttribute(nrm, i);
      qR.setFromRotationMatrix(mRel);
      nm.applyQuaternion(qR);
      nmSum.add(nm); nN++;
    }
  }
  fichas.push({ name: o.name || '(mesh)', nomes, colores, roja, n: pos.count, bbox,
    normalRub: (roja && nN > 40) ? nmSum.normalize().clone() : null });
});
for (const f of fichas) {
  console.log(`    ${f.name} [${f.nomes} ${f.colores}]${f.roja ? ' ROJA' : ''} n=${f.n}`);
  console.log(`      bbox y [${f.bbox.minY.toFixed(4)}, ${f.bbox.maxY.toFixed(4)}] · x [${f.bbox.minX.toFixed(4)}, ${f.bbox.maxX.toFixed(4)}] · z [${f.bbox.minZ.toFixed(4)}, ${f.bbox.maxZ.toFixed(4)}]`);
  if (f.normalRub) console.log(`      normalRub: (${f.normalRub.x.toFixed(3)}, ${f.normalRub.y.toFixed(3)}, ${f.normalRub.z.toFixed(3)})`);
}
/* mallas de mango: nombre handle/wood/mango/grip/asta O bbox.maxY < 0 */
const esMango = (f) => f.nomes.some((n) => /handle|paddle|wood|mango|grip|asta/i.test(n)) || f.bbox.maxY < 0;
let buttY = Infinity, butt = new THREE.Vector3();
let neckY = -Infinity, neck = new THREE.Vector3();
for (const f of fichas.filter(esMango)) {
  if (f.bbox.minY < buttY) { buttY = f.bbox.minY; butt.set((f.bbox.minX + f.bbox.maxX) / 2, f.bbox.minY, (f.bbox.minZ + f.bbox.maxZ) / 2); }
  if (f.bbox.maxY > neckY) { neckY = f.bbox.maxY; neck.set((f.bbox.minX + f.bbox.maxX) / 2, f.bbox.maxY, (f.bbox.minZ + f.bbox.maxZ) / 2); }
}
const rub = fichas.find((f) => f.normalRub);
const fhNormal = rub ? rub.normalRub : new THREE.Vector3(0, 0, 1);
const distBlade = Math.hypot(G.gripOffX, G.gripOffY, G.gripOffZ) > 0.05
  ? Math.hypot(G.gripOffX, G.gripOffY, G.gripOffZ) : 0.130299;
const gripMid = new THREE.Vector3().addVectors(butt, neck).multiplyScalar(0.5);
console.log('  MEDIDAS (clon-local, metros):');
console.log(`    butt: (${butt.x.toFixed(4)}, ${butt.y.toFixed(4)}, ${butt.z.toFixed(4)}) · |butt| ${(butt.length() * 1000).toFixed(1)} mm`);
console.log(`    neck: (${neck.x.toFixed(4)}, ${neck.y.toFixed(4)}, ${neck.z.toFixed(4)}) · |neck| ${(neck.length() * 1000).toFixed(1)} mm (cuello mango-hoja)`);
console.log(`    gripMid (lerp 0.50): (${gripMid.x.toFixed(4)}, ${gripMid.y.toFixed(4)}, ${gripMid.z.toFixed(4)}) · |gripMid| ${(gripMid.length() * 1000).toFixed(1)} mm`);
console.log(`    distBlade ${distBlade.toFixed(4)} · d1 = distBlade − |neck| = ${((distBlade - neck.length()) * 1000).toFixed(1)} mm (ancla física bajo el cuello)`);
console.log(`    fhNormalLocal: (${fhNormal.x.toFixed(3)}, ${fhNormal.y.toFixed(3)}, ${fhNormal.z.toFixed(3)})`);

/* ── 2 · MANO: túnel de agarre en bind (dedos cerrados) ───────────── */
const escAv = await parse(GLB_AVAT);
escAv.traverse((o) => {
  const org = o.userData && o.userData.name;
  if (typeof org === 'string' && org.indexOf('mixamorig:') === 0) o.name = org;
});
const atado = AVIK.createSkinnedAvatarSystem(THREE).bindGlbAvatar(escAv, { ...AVIK.AVATAR_PRESETS.basico });
atado.root.updateMatrixWorld(true);
const holder = atado.root.children.find((c) => c.name === 'pp_avatar_model_holder');
const S = holder.scale.x;
console.log('\n— MANO (bind, dedos cerrados, hand-local; S =', S.toFixed(4), ') —');
const bHand = atado.bones['mixamorig:RightHand'];
const localDe = (b) => {
  const p = new THREE.Vector3();
  b.getWorldPosition(p);
  return bHand.worldToLocal(p);
};
const P = {};
for (const [k, n] of Object.entries({
  I1: 'RightHandIndex1', I2: 'RightHandIndex2', I3: 'RightHandIndex3',
  M1: 'RightHandMiddle1', M2: 'RightHandMiddle2',
  R1: 'RightHandRing1', R2: 'RightHandRing2',
  P1: 'RightHandPinky1', P2: 'RightHandPinky2',
  T2: 'RightHandThumb2', T3: 'RightHandThumb3',
})) {
  const b = atado.bones['mixamorig:' + n.replace('RightHand', 'RightHand')];
  P[k] = b ? localDe(b) : null;
}
const pM1 = P.M1, pI1 = P.I1, pP1 = P.P1, pT2 = P.T2, pR1 = P.R1;
const eFinger = new THREE.Vector3().copy(pM1).normalize();
const eRadial = new THREE.Vector3().subVectors(pI1, pP1).normalize();
const ePalm = new THREE.Vector3().crossVectors(eFinger, eRadial).normalize();
const testT = new THREE.Vector3().subVectors(pT2, pM1);
if (ePalm.dot(testT) < 0) ePalm.negate();
eRadial.crossVectors(ePalm, eFinger).normalize();
console.log(`  eFinger (${eFinger.x.toFixed(3)}, ${eFinger.y.toFixed(3)}, ${eFinger.z.toFixed(3)}) · eRadial (${eRadial.x.toFixed(3)}, ${eRadial.y.toFixed(3)}, ${eRadial.z.toFixed(3)}) · ePalm (${ePalm.x.toFixed(3)}, ${ePalm.y.toFixed(3)}, ${ePalm.z.toFixed(3)})`);
console.log(`  distHandM1 (|M1|): ${(pM1.length() * 1000).toFixed(1)} mm hand-local (${(pM1.length() * S * 1000).toFixed(1)} mm reales)`);
/* túnel ORDEN 1 (4.ª revisión): pLowerGrip = lerp(P1, R2, 0.5) + 14 mm·ePalm
 * · pWeb = lerp(I1, T2, 0.5) + 12 mm·ePalm (metros reales → local /S) */
const pLowerGrip = new THREE.Vector3().addVectors(P.P1, P.R2).multiplyScalar(0.5)
  .addScaledVector(ePalm, 0.014 / S);
const pWeb = new THREE.Vector3().addVectors(P.I1, P.T2).multiplyScalar(0.5)
  .addScaledVector(ePalm, 0.012 / S);
const handleDirL = new THREE.Vector3().subVectors(pWeb, pLowerGrip).normalize();
console.log(`  pLowerGrip (${pLowerGrip.x.toFixed(4)}, ${pLowerGrip.y.toFixed(4)}, ${pLowerGrip.z.toFixed(4)})`);
console.log(`  pWeb       (${pWeb.x.toFixed(4)}, ${pWeb.y.toFixed(4)}, ${pWeb.z.toFixed(4)})`);
console.log(`  túnel |pWeb−pLowerGrip| = ${(pWeb.distanceTo(pLowerGrip) * S * 1000).toFixed(1)} mm reales`);
console.log(`  handleDirL (${handleDirL.x.toFixed(3)}, ${handleDirL.y.toFixed(3)}, ${handleDirL.z.toFixed(3)})`);
console.log(`    dot(handleDirL, eFinger) = ${handleDirL.dot(eFinger).toFixed(3)}  (> +0.35 pedido)`);
console.log(`    dot(handleDirL, eRadial) = ${handleDirL.dot(eRadial).toFixed(3)}  (> +0.45 pedido)`);
/* socket previsto: origen en el ANCLA física = pWeb − d1·dir (local) */
const d1Local = (distBlade - neck.length()) / S;
const socketOr = new THREE.Vector3().copy(pWeb).addScaledVector(handleDirL, -d1Local);
console.log(`  socket previsto (ancla): (${socketOr.x.toFixed(4)}, ${socketOr.y.toFixed(4)}, ${socketOr.z.toFixed(4)}) · d1 ${d1Local.toFixed(4)} local = ${(d1Local * S * 1000).toFixed(1)} mm reales bajo pWeb`);
/* hueco antiguo (58 %) para comparar el despegue palma↔socket */
const destLat = new THREE.Vector3().addScaledVector(pM1, 0.55).addScaledVector(pR1, 0.45);
const crease58 = new THREE.Vector3().copy(destLat).multiplyScalar(0.58).addScaledVector(ePalm, 0.015 / S);
console.log(`  crease58 (antiguo): (${crease58.x.toFixed(4)}, ${crease58.y.toFixed(4)}, ${crease58.z.toFixed(4)}) · dist crease58↔ancla = ${(crease58.distanceTo(socketOr) * S * 1000).toFixed(1)} mm reales`);
/* gripMid del clon al túnel: gripMid está en el socket a (distBlade−|gripMid|) bajo
 * el origen… gripMid real = socketOr + (distBlade − |gripMid|)/S · dir (gripMid está
 * ENTRE butt y neck: a |gripMid| del centro de hoja por el eje) */
const gripMidEnMano = new THREE.Vector3().copy(socketOr)
  .addScaledVector(handleDirL, (distBlade - gripMid.length()) / S);
/* distancia de gripMid al SEGMENTO pLowerGrip→pWeb (assert < 12 mm) */
const distSeg = (p, a, b) => {
  const ab = new THREE.Vector3().subVectors(b, a);
  const t = THREE.MathUtils.clamp(new THREE.Vector3().subVectors(p, a).dot(ab) / Math.max(1e-9, ab.lengthSq()), 0, 1);
  return new THREE.Vector3().copy(a).addScaledVector(ab, t).distanceTo(p);
};
console.log(`  gripMid en mano: (${gripMidEnMano.x.toFixed(4)}, ${gripMidEnMano.y.toFixed(4)}, ${gripMidEnMano.z.toFixed(4)})`);
console.log(`    dist(gripMid, segmento pLowerGrip→pWeb) = ${(distSeg(gripMidEnMano, pLowerGrip, pWeb) * S * 1000).toFixed(1)} mm reales (< 12 mm pedido)`);
/* Middle2/Ring2/Pinky2 al EJE del mango (línea socketOr → +dir) < 28 mm */
const distLinea = (p, o, d) => {
  const w = new THREE.Vector3().subVectors(p, o);
  const perp = w.addScaledVector(d, -w.dot(d));
  return perp.length();
};
for (const k of ['M2', 'R2', 'P2']) {
  const d = distLinea(P[k], socketOr, handleDirL) * S;
  console.log(`    dist(${k}, eje del mango) = ${(d * 1000).toFixed(1)} mm (< 28 mm pedido)`);
}
/* Index2/Index3 al PLANO DE LA GOMA (plano de la cara: por bladeCenter,
 * normal fhNormal en el socket) < 22 mm · Index3 a bladeCenter < 95 mm */
const bladeC = new THREE.Vector3().copy(socketOr).addScaledVector(handleDirL, distBlade / S);
const fhEnMano = new THREE.Vector3().copy(fhNormal);
/* fhNormal del clon → socket +Z: comprobar el lado del pulgar */
const pT3 = P.T3, pI3 = P.I3;
console.log(`  bladeCenter en mano: (${bladeC.x.toFixed(4)}, ${bladeC.y.toFixed(4)}, ${bladeC.z.toFixed(4)})`);
console.log(`    dot(fhNormal clon, ePalm mano) = ${fhEnMano.dot(ePalm).toFixed(3)} · dot(fh, T3−blade) ${(fhEnMano.dot(new THREE.Vector3().subVectors(pT3, bladeC).normalize())).toFixed(3)} · dot(fh, I3−blade) ${(fhEnMano.dot(new THREE.Vector3().subVectors(pI3, bladeC).normalize())).toFixed(3)}`);
const planoGoma = (p) => Math.abs(new THREE.Vector3().subVectors(p, bladeC).dot(fhEnMano)) * S;
console.log(`    dist(I2, plano de la cara) = ${(planoGoma(P.I2) * 1000).toFixed(1)} mm · dist(I3, plano) = ${(planoGoma(pI3) * 1000).toFixed(1)} mm (< 22 mm pedido)`);
console.log(`    dist(I3, bladeCenter) = ${(pI3.distanceTo(bladeC) * S * 1000).toFixed(1)} mm (< 95 mm pedido)`);
console.log(`    dist(T3, bladeCenter) = ${(pT3.distanceTo(bladeC) * S * 1000).toFixed(1)} mm (pulgar al lado +fh)`);
/* comparar con la fórmula antigua del mango (eRadial·0.86 + eFinger·0.51) */
const dirAntigua = new THREE.Vector3().addScaledVector(eRadial, 0.86).addScaledVector(eFinger, 0.51).normalize();
console.log(`  dirAntigua (${dirAntigua.x.toFixed(3)}, ${dirAntigua.y.toFixed(3)}, ${dirAntigua.z.toFixed(3)}) · ángulo nueva↔antigua ${(handleDirL.angleTo(dirAntigua) * 180 / Math.PI).toFixed(1)}°`);
console.log('\nFIN MEDICIÓN');
