#!/usr/bin/env node
/* Medición del TÚNEL DE AGARRE en el GLB real (Basico_Male.glb):
 * aplica el cierre de dedos del módulo, mide los landmarks en espacio
 * local de dom.hand y calcula handleDirL = normalize(pWeb − pLowerGrip)
 * con sus dots contra eFinger/eRadial — verifica los asserts del dueño. */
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

const { createSkinnedAvatarSystem } = await import(
  '/home/z/my-project/CrazyPP/repo/src/game/modules/avatar_ik.js');

// three del repo (mismo vendor)
const T = await import('/home/z/my-project/CrazyPP/repo/node_modules/three/build/three.module.js');

// GLTFLoader mínimo
const { GLTFLoader } = await import('/home/z/my-project/CrazyPP/repo/node_modules/three/examples/jsm/loaders/GLTFLoader.js');

const loader = new GLTFLoader();
const gltf = await new Promise((res, rej) => {
  loader.parse(bufP.slice(0).buffer, '', (g) => res(g), (e) => rej(e));
});
const gltfPala = await new Promise((res, rej) => {
  loader.parse(bufR.slice(0).buffer, '', (g) => res(g), (e) => rej(e));
});

gltf.scene.traverse((o) => {
  const org = o.userData && o.userData.name;
  if (typeof org === 'string' && org.indexOf('mixamorig:') === 0) o.name = org;
});
const sys = createSkinnedAvatarSystem(T);
const atado = sys.bindGlbAvatar(gltf.scene, { handedness: 'right' });
const atadoP = sys.bindGlbAvatar(gltfPala.scene, {});
const root = atado.root;
root.updateMatrixWorld(true);

// calibración REAL del c01 sobre la escena cruda
try {
  const c01 = await import('/home/z/my-project/CrazyPP/repo/src/game/core/c01_modelos_3d.js');
  c01.calibratePaddleGeom(gltfPala.scene);
  const G = c01.PADDLE_GEOM;
  console.log('PADDLE_GEOM:', JSON.stringify(Object.fromEntries(Object.entries(G).map(([k, v]) => [k, typeof v === 'number' ? +v.toFixed(4) : v])), null, 0));
} catch (eC) { console.log('calibrate fallo:', String(eC).slice(0, 200)); }

// pala física: monta 'center' como aiPaddleMesh (escala + offset del c01)
const PALA_SCALE = 0.026, PALA_GRIP_Y = -2.9, PALA_BLADE_Y = 2.1115;
const pala = new T.Group();
const inst = gltfPala.scene.clone(true);
inst.scale.setScalar(PALA_SCALE);
inst.position.y = -PALA_BLADE_Y * PALA_SCALE;
pala.add(inst);
pala.updateMatrixWorld(true);

// materiales con nombre + bbox por submalla
{
  const mInvB = new T.Matrix4().copy(pala.matrixWorld).invert();
  const mRelB = new T.Matrix4();
  const vB = new T.Vector3();
  pala.traverse((o) => {
    if (!o.isMesh) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    mRelB.multiplyMatrices(mInvB, o.matrixWorld);
    const pos = o.geometry.attributes.position;
    const mn = new T.Vector3(1e9, 1e9, 1e9), mx = new T.Vector3(-1e9, -1e9, -1e9);
    for (let i = 0; i < pos.count; i++) {
      vB.fromBufferAttribute(pos, i).applyMatrix4(mRelB);
      mn.min(vB); mx.max(vB);
    }
    const f = (v) => `(${(v.x * 1000).toFixed(1)},${(v.y * 1000).toFixed(1)},${(v.z * 1000).toFixed(1)})`;
    console.log('submalla mats=[' + mats.map((m) => m && m.name).join(',') + '] verts=' + pos.count +
      ' min' + f(mn) + ' max' + f(mx));
  });
}

// mide los vértices de las submallas en el frame de pala
{
  const mInv = new T.Matrix4().copy(pala.matrixWorld).invert();
  const mRel = new T.Matrix4();
  const v = new T.Vector3();
  let buttD = Infinity, neckD = -Infinity;
  const butt = new T.Vector3(), neck = new T.Vector3();
  const bMin = new T.Vector3(1e9, 1e9, 1e9), bMax = new T.Vector3(-1e9, -1e9, -1e9);
  let nHoja = 0, nMango = 0;
  pala.traverse((o) => {
    if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    let esMango = false, esHoja = false;
    for (const m of mats) {
      const nm = m && m.name ? String(m.name).toLowerCase() : '';
      if (nm === 'handle' || nm === 'mango' || nm === 'paddle' || nm === 'wood') esMango = true;
      if (nm === 'rubber' || nm === 'goma' || nm === 'blade' || nm === 'hoja') esHoja = true;
    }
    mRel.multiplyMatrices(mInv, o.matrixWorld);
    const pos = o.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(mRel);
      if (esMango) {
        nMango++;
        if (v.y < buttD) { buttD = v.y; butt.copy(v); }
        if (v.y > neckD) { neckD = v.y; neck.copy(v); }
      }
      if (esHoja) {
        nHoja++;
        bMin.min(v); bMax.max(v);
      }
    }
  });
  console.log(`mango verts ${nMango} · hoja verts ${nHoja}`);
  console.log('butt (vértice extremo mango):', butt.toArray().map((x) => (x * 1000).toFixed(1)).join(', '));
  console.log('hoja bbox centro:', bMax.clone().add(bMin).multiplyScalar(0.5).toArray().map((x) => (x * 1000).toFixed(1)).join(', '));
}

// landmarks de la mano DOMINANTE (Right) tras el cierre de dedos del bind
const bones = atado.bones;
const bHand = bones['mixamorig:RightHand'];
root.updateMatrixWorld(true);
const localDe = (nom) => {
  const b = bones['mixamorig:RightHand' + nom];
  if (!b) return null;
  const v = new T.Vector3();
  b.getWorldPosition(v);
  return bHand.worldToLocal(v);
};
const S = 1.2204; // escala del holder (1.80 m)
const Sreal = 1;  // usamos la escala REAL del holder abajo
// escala real: la mide el propio módulo — la sacamos del debug
const dbg = atado.getDebugState();
const Se = dbg.socket ? dbg.socket.escala : S;
console.log('escala holder:', Se);

const pPinky1 = localDe('Pinky1'), pPinky2 = localDe('Pinky2');
const pRing2 = localDe('Ring2'), pMiddle2 = localDe('Middle2');
const pIndex1 = localDe('Index1'), pIndex2 = localDe('Index2');
const pThumb2 = localDe('Thumb2'), pThumb3 = localDe('Thumb3');
console.log('Pinky1', pPinky1.toArray().map((x) => (x * 1000).toFixed(1)).join(','));
console.log('Ring2 ', pRing2.toArray().map((x) => (x * 1000).toFixed(1)).join(','));
console.log('Index1', pIndex1.toArray().map((x) => (x * 1000).toFixed(1)).join(','));
console.log('Thumb2', pThumb2.toArray().map((x) => (x * 1000).toFixed(1)).join(','));
console.log('Thumb3', pThumb3.toArray().map((x) => (x * 1000).toFixed(1)).join(','));
console.log('Index2', pIndex2.toArray().map((x) => (x * 1000).toFixed(1)).join(','));

// base del socket (del debug del módulo)
const eF = new T.Vector3(...dbg.socket.eFinger);
const eR = new T.Vector3(...dbg.socket.eRadial);
const eP = new T.Vector3(...dbg.socket.ePalm);

for (const despl of [0.014, 0.020]) {
  const pLowerGrip = new T.Vector3().copy(pPinky1).lerp(pRing2, 0.5)
    .addScaledVector(eP, despl / Se);
  const pWeb = new T.Vector3().copy(pIndex1).lerp(pThumb2, 0.5)
    .addScaledVector(eP, (despl - 0.002) / Se);
  const hd = new T.Vector3().subVectors(pWeb, pLowerGrip).normalize();
  console.log(`túnel (piel +${(despl * 1000) | 0}mm): handleDirL · dot(eRadial)=${hd.dot(eR).toFixed(3)} · dot(eFinger)=${hd.dot(eF).toFixed(3)} · dot(ePalm)=${hd.dot(eP).toFixed(3)}`);
  const fh = new T.Vector3().subVectors(pThumb3, pIndex2);
  fh.addScaledVector(hd, -fh.dot(hd)).normalize();
  console.log(`   fhHand (thumb−index) ⟂ eje: dot(ePalm)=${fh.dot(eP).toFixed(3)} · dot(eRadial)=${fh.dot(eR).toFixed(3)} · dot(eFinger)=${fh.dot(eF).toFixed(3)}`);
}
// longitud del túnel y del mango
const tun = new T.Vector3().subVectors(
  new T.Vector3().copy(pIndex1).lerp(pThumb2, 0.5),
  new T.Vector3().copy(pPinky1).lerp(pRing2, 0.5));
console.log('longitud túnel (m):', (tun.length() * Se).toFixed(3));

// ── montaje REAL del clon por el túnel (ficha completa del módulo) ──
try {
  const marco = {
    gripLocal: new T.Vector3(-18.2 / 1000, -119.9 / 1000, -0.3 / 1000),
    dirLocal: new T.Vector3(0, 1, 0),
    normalLocal: new T.Vector3(0, 0, 1),
    distBlade: 0.1303,
    buttLocal: new T.Vector3(-34.9 / 1000, -175.7 / 1000, 2.8 / 1000),
    neckLocal: new T.Vector3(-18.2 / 1000, -105.8 / 1000, 0.3 / 1000),
    gripMidLocal: new T.Vector3(-26.55 / 1000, -140.75 / 1000, 1.55 / 1000),
    bladeCenterLocal: new T.Vector3(18.2 / 1000, -10.1 / 1000, 0.3 / 1000),
    fhNormalLocal: new T.Vector3(0, 0, 1),
    contactosListo: true,
    listo: true,
  };
  // neckLocal = bladeCenter + hanA: (18.2−36.4, −10.1−95.4, 0.3+0) mm ✓
  const clon = pala.clone(true);
  const okM = atado.montarPalaVisual(clon, marco);
  console.log('montarPalaVisual:', okM);
  const ficha = atado.getDebugState();
  const mj = ficha.montaje;
  console.log('MONTAJE ok:', mj.ok, '· dotRadial:', mj.dotRadial, '· dotFinger:', mj.dotFinger);
  console.log('  gripMidSegM:', (mj.gripMidSegM * 1000).toFixed(1), 'mm (<12?)');
  console.log('  falanAxisM:', (mj.falanAxisM * 1000).toFixed(1), 'mm (<28?)');
  console.log('  idx2PlaneM:', (mj.idx2PlaneM * 1000).toFixed(1), 'mm (<22?)');
  console.log('  idx3PlaneM:', (mj.idx3PlaneM * 1000).toFixed(1), 'mm (<22?)');
  console.log('  idx3BladeM:', (mj.idx3BladeM * 1000).toFixed(1), 'mm (<95?)');
  console.log('  thmWebM:', (mj.thmWebM * 1000).toFixed(1), 'mm');
  console.log('  fhPalmarDot:', mj.fhPalmarDot, '· correcciones:', mj.correcciones);
  console.log('  cierreDedos:', JSON.stringify(ficha.cierreDedos));
  // un update para ver la muñeca
  const ctx = {
    tableCenterZ: -1.6, tableHalfLength: 1.37, tableHalfWidth: 0.7625,
    tableTopY: 0.76, sideSign: -1, targetHandWorld: new T.Vector3(-0.3, 1.05, -3.1),
    paddleHandleToBladeDirW: new T.Vector3(0, 1, 0),
    paddleForehandNormalW: new T.Vector3(0, 0, 1),
    paddleBladeCenterW: new T.Vector3(-0.3, 1.18, -3.1),
    strokePhase: 'idle', strokeType: 'drive', isBackhand: false, tossLift: 0,
    shotSpeedMs: 5,
  };
  for (let i = 0; i < 30; i++) atado.update(0.016, ctx);
  const pose = atado.getUltimaPose();
  console.log('UPDATE · munecaAngDeg:', pose.munecaAngDeg, '· idleHandAngDeg:', pose.idleHandAngDeg,
    '· deficit:', pose.deficitMaxDeg, '· palmDistM:', pose.palmDistM);
} catch (eM) { console.log('montaje fallo:', eM.stack || String(eM)); }
