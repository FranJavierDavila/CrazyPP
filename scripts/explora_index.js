#!/usr/bin/env node
/* Explora el espacio de rotación del índice (junta 1, ejes locales ±X/±Z
 * × flexión) y mide S3 (dist firmada al plano de la hoja) y D3 (dist al
 * centro de la hoja) — encuentra la combinación que apoya la yema. */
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
try { globalThis.navigator = { userAgent: 'node', language: 'es' }; } catch (e) { /* */ }
globalThis.localStorage = {
  _m: new Map(),
  getItem(k) { return this._m.has(k) ? this._m.get(k) : null; },
  setItem(k, v) { this._m.set(k, String(v)); },
  removeItem(k) { this._m.delete(k); },
  clear() { this._m.clear(); },
};
globalThis.self = globalThis.self || globalThis;
{
  const CBS = Symbol('ppImgCbs');
  const mkImg = () => ({
    style: {}, crossOrigin: null, [CBS]: {},
    addEventListener(t, fn) { (this[CBS][t] = this[CBS][t] || []).push(fn); },
    removeEventListener() {},
    set src(v) { this._ppSrc = v; const a = this[CBS].load || [];
      setTimeout(() => a.forEach((f) => f()), 0); },
    get src() { return this._ppSrc; },
  });
  globalThis.document.createElementNS = (ns, tag) => (tag === 'img' ? mkImg()
    : globalThis.document.createElement(tag));
}
globalThis.addEventListener = globalThis.addEventListener || (() => {});
globalThis.removeEventListener = globalThis.removeEventListener || (() => {});

const fs = await import('node:fs');
const bufP = fs.readFileSync('/home/z/my-project/upload/Basico_Male.glb');
const bufR = fs.readFileSync('/home/z/my-project/CrazyPP/repo/public/assets/pala/pala.glb');
const T = await import('/home/z/my-project/CrazyPP/repo/node_modules/three/build/three.module.js');
const { GLTFLoader } = await import('/home/z/my-project/CrazyPP/repo/node_modules/three/examples/jsm/loaders/GLTFLoader.js');
const loader = new GLTFLoader();
const gltf = await new Promise((res, rej) => loader.parse(bufP.slice(0).buffer, '', res, rej));
const gltfPala = await new Promise((res, rej) => loader.parse(bufR.slice(0).buffer, '', res, rej));
gltf.scene.traverse((o) => {
  const org = o.userData && o.userData.name;
  if (typeof org === 'string' && org.indexOf('mixamorig:') === 0) o.name = org;
});
const { createSkinnedAvatarSystem } = await import(
  '/home/z/my-project/CrazyPP/repo/src/game/modules/avatar_ik.js');
const sys = createSkinnedAvatarSystem(T);
const atado = sys.bindGlbAvatar(gltf.scene, { handedness: 'right' });
const root = atado.root;
root.updateMatrixWorld(true);

const PALA_SCALE = 0.026, PALA_BLADE_Y = 2.1115;
const pala = new T.Group();
const inst = gltfPala.scene.clone(true);
inst.scale.setScalar(PALA_SCALE);
inst.position.y = -PALA_BLADE_Y * PALA_SCALE;
pala.add(inst);
pala.updateMatrixWorld(true);

const marco = {
  gripLocal: new T.Vector3(-0.0182, -0.1199, -0.0003),
  dirLocal: new T.Vector3(0, 1, 0), normalLocal: new T.Vector3(0, 0, 1),
  distBlade: 0.1303,
  buttLocal: new T.Vector3(-0.0349, -0.1757, 0.0028),
  neckLocal: new T.Vector3(-0.0182, -0.1058, 0.0003),
  gripMidLocal: new T.Vector3(-0.02655, -0.14075, 0.00155),
  bladeCenterLocal: new T.Vector3(0.0182, -0.0101, 0.0003),
  fhNormalLocal: new T.Vector3(0, 0, 1),
  contactosListo: true, listo: true,
};
const clon = pala.clone(true);
if (!atado.montarPalaVisual(clon, marco)) throw new Error('montaje falló');

// manipular directamente los huesos del índice y medir
const bones = atado.bones;
const bHand = bones['mixamorig:RightHand'];
const sock = atado.getDebugState().socket;
const fhH = new T.Vector3(...new T.Vector3(0, 0, 1).toArray()); // placeholder
// fh normal del socket en hand-local: la sacamos del mundo
sock.grupo = null; // el debug no da el grupo; medimos por el montaje interno
// medimos con el ficha del montaje tras cada ensayo:
const dbg0 = atado.getDebugState();

// helper: setea el índice con flexión k y giro θ en la junta 1 sobre el eje local dado
const restQ = {};
['Index1', 'Index2', 'Index3'].forEach((n) => {
  const b = bones['mixamorig:RightHand' + n];
  restQ[n] = b.quaternion.clone();
});
const EJE = { X: new T.Vector3(1, 0, 0), Z: new T.Vector3(0, 0, 1) };
function setIndex(k, ax, th) {
  const base = [0.28, 0.18, 0.10];
  for (let j = 1; j <= 3; j++) {
    const b = bones['mixamorig:RightHandIndex' + j];
    const q = new T.Quaternion().setFromAxisAngle(EJE.X, base[j - 1] * k);
    b.quaternion.copy(restQ['Index' + j]).multiply(q);
    if (j === 1 && th !== 0) {
      const qg = new T.Quaternion().setFromAxisAngle(EJE[ax], th);
      b.quaternion.multiply(qg);
    }
  }
  root.updateMatrixWorld(true);
}
function mide() {
  const ficha = atado.getDebugState().montaje;
  // el ficha del módulo mide tras montarPalaVisual; para ensayos usamos
  // las posiciones directas + la hoja del ficha (bladeInHand)
  const bI3 = bones['mixamorig:RightHandIndex3'];
  const pI3 = new T.Vector3();
  bI3.getWorldPosition(pI3);
  const bH = bones['mixamorig:RightHand'];
  bH.updateMatrixWorld(true);
  const pI3L = bH.worldToLocal(pI3.clone());
  const bladeH = new T.Vector3(...dbg0.montaje.bladeInHand);
  // fhHand: la dirección palmar del plano — del montaje: fhPalmarDot era
  // de fhHandL·ePalm; reconstruimos fhHandL del ficha: handleDirL × ladoX?
  // usamos la ficha: fh = ? — aproximamos con la base del socket:
  const eF = new T.Vector3(...dbg0.socket.eFinger);
  const eR = new T.Vector3(...dbg0.socket.eRadial);
  const eP = new T.Vector3(...dbg0.socket.ePalm);
  // reconstruir fhHandL: del debug no sale — la medimos del marco montado:
  // fh = normal del plano que contiene handleDirL — la ficha da handleDirL;
  // fhHandL ≈ (thumb−index) del túnel… mejor: usar la fórmula del módulo:
  const local = (nom) => {
    const b = bones['mixamorig:RightHand' + nom];
    const v = new T.Vector3();
    b.getWorldPosition(v);
    return bH.worldToLocal(v);
  };
  const pT3 = local('Thumb3');
  const pI2 = local('Index2');
  const hd = new T.Vector3(...dbg0.montaje.handleDirL);
  const fh = new T.Vector3().subVectors(pT3, pI2);
  fh.addScaledVector(hd, -fh.dot(hd)).normalize();
  if (fh.dot(eP) < 0) fh.negate();
  const S3 = new T.Vector3().subVectors(pI3L, bladeH).dot(fh);
  return { S3, D3: pI3L.distanceTo(bladeH) };
}

console.log('base (k=1, sin giro):', mide());
console.log('blades: bladeInHand', dbg0.montaje.bladeInHand.map((v) => (v * 1000).toFixed(1)).join(','), 'mm');
console.log('handleDirL', dbg0.montaje.handleDirL.map((v) => v.toFixed(3)).join(','));
function setIndex2(k, thX, thZ) {
  const base = [0.28, 0.18, 0.10];
  for (let j = 1; j <= 3; j++) {
    const b = bones['mixamorig:RightHandIndex' + j];
    const q = new T.Quaternion().setFromAxisAngle(EJE.X, base[j - 1] * k);
    b.quaternion.copy(restQ['Index' + j]).multiply(q);
    if (j === 1) {
      if (thX) b.quaternion.multiply(new T.Quaternion().setFromAxisAngle(EJE.X, thX));
      if (thZ) b.quaternion.multiply(new T.Quaternion().setFromAxisAngle(EJE.Z, thZ));
    }
  }
  root.updateMatrixWorld(true);
}
let mejor = null;
for (const k of [0.7, 1.0, 1.3, 1.6]) {
  for (let thZ = -1.4; thZ <= 0.2; thZ += 0.2) {
    for (let thX = -0.6; thX <= 1.0; thX += 0.2) {
      setIndex2(k, thX, thZ);
      const m = mide();
      const err = Math.abs(m.S3 + 0.012) + Math.max(0, m.D3 - 0.095) * 2;
      if (!mejor || err < mejor.err) mejor = { k, thX: +thX.toFixed(2), thZ: +thZ.toFixed(2), S3: m.S3, D3: m.D3, err };
    }
  }
}
console.log('MEJOR combinado:', JSON.stringify({
  k: mejor.k, thX: mejor.thX, thZ: mejor.thZ,
  S3mm: (mejor.S3 * 1000).toFixed(1), D3mm: (mejor.D3 * 1000).toFixed(1), err: mejor.err.toFixed(4)
}));
