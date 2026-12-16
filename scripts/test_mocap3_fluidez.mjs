#!/usr/bin/env node
/* CRAZY PING PONG · FASE 205 · ARNÉS DE FLUIDEZ, TRANSICIONES Y TIMING MOCAP
 * =========================================================================
 * Verifica sobre los 6 GLB reales (incluido basico_golpe_derechas_alto.glb):
 *   1. Carga de los 6 clips en basico.glb sin errores ni pistas huérfanas.
 *   2. Re-anclaje de Hips.position al rest: cero salto de 1.92 m ni 15 cm Z
 *      entre idle y cualquier golpe/saque, manteniendo la altura humana real.
 *   3. Continuidad de hemisferio de cuaterniones (sin giros largos en crossfade).
 *   4. Encadenado fluido de golpes idénticos consecutivos (golpe→golpe,
 *      reves→reves, golpe_alto→golpe_alto) mediante doble slot ping-pong.
 *   5. Sincronización dinámica (mocapSincronizar + mocapImpactoYa) en rallies
 *      lentos (0.85 s), medios (0.55 s) y rápidos (0.32 s).
 *   6. Secuencia de saque (hold → toss + retarget → strike → follow-through
 *      completo tras serveStage='none' → retorno a idle) con brazos sin cruzar.
 *   7. Margen duro de mesa (>= 0.219 m) y cero allocations en estado estable.
 * ========================================================================= */

globalThis.__pp2DPlay = true;
globalThis.window = globalThis;
globalThis.document = {
  hidden: false, visibilityState: 'visible',
  addEventListener: () => {}, removeEventListener: () => {},
  getElementById: () => null,
  createElement: () => ({ style: {}, addEventListener() {}, appendChild() {}, setAttribute() {} }),
};
try { globalThis.navigator = { userAgent: 'node-mocap3-fluidez', language: 'es' }; } catch (e) { /* */ }
globalThis.localStorage = {
  _m: new Map(),
  getItem(k) { return this._m.has(k) ? this._m.get(k) : null; },
  setItem(k, v) { this._m.set(k, String(v)); },
  removeItem(k) { this._m.delete(k); },
  clear() { this._m.clear(); },
};
globalThis.Image = globalThis.Image || class {
  constructor() { this.style = {}; }
  setAttribute() {} addEventListener() {} removeEventListener() {}
};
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
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const AVIK = await import(new URL('../src/game/modules/avatar_ik.js', import.meta.url).href);
const C02 = await import(new URL('../src/game/core/c02_cfg_escena.js', import.meta.url).href);
const C04 = await import(new URL('../src/game/core/c04_fisica_ccd.js', import.meta.url).href);
const { OpponentAI } = await import(new URL('../src/game/core/c06_logros_stats_ia_rival.js', import.meta.url).href);

const PUB = (() => {
  for (const c of ['../public', '../CrazyPP/public']) {
    try {
      const u = new URL(c, import.meta.url);
      readFileSync(new URL(c + '/assets/avatares/basico.glb', import.meta.url));
      return u;
    } catch (e) { /* next */ }
  }
  return new URL('../CrazyPP/public', import.meta.url);
})();
const pubFile = (rel) => readFileSync(new URL(PUB.href.replace(/\/$/, '') + '/' + rel));

async function cargaGlb(rel) {
  const buf = pubFile(rel);
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  return await new Promise((res, rej) => {
    new GLTFLoader().parse(ab, '', (g) => res(g), (e) => rej(e));
  });
}

let ok = 0, fails = 0;
const chk = (c, l) => {
  console.log((c ? '  ✓ ' : '  ✗ FALLO: ') + l);
  if (c) ok++; else fails++;
};

const CLIPS = {
  idle: 'assets/avatares/mocap/basico_idle.glb',
  golpe: 'assets/avatares/mocap/basico_golpe_derechas.glb',
  golpe_alto: 'assets/avatares/mocap/basico_golpe_derechas_alto.glb',
  reves: 'assets/avatares/mocap/basico_bloqueo_reves.glb',
  defensivo: 'assets/avatares/mocap/basico_bloqueo_derecha_defensivo.glb',
  saque: 'assets/avatares/mocap/basico_saque_derecha_bajo.glb',
};

const GLBS = {};
for (const [id, ruta] of Object.entries(CLIPS)) {
  GLBS[id] = await cargaGlb(ruta);
}

const PALA_GLTF = await cargaGlb('assets/pala/pala.glb');

async function bindConClips(conPala = false) {
  const gltf = await cargaGlb('assets/avatares/basico.glb');
  gltf.scene.traverse((o) => {
    const org = o.userData && o.userData.name;
    if (typeof org === 'string' && org.indexOf('mixamorig:') === 0) o.name = org;
  });
  const sys = AVIK.createSkinnedAvatarSystem(THREE);
  const atado = sys.bindGlbAvatar(gltf.scene, AVIK.AVATAR_PRESETS.basico);
  if (conPala) atado.montarPalaNativa(PALA_GLTF.scene.clone(true));
  const attachRes = {};
  for (const [id, g] of Object.entries(GLBS)) {
    attachRes[id] = atado.mocapAdjuntar(id, g);
  }
  return { atado, attachRes };
}

function makeCtx() {
  return {
    tableCenterZ: -1.6, tableHalfLength: 1.37, tableHalfWidth: 0.7625,
    tableTopY: 0.76, sideSign: -1, hmdHeightM: 1.80,
    targetHandWorld: new THREE.Vector3(-0.2, 0.98, -3.10),
    targetHandQuat: new THREE.Quaternion(),
    paddleHandleToBladeDirW: new THREE.Vector3(0, 1, 0),
    paddleForehandNormalW: new THREE.Vector3(0, 0, 1),
    paddleBladeCenterW: new THREE.Vector3(-0.2, 1.08, -3.10),
    paddleCanonQuatW: new THREE.Quaternion(),
    paddleGripCanonW: new THREE.Vector3(-0.2, 0.98, -3.10),
    ballPosWorld: new THREE.Vector3(-0.2, 1.0, -2.5),
    predictPosWorld: new THREE.Vector3(-0.2, 1.0, -3.05),
    predictValid: false, predictT: 0,
    strokePhase: 'idle', strokeType: 'drive', isBackhand: false, tossLift: 0,
    shotSpeedMs: 5, serveStage: 'none',
    serveSpotW: new THREE.Vector3(0.15, 1.02, -3.27),
    serveStrikeW: new THREE.Vector3(), serveStrikeValid: false, serveTossRem: 1.0,
    playerHeadWorld: new THREE.Vector3(0, 1.65, 0.2),
    gazeHmdK: 0, offHandMood: '', moodRestante: 0, prevScoreP: 0, prevScoreA: 0,
  };
}

const dt60 = 1 / 60;

console.log('\n— 1 · Carga de los 6 clips reales (incluido golpe_derechas_alto)');
{
  const { attachRes } = await bindConClips();
  for (const id of Object.keys(CLIPS)) {
    chk(attachRes[id] === true, `clip '${id}' adjuntado correctamente`);
  }
}

console.log('\n— 2 · Re-anclaje de Hips y altura real sin saltos entre clips');
{
  const { atado } = await bindConClips();
  const ctx = makeCtx();
  for (let i = 0; i < 10; i++) atado.update(dt60, ctx);
  atado.root.updateMatrixWorld(true);
  const hipsW = new THREE.Vector3();
  const headW = new THREE.Vector3();
  const getHipsLocalToRoot = () => {
    atado.root.updateMatrixWorld(true);
    atado.bones['mixamorig:Hips'].getWorldPosition(hipsW);
    atado.root.worldToLocal(hipsW);
    return hipsW.clone();
  };
  const hIdle = getHipsLocalToRoot();
  atado.bones['mixamorig:Head'].getWorldPosition(headW);
  chk(Math.abs(hIdle.z) < 0.12 && hIdle.y > 0.85 && hIdle.y < 1.10,
    `idle Hips anclado a root: local=(${hIdle.x.toFixed(3)}, ${hIdle.y.toFixed(3)}, ${hIdle.z.toFixed(3)})`);
  chk(headW.y > 1.45 && headW.y < 1.75,
    `idle Head a altura humana real: ${headW.y.toFixed(3)} m`);

  for (const id of ['golpe', 'golpe_alto', 'reves', 'defensivo', 'saque']) {
    atado.mocapAIdle();
    for (let i = 0; i < 20; i++) atado.update(dt60, ctx);
    const hPre = getHipsLocalToRoot();
    if (id === 'saque') { ctx.serveStage = 'hold'; atado.mocapSaque(0.66); }
    else atado.mocapGolpear(id, 0.55, false);
    // Avance de crossfade sin salto brusco en frame 1..12
    let maxStepZ = 0, prevZ = hPre.z;
    for (let i = 0; i < 12; i++) {
      atado.update(dt60, ctx);
      const hNow = getHipsLocalToRoot();
      maxStepZ = Math.max(maxStepZ, Math.abs(hNow.z - prevZ));
      prevZ = hNow.z;
    }
    chk(maxStepZ < 0.035,
      `${id}: transición suave desde idle sin salto de Z (maxStepZ=${(maxStepZ * 100).toFixed(2)} cm < 3.5 cm)`);
    ctx.serveStage = 'none';
  }
}

console.log('\n— 3 · Encadenado de golpes idénticos consecutivos (doble slot ping-pong)');
{
  const { atado } = await bindConClips();
  const ctx = makeCtx();
  for (let i = 0; i < 10; i++) atado.update(dt60, ctx);

  for (const id of ['golpe', 'reves', 'golpe_alto']) {
    const ok1 = atado.mocapGolpear(id, 0.45, false);
    for (let i = 0; i < 32; i++) atado.update(dt60, ctx);
    atado.mocapImpactoYa();
    for (let i = 0; i < 4; i++) atado.update(dt60, ctx);
    const ok2 = atado.mocapGolpear(id, 0.45, true);
    const est2 = atado.mocapEstado();
    chk(ok1 && ok2 && est2.activo === id && est2.t < 0.10,
      `${id} → ${id} consecutivo re-dispara con crossfade limpio (t=${est2.t.toFixed(3)} s)`);
    for (let i = 0; i < 90; i++) atado.update(dt60, ctx);
    chk(atado.mocapEstado().activo === 'idle',
      `${id} segundo golpe retorna suavemente a idle`);
  }
}

console.log('\n— 4 · Sincronización dinámica de timing (lento/medio/rápido)');
{
  const scenarios = [
    ['golpe', 0.85],
    ['golpe_alto', 0.55],
    ['reves', 0.55],
    ['defensivo', 0.32],
  ];
  for (const [tipo, totalT] of scenarios) {
    const { atado } = await bindConClips();
    const ctx = makeCtx();
    ctx.predictValid = true;
    for (let i = 0; i < 10; i++) atado.update(dt60, ctx);
    atado.mocapGolpear(tipo, totalT, totalT < 0.4);
    let rem = totalT;
    while (rem > 0.008) {
      const step = Math.min(dt60, rem);
      rem -= step;
      ctx.predictT = rem;
      atado.mocapSincronizar(rem, step);
      atado.update(step, ctx);
    }
    const est = atado.mocapEstado();
    const err = Math.abs(est.t - est.tImpact);
    chk(err < 0.06,
      `${tipo} (ETA=${totalT}s): llega al impacto con error=${(err * 1000).toFixed(1)} ms < 60 ms (t=${est.t.toFixed(3)} / ${est.tImpact.toFixed(3)})`);
  }
}

console.log('\n— 5 · Saque completo: hold → toss → strike → follow-through → idle (brazos sin cruzar)');
{
  const { atado } = await bindConClips();
  const ctx = makeCtx();
  for (let i = 0; i < 10; i++) atado.update(dt60, ctx);
  ctx.serveStage = 'hold';
  chk(atado.mocapSaque(0.65) === true, 'mocapSaque arranca en hold');
  for (let i = 0; i < 39; i++) atado.update(dt60, ctx);
  ctx.serveStage = 'toss';
  chk(atado.mocapRetargetVuelo(0.55) === true, 'mocapRetargetVuelo(AI_TOSS_T) engancha el vuelo');
  for (let i = 0; i < 33; i++) atado.update(dt60, ctx);
  ctx.serveStage = 'strike';
  for (let i = 0; i < 13; i++) atado.update(dt60, ctx);
  const estAtEndStrike = atado.mocapEstado();
  chk(estAtEndStrike.t >= estAtEndStrike.tImpact - 0.08,
    `saque alcanza impacto al fin de strike (t=${estAtEndStrike.t.toFixed(3)} vs tImpact=${estAtEndStrike.tImpact.toFixed(3)})`);

  // Verificar manos sin cruzar delante del torso en el frame de impacto
  atado.root.updateMatrixWorld(true);
  const rW = new THREE.Vector3(), lW = new THREE.Vector3();
  atado.bones['mixamorig:RightHand'].getWorldPosition(rW);
  atado.bones['mixamorig:LeftHand'].getWorldPosition(lW);
  atado.root.worldToLocal(rW);
  atado.root.worldToLocal(lW);
  chk(rW.x < lW.x && rW.z > 0.02 && lW.z > 0.02,
    `brazos en el saque sin cruzar ni meterse en el cuerpo: RHand=(${rW.x.toFixed(3)},${rW.z.toFixed(3)}) LHand=(${lW.x.toFixed(3)},${lW.z.toFixed(3)})`);

  // Tras strike, serveStage vuelve a 'none' — debe completar follow-through y luego ir a idle
  ctx.serveStage = 'none';
  atado.update(dt60, ctx);
  chk(atado.mocapEstado().activo === 'saque',
    'serveStage=none tras impacto NO corta el follow-through del saque');
  for (let i = 0; i < 60; i++) atado.update(dt60, ctx);
  chk(atado.mocapEstado().activo === 'idle',
    'tras completar el follow-through del saque vuelve suave a idle');
}

console.log('\n— 6 · Margen de mesa >= 0.219 m y cero allocations en estado estable');
{
  const { atado } = await bindConClips();
  const ctx = makeCtx();
  ctx.predictValid = true;
  ctx.predictPosWorld.set(-0.25, 1.0, -2.98);
  const bordeZ = ctx.tableCenterZ - ctx.tableHalfLength;
  let peorMargen = 99;
  atado.mocapGolpear('golpe_alto', 0.43, true);
  for (let i = 0; i < 80; i++) {
    atado.update(dt60, ctx);
    peorMargen = Math.min(peorMargen, bordeZ - atado.root.position.z);
  }
  chk(peorMargen >= 0.2185, `margen duro de mesa con golpe_alto y predictValid: ${(peorMargen * 100).toFixed(2)} cm >= 21.85 cm`);

  let peorLote = Infinity;
  for (let r = 0; r < 3; r++) {
    let pr = 0;
    for (let l = 0; l < 10; l++) {
      if (globalThis.gc) globalThis.gc();
      const b0 = process.memoryUsage().heapUsed;
      for (let i = 0; i < 400; i++) {
        atado.mocapSincronizar(0.3, dt60);
        atado.update(dt60, ctx);
      }
      if (globalThis.gc) globalThis.gc();
      const kb = (process.memoryUsage().heapUsed - b0) / 1024;
      if (l > 0 && kb > pr) pr = kb;
    }
    if (pr < peorLote) peorLote = pr;
  }
  chk(peorLote < 100, `cero allocations en sincronización + update: ${peorLote.toFixed(1)} KB/lote < 100 KB`);
}

console.log('\n— 7 · Loop continuo de idle (costura f59→f60→f00→f01 sin salto)');
{
  const { atado } = await bindConClips(true);
  const ctx = makeCtx();
  for (let i = 0; i < 60; i++) atado.update(dt60, ctx); // asienta en idle
  const hips = atado.bones['mixamorig:Hips'];
  const pPrev = new THREE.Vector3(), pCur = new THREE.Vector3();
  const qPrev = new THREE.Quaternion(), qCur = new THREE.Quaternion();
  atado.root.updateMatrixWorld(true);
  hips.getWorldPosition(pPrev);
  qPrev.copy(hips.quaternion);
  let maxPosStep = 0, maxAngDeg = 0;
  for (let i = 0; i < 180; i++) { // 1.5 ciclos completos de 2.0 s
    atado.update(dt60, ctx);
    atado.root.updateMatrixWorld(true);
    hips.getWorldPosition(pCur);
    qCur.copy(hips.quaternion);
    maxPosStep = Math.max(maxPosStep, pCur.distanceTo(pPrev));
    maxAngDeg = Math.max(maxAngDeg, qCur.angleTo(qPrev) * 180 / Math.PI);
    pPrev.copy(pCur);
    qPrev.copy(qCur);
  }
  chk(maxPosStep < 0.005,
    `idle loop continuo sin salto de Hips.position: maxStep=${(maxPosStep * 100).toFixed(3)} cm < 0.5 cm`);
  chk(maxAngDeg < 2.0,
    `idle loop continuo sin salto de Hips.quaternion: maxAng=${maxAngDeg.toFixed(2)}° < 2.0°`);
}

console.log('\n— 8 · Precisión 3D goma↔bola en golpeos con alcance híbrido');
{
  const cases = [
    ['golpe (medio)', 'golpe', new THREE.Vector3(-0.35, 1.05, -3.08), 0.68],
    ['golpe (bajo)', 'golpe', new THREE.Vector3(-0.30, 0.92, -3.02), 0.68],
    ['golpe (alto)', 'golpe', new THREE.Vector3(-0.40, 1.30, -3.05), 0.68],
    ['golpe_alto', 'golpe_alto', new THREE.Vector3(-0.25, 1.35, -2.95), 0.43],
    ['reves', 'reves', new THREE.Vector3(0.30, 0.98, -3.02), 0.53],
    ['defensivo', 'defensivo', new THREE.Vector3(-0.35, 0.92, -3.00), 0.43],
  ];
  for (const [lbl, tipo, target, tArr] of cases) {
    const { atado } = await bindConClips(true);
    const ctx = makeCtx();
    ctx.predictValid = true;
    ctx.predictPosWorld.copy(target);
    ctx.ballPosWorld.copy(target);
    ctx.predictT = tArr;
    for (let i = 0; i < 12; i++) atado.update(dt60, ctx);
    atado.mocapGolpear(tipo, tArr, false);
    let rem = tArr;
    let dBackswing = 0;
    while (rem > 0.008) {
      const step = Math.min(dt60, rem);
      rem -= step;
      ctx.predictT = rem;
      atado.mocapSincronizar(rem, step);
      atado.update(step, ctx);
      if (lbl === 'golpe (medio)' && Math.abs(rem - 0.14) < dt60) {
        dBackswing = atado.getUltimaPose().clonGomaW.distanceTo(target);
      }
    }
    const up = atado.getUltimaPose();
    const d = up.clonGomaW.distanceTo(target);
    chk(d < 0.08, `${lbl}: goma↔bola en impacto = ${(d * 100).toFixed(1)} cm < 8.0 cm`);
    if (lbl === 'golpe (medio)') {
      chk(dBackswing > 0.12,
        `golpe (medio) backswing natural (t-0.14s sin pin): dist=${(dBackswing * 100).toFixed(1)} cm > 12.0 cm`);
      atado.mocapImpactoYa(target);
      ctx.predictValid = false;
      for (let k = 0; k < 5; k++) atado.update(dt60, ctx);
      const dFollow = atado.getUltimaPose().clonGomaW.distanceTo(target);
      chk(dFollow > 0.08,
        `golpe (medio) follow-through real (t+0.08s sin congelar): dist=${(dFollow * 100).toFixed(1)} cm > 8.0 cm`);
    }
  }
}

console.log('\n— 9 · Colocación 3D en saque (palma real + empuje vertical + golpeo)');
{
  const { atado } = await bindConClips(true);
  const ctx = makeCtx();
  ctx.serveSpotW.set(0.12, 1.02, -3.27);
  ctx.serveStage = 'hold';
  for (let i = 0; i < 30; i++) atado.update(dt60, ctx);
  atado.mocapSaque(0.95);
  let holdFrame = 0;
  let est = atado.mocapEstado();
  while (est.t < est.tRelease - 0.01 && holdFrame < 120) {
    atado.update(dt60, ctx);
    est = atado.mocapEstado();
    holdFrame++;
  }
  const zHold = atado.root.position.z;
  const upHold = atado.getUltimaPose();
  chk(est.tRelease >= 0.88,
    `suelta en pico del empuje hacia arriba: tRelease=${est.tRelease.toFixed(3)}s >= 0.88 s`);
  chk(upHold.leftBallValid && upHold.leftBallW.y > 0.85 && upHold.leftBallW.y < 1.35,
    `hold en palma real: leftBallValid=${upHold.leftBallValid}, palmY=${upHold.leftBallW.y.toFixed(3)} m`);
  {
    const bHL = atado.bones['mixamorig:LeftHand'];
    const bM1 = atado.bones['mixamorig:LeftHandMiddle1'];
    const bR1 = atado.bones['mixamorig:LeftHandRing1'];
    const pW = new THREE.Vector3(), pM1 = new THREE.Vector3(), pR1 = new THREE.Vector3();
    bHL.getWorldPosition(pW); bM1.getWorldPosition(pM1); bR1.getWorldPosition(pR1);
    const truePalmCenter = pW.lerp(pM1.add(pR1).multiplyScalar(0.5), 0.48);
    const dXZPalm = Math.hypot(upHold.leftBallW.x - truePalmCenter.x, upHold.leftBallW.z - truePalmCenter.z);
    const dYPalm = upHold.leftBallW.y - truePalmCenter.y;
    chk(dXZPalm < 0.025 && dYPalm >= 0.018 && dYPalm <= 0.036,
      `bola centrada ENCIMA de la palma (sin adelantarse): dXZ=${(dXZPalm * 100).toFixed(2)} cm < 2.5 cm · dY=${(dYPalm * 100).toFixed(2)} cm ∈ [1.8,3.6] cm`);
  }

  const p0 = upHold.leftBallW.clone();
  const p1 = atado.mocapPuntoImpactoSaque(new THREE.Vector3(), p0);
  const hDrift = Math.hypot(p1.x - p0.x, p1.z - p0.z);
  chk(hDrift <= 0.20,
    `lanzamiento vertical natural (deriva XZ <= 20 cm): hDrift=${(hDrift * 100).toFixed(1)} cm`);
  ctx.serveStrikeW.copy(p1);
  ctx.serveStrikeValid = true;
  const tToss = THREE.MathUtils.clamp(Math.max(est.tImpact - est.tRelease, 0.52), 0.52, 0.80);
  const gAbs = 9.81;
  const ballPos = p0.clone();
  const ballVel = new THREE.Vector3(
    (p1.x - p0.x) / tToss,
    Math.max(2.65, (p1.y - p0.y + 0.5 * gAbs * tToss * tToss) / tToss),
    (p1.z - p0.z) / tToss
  );
  ctx.serveStage = 'toss';
  atado.mocapRetargetVuelo(tToss);
  let rem = tToss;
  let zTossMid = zHold;
  let maxBallY = p0.y;
  while (rem > 0.008) {
    const step = Math.min(dt60, rem);
    rem -= step;
    ballPos.addScaledVector(ballVel, step);
    ballPos.y -= 0.5 * gAbs * step * step;
    ballVel.y -= gAbs * step;
    if (ballPos.y > maxBallY) maxBallY = ballPos.y;
    ctx.ballPosWorld.copy(ballPos);
    ctx.serveTossRem = rem;
    atado.mocapSincronizar(rem, step);
    atado.update(step, ctx);
    if (Math.abs(rem - tToss * 0.5) < dt60) zTossMid = atado.root.position.z;
  }
  chk(maxBallY >= p0.y + 0.30,
    `subida clara hacia arriba del lanzamiento: altura=${((maxBallY - p0.y) * 100).toFixed(1)} cm >= 30 cm`);
  ctx.serveStage = 'strike';
  ctx.serveTossRem = 0;
  ctx.ballPosWorld.copy(ballPos);
  atado.mocapImpactoYa(p1);
  atado.update(dt60, ctx);
  const upStrike = atado.getUltimaPose();
  const dStrike = upStrike.clonGomaW.distanceTo(p1);
  const dzStance = Math.abs(zHold - zTossMid);
  chk(dzStance < 0.01,
    `postura de saque estable sin salto hold→toss: |ΔZ| = ${(dzStance * 100).toFixed(2)} cm < 1.0 cm`);
  chk(dStrike < 0.05,
    `strike saque en parábola real: goma↔bola = ${(dStrike * 100).toFixed(1)} cm < 5.0 cm`);
}

console.log('\n— 10 · Arquitectura escalable (selección real + auto-calibración + clip custom + bola corta + post-impacto)');
{
  const { atado } = await bindConClips(true);
  const ctx = makeCtx();
  for (let i = 0; i < 20; i++) atado.update(dt60, ctx);
  const cNorm = atado.mocapElegirGolpe(new THREE.Vector3(-0.35, 1.02, -3.05), 5.0, 0.60);
  const cHigh = atado.mocapElegirGolpe(new THREE.Vector3(-0.35, 1.28, -3.05), 5.0, 0.60);
  const cUrg = atado.mocapElegirGolpe(new THREE.Vector3(-0.35, 0.96, -3.05), 5.0, 0.28);
  const cRev = atado.mocapElegirGolpe(new THREE.Vector3(0.30, 1.02, -3.05), 5.0, 0.60);
  chk(cNorm === 'golpe' && cHigh === 'golpe_alto' && cUrg === 'defensivo' && cRev === 'reves',
    `selección natural por contexto: normal=${cNorm}, alto=${cHigh}, urgente=${cUrg}, revés=${cRev}`);
  const lista = atado.mocapLista();
  chk(lista.hasIdle && lista.strokes.length >= 4 && lista.serves.length >= 1,
    `registro abierto: strokes=${lista.strokes.length}, serves=${lista.serves.length}`);
  let calOk = true;
  for (const id of ['golpe', 'golpe_alto', 'reves', 'defensivo', 'saque']) {
    const m = atado.mocapMeta(id);
    if (!m || !(m.tImpact > 0.1) || m.impactLocal.z <= 0.1) calOk = false;
  }
  const mSaq = atado.mocapMeta('saque');
  chk(calOk && mSaq && mSaq.tRelease >= 0.88 && mSaq.tRelease < mSaq.tImpact,
    `auto-calibración de los 5 clips + tRelease saque=${mSaq ? mSaq.tRelease.toFixed(3) : 'null'}s`);

  // Clip dinámico registrado con nombre arbitrario sin tocar tablas fijas
  const okCustom = atado.mocapAdjuntar('clip_custom_test', GLBS.golpe_alto);
  const mCust = atado.mocapMeta('clip_custom_test');
  const lanzadoCust = atado.mocapGolpear('clip_custom_test', 0.45, false);
  for (let i = 0; i < 90; i++) atado.update(dt60, ctx);
  chk(okCustom && mCust && mCust.tImpact > 0.1 && lanzadoCust && atado.mocapEstado().activo === 'idle',
    'clip custom registrado dinámicamente, calibrado y retornado a idle');

  // Bola corta sobre la mesa (inclinación de torso + alcance sin violar margen 21.9 cm)
  const { atado: atadoShort } = await bindConClips(true);
  const ctxS = makeCtx();
  const shortTgt = new THREE.Vector3(-0.35, 0.90, -2.65);
  ctxS.predictValid = true;
  ctxS.predictPosWorld.copy(shortTgt);
  ctxS.ballPosWorld.copy(shortTgt);
  ctxS.predictT = 0.43;
  for (let i = 0; i < 12; i++) atadoShort.update(dt60, ctxS);
  const tipoS = atadoShort.mocapElegirGolpe(shortTgt, 4.0);
  atadoShort.mocapGolpear(tipoS, 0.43, false);
  let remS = 0.43;
  const bordeZ = ctxS.tableCenterZ - ctxS.tableHalfLength;
  let peorMargen = 99;
  while (remS > 0.008) {
    const step = Math.min(dt60, remS);
    remS -= step;
    ctxS.predictT = remS;
    atadoShort.mocapSincronizar(remS, step);
    atadoShort.update(step, ctxS);
    peorMargen = Math.min(peorMargen, bordeZ - atadoShort.root.position.z);
  }
  const dShort = atadoShort.getUltimaPose().clonGomaW.distanceTo(shortTgt);
  chk(dShort < 0.08 && peorMargen >= 0.2185,
    `bola corta (z=-2.65): goma↔bola=${(dShort * 100).toFixed(1)} cm < 8.0 cm · margen=${(peorMargen * 100).toFixed(2)} cm >= 21.85 cm`);

  // Continuidad post-impacto sin pop al apagarse predictValid
  const gomaImpact = atadoShort.getUltimaPose().clonGomaW.clone();
  atadoShort.mocapImpactoYa(shortTgt);
  ctxS.predictValid = false;
  atadoShort.update(dt60, ctxS);
  const gomaAfter1 = atadoShort.getUltimaPose().clonGomaW.clone();
  const jumpPost = gomaImpact.distanceTo(gomaAfter1);
  chk(jumpPost < 0.06,
    `memoria post-impacto sin tirón al frame +1: paso=${(jumpPost * 100).toFixed(2)} cm < 6.0 cm`);

  // Resiliencia con desfase temporal de +180 ms (anulación IK por proximidad física)
  const { atado: atadoLate } = await bindConClips(true);
  const ctxL = makeCtx();
  const lateTgt = new THREE.Vector3(-0.35, 1.02, -3.05);
  ctxL.predictValid = true;
  ctxL.predictPosWorld.copy(lateTgt);
  ctxL.ballPosWorld.copy(lateTgt);
  ctxL.predictT = 0.68;
  for (let i = 0; i < 12; i++) atadoLate.update(dt60, ctxL);
  atadoLate.mocapGolpear('golpe', 0.50, false); // clip va 180 ms adelantado sin re-sync
  let remL = 0.68;
  while (remL > 0.008) {
    const step = Math.min(dt60, remL);
    remL -= step;
    ctxL.predictT = remL;
    atadoLate.update(step, ctxL);
  }
  const dLate = atadoLate.getUltimaPose().clonGomaW.distanceTo(lateTgt);
  chk(dLate < 0.05,
    `resiliencia con clip 180 ms desfasado (override IK físico): goma↔bola=${(dLate * 100).toFixed(2)} cm < 5.0 cm`);
}

console.log('\n— 11 · Bloque VR Rig Transform (enterHall + updateRecenter) y saque legal');
{
  const refBind = await bindConClips(true);
  const rigYaws = [-1.25, 2.10];
  for (const yaw of rigYaws) {
    const rig = new THREE.Group();
    rig.position.set(0, 0, -16.2); // posición Hall al cargar clips
    rig.rotation.y = yaw;
    rig.updateMatrixWorld(true);

    const { atado } = await bindConClips(true);
    rig.add(atado.root);
    // Forzar re-adjunte y montaje dentro del rig desplazado + rotado
    atado.montarPalaNativa(new THREE.Group());
    for (const [id, gltf] of Object.entries(GLBS)) {
      atado.mocapAdjuntar(id, gltf);
    }

    // Calibración debe ser invariante al rig
    let metaInvOk = true;
    for (const id of ['golpe', 'golpe_alto', 'reves', 'defensivo', 'saque']) {
      const mRef = refBind.atado.mocapMeta(id);
      const mRig = atado.mocapMeta(id);
      if (!mRef || !mRig ||
          mRef.impactLocal.distanceTo(mRig.impactLocal) > 0.002 ||
          Math.abs(mRef.tImpact - mRig.tImpact) > 0.005) {
        metaInvOk = false;
      }
    }
    chk(metaInvOk, `rig (hall z=-16.2, yaw=${yaw}): mocapMeta idéntica en espacio de mesa`);

    // Salir del Hall (rig.position = 0,0,0; mantener rotation.y = yaw)
    rig.position.set(0, 0, 0);
    rig.updateMatrixWorld(true);
    const ctx = makeCtx();
    ctx.serveSpotW.set(0.08, 1.02, -3.27);
    ctx.serveStage = 'hold';
    for (let i = 0; i < 15; i++) atado.update(dt60, ctx);
    atado.mocapSaque(0.85, 'saque');
    for (let i = 0; i < 55; i++) atado.update(dt60, ctx);

    const upHold = atado.getUltimaPose();
    // Verdad física de la palma en espacio LOCAL del rig
    const bHL = atado.bones['mixamorig:LeftHand'];
    const bM1 = atado.bones['mixamorig:LeftHandMiddle1'];
    const bR1 = atado.bones['mixamorig:LeftHandRing1'];
    rig.updateMatrixWorld(true);
    const pW = new THREE.Vector3(), pM1 = new THREE.Vector3(), pR1 = new THREE.Vector3();
    bHL.getWorldPosition(pW); bM1.getWorldPosition(pM1); bR1.getWorldPosition(pR1);
    rig.worldToLocal(pW); rig.worldToLocal(pM1); rig.worldToLocal(pR1);
    const truePalmRig = pW.lerp(pM1.add(pR1).multiplyScalar(0.5), 0.48);
    const dHoldRig = Math.hypot(upHold.leftBallW.x - truePalmRig.x, upHold.leftBallW.z - truePalmRig.z);
    chk(upHold.leftBallValid && dHoldRig < 0.025 && upHold.leftBallW.z < -2.8,
      `rig yaw=${yaw}: leftBallW en espacio de mesa/palma (dXZ=${(dHoldRig * 100).toFixed(2)} cm < 2.5 cm, z=${upHold.leftBallW.z.toFixed(3)})`);

    // Saque legal completo sin "saque sin bote propio"
    const p0 = upHold.leftBallW.clone();
    const p1 = atado.mocapPuntoImpactoSaque(new THREE.Vector3(), p0, ctx);
    const srv = C04.findServeVelocity(p1, -1);
    const sim = C04.simulateServePath(p1, srv.v, srv.spin, -1);
    chk(Boolean(sim && sim.ok && sim.ownBounce && sim.oppBounce),
      `rig yaw=${yaw}: saque legal sin falta (ok=${sim?.ok}, ownBounce=${sim?.ownBounce}, oppBounce=${sim?.oppBounce})`);
  }
}

console.log('\n— 12 · Bloque Rally Físico Completo (OpponentAI + stepPhysics, rig rotado e identidad)');
{
  const { DIMS, AI_PRESETS } = C02;
  const aiCfg = (AI_PRESETS && AI_PRESETS.medium) || Object.values(C02).find((v) => v && v.medium && v.medium.maxSpeed)?.medium;
  const rallyShots = [
    { name: 'normal_fh', pos: new THREE.Vector3(0.10, 1.05, -0.25),  vel: new THREE.Vector3(-0.70, 1.60, -4.60) },
    { name: 'fast_bh',   pos: new THREE.Vector3(-0.10, 1.05, -0.25), vel: new THREE.Vector3(0.80, 1.30, -5.50) },
    { name: 'wide_fh',   pos: new THREE.Vector3(0.20, 1.05, -0.25),  vel: new THREE.Vector3(-1.10, 1.60, -4.40) },
  ];
  for (const rigYaw of [0, -1.25]) {
    const rig = new THREE.Group();
    if (rigYaw !== 0) rig.rotation.y = rigYaw;
    rig.updateMatrixWorld(true);
    const { atado } = await bindConClips(true);
    if (rigYaw !== 0) {
      rig.add(atado.root);
      atado.montarPalaNativa(new THREE.Group());
      for (const [id, gltf] of Object.entries(GLBS)) atado.mocapAdjuntar(id, gltf);
    }
    const ai = new OpponentAI(aiCfg, -1, new THREE.Vector3(0, 0.95, DIMS.tableCenterZ - DIMS.tableHalfLength - 0.5));
    const bordeZ = DIMS.tableCenterZ - DIMS.tableHalfLength;

    for (const sh of rallyShots) {
      ai.reset();
      atado.mocapAIdle();
      const ctx = makeCtx();
      for (let w = 0; w < 20; w++) atado.update(dt60, ctx);
      const ball = { pos: sh.pos.clone(), vel: sh.vel.clone(), spin: new THREE.Vector3(0, 0, 0), active: true };
      ctx.ballPosWorld = ball.pos;
      let validBounce = false, fired = false, hitFrame = -1, hitDist = 99;
      let prevBlade = null, maxStepCm = 0, peorMargen = 99;
      let prevPredEta = -1, predEta = 0;
      for (let f = 0; f < 90; f++) {
        const prevPos = ball.pos.clone();
        const evs = [];
        C04.stepPhysics(dt60, ball, [], evs);
        for (const ev of evs) if (ev.type === 'table' && ev.side === 'ai') validBounce = true;
        const hit = ai.update(dt60, ball, {
          canHit: true, validBounce, oppPadX: 0, oppPadZ: 0.2, rallyHits: 2, prevBall: prevPos,
        });
        if (hit) {
          ball.vel.copy(hit);
          if (!fired) atado.mocapGolpear(atado.mocapElegirGolpe(ball.pos, hit.length()), 0.08, true);
          atado.mocapImpactoYa(ball.pos);
          hitFrame = f;
          fired = false;
        }
        if (ball.vel.z < -0.25) {
          if (ai._disparo && ai._disparo.ball) {
            const bD = ai._disparo.ball;
            const tRem = Math.max(0.01, ai._disparo.tCruce - ai._disparo.t);
            if (ai.chain && !ai.chain.contactoHecho && ai.chain.contact) {
              ctx.predictPosWorld.copy(ai.chain.contact);
            } else {
              ctx.predictPosWorld.set(
                bD.pos.x + bD.vel.x * tRem * 0.9,
                Math.max(DIMS.tableTopY + 0.04, bD.pos.y + bD.vel.y * tRem * 0.9),
                bD.pos.z + bD.vel.z * tRem * 0.9
              );
            }
            ctx.predictT = tRem;
            ctx.predictValid = true;
          } else if (ai.predictValid && ai.predict && ai.predictT > 0.02) {
            ctx.predictPosWorld.copy(ai.predict);
            if (ai.predictT !== prevPredEta) { predEta = ai.predictT; prevPredEta = ai.predictT; }
            else predEta = Math.max(0.02, predEta - dt60);
            const dzK = ctx.predictPosWorld.z - ball.pos.z;
            const vzK = ball.vel.z;
            ctx.predictT = (validBounce && vzK < -0.4 && dzK < -0.02)
              ? Math.min(THREE.MathUtils.clamp((dzK / vzK) * 1.04, 0.02, 2), predEta)
              : predEta;
            ctx.predictValid = true;
          } else {
            ctx.predictValid = false;
          }
          if (ctx.predictValid) {
            const tipo = atado.mocapElegirGolpe(ctx.predictPosWorld, ball.vel.length(), ctx.predictT);
            const mC = atado.mocapMeta(tipo);
            const tLead = mC ? mC.tImpact * 1.15 + 0.12 : 0.80;
            if (!fired && ctx.predictT <= tLead) {
              if (atado.mocapGolpear(tipo, ctx.predictT, ctx.predictT < 0.35)) fired = true;
            } else if (fired) {
              atado.mocapSincronizar(ctx.predictT, dt60);
            }
          }
        } else {
          ctx.predictValid = false;
          ctx.predictT = 0;
        }
        atado.update(dt60, ctx);
        const up = atado.getUltimaPose();
        const bNow = up.clonGomaW.clone();
        if (prevBlade) maxStepCm = Math.max(maxStepCm, bNow.distanceTo(prevBlade) * 100);
        prevBlade = bNow;
        peorMargen = Math.min(peorMargen, bordeZ - atado.root.position.z);
        if (f === hitFrame) hitDist = bNow.distanceTo(ball.pos) * 100;
      }
      chk(hitFrame > 0 && hitDist < 4.5 && maxStepCm < 12.0 && peorMargen >= 0.2185,
        `rally yaw=${rigYaw} ${sh.name}: hitF=${hitFrame}, hitDist=${hitDist.toFixed(1)} cm < 4.5 cm, maxStep=${maxStepCm.toFixed(1)} cm/f < 12.0 cm/f, margen=${(peorMargen * 100).toFixed(2)} cm`);
    }
  }
}

console.log('\n— 13 · Anti-glitch articular post-impacto en los 4 golpes');
{
  const cases = [
    ['golpe', new THREE.Vector3(-0.35, 1.05, -3.00), 0.55],
    ['golpe_alto', new THREE.Vector3(-0.15, 1.38, -2.85), 0.45],
    ['reves', new THREE.Vector3(0.25, 1.05, -3.00), 0.52],
    ['defensivo', new THREE.Vector3(-0.30, 0.95, -2.90), 0.42],
  ];
  for (const [id, tgt, eta0] of cases) {
    const { atado } = await bindConClips(true);
    const ctx = makeCtx();
    for (let i = 0; i < 20; i++) atado.update(dt60, ctx);
    ctx.predictValid = true;
    ctx.predictPosWorld.copy(tgt);
    ctx.ballPosWorld.copy(tgt);
    ctx.predictT = eta0;
    atado.mocapGolpear(id, eta0, false);
    const armB = atado.bones['mixamorig:RightArm'];
    const foreB = atado.bones['mixamorig:RightForeArm'];
    let prevArm = armB.quaternion.clone();
    let prevFore = foreB.quaternion.clone();
    let prevB = atado.getUltimaPose().clonGomaW.clone();
    let maxArmDeg = 0, maxForeDeg = 0, maxBladeStep = 0;
    const hitF = Math.round(eta0 / dt60);
    for (let f = 0; f < 65; f++) {
      ctx.predictT = Math.max(0, eta0 - f * dt60);
      if (f === hitF) {
        atado.mocapImpactoYa(tgt);
        ctx.predictValid = false;
      }
      atado.update(dt60, ctx);
      const da = armB.quaternion.angleTo(prevArm) * 180 / Math.PI;
      const df = foreB.quaternion.angleTo(prevFore) * 180 / Math.PI;
      const db = atado.getUltimaPose().clonGomaW.distanceTo(prevB) * 100;
      if (f > 0) {
        maxArmDeg = Math.max(maxArmDeg, da);
        maxForeDeg = Math.max(maxForeDeg, df);
        maxBladeStep = Math.max(maxBladeStep, db);
      }
      prevArm.copy(armB.quaternion);
      prevFore.copy(foreB.quaternion);
      prevB.copy(atado.getUltimaPose().clonGomaW);
    }
    chk(maxArmDeg < 26 && maxForeDeg < 28 && maxBladeStep < 18.0,
      `${id} sin glitch post-impacto: Arm=${maxArmDeg.toFixed(1)}°<26°, Fore=${maxForeDeg.toFixed(1)}°<28°, Blade=${maxBladeStep.toFixed(1)}cm/f<18`);
  }
}

console.log('\n— 14 · Empuje ascendente visible de la palma izquierda en el saque');
{
  const { atado } = await bindConClips(true);
  const ctx = makeCtx();
  ctx.serveSpotW.set(0.08, 1.02, -3.27);
  ctx.serveStage = 'hold';
  for (let i = 0; i < 15; i++) atado.update(dt60, ctx);
  atado.mocapSaque(0.95, 'saque');
  let yPre = null, yRel = null, yTossFt = null;
  for (let i = 0; i < 80; i++) {
    const est = atado.mocapEstado();
    if (est.t >= est.tRelease - 0.015 && ctx.serveStage === 'hold') {
      ctx.serveStage = 'toss';
      ctx.serveTossRem = 0.55;
      atado.mocapRetargetVuelo(0.55);
    } else if (ctx.serveStage === 'toss') {
      ctx.serveTossRem = Math.max(0, ctx.serveTossRem - dt60);
    }
    atado.update(dt60, ctx);
    const estNow = atado.mocapEstado();
    const lBall = atado.getUltimaPose().leftBallW.y;
    if (yPre === null && estNow.t >= estNow.tRelease - 0.16) yPre = lBall;
    if (yRel === null && estNow.t >= estNow.tRelease - 0.015) yRel = lBall;
    if (yTossFt === null && estNow.t >= estNow.tRelease + 0.075) yTossFt = lBall;
  }
  const subidaHold = (yRel !== null && yPre !== null) ? (yRel - yPre) * 100 : 0;
  const contToss = (yTossFt !== null && yRel !== null) ? (yTossFt - yRel) * 100 : 0;
  chk(subidaHold >= 8.0 && contToss >= 1.5,
    `palma sube con empuje humano en saque: Δhold=${subidaHold.toFixed(1)} cm >= 8.0 cm · ΔfollowToss=${contToss.toFixed(1)} cm >= 1.5 cm`);
}

console.log('\n— 15 · Mirada viva (Head/Neck) y brazo contrario dinámico sobre mocap');
{
  const { atado } = await bindConClips(true);
  const ctx = makeCtx();
  ctx.playerHeadWorld.set(0.55, 1.72, 0.35);
  ctx.ballPosWorld.set(-0.55, 0.85, -1.60);
  ctx.gazeHmdK = 1;
  ctx.strokePhase = 'idle';
  for (let i = 0; i < 35; i++) atado.update(dt60, ctx);
  const qHeadHmd = atado.bones['mixamorig:Head'].quaternion.clone();
  const qLeftArmIdle0 = atado.bones['mixamorig:LeftArm'].quaternion.clone();

  // Cambiar a bola baja lateral izquierda durante peloteo (gazeHmdK = 0)
  ctx.gazeHmdK = 0;
  ctx.strokePhase = 'prepare';
  ctx.predictValid = true;
  ctx.predictPosWorld.set(-0.55, 0.85, -2.85);
  ctx.ballPosWorld.set(-0.55, 0.85, -1.60);
  atado.mocapGolpear('golpe', 0.55, false);
  let maxLeftDeltaDeg = 0;
  for (let i = 0; i < 30; i++) {
    atado.update(dt60, ctx);
    maxLeftDeltaDeg = Math.max(maxLeftDeltaDeg,
      atado.bones['mixamorig:LeftArm'].quaternion.angleTo(qLeftArmIdle0) * 180 / Math.PI);
  }
  const qHeadBall = atado.bones['mixamorig:Head'].quaternion.clone();
  const headShiftDeg = qHeadHmd.angleTo(qHeadBall) * 180 / Math.PI;
  chk(headShiftDeg > 6.0 && headShiftDeg < 75.0,
    `mirada viva gira HMD ↔ bola en rango anatómico: ΔHead=${headShiftDeg.toFixed(1)}° ∈ (6°, 75°)`);
  chk(maxLeftDeltaDeg > 5.0,
    `brazo contrario dinámico en peloteo: ΔLeftArm=${maxLeftDeltaDeg.toFixed(1)}° > 5.0°`);
}

console.log('\n— 16 · API abierta de reglas de IA (mocapConfigurarReglas)');
{
  const { atado } = await bindConClips(true);
  const ctx = makeCtx();
  for (let i = 0; i < 15; i++) atado.update(dt60, ctx);
  const tgtDef = new THREE.Vector3(-0.35, 1.00, -3.05);

  atado.mocapConfigurarReglas({ agresividad: 0 });
  const cDef = atado.mocapElegirGolpe(tgtDef, 5.0, 0.45);
  atado.mocapConfigurarReglas({ agresividad: 1 });
  const cAtk = atado.mocapElegirGolpe(tgtDef, 5.0, 0.45);
  chk(cDef === 'defensivo' && cAtk === 'golpe',
    `reglas IA agresividad: defensiva=${cDef}, atacante=${cAtk}`);

  // Clip custom con tags y filtro permitidos
  atado.mocapAdjuntar('custom_latigo', GLBS.golpe, { tags: ['latigo', 'ofensivo'] });
  atado.mocapConfigurarReglas({
    permitidos: ['custom_latigo', 'reves'],
    preferenciaTags: { latigo: 1.5 },
  });
  const cTag = atado.mocapElegirGolpe(tgtDef, 5.0, 0.50);
  chk(cTag === 'custom_latigo', `reglas IA por tags + permitidos elige '${cTag}'`);

  atado.mocapAdjuntar('saque_v2', GLBS.saque);
  atado.mocapConfigurarReglas({ ordenSaques: ['saque_v2', 'saque'] });
  const s1 = atado.mocapElegirSaque();
  const s2 = atado.mocapElegirSaque();
  chk(s1 === 'saque_v2' && s2 === 'saque', `ordenSaques configurable: ${s1} -> ${s2}`);
  atado.mocapConfigurarReglas(null);
}

console.log('\n— 17 · Regresión captura14 (idle brazo libre, mirada visible, bolas cortas y laterales en U)');
{
  const { atado } = await bindConClips(true);
  const ctx = makeCtx();
  ctx.gazeHmdK = 1;
  ctx.playerHeadWorld.set(0, 1.65, 0.2);
  ctx.ballPosWorld.set(0, 1.0, -0.5);
  const lHa = atado.bones['mixamorig:LeftHand'];
  const pH = new THREE.Vector3(), prevH = new THREE.Vector3(), pLoc = new THREE.Vector3();
  for (let w = 0; w < 25; w++) atado.update(dt60, ctx);
  let maxIdleJumpCm = 0, lastLeftX = 9;
  for (let f = 0; f < 140; f++) {
    atado.update(dt60, ctx);
    lHa.getWorldPosition(pH);
    if (f > 0) maxIdleJumpCm = Math.max(maxIdleJumpCm, pH.distanceTo(prevH) * 100);
    prevH.copy(pH);
    if (f === 100) {
      pLoc.copy(pH);
      atado.root.worldToLocal(pLoc);
      lastLeftX = pLoc.x;
    }
  }
  chk(maxIdleJumpCm < 1.5 && lastLeftX < 0.37,
    `idle brazo libre continuo sin glitch ni pose abierta: maxJump=${maxIdleJumpCm.toFixed(2)} cm < 1.5 cm · leftX=${lastLeftX.toFixed(3)} m`);

  // Mirada viva visible y con signo anatómico correcto (avatar mirando +Z: +X queda a su izquierda -> qShift.y > 0)
  const headB = atado.bones['mixamorig:Head'];
  const sampleHeadW = (setup) => {
    setup(ctx);
    for (let i = 0; i < 40; i++) atado.update(dt60, ctx);
    return headB.getWorldQuaternion(new THREE.Quaternion());
  };
  const qC = sampleHeadW((c) => { c.gazeHmdK = 1; c.strokePhase = 'idle'; c.playerHeadWorld.set(0, 1.65, 0.2); });
  const qHmdL = sampleHeadW((c) => { c.gazeHmdK = 1; c.strokePhase = 'idle'; c.playerHeadWorld.set(0.65, 1.65, 0.2); });
  const qBallL = sampleHeadW((c) => { c.gazeHmdK = 0; c.strokePhase = 'prepare'; c.ballPosWorld.set(0.65, 0.90, -0.5); });
  const degHmd = qC.angleTo(qHmdL) * 180 / Math.PI;
  const degBall = qC.angleTo(qBallL) * 180 / Math.PI;
  const qShift = qBallL.clone().multiply(qC.clone().invert());
  const signOk = (qShift.y * (qShift.w >= 0 ? 1 : -1)) > 0.08;
  chk(degHmd >= 12.0 && degBall >= 18.0 && signOk,
    `mirada viva visible (HMD↔L=${degHmd.toFixed(1)}° >= 12°, ballL=${degBall.toFixed(1)}° >= 18°, signoOK=${signOk})`);

  // Bolas cortas y laterales cerca de la red (alcance real + perímetro en U sin invadir la mesa)
  const shortCases = [
    ['short_center', new THREE.Vector3(-0.15, 0.90, -2.25), false],
    ['short_mid',    new THREE.Vector3(-0.35, 0.90, -2.40), false],
    ['side_net_R',   new THREE.Vector3(-0.68, 0.90, -2.15), true],
    ['side_net_L',   new THREE.Vector3(+0.68, 0.90, -2.15), true],
  ];
  const halfW = 0.7625;
  for (const [nm, tgt, needSideU] of shortCases) {
    const { atado: avS } = await bindConClips(true);
    const cxS = makeCtx();
    cxS.gazeHmdK = 0;
    for (let i = 0; i < 20; i++) avS.update(dt60, cxS);
    cxS.predictValid = true;
    cxS.predictPosWorld.copy(tgt);
    cxS.ballPosWorld.copy(tgt);
    cxS.predictT = 0.45;
    const tp = avS.mocapElegirGolpe(tgt, 3.0, 0.45);
    avS.mocapGolpear(tp, 0.45, false);
    for (let f = 0; f < 28; f++) {
      cxS.predictT = Math.max(0.01, 0.45 - f * dt60);
      avS.mocapSincronizar(cxS.predictT, dt60);
      avS.update(dt60, cxS);
    }
    const distCm = avS.getUltimaPose().clonGomaW.distanceTo(tgt) * 100;
    const rx = avS.root.position.x, rz = avS.root.position.z;
    const outsideTable = rz <= -3.189 || Math.abs(rx) >= halfW + 0.21;
    const sideOk = !needSideU || Math.abs(rx) >= halfW + 0.21;
    chk(distCm < 5.0 && outsideTable && sideOk,
      `alcance corta/lateral ${nm} (${tp}): goma↔bola=${distCm.toFixed(1)} cm < 5.0 cm · root=(${rx.toFixed(2)},${rz.toFixed(2)})`);
  }

  // Preferencia automática de futuros clips de dejada/corta por tag
  atado.mocapAdjuntar('custom_dejada', GLBS.defensivo, { tags: ['dejada', 'corta'] });
  const cShortTag = atado.mocapElegirGolpe(new THREE.Vector3(-0.20, 0.92, -2.30), 3.0, 0.42);
  chk(cShortTag === 'custom_dejada',
    `auto-selección de futuro clip de dejada por tag: '${cShortTag}'`);
}

console.log('\n— 18 · Saque de revés (basico_saque_reves_bajo.glb), alternancia y repertorio/velocidad humana');
{
  const srGltf = await cargaGlb('assets/avatares/mocap/basico_saque_reves_bajo.glb');
  const srClip = srGltf && srGltf.animations && srGltf.animations[0];
  const rFingerTracks = srClip
    ? srClip.tracks.filter((t) => /right.*hand.*(thumb|index|middle|ring|pinky)/i.test(t.name)).length
    : -1;
  chk(Boolean(srClip) && rFingerTracks === 0,
    `saque_reves GLB válido y 0 curvas dedos derechos (tracks=${srClip ? srClip.tracks.length : 0})`);

  const { atado } = await bindConClips(true);
  const okAttach = atado.mocapAdjuntar('saque_reves', srGltf, {
    role: 'serve', side: 'backhand', tRelease: 23 / 30, tImpact: 26 / 30, tags: ['saque', 'reves', 'bajo'],
  });
  const mSr = atado.mocapMeta('saque_reves');
  chk(okAttach && mSr && mSr.role === 'serve' && mSr.side === 'backhand' &&
      Math.abs(mSr.tRelease - 23 / 30) < 0.01 && Math.abs(mSr.tImpact - 26 / 30) < 0.01,
    `saque_reves calibrado: role=${mSr?.role}, side=${mSr?.side}, tRel=${mSr?.tRelease.toFixed(3)}s, tImp=${mSr?.tImpact.toFixed(3)}s`);

  // Alternancia 1:1 saque -> saque_reves -> saque -> saque_reves
  const seq = [atado.mocapElegirSaque(), atado.mocapElegirSaque(), atado.mocapElegirSaque(), atado.mocapElegirSaque()];
  chk(seq[0] === 'saque' && seq[1] === 'saque_reves' && seq[2] === 'saque' && seq[3] === 'saque_reves',
    `alternancia 1:1 de saques: ${seq.join(' -> ')}`);

  // Ciclo completo hold -> toss (>=30 cm) -> espera enrollada -> strike @f26 con pala↔bola < 5 cm y saque legal
  const ctxS = makeCtx();
  ctxS.serveSpotW.set(0.08, 1.02, -3.27);
  ctxS.serveStage = 'hold';
  for (let i = 0; i < 12; i++) atado.update(dt60, ctxS);
  atado.mocapSaque(0.85, 'saque_reves');
  for (let i = 0; i < 120; i++) {
    atado.update(dt60, ctxS);
    const est = atado.mocapEstado();
    if (est.t >= est.tRelease - 0.015) break;
  }
  const upHold = atado.getUltimaPose();
  const p0 = upHold.leftBallW.clone();
  p0.z = Math.min(p0.z, ctxS.tableCenterZ - ctxS.tableHalfLength - 0.05);
  const p1 = atado.mocapPuntoImpactoSaque(new THREE.Vector3(), p0, ctxS);
  const estRel = atado.mocapEstado();
  const tClipF = estRel.tImpact > estRel.tRelease ? (estRel.tImpact - estRel.tRelease) : 0.55;
  const tToss = THREE.MathUtils.clamp(Math.max(tClipF, 0.52), 0.52, 0.80);
  ctxS.serveStrikeW.copy(p1);
  ctxS.serveStrikeValid = true;
  ctxS.serveStage = 'toss';
  ctxS.serveTossRem = tToss;
  atado.mocapRetargetVuelo(tToss);
  const gAbs = Math.abs(C02.DIMS.gravity || -9.81);
  const bPos = p0.clone();
  const bVel = new THREE.Vector3(
    ((p1.x - p0.x) / tToss) * 1.03,
    Math.max(2.65, ((p1.y - p0.y + 0.5 * gAbs * tToss * tToss) / tToss) * 1.02),
    ((p1.z - p0.z) / tToss) * 1.03
  );
  let maxServeY = bPos.y;
  let rem = tToss;
  while (rem > 0.008) {
    const step = Math.min(dt60, rem);
    rem -= step;
    bPos.addScaledVector(bVel, step);
    bPos.y -= 0.5 * gAbs * step * step;
    bVel.y -= gAbs * step;
    if (bPos.y > maxServeY) maxServeY = bPos.y;
    ctxS.ballPosWorld.copy(bPos);
    ctxS.serveTossRem = rem;
    atado.mocapSincronizar(rem, step);
    atado.update(step, ctxS);
  }
  ctxS.serveStage = 'strike';
  ctxS.serveTossRem = 0;
  ctxS.ballPosWorld.copy(bPos);
  atado.mocapImpactoYa(bPos);
  atado.update(dt60, ctxS);
  const dStrike = atado.getUltimaPose().clonGomaW.distanceTo(bPos);
  const srv = C04.findServeVelocity(bPos, -1);
  const sim = C04.simulateServePath(bPos, srv.v, srv.spin, -1);
  chk(maxServeY >= p0.y + 0.30 && dStrike < 0.05 && Boolean(sim && sim.ok && sim.ownBounce && sim.oppBounce),
    `saque_reves completo: subida=${((maxServeY - p0.y) * 100).toFixed(1)} cm, goma↔bola=${(dStrike * 100).toFixed(1)} cm, legal=${Boolean(sim && sim.ok && sim.ownBounce && sim.oppBounce)}`);

  // Repertorio variado de 12 bolas y velocidad horizontal humana de cadera
  const { atado: avR } = await bindConClips(true);
  const cxR = makeCtx();
  for (let i = 0; i < 30; i++) avR.update(dt60, cxR);
  const shots = [
    [0.00, 1.02, -3.00, 5.0, 0.55],
    [0.25, 1.02, -3.00, 5.0, 0.55],
    [0.55, 1.02, -3.00, 5.5, 0.50],
    [-0.25, 1.02, -3.00, 5.0, 0.55],
    [-0.55, 1.02, -3.00, 5.5, 0.50],
    [0.00, 1.35, -3.00, 4.0, 0.65],
    [-0.30, 1.38, -3.00, 4.0, 0.65],
    [0.30, 1.35, -3.00, 4.0, 0.65],
    [-0.35, 0.98, -3.00, 7.5, 0.30],
    [0.40, 0.98, -3.00, 7.5, 0.30],
    [-0.25, 0.92, -2.55, 3.0, 0.45],
    [0.25, 0.92, -2.55, 3.0, 0.45],
  ];
  const used = {};
  let maxHipVx = 0;
  for (const [sx, sy, sz, sp, eta] of shots) {
    cxR.predictValid = true;
    cxR.predictPosWorld.set(sx, sy, sz);
    cxR.ballPosWorld.set(sx, sy, sz);
    cxR.targetHandWorld.set(sx, sy, sz);
    cxR.shotSpeedMs = sp;
    let chosen = null;
    let prevX = avR.root.position.x;
    for (let f = 0; f < Math.round(eta * 60); f++) {
      cxR.predictT = Math.max(0.02, eta - f * dt60);
      if (!chosen && cxR.predictT <= 0.70) {
        chosen = avR.mocapElegirGolpe(cxR.predictPosWorld, sp, cxR.predictT);
        avR.mocapGolpear(chosen, cxR.predictT, sp > 6.5 || cxR.predictT < 0.35);
      } else if (chosen) {
        avR.mocapSincronizar(cxR.predictT, dt60);
      }
      avR.update(dt60, cxR);
      maxHipVx = Math.max(maxHipVx, Math.abs(avR.root.position.x - prevX) / dt60);
      prevX = avR.root.position.x;
    }
    used[chosen] = (used[chosen] || 0) + 1;
    avR.mocapImpactoYa(cxR.predictPosWorld);
    cxR.predictValid = false;
    cxR.targetHandWorld.set(0, 0.98, -3.10);
    for (let f = 0; f < 27; f++) {
      avR.update(dt60, cxR);
      maxHipVx = Math.max(maxHipVx, Math.abs(avR.root.position.x - prevX) / dt60);
      prevX = avR.root.position.x;
    }
  }
  const all4Used = (used.golpe || 0) > 0 && (used.golpe_alto || 0) > 0 && (used.reves || 0) > 0 && (used.defensivo || 0) > 0;
  chk(all4Used,
    `repertorio usa los 4 clips (especialmente revés): ${JSON.stringify(used)}`);
  chk(maxHipVx <= 3.4,
    `velocidad horizontal de cadera humana (sin teletransporte): pico=${maxHipVx.toFixed(2)} m/s <= 3.40 m/s`);
}

console.log('\n— 19 · Mirada VR sin inversión, limpieza de pala en saque_reves y los 7 nuevos clips (14 clips totales)');
{
  // 1) Verifica en código fuente (c12 y game.html) que camXR.position no pasa por rig.worldToLocal
  const c12Src = readFileSync(new URL('../src/game/core/c12_pingponggame.js', import.meta.url), 'utf8');
  const htmlSrc = readFileSync(new URL(PUB.href.replace(/\/$/, '') + '/game.html'), 'utf8');
  const noDoubleXf = (src) => src.includes('cx.playerHeadWorld.copy(camXR.position)') &&
    !src.includes('this.rig.worldToLocal(cx.playerHeadWorld)');
  chk(noDoubleXf(c12Src) && noDoubleXf(htmlSrc),
    'WebXR playerHeadWorld lee camXR.position en espacio rig sin doble inversión rig.worldToLocal');

  // 2) Dirección 3D real de la nariz del avatar sigue al jugador (HMD +X -> nariz +X, HMD -X -> nariz -X)
  const { atado: avG } = await bindConClips(true);
  let sm = null;
  avG.root.traverse((o) => { if (o.isSkinnedMesh) sm = o; });
  const posAttr = sm.geometry.attributes.position;
  const skinIdx = sm.geometry.attributes.skinIndex;
  const skinWgt = sm.geometry.attributes.skinWeight;
  const headIdx = sm.skeleton.bones.indexOf(avG.bones['mixamorig:Head']);
  avG.root.position.set(0, 0, 0);
  avG.root.rotation.set(0, 0, 0);
  avG.root.updateMatrixWorld(true);
  const tmpV = new THREE.Vector3();
  let noseIdx = -1, bestNoseZ = -99;
  for (let vi = 0; vi < posAttr.count; vi++) {
    let hw = 0;
    for (let j = 0; j < 4; j++) if (skinIdx.getComponent(vi, j) === headIdx) hw += skinWgt.getComponent(vi, j);
    if (hw > 0.5) {
      tmpV.fromBufferAttribute(posAttr, vi);
      sm.applyBoneTransform(vi, tmpV);
      tmpV.applyMatrix4(sm.matrixWorld);
      if (tmpV.z > bestNoseZ) { bestNoseZ = tmpV.z; noseIdx = vi; }
    }
  }
  const measureNoseDirX = (px) => {
    const cx = makeCtx();
    cx.gazeHmdK = 1;
    cx.strokePhase = 'idle';
    cx.playerHeadWorld.set(px, 1.65, 0.2);
    for (let i = 0; i < 45; i++) avG.update(dt60, cx);
    avG.root.updateMatrixWorld(true);
    const hP = avG.bones['mixamorig:Head'].getWorldPosition(new THREE.Vector3());
    tmpV.fromBufferAttribute(posAttr, noseIdx);
    sm.applyBoneTransform(noseIdx, tmpV);
    tmpV.applyMatrix4(sm.matrixWorld);
    return tmpV.sub(hP).normalize().x;
  };
  const noseX0 = measureNoseDirX(0);
  const noseXR = measureNoseDirX(+0.8);
  const noseXL = measureNoseDirX(-0.8);
  chk(noseIdx >= 0 && noseXR > noseX0 + 0.12 && noseXL < noseX0 - 0.12,
    `nariz 3D gira al lado real del jugador: HMD=+0.8->nx=${noseXR.toFixed(3)}, HMD=0->${noseX0.toFixed(3)}, HMD=-0.8->${noseXL.toFixed(3)}`);

  // 3) En saque_reves la pala no atraviesa el pecho en hold/toss y golpea preciso
  const srGltf = await cargaGlb('assets/avatares/mocap/basico_saque_reves_bajo.glb');
  avG.mocapAdjuntar('saque_reves', srGltf, {
    role: 'serve', side: 'backhand', tRelease: 23 / 30, tImpact: 26 / 30, tags: ['saque', 'reves', 'bajo'],
  });
  const cxSr = makeCtx();
  cxSr.serveSpotW.set(0.08, 1.02, -3.27);
  cxSr.serveStage = 'hold';
  for (let i = 0; i < 12; i++) avG.update(dt60, cxSr);
  avG.mocapSaque(0.85, 'saque_reves');
  const sp1 = avG.bones['mixamorig:Spine1'], sp2 = avG.bones['mixamorig:Spine2'];
  const pSp1 = new THREE.Vector3(), pSp2 = new THREE.Vector3(), qR = new THREE.Quaternion(), fwdV = new THREE.Vector3();
  let minChestFwd = 99;
  for (let f = 0; f < 55; f++) {
    avG.update(dt60, cxSr);
    sp1.getWorldPosition(pSp1); sp2.getWorldPosition(pSp2);
    avG.root.getWorldQuaternion(qR);
    fwdV.set(0, 0, 1).applyQuaternion(qR).normalize();
    const chest = pSp1.add(pSp2).multiplyScalar(0.5);
    const blade = avG.getUltimaPose().clonGomaW;
    minChestFwd = Math.min(minChestFwd, blade.clone().sub(chest).dot(fwdV));
  }
  chk(minChestFwd >= 0.255,
    `saque_reves despeja el torso sin penetrar pecho: minFwd=${(minChestFwd * 100).toFixed(1)} cm >= 25.5 cm`);

  // 4) Cargar los 14 clips completos (incluidos los 7 nuevos de 60 f) y validar dedos, zonas y precisión
  const { atado: av14 } = await bindConClips(true);
  av14.mocapAdjuntar('saque_reves', srGltf, {
    role: 'serve', side: 'backhand', tRelease: 23 / 30, tImpact: 26 / 30, tags: ['saque', 'reves', 'bajo'],
  });
  const newDefs = [
    ['golpe_bajo',       'assets/avatares/mocap/basico_golpe_derecha_bajo.glb',        { role: 'stroke', side: 'forehand', tImpact: 15 / 30, tags: ['derecha', 'ataque', 'bajo'] }],
    ['reves_medio',      'assets/avatares/mocap/basico_golpe_reves_ataque_medio.glb', { role: 'stroke', side: 'backhand', tImpact: 32 / 30, tags: ['reves', 'ataque', 'medio'] }],
    ['reves_bajo',       'assets/avatares/mocap/basico_golpe_reves_ataque_bajo.glb',  { role: 'stroke', side: 'backhand', tImpact: 32 / 30, tags: ['reves', 'ataque', 'bajo'] }],
    ['reves_alto',       'assets/avatares/mocap/basico_golpe_reves_ataque_alto.glb',  { role: 'stroke', side: 'backhand', tImpact: 32 / 30, tags: ['reves', 'ataque', 'alto'] }],
    ['dejada_derecha',   'assets/avatares/mocap/basico_dejada_derecha.glb',           { role: 'stroke', side: 'forehand', tImpact: 28 / 30, tags: ['corta', 'dejada', 'lunge'] }],
    ['dejada_reves',     'assets/avatares/mocap/basico_dejada_reves.glb',             { role: 'stroke', side: 'backhand', tImpact: 25 / 30, tags: ['corta', 'dejada', 'lunge'] }],
    ['estirada_derecha', 'assets/avatares/mocap/basico_estirada_derecha.glb',         { role: 'stroke', side: 'forehand', tImpact: 31 / 30, tags: ['estirada', 'larga', 'lunge'] }],
    ['estirada_reves',   'assets/avatares/mocap/basico_estirada_reves.glb',           { role: 'stroke', side: 'backhand', tImpact: 25 / 30, tags: ['estirada', 'larga', 'lunge'] }],
  ];
  const rFingerRestQ = {};
  for (const [kn, bn] of Object.entries(av14.bones)) {
    if (/^mixamorig:RightHand(Thumb|Index|Middle|Ring|Pinky)/i.test(kn)) rFingerRestQ[kn] = bn.quaternion.clone();
  }
  let allNewAttached = true;
  for (const [id, pathRel, opt] of newDefs) {
    if (!av14.mocapAdjuntar(id, await cargaGlb(pathRel), opt)) allNewAttached = false;
  }
  const lista14 = av14.mocapLista();
  chk(allNewAttached && lista14.hasIdle && lista14.serves.length === 2 && lista14.strokes.length === 12,
    `15 clips activos (1 idle + ${lista14.serves.length} saques + ${lista14.strokes.length} golpes)`);

  // Verificar Regla 1 (dedos derechos bit a bit intactos pese a curvas en 5 GLB fuente)
  const cx14 = makeCtx();
  av14.mocapGolpear('reves_medio', 0.85, false);
  for (let i = 0; i < 40; i++) av14.update(dt60, cx14);
  let maxFingerErr = 0;
  for (const [kn, rq] of Object.entries(rFingerRestQ)) {
    const q = av14.bones[kn].quaternion;
    maxFingerErr = Math.max(
      maxFingerErr,
      Math.abs(q.x - rq.x), Math.abs(q.y - rq.y), Math.abs(q.z - rq.z), Math.abs(q.w - rq.w)
    );
  }
  chk(maxFingerErr < 1e-6,
    `Regla 1 intacta con los 15 clips (dedos derechos en rest exacto: maxErr=${maxFingerErr.toExponential(1)})`);

  // Verificar selección por zona de cada uno de los clips (incl. golpe_bajo vs golpe)
  const avSel = (await (async () => {
    const { atado } = await bindConClips(true);
    for (const [id, pathRel, opt] of newDefs) atado.mocapAdjuntar(id, await cargaGlb(pathRel), opt);
    return atado;
  })());
  const cxSel = makeCtx();
  for (let i = 0; i < 20; i++) avSel.update(dt60, cxSel);
  const zDerBajo  = avSel.mocapElegirGolpe(new THREE.Vector3(-0.38, 0.92, -3.05), 4.5, 0.72);
  const zDerMed   = avSel.mocapElegirGolpe(new THREE.Vector3(-0.38, 1.08, -3.05), 4.5, 0.72);
  const zRevBajo  = avSel.mocapElegirGolpe(new THREE.Vector3(+0.22, 1.00, -3.05), 4.5, 0.85);
  const zRevMedio = avSel.mocapElegirGolpe(new THREE.Vector3(+0.22, 1.24, -3.05), 4.5, 0.85);
  const zRevAlto  = avSel.mocapElegirGolpe(new THREE.Vector3(+0.22, 1.46, -3.05), 4.5, 0.85);
  const zDejDer   = avSel.mocapElegirGolpe(new THREE.Vector3(-0.22, 0.96, -2.40), 3.0, 0.72);
  const zDejRev   = avSel.mocapElegirGolpe(new THREE.Vector3(+0.22, 0.96, -2.40), 3.0, 0.65);
  const zEstDer   = avSel.mocapElegirGolpe(new THREE.Vector3(-0.64, 0.98, -2.35), 4.5, 0.80);
  const zEstRev   = avSel.mocapElegirGolpe(new THREE.Vector3(+0.64, 0.98, -2.35), 4.5, 0.72);
  const deepOutL  = avSel.mocapElegirGolpe(new THREE.Vector3(+0.64, 1.02, -2.95), 5.0, 0.75);
  const deepOutR  = avSel.mocapElegirGolpe(new THREE.Vector3(-0.64, 1.02, -2.95), 5.0, 0.75);
  chk(zDerBajo === 'golpe_bajo' && zDerMed === 'golpe' &&
      zRevBajo === 'reves_bajo' && zRevMedio === 'reves_medio' && zRevAlto === 'reves_alto' &&
      zDejDer === 'dejada_derecha' && zDejRev === 'dejada_reves' &&
      zEstDer === 'estirada_derecha' && zEstRev === 'estirada_reves' &&
      !deepOutL.startsWith('estirada') && !deepOutR.startsWith('estirada') &&
      !deepOutL.startsWith('dejada') && !deepOutR.startsWith('dejada'),
    `selección por zona 9/9 + sin estirada en fondo/saque: db=${zDerBajo}, dm=${zDerMed}, rb=${zRevBajo}, rm=${zRevMedio}, ra=${zRevAlto}, dd=${zDejDer}, dr=${zDejRev}, ed=${zEstDer}, er=${zEstRev}, deep=(${deepOutR},${deepOutL})`);

  // Verificar precisión goma↔bola (< 5.0 cm) y Hips.z <= -2.97 m (sin meterse en la mesa) en lunges y revés medio
  const checkNewClipReach = async (id, tgt, eta) => {
    const { atado: avT } = await bindConClips(true);
    const def = newDefs.find((d) => d[0] === id);
    avT.mocapAdjuntar(id, await cargaGlb(def[1]), def[2]);
    const cT = makeCtx();
    for (let i = 0; i < 20; i++) avT.update(dt60, cT);
    cT.predictValid = true;
    cT.predictPosWorld.copy(tgt);
    cT.ballPosWorld.copy(tgt);
    cT.targetHandWorld.copy(tgt);
    cT.predictT = eta;
    avT.mocapGolpear(id, eta, false);
    const steps = Math.max(10, Math.round(eta * 60));
    const hW = new THREE.Vector3();
    let worstHipZ = -99;
    for (let f = 0; f < steps; f++) {
      cT.predictT = Math.max(0.01, eta - f * dt60);
      avT.mocapSincronizar(cT.predictT, dt60);
      avT.update(dt60, cT);
      avT.bones['mixamorig:Hips'].getWorldPosition(hW);
      if (hW.z > worstHipZ) worstHipZ = hW.z;
    }
    const distCm = avT.getUltimaPose().clonGomaW.distanceTo(tgt) * 100;
    return { distCm, worstHipZ };
  };
  for (const [id, tgt, eta] of [
    ['dejada_derecha',   new THREE.Vector3(-0.22, 0.96, -2.40), 0.72],
    ['dejada_reves',     new THREE.Vector3(+0.22, 0.96, -2.40), 0.65],
    ['estirada_derecha', new THREE.Vector3(-0.64, 0.98, -2.35), 0.80],
    ['estirada_reves',   new THREE.Vector3(+0.64, 0.98, -2.35), 0.72],
    ['golpe_bajo',       new THREE.Vector3(-0.42, 0.92, -3.02), 0.65],
    ['reves_medio',      new THREE.Vector3(+0.22, 1.24, -3.05), 0.85],
  ]) {
    const r = await checkNewClipReach(id, tgt, eta);
    chk(r.distCm < 5.0 && r.worstHipZ <= -2.97,
      `alcance ${id}: goma↔bola=${r.distCm.toFixed(1)} cm < 5.0 cm · Hips.z=${r.worstHipZ.toFixed(3)} <= -2.970`);
  }
}

console.log('\n— 20 · Corrección de canto (punto dulce), reglas de recepción/estirada y retargeting en b_female.glb');
{
  // 1) En estiradas y dejadas al impacto la cara (punto dulce |faceZ| >= 0.80) mira a la bola, NO el canto
  const lungeIds = [
    ['estirada_derecha', 'assets/avatares/mocap/basico_estirada_derecha.glb', { role: 'stroke', side: 'forehand', tImpact: 31 / 30, tags: ['estirada', 'larga', 'lunge'] }, new THREE.Vector3(-0.64, 0.98, -2.35), 0.80],
    ['estirada_reves',   'assets/avatares/mocap/basico_estirada_reves.glb',   { role: 'stroke', side: 'backhand', tImpact: 25 / 30, tags: ['estirada', 'larga', 'lunge'] }, new THREE.Vector3(+0.64, 0.98, -2.35), 0.72],
    ['dejada_derecha',   'assets/avatares/mocap/basico_dejada_derecha.glb',   { role: 'stroke', side: 'forehand', tImpact: 28 / 30, tags: ['corta', 'dejada', 'lunge'] }, new THREE.Vector3(-0.22, 0.96, -2.40), 0.72],
    ['dejada_reves',     'assets/avatares/mocap/basico_dejada_reves.glb',     { role: 'stroke', side: 'backhand', tImpact: 25 / 30, tags: ['corta', 'dejada', 'lunge'] }, new THREE.Vector3(+0.22, 0.96, -2.40), 0.65],
  ];
  for (const [id, pathRel, opt, tgt, eta] of lungeIds) {
    const { atado: avL } = await bindConClips(true);
    avL.mocapAdjuntar(id, await cargaGlb(pathRel), opt);
    const cL = makeCtx();
    cL.paddleForehandNormalW.set(0, 0, 1);
    for (let i = 0; i < 20; i++) avL.update(dt60, cL);
    cL.predictValid = true;
    cL.predictPosWorld.copy(tgt);
    cL.ballPosWorld.copy(tgt);
    cL.targetHandWorld.copy(tgt);
    cL.predictT = eta;
    avL.mocapGolpear(id, eta, false);
    const steps = Math.max(10, Math.round(eta * 60));
    for (let f = 0; f < steps; f++) {
      cL.predictT = Math.max(0.01, eta - f * dt60);
      avL.mocapSincronizar(cL.predictT, dt60);
      avL.update(dt60, cL);
    }
    const qSock = avL.paddleSocket.getWorldQuaternion(new THREE.Quaternion());
    const nFaceZ = Math.abs(new THREE.Vector3(0, 0, 1).applyQuaternion(qSock).normalize().z);
    const dCm = avL.getUltimaPose().clonGomaW.distanceTo(tgt) * 100;
    const estEnd = id.startsWith('estirada') ? Math.abs(avL.root.position.x) < (cL.tableHalfWidth + 0.20) : true;
    chk(nFaceZ >= 0.80 && dCm < 5.0 && estEnd,
      `punto dulce ${id}: |faceZ|=${nFaceZ.toFixed(2)} >= 0.80 · goma↔bola=${dCm.toFixed(1)} cm · rootX=${avL.root.position.x.toFixed(2)}`);
  }

  // 2) Recepción de saque / fondo (z=-3.00) jamás dispara estirada_* ni dejada_*
  const { atado: avTact } = await bindConClips(true);
  const allExtra = [
    ['golpe_bajo',       'assets/avatares/mocap/basico_golpe_derecha_bajo.glb',        { role: 'stroke', side: 'forehand', tImpact: 15 / 30, tags: ['derecha', 'ataque', 'bajo'] }],
    ['reves_medio',      'assets/avatares/mocap/basico_golpe_reves_ataque_medio.glb', { role: 'stroke', side: 'backhand', tImpact: 32 / 30, tags: ['reves', 'ataque', 'medio'] }],
    ['reves_bajo',       'assets/avatares/mocap/basico_golpe_reves_ataque_bajo.glb',  { role: 'stroke', side: 'backhand', tImpact: 32 / 30, tags: ['reves', 'ataque', 'bajo'] }],
    ['reves_alto',       'assets/avatares/mocap/basico_golpe_reves_ataque_alto.glb',  { role: 'stroke', side: 'backhand', tImpact: 32 / 30, tags: ['reves', 'ataque', 'alto'] }],
    ['dejada_derecha',   'assets/avatares/mocap/basico_dejada_derecha.glb',           { role: 'stroke', side: 'forehand', tImpact: 28 / 30, tags: ['corta', 'dejada', 'lunge'] }],
    ['dejada_reves',     'assets/avatares/mocap/basico_dejada_reves.glb',             { role: 'stroke', side: 'backhand', tImpact: 25 / 30, tags: ['corta', 'dejada', 'lunge'] }],
    ['estirada_derecha', 'assets/avatares/mocap/basico_estirada_derecha.glb',         { role: 'stroke', side: 'forehand', tImpact: 31 / 30, tags: ['estirada', 'larga', 'lunge'] }],
    ['estirada_reves',   'assets/avatares/mocap/basico_estirada_reves.glb',           { role: 'stroke', side: 'backhand', tImpact: 25 / 30, tags: ['estirada', 'larga', 'lunge'] }],
  ];
  for (const [id, pRel, opt] of allExtra) avTact.mocapAdjuntar(id, await cargaGlb(pRel), opt);
  const cTact = makeCtx();
  for (let i = 0; i < 20; i++) avTact.update(dt60, cTact);
  const srvR = avTact.mocapElegirGolpe(new THREE.Vector3(-0.60, 1.02, -3.00), 5.2, 0.65);
  const srvL = avTact.mocapElegirGolpe(new THREE.Vector3(+0.60, 1.02, -3.00), 5.2, 0.65);
  const srvC = avTact.mocapElegirGolpe(new THREE.Vector3(0.00, 1.02, -3.00), 5.2, 0.65);
  chk(!srvR.startsWith('estirada') && !srvL.startsWith('estirada') && !srvC.startsWith('estirada') &&
      !srvR.startsWith('dejada') && !srvL.startsWith('dejada') && !srvC.startsWith('dejada'),
    `recepción de saque / fondo limpia (sin estiradas/dejadas): R=${srvR}, L=${srvL}, C=${srvC}`);

  // 3) Retargeting completo sobre b_female.glb (66 huesos, PaddleSocket sintético, Regla 1, 14 clips y alcance)
  const femGltf = await cargaGlb('assets/avatares/b_female.glb');
  femGltf.scene.traverse((o) => {
    const org = o.userData && o.userData.name;
    if (typeof org === 'string' && org.indexOf('mixamorig:') === 0) o.name = org;
  });
  const sysF = AVIK.createSkinnedAvatarSystem(THREE);
  const avFem = sysF.bindGlbAvatar(femGltf.scene, { ...AVIK.AVATAR_PRESETS.basico, retargetFrom: 'basico' });
  avFem.setSubjectHeightMeters(1.68);
  const femPalaOk = avFem.montarPalaNativa(PALA_GLTF.scene.clone(true));
  const femFingerRest = {};
  for (const [kn, bn] of Object.entries(avFem.bones)) {
    if (/^mixamorig:RightHand(Thumb|Index|Middle|Ring|Pinky)/i.test(kn)) femFingerRest[kn] = bn.quaternion.clone();
  }
  let femAll14 = true;
  for (const [id, g] of Object.entries(GLBS)) if (!avFem.mocapAdjuntar(id, g)) femAll14 = false;
  if (!avFem.mocapAdjuntar('saque_reves', await cargaGlb('assets/avatares/mocap/basico_saque_reves_bajo.glb'), {
    role: 'serve', side: 'backhand', tRelease: 23 / 30, tImpact: 26 / 30, tags: ['saque', 'reves', 'bajo'],
  })) femAll14 = false;
  for (const [id, pRel, opt] of allExtra) if (!avFem.mocapAdjuntar(id, await cargaGlb(pRel), opt)) femAll14 = false;
  const fList = avFem.mocapLista();
  chk(avFem.socketNativo && femPalaOk && femAll14 && fList.serves.length === 2 && fList.strokes.length === 12,
    `b_female.glb socketNativo=${avFem.socketNativo}, pala=${femPalaOk}, 15 clips activos (${fList.serves.length} saques + ${fList.strokes.length} golpes)`);

  // Regla 1 en b_female.glb + verificar 5 alcances clave con cero NaN
  const checkFem = (id, tgt, eta, isServe) => {
    const cF = makeCtx();
    cF.hmdHeightM = undefined;
    cF.paddleForehandNormalW.set(0, 0, 1);
    for (let i = 0; i < 15; i++) avFem.update(dt60, cF);
    if (isServe) {
      cF.serveSpotW.set(0.08, 1.02, -3.27);
      cF.serveStage = 'hold';
      for (let i = 0; i < 10; i++) avFem.update(dt60, cF);
      avFem.mocapSaque(0.85, id);
      for (let i = 0; i < 100; i++) {
        avFem.update(dt60, cF);
        const e = avFem.mocapEstado();
        if (e.t >= e.tRelease - 0.015) break;
      }
      const p0 = avFem.getUltimaPose().leftBallW.clone();
      p0.z = Math.min(p0.z, cF.tableCenterZ - cF.tableHalfLength - 0.05);
      const p1 = avFem.mocapPuntoImpactoSaque(new THREE.Vector3(), p0, cF);
      cF.serveStrikeW.copy(p1);
      cF.serveStrikeValid = true;
      cF.serveStage = 'toss';
      const tT = 0.52;
      cF.serveTossRem = tT;
      avFem.mocapRetargetVuelo(tT);
      const gAbs = Math.abs(C02.DIMS.gravity || -9.81);
      const bPos = p0.clone();
      const bVel = new THREE.Vector3(
        (p1.x - p0.x) / tT,
        (p1.y - p0.y + 0.5 * gAbs * tT * tT) / tT,
        (p1.z - p0.z) / tT
      );
      let rem = tT;
      while (rem > 0.008) {
        const s = Math.min(dt60, rem); rem -= s;
        bPos.addScaledVector(bVel, s);
        bPos.y -= 0.5 * gAbs * s * s;
        bVel.y -= gAbs * s;
        cF.ballPosWorld.copy(bPos);
        cF.serveTossRem = rem;
        avFem.mocapSincronizar(rem, s);
        avFem.update(s, cF);
      }
      cF.serveStage = 'strike'; cF.serveTossRem = 0;
      cF.ballPosWorld.copy(bPos);
      avFem.mocapImpactoYa(bPos);
      avFem.update(dt60, cF);
      return avFem.getUltimaPose().clonGomaW.distanceTo(bPos) * 100;
    } else {
      cF.predictValid = true;
      cF.predictPosWorld.copy(tgt);
      cF.ballPosWorld.copy(tgt);
      cF.targetHandWorld.copy(tgt);
      cF.predictT = eta;
      avFem.mocapGolpear(id, eta, false);
      const steps = Math.max(10, Math.round(eta * 60));
      for (let f = 0; f < steps; f++) {
        cF.predictT = Math.max(0.01, eta - f * dt60);
        avFem.mocapSincronizar(cF.predictT, dt60);
        avFem.update(dt60, cF);
      }
      return avFem.getUltimaPose().clonGomaW.distanceTo(tgt) * 100;
    }
  };
  const dFemGolpe = checkFem('golpe', new THREE.Vector3(-0.35, 1.02, -3.05), 0.60, false);
  const dFemGolpeBajo = checkFem('golpe_bajo', new THREE.Vector3(-0.42, 0.92, -3.02), 0.65, false);
  const dFemRevM  = checkFem('reves_medio', new THREE.Vector3(+0.22, 1.24, -3.05), 0.85, false);
  const dFemDejD  = checkFem('dejada_derecha', new THREE.Vector3(-0.22, 0.96, -2.40), 0.72, false);
  const dFemEstR  = checkFem('estirada_reves', new THREE.Vector3(+0.64, 0.98, -2.35), 0.72, false);
  const dFemSrvR  = checkFem('saque_reves', null, 0, true);
  let maxFemFing = 0;
  for (const [kn, rq] of Object.entries(femFingerRest)) {
    const q = avFem.bones[kn].quaternion;
    maxFemFing = Math.max(maxFemFing, Math.abs(q.x - rq.x), Math.abs(q.y - rq.y), Math.abs(q.z - rq.z), Math.abs(q.w - rq.w));
  }
  const femPos = avFem.getUltimaPose().clonGomaW;
  const femNoNaN = Number.isFinite(femPos.x) && Number.isFinite(femPos.y) && Number.isFinite(femPos.z);
  chk(femNoNaN && maxFemFing < 1e-6 &&
      dFemGolpe < 5.0 && dFemGolpeBajo < 5.0 && dFemRevM < 5.0 && dFemDejD < 5.0 && dFemEstR < 5.0 && dFemSrvR < 5.0,
    `b_female.glb alcances (<5cm) y agarre intacto (${maxFemFing.toExponential(1)}): golpe=${dFemGolpe.toFixed(1)}, gBajo=${dFemGolpeBajo.toFixed(1)}, revM=${dFemRevM.toFixed(1)}, dejD=${dFemDejD.toFixed(1)}, estR=${dFemEstR.toFixed(1)}, srvR=${dFemSrvR.toFixed(1)}`);

  // 4) Cualquier malla con los mismos huesos Mixamo (nombres sin prefijo como avatar_prueba_nombres.glb)
  const bareGltf = await cargaGlb('lab/avatar_prueba_nombres.glb');
  const sysBare = AVIK.createSkinnedAvatarSystem(THREE);
  const avBare = sysBare.bindGlbAvatar(bareGltf.scene, { ...AVIK.AVATAR_PRESETS.basico, retargetFrom: 'basico' });
  const barePalaOk = avBare.montarPalaNativa(PALA_GLTF.scene.clone(true));
  let bareAll15 = true;
  for (const [id, g] of Object.entries(GLBS)) if (!avBare.mocapAdjuntar(id, g)) bareAll15 = false;
  if (!avBare.mocapAdjuntar('saque_reves', await cargaGlb('assets/avatares/mocap/basico_saque_reves_bajo.glb'), {
    role: 'serve', side: 'backhand', tRelease: 23 / 30, tImpact: 26 / 30, tags: ['saque', 'reves', 'bajo'],
  })) bareAll15 = false;
  for (const [id, pRel, opt] of allExtra) if (!avBare.mocapAdjuntar(id, await cargaGlb(pRel), opt)) bareAll15 = false;
  const bareList = avBare.mocapLista();
  chk(Object.keys(avBare.bones).length >= 65 && avBare.socketNativo && barePalaOk && bareAll15 && bareList.strokes.length === 12,
    `malla externa sin prefijo (avatar_prueba_nombres.glb): huesos=${Object.keys(avBare.bones).length}, socket=${avBare.socketNativo}, strokes=${bareList.strokes.length}`);
}

console.log('\n— 20 · Clips de evento (celebración/derrota) · role="event" y mocapReproducirEvento');
{
  const { atado } = await bindConClips(true);
  const ctxE = makeCtx();
  const fingerRestE = {};
  for (const k of Object.keys(atado.bones)) {
    if (/right.*hand.*(thumb|index|middle|ring|pinky)/i.test(k)) {
      fingerRestE[k] = atado.bones[k].quaternion.clone();
    }
  }
  const okEv = atado.mocapAdjuntar('victoria_set_test', GLBS.golpe_alto, {
    role: 'event',
    eventType: 'partido_ganado',
    tags: ['evento', 'victoria'],
  });
  const lst = atado.mocapLista();
  const inEvents = lst.events.includes('victoria_set_test');
  const notInStrokes = !lst.strokes.includes('victoria_set_test') && !lst.serves.includes('victoria_set_test');
  const triggered = atado.mocapReproducirEvento('partido_ganado');
  const activeAfterTrig = atado.mocapEstado().activo;
  for (let i = 0; i < 90; i++) atado.update(dt60, ctxE);
  const activeAfterEnd = atado.mocapEstado().activo;
  let maxEvFingerDiff = 0;
  for (const [k, rq] of Object.entries(fingerRestE)) {
    const q = atado.bones[k].quaternion;
    maxEvFingerDiff = Math.max(maxEvFingerDiff, Math.abs(q.x - rq.x), Math.abs(q.y - rq.y), Math.abs(q.z - rq.z), Math.abs(q.w - rq.w));
  }
  chk(okEv && inEvents && notInStrokes && triggered === 'victoria_set_test' &&
      activeAfterTrig === 'victoria_set_test' && activeAfterEnd === 'idle' && maxEvFingerDiff < 1e-6,
    `evento role='event': trig=${triggered}, mid=${activeAfterTrig}, fin=${activeAfterEnd}, fingers=${maxEvFingerDiff.toExponential(1)}`);
}

console.log('\n— 21 · Opción A · Mano hábil Zurdo (Left) real sobre basico.glb y b_female.glb');
{
  const loadFemaleGltf = () => cargaGlb('assets/avatares/b_female.glb');
  const allExtra21 = [
    ['saque_reves', 'assets/avatares/mocap/basico_saque_reves_bajo.glb', { role: 'serve', side: 'backhand', tRelease: 23 / 30, tImpact: 26 / 30, tags: ['saque', 'reves', 'bajo'] }],
    ['golpe_bajo', 'assets/avatares/mocap/basico_golpe_derecha_bajo.glb', { role: 'stroke', side: 'forehand', tImpact: 15 / 30, tags: ['derecha', 'ataque', 'bajo'] }],
    ['reves_medio', 'assets/avatares/mocap/basico_golpe_reves_ataque_medio.glb', { role: 'stroke', side: 'backhand', tImpact: 32 / 30, tags: ['reves', 'ataque', 'medio'] }],
    ['reves_bajo', 'assets/avatares/mocap/basico_golpe_reves_ataque_bajo.glb', { role: 'stroke', side: 'backhand', tImpact: 32 / 30, tags: ['reves', 'ataque', 'bajo'] }],
    ['reves_alto', 'assets/avatares/mocap/basico_golpe_reves_ataque_alto.glb', { role: 'stroke', side: 'backhand', tImpact: 32 / 30, tags: ['reves', 'ataque', 'alto'] }],
    ['dejada_derecha', 'assets/avatares/mocap/basico_dejada_derecha.glb', { role: 'stroke', side: 'forehand', tImpact: 28 / 30, tags: ['corta', 'dejada', 'lunge'] }],
    ['dejada_reves', 'assets/avatares/mocap/basico_dejada_reves.glb', { role: 'stroke', side: 'backhand', tImpact: 25 / 30, tags: ['corta', 'dejada', 'lunge'] }],
    ['estirada_derecha', 'assets/avatares/mocap/basico_estirada_derecha.glb', { role: 'stroke', side: 'forehand', tImpact: 31 / 30, tags: ['estirada', 'larga', 'lunge'] }],
    ['estirada_reves', 'assets/avatares/mocap/basico_estirada_reves.glb', { role: 'stroke', side: 'backhand', tImpact: 25 / 30, tags: ['estirada', 'larga', 'lunge'] }],
  ];
  for (const [label, loaderFn] of [['basico', async () => {
    const { atado } = await bindConClips(true);
    return atado;
  }], ['b_female', async () => {
    const gF = await loadFemaleGltf();
    const sF = AVIK.createSkinnedAvatarSystem(THREE);
    const avF = sF.bindGlbAvatar(gF.scene, { ...AVIK.AVATAR_PRESETS.basico, defaultHeightM: 1.68, retargetFrom: 'basico' });
    avF.setSubjectHeightMeters(1.68);
    avF.montarPalaNativa(PALA_GLTF.scene.clone(true));
    for (const [id, g] of Object.entries(GLBS)) avF.mocapAdjuntar(id, g);
    return avF;
  }]]) {
    const avL = await loaderFn();
    for (const [id, rel, opt] of allExtra21) avL.mocapAdjuntar(id, await cargaGlb(rel), opt);

    avL.setHandedness('left');
    const dbgL = avL.getDebugState();
    chk(avL.socketNativo && dbgL.handedness === 'left' && dbgL.facing.domSideX === 1 &&
        avL.paddleSocket && avL.paddleSocket.parent === avL.bones['mixamorig:LeftHand'],
      `${label} zurdo: socketNativo en LeftHand, domSideX=${dbgL.facing.domSideX}`);

    const leftFingerRest = {};
    for (const k of Object.keys(avL.bones)) {
      if (/left.*hand.*(thumb|index|middle|ring|pinky)/i.test(k)) {
        leftFingerRest[k] = avL.bones[k].quaternion.clone();
      }
    }

    const cxL = makeCtx();
    for (let i = 0; i < 20; i++) avL.update(dt60, cxL);

    // Selección zurda espejada: +X es derecha (forehand) y -X es revés (backhand)
    const pFh = new THREE.Vector3(+0.38, 1.08, -3.05);
    const pBh = new THREE.Vector3(-0.24, 1.24, -3.05);
    const pickFh = avL.mocapElegirGolpe(pFh, 4.8, 0.65);
    const pickBh = avL.mocapElegirGolpe(pBh, 4.8, 0.78);
    chk(pickFh === 'golpe' && pickBh === 'reves_medio',
      `${label} zurdo selección espejada: +X->${pickFh}, -X->${pickBh}`);

    const runStrokeL = (id, tgt, eta) => {
      avL.mocapAIdle();
      for (let i = 0; i < 10; i++) avL.update(dt60, cxL);
      cxL.serveStage = 'none';
      cxL.predictValid = true;
      cxL.predictPosWorld.copy(tgt);
      cxL.ballPosWorld.copy(tgt);
      cxL.targetHandWorld.copy(tgt);
      cxL.predictT = eta;
      avL.mocapGolpear(id, eta, false);
      const steps = Math.max(10, Math.round(eta * 60));
      for (let f = 0; f < steps; f++) {
        cxL.predictT = Math.max(0.01, eta - f * dt60);
        avL.mocapSincronizar(cxL.predictT, dt60);
        avL.update(dt60, cxL);
      }
      const distCm = avL.getUltimaPose().clonGomaW.distanceTo(tgt) * 100;
      const qS = avL.paddleSocket.getWorldQuaternion(new THREE.Quaternion());
      const fz = Math.abs(new THREE.Vector3(0, 0, 1).applyQuaternion(qS).normalize().z);
      return { distCm, fz };
    };
    const rGolpe = runStrokeL('golpe', new THREE.Vector3(+0.38, 1.06, -3.05), 0.62);
    const rRevM = runStrokeL('reves_medio', new THREE.Vector3(-0.24, 1.24, -3.05), 0.80);
    const rDejD = runStrokeL('dejada_derecha', new THREE.Vector3(+0.22, 0.96, -2.40), 0.72);
    const rEstR = runStrokeL('estirada_reves', new THREE.Vector3(-0.64, 0.98, -2.35), 0.72);
    chk(rGolpe.distCm < 5.0 && rGolpe.fz >= 0.80 && rRevM.distCm < 5.0 && rRevM.fz >= 0.80 &&
        rDejD.distCm < 5.0 && rDejD.fz >= 0.80 && rEstR.distCm < 5.0 && rEstR.fz >= 0.80,
      `${label} zurdo alcances (<5cm) y punto dulce (|fz|>=0.80): golpe=${rGolpe.distCm.toFixed(1)}/${rGolpe.fz.toFixed(2)}, revM=${rRevM.distCm.toFixed(1)}/${rRevM.fz.toFixed(2)}, dejD=${rDejD.distCm.toFixed(1)}/${rDejD.fz.toFixed(2)}, estR=${rEstR.distCm.toFixed(1)}/${rEstR.fz.toFixed(2)}`);

    // Saque zurdo completo: bola en mano derecha (x < 0), toss >= 30 cm, impacto < 5 cm, saque legal
    cxL.predictValid = false;
    cxL.serveSpotW.set(-0.08, 1.02, -3.27);
    cxL.serveStage = 'hold';
    for (let i = 0; i < 12; i++) avL.update(dt60, cxL);
    avL.mocapSaque(0.85, 'saque');
    for (let i = 0; i < 120; i++) {
      avL.update(dt60, cxL);
      const stS = avL.mocapEstado();
      if (stS.t >= stS.tRelease - 0.015) break;
    }
    const p0L = avL.getUltimaPose().leftBallW.clone();
    const ballInRightHand = p0L.x < 0;
    p0L.z = Math.min(p0L.z, cxL.tableCenterZ - cxL.tableHalfLength - 0.05);
    const p1L = avL.mocapPuntoImpactoSaque(new THREE.Vector3(), p0L, cxL);
    const tTossL = 0.54;
    cxL.serveStrikeW.copy(p1L);
    cxL.serveStrikeValid = true;
    cxL.serveStage = 'toss';
    cxL.serveTossRem = tTossL;
    avL.mocapRetargetVuelo(tTossL);
    const gAbsL = Math.abs(C02.DIMS.gravity || -9.81);
    const bPosL = p0L.clone();
    const bVelL = new THREE.Vector3(
      (p1L.x - p0L.x) / tTossL,
      Math.max(2.65, (p1L.y - p0L.y + 0.5 * gAbsL * tTossL * tTossL) / tTossL),
      (p1L.z - p0L.z) / tTossL
    );
    let maxYL = bPosL.y, remL = tTossL;
    while (remL > 0.008) {
      const sL = Math.min(dt60, remL); remL -= sL;
      bPosL.addScaledVector(bVelL, sL);
      bPosL.y -= 0.5 * gAbsL * sL * sL;
      bVelL.y -= gAbsL * sL;
      if (bPosL.y > maxYL) maxYL = bPosL.y;
      cxL.ballPosWorld.copy(bPosL);
      cxL.serveTossRem = remL;
      avL.mocapSincronizar(remL, sL);
      avL.update(sL, cxL);
    }
    cxL.serveStage = 'strike'; cxL.serveTossRem = 0;
    cxL.ballPosWorld.copy(bPosL);
    avL.mocapImpactoYa(bPosL);
    avL.update(dt60, cxL);
    const dSrvL = avL.getUltimaPose().clonGomaW.distanceTo(bPosL) * 100;
    const srvVelL = C04.findServeVelocity(bPosL, -1);
    const simL = C04.simulateServePath(bPosL, srvVelL.v, srvVelL.spin, -1);
    chk(ballInRightHand && maxYL >= p0L.y + 0.30 && dSrvL < 5.0 && Boolean(simL && simL.ok && simL.ownBounce && simL.oppBounce),
      `${label} saque zurdo: bolaManoDer=${ballInRightHand} (x=${p0L.x.toFixed(2)}), subida=${((maxYL - p0L.y) * 100).toFixed(1)} cm, dist=${dSrvL.toFixed(1)} cm, legal=${Boolean(simL && simL.ok)}`);

    // Regla 1 protege dedos izquierdos en modo zurdo y volver a diestro funciona limpio
    let maxLFing = 0;
    for (const [k, rq] of Object.entries(leftFingerRest)) {
      const q = avL.bones[k].quaternion;
      maxLFing = Math.max(maxLFing, Math.abs(q.x - rq.x), Math.abs(q.y - rq.y), Math.abs(q.z - rq.z), Math.abs(q.w - rq.w));
    }
    avL.setHandedness('right');
    for (let i = 0; i < 10; i++) avL.update(dt60, cxL);
    const backRight = avL.getDebugState().handedness === 'right' && avL.paddleSocket.parent === avL.bones['mixamorig:RightHand'] && Number.isFinite(avL.getUltimaPose().clonGomaW.x);
    chk(maxLFing < 1e-6 && backRight,
      `${label} zurdo Regla1 dedos izq=${maxLFing.toExponential(1)} · vuelta a diestro=${backRight}`);
  }
}

console.log('\n— 22 · Pase de Calidad Orgánica (suavizado de curvas, inercia, micro-vida y cero allocs)');
{
  const { atado } = await bindConClips(true);
  atado.mocapAdjuntar('reves_medio', await cargaGlb('assets/avatares/mocap/basico_golpe_reves_ataque_medio.glb'), {
    role: 'stroke', side: 'backhand', tImpact: 32 / 30, tags: ['reves', 'ataque', 'medio'],
  });
  const cxO = makeCtx();
  const rightFingRest = {};
  for (const k of Object.keys(atado.bones)) {
    if (/right.*hand.*(thumb|index|middle|ring|pinky)/i.test(k)) {
      rightFingRest[k] = atado.bones[k].quaternion.clone();
    }
  }

  // Activar Pase de Calidad Orgánica
  atado.mocapConfigurarOrganico({
    activo: true,
    preset: 'natural',
    suavizadoClip: 0.65,
    inerciaCorporal: 0.55,
    suavidadTransicion: 0.60,
    microVida: 0.60,
    seguimientoVivo: 1.10,
  });
  const orgCfg = atado.mocapOrganico();
  const metaG = atado.mocapMeta('golpe');
  chk(orgCfg.activo === true && metaG && metaG.fluidez &&
      metaG.fluidez.smoothPeakDeg < metaG.fluidez.rawPeakDeg,
    `suavizadoClip reduce picos angulares en golpe: ${metaG?.fluidez?.rawPeakDeg}° -> ${metaG?.fluidez?.smoothPeakDeg}°/f (fluidez=${metaG?.fluidez?.score}/100)`);

  // Verificar precisión de impacto (<5 cm y |faceZ|>=0.80) con Pase Orgánico activo
  const runOrgHit = (id, tgt, eta) => {
    atado.mocapAIdle();
    for (let i = 0; i < 12; i++) atado.update(dt60, cxO);
    cxO.predictValid = true;
    cxO.predictPosWorld.copy(tgt);
    cxO.ballPosWorld.copy(tgt);
    cxO.targetHandWorld.copy(tgt);
    cxO.predictT = eta;
    atado.mocapGolpear(id, eta, false);
    const steps = Math.max(10, Math.round(eta * 60));
    for (let f = 0; f < steps; f++) {
      cxO.predictT = Math.max(0.01, eta - f * dt60);
      atado.mocapSincronizar(cxO.predictT, dt60);
      atado.update(dt60, cxO);
    }
    const distCm = atado.getUltimaPose().clonGomaW.distanceTo(tgt) * 100;
    const qS = atado.paddleSocket.getWorldQuaternion(new THREE.Quaternion());
    const fz = Math.abs(new THREE.Vector3(0, 0, 1).applyQuaternion(qS).normalize().z);
    return { distCm, fz };
  };
  const oFh = runOrgHit('golpe', new THREE.Vector3(-0.38, 1.06, -3.05), 0.62);
  const oBh = runOrgHit('reves_medio', new THREE.Vector3(+0.24, 1.24, -3.05), 0.80);
  chk(oFh.distCm < 5.0 && oFh.fz >= 0.80 && oBh.distCm < 5.0 && oBh.fz >= 0.80,
    `precisión intacta con Pase Orgánico: golpe=${oFh.distCm.toFixed(1)}cm/|fz|=${oFh.fz.toFixed(2)}, revM=${oBh.distCm.toFixed(1)}cm/|fz|=${oBh.fz.toFixed(2)}`);

  // Cero allocations en runtime con Pase Orgánico activo
  let worstHeapKb = Infinity;
  for (let r = 0; r < 3; r++) {
    let pr = 0;
    for (let l = 0; l < 8; l++) {
      if (globalThis.gc) globalThis.gc();
      const b0 = process.memoryUsage().heapUsed;
      for (let i = 0; i < 400; i++) atado.update(dt60, cxO);
      if (globalThis.gc) globalThis.gc();
      const kb = (process.memoryUsage().heapUsed - b0) / 1024;
      if (l > 0 && kb > pr) pr = kb;
    }
    if (pr < worstHeapKb) worstHeapKb = pr;
  }
  let maxOrgFing = 0;
  for (const [k, rq] of Object.entries(rightFingRest)) {
    const q = atado.bones[k].quaternion;
    maxOrgFing = Math.max(maxOrgFing, Math.abs(q.x - rq.x), Math.abs(q.y - rq.y), Math.abs(q.z - rq.z), Math.abs(q.w - rq.w));
  }
  chk(worstHeapKb < 100 && maxOrgFing < 1e-6,
    `Pase Orgánico cero-alloc (${worstHeapKb.toFixed(1)} KB/lote < 100 KB) y Regla 1 dedos=${maxOrgFing.toExponential(1)}`);

  // Modo Zurdo + Pase Orgánico activo
  atado.setHandedness('left');
  const leftFingOrg = {};
  for (const k of Object.keys(atado.bones)) {
    if (/left.*hand.*(thumb|index|middle|ring|pinky)/i.test(k)) {
      leftFingOrg[k] = atado.bones[k].quaternion.clone();
    }
  }
  const oLeft = runOrgHit('golpe', new THREE.Vector3(+0.38, 1.06, -3.05), 0.62);
  let maxLeftOrgF = 0;
  for (const [k, rq] of Object.entries(leftFingOrg)) {
    const q = atado.bones[k].quaternion;
    maxLeftOrgF = Math.max(maxLeftOrgF, Math.abs(q.x - rq.x), Math.abs(q.y - rq.y), Math.abs(q.z - rq.z), Math.abs(q.w - rq.w));
  }
  chk(oLeft.distCm < 5.0 && oLeft.fz >= 0.80 && maxLeftOrgF < 1e-6,
    `Zurdo + Pase Orgánico: golpe=${oLeft.distCm.toFixed(1)}cm/|fz|=${oLeft.fz.toFixed(2)}, dedos izq=${maxLeftOrgF.toExponential(1)}`);
}

console.log(`\nRESULTADO FLUIDEZ: ${ok} OK · ${fails} FALLOS`);
process.exit(fails ? 1 : 0);
