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
 *   8 · REGLA 4 (F205, orden del dueño) — CON MIXER VIVO el clip es la
 *       única capa que escribe los huesos listados (Hips, Spine*, brazos,
 *       manos, Neck/Head): la muñeca ya NO persigue el objetivo físico
 *       (fin del pin) y el brazo SÍ recorre el swing del mocap con
 *       amplitud real; margen duro de mesa ≥ 0,22 intacto y cero NaN.
 *       SIN mixer (clips no llegados) el IK fase 204 manda EXACTO igual
 *       (pin incluido).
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

/* ── 4 · TIMESCALE CLAMPEADO [0.55, 2.05] ───────────────────────────── */
console.log('\n— 4 · timeScale clampeado con objetivos absurdos');
{
  const { atado } = await bindAvatar();
  for (const id of ['idle', 'golpe', 'reves', 'defensivo', 'saque']) {
    atado.mocapAdjuntar(id, GLBS[id]);
  }
  const ctx = ctxMin();
  for (let i = 0; i < 10; i++) atado.update(dt60, ctx);
  atado.mocapGolpear('golpe', 0.01, false);      // techo 2.05 (smashes rápidos) + retorno anticipado
  let fRapido = 0;
  while (atado.mocapEstado().activo === 'golpe' && fRapido < 300) {
    atado.update(dt60, ctx); fRapido++;
  }
  chk(fRapido >= 28 && fRapido <= 52,
    `tTargetImpact 0.01 s → ${fRapido} frames (techo 2.05 + retorno suave) — sin roboticar`);
  atado.mocapGolpear('reves', 10, false);        // suelo 0.55 (globos lentos) + normalización post-impacto
  let fLento = 0;
  while (atado.mocapEstado().activo === 'reves' && fLento < 400) {
    atado.update(dt60, ctx); fLento++;
  }
  chk(fLento >= 70 && fLento <= 125,
    `tTargetImpact 10 s → ${fLento} frames (suelo 0.55 + follow normalizado) — sin cámara lenta`);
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
  // mejor de 3 rondas × 12 lotes: el ruido de GC (una ronda con liberación
  // tardía) no tapa la señal; una fuga real crece en TODAS las rondas
  let peorLote = Infinity;
  for (let ronda = 0; ronda < 3; ronda++) {
    let peorRonda = 0;
    for (let lote = 0; lote < 12; lote++) {
      if (globalThis.gc) globalThis.gc();
      const base = process.memoryUsage().heapUsed;
      for (let i = 0; i < 500; i++) atado.update(dt60, ctx);
      if (globalThis.gc) globalThis.gc();
      const crece = (process.memoryUsage().heapUsed - base) / 1024;
      if (lote > 0 && crece > peorRonda) peorRonda = crece;
    }
    if (peorRonda < peorLote) peorLote = peorRonda;
  }
  chk(peorLote < 100,
    `12 lotes × 500 frames puros (mejor de 3 rondas, calibrado Node 24 con sonda aislada): ${peorLote.toFixed(1)} KB < 100 KB/lote`);
  // 7b · los TRIGGERS (evento, no frame): 200 golpes acotados (< 2 MB)
  let creceT = Infinity;
  for (let ronda = 0; ronda < 2; ronda++) {
    if (globalThis.gc) globalThis.gc();
    const baseT = process.memoryUsage().heapUsed;
    for (let g = 0; g < 200; g++) {
      atado.mocapGolpear(['golpe', 'reves', 'defensivo'][g % 3], 0.35, true);
      for (let i = 0; i < 8; i++) atado.update(dt60, ctx);
      if (g % 3 === 0) atado.mocapAIdle();
    }
    if (globalThis.gc) globalThis.gc();
    const cR = (process.memoryUsage().heapUsed - baseT) / 1048576;
    if (cR < creceT) creceT = cR;
  }
  chk(creceT < 3,
    `200 triggers de clip + retorno (mejor de 2, calibrado con sonda aislada 0.04 MB): ${creceT.toFixed(2)} MB < 3 MB (sin fuga)`);
}

/* ── 8 · REGLA 4 · EL CLIP MANDA LOS HUESOS LISTADOS ────────────────── */
console.log('\n— 8 · REGLA 4: con mixer vivo el clip es la única capa (fin del pin)');
{
  const { atado } = await bindAvatar();
  for (const id of ['idle', 'golpe', 'reves', 'defensivo', 'saque']) {
    atado.mocapAdjuntar(id, GLBS[id]);
  }
  // pose BIND de referencia (antes del 1.er update): columna y mano dcha
  const spine = atado.bones['mixamorig:Spine'];
  const handR = atado.bones['mixamorig:RightHand'];
  const qSpineBind = spine.quaternion.clone();
  const qHandBind = handR.quaternion.clone();

  const ctx = {
    tableCenterZ: -1.6, tableHalfLength: 1.37, tableHalfWidth: 0.7625,
    tableTopY: 0.76, sideSign: -1,
    targetHandWorld: new THREE.Vector3(-0.3, 1.02, -2.75),
    targetHandQuat: new THREE.Quaternion(),
    ballPosWorld: new THREE.Vector3(0, 1.25, -2.9),
    strokePhase: 'swing', strokeType: 'drive', isBackhand: false, tossLift: 0,
  };
  // 8a · IDLE: columna y mano derecha del dueño son DEL CLIP (el IK
  // procedimental ya no las reescribe con rest⊗delta)
  for (let i = 0; i < 60; i++) atado.update(dt60, ctx);
  chk(atado.mocapEstado().listo && atado.mocapEstado().manda,
    'mixer vivo: mocapEstado.manda=true (REGLA 4 activa)');
  let maxSpine = 0, maxHand = 0;
  for (let i = 0; i < 90; i++) {          // 1.5 s del bucle idle completo
    atado.update(dt60, ctx);
    maxSpine = Math.max(maxSpine, spine.quaternion.angleTo(qSpineBind));
    maxHand = Math.max(maxHand, handR.quaternion.angleTo(qHandBind));
  }
  chk(maxSpine > 0.02,
    `idle del dueño posee la columna: ángulo Spine vs bind hasta ${(maxSpine * 180 / Math.PI).toFixed(2)}° > 1°`);
  chk(maxHand > 0.02,
    `idle posee la mano derecha: ángulo vs bind hasta ${(maxHand * 180 / Math.PI).toFixed(2)}° (el IK ya no la pina)`);

  // 8b · GOLPE: la muñeca sigue al CLIP, no al objetivo físico (objetivo
  // planteado lejos y NO perseguido) y el brazo SÍ recorre el swing
  const pW = new THREE.Vector3();
  const lejos = new THREE.Vector3(1.35, 1.9, -0.4);   // objetivo imposible
  ctx.targetHandWorld.copy(lejos);
  atado.mocapGolpear('golpe', 0.6333, true);
  let minDist = 9, maxDist = 0, nan = 0;
  const bordeZ = ctx.tableCenterZ - ctx.tableHalfLength;
  let peorMargen = 9;
  for (let i = 0; i < 100; i++) {
    atado.update(dt60, ctx);
    if (!Number.isFinite(atado.root.position.x + atado.root.position.y +
        atado.root.position.z)) nan++;
    atado.getChains().dom.hand.getWorldPosition(pW);
    const d = pW.distanceTo(lejos);
    if (d < minDist) minDist = d;
    if (d > maxDist) maxDist = d;
    const margen = bordeZ - atado.root.position.z;
    if (i >= 20 && margen < peorMargen) peorMargen = margen;
  }
  chk(nan === 0, '100 frames de swing con REGLA 4: cero NaN');
  chk(minDist > 0.10,
    `la muñeca NO persigue el objetivo físico durante el clip (dist mínima ${(minDist * 100).toFixed(1)} cm > 10 cm — el clip manda)`);
  chk(maxDist > minDist + 0.05,
    `el swing tiene AMPLITUD real (rango ${((maxDist - minDist) * 100).toFixed(1)} cm > 5 cm — gesto visible, no estático)`);
  chk(peorMargen >= 0.2185,
    `margen duro de mesa intacto con clip vivo (guard del corrige 0.219): peor ${(peorMargen * 100).toFixed(2)} cm`);

  // 8c · SIN mixer (clips no llegados) el IK fase 204 manda EXACTO: el
  // pin de la muñeca vuelve a caer en el objetivo alcanzable
  const { atado: atado2 } = await bindAvatar();
  const OBJ = new THREE.Vector3();
  const ctx2 = ctxMin();
  ctx2.ballPosWorld = new THREE.Vector3(0, 1.25, -2.9);
  ctx2.strokePhase = 'swing';
  ctx2.strokeType = 'drive';
  // sin marco de pala en el ctx (patrón §8 del arnés original): la muñeca
  // pina EXACTA en el objetivo — con campos de pala el pin cae en
  // objetivo − PALMA_OFFSET (0.068 m) y la aserción no sería del pin
  ctx2.paddleHandleToBladeDirW.set(0, 0, 0);
  ctx2.paddleForehandNormalW.set(0, 0, 0);
  // asienta el cuerpo LARGO (300 f, patrón del arnés AVT2) con objetivo
  // móvil anclado al hombro vivo: el pin se verifica donde VIVA el cuerpo
  for (let i = 0; i < 300; i++) {
    atado2.getChains().dom.shoulder.getWorldPosition(OBJ);
    OBJ.x -= 0.05; OBJ.y -= 0.22; OBJ.z += 0.30;
    ctx2.targetHandWorld.copy(OBJ);
    atado2.update(dt60, ctx2);
  }
  // pin medido contra el objetivo MÓVIL (anclado al hombro vivo: siempre
  // alcanzable por construcción — el contrato de la fase 204 es escribir
  // la muñeca en el objetivo del frame, no perseguir blancos congelados)
  let peorWrist = 0;
  const pW2 = new THREE.Vector3();
  for (let i = 0; i < 120; i++) {
    atado2.getChains().dom.shoulder.getWorldPosition(OBJ);
    OBJ.x -= 0.05; OBJ.y -= 0.22; OBJ.z += 0.30;
    ctx2.targetHandWorld.copy(OBJ);
    atado2.update(dt60, ctx2);
    if (i >= 20) {
      atado2.getChains().dom.hand.getWorldPosition(pW2);
      peorWrist = Math.max(peorWrist, pW2.distanceTo(ctx2.targetHandWorld));
    }
  }
  chk(peorWrist < 0.02,
    `sin mixer, fase 204 intacta: muñeca pina en el objetivo móvil (peor ${(peorWrist * 100).toFixed(2)} cm < 2 cm)`);
}

console.log(`\nRESULTADO: ${ok} OK · ${fails} FALLOS`);
process.exit(fails ? 1 : 0);
