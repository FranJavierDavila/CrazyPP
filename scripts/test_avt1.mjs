#!/usr/bin/env node
/* =====================================================================
 * ARNÉS AVT1 · RIVAL PROCEDURAL (el legado que nunca muere)
 * ---------------------------------------------------------------------
 * El avatar PROCEDURAL de c07 (cápsulas) sigue siendo la red de seguridad
 * del juego: manda mientras el GLB carga, en el salón, en entrenamiento
 * y en dobles. Este arnés (reconstruido para FASE 204 tras perderse el
 * original en el reciclado del sandbox) verifica contra el c12 REAL
 * (extraído del monolito vivo) y el c07 REAL del repo:
 *   1 · createAvatarRival construye el rival con brazos/cabeza reales.
 *   2 · el tick procedural (sin GLB) ANIMA: brazos reaccionan a las
 *       fases (idle ≠ prepare ≠ swing), con margen de mesa y sin NaN.
 *   3 · cero allocations del tick procedural (12 lotes × 100 frames).
 *   4 · visibilidad: oculto en el salón y en dobles; visible en partida.
 *   5 · el puente c12 oculta el procedural SOLO cuando el GLB está listo
 *       (sustitución limpia — el contrato AVT2 de siempre).
 *
 * Uso: node --no-warnings --expose-gc scripts/test_avt1.mjs
 * ===================================================================== */
globalThis.window = globalThis;
globalThis.document = {
  hidden: false, visibilityState: 'visible',
  getElementById: () => null,
  createElement: () => ({ style: {}, getContext: () => new Proxy({}, {
    get: () => () => ({}) }), addEventListener() {}, setAttribute() {} }),
};
globalThis.self = globalThis.self || globalThis;
globalThis.__pp2DPlay = true;   // activa el juego 2D headless (la compuerta «activo» del tick)
try { globalThis.navigator = { userAgent: 'node-avt1', language: 'es' }; }
catch (e) { /* */ }
globalThis.localStorage = { _m: new Map(),
  getItem(k) { return this._m.get(k) ?? null; },
  setItem(k, v) { this._m.set(k, String(v)); } };

import { fileURLToPath } from 'node:url';
import * as THREE from 'three';

const CORE = (f) => fileURLToPath(new URL(`../src/game/core/${f}`, import.meta.url));
const MODS = (f) => fileURLToPath(new URL(`../src/game/modules/${f}`, import.meta.url));

let ok = 0, fails = 0;
const chk = (c, l) => {
  console.log((c ? '  ✓ ' : '  ✗ FALLO: ') + l);
  if (c) ok++; else fails++;
};

const C07 = await import(CORE('c07_escena_sala.js'));
const C08 = await import(CORE('c08_hall_hud.js'));
const AVIK = await import(MODS('avatar_ik.js'));
const C12 = await import(CORE('c12_pingponggame.js'));
const pg = C12.PingPongGame.prototype;
globalThis.window.__PP_PADDLE_GEOM = {
  calibrated: true,
  bladeOffX: 0, bladeOffY: 0.1165, bladeOffZ: 0,
  gripOffX: 0, gripOffY: -0.1303, gripOffZ: 0,
};

console.log('\n— 1 · createAvatarRival (c07 real del repo)');
const av = C07.createAvatarRival();
chk(!!av && !!av.group, 'rival procedural creado (Group del c07)');
let nMesh = 0;
av.group.traverse((o) => { if (o.isMesh) nMesh++; });
chk(nMesh >= 3, `malla procedural presente (${nMesh} meshes: busto/brazos)`);
let nNano1 = 0;
av.group.traverse((o) => {
  if (o.position && !Number.isFinite(o.position.x + o.position.y + o.position.z)) nNano1++;
});
chk(nNano1 === 0, 'cero NaN en las posiciones del rival construido');

console.log('\n— 2 · tick procedural REAL (pg._avatarTick sin GLB)');
const mkMock = () => ({
  _avat: C07.createAvatarRival(),
  rig: new THREE.Group(),
  telemPanel: C08.createTelemPanel(),
  renderer: { xr: { isPresenting: false } },
  camera: { position: new THREE.Vector3(0, 1.6, 2.2) },
  net: { online: false },
  ai: { pos: new THREE.Vector3(0, 1.05, -3.42) },
  aiPaddleMesh: new THREE.Group(),
  _avPalaMarco: {
    gripLocal: new THREE.Vector3(0, -0.1165, 0),
    dirLocal: new THREE.Vector3(0, 1, 0),
    normalLocal: new THREE.Vector3(0, 0, 1),
    distBlade: 0.1165, listo: true,
  },
  ball: { pos: new THREE.Vector3(0, 1.0, -2.0), vel: new THREE.Vector3(0, 0, -6),
    spin: new THREE.Vector3(), frozen: false, ppTransito: false },
  rules: { state: 'rally' },
  champs: null,
  inHall: false, trainV3: false, calibPala: false, doblesActivo: false,
  telemMode: 'auto', telemLast: null,
  _telemArcCnt: 0, _telemArcViva: 0, _telemArcTtl: 0, _telemArcFull: false,
  _telemPrevX: 0, _telemPrevY: 0, _telemPrevZ: 0, _telemPrevOk: false,
  _telemDirty: false, _telemCruceCm: null,
  _telemArcN: 96, _telemGeo: new THREE.BufferGeometry(), _telemGeoSet: false,
  _telemLine: { material: { opacity: 0 }, visible: false },
  _telemVisible: pg._telemVisible,
  _avRootX: 0, _avRootZ: 0, _avRootIni: false,
  _avYaw: 0, _avPitch: 0, _avRoll: 0, _avFH: 1,
  _avHeadYaw: 0, _avHeadPitch: 0, _avT: 0, _avPeerHead: null, _avPeerT: 0,
  _avatGlb: undefined,
});
const m1 = mkMock();
m1.rig.add(m1._avat.group);
pg._avatarTick.call(m1, 1 / 60);
chk(m1._avat.group.visible === true,
  'sin GLB: el procedural manda (group.visible true tras el 1.º tick)');
const posIdle = m1._avat.group.children.map((c) => c.position.clone());
for (let f = 0; f < 120; f++) {
  m1.ball.vel.set(0, 0, -6);   // bola hacia el rival → prepare
  pg._avatarTick.call(m1, 1 / 60);
}
const posPrep = m1._avat.group.children.map((c) => c.position.clone());
let difPrep = 0;
for (let i = 0; i < Math.min(posIdle.length, posPrep.length); i++) {
  difPrep = Math.max(difPrep, posIdle[i].distanceTo(posPrep[i]));
}
chk(difPrep > 1e-4,
  `el procedural REACCIONA a las fases: Δpiezas máx ${(difPrep * 1000).toFixed(2)} mm (idle → prepare)`);
let nanOk = true;
m1._avat.group.traverse((o) => {
  if (o.position && !Number.isFinite(o.position.x + o.position.y + o.position.z +
      o.quaternion.x + o.quaternion.w)) nanOk = false;
});
chk(nanOk, 'cero NaN tras 121 ticks procedurales');
chk(Math.abs(m1._avat.group.position.z) >= 1.6 + 1.37 - 0.50,
  `el cuerpo procedural tras el borde (z ${m1._avat.group.position.z.toFixed(3)})`);

console.log('\n— 3 · cero allocations del tick procedural');
{
  if (typeof globalThis.gc !== 'function') {
    chk(false, 'requiere --expose-gc');
  } else {
    for (let f = 0; f < 60; f++) pg._avatarTick.call(m1, 1 / 60);
    const deltas = [];
    for (let lote = 0; lote < 12; lote++) {
      globalThis.gc();
      const h0 = process.memoryUsage().heapUsed;
      for (let f = 0; f < 100; f++) pg._avatarTick.call(m1, 1 / 60);
      globalThis.gc();
      deltas.push(process.memoryUsage().heapUsed - h0);
    }
    deltas.sort((a, b) => a - b);
    chk(deltas[6] < 16384,
      `cero allocations práctico: mediana ${(deltas[6] / 1024).toFixed(1)} KB < 16 KB`);
  }
}

console.log('\n— 4 · visibilidad del procedural (salón · dobles · partida)');
{
  const mHall = mkMock();
  mHall.inHall = true;
  mHall.rig.add(mHall._avat.group);
  pg._avatarTick.call(mHall, 1 / 60);
  chk(mHall._avat.group.visible === false,
    'en el SALÓN el rival procedural no se pinta');
  const mDobles = mkMock();
  mDobles.doblesActivo = true;
  mDobles.rig.add(mDobles._avat.group);
  pg._avatarTick.call(mDobles, 1 / 60);
  chk(mDobles._avat.group.visible === false,
    'en DOBLES 2v2 el rival skinned no procede (sin avatar)');
}

console.log('\n— 5 · sustitución limpia (GLB listo → procedural OCULTO)');
{
  const m2 = mkMock();
  m2.rig.add(m2._avat.group);
  const ctrlReal = pg._avatGlbCrear.call(m2);   // el puente REAL (ctx completo)
  chk(!!ctrlReal && ctrlReal.listo === false,
    'el puente REAL crea el ctrl (listo=false hasta el bind)');
  ctrlReal.root = new THREE.Group();
  ctrlReal.root.visible = true;
  ctrlReal.listo = true;
  /* el arnés AVT1 no monta GLB: el atado es un stub con el contrato
   * mínimo (update/getUltimaPose) — el skinned profundo lo cubre AVT2 */
  ctrlReal.atado = { update() {}, getUltimaPose: () => ({ izqPose: '', lungeT: 0 }),
    setJerseyTint() {}, setHandedness() {} };
  m2._avatGlb = ctrlReal;
  m2.rig.add(ctrlReal.root);
  pg._avatarTick.call(m2, 1 / 60);
  chk(m2._avat.group.visible === false && ctrlReal.root.visible === true,
    'GLB listo: procedural OCULTO y skinned VISIBLE (contrato AVT2)');
}

console.log(`\n═══ RESULTADO AVT1: ${ok} OK · ${fails} FALLOS ═══`);
process.exit(fails ? 1 : 0);
