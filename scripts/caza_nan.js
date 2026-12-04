#!/usr/bin/env node
/* Caza el primer NaN en el barrido de 300 frames del arnés (mismo ctx). */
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
const T = await import('/home/z/my-project/CrazyPP/repo/node_modules/three/build/three.module.js');
const { GLTFLoader } = await import('/home/z/my-project/CrazyPP/repo/node_modules/three/examples/jsm/loaders/GLTFLoader.js');
const loader = new GLTFLoader();
const gltf = await new Promise((res, rej) => loader.parse(bufP.slice(0).buffer, '', res, rej));
gltf.scene.traverse((o) => {
  const org = o.userData && o.userData.name;
  if (typeof org === 'string' && org.indexOf('mixamorig:') === 0) o.name = org;
});
const { createSkinnedAvatarSystem } = await import(
  '/home/z/my-project/CrazyPP/repo/src/game/modules/avatar_ik.js');
const sys = createSkinnedAvatarSystem(T);
const atado = sys.bindGlbAvatar(gltf.scene, { handedness: 'right' });
const root = atado.root;

// calibrar PADDLE_GEOM (como el arnés) y montar el clon REAL sin marco
const c01 = await import('/home/z/my-project/CrazyPP/repo/src/game/core/c01_modelos_3d.js');
const bufR = fs.readFileSync('/home/z/my-project/CrazyPP/repo/public/assets/pala/pala.glb');
const gltfPala2 = await new Promise((res, rej) => loader.parse(bufR.slice(0).buffer, '', res, rej));
c01.calibratePaddleGeom(gltfPala2.scene);
const palaReal = new T.Group();
const inst2 = gltfPala2.scene.clone(true);
inst2.scale.setScalar(0.026);
inst2.position.y = -2.1115 * 0.026;
palaReal.add(inst2);
palaReal.updateMatrixWorld(true);
const clonHarness = palaReal.clone(true);
const okM = atado.montarPalaVisual(clonHarness);  // SIN marco → respaldo
console.log('montarPalaVisual (respaldo):', okM);
const fichaM = atado.getDebugState().montaje;
console.log('ficha respaldo: gripMid', (fichaM.gripMidSegM * 1000).toFixed(1),
  '· falan', (fichaM.falanAxisM * 1000).toFixed(1),
  '· idx2', (fichaM.idx2PlaneM * 1000).toFixed(1),
  '· idx3', (fichaM.idx3PlaneM * 1000).toFixed(1),
  '· idx3blade', (fichaM.idx3BladeM * 1000).toFixed(1), '· ok', fichaM.ok);

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const ctx = {
  tableCenterZ: -1.6, tableHalfLength: 1.37, tableHalfWidth: 0.7625,
  tableTopY: 0.76, sideSign: -1,
  targetHandWorld: new T.Vector3(-0.3, 1.02, -2.75),
  targetHandQuat: new T.Quaternion(),
  ballPosWorld: new T.Vector3(0, 1.0, -2.0),
  strokePhase: 'swing', strokeType: 'drive', isBackhand: false, tossLift: 0,
};
const rnd = mulberry32(99);
const vNan = new T.Vector3();
const hayNan = (v) => !Number.isFinite(v.x + v.y + v.z);
for (let f = 0; f < 300; f++) {
  const modo = f % 4;
  if (modo === 0) ctx.targetHandWorld.set((rnd() - 0.5) * 2.4, 0.7 + rnd() * 1.2, -1.3 - rnd() * 1.7);
  else if (modo === 1) ctx.targetHandWorld.set(-0.8, 1.1, -3.3);
  else if (modo === 2) ctx.targetHandWorld.set(0.6, 1.3, -4.2);
  else ctx.targetHandWorld.set(0, 0.78, -2.2);
  ctx.targetHandQuat.setFromAxisAngle(
    new T.Vector3(Math.sin(f) * 0.2, 1, 0).normalize(), 0.4 + 0.3 * Math.sin(f * 0.1));
  ctx.ballPosWorld.set((rnd() - 0.5) * 1.5, 0.8 + rnd() * 0.8, -2.6 + rnd() * 2.0);
  ctx.strokePhase = ['prepare', 'swing', 'follow', 'idle'][f % 4];
  ctx.strokeType = ['drive', 'smash', 'push', 'block'][f % 4];
  ctx.isBackhand = (f % 2) === 1;
  atado.update(1 / 60, ctx);
  const pose = atado.getUltimaPose();
  // peoor dom.z: mide la mano dominante en root-local
  const manoD_ = atado.bones['mixamorig:RightHand'];
  const mD_ = new T.Vector3();
  manoD_.getWorldPosition(mD_);
  root.worldToLocal(mD_);
  if (!globalThis.__peorDom || mD_.z < globalThis.__peorDom.z) {
    globalThis.__peorDom = { z: mD_.z, f, fase: ctx.strokePhase,
      target: ctx.targetHandWorld.toArray().map((v) => +v.toFixed(2)),
      env: pose.envolventeMm };
  }
  if (f === 5) {
    console.log('socketW:', pose.socketW.toArray().map((v) => v.toFixed(4)).join(','));
    console.log('palmW  :', pose.palmW.toArray().map((v) => v.toFixed(4)).join(','));
    console.log('dist socket↔palmW (mm):', (pose.socketW.distanceTo(pose.palmW) * 1000).toFixed(2));
    console.log('dist socketW↔agarre (mm):', (pose.socketW.distanceTo(ctx.targetHandWorld) * 1000).toFixed(2));
    console.log('envolventeMm:', pose.envolventeMm, '· fase:', pose.fase);
    // diagnóstico hand-local: pWeb vivo vs socketPosL
    const dbg = atado.getDebugState();
    const bI1 = atado.bones['mixamorig:RightHandIndex1'];
    const bT2 = atado.bones['mixamorig:RightHandThumb2'];
    const bH = atado.bones['mixamorig:RightHand'];
    const pI1 = new T.Vector3(); bI1.getWorldPosition(pI1);
    const pT2 = new T.Vector3(); bT2.getWorldPosition(pT2);
    const pWebW = pI1.lerp(pT2, 0.5);
    const bHw = new T.Vector3(); bH.getWorldPosition(bHw);
    const pwLoc = bH.worldToLocal(pWebW.clone());
    console.log('pWeb vivo (hand-local mm):', pwLoc.toArray().map((v) => (v * 1000).toFixed(1)).join(','));
    console.log('socketPosL (mm):', dbg.socket.posLocal.map((v) => (v * 1000).toFixed(1)).join(','));
    console.log('pWeb bind ficha (mm):', dbg.montaje.pWeb.map((v) => (v * 1000).toFixed(1)).join(','));
  }
  const bad = [
    ['root', root.position], ['gripW', pose.gripW], ['bladeW', pose.bladeW],
    ['socketW', pose.socketW], ['palmW', pose.palmW],
  ].filter(([n, v]) => hayNan(v));
  let qBad = '';
  for (const nb of ['RightArm', 'RightForeArm', 'RightHand', 'Spine', 'Spine2']) {
    const b = atado.bones['mixamorig:' + nb];
    const q = b.quaternion;
    if (!Number.isFinite(q.x + q.y + q.z + q.w)) qBad += nb + ' ';
  }
  if (bad.length || qBad) {
    console.log(`frame ${f}: NaN en ${bad.map(([n]) => n).join(',')} huesos: ${qBad}`);
    console.log('  ctx:', JSON.stringify({ fase: ctx.strokePhase, tipo: ctx.strokeType,
      bh: ctx.isBackhand, target: ctx.targetHandWorld.toArray().map((x) => +x.toFixed(2)),
      shotSpeedMs: ctx.shotSpeedMs }));
    const poseTxt = JSON.stringify(pose, (k, v) => typeof v === 'number' ? (Number.isFinite(v) ? v : 'NaN') : v);
    console.log('  pose:', poseTxt.slice(0, 600));
    break;
  }
}
console.log('peor dom.z:', JSON.stringify(globalThis.__peorDom));
console.log('fin del barrido');
