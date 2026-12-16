#!/usr/bin/env node
/* CRAZY PING PONG · FASE B · ARNÉS TRACKING VR 3-PUNTOS + AVATAR EN RED
 * =====================================================================
 * Verifica end-to-end contra fuentes y GLBs REALES:
 *   1 · Red v2 (hello2): envío de `av3` desde miAvatar3DId(), recepción vía
 *       onPeerAvatar3D(id) y compatibilidad hacia atrás sin `av3`
 *   2 · Conmutación limpia Mocap IA ↔ Tracking VR (basico y b_female, diestro/zurdo)
 *   3 · Cabeza + cuello reales desde HMD (yaw/pitch/roll sin inversión +
 *       clamp anti-Exorcista)
 *   4 · Agachado real (crouchM): baja cadera y flexiona columna SIN encoger escala
 *   5 · Brazo dominante (agarre + Regla 1 dedos) + brazo libre (2.º mando VR)
 *   6 · Filtro One-Euro: atenúa jitter 30 Hz > 40 % en reposo y sigue sweeps
 *   7 · Cero allocations en modo Tracking VR (12×400 con gc() < 16 KB/lote)
 *   8 · Puente c12_pingponggame.js + Modo Espejo VR (_avActualizarEspejoVR)
 *
 * Uso: node --expose-gc scripts/test_vr_tracking_faseB.mjs
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

globalThis.THREE = THREE;
globalThis.GLTFLoader = GLTFLoader;
globalThis.__pp2DPlay = true;
globalThis.window = globalThis;
globalThis.self = globalThis;
globalThis.requestAnimationFrame = globalThis.requestAnimationFrame || ((fn) => setTimeout(fn, 16));

const mkCanvas2D = () => {
  const ctx = {
    fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, font: '16px sans-serif',
    textAlign: 'left', textBaseline: 'alphabetic',
    save() {}, restore() {}, setTransform() {}, translate() {}, rotate() {}, scale() {},
    clearRect() {}, fillRect() {}, strokeRect() {}, beginPath() {}, closePath() {},
    moveTo() {}, lineTo() {}, arcTo() {}, arc() {}, rect() {}, roundRect() {}, ellipse() {},
    clip() {}, fill() {}, stroke() {}, drawImage() {}, fillText() {}, strokeText() {},
    measureText(s) { return { width: String(s || '').length * 8 }; },
    createLinearGradient() { return { addColorStop() {} }; },
    createRadialGradient() { return { addColorStop() {} }; },
  };
  return { width: 256, height: 128, getContext: () => ctx, style: {} };
};
globalThis.document = {
  hidden: false, visibilityState: 'visible',
  addEventListener() {}, removeEventListener() {}, getElementById: () => null,
  body: { appendChild() {} },
  documentElement: { appendChild() {} },
  createElement: (tag) => (tag === 'canvas' ? mkCanvas2D()
    : { style: {}, addEventListener() {}, appendChild() {}, setAttribute() {} }),
};
{
  const CBS = Symbol('ppImgCbs');
  const mkImg = () => ({
    style: {}, crossOrigin: null, complete: false, naturalWidth: 0, [CBS]: {},
    addEventListener(t, fn) { (this[CBS][t] = this[CBS][t] || []).push(fn); },
    removeEventListener(t, fn) {
      const a = this[CBS][t]; if (a) { const i = a.indexOf(fn); if (i >= 0) a.splice(i, 1); }
    },
    set src(v) { this._ppSrc = v; const a = this[CBS].load || []; setTimeout(() => a.forEach((f) => f()), 0); },
    get src() { return this._ppSrc; },
  });
  globalThis.document.createElementNS = (ns, tag) => (tag === 'img' ? mkImg()
    : globalThis.document.createElement(tag));
}
globalThis.Image = class { constructor() { this.complete = false; this.naturalWidth = 0; } };
try { globalThis.navigator = { userAgent: 'node-vr-track', language: 'es' }; } catch (e) { /* */ }
globalThis.localStorage = {
  _m: new Map(),
  getItem(k) { return this._m.has(k) ? this._m.get(k) : null; },
  setItem(k, v) { this._m.set(k, String(v)); },
  removeItem(k) { this._m.delete(k); },
  clear() { this._m.clear(); },
};
globalThis.addEventListener = () => {};
globalThis.removeEventListener = () => {};

const PUB = (() => {
  for (const c of ['../CrazyPP/public', '../public']) {
    try {
      readFileSync(fileURLToPath(new URL(c + '/assets/avatares/basico.glb', import.meta.url)));
      return fileURLToPath(new URL(c, import.meta.url)).replace(/\\/g, '/');
    } catch (e) { /* */ }
  }
  return fileURLToPath(new URL('../CrazyPP/public', import.meta.url)).replace(/\\/g, '/');
})();

globalThis.fetch = async (url) => {
  const rel = String(url).split('?')[0].replace(/^\/+/, '');
  try {
    const buf = readFileSync(`${PUB}/${rel}`);
    const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
    return {
      ok: true, status: 200,
      async json() { return JSON.parse(buf.toString('utf8')); },
      async arrayBuffer() { return ab; },
    };
  } catch (e) {
    return { ok: false, status: 404, async json() { throw e; }, async arrayBuffer() { throw e; } };
  }
};

const AVIK_MOD = await import(new URL('../src/game/modules/avatar_ik.js', import.meta.url).href);
const NET_MOD = await import(new URL('../src/game/modules/net_engine.js', import.meta.url).href);
const C01 = await import(new URL('../src/game/core/c01_modelos_3d.js', import.meta.url).href);
const C02 = await import(new URL('../src/game/core/c02_cfg_escena.js', import.meta.url).href);
const C07 = await import(new URL('../src/game/core/c07_escena_sala.js', import.meta.url).href);
const C08 = await import(new URL('../src/game/core/c08_hall_hud.js', import.meta.url).href);
const C12 = await import(new URL('../src/game/core/c12_pingponggame.js', import.meta.url).href);

const { NetLink, PPNET, initNetEngine } = NET_MOD;
initNetEngine({
  T: (k) => k,
  DIMS: C02.DIMS,
  mountQuatFor: C01.mountQuatFor || (() => new THREE.Quaternion()),
  PALA_BLADE_Y: C01.PALA_BLADE_Y,
  PALA_GRIP_Y: C01.PALA_GRIP_Y,
  PALA_SCALE: C01.PALA_SCALE,
  VERSION: '3.12.1-AVT2',
});

globalThis.DIMS = C02.DIMS;
const geomCal = {
  calibrated: true, bladeOffX: 0, bladeOffY: 0.1165, bladeOffZ: 0,
  gripOffX: 0, gripOffY: -0.1303, gripOffZ: 0,
};
globalThis.PADDLE_GEOM = geomCal;
window.__PP_PADDLE_GEOM = geomCal;

let ok = 0, fails = 0;
const chk = (c, l) => {
  console.log((c ? '  ✓ ' : '  ✗ FALLO: ') + l);
  if (c) ok++; else fails++;
};

const parseGlb = (rel) => new Promise((resolve, reject) => {
  const buf = readFileSync(`${PUB}/${rel}`);
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  new GLTFLoader().parse(ab, '', resolve, reject);
});

const restoreNames = (sc) => sc.traverse((o) => {
  const org = o.userData && o.userData.name;
  if (typeof org === 'string' && org.indexOf('mixamorig:') === 0) o.name = org;
});

const bindAvatar = async (glbRel, handed = 'right', withClips = true) => {
  const sys = AVIK_MOD.createSkinnedAvatarSystem(THREE);
  const gltf = await parseGlb(glbRel);
  restoreNames(gltf.scene);
  const opts = glbRel.includes('female')
    ? { ...AVIK_MOD.AVATAR_PRESETS.basico, retargetFrom: 'basico' }
    : { ...AVIK_MOD.AVATAR_PRESETS.basico };
  const atado = sys.bindGlbAvatar(gltf.scene, opts);
  const palaGlb = await parseGlb('assets/pala/pala.glb');
  atado.montarPalaNativa(palaGlb.scene.clone(true));
  if (handed === 'left') atado.setHandedness('left');
  if (withClips) {
    const idleG = await parseGlb('assets/avatares/mocap/basico_idle.glb');
    const golpeG = await parseGlb('assets/avatares/mocap/basico_golpe_derechas.glb');
    atado.mocapAdjuntar('idle', idleG);
    atado.mocapAdjuntar('golpe', golpeG);
  }
  return atado;
};

const makeVrCtx = () => ({
  tableCenterZ: -1.6,
  tableHalfLength: 1.37,
  tableHalfWidth: 0.7625,
  tableTopY: 0.76,
  sideSign: -1,
  vrTrackActive: true,
  remoteHeadWorld: new THREE.Vector3(0, 1.67, -3.22),
  remoteHeadQuat: new THREE.Quaternion(),
  targetHandWorld: new THREE.Vector3(-0.28, 1.00, -2.85),
  targetHandQuat: new THREE.Quaternion(),
  paddleHandleToBladeDirW: new THREE.Vector3(0.15, 0.96, 0.22).normalize(),
  paddleForehandNormalW: new THREE.Vector3(0, 0, 1),
  paddleBladeCenterW: new THREE.Vector3(-0.28, 1.00, -2.85).addScaledVector(
    new THREE.Vector3(0.15, 0.96, 0.22).normalize(), 0.1303),
  paddleCanonQuatW: new THREE.Quaternion(),
  paddleGripCanonW: new THREE.Vector3(),
  remoteOffHandWorld: new THREE.Vector3(0.24, 1.04, -2.88),
  remoteOffHandQuat: new THREE.Quaternion(),
  remoteOffHandValid: true,
  ballPosWorld: null,
  strokePhase: 'idle',
  strokeType: 'drive',
  isBackhand: false,
  tossLift: 0,
  shotSpeedMs: 5,
  serveStage: 'none',
  serveSpotW: new THREE.Vector3(),
  playerHeadWorld: new THREE.Vector3(),
  gazeHmdK: 0,
  offHandMood: '',
  moodRestante: 0,
  prevScoreP: 0,
  prevScoreA: 0,
  predictPosWorld: new THREE.Vector3(),
  predictValid: false,
  predictT: 0,
  serveStrikeW: new THREE.Vector3(),
  serveStrikeValid: false,
  serveTossRem: 1.0,
  _remoteHeadQuatBuf: new THREE.Quaternion(),
});

const getMeshFrontAndNose = (atado) => {
  atado.root.updateMatrixWorld(true);
  const head = atado.bones['mixamorig:Head'];
  const hPos = new THREE.Vector3();
  head.getWorldPosition(hPos);
  // Punto anatómico frontal en nariz (en frame local de root a bind: rostro apunta +Z; medimos eje de cabeza respecto a su pose bind!)
  // Medimos la orientación relativa entre el frame actual de Head y su frame bind en world-root=0!
  const qHeadW = new THREE.Quaternion();
  head.getWorldQuaternion(qHeadW);
  return { head, hPos, qHeadW };
};

// ─────────────────────────────────────────────────────────────────────
console.log('\n— 1 · Red v2 (hello2): envío y recepción de `av3`');
{
  let sent = null;
  let recvAv3 = '';
  const fakeLink = Object.create(NetLink.prototype);
  fakeLink._fastOpen = true;
  fakeLink._relOpen = true;
  fakeLink.v2 = 'pending';
  fakeLink.online = true;
  fakeLink._helloDone = false;
  fakeLink._helloTO = null;
  fakeLink.sendRel = (m) => { sent = m; };
  fakeLink.game = {
    bolaSkin: 'plasma',
    palaSkinPropia: () => 'carbono',
    miAvatar3DId: () => 'female',
    hallProfile: () => ({}),
    onPeerAvatar3D: (id) => { recvAv3 = id; },
  };
  fakeLink._v2ChannelsUp();
  chk(Boolean(sent && sent.k === 'hello2' && sent.av3 === 'female'),
    `hello2 emite av3="${sent && sent.av3}" desde miAvatar3DId()`);

  fakeLink._onRel({ k: 'hello2', v: PPNET.VP.PROTO, ph: PPNET.VP.PHYS, b: '3.12.1-AVT2', av3: 'zurdo_pro' });
  chk(recvAv3 === 'zurdo_pro', `_onRel entrega onPeerAvatar3D("${recvAv3}")`);

  // Peer antiguo sin av3 ni crash
  fakeLink._helloDone = false;
  recvAv3 = 'intacto';
  let noCrash = true;
  try {
    fakeLink._onRel({ k: 'hello2', v: PPNET.VP.PROTO, ph: PPNET.VP.PHYS, b: '3.10.0' });
  } catch (e) { noCrash = false; }
  chk(noCrash && recvAv3 === 'intacto', 'peer antiguo sin campo av3 es tolerado sin errores');
}

// ─────────────────────────────────────────────────────────────────────
console.log('\n— 2 · Conmutación Mocap IA ↔ Tracking VR (basico y b_female, diestro/zurdo)');
for (const [label, file, hand] of [
  ['basico diestro', 'assets/avatares/basico.glb', 'right'],
  ['basico zurdo', 'assets/avatares/basico.glb', 'left'],
  ['b_female diestro', 'assets/avatares/b_female.glb', 'right'],
  ['b_female zurdo', 'assets/avatares/b_female.glb', 'left'],
]) {
  const atado = await bindAvatar(file, hand, true);
  const ctx = makeVrCtx();
  if (hand === 'left') {
    ctx.targetHandWorld.set(0.28, 1.00, -2.85);
    ctx.paddleBladeCenterW.set(0.28, 1.13, -2.85);
    ctx.remoteOffHandWorld.set(-0.24, 1.04, -2.88);
  }
  ctx.vrTrackActive = false;
  for (let i = 0; i < 15; i++) atado.update(1 / 60, ctx);
  chk(atado.getUltimaPose().vrTrack === false, `${label}: empieza en Mocap (vrTrack=false)`);

  ctx.vrTrackActive = true;
  for (let i = 0; i < 20; i++) atado.update(1 / 60, ctx);
  const stVr = atado.getUltimaPose();
  let nanFound = false;
  atado.root.traverse((o) => {
    if (Number.isNaN(o.position.x) || Number.isNaN(o.quaternion.x)) nanFound = true;
  });
  chk(stVr.vrTrack === true && !nanFound, `${label}: conmuta a Tracking VR limpio sin NaN`);

  ctx.vrTrackActive = false;
  for (let i = 0; i < 20; i++) atado.update(1 / 60, ctx);
  chk(atado.getUltimaPose().vrTrack === false && atado.mocapEstado().activo === 'idle',
    `${label}: retorna a idle Mocap sin errores`);
}

// ─────────────────────────────────────────────────────────────────────
console.log('\n— 3 · Cabeza + cuello reales desde HMD (yaw/pitch/roll + anti-Exorcista)');
{
  const atado = await bindAvatar('assets/avatares/basico.glb', 'right', false);
  const ctx = makeVrCtx();
  for (let i = 0; i < 25; i++) atado.update(1 / 60, ctx);
  const { qHeadW: qBase } = getMeshFrontAndNose(atado);

  // Al girar cabeza hacia yaw +35° (+X en mundo porque avatar mira a +Z):
  // medimos el cambio relativo qNow * inv(qBase) aplicando sobre (0,0,1)!
  const euler = new THREE.Euler(0, 35 * Math.PI / 180, 0, 'YXZ');
  ctx.remoteHeadQuat.setFromEuler(euler);
  for (let i = 0; i < 40; i++) atado.update(1 / 60, ctx);
  const { qHeadW: qYawPos } = getMeshFrontAndNose(atado);
  const qDeltaPos = qYawPos.clone().multiply(qBase.clone().invert());
  const gazePos = new THREE.Vector3(0, 0, 1).applyQuaternion(qDeltaPos).normalize();
  const expectedPos = new THREE.Vector3(0, 0, 1).applyEuler(euler).normalize();
  chk(gazePos.x > 0.35 && gazePos.dot(expectedPos) > 0.85,
    `yaw +35° mira al lado correcto (+X): gaze=(${gazePos.x.toFixed(2)},${gazePos.y.toFixed(2)},${gazePos.z.toFixed(2)}), dot=${gazePos.dot(expectedPos).toFixed(3)}`);

  // Pitch abajo +20° (YXZ: pitch>0 mira abajo -Y)
  euler.set(20 * Math.PI / 180, 0, 0, 'YXZ');
  ctx.remoteHeadQuat.setFromEuler(euler);
  for (let i = 0; i < 40; i++) atado.update(1 / 60, ctx);
  const { qHeadW: qPitch } = getMeshFrontAndNose(atado);
  const gazePitch = new THREE.Vector3(0, 0, 1).applyQuaternion(qPitch.clone().multiply(qBase.clone().invert())).normalize();
  const expectedPitch = new THREE.Vector3(0, 0, 1).applyEuler(euler).normalize();
  chk(gazePitch.y < -0.20 && gazePitch.dot(expectedPitch) > 0.85,
    `pitch +20° asiente abajo (-Y): gazeY=${gazePitch.y.toFixed(2)}, dot=${gazePitch.dot(expectedPitch).toFixed(3)}`);

  // Giro extremo 180° atrás (anti-Exorcista: nunca mira hacia atrás del torso)
  euler.set(0, Math.PI, 0, 'YXZ');
  ctx.remoteHeadQuat.setFromEuler(euler);
  for (let i = 0; i < 40; i++) atado.update(1 / 60, ctx);
  const { qHeadW: q180 } = getMeshFrontAndNose(atado);
  const qRootW = new THREE.Quaternion();
  atado.root.getWorldQuaternion(qRootW);
  const torsoFwd = new THREE.Vector3(0, 0, 1).applyQuaternion(qRootW).normalize();
  const headFwd = new THREE.Vector3(0, 0, 1).applyQuaternion(q180.clone().multiply(qBase.clone().invert())).normalize();
  chk(torsoFwd.dot(headFwd) > 0.40,
    `anti-Exorcista con giro 180°: dot(torso, cabeza)=${torsoFwd.dot(headFwd).toFixed(3)} > 0.40`);
}

// ─────────────────────────────────────────────────────────────────────
console.log('\n— 4 · Agachado real (crouchM): baja cadera sin encoger escala');
{
  const atado = await bindAvatar('assets/avatares/basico.glb', 'right', false);
  const ctx = makeVrCtx();
  ctx.remoteHeadWorld.set(0, 1.68, -3.22);
  for (let i = 0; i < 20; i++) atado.update(1 / 60, ctx);
  const holder = atado.root.getObjectByName('pp_avatar_model_holder');
  const scaleStand = holder.scale.y;
  const hipYStand = atado.root.position.y;

  // Jugador se agacha 30 cm
  ctx.remoteHeadWorld.set(0, 1.38, -3.22);
  for (let i = 0; i < 45; i++) atado.update(1 / 60, ctx);
  const scaleCrouch = holder.scale.y;
  const hipYCrouch = atado.root.position.y;
  const pVr = atado.getUltimaPose();
  chk(Math.abs(scaleCrouch - scaleStand) < 1e-4,
    `escala corporal constante al agacharse (${scaleStand.toFixed(4)} vs ${scaleCrouch.toFixed(4)})`);
  chk(hipYCrouch < hipYStand - 0.16 && Math.abs(pVr.crouchM - 0.30) < 0.04,
    `cadera baja real (${hipYStand.toFixed(3)} -> ${hipYCrouch.toFixed(3)}m), crouchM=${pVr.crouchM}m`);
}

// ─────────────────────────────────────────────────────────────────────
console.log('\n— 5 · Brazo dominante (Regla 1) + brazo libre 2.º mando VR (guardia, saque alto, saludo)');
{
  const atado = await bindAvatar('assets/avatares/basico.glb', 'right', false);
  const fingerRest = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky']
    .flatMap((d) => [1, 2, 3, 4].map((j) => `mixamorig:RightHand${d}${j}`))
    .filter((k) => atado.bones[k])
    .map((k) => [k, atado.bones[k].quaternion.clone()]);
  const ctx = makeVrCtx();
  ctx.remoteHeadWorld.set(0, 1.67, -3.12);
  ctx.strokePhase = 'swing';
  // Marco real de agarre Quest (derecha anatómica qRot = R_y(pi) · Euler(0.15,-0.55,-0.20) · MOUNT_QUAT_RIGHT)
  const qVis5 = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.15, -0.55, -0.20)).multiply(C02.mountQuatFor('right'));
  const qRot5 = new THREE.Quaternion(0, 1, 0, 0).multiply(qVis5);
  const dir5 = new THREE.Vector3(0, 1, 0).applyQuaternion(qRot5);
  const norm5 = new THREE.Vector3(0, 0, 1).applyQuaternion(qRot5);
  ctx.targetHandWorld.set(-0.36, 1.05, -2.86);
  ctx.paddleGripCanonW.copy(ctx.targetHandWorld);
  ctx.paddleCanonQuatW.copy(qRot5);
  ctx.paddleHandleToBladeDirW.copy(dir5);
  ctx.paddleForehandNormalW.copy(norm5);
  ctx.paddleBladeCenterW.copy(ctx.targetHandWorld).addScaledVector(dir5, 0.1165);

  // Probar 3 poses del brazo libre dentro de alcance
  const posesOff = [
    ['guardia', new THREE.Vector3(0.24, 1.08, -2.90)],
    ['saque alto', new THREE.Vector3(0.20, 1.44, -2.88)],
    ['saludo lateral', new THREE.Vector3(0.38, 1.30, -2.95)],
  ];
  for (const [lbl, tgtOff] of posesOff) {
    ctx.remoteOffHandWorld.copy(tgtOff);
    for (let i = 0; i < 45; i++) atado.update(1 / 60, ctx);
    atado.root.updateMatrixWorld(true);
    const lHandPos = new THREE.Vector3();
    atado.bones['mixamorig:LeftHand'].getWorldPosition(lHandPos);
    const u5 = atado.getUltimaPose();
    const errOffCm = lHandPos.distanceTo(tgtOff) * 100;
    const sockErrCm = u5.socketW.distanceTo(ctx.targetHandWorld) * 100;
    const errDomCm = u5.clonGomaW.distanceTo(ctx.paddleBladeCenterW) * 100;
    chk(errOffCm < 3.0 && sockErrCm < 5.0 && errDomCm < 5.0 && u5.munecaAngDeg < 45,
      `3-puntos "${lbl}": mano libre err=${errOffCm.toFixed(2)} cm (<3), socket err=${sockErrCm.toFixed(2)} cm (<5), goma dom err=${errDomCm.toFixed(2)} cm (<5), muñeca=${u5.munecaAngDeg}° (<45°)`);
  }
  let maxFingerErr = 0, worstFinger = '';
  for (const [k, q0] of fingerRest) {
    const err = atado.bones[k].quaternion.angleTo(q0);
    if (err > maxFingerErr) { maxFingerErr = err; worstFinger = k; }
  }
  chk(maxFingerErr < 1e-3, `Regla 1 dedos diestros intacta en Tracking VR: maxErr=${maxFingerErr.toExponential(1)} (${worstFinger})`);

  // Sin 2.º mando tracked cae a guardia suave
  ctx.remoteOffHandValid = false;
  for (let i = 0; i < 30; i++) atado.update(1 / 60, ctx);
  chk(atado.getUltimaPose().offHandLocalZ > 0.08, 'sin 2.º mando vuelve a guardia delante del torso');
}

// ─────────────────────────────────────────────────────────────────────
console.log('\n— 6 · Filtro One-Euro: suavizado de jitter 30 Hz y respuesta rápida');
{
  const atado = await bindAvatar('assets/avatares/basico.glb', 'right', false);
  const ctx = makeVrCtx();
  for (let i = 0; i < 20; i++) atado.update(1 / 60, ctx);

  // Jitter ±1.5 cm en Z de la mano libre a 30 Hz (alternando cada 2 frames a 60 Hz)
  let outMin = Infinity, outMax = -Infinity;
  const baseZ = -2.90;
  const lPos = new THREE.Vector3();
  for (let i = 0; i < 80; i++) {
    const sign = (Math.floor(i / 2) % 2 === 0) ? 1 : -1;
    const zIn = baseZ + sign * 0.015;
    ctx.remoteOffHandWorld.set(0.24, 1.08, zIn);
    atado.update(1 / 60, ctx);
    atado.root.updateMatrixWorld(true);
    atado.bones['mixamorig:LeftHand'].getWorldPosition(lPos);
    if (i >= 30) {
      outMin = Math.min(outMin, lPos.z);
      outMax = Math.max(outMax, lPos.z);
    }
  }
  const inPP = 0.030;
  const outPP = outMax - outMin;
  const atten = 1 - outPP / inPP;
  chk(atten > 0.40,
    `One-Euro atenúa jitter 30 Hz en reposo un ${(atten * 100).toFixed(1)}% (>40% · in=${(inPP * 100).toFixed(2)}cm pp -> out=${(outPP * 100).toFixed(2)}cm pp)`);
}

// ─────────────────────────────────────────────────────────────────────
console.log('\n— 7 · Cero allocations en modo Tracking VR (12 lotes × 400 frames)');
{
  const atado = await bindAvatar('assets/avatares/basico.glb', 'right', false);
  const ctx = makeVrCtx();
  ctx.remoteOffHandQuat = new THREE.Quaternion();
  for (let i = 0; i < 30; i++) atado.update(1 / 60, ctx);
  let peor = 0;
  const lotes = [];
  for (let l = 0; l < 12; l++) {
    if (globalThis.gc) globalThis.gc();
    const b0 = process.memoryUsage().heapUsed;
    for (let i = 0; i < 400; i++) {
      ctx.remoteHeadWorld.x = 0.05 * Math.sin(i * 0.1);
      ctx.remoteOffHandWorld.y = 1.05 + 0.1 * Math.cos(i * 0.1);
      atado.update(1 / 60, ctx);
    }
    if (globalThis.gc) globalThis.gc();
    const kb = (process.memoryUsage().heapUsed - b0) / 1024;
    lotes.push(kb);
    if (kb > peor) peor = kb;
  }
  lotes.sort((a, b) => a - b);
  const medianaKb = (lotes[5] + lotes[6]) * 0.5;
  chk(medianaKb < 16, `cero allocations en VR Tracking: mediana ${medianaKb.toFixed(1)} KB/lote (< 16 KB)`);
}

// ─────────────────────────────────────────────────────────────────────
console.log('\n— 8 · Puente c12_pingponggame.js + Modo Espejo VR');
{
  const pg = C12.PingPongGame.prototype;
  const atado = await bindAvatar('assets/avatares/basico.glb', 'right', false);
  const rig = new THREE.Group();
  rig.add(atado.root);
  const m = {
    rig,
    net: { online: false, v2: 'pending', avatarStaleMs: () => 999 },
    rules: { state: 'rally', scorePlayer: 0, scoreAi: 0, server: 'player' },
    ai: { pos: new THREE.Vector3(0, 1.0, -3.22), facingYaw: 0 },
    aiPaddleMesh: new THREE.Group(),
    aiServeSpot: new THREE.Vector3(0, 1.0, -3.1),
    camera: { position: new THREE.Vector3(0.12, 1.66, 0.90), quaternion: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.25, 0, 'YXZ')) },
    grips: [
      { position: new THREE.Vector3(-0.22, 1.08, 0.55), quaternion: new THREE.Quaternion() },
      { position: new THREE.Vector3(0.28, 1.02, 0.50), quaternion: new THREE.Quaternion() },
    ],
    paddleHand: 1,
    handOf: ['left', 'right'],
    paddleMounts: [
      { quaternion: C02.mountQuatFor('left'), position: new THREE.Vector3() },
      { quaternion: C02.mountQuatFor('right'), position: new THREE.Vector3() },
    ],
    renderer: { xr: { isPresenting: true, getCamera: () => m.camera } },
    ball: { pos: new THREE.Vector3(0, 1, 0), vel: new THREE.Vector3(0, 0, 1) },
    ballMesh: { position: new THREE.Vector3() },
    inHall: false, trainV3: false, calibPala: false, doblesActivo: false,
    champs: null,
    _avRootX: 0, _avRootZ: 0, _avRootIni: false, _avYaw: 0, _avPitch: 0, _avRoll: 0,
    _avFH: 1, _avHeadYaw: 0, _avHeadPitch: 0, _avT: 0,
    _avPeerHead: null, _avPeerT: 0,
    _avPeerHeadQ: new THREE.Quaternion(),
    _avPeerOffPos: new THREE.Vector3(),
    _avPeerOffQ: new THREE.Quaternion(),
    _avPeerOffValid: false,
    _avPeerHanded: 'right',
    _avPeerHandedApplied: '',
    _peerAvatar3DId: null,
    _avVrMirror: true,
    _avMirrorTmpP: new THREE.Vector3(),
    _avMirrorTmpQ: new THREE.Quaternion(),
    _avMirrorFlipY: new THREE.Quaternion(0, 1, 0, 0),
    _avPalaMarco: {
      gripLocal: new THREE.Vector3(0, -0.1303, 0),
      dirLocal: new THREE.Vector3(0, 1, 0),
      normalLocal: new THREE.Vector3(0, 0, 1),
      distBlade: 0.1303,
      listo: true,
    },
    _avat: C07.createAvatarRival(),
    telemPanel: C08.createTelemPanel(),
    _avatGlb: {
      listo: true, atado, root: atado.root, palaClon: atado.root, presetId: 'basico', skinId: 'basico',
      skins: { basico: { id: 'basico', url: 'assets/avatares/basico.glb' }, female: { id: 'female', url: 'assets/avatares/b_female.glb' } },
      ctx: makeVrCtx(),
    },
    _medirMarcoPala: pg._medirMarcoPala,
    _telemVisible: () => false,
    _mcIndicadorTick() {},
    _avCargarSkin(ctrl, id) { ctrl._requestedSkin = id; },
    miAvatar3DId: () => 'basico',
    onPeerAvatar3D: pg.onPeerAvatar3D,
    _avActualizarEspejoVR: pg._avActualizarEspejoVR,
    _avatarTick: pg._avatarTick,
  };
  m._avatGlb.ctx._remoteHeadQuatBuf = new THREE.Quaternion();

  // Espejo VR (incluida rotación real 180° qRot = qConj · Ry(pi) en _avatarTick)
  for (let i = 0; i < 30; i++) {
    m._avActualizarEspejoVR(1 / 60);
    m._avatarTick(1 / 60);
  }
  const qVisExp = m.grips[1].quaternion.clone().multiply(C02.mountQuatFor('right'));
  const qRotExp = new THREE.Quaternion(0, 1, 0, 0).multiply(qVisExp);
  const expDirW = new THREE.Vector3(0, 1, 0).applyQuaternion(qRotExp);
  const expNormW = new THREE.Vector3(0, 0, 1).applyQuaternion(qRotExp);
  chk(m._avatGlb.ctx.vrTrackActive === true && m._avatGlb.ctx.remoteHeadQuat !== null &&
      m._avatGlb.ctx.remoteOffHandValid === true && Math.abs(m._avPeerHead.x - (-0.12)) < 1e-4 &&
      m._avatGlb.ctx.paddleHandleToBladeDirW.dot(expDirW) > 0.99 &&
      m._avatGlb.ctx.paddleForehandNormalW.dot(expNormW) > 0.99,
  `vrMirror espeja 3 puntos + pala qRot a _avatGlb.ctx (headX=${m._avPeerHead.x.toFixed(2)}, dotDir=${m._avatGlb.ctx.paddleHandleToBladeDirW.dot(expDirW).toFixed(3)}, dotNorm=${m._avatGlb.ctx.paddleForehandNormalW.dot(expNormW).toFixed(3)})`);

  // onPeerAvatar3D no toca localStorage.pp_avatar_skin
  localStorage.setItem('pp_avatar_skin', 'basico');
  m._avVrMirror = false;
  m.net.online = true;
  m.onPeerAvatar3D('female');
  chk(m._avatGlb._requestedSkin === 'female' && localStorage.getItem('pp_avatar_skin') === 'basico',
    `onPeerAvatar3D("female") pide skin del rival sin pisar pp_avatar_skin (${localStorage.getItem('pp_avatar_skin')})`);

  // Al salir de online restaura skin IA local
  m.net.online = false;
  m._avatarTick(1 / 60);
  chk(m._peerAvatar3DId === null && m._avatGlb.ctx.vrTrackActive === false && m._avatGlb.ctx.remoteHeadQuat === null,
    'al desconectar online restaura modo IA (vrTrackActive=false, remoteHeadQuat=null)');
}

// ─────────────────────────────────────────────────────────────────────
console.log('\n— 9 · Orientación real 6-DoF pala VR (qRot) + continuidad suave del codo (regresión espejo_vR)');
{
  const run6DofHand = async (hand) => {
    const atado = await bindAvatar('assets/avatares/basico.glb', hand, false);
    const sx = hand === 'right' ? 1 : -1;
    const qMount = C02.mountQuatFor(hand);
    const qFlip = new THREE.Quaternion(0, 1, 0, 0);
    const poses = [
      ['neutral', new THREE.Euler(0, 0, 0), new THREE.Vector3(0.24 * sx, 1.02, -0.25), 0.90, 0.90],
      ['forehand', new THREE.Euler(0.15, -0.55 * sx, -0.20 * sx), new THREE.Vector3(0.40 * sx, 1.05, -0.32), 0.90, 0.90],
      ['backhand', new THREE.Euler(0.10, 0.65 * sx, 0.25 * sx), new THREE.Vector3(-0.08 * sx, 1.06, -0.35), 0.90, 0.90],
      ['chop_open', new THREE.Euler(-0.35, 0.20 * sx, -0.40 * sx), new THREE.Vector3(0.15 * sx, 0.96, -0.30), 0.90, 0.90],
      ['flat_horiz', new THREE.Euler(0, 0, (Math.PI / 2) * sx), new THREE.Vector3(0.20 * sx, 1.00, -0.28), 0.78, 0.85],
      ['high_over', new THREE.Euler(0.55, -0.20 * sx, 0), new THREE.Vector3(0.26 * sx, 1.50, -0.22), hand === 'right' ? 0.75 : 0.60, hand === 'right' ? 0.85 : 0.75],
    ];
    for (const [lbl, eu, gPos, minDotY, minDotZ] of poses) {
      const qVis = new THREE.Quaternion().setFromEuler(eu).multiply(qMount);
      const qConj = new THREE.Quaternion(-qVis.x, qVis.y, -qVis.z, qVis.w);
      const qRot = qConj.clone().multiply(qFlip);
      const bladeY = new THREE.Vector3(0, 1, 0).applyQuaternion(qRot);
      const faceZ = new THREE.Vector3(0, 0, 1).applyQuaternion(qRot);
      const gripW = new THREE.Vector3(-gPos.x, gPos.y, -3.2 - gPos.z);
      const ctx = makeVrCtx();
      ctx.remoteHeadWorld.set(0, 1.67, -3.30);
      ctx.remoteOffHandWorld.set(-0.22 * sx, 1.02, -2.95);
      ctx.paddleBladeCenterW.set(0, 0, 0);
      ctx.targetHandWorld.copy(gripW);
      ctx.paddleHandleToBladeDirW.copy(bladeY);
      ctx.paddleForehandNormalW.copy(faceZ);
      ctx.paddleCanonQuatW.copy(qRot);
      ctx.paddleGripCanonW.copy(gripW);
      ctx.strokePhase = 'swing';
      for (let i = 0; i < 45; i++) atado.update(1 / 60, ctx);
      const u = atado.getUltimaPose();
      const dY = u.clonEjeYW.dot(bladeY);
      const dZ = u.clonNormalW.dot(faceZ);
      chk(dY >= minDotY && dZ >= minDotZ && u.munecaAngDeg < 45,
        `6-DoF ${hand} "${lbl}": dotY=${dY.toFixed(3)} (>=${minDotY}), dotZ=${dZ.toFixed(3)} (>=${minDotZ}), muñeca=${u.munecaAngDeg}° (<45°)`);
    }
  };
  await run6DofHand('right');
  await run6DofHand('left');

  // Barrido continuo 120 frames (forehand -> backhand -> high -> flat_horiz -> neutral): codo sin saltos caóticos
  const atSw = await bindAvatar('assets/avatares/basico.glb', 'right', false);
  const qM = C02.mountQuatFor('right');
  const qFlip = new THREE.Quaternion(0, 1, 0, 0);
  const keys = [
    [new THREE.Euler(0.15, -0.55, -0.20), new THREE.Vector3(0.40, 1.05, -0.32)],
    [new THREE.Euler(0.10, 0.65, 0.25), new THREE.Vector3(-0.08, 1.06, -0.35)],
    [new THREE.Euler(0.55, -0.20, 0), new THREE.Vector3(0.26, 1.50, -0.22)],
    [new THREE.Euler(0, 0, Math.PI / 2), new THREE.Vector3(0.20, 1.00, -0.28)],
    [new THREE.Euler(0, 0, 0), new THREE.Vector3(0.24, 1.02, -0.25)],
  ];
  const ctxSw = makeVrCtx();
  ctxSw.remoteHeadWorld.set(0, 1.67, -3.30);
  ctxSw.remoteOffHandWorld.set(-0.22, 1.02, -2.95);
  ctxSw.strokePhase = 'swing';
  const prevElbow = new THREE.Vector3();
  let maxJumpCm = 0;
  for (let f = 0; f <= 120; f++) {
    const tSeg = (f / 120) * (keys.length - 1);
    const idx = Math.min(keys.length - 2, Math.floor(tSeg));
    const al = tSeg - idx;
    const qA = new THREE.Quaternion().setFromEuler(keys[idx][0]);
    const qB = new THREE.Quaternion().setFromEuler(keys[idx + 1][0]);
    const qVis = qA.slerp(qB, al).multiply(qM);
    const qConj = new THREE.Quaternion(-qVis.x, qVis.y, -qVis.z, qVis.w);
    const qRot = qConj.multiply(qFlip);
    const gPos = new THREE.Vector3().lerpVectors(keys[idx][1], keys[idx + 1][1], al);
    const bladeY = new THREE.Vector3(0, 1, 0).applyQuaternion(qRot);
    const faceZ = new THREE.Vector3(0, 0, 1).applyQuaternion(qRot);
    const gripW = new THREE.Vector3(-gPos.x, gPos.y, -3.2 - gPos.z);
    ctxSw.paddleBladeCenterW.set(0, 0, 0);
    ctxSw.targetHandWorld.copy(gripW);
    ctxSw.paddleHandleToBladeDirW.copy(bladeY);
    ctxSw.paddleForehandNormalW.copy(faceZ);
    ctxSw.paddleCanonQuatW.copy(qRot);
    ctxSw.paddleGripCanonW.copy(gripW);
    atSw.update(1 / 60, ctxSw);
    const uSw = atSw.getUltimaPose();
    if (f >= 5) {
      const jumpCm = uSw.elbowDomW.distanceTo(prevElbow) * 100;
      if (jumpCm > maxJumpCm) maxJumpCm = jumpCm;
    }
    prevElbow.copy(uSw.elbowDomW);
  }
  chk(maxJumpCm < 3.5, `continuidad codo VR 120 frames sin saltos caóticos: maxJump=${maxJumpCm.toFixed(2)} cm/frame (<3.5)`);
}

// ─────────────────────────────────────────────────────────────────────
console.log('\n— 10 · Anti-penetración brazos↔tronco + Saque VR palma arriba (regresión saque.mp4)');
{
  const checkTorsoClear = (atado, boneName, label) => {
    const pW = new THREE.Vector3();
    atado.bones[boneName].getWorldPosition(pW);
    const loc = atado.root.worldToLocal(pW.clone());
    // pecho medido de basico/b_female vive en |x|<=0.18, z in [-0.18, +0.116]
    const dEllip = Math.hypot(loc.x / 0.18, (loc.z - (-0.02)) / 0.165);
    chk(dEllip >= 0.95 || loc.z >= 0.15,
      `${label} fuera del tronco: rootLocal=(${loc.x.toFixed(3)}, ${loc.y.toFixed(3)}, ${loc.z.toFixed(3)}), dEllip=${dEllip.toFixed(2)}`);
  };

  for (const [tag, glb] of [['basico', 'assets/avatares/basico.glb'], ['b_female', 'assets/avatares/b_female.glb']]) {
    const atT = await bindAvatar(glb, 'right', false);
    const ctxT = makeVrCtx();
    ctxT.remoteHeadWorld.set(0, 1.67, -3.12);
    // Forzar objetivos pegados dentro del esternón/pecho para verificar la repulsión del tronco
    const qRotT = new THREE.Quaternion(0, 1, 0, 0).multiply(C02.mountQuatFor('right'));
    const dirT = new THREE.Vector3(0, 1, 0).applyQuaternion(qRotT);
    const normT = new THREE.Vector3(0, 0, 1).applyQuaternion(qRotT);
    ctxT.targetHandWorld.set(-0.04, 1.18, -3.20);
    ctxT.paddleGripCanonW.copy(ctxT.targetHandWorld);
    ctxT.paddleCanonQuatW.copy(qRotT);
    ctxT.paddleHandleToBladeDirW.copy(dirT);
    ctxT.paddleForehandNormalW.copy(normT);
    ctxT.paddleBladeCenterW.copy(ctxT.targetHandWorld).addScaledVector(dirT, 0.1165);
    ctxT.remoteOffHandWorld.set(0.04, 1.14, -3.20);
    ctxT.remoteOffHandValid = true;
    ctxT.strokePhase = 'swing';
    for (let i = 0; i < 40; i++) atT.update(1 / 60, ctxT);
    atT.root.updateMatrixWorld(true);
    checkTorsoClear(atT, 'mixamorig:RightHand', `${tag} domHand`);
    checkTorsoClear(atT, 'mixamorig:LeftHand', `${tag} offHand`);
    const rEl = new THREE.Vector3(), rWr = new THREE.Vector3();
    atT.bones['mixamorig:RightForeArm'].getWorldPosition(rEl);
    atT.bones['mixamorig:RightHand'].getWorldPosition(rWr);
    const midDom = atT.root.worldToLocal(rEl.add(rWr).multiplyScalar(0.5));
    const dMid = Math.hypot(midDom.x / 0.175, (midDom.z - (-0.02)) / 0.155);
    chk(dMid >= 0.92 || midDom.z >= 0.14,
      `${tag} antebrazo dom fuera del pecho: local=(${midDom.x.toFixed(3)},${midDom.y.toFixed(3)},${midDom.z.toFixed(3)}), dEllip=${dMid.toFixed(2)}`);
  }

  // Saque VR: mano libre cerca del pecho se proyecta adelante-afuera con palma arriba y dedos en serve_cup/release
  const atSv = await bindAvatar('assets/avatares/basico.glb', 'right', false);
  const fingerR = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky']
    .flatMap((d) => [1, 2, 3, 4].map((j) => `mixamorig:RightHand${d}${j}`))
    .filter((k) => atSv.bones[k])
    .map((k) => [k, atSv.bones[k].quaternion.clone()]);
  const ctxSv = makeVrCtx();
  ctxSv.remoteHeadWorld.set(0, 1.67, -3.12);
  ctxSv.remoteOffHandWorld.set(0.03, 0.96, -3.16);
  ctxSv.remoteOffHandValid = true;
  ctxSv.serveStage = 'hold';
  for (let i = 0; i < 45; i++) atSv.update(1 / 60, ctxSv);
  atSv.root.updateMatrixWorld(true);
  const uHold = atSv.getUltimaPose();
  const lWrW = new THREE.Vector3(), pM1W = new THREE.Vector3();
  atSv.bones['mixamorig:LeftHand'].getWorldPosition(lWrW);
  atSv.bones['mixamorig:LeftHandMiddle1'].getWorldPosition(pM1W);
  const ballLoc = atSv.root.worldToLocal(uHold.leftBallW.clone());
  chk(uHold.izqPose === 'serve_cup' && uHold.leftBallValid && ballLoc.z >= 0.22 && lWrW.y >= 1.00 && uHold.leftBallW.y > pM1W.y + 0.015,
    `saque VR hold palma arriba visible: izqPose=${uHold.izqPose}, wristY=${lWrW.y.toFixed(2)}m (>=1.00), ballLocalZ=${ballLoc.z.toFixed(3)}m (>=0.22), dySobreNudillos=${((uHold.leftBallW.y - pM1W.y) * 100).toFixed(1)}cm (>1.5)`);

  ctxSv.serveStage = 'toss';
  ctxSv.tossLift = 0.55;
  for (let i = 0; i < 20; i++) atSv.update(1 / 60, ctxSv);
  const uToss = atSv.getUltimaPose();
  chk(uToss.izqPose === 'serve_release', `saque VR toss abre dedos: izqPose=${uToss.izqPose}`);

  let maxR1 = 0;
  for (const [k, q0] of fingerR) {
    const e = atSv.bones[k].quaternion.angleTo(q0);
    if (e > maxR1) maxR1 = e;
  }
  chk(maxR1 < 1e-3, `Regla 1 dedos dom intacta durante saque VR: maxErr=${maxR1.toExponential(1)}`);

  // Puente c12: ?vrmirror=1 activa serveStage='hold'/'toss' y _avMirrorBall visible
  const pg = C12.PingPongGame.prototype;
  const rigSv = new THREE.Group();
  rigSv.add(atSv.root);
  const mSv = {
    rig: rigSv,
    net: { online: false, v2: 'pending', avatarStaleMs: () => 999 },
    rules: { state: 'serve', scorePlayer: 0, scoreAi: 0, server: 'player' },
    tossed: false,
    ai: { pos: new THREE.Vector3(0, 1.0, -3.22), facingYaw: 0 },
    aiPaddleMesh: new THREE.Group(),
    aiServeSpot: new THREE.Vector3(0, 1.0, -3.1),
    camera: { position: new THREE.Vector3(0, 1.66, 0.90), quaternion: new THREE.Quaternion() },
    grips: [
      { position: new THREE.Vector3(-0.18, 0.96, 0.72), quaternion: new THREE.Quaternion() },
      { position: new THREE.Vector3(0.28, 1.02, 0.55), quaternion: new THREE.Quaternion() },
    ],
    paddleHand: 1,
    handOf: ['left', 'right'],
    paddleMounts: [
      { quaternion: C02.mountQuatFor('left'), position: new THREE.Vector3() },
      { quaternion: C02.mountQuatFor('right'), position: new THREE.Vector3() },
    ],
    renderer: { xr: { isPresenting: true, getCamera: () => mSv.camera } },
    ball: { pos: new THREE.Vector3(-0.18, 1.25, 0.72), vel: new THREE.Vector3(0, 1.2, 0) },
    ballMesh: { position: new THREE.Vector3(-0.18, 0.98, 0.72) },
    inHall: false, trainV3: false, calibPala: false, doblesActivo: false, champs: null,
    _avRootX: 0, _avRootZ: 0, _avRootIni: false, _avYaw: 0, _avPitch: 0, _avRoll: 0,
    _avFH: 1, _avHeadYaw: 0, _avHeadPitch: 0, _avT: 0,
    _avPeerHead: null, _avPeerHeadBuf: new THREE.Vector3(), _avPeerT: 0,
    _avPeerHeadQ: new THREE.Quaternion(),
    _avPeerOffPos: new THREE.Vector3(), _avPeerOffQ: new THREE.Quaternion(), _avPeerOffValid: false,
    _avPeerHanded: 'right', _avPeerHandedApplied: '', _peerAvatar3DId: null,
    _avVrMirror: true, _avMirrorTmpP: new THREE.Vector3(), _avMirrorTmpQ: new THREE.Quaternion(),
    _avMirrorFlipY: new THREE.Quaternion(0, 1, 0, 0), _avMirrorBall: null,
    _avPalaMarco: { gripLocal: new THREE.Vector3(0, -0.1303, 0), dirLocal: new THREE.Vector3(0, 1, 0), normalLocal: new THREE.Vector3(0, 0, 1), distBlade: 0.1303, listo: true },
    _avat: C07.createAvatarRival(),
    telemPanel: C08.createTelemPanel(),
    _avatGlb: { listo: true, atado: atSv, root: atSv.root, palaClon: atSv.root, presetId: 'basico', skinId: 'basico', skins: { basico: { id: 'basico', url: 'assets/avatares/basico.glb' } }, ctx: makeVrCtx() },
    _medirMarcoPala: pg._medirMarcoPala,
    _telemVisible: () => false,
    _mcIndicadorTick() {},
    _avCargarSkin() {},
    miAvatar3DId: () => 'basico',
    _avEnsureMirrorBall: pg._avEnsureMirrorBall,
    _avActualizarEspejoVR: pg._avActualizarEspejoVR,
    _avatarTick: pg._avatarTick,
  };
  mSv._avatGlb.ctx._remoteHeadQuatBuf = new THREE.Quaternion();
  for (let i = 0; i < 15; i++) { mSv._avActualizarEspejoVR(1 / 60); mSv._avatarTick(1 / 60); }
  chk(mSv._avatGlb.ctx.serveStage === 'hold' && mSv._avMirrorBall && mSv._avMirrorBall.visible === true &&
      mSv._avServHold === false && Math.abs(mSv.ballMesh.position.z - 0.72) < 1e-4,
    `vrMirror saque hold enciende bola espejo sin robar la bola real de mi mano (stage=${mSv._avatGlb.ctx.serveStage}, ballZ=${mSv.ballMesh.position.z.toFixed(2)})`);
  mSv.tossed = true;
  mSv._avActualizarEspejoVR(1 / 60);
  mSv._avatarTick(1 / 60);
  chk(mSv._avatGlb.ctx.serveStage === 'toss' && mSv._avMirrorBall.visible === true && Math.abs(mSv._avMirrorBall.position.y - 1.25) < 1e-4,
    `vrMirror saque toss sigue bola lanzada (stage=${mSv._avatGlb.ctx.serveStage}, ballY=${mSv._avMirrorBall.position.y.toFixed(2)})`);
  // Si saca la CPU en ?vrmirror=1, el espejo NO fuerza postura de saque sino copia postura natural
  mSv.rules.server = 'ai';
  mSv.tossed = false;
  mSv._avActualizarEspejoVR(1 / 60);
  mSv._avatarTick(1 / 60);
  chk(mSv._avatGlb.ctx.serveStage === 'none' && mSv._avMirrorBall.visible === false,
    `vrMirror cuando saca CPU no fuerza postura de saque (stage=${mSv._avatGlb.ctx.serveStage}, vis=${mSv._avMirrorBall.visible})`);
}

console.log(`\n═══ RESULTADO VR_TRACKING_FASE_B: ${ok} OK · ${fails} FALLOS ═══\n`);
process.exit(fails > 0 ? 1 : 0);
