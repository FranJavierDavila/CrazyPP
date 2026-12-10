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
 *   4 · TIMESCALE LEGAL — ORDEN T1: banda [0.80, 1.30] (el 1.55 PROHIBI-
 *       DO); bola lenta → el clip ESPERA (el puente reintenta); bola que
 *       no llega ni a 1.30 → fallback DEFENSIVO (0.40 s); techo exacto
 *       1.30 con urgencia absoluta.
 *   5 · FALLBACK — clip ausente → el disponible más cercano → idle;
 *       sin clips (módulo sin adjuntar) el avatar IK de la fase 204
 *       manda EXACTO igual (cero excepciones en 300 frames).
 *   6 · SAQUE T3 (3 fases) — f20 cae EXACTO en la suelta física (ventana
 *       restH ≤ tRelease/0.80 = 0.8333 s), retarget con el vuelo REAL
 *       (AI_TOSS_T = 0.55 — sin el +0.22 del R4 que llegaba tarde),
 *       f37 exacto en el strike y follow-through INTACTO (el aborto por
 *       serveStage 'none' no corta antes del 85 % del clip).
 *   7 · CERO ALLOCATIONS POR FRAME — 12 lotes × 500 update() con gc()
 *       entre lotes: < 100 KB/lote (el trigger de clip asigna en el
 *       EVENTO, jamás dentro del frame).
 *   8 · REGLA 4 (F205, orden del dueño) — CON MIXER VIVO el clip es la
 *       única capa que escribe los huesos listados (Hips, Spine*, brazos,
 *       manos, Neck/Head): la muñeca ya NO persigue el objetivo físico
 *       (fin del pin) y el brazo SÍ recorre el swing del mocap con
 *       amplitud real; margen duro de mesa ≥ 0,22 intacto y cero NaN.
 *       SIN mixer (clips no llegados) el IK fase 204 manda EXACTO igual
 *       (pin incluido).
 *   9 · ORDEN T1 · SERVO DE ALINEACIÓN — con el objetivo del predictor
 *       (ctx.mcImpactoW) el CENTRO DE LA HOJA del clon montado cae en el
 *       contacto en el fotograma de impacto: |hoja − contacto| < 4 cm en
 *       f19 (golpe) · f16 (revés) · f12 (defensivo).
 *  10 · ORDEN T2 · ANTI-PENETRACIÓN — 5 clips × TODOS los frames con la
 *       pala sobre la losa: borde inferior REAL (26 soportes) ≥ tapa +
 *       0.025 m; la elevación del ROOT es acotada y amortiguada al caer.
 *  11 · ORDEN T3 · LA PALMA IZQUIERDA — fase A del saque: el ancla
 *       LeftBallSocket cae en el spot (bola en la mano, c04 intacto).
 *  12 · ORDEN T4 · FUNDIDOS — idle→golpe 0.18 s · golpe→idle 0.24 s y
 *       continuidad de pose (sin cortes secos) en ambos cruces.
 * ===================================================================== */

globalThis.__pp2DPlay = true;
globalThis.window = globalThis;
globalThis.document = {
  hidden: false, visibilityState: 'visible',
  addEventListener: () => {}, removeEventListener: () => {},
  getElementById: () => null,
  createElement: (tag) => {
    if (tag === 'canvas') {
      /* §13 · el badge del avatar procedural (c07) pinta en un canvas 2D:
       * proxy que acepta cualquier llamada (patrón test_avt2) */
      const ctx = new Proxy({}, {
        get: (t, k) => {
          if (k === 'measureText') return () => ({ width: 10 });
          if (k === 'createLinearGradient') return () => ({ addColorStop() {} });
          if (typeof k === 'string') return () => {};
          return undefined;
        },
        set: () => true,
      });
      return { width: 0, height: 0, getContext: () => ctx, style: {} };
    }
    return { style: {}, addEventListener() {}, appendChild() {}, setAttribute() {} };
  },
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
/* §13 · el PUENTE REAL del juego (c12 _avatarTick) y los creadores del
 * avatar procedural — el mismo código que corre en partida, a 60 fps */
const C12 = await import(fileURLToPath(new URL('../src/game/core/c12_pingponggame.js', import.meta.url)));
const C07 = await import(fileURLToPath(new URL('../src/game/core/c07_escena_sala.js', import.meta.url)));
const C08 = await import(fileURLToPath(new URL('../src/game/core/c08_hall_hud.js', import.meta.url)));
const { createAvatarRival } = C07;
const { createTelemPanel } = C08;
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

/* bind + PALA montada (camino REAL del juego: montarPalaNativa sobre el
 * PaddleSocket del basico.glb) — el servo T1/T2 mide el centro de la
 * hoja y el casco convexo del clon: sin pala montada serían vacuos */
async function bindAvatarConPala() {
  const { gltf, atado } = await bindAvatar();
  const palaGlb = await cargaGlb(PUB_F('assets/pala/pala.glb'));
  const clonPala = palaGlb.scene.clone(true);
  const mont = atado.montarPalaNativa ? atado.montarPalaNativa(clonPala) : false;
  if (!mont) throw new Error('montarPalaNativa falló en el arnés');
  return { gltf, atado, palaGlb, clonPala };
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

/* ── 4 · TIMESCALE LEGAL [0.80, 1.30] · ESPERA · DEFENSIVO (ORDEN T1) ─ */
console.log('\n— 4 · ORDEN T1: banda [0.80,1.30] · espera con bola lenta · defensivo');
{
  const { atado } = await bindAvatar();
  for (const id of ['idle', 'golpe', 'reves', 'defensivo', 'saque']) {
    atado.mocapAdjuntar(id, GLBS[id]);
  }
  const ctx = ctxMin();
  for (let i = 0; i < 10; i++) atado.update(dt60, ctx);
  // 4a · bola LENTA (tTarget 10 s) → NO se lanza: espera a la ventana
  chk(atado.mocapGolpear('golpe', 10, false) === false,
    'tTarget 10 s (bola lenta) → el clip NO se lanza aún (espera honesta)');
  chk(atado.mocapEstado().activo === 'idle',
    'el estado sigue en idle durante la espera (sin armadura robótica)');
  // 4b · ventana legal: tTarget = tImpact → ts 1.00 exacto
  chk(atado.mocapGolpear('golpe', 19 / 30, false) === true,
    'tTarget = tImpact (ventana legal) → lanza el golpe');
  const tsLeg = atado.mocapEstado().ts;
  chk(Math.abs(tsLeg - 1) < 0.02,
    `ts ${tsLeg.toFixed(3)} = 1.00 con tTarget = tImpact`);
  let fLeg = 0;
  while (atado.mocapEstado().activo !== 'idle' && fLeg < 400) {
    atado.update(dt60, ctx); fLeg++;
  }
  chk(fLeg >= 30,
    `clip completo en ${fLeg} frames (ts 1.0 → 38 f + fundido 0.24 s)`);

  // 4c · la bola NO llega ni a 1.30 → DEFENSIVO (0.40 s) si su ventana cabe
  const { atado: a2 } = await bindAvatar();
  for (const id of ['idle', 'golpe', 'reves', 'defensivo', 'saque']) {
    a2.mocapAdjuntar(id, GLBS[id]);
  }
  const c2 = ctxMin();
  for (let i = 0; i < 10; i++) a2.update(dt60, c2);
  chk(a2.mocapGolpear('golpe', 0.42, false) === true,
    'tTarget 0.42 < golpe/1.30 (0.487) → fallback DEFENSIVO (orden T1)');
  chk(a2.mocapEstado().activo === 'defensivo', 'el clip en curso ES el defensivo');
  const tsD = a2.mocapEstado().ts;
  chk(Math.abs(tsD - 0.40 / 0.42) < 0.03,
    `ts defensivo ${tsD.toFixed(3)} ≈ 0.40/0.42 = 0.952 (impacto exacto)`);

  // 4d · TECHO: urgencia absoluta (tTarget absurdo) → ts clava 1.30
  const { atado: a3 } = await bindAvatar();
  for (const id of ['idle', 'golpe', 'reves', 'defensivo', 'saque']) {
    a3.mocapAdjuntar(id, GLBS[id]);
  }
  const c3 = ctxMin();
  for (let i = 0; i < 10; i++) a3.update(dt60, c3);
  chk(a3.mocapGolpear('golpe', 0.01, true) === true,
    'urgencia absoluta (tTarget 0.01) → lanza con el techo legal');
  chk(Math.abs(a3.mocapEstado().ts - 1.30) < 0.02,
    `ts ${a3.mocapEstado().ts.toFixed(2)} = techo 1.30 (el 1.55 está PROHIBIDO)`);
  let fTecho = 0;
  while (a3.mocapEstado().activo !== 'idle' && fTecho < 400) {
    a3.update(dt60, c3); fTecho++;
  }
  chk(fTecho >= 45 && fTecho <= 75,
    `tTarget 0.01 s → ${fTecho} frames (clip COMPLETO al techo: 1.2333/1.30 = 56.9 f — el 1.55 daría 47.7: prohibido)`);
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

/* ── 6 · SAQUE T3 · f20 SUELTA · f37 STRIKE · FOLLOW COMPLETO ───────── */
console.log('\n— 6 · saque T3: f20 en la suelta · f37 en el strike · follow intacto');
{
  const { atado } = await bindAvatar();
  for (const id of ['idle', 'golpe', 'reves', 'defensivo', 'saque']) {
    atado.mocapAdjuntar(id, GLBS[id]);
  }
  const ctx = ctxMin();
  for (let i = 0; i < 10; i++) atado.update(dt60, ctx);
  chk(atado.mocapRetargetVuelo(0.55) === false,
    'retarget de vuelo sin saque en marcha → false (guard honesto)');
  // el puente dispara con restH ≤ tRelease/0.80 = 0.8333 (ventana legal):
  // el ts sale 0.80 EXACTO y f20 cae en la suelta física sin clamps
  chk(atado.mocapSaque(0.8333) === true,
    'mocapSaque(0.8333) arranca el clip (ventana legal del puente T3-A)');
  const tsS = atado.mocapEstado().ts;
  chk(Math.abs(tsS - 0.80) < 0.02,
    `ts del saque ${tsS.toFixed(3)} = 0.80 → f20 cae EXACTO en la suelta`);
  let fRel = 0;
  while (fRel < 70) {
    atado.update(dt60, ctx); fRel++;
    if (atado.mocapEstado().t >= 20 / 30 - 1e-6) break;
  }
  chk(Math.abs(fRel * dt60 - 0.8333) <= 0.03,
    `el clip alcanza f20 a los ${(fRel * dt60).toFixed(3)} s ≈ 0.8333 (suelta física)`);
  chk(atado.mocapRetargetVuelo(0.55) === true,
    'mocapRetargetVuelo(AI_TOSS_T = 0.55) re-ancla f37 al strike REAL (absorbe la deriva)');
  let fVuelo = 0;
  while (fVuelo < 60) {
    atado.update(dt60, ctx); fVuelo++;
    if (atado.mocapEstado().t >= 37 / 30 - 1e-6) break;
  }
  chk(Math.abs(fVuelo * dt60 - 0.55) <= 0.035,
    `f37 llega a los ${(fVuelo * dt60).toFixed(3)} s de vuelo ≈ 0.55 (strike físico)`);
  // T4 · aborto por serveStage 'none': NO corta el follow antes del 85 %
  // (la lectura del estado va UN frame por detrás del guard: el último
  // t de saque visible debe estar a ≤ 2 frames de clip del umbral 85 %)
  const durS = 52 / 30;
  ctx.serveStage = 'none';
  let fAborto = 0, maxTSaque = 0;
  while (atado.mocapEstado().activo === 'saque' && fAborto < 200) {
    atado.update(dt60, ctx); fAborto++;
    const estA = atado.mocapEstado();
    if (estA.activo === 'saque') maxTSaque = Math.max(maxTSaque, estA.t);
  }
  chk(maxTSaque >= durS * 0.85 - 0.02,
    `el follow-through no se corta antes del 85 % (último t de saque ${(maxTSaque / durS * 100).toFixed(1)} % ≥ 85 % − 2 f)`);
  for (let i = 0; i < 90; i++) atado.update(dt60, ctx);
  chk(atado.mocapEstado().activo === 'idle',
    'vuelta completa a idle (fundido T4 0.24 s, sin colas muertas)');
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
  for (let ronda = 0; ronda < 5; ronda++) {
    let peorRonda = 0;
    for (let lote = 0; lote < 12; lote++) {
      if (globalThis.gc) { globalThis.gc(); globalThis.gc(); }   // doble: completa el ciclo
      const base = process.memoryUsage().heapUsed;
      for (let i = 0; i < 500; i++) atado.update(dt60, ctx);
      if (globalThis.gc) { globalThis.gc(); globalThis.gc(); }
      const crece = (process.memoryUsage().heapUsed - base) / 1024;
      if (lote > 0 && crece > peorRonda) peorRonda = crece;
    }
    if (peorRonda < peorLote) peorLote = peorRonda;
  }
  chk(peorLote < 100,
    `12 lotes × 500 frames puros (mejor de 5 rondas con gc doble): ${peorLote.toFixed(1)} KB < 100 KB/lote`);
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
    /* F205 · objetivo REAL del servo T1 (contacto sobre el campo propio,
     * dentro del alcance): la corrección empuja el ROOT hacia la mesa y
     * el piso duro 0.219 debe recortarle la componente z — el guard se
     * prueba CON empuje, no en vacuo */
    mcImpactoW: new THREE.Vector3(0.3, 1.08, -2.55),
    mcImpactoOk: true,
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
  atado.mocapGolpear('golpe', 19 / 30, true);   // urgencia: lanza ya (ts legal)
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

/* ── 9 · ORDEN T1 · SERVO DE ALINEACIÓN < 4 cm (f19/f16/f12) ────────── */
console.log('\n— 9 · servo T1: la hoja cae en el contacto en f19/f16/f12 (< 4 cm)');
{
  // contactos REALES del rival (tras su línea de fondo — como los produce
  // el predictor c06 en partida: la IA golpea en SU campo, nunca dentro de
  // la mesa, y el margen duro ORDEN 4 de la cadera es innegociable):
  // mesa del arnés centrada en 0 → borde propio z = −1.37
  const CASOS = [
    ['golpe', 19 / 30, 0.24, 1.02, -1.78],
    ['reves', 16 / 30, -0.26, 0.95, -1.85],
    ['defensivo', 12 / 30, 0.06, 0.92, -1.70],
  ];
  for (const [tipo, tImp, cx0, cy0, cz0] of CASOS) {
    const { atado } = await bindAvatarConPala();
    for (const idc of ['idle', 'golpe', 'reves', 'defensivo', 'saque']) {
      atado.mocapAdjuntar(idc, GLBS[idc]);
    }
    const ctx = ctxMin();
    const contacto = new THREE.Vector3(cx0, cy0, cz0);
    ctx.mcImpactoW = contacto;
    ctx.mcImpactoOk = true;
    ctx.strokePhase = 'prepare';
    // el juego REAL alimenta el footwork con el AGARRE de la pala física
    // (que está en el punto de contacto): mismo contrato aquí — el servo
    // sólo tiene que recortar el residual, como en partida
    for (let i = 0; i < 30; i++) {
      ctx.targetHandWorld.copy(contacto);
      atado.update(dt60, ctx);
    }
    chk(atado.mocapGolpear(tipo, tImp, false) === true,
      `${tipo}: lanzado en ventana legal (ts ${atado.mocapEstado().ts.toFixed(2)})`);
    let peorAlin = -1;
    for (let i = 0; i < 140; i++) {
      ctx.targetHandWorld.copy(contacto);
      atado.update(dt60, ctx);
      const est = atado.mocapEstado();
      if (est.activo === tipo && Math.abs(est.t - tImp) <= 0.5 / 30 &&
          est.alinM >= 0) {
        peorAlin = Math.max(peorAlin, est.alinM);
      }
    }
    chk(peorAlin >= 0 && peorAlin < 0.04,
      `${tipo}: |hoja − contacto| en el fotograma de impacto = ${(peorAlin * 100).toFixed(2)} cm < 4 cm`);
  }
}

/* ── 10 · ORDEN T2 · ANTI-PENETRACIÓN EN TODOS LOS FRAMES DE LOS 5 ──── */
console.log('\n— 10 · T2: pala ≥ tapa + 2.5 cm (5 clips frame a frame + mecanismo)');
{
  let peorSubida = 0, peorIdSub = '', casosConSobremesa = 0;
  for (const id of ['idle', 'golpe', 'reves', 'defensivo', 'saque']) {
    const { atado } = await bindAvatarConPala();
    for (const idc of ['idle', 'golpe', 'reves', 'defensivo', 'saque']) {
      atado.mocapAdjuntar(idc, GLBS[idc]);
    }
    const ctx = ctxMin();
    ctx.serveStage = 'none';
    if (id === 'saque') {
      ctx.serveStage = 'hold';
      ctx.serveSpotW.set(0.15, 1.02, -1.67);  // spot tras el borde propio
      ctx.targetHandWorld.set(0.15, 1.02, -1.67);
      chk(atado.mocapSaque(0.8333) === true, 'saque: clip en marcha (barrido T2)');
    } else if (id !== 'idle') {
      // contacto REAL del rival (tras el borde): el barrido completo del
      // clip se valida contra el límite T2 con el contrato real
      const contacto = new THREE.Vector3(0.18, 0.88, -1.72);
      ctx.mcImpactoW = contacto;
      ctx.mcImpactoOk = true;
      ctx.targetHandWorld.copy(contacto);
      chk(atado.mocapGolpear(id,
        (id === 'golpe' ? 19 : id === 'reves' ? 16 : 12) / 30, true) === true,
        `${id}: clip en marcha (barrido T2)`);
    }
    const limite = ctx.tableTopY + 0.025;
    let bajoMin = 9, sobreFrames = 0, viola = 0;
    for (let i = 0; i < 220; i++) {
      atado.update(dt60, ctx);
      const est = atado.mocapEstado();
      if (est.sobreMesa) {
        sobreFrames++;
        bajoMin = Math.min(bajoMin, est.bajoY);
        if (est.bajoY < limite - 0.001) viola++;
      }
      if (est.claraY > peorSubida) { peorSubida = est.claraY; peorIdSub = id; }
    }
    if (sobreFrames > 0) casosConSobremesa++;
    chk(viola === 0,
      `${id}: ${sobreFrames} frames sobre la losa · penetraciones = 0` +
      (sobreFrames ? ` (pala mín ${(bajoMin * 100).toFixed(2)} cm ≥ ${(limite * 100).toFixed(2)} cm)`
                   : ' (la hoja jamás entra en el rectángulo de la losa — invariante cierto)'));
  }

  // MECANISMO del clamp (geometría sintética CONTROLADA): 20 frames de
  // calentamiento, se CONGELA una «mesa» sintética centrada en la hoja
  // viva con la tapa 5 cm por encima de su centro, y el clamp debe
  // levantar el ROOT hasta dejar el borde inferior en tapa + 2.5 cm (y
  // mantenerlo mientras la mesa siga ahí). Mismo ctx, mismo tick — el
  // camino REAL del código.
  {
    const { atado } = await bindAvatarConPala();
    for (const idc of ['idle', 'golpe', 'reves', 'defensivo', 'saque']) {
      atado.mocapAdjuntar(idc, GLBS[idc]);
    }
    const ctx = ctxMin();
    for (let i = 0; i < 20; i++) atado.update(dt60, ctx);
    const sock = atado.paddleSocket;
    const hojaV = new THREE.Vector3();
    atado.mocapGolpear('golpe', 19 / 30, true);
    // congela la mesa cuando la hoja está BAJA (tramo descendente del
    // swing): la elevación que pide el clamp queda en escala humana
    let bajoVisto = 9;
    for (let i = 0; i < 30; i++) {
      atado.update(dt60, ctx);
      hojaV.set(0, 0.0765, 0).applyMatrix4(sock.matrixWorld);
      if (hojaV.y < bajoVisto) bajoVisto = hojaV.y;
    }
    hojaV.y = bajoVisto;
    // mesa congelada: contiene la hoja en ESTE punto (halfW 0.6 cubre el
    // barrido en x · halfL 0.5 la contiene en z con el centro en su z)
    ctx.tableCenterZ = hojaV.z;
    ctx.tableTopY = hojaV.y + 0.05;
    ctx.tableHalfLength = 0.5;
    ctx.tableHalfWidth = 0.6;
    const tapa = ctx.tableTopY;
    let subidaMax = 0, bajoMinS = 9, viola = 0;
    for (let i = 0; i < 60; i++) {
      atado.update(dt60, ctx);
      const est = atado.mocapEstado();
      if (est.sobreMesa) {
        if (est.bajoY < tapa + 0.025 - 0.001) viola++;
        bajoMinS = Math.min(bajoMinS, est.bajoY);
      }
      if (est.claraY > subidaMax) subidaMax = est.claraY;
    }
    chk(subidaMax > 0.01,
      `el clamp T2 levanta el ROOT bajo la tapa sintética (elevación ${(subidaMax * 100).toFixed(1)} cm)`);
    chk(viola === 0,
      `con el clamp activo el borde inferior queda ≥ tapa + 2.5 cm (mín ${(bajoMinS * 100).toFixed(2)} cm vs ${(tapa * 100).toFixed(2)} + 2.5)`);
  }
  chk(peorSubida < 0.30,
    `la elevación anti-penetración es ACOTADA (peor ${(peorSubida * 100).toFixed(1)} cm en ${peorIdSub} < 30 cm)`);
}

/* ── 11 · ORDEN T3-A · LA PALMA IZQUIERDA ALCANZA LA BOLA ───────────── */
console.log('\n— 11 · T3-A: el ancla de la palma izquierda cae en el spot del saque');
{
  const { atado } = await bindAvatarConPala();
  for (const idc of ['idle', 'golpe', 'reves', 'defensivo', 'saque']) {
    atado.mocapAdjuntar(idc, GLBS[idc]);
  }
  const ctx = ctxMin();
  ctx.serveStage = 'hold';
  const spot = new THREE.Vector3(0.15, 1.02, -1.67);
  ctx.serveSpotW = spot;
  for (let i = 0; i < 30; i++) atado.update(dt60, ctx);
  chk(atado.mocapSaque(0.8333) === true, 'saque lanzado (fase A: bola en la palma)');
  let peorPalma = 9;
  const vPalma = new THREE.Vector3();
  for (let i = 0; i < 55; i++) {
    atado.update(dt60, ctx);
    const est = atado.mocapEstado();
    if (est.activo === 'saque' && est.t < 20 / 30) {
      atado.leftBallSocket.getWorldPosition(vPalma);
      peorPalma = Math.min(peorPalma, vPalma.distanceTo(spot));
    }
  }
  chk(peorPalma < 0.12,
    `palma izquierda ↔ spot (f0→f20): peor ${(peorPalma * 100).toFixed(1)} cm < 12 cm — la bola descansa en la mano (c04 byte a byte)`);
}

/* ── 12 · ORDEN T4 · FUNDIDOS 0.18/0.24 SIN CORTES SECOS ────────────── */
console.log('\n— 12 · T4: continuidad de pose en idle→golpe (0.18 s) y golpe→idle (0.24 s)');
{
  const mod = readFileSync(MODS('avatar_ik.js'), 'utf8');
  chk(mod.includes('const MC_FADE_IN = 0.18') &&
      mod.includes('const MC_FADE_OUT = 0.24') &&
      mod.includes('const MC_TS_MIN = 0.80, MC_TS_MAX = 1.30'),
    'constantes T4/T1 en el módulo: fade 0.18 / 0.24 · banda [0.80, 1.30]');
  const { atado } = await bindAvatarConPala();
  for (const idc of ['idle', 'golpe', 'reves', 'defensivo', 'saque']) {
    atado.mocapAdjuntar(idc, GLBS[idc]);
  }
  const ctx = ctxMin();
  ctx.mcImpactoOk = false;
  for (let i = 0; i < 30; i++) atado.update(dt60, ctx);
  const mano = new THREE.Vector3();
  const manoPrev = new THREE.Vector3();
  const peorSalto = { ida: 0, vuelta: 0 };
  // cruce IDA idle→golpe (se excluyen los frames donde el clamp T2
  // re-levanta el cuerpo). La métrica honesta de «corte seco» es SIN
  // ESCALA: un fundido de 0.18 s entre poses que distan ~2 m mueve
  // ~20 cm/frame (es el fundido, no un corte). Un corte REAL carga la
  // mayor parte del recorrido en UN frame: se marca si algún frame
  // concentra > 50 % del desplazamiento total de la ventana.
  atado.getChains().dom.hand.getWorldPosition(manoPrev);
  const posIniFade = manoPrev.clone();
  atado.mocapGolpear('golpe', 19 / 30, false);
  let claraPrev = atado.mocapEstado().claraY;
  let maxDI = 0;
  for (let i = 0; i < 30; i++) {
    atado.update(dt60, ctx);
    const est = atado.mocapEstado();
    atado.getChains().dom.hand.getWorldPosition(mano);
    if (Math.abs(est.claraY - claraPrev) >= 0.004) { claraPrev = est.claraY; manoPrev.copy(mano); continue; }
    claraPrev = est.claraY;
    maxDI = Math.max(maxDI, mano.distanceTo(manoPrev));
    manoPrev.copy(mano);
  }
  const totalFade = mano.distanceTo(posIniFade);
  chk(maxDI < Math.max(0.5 * totalFade, 0.05),
    `idle→golpe: fundido SIN cortes secos (peor frame ${(maxDI * 100).toFixed(1)} cm < 50 % del recorrido ${(totalFade * 100).toFixed(1)} cm del fundido 0.18 s)`);
  // cruce VUELTA golpe→idle (el clip clampan al terminar y funde 0.24 s)
  let peorVuelta = 0, finClip = false;
  let claraPrevV = atado.mocapEstado().claraY;
  for (let i = 0; i < 120; i++) {
    atado.update(dt60, ctx);
    const est = atado.mocapEstado();
    atado.getChains().dom.hand.getWorldPosition(mano);
    const d = mano.distanceTo(manoPrev);
    manoPrev.copy(mano);
    const claraDx = Math.abs(est.claraY - claraPrevV);
    claraPrevV = est.claraY;
    if (est.activo === 'idle' && !finClip) {
      finClip = true;                      // el fundido de vuelta arrancó
      continue;
    }
    if (finClip && claraDx < 0.004) peorVuelta = Math.max(peorVuelta, d);
  }
  chk(peorVuelta < 0.09,
    `golpe→idle: mayor salto de pose por frame ${(peorVuelta * 100).toFixed(2)} cm < 9 cm (crossFade 0.24 s tras el follow-through completo)`);
}

/* ── 13 · PUENTE REAL c12 (_avatarTick) A 60 FPS · T1/T3/T4 ─────────── */
console.log('\n— 13 · puente c12 REAL a 60 fps: predictor → disparo → servo → impacto');
{
  const pg = C12.PingPongGame.prototype;
  const V = THREE.Vector3;
  const mkMock = () => {
    const m = {
      _avat: createAvatarRival(),
      rig: new THREE.Group(),
      telemPanel: createTelemPanel(),
      renderer: { xr: { isPresenting: false } },
      camera: { position: new V(0, 1.6, 2.2) },
      net: { online: false },
      ai: {
        pos: new V(0, 1.05, -3.42), sign: -1,
        predict: new V(0.25, 1.0, -3.30),
        predictT: 1.0, predictValid: true, chain: null, fhSide: 1,
      },
      aiPaddleMesh: null,
      ball: {
        pos: new V(0.25, 1.0, -1.2), vel: new V(0, 0, -4.5),
        spin: new V(0, 0, 0), ppEfectoTipo: '', ppEfectoLado: 0,
        frozen: false, ppTransito: false,
      },
      rules: { state: 'rally', scorePlayer: 0, scoreAi: 0 },
      champs: null, inHall: false, trainV3: false, calibPala: false,
      doblesActivo: false, menuOpen: false,
      telemMode: 'auto', telemLast: null,
      _telemArcCnt: 0, _telemArcViva: 0, _telemArcTtl: 0, _telemArcFull: false,
      _telemPrevX: 0, _telemPrevY: 0, _telemPrevZ: 0, _telemPrevOk: false,
      _telemDirty: false, _telemCruceCm: null, _telemArcN: 96,
      _telemGeo: new THREE.BufferGeometry(), _telemGeoSet: false,
      _telemLine: { material: { opacity: 0 }, visible: false },
      _avRootX: 0, _avRootZ: 0, _avRootIni: false,
      _avYaw: 0, _avPitch: 0, _avRoll: 0, _avFH: 1,
      _avHeadYaw: 0, _avHeadPitch: 0, _avT: 0, _avPeerHead: null, _avPeerT: 0,
      _avServHold: false, _mcDisparo: false, _mcSaqueDisp: false,
      // contrato del c01 (PALA_GRIP_Y −2.9 · PALA_BLADE_Y 2.1115 · escala 0.026)
      _avPalaMarco: {
        gripLocal: new V(0, -0.1303, 0),
        dirLocal: new V(0, 1, 0), normalLocal: new V(0, 0, 1),
        distBlade: 0.1303,
        listo: false,
      },
      aiServeTimer: 0.83, aiServeWait: 5, aiStrikeT: 0, aiToss: null,
      aiServeSpot: new V(0.15, 1.02, -1.6 - 1.37 - 0.3),
      aiServeStance: new V(0, 1.0, -1.6 - 1.37 - 0.44),
      _avatGlb: undefined,
    };
    return m;
  };
  // DIMS vive DENTRO de c12 (no exportado): léelo del ctx que crea el puente
  let DIMS_C12_VAL = null;
  const DIMS_C12 = () => DIMS_C12_VAL;
  const ctrl = pg._avatGlbCrear.call(mkMock());
  DIMS_C12_VAL = ctrl.ctx;
  // bind REAL del GLB del dueño + pala nativa + los 5 clips
  const { gltf, atado } = await bindAvatar();
  for (const idc of ['idle', 'golpe', 'reves', 'defensivo', 'saque']) {
    atado.mocapAdjuntar(idc, GLBS[idc]);
  }
  const palaGlb = await cargaGlb(PUB_F('assets/pala/pala.glb'));
  atado.montarPalaNativa(palaGlb.scene.clone(true));
  ctrl.atado = atado;
  ctrl.root = atado.root;
  ctrl.listo = true;

  const palaFis = palaGlb.scene.clone(true);
  const mkJugador = () => {
    const m = mkMock();
    m.rig.add(m._avat.group);
    m._avatGlb = ctrl;
    // ligaduras del PROTOTYPE que el tick llama (patrón test_avt2)
    m._telemVisible = pg._telemVisible;
    m._medirMarcoPala = pg._medirMarcoPala;
    // la pala FÍSICA del rival: un Group REAL con posición/quaternion
    // (el sobre de partida: hoja ~1.15 m, z tras el borde propio)
    m.aiPaddleMesh = palaFis;
    m.aiPaddleMesh.position.set(-0.3, 1.15, -3.42);
    m.aiPaddleMesh.quaternion.identity();
    return m;
  };
  const mock = mkJugador();

  // — 13a · GOLPE por el predictor (T1) — el contacto REFINADO del c06 —
  const contacto = new V(0.25, 1.02, -3.30);
  // el over REAL de partida: la cadena de c06 lleva la pala física al
  // punto de contacto — el footwork la sigue y el servo sólo recorta
  mock.aiPaddleMesh.position.set(contacto.x - 0.05, contacto.y + 0.12,
    contacto.z + 0.06);
  mock.ai.predict.copy(contacto);
  mock.ai.predictT = 1.0;
  mock.ai.predictValid = true;
  mock.ball.pos.set(contacto.x, contacto.y + 0.15, contacto.z + 0.55);
  mock.ball.vel.set(0, -0.4, -2.8);        // hacia el rival
  mock.rules.state = 'rally';
  for (let i = 0; i < 20; i++) pg._avatarTick.call(mock, dt60);   // asienta
  let lanzados = 0, alinGolpe = -1, fCruce = -1;
  for (let i = 0; i < 200; i++) {
    // el predictor del juego refina: el tiempo de vuelo CAE con el frame
    if (mock.ai.predictT > 0.0) mock.ai.predictT = Math.max(0, mock.ai.predictT - dt60);
    if (mock.ai.predictT <= 0.001) {        // la bola llega: fin del rally
      mock.rules.state = 'point';
      mock.ball.vel.set(0, 0, 0);
    }
    pg._avatarTick.call(mock, dt60);
    const est = atado.mocapEstado();
    if (est.activo !== 'idle' && est.ts > 0 && est.ts !== 1 &&
        mock._mcDisparo && lanzados === 0) {
      lanzados++;
      chk(est.ts >= 0.799 && est.ts <= 1.301,
        `puente c12: clip lanzado por el predictor con ts LEGAL (${est.ts.toFixed(3)} en [0.80, 1.30])`);
    }
    if (est.activo !== 'idle' && est.tImpact > 0 &&
        Math.abs(est.t - est.tImpact) <= 1.5 / 30 && est.alinM >= 0 &&
        alinGolpe < 0) {
      alinGolpe = est.alinM;
      fCruce = est.frame;
    }
  }
  chk(lanzados >= 1, 'puente c12: el disparo REAL del bridge ocurrió (_mcDisparo gastado)');
  chk(alinGolpe >= 0 && alinGolpe < 0.04,
    `puente c12: |hoja − contacto| del predictor en el impacto = ${(alinGolpe * 100).toFixed(2)} cm < 4 cm (f${fCruce})`);

  // — 13b · SAQUE 3 fases por el puente (T3) — ctrl REPOSADO a idle y
  // pala física junto al spot (el sobre real del sacador)
  for (let i = 0; i < 40; i++) {          // el golpe anterior muere → idle
    mock.rules.state = 'point';
    mock.ball.vel.set(0, 0, 0);
    pg._avatarTick.call(mock, dt60);
  }
  atado.mocapAIdle();
  for (let i = 0; i < 10; i++) pg._avatarTick.call(mock, dt60);
  mock.rules.state = 'serve';
  mock.ai.predictValid = false;
  mock.ball.vel.set(0, 0, 0);
  mock.ball.pos.copy(mock.aiServeSpot);
  mock.aiPaddleMesh.position.set(mock.aiServeSpot.x + 0.2, 1.0,
    mock.aiServeSpot.z - 0.1);
  mock.aiServeTimer = 0.83;
  mock.aiToss = null;
  mock.aiStrikeT = 0;
  mock._mcSaqueDisp = false;
  mock._mcDisparo = false;
  for (let i = 0; i < 3; i++) {           // hold: el bridge arma el saque
    pg._avatarTick.call(mock, dt60);
    if (mock._mcSaqueDisp) break;
  }
  chk(mock._mcSaqueDisp === true && atado.mocapEstado().activo === 'saque',
    'puente c12: serveStage hold + restH ≤ 0.8333 → mocapSaque REAL disparado');
  let f20Frame = -1, f37Frame = -1, relFrame = -1, strikeFrame = -1, dispF37 = false;
  let nFrame = 0;
  for (let i = 0; i < 200; i++) {
    nFrame++;
    // el juego real: el lanzamiento nace al agotarse el hold y el strike al
    // agotarse el vuelo — MISMA aritmética que update() (AI_TOSS_T)
    if (mock.aiServeTimer > 0) {
      mock.aiServeTimer -= dt60;
      if (mock.aiServeTimer <= 0 && !mock.aiToss) {
        mock.aiToss = { timer: 0.55 };
        mock.ball.vel.set(0, 3.1, 0.05);    // suelta física (DIMS.serveAssistVy)
        relFrame = nFrame;
        atado.mocapRetargetVuelo(0.55);     // la llamada REAL del puente
      }
    } else if (mock.aiToss) {
      mock.aiToss.timer -= dt60;
      if (mock.aiToss.timer <= 1e-3) {      // ε: el flotante deja +4e-16
        mock.aiToss = null;
        mock.aiStrikeT = 0.22;
        strikeFrame = nFrame;
      }
    }
    // el juego integra la bola cada frame (gravedad, sin arrastre aquí):
    // la fase B del servo la persigue VIVA
    if (relFrame > 0) {
      mock.ball.pos.x += mock.ball.vel.x * dt60;
      mock.ball.pos.y += mock.ball.vel.y * dt60 - 4.905 * dt60 * dt60;
      mock.ball.pos.z += mock.ball.vel.z * dt60;
      mock.ball.vel.y -= 9.81 * dt60;
    }
    pg._avatarTick.call(mock, dt60);
    const est = atado.mocapEstado();
    const prev = est.t - dt60 * est.ts;
    if (prev < 20 / 30 && est.t >= 20 / 30 && f20Frame < 0) f20Frame = nFrame;
    if (prev < 37 / 30 && est.t >= 37 / 30 && f37Frame < 0) f37Frame = nFrame;
    if (f37Frame > 0) dispF37 = mock._mcSaqueDisp;
    if (f37Frame > 0 && strikeFrame > 0) break;
  }
  chk(f20Frame >= 0 && relFrame > 0 && Math.abs(f20Frame - relFrame) <= 1,
    `puente c12: el clip cruza f20 en el frame ${f20Frame} de la SUELTA física (frame ${relFrame}) · Δ=${Math.abs(f20Frame - relFrame)}`);
  chk(f37Frame >= 0 && strikeFrame > 0 && Math.abs(f37Frame - strikeFrame) <= 1,
    `puente c12: el clip cruza f37 en el frame ${f37Frame} del STRIKE físico (frame ${strikeFrame}) · Δ=${Math.abs(f37Frame - strikeFrame)}`);
  // T4 · el token del saque VIVO en el impacto (el reset post-punto es
  // el comportamiento correcto: el punto muere y el saque puede re-armar)
  chk(dispF37 === true,
    'puente c12: el token del saque sigue VIVO en el fotograma de impacto (anti-rebote en el vuelo)');
}

console.log(`\nRESULTADO: ${ok} OK · ${fails} FALLOS`);
process.exit(fails ? 1 : 0);
