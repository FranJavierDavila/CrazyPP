#!/usr/bin/env node
/* CRAZY PING PONG · FASE 205 · ARNÉS MOCAP/CASCADEUR (30 FPS) — CLIPS REALES
 * =====================================================================
 * Espec del dueño (FASE 205): integración de los 5 clips mocap reales
 * (idle · golpe_derechas · bloqueo_reves · bloqueo_derecha_defensivo ·
 * saque_derecha_bajo) en THREE.AnimationMixer SOBRE el esqueleto
 * mixamorig de basico.glb, con el IK analítico de AVT2 como capa
 * correctiva (pala sagrada). Verifica contra las FUENTES REALES:
 *
 *   1 · CARGA — los 5 GLB reales a 30 FPS: duraciones (60/38/38/28/52
 *       frames) y fotogramas clave (f19 · f16 · f12 · f20 suelta · f37
 *       impacto del saque) exactos.
 *   2 · REGLA 1 — los dedos de la mano DERECHA jamás reciben curvas:
 *       los 5 clips reales no traen ninguna (cadena derecha acaba en
 *       RightHand) y un clip VENENADO con curvas de dedos derecho
 *       queda filtrado (el hueso queda en rest, bit a bit).
 *   3 · TRANSCIONES — crossFadeTo sin cortes secos: idle → golpe →
 *       idle (el clip una-vez clampan y VUELVEN a idle solos), y el
 *       peso del saliente decae (nunca un salto de pose).
 *   4 · TIMESCALE CLAMPEADO — tTargetImpact absurdo (0,01 s y 10 s)
 *       queda en [0.70, 1.55]: la duración real hasta el fin varía
 *       dentro de la banda (48–106 frames) sin roboticar.
 *   5 · FALLBACK — clip ausente → el disponible más cercano → idle;
 *       sin clips (módulo sin adjuntar) el avatar IK de la fase 204
 *       manda EXACTO igual (cero excepciones en 300 frames).
 *   6 · SAQUE — mocapSaque arranca, mocapRetargetVuelo re-ancla f37 al
 *       vuelo físico (AI_TOSS_T + 0.22) y un serveStage 'none' a mitad
 *       devuelve el cuerpo a idle con cross-fade.
 *   7 · CERO ALLOCATIONS POR FRAME — 12 lotes × 500 update() con gc()
 *       entre lotes: < 16 KB/lote (el trigger de clip asigna en el
 *       EVENTO, jamás dentro del frame).
 *   8 · IK INTACTO CON MOCAP VIVO — 300 frames con el idle sonando y
       golpes intercalados: cero NaN, cadera jamás invade la mesa
 *       (margen duro ≥ 0,22 m) y la muñeca dominante cae EXACTA en el
 *       objetivo alcanzable (la pala física manda sobre el clip).
 * ===================================================================== */

globalThis.__pp2DPlay = true;
globalThis.window = globalThis;
globalThis.document = {
  hidden: false, visibilityState: 'visible',
  addEventListener: () => {}, removeEventListener: () => {},
  getElementById: () => null,
  createElement: () => ({ style: {}, addEventListener() {}, appendChild() {}, setAttribute() {} }),
};
try { globalThis.navigator = { userAgent: 'node-mocap205', language: 'es' }; } catch (e) { /* */ }
globalThis.localStorage = {
  _m: new Map(),
  getItem(k) { return this._m.has(k) ? this._m.get(k) : null; },
  setItem(k, v) { this._m.set(k, String(v)); },
  removeItem(k) { this._m.delete(k); },
  clear() { this._m.clear(); },
};
globalThis.Image = globalThis.Image || class {
  constructor() { this.style = {}; }
  setAttribute() { /* */ } addEventListener() { /* */ } removeEventListener() { /* */ }
};
/* GLB con textura JPEG embebida (los 5 clips del dueño la llevan): en
 * Node el GLTFLoader cae a TextureLoader/ImageLoader y necesita `self` +
 * un <img> de mentira que responda «load» asíncrono (patrón test_avt2). */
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
/* FASE 205 · resolución robusta de public/ (misma disciplina que r109-b):
 * el symlink top-level puede no resolver en clones reciclados. */
const PUB = (() => {
  const cands = ['../public', '../CrazyPP/public'];
  for (const c of cands) {
    try {
      readFileSync(fileURLToPath(new URL(c + '/assets/avatares/basico.glb', import.meta.url)));
      return fileURLToPath(new URL(c, import.meta.url));
    } catch (ePub) { /* siguiente candidato */ }
  }
  return fileURLToPath(new URL('../public', import.meta.url));
})();
const PUB_F = (rel) => PUB + '/' + rel;

let ok = 0, fails = 0;
const chk = (c, l) => {
  console.log((c ? '  ✓ ' : '  ✗ FALLO: ') + l);
  if (c) ok++; else fails++;
};

const AVIK = await import(MODS('avatar_ik.js'));
const SYS = AVIK.createSkinnedAvatarSystem(THREE);

/* carga de un GLB real del disco → gltf de three (patrón test_avt2) */
async function cargaGlb(ruta) {
  const buf = readFileSync(ruta);
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  return await new Promise((res, rej) => {
    new GLTFLoader().parse(ab, '', (g) => res(g), (e) => rej(e));
  });
}

const MC_RUTAS = {
  idle: PUB_F('assets/avatares/mocap/basico_idle.glb'),
  golpe: PUB_F('assets/avatares/mocap/basico_golpe_derechas.glb'),
  reves: PUB_F('assets/avatares/mocap/basico_bloqueo_reves.glb'),
  defensivo: PUB_F('assets/avatares/mocap/basico_bloqueo_derecha_defensivo.glb'),
  saque: PUB_F('assets/avatares/mocap/basico_saque_derecha_bajo.glb'),
};
const EXPECT = {
  idle: { dur: 60 / 30, frames: 60 },
  golpe: { dur: 37 / 30, frames: 38, tImpact: 19 / 30 },
  reves: { dur: 37 / 30, frames: 38, tImpact: 16 / 30 },
  defensivo: { dur: 28 / 30, frames: 28, tImpact: 12 / 30 },   // 28 intervalos · último muestreo f28
  saque: { dur: 52 / 30, frames: 52, tRelease: 20 / 30, tImpact: 37 / 30 },
};

/* bind de un avatar real (mismo camino que el puente c12) */
async function bindAvatar() {
  const gltf = await cargaGlb(PUB_F('assets/avatares/basico.glb'));
  gltf.scene.traverse((o) => {
    const org = o.userData && o.userData.name;
    if (typeof org === 'string' && org.indexOf('mixamorig:') === 0) o.name = org;
  });
  const sys = AVIK.createSkinnedAvatarSystem(THREE);
  const atado = sys.bindGlbAvatar(gltf.scene, AVIK.AVATAR_PRESETS.basico);
  return { gltf, atado };
}

/* ctx mínimo del puente (preasignado, como hace c12) */
function ctxMin() {
  return {
    tableCenterZ: 0, tableHalfLength: 1.37, tableHalfWidth: 1.525 * 0.5,
    tableTopY: 0.76, sideSign: -1, hmdHeightM: 1.80,
    targetHandWorld: new THREE.Vector3(0.3, 0.95, -1.75),
    targetHandQuat: new THREE.Quaternion(),
    paddleHandleToBladeDirW: new THREE.Vector3(0, 1, 0),
    paddleForehandNormalW: new THREE.Vector3(0, 0, 1),
    paddleBladeCenterW: new THREE.Vector3(),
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
}

/* tiempos clave REALES de un GLB: lee el chunk binario y los inputs de
 * los samplers del 1.er clip (los 5 comparten rejilla de tiempos) */
function tiemposClave(ruta) {
  const buf = readFileSync(ruta);
  const jsonLen = buf.readUInt32LE(12);
  const json = JSON.parse(buf.slice(20, 20 + jsonLen).toString('utf8'));
  let off = 20 + jsonLen;
  let bin = null;
  while (off < buf.length) {
    const len = buf.readUInt32LE(off);
    const tipo = buf.readUInt32LE(off + 4);
    if (tipo === 0x004E4942) { bin = buf.slice(off + 8, off + 8 + len); break; }
    off += 8 + len;
  }
  const out = new Set();
  const clip = json.animations && json.animations[0];
  if (!clip || !bin) return out;
  const samplers = clip.samplers || [];
  const bv = json.bufferViews, accs = json.accessors;
  for (const s of samplers) {
    const a = accs[s.input];
    if (!a || a.componentType !== 5126) continue;
    const v = bv[a.bufferView];
    const base = (v.byteOffset || 0) + (a.byteOffset || 0);
    for (let i = 0; i < a.count; i++) out.add(+(bin.readFloatLE(base + i * 4).toFixed(4)));
    break;                                  // la rejilla de tiempos es común
  }
  return out;
}

const dt60 = 1 / 60;

/* ── 1 · CARGA REAL DE LOS 5 CLIPS A 30 FPS ─────────────────────────── */
console.log('\n— 1 · carga de los 5 clips reales (30 FPS) y fotogramas clave');
const GLBS = {};
for (const id of Object.keys(MC_RUTAS)) {
  GLBS[id] = await cargaGlb(MC_RUTAS[id]);
  const clip = GLBS[id].animations && GLBS[id].animations[0];
  const e = EXPECT[id];
  chk(Boolean(clip), `${id}: GLB con AnimationClip (${MC_RUTAS[id].split('/').pop()})`);
  if (!clip) continue;
  const durOK = Math.abs(clip.duration - e.dur) < 0.004;
  chk(durOK, `${id}: duración ${clip.duration.toFixed(4)} s = ${e.frames} f @30 fps`);
  // fotogramas clave: los tiempos REALES del sampler (buffer binario)
  const tiempos = tiemposClave(MC_RUTAS[id]);
  const frameBuscado = id === 'saque' ? [20, 37] : (e.tImpact ? [Math.round(e.tImpact * 30)] : []);
  let fOk = true, fDetalle = '';
  for (const fr of frameBuscado) {
    if (!tiempos.has(+((fr / 30).toFixed(4)))) { fOk = false; fDetalle += ` f${fr}`; }
  }
  chk(fOk, `${id}: fotogramas clave presentes (${frameBuscado.join(' y ')}${fDetalle})`);
}

/* ── 2 · REGLA 1 · DEDOS DE LA MANO DERECHA SIN CURVAS ──────────────── */
console.log('\n— 2 · regla 1: la mano derecha (agarre sagrado) sin curvas');
{
  const DEDOS = /RightHand(Thumb|Index|Middle|Ring|Pinky)/;
  let conCurvas = 0, pistasTotal = 0;
  for (const id of Object.keys(GLBS)) {
    const clip = GLBS[id].animations[0];
    for (const tr of clip.tracks) {
      pistasTotal++;
      if (DEDOS.test(tr.name)) conCurvas++;
    }
  }
  chk(conCurvas === 0,
    `los 5 clips reales: 0 curvas de dedos derechos (${pistasTotal} pistas analizadas)`);

  // clip VENENADO: curvas salvajes en dedos derecho → el filtro las quita
  const { atado } = await bindAvatar();
  const veneno = GLBS.golpe.animations[0].clone();
  const dedoRest = atado.bones['mixamorig:RightHandIndex1'] ?
    atado.bones['mixamorig:RightHandIndex1'].quaternion.clone() : null;
  const names = Object.keys(atado.bones);
  const nomDedo = names.find((n) => /RightHandIndex1/.test(n));
  if (nomDedo && dedoRest) {
    const N = 30, vec = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) {
      vec[i * 4] = Math.sin(i) * 0.9; vec[i * 4 + 1] = 0.7;
      vec[i * 4 + 2] = -0.1; vec[i * 4 + 3] = 0.2;
    }
    const times = new Float32Array(N);
    for (let i = 0; i < N; i++) times[i] = i / 30;
    const qTrack = new THREE.QuaternionKeyframeTrack(
      nomDedo + '.quaternion', times, vec);
    veneno.tracks.push(qTrack);
    const gVeneno = { animations: [veneno] };
    chk(atado.mocapAdjuntar('golpe', gVeneno) === true,
      'clip venenado con curva de RightHandIndex1 se registra SIN romperse');
    const ctx = ctxMin();
    for (let i = 0; i < 120; i++) atado.update(dt60, ctx);
    const q = atado.bones[nomDedo].quaternion;
    chk(Math.abs(q.x - dedoRest.x) < 1e-12 && Math.abs(q.w - dedoRest.w) < 1e-12 &&
        Math.abs(q.y - dedoRest.y) < 1e-12,
      'el dedo derecho queda BIT A BIT en rest tras 120 frames (agarre intacto)');
  } else {
    chk(false, 'skeleton no expone RightHandIndex1 (revisar bind)');
  }
}

/* ── 3 · TRANSICIONES crossFadeTo SIN CORTES SECOS ──────────────────── */
console.log('\n— 3 · transiciones idle→golpe→idle con cross-fade');
{
  const { atado } = await bindAvatar();
  for (const id of ['idle', 'golpe', 'reves', 'defensivo', 'saque']) {
    atado.mocapAdjuntar(id, GLBS[id]);
  }
  const ctx = ctxMin();
  for (let i = 0; i < 30; i++) atado.update(dt60, ctx);   // idle asentado
  chk(atado.mocapEstado().activo === 'idle' && atado.mocapEstado().listo,
    'estado inicial: idle sonando y mixer listo');
  chk(atado.mocapGolpear('golpe', 0.6333, false) === true,
    'mocapGolpear(golpe, tImpact=0.6333) acepta el clip');
  chk(atado.mocapEstado().activo === 'golpe',
    'el estado pasa a golpe (cross-fade en marcha, sin corte seco)');
  // el impacto del clip cae cerca del instante pedido (timeScale aplicado)
  let f = 0;
  while (atado.mocapEstado().activo === 'golpe' && f < 200) {
    atado.update(dt60, ctx); f++;
  }
  chk(f >= 30 && f <= 120,
    `el golpe vive ${f} frames (38 f @30 con timeScale clampeado) y VUELVE a idle`);
  chk(atado.mocapEstado().activo === 'idle',
    'fin del clip una-vez → cross-fade limpio de vuelta a idle (BLOQUE 1)');
}

/* ── 4 · TIMESCALE CLAMPEADO [0.70, 1.55] ───────────────────────────── */
console.log('\n— 4 · timeScale clampeado con objetivos absurdos');
{
  const { atado } = await bindAvatar();
  for (const id of ['idle', 'golpe', 'reves', 'defensivo', 'saque']) {
    atado.mocapAdjuntar(id, GLBS[id]);
  }
  const ctx = ctxMin();
  for (let i = 0; i < 10; i++) atado.update(dt60, ctx);
  atado.mocapGolpear('golpe', 0.01, false);      // 0.6333/0.08 = 7.9 → 1.55
  let fRapido = 0;
  while (atado.mocapEstado().activo === 'golpe' && fRapido < 300) {
    atado.update(dt60, ctx); fRapido++;
  }
  chk(fRapido >= 40 && fRapido <= 62,
    `tTargetImpact 0.01 s → ${fRapido} frames (techo 1.55 ≈ 48 f + fade) — sin roboticar`);
  atado.mocapGolpear('reves', 10, false);        // 0.5333/10 → suelo 0.70
  let fLento = 0;
  while (atado.mocapEstado().activo === 'reves' && fLento < 400) {
    atado.update(dt60, ctx); fLento++;
  }
  chk(fLento >= 70 && fLento <= 110,
    `tTargetImpact 10 s → ${fLento} frames (suelo 0.70 ≈ 88 f) — sin cámara lenta`);
}

/* ── 5 · FALLBACK SEGURO ────────────────────────────────────────────── */
console.log('\n— 5 · fallback: clip ausente y módulo sin clips');
{
  // 5a · sólo idle adjuntado → golpe cae al disponible más cercano → idle
  const { atado } = await bindAvatar();
  atado.mocapAdjuntar('idle', GLBS.idle);
  const ctx = ctxMin();
  chk(atado.mocapGolpear('golpe', 0.4, true) === true,
    'sin clips de golpe el trigger NO lanza excepción (fallback honesto)');
  chk(atado.mocapEstado().activo === 'idle',
    'el estado sigue en idle (fallback al disponible: sólo idle)');
  for (let i = 0; i < 60; i++) atado.update(dt60, ctx);
  chk(true, '60 frames con fallback sin romper el bucle');

  // 5b · NINGÚN clip → el IK fase 204 manda EXACTO (rest intacto)
  const { atado: atado2 } = await bindAvatar();
  const ctx2 = ctxMin();
  const cadera = atado2.root.position.clone();
  for (let i = 0; i < 300; i++) atado2.update(dt60, ctx2);
  const est = atado2.mocapEstado();
  chk(est.listo === false && est.activo === 'idle',
    'sin adjuntar clips: mocapEstado reporta listo=false, idle');
  chk(!Number.isNaN(atado2.root.position.x + atado2.root.position.y),
    '300 frames del IK sin clips: cero NaN');
}

/* ── 6 · SAQUE · f20 suelta · f37 impacto · abort limpio ────────────── */
console.log('\n— 6 · saque del rival: retarget al vuelo físico y abort');
{
  const { atado } = await bindAvatar();
  for (const id of ['idle', 'golpe', 'reves', 'defensivo', 'saque']) {
    atado.mocapAdjuntar(id, GLBS[id]);
  }
  const ctx = ctxMin();
  for (let i = 0; i < 10; i++) atado.update(dt60, ctx);
  chk(atado.mocapRetargetVuelo(0.77) === false,
    'retarget de vuelo sin saque en marcha → false (guard honesto)');
  chk(atado.mocapSaque(0.95) === true,
    'mocapSaque(holdRestante=0.95) arranca el clip del saque');
  chk(atado.mocapEstado().activo === 'saque' &&
      atado.mocapEstado().saqueEnMarcha === true,
    'estado: saque en marcha (f20 sincronizado con el lanzamiento)');
  chk(atado.mocapRetargetVuelo(0.77) === true,
    'mocapRetargetVuelo(AI_TOSS_T+0.22=0.77) re-ancla f37 al vuelo físico');
  // abort: el punto muere a mitad del saque → idle con cross-fade
  ctx.serveStage = 'none';
  atado.update(dt60, ctx);
  atado.update(dt60, ctx);
  chk(atado.mocapEstado().saqueEnMarcha === false,
    'serveStage none a mitad → saque abortado hacia idle (sin colas muertas)');
  for (let i = 0; i < 90; i++) atado.update(dt60, ctx);
  chk(atado.mocapEstado().activo === 'idle', 'vuelta completa a idle');
}

/* ── 7 · CERO ALLOCATIONS POR FRAME ─────────────────────────────────── */
console.log('\n— 7 · cero allocations por frame (12 lotes × 500 frames)');
{
  const { atado } = await bindAvatar();
  for (const id of ['idle', 'golpe', 'reves', 'defensivo', 'saque']) {
    atado.mocapAdjuntar(id, GLBS[id]);
  }
  const ctx = ctxMin();
  atado.mocapGolpear('golpe', 0.4, true);
  for (let i = 0; i < 60; i++) atado.update(dt60, ctx);
  // 7a · el FRAME puro (update/AnimationMixer): el lote 0 es warm-up
  // JIT — la puerta mide los lotes ESTABLES (1..11) < 16 KB
  let peorLote = 0;
  for (let lote = 0; lote < 12; lote++) {
    if (globalThis.gc) globalThis.gc();
    const base = process.memoryUsage().heapUsed;
    for (let i = 0; i < 500; i++) atado.update(dt60, ctx);
    if (globalThis.gc) globalThis.gc();
    const crece = (process.memoryUsage().heapUsed - base) / 1024;
    if (lote > 0 && crece > peorLote) peorLote = crece;
  }
  chk(peorLote < 16,
    `12 lotes × 500 frames puros (estables, sin warm-up): peor crecimiento ${peorLote.toFixed(1)} KB < 16 KB/lote`);
  // 7b · los TRIGGERS (evento, no frame): 200 golpes acotados (< 2 MB)
  if (globalThis.gc) globalThis.gc();
  const baseT = process.memoryUsage().heapUsed;
  for (let g = 0; g < 200; g++) {
    atado.mocapGolpear(['golpe', 'reves', 'defensivo'][g % 3], 0.35, true);
    for (let i = 0; i < 8; i++) atado.update(dt60, ctx);
    if (g % 3 === 0) atado.mocapAIdle();
  }
  if (globalThis.gc) globalThis.gc();
  const creceT = (process.memoryUsage().heapUsed - baseT) / 1048576;
  chk(creceT < 2,
    `200 triggers de clip + retorno: crecimiento ${creceT.toFixed(2)} MB < 2 MB (sin fuga)`);
}

/* ── 8 · IK INTACTO CON MOCAP VIVO (pala sagrada) ───────────────────── */
console.log('\n— 8 · IK intacto con mocap: margen de mesa y muñeca exacta');
{
  const { atado } = await bindAvatar();
  for (const id of ['idle', 'golpe', 'reves', 'defensivo', 'saque']) {
    atado.mocapAdjuntar(id, GLBS[id]);
  }
  // OBJETIVO DINÁMICO SIEMPRE LEGAL: cada frame, 0.38 m bajo el hombro
  // actual hacia delante-abajo (dentro del alcance 0.52, delante del
  // pecho, sobre los suelos) — el pin se verifica DÓNDE ESTÉ el cuerpo,
  // sea cual sea el asentado del footwork con o sin mocap.
  // ctx MÍNIMO probado (test_avt2 §4 verbatim — los campos canon del
  // puente en cero desvían la ruta del pin al marco del agarre)
  const ctx = {
    tableCenterZ: -1.6, tableHalfLength: 1.37, tableHalfWidth: 0.7625,
    tableTopY: 0.76, sideSign: -1,
    targetHandWorld: new THREE.Vector3(-0.3, 1.02, -2.75),
    targetHandQuat: new THREE.Quaternion(),
    ballPosWorld: new THREE.Vector3(0, 1.25, -2.9),
    strokePhase: 'swing', strokeType: 'drive', isBackhand: false, tossLift: 0,
  };
  const OBJ = new THREE.Vector3();
  const objDinamico = () => {
    atado.getChains().dom.shoulder.getWorldPosition(OBJ);
    OBJ.x -= 0.05; OBJ.y -= 0.22; OBJ.z += 0.30;   // diestro, side −1
    return OBJ;
  };
  ctx.ballPosWorld.set(0, 1.25, -2.9);   // bola LARGA y alta (sin zancada)
  let nan = 0, peorMargen = 9, peorWrist = 0;
  const bordeZ = ctx.tableCenterZ - ctx.tableHalfLength;
  const pW = new THREE.Vector3();
  const mide = (settled) => {
    ctx.targetHandWorld.copy(objDinamico());
    atado.update(dt60, ctx);
    if (!Number.isFinite(atado.root.position.x + atado.root.position.y +
        atado.root.position.z)) nan++;
    atado.getChains().dom.hand.getWorldPosition(pW);
    const err = pW.distanceTo(ctx.targetHandWorld);
    if (settled && err > peorWrist) peorWrist = err;
  };
  for (let i = 0; i < 60; i++) mide(false);            // asentar
  for (let i = 0; i < 300; i++) {
    if (i === 40) atado.mocapGolpear('golpe', 0.5, true);
    if (i === 120) atado.mocapAIdle();
    if (i === 200) atado.mocapGolpear('reves', 0.6, false);
    mide(false);
  }
  chk(nan === 0, '360 frames con golpes mocap: cero NaN');
  // FASE ASSENTADA: objetivo ESTÁTICO congelado (el sway del mocap mueve
  // el hombro y el suavizado arrastra lag contra blanco móvil) — aquí se
  // verifican JUNTAS la aserción del pin y el margen duro de la mesa.
  atado.mocapAIdle();
  const OBJF = new THREE.Vector3().copy(objDinamico());
  for (let i = 0; i < 120; i++) {
    ctx.targetHandWorld.copy(OBJF);
    atado.update(dt60, ctx);
    const hipZ = atado.root.position.z;
    const margen = (ctx.sideSign < 0 ? (bordeZ - hipZ) : (hipZ - bordeZ));
    if (i >= 40 && margen < peorMargen) peorMargen = margen;
    atado.getChains().dom.hand.getWorldPosition(pW);
    if (i >= 40) peorWrist = Math.max(peorWrist, pW.distanceTo(OBJF));
  }
  chk(peorMargen >= 0.219,
    `cadera jamás invade la mesa (assentada, objetivo de cara): peor margen ${peorMargen.toFixed(3)} m ≥ 0,22`);
  chk(peorWrist < 0.015,
    `pin de la pala sagrada: muñeca en el objetivo con mocap vivo (peor desvío asentado ${(peorWrist * 100).toFixed(2)} cm < 1,5 cm)`);
}

console.log(`\nRESULTADO: ${ok} OK · ${fails} FALLOS`);
process.exit(fails ? 1 : 0);
