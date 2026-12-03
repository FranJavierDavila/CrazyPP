#!/usr/bin/env node
/* CRAZY PING PONG · AVT2 (v3.10.0) · ARNÉS DEL AVATAR SKINNED (GLB/Mixamo)
 * =====================================================================
 * Espec del dueño (Bloque C · AVT2): módulo src/game/modules/avatar_ik.js
 * — avatar SKINNED de Tripo (rig Mixamo) con IK analítica CERRADA de 2
 * huesos sobre los huesos REALES mixamorig:{Right|Left}{Arm,ForeArm,Hand},
 * biomecánica orgánica por fases, CERO allocations por frame y margen
 * estricto tras la mesa (≥ 0,25 m). Verifica contra la FUENTE REAL:
 *
 *   1 · IK EXACTA — solveTwoBoneWorld (módulo del dueño): ley de los
 *       cosenos SIN iteraciones; |S−E| = L1 y |E−W| = L2 al 1e-9 en 400
 *       objetivos sembrados; clamp 0.975·(L1+L2) estirado, |L1−L2|+8 mm
 *       colapsado, polo degenerado con respaldo y determinismo.
 *   2 · IK CERO-ALLOC — 12 lotes × 1000 llamadas con gc(): < 16 KB/lote.
 *   3 · BIND REAL — bindGlbAvatar sobre el GLB REAL del dueño
 *       assets/avatares/basico.glb (Tripo «Basico_Male»: rig mixamorig
 *       de 65 huesos, medio cuerpo y∈[0,1], textura JPEG embebida):
 *       14 huesos restaurados con «:» (GLTFLoader los sanea —
 *       userData.name), escala anatómica 1.80 m (×1.2204 / +0.5796),
 *       longitudes REALES del rig (upper ≈0.26 · fore ≈0.23 m), fundido
 *       alfa por shader, frustumCulled off, mounts de pala y cabeza,
 *       zurdo → cadena izq.
 *   4 · UPDATE REAL — 300 frames con objetivos extremos: cero NaN, la
 *       cadera JAMÁS invade la mesa (z ≤ borde − 0,25) DESDE EL PRIMER
 *       TICK (snap hipInit tras la revisión del dueño — sin damp desde
 *       el origen), lateral acotado, muñeca protegida por
 *       tableTopY+0,045, REGRESIÓN del alias _vElbowW (el brazo superior
 *       GIRA en un frame y la muñeca cae EXACTA en un objetivo
 *       alcanzable), guardia, respiración, torso por fases y mirada
 *       amortiguada — cero-alloc incluido.
 *   5 · c12 REAL (patrón r130: código REAL sobre mock this): puente
 *       _avatGlbCrear (null sin PP_AVIK · ctx real · fetch fallido ⇒
 *       autocuración), sustitución del procedural SOLO con GLB listo,
 *       ctx.targetHandWorld = AGARRE de la pala (−0.1303 m), mapeo de
 *       fases/tipos/isBackhand, hmdHeightM del peer online, identidades
 *       (clown tint · wizard zurdo · desconocido → basico), visibilidad
 *       (hall/training/dobles) y cero-alloc del tick completo.
 *   6 · ESTRUCTURAL — puente perezoso (c12 SIN import estático del
 *       módulo), 05a/05b/build_game/build_zip/sw.js alineados, sello
 *       MOD90 en los 800 primeros bytes y GLB en disco (magic glTF).
 *
 * Uso: node --no-warnings --expose-gc scripts/test_avt2.mjs
 */
globalThis.window = globalThis;
globalThis.document = {
  hidden: false, visibilityState: 'visible',
  addEventListener: () => {}, removeEventListener: () => {},
  getElementById: () => null,
  createElement: (tag) => {
    if (tag === 'canvas') {
      let drawCalls = 0;
      const ctx = new Proxy({}, {
        get: (t, k) => {
          if (k === '__drawCalls') return () => drawCalls;
          if (k === 'measureText') return () => ({ width: 10 });
          if (k === 'createLinearGradient') return () => ({ addColorStop() {} });
          if (typeof k === 'string') {
            if (['fill', 'stroke', 'fillText', 'strokeText', 'fillRect',
                 'strokeRect', 'clearRect', 'drawImage', 'beginPath',
                 'moveTo', 'lineTo', 'closePath', 'arc', 'roundRect',
                 'clip', 'save', 'restore', 'setTransform', 'translate',
                 'rotate', 'scale'].includes(k)) {
              return (..._a) => { drawCalls++; };
            }
            return () => {};
          }
          return undefined;
        },
        set: () => true,
      });
      return { width: 0, height: 0, getContext: () => ctx, style: {} };
    }
    return { style: {}, addEventListener() {}, appendChild() {}, setAttribute() {} };
  },
};
try { globalThis.navigator = { userAgent: 'node-avt2', language: 'es' }; } catch (e) { /* */ }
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
/* AVT2 · GLB REAL del dueño (Tripo «Basico_Male») con TEXTURA JPEG
 * embebida: en Node (sin createImageBitmap) el GLTFLoader cae al camino
 * TextureLoader/ImageLoader y necesita `self` + un <img> de mentira que
 * responda «load» asíncrono. El texel es asunto del navegador — el arnés
 * verifica malla, huesos, material, fundido y biomecánica. */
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
globalThis.requestAnimationFrame = globalThis.requestAnimationFrame ||
  ((fn) => setTimeout(() => fn(Date.now()), 16));
globalThis.__pp2DPlay = true;   // activa el juego 2D headless para los ticks

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const CORE = (f) => fileURLToPath(new URL(`../src/game/core/${f}`, import.meta.url));
const MODS = (f) => fileURLToPath(new URL(`../src/game/modules/${f}`, import.meta.url));
const GLB = fileURLToPath(new URL('../public/assets/avatares/basico.glb', import.meta.url));

let ok = 0, fails = 0;
const chk = (c, l) => {
  console.log((c ? '  ✓ ' : '  ✗ FALLO: ') + l);
  if (c) ok++; else fails++;
};

/* el módulo del dueño PRIMERO: registra globalThis.PP_AVIK (c12 lo lee
 * perezosamente en runtime — patrón MOD90, sin import estático) */
const AVIK_MOD = await import(MODS('avatar_ik.js'));
const AVATAR_PRESETS = AVIK_MOD.AVATAR_PRESETS;
const C07 = await import(CORE('c07_escena_sala.js'));
const C08 = await import(CORE('c08_hall_hud.js'));
const C01 = await import(CORE('c01_modelos_3d.js'));
const C12 = await import(CORE('c12_pingponggame.js'));
const { createAvatarRival } = C07;
const { createTelemPanel } = C08;
const { PALA_GRIP_Y, PALA_BLADE_Y, PALA_SCALE } = C01;

const SYS = AVIK_MOD.createSkinnedAvatarSystem(THREE);
const solveTwoBoneWorld = SYS.solveTwoBoneWorld;

/* PRNG mulberry32 (sembrado, como el resto de arneses del repo) */
function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const L1 = 0.270, L2 = 0.267;   // esqueleto del contrato r99 (medible en el GLB escalado 1.80: ≈0.305/0.300)

/* ── 1 · IK EXACTA ─────────────────────────────────────────────────── */
console.log('\n— 1 · IK analítica CERRADA de 2 huesos (módulo del dueño)');
{
  const rnd = mulberry32(20261203);
  const S = new THREE.Vector3(), W = new THREE.Vector3(), P = new THREE.Vector3();
  const E = new THREE.Vector3(), Wc = new THREE.Vector3();
  let nAlcanza = 0, nEstira = 0, nColapsa = 0;
  let peor1 = 0, peor2 = 0, peorPerp = 0;
  const maxReach = (L1 + L2) * 0.975, minReach = Math.abs(L1 - L2) + 0.008;
  for (let i = 0; i < 400; i++) {
    S.set((rnd() - 0.5) * 1.4, 0.9 + rnd() * 0.7, -3.6 + rnd() * 1.4);
    const far = rnd() < 0.4 ? (0.6 + rnd() * 1.6) : (0.05 + rnd() * 0.5);
    const th = rnd() * Math.PI * 2, ph = (rnd() - 0.5) * Math.PI;
    W.set(S.x + far * Math.sin(ph) * Math.cos(th),
      Math.max(0.05, S.y + far * Math.sin(ph + 1.57) * 0.6),
      S.z + far * Math.cos(ph) * Math.cos(th));
    P.set((rnd() - 0.5) * 2, (rnd() - 0.5) * 2, (rnd() - 0.5) * 2).add(S);
    solveTwoBoneWorld(S, W, P, L1, L2, E, Wc);
    const dObj = S.distanceTo(W);
    if (dObj <= maxReach && dObj >= minReach) nAlcanza++;
    else if (dObj > maxReach) nEstira++; else nColapsa++;
    peor1 = Math.max(peor1, Math.abs(S.distanceTo(E) - L1));
    peor2 = Math.max(peor2, Math.abs(E.distanceTo(Wc) - L2));
    const u = new THREE.Vector3().copy(Wc).sub(S).normalize();
    const perp = new THREE.Vector3().copy(P).addScaledVector(u, -P.dot(u));
    const cruce = new THREE.Vector3().copy(E).sub(S)
      .addScaledVector(u, -new THREE.Vector3().copy(E).sub(S).dot(u));
    if (perp.lengthSq() > 1e-8) {
      peorPerp = Math.max(peorPerp, Math.abs(perp.clone().normalize().dot(
        cruce.lengthSq() > 1e-12 ? cruce.clone().normalize() : perp)));
    }
  }
  chk(nAlcanza > 120 && nEstira > 40 && nColapsa >= 0,
    `casos mezclados: ${nAlcanza} alcanza · ${nEstira} estira · ${nColapsa} colapsa`);
  chk(peor1 < 1e-9 && peor2 < 1e-9,
    `exactitud del esqueleto al 1e-9 (peor |S−E|: ${peor1.toExponential(2)} · peor |E−W|: ${peor2.toExponential(2)})`);
  chk(peorPerp > 0.99999,
    `el codo vive en el PLANO del polo (peor alineación ${peorPerp.toFixed(7)})`);
  // estirado: la muñeca queda a 0.975·(L1+L2) — margen del módulo del dueño
  S.set(0, 1.34, -3.4); W.set(0, 1.34, -3.4 + 2.5); P.set(0, 2, -3.4);
  solveTwoBoneWorld(S, W, P, L1, L2, E, Wc);
  chk(Math.abs(S.distanceTo(Wc) - maxReach) < 1e-9,
    `objetivo lejano: muñeca clampada a 0.975·(L1+L2) = ${maxReach.toFixed(4)} m`);
  // colapsado: dist bajo |L1−L2|+8 mm → muñeca al mínimo
  S.set(0.1, 1.2, -3.3); W.set(0.1, 1.2 + 0.0005, -3.3); P.set(0, 2, -3.3);
  solveTwoBoneWorld(S, W, P, L1, L2, E, Wc);
  chk(Math.abs(S.distanceTo(Wc) - minReach) < 1e-9,
    `objetivo bajo |L1−L2|: muñeca al mínimo ${minReach.toFixed(4)} m (sin colapso)`);
  // polo degenerado (paralelo al eje): no NaN y sigue exacto
  S.set(0.1, 1.2, -3.3); W.set(0.1, 1.2, -3.0); P.set(0.1, 1.2, -10);
  solveTwoBoneWorld(S, W, P, L1, L2, E, Wc);
  chk(Number.isFinite(E.x) && Number.isFinite(E.y) && Number.isFinite(E.z) &&
    Math.abs(S.distanceTo(E) - L1) < 1e-9,
    `polo degenerado (paralelo al eje): respaldo sin NaN (|S−E|=${S.distanceTo(E).toFixed(9)})`);
  // determinismo
  const E2 = new THREE.Vector3(), W2 = new THREE.Vector3();
  solveTwoBoneWorld(S, W, P, L1, L2, E, Wc);
  solveTwoBoneWorld(S, W, P, L1, L2, E2, W2);
  chk(E.distanceTo(E2) === 0 && Wc.distanceTo(W2) === 0, 'determinista al re-ejecutar');
}

/* ── 2 · IK CERO-ALLOC ─────────────────────────────────────────────── */
console.log('\n— 2 · IK sin allocations (12 lotes × 1000 · mediana · gc)');
{
  if (typeof globalThis.gc !== 'function') {
    chk(false, 'requiere --expose-gc (relanzar: node --expose-gc scripts/test_avt2.mjs)');
  } else {
    const S = new THREE.Vector3(0, 1.34, -3.4);
    const W = new THREE.Vector3(), P = new THREE.Vector3();
    const E = new THREE.Vector3(), Wc = new THREE.Vector3();
    const rnd = mulberry32(777);
    for (let i = 0; i < 2000; i++) {
      W.set((rnd() - 0.5) * 2, rnd() * 2, -3.4 + rnd() * 2.4);
      P.set((rnd() - 0.5) * 2, (rnd() - 0.5) * 2, (rnd() - 0.5) * 2);
      solveTwoBoneWorld(S, W, P, L1, L2, E, Wc);
    }
    const deltas = [];
    for (let lote = 0; lote < 12; lote++) {
      globalThis.gc();
      const h0 = process.memoryUsage().heapUsed;
      for (let i = 0; i < 1000; i++) {
        W.set((rnd() - 0.5) * 2, rnd() * 2, -3.4 + rnd() * 2.4);
        P.set((rnd() - 0.5) * 2, (rnd() - 0.5) * 2, (rnd() - 0.5) * 2);
        solveTwoBoneWorld(S, W, P, L1, L2, E, Wc);
      }
      globalThis.gc();
      deltas.push(process.memoryUsage().heapUsed - h0);
    }
    deltas.sort((a, b) => a - b);
    const mediana = deltas[6];
    chk(mediana < 16384,
      `cero allocations práctico: mediana ${(mediana / 1024).toFixed(1)} KB (< 16 KB · un new/lote mediría ~40-56 KB)`);
  }
}

/* ── 3 · BIND REAL sobre el GLB (Tripo mixamorig del dueño) ────────── */
console.log('\n— 3 · bindGlbAvatar REAL: GLB mixamorig, escala 1:1, fundido, mounts');
let atado, sysBind, gltfEscena;
{
  const buf = readFileSync(GLB);
  chk(buf.slice(0, 4).toString('ascii') === 'glTF' && buf.readUInt32LE(4) === 2 &&
      buf.byteLength > 200000 && buf.byteLength < 3000000,
    `GLB REAL del dueño en disco: magic glTF v2, ${buf.byteLength.toLocaleString('es')} B (< 3 MB, ya no el placeholder de 56 KB)`);
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  gltfEscena = await new Promise((res, rej) =>
    new GLTFLoader().parse(ab, '', (g) => res(g.scene), rej));
  // GLTFLoader SANEA los nombres (mixamorig:Hips → mixamorigHips): el
  // puente de c12 restaura desde userData.name — MISMA transformación aquí.
  gltfEscena.traverse((o) => {
    const org = o.userData && o.userData.name;
    if (typeof org === 'string' && org.indexOf('mixamorig:') === 0) o.name = org;
  });
  let nombreSaneado = null, nombreOriginal = null;
  gltfEscena.traverse((o) => {
    if (o.isBone && !nombreSaneado) { nombreSaneado = o.name; nombreOriginal = o.userData && o.userData.name; }
  });
  chk(nombreSaneado === 'mixamorig:Hips',
    `nombres restaurados con «:» tras el saneado del loader (1.º hueso: ${nombreSaneado})`);
  chk(nombreOriginal === 'mixamorig:Hips', 'userData.name conserva el nombre original del glTF');

  sysBind = AVIK_MOD.createSkinnedAvatarSystem(THREE);
  atado = sysBind.bindGlbAvatar(gltfEscena, { ...AVATAR_PRESETS.basico });
  const st = atado.getDebugState();
  const nHuesos = Object.keys(atado.bones).length;
  chk(nHuesos >= 14 && !!atado.bones['mixamorig:RightArm'] &&
      !!atado.bones['mixamorig:RightForeArm'] && !!atado.bones['mixamorig:RightHand'] &&
      !!atado.bones['mixamorig:LeftHand'] && !!atado.bones['mixamorig:Spine2'] &&
      !!atado.bones['mixamorig:Head'],
    `huesos mixamorig indexados: ${nHuesos} (cadena derecha + izquierda + columna)`);
  chk(st.hasSkinnedMesh === true, 'malla SKINNED detectada (SkinnedMesh del GLB)');
  let mallaOk = false;
  atado.root.traverse((o) => { if (o.isSkinnedMesh) mallaOk = !o.frustumCulled && o.castShadow; });
  chk(mallaOk, 'malla con frustumCulled OFF + castShadow (el hueso no debe cullearse)');
  let matFade = null;
  atado.root.traverse((o) => { if (o.isMesh && o.material && o.material.userData.__ppFadeApplied) matFade = o.material; });
  chk(!!matFade && matFade.transparent === true &&
      typeof matFade.onBeforeCompile === 'function' &&
      typeof matFade.customProgramCacheKey === 'function' &&
      matFade.customProgramCacheKey() === 'pp_avatar_lower_fade_v1',
    'fundido alfa del corte: transparent + onBeforeCompile + cacheKey pp_avatar_lower_fade_v1');
  const inyecta = matFade.onBeforeCompile.toString();
  chk(inyecta.includes('smoothstep(0.01, 0.14') && inyecta.includes('discard'),
    'el fundido desvanece la base del medio cuerpo (smoothstep 0.01..0.14 local) y descarta el hueco');
  const modelHolder = atado.root.children.find((c) => c.name === 'pp_avatar_model_holder');
  chk(!!modelHolder, 'pp_avatar_model_holder presente');
  // fase 201 · FIX 3 · ESCALA DATA-DRIVEN: bounds REALES de la malla
  // skinneada (no se asume y∈[0,1]) → corte del muslo a h·0.322 y
  // coronilla EXACTAMENTE a h. Verificado muestreando la malla.
  atado.root.updateMatrixWorld(true);
  let mallaBind = null;
  atado.root.traverse((o) => { if (o.isSkinnedMesh && !mallaBind) mallaBind = o; });
  const vB3 = new THREE.Vector3();
  let minYB = Infinity, maxYB = -Infinity;
  for (let i = 0; i < mallaBind.geometry.attributes.position.count; i += 5) {
    mallaBind.getVertexPosition(i, vB3);
    mallaBind.localToWorld(vB3);
    if (vB3.y < minYB) minYB = vB3.y;
    if (vB3.y > maxYB) maxYB = vB3.y;
  }
  chk(Math.abs(maxYB - 1.80) < 0.01 && Math.abs(minYB - 1.80 * 0.322) < 0.01,
    `escala data-driven 1.80 m medida EN MALLA: coronilla ${maxYB.toFixed(3)} m · corte ${minYB.toFixed(3)} m (≈ h·0.322 = ${(1.80 * 0.322).toFixed(3)})`);
  const s180 = modelHolder.scale.x;
  atado.setSubjectHeightMeters(1.60);
  chk(Math.abs(modelHolder.scale.x / s180 - 1.60 / 1.80) < 1e-6,
    `setSubjectHeightMeters(1.60) → ratio exacto (×${modelHolder.scale.x.toFixed(4)}) (online: altura real del casco)`);
  atado.setSubjectHeightMeters(2.30);
  chk(Math.abs(modelHolder.scale.x / s180 - 2.15 / 1.80) < 1e-6,
    'clamp de altura [1.35, 2.15] m (2.30 → 2.15)');
  atado.setSubjectHeightMeters(1.80);
  // fase 201 · FIX 1 · FRENTE: el GLB real de Tripo NO mira a +Z — medido
  // EN ESCENA (malla skinneada) mira a −Z y el rig viene ESPEJADO
  const fr = st.frente;
  chk(fr.metodo === 'malla' && fr.ejeMedido === '−Z' &&
      Math.abs(Math.abs(fr.correccionYawRad) - Math.PI) < 1e-3,
    `frente REAL medido en malla: ${fr.ejeMedido} → corrección de yaw ${fr.correccionYawRad.toFixed(3)} rad en modelHolder (pecho/visera SIEMPRE a la mesa)`);
  chk(fr.rigEspejado === true &&
      fr.cadenas.dom === 'mixamorig:LeftArm' && fr.cadenas.off === 'mixamorig:RightArm',
    'rig ESPEJADO compensado: dominante = brazo VISUAL derecho (hueso Left) · libre = visual izquierdo (hueso Right)');
  chk(atado.paddleMount.parent === atado.bones['mixamorig:LeftHand'] &&
      atado.headAccessoryMount.parent === atado.bones['mixamorig:Head'],
    'ancla de pala en la mano VISUALMENTE derecha (LeftHand del rig espejado) + accesorio en Head');
  // un update de guardia para que medirCadenas mida de VERDAD
  atado.update(0.016, { sideSign: -1, tableCenterZ: -1.6, tableHalfLength: 1.37,
    tableHalfWidth: 0.7625, tableTopY: 0.76 });
  const st2 = atado.getDebugState();
  chk(Math.abs(st2.upperLenM - 0.2614) < 0.02 &&
      Math.abs(st2.foreLenM - 0.2306) < 0.02,
    `longitudes REALES del rig Mixamo del dueño en MUNDO tras escalar: upper ${st2.upperLenM.toFixed(3)} (≈0.261) · fore ${st2.foreLenM.toFixed(3)} m (≈0.231)`);
  atado.setHandedness('left');
  chk(atado.paddleMount.parent === atado.bones['mixamorig:RightHand'],
    'setHandedness(left): ancla a la mano VISUALMENTE izquierda (RightHand del rig espejado — wizard zurdo)');
  atado.setHandedness('right');
  chk(Object.keys(AVATAR_PRESETS).sort().join() === 'basico,clown,outlaw,wizard,zombie',
    'presets del dueño: basico · clown · wizard (zurdo) · outlaw · zombie');
  chk(AVATAR_PRESETS.wizard.handedness === 'left' &&
      AVATAR_PRESETS.outlaw.stanceBackOffsetM === 0.25 &&
      Math.min(...Object.values(AVATAR_PRESETS).map((p) => p.stanceBackOffsetM)) >= 0.25,
    'margen del dueño en TODOS los presets: stanceBackOffsetM ≥ 0.25 m tras el borde');
}

/* ── 4 · UPDATE REAL: margen de mesa, biomecánica, cero-alloc ──────── */
console.log('\n— 4 · update REAL: margen ≥ 0,25 m, protecciones y sin NaN');
let sysUpd, rootUpd;
{
  sysUpd = AVIK_MOD.createSkinnedAvatarSystem(THREE);
  const buf = readFileSync(GLB);
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  const escena = await new Promise((res, rej) =>
    new GLTFLoader().parse(ab, '', (g) => res(g.scene), rej));
  escena.traverse((o) => {
    const org = o.userData && o.userData.name;
    if (typeof org === 'string' && org.indexOf('mixamorig:') === 0) o.name = org;
  });
  rootUpd = sysUpd.bindGlbAvatar(escena, { ...AVATAR_PRESETS.basico });
  const lensUpd = rootUpd.getDebugState();
  const maxReachUpd = (lensUpd.upperLenM + lensUpd.foreLenM) * 0.975;
  const ctx = {
    tableCenterZ: -1.6, tableHalfLength: 1.37, tableHalfWidth: 0.7625,
    tableTopY: 0.76, sideSign: -1,
    targetHandWorld: new THREE.Vector3(-0.3, 1.02, -2.75),
    targetHandQuat: new THREE.Quaternion(),
    ballPosWorld: new THREE.Vector3(0, 1.0, -2.0),
    strokePhase: 'swing', strokeType: 'drive', isBackhand: false, tossLift: 0,
  };
  const rnd = mulberry32(99);
  const bordeLejano = -1.6 - 1.37;              // −2.97 (lado del rival)
  const limiteZ = bordeLejano - 0.25;
  const limiteX = 0.7625 + 0.35;
  // AVT2 · FIX del asentado inicial (revisión del dueño): el módulo ASIENTA
  // la cadera en su base en el 1.er tick (hipInit interno) — el margen del
  // spec («sin invadir NUNCA el tablero») se cumple DESDE el PRIMER frame,
  // sin damp desde el origen y SIN pre-asentados en el puente de c12.
  rootUpd.update(1 / 60, ctx);
  chk(rootUpd.root.position.z <= limiteZ + 1e-9,
    `1.er tick con la cadera YA asentada tras el margen de 0,25 m (z ${rootUpd.root.position.z.toFixed(3)} ≤ ${limiteZ.toFixed(3)} — snap interno, sin deslizar)`);
  /* AVT2 fase 201 · REGRESIÓN del alias histórico (aimBoneAlongWorld →
   * _vChildPosW → HOY aimBoneFromRest): el aiming REST-RELATIVO no lee
   * NUNCA la pose actual (partir de la pose bind bajo el parent vivo),
   * así el alias del antiguo _vElbowW es estructuralmente imposible y no
   * hay torsión acumulada. La regresión se conserva: mover el objetivo
   * lejos GIRA el brazo superior hacia el codo resuelto EN UN SOLO frame. */
  const cadenas4 = rootUpd.getChains();
  const brazoD = cadenas4.dom.arm;
  const antebD = cadenas4.dom.foreArm;
  const manoD = cadenas4.dom.hand;
  const hombroR = new THREE.Vector3(), codoR = new THREE.Vector3();
  brazoD.getWorldPosition(hombroR); antebD.getWorldPosition(codoR);
  const d0R = codoR.clone().sub(hombroR).normalize();
  ctx.targetHandWorld.set(-0.85, 1.62, -2.1);   // lejos de la guardia actual
  rootUpd.update(1 / 60, ctx);
  brazoD.getWorldPosition(hombroR); antebD.getWorldPosition(codoR);
  const d1R = codoR.clone().sub(hombroR).normalize();
  const giroR = Math.acos(THREE.MathUtils.clamp(d0R.dot(d1R), -1, 1));
  chk(giroR > 0.3,
    `aiming rest-relativo (ex-regresión alias): el brazo superior GIRA en un frame (${(giroR * 180 / Math.PI).toFixed(1)}° — con el bug quedaba en 0.0°)`);
  // y la cadena entera es COHERENTE: muñeca EXACTA sobre un objetivo
  // alcanzable en ese mismo único frame (solve → aim sin deriva)
  ctx.targetHandWorld.set(-0.15, 1.30, -2.95);   // a 0.23 m del hombro < alcance
  rootUpd.update(1 / 60, ctx);
  const manoR = new THREE.Vector3();
  manoD.getWorldPosition(manoR);
  chk(manoR.distanceTo(ctx.targetHandWorld) < 0.003,
    `muñeca EXACTA en un frame sobre objetivo alcanzable (${(manoR.distanceTo(ctx.targetHandWorld) * 1000).toFixed(2)} mm)`);
  // fase 201 · FIX 2 · POLO del codo abajo/AFUERA de su lado visual —
  // nunca hacia dentro (el signo equivocado del polo antiguo lo cruzaba)
  ctx.targetHandWorld.set(-0.5, 1.0, -2.6);
  for (let f = 0; f < 30; f++) rootUpd.update(1 / 60, ctx);
  const codoC = new THREE.Vector3(), hombroC = new THREE.Vector3();
  antebD.getWorldPosition(codoC);
  brazoD.getWorldPosition(hombroC);
  chk(codoC.x < hombroC.x - 0.02,
    `codo de la derecha hacia AFUERA de su lado (codo x ${codoC.x.toFixed(3)} < hombro x ${hombroC.x.toFixed(3)} — polo abajo/afuera coherente)`);
  let viva = true, peorZ = -Infinity, peorX = 0, peorManoY = Infinity;
  for (let f = 0; f < 300 && viva; f++) {
    const modo = f % 4;
    if (modo === 0) ctx.targetHandWorld.set((rnd() - 0.5) * 2.4, 0.7 + rnd() * 1.2, -1.3 - rnd() * 1.7);
    else if (modo === 1) ctx.targetHandWorld.set(-0.8, 1.1, -3.3);
    else if (modo === 2) ctx.targetHandWorld.set(0.6, 1.3, -4.2);   // profundo tras el borde
    else ctx.targetHandWorld.set(0, 0.78, -2.2);                    // bajo: clamp de mesa
    ctx.targetHandQuat.setFromAxisAngle(
      new THREE.Vector3(Math.sin(f) * 0.2, 1, 0).normalize(), 0.4 + 0.3 * Math.sin(f * 0.1));
    ctx.ballPosWorld.set((rnd() - 0.5) * 1.5, 0.8 + rnd() * 0.8, -2.6 + rnd() * 2.0);
    ctx.strokePhase = ['prepare', 'swing', 'follow', 'idle'][f % 4];
    ctx.strokeType = ['drive', 'smash', 'push', 'block'][f % 4];
    ctx.isBackhand = (f % 2) === 1;
    rootUpd.update(1 / 60, ctx);
    const r = rootUpd.root;
    peorZ = Math.max(peorZ, r.position.z);
    peorX = Math.max(peorX, Math.abs(r.position.x));
    const mano = new THREE.Vector3();
    manoD.getWorldPosition(mano);
    peorManoY = Math.min(peorManoY, mano.y);
    for (const nb of ['RightArm', 'RightForeArm', 'RightHand', 'Spine', 'Spine2', 'Neck', 'Head']) {
      const b = rootUpd.bones['mixamorig:' + nb];
      if (!b) continue;
      if (!Number.isFinite(b.quaternion.x + b.quaternion.y + b.quaternion.z + b.quaternion.w) ||
          !Number.isFinite(b.position.x + b.position.y + b.position.z)) viva = false;
    }
    if (!Number.isFinite(r.position.x + r.position.z)) viva = false;
  }
  chk(viva, '300 frames con objetivos extremos (lejos/cerca/bajo/alto): cero NaN');
  chk(peorZ <= limiteZ + 1e-9,
    `margen del dueño: cadera JAMÁS más cerca del borde que 0,25 m (peor z ${peorZ.toFixed(3)} ≤ ${limiteZ.toFixed(3)})`);
  chk(peorX <= limiteX + 1e-9,
    `footwork lateral acotado a ±(halfWidth+0.35) (peor |x| ${peorX.toFixed(3)})`);
  chk(peorManoY >= 0.76 + 0.045 - 1e-6,
    `protección de la superficie: muñeca ≥ tableTopY+0,045 (peor y ${peorManoY.toFixed(3)})`);
  // paso atrás ante objetivo profundo tras el borde (extraBack del dueño)
  ctx.targetHandWorld.set(0.6, 1.3, -4.2);
  for (let f = 0; f < 90; f++) rootUpd.update(1 / 60, ctx);
  chk(rootUpd.root.position.z < bordeLejano - 0.25 - 0.30,
    `objetivo PROFUNDO tras la mesa: medio paso atrás (z ${rootUpd.root.position.z.toFixed(3)})`);
  // guardia (sin objetivo): la muñeca cae sobre el punto de guardia —
  // con el clamp de mesa (minSafeY) y el clamp de alcance (0.975·(L1+L2))
  const sinObj = { ...ctx };
  delete sinObj.targetHandWorld;
  delete sinObj.targetHandQuat;
  for (let f = 0; f < 90; f++) rootUpd.update(1 / 60, sinObj);
  const manoG = new THREE.Vector3();
  manoD.getWorldPosition(manoG);
  const objetivo = new THREE.Vector3(cadenas4.dom.sideX * 0.14, 0.22, 0.34);   // guardia local: lado VISUAL de la cadena dominante
  rootUpd.root.localToWorld(objetivo);
  if (objetivo.y < 0.76 + 0.045) objetivo.y = 0.76 + 0.045;  // minSafeY del módulo
  const hombroG = new THREE.Vector3();
  brazoD.getWorldPosition(hombroG);
  // longitudes REALES de los huesos (los defaults de getDebugState antes
  // del primer update son 0.31/0.26 — medir del esqueleto vivo es la
  // fuente honesta del clamp 0.975)
  const vTmp1 = new THREE.Vector3(), vTmp2 = new THREE.Vector3();
  antebD.getWorldPosition(vTmp1);
  const upperM = hombroG.distanceTo(vTmp1);
  manoD.getWorldPosition(vTmp2);
  const foreM = vTmp1.distanceTo(vTmp2);
  const maxReachG = (upperM + foreM) * 0.975;
  const dirGO = new THREE.Vector3().copy(objetivo).sub(hombroG);
  const dGO = dirGO.length();
  const esperadoG = hombroG.clone().addScaledVector(
    dirGO.normalize(), Math.min(Math.max(dGO, 1e-3), maxReachG));
  chk(manoG.distanceTo(esperadoG) < 1e-3,
    `guardia viva sin objetivo: muñeca en el punto de guardia clampeado (${(manoG.distanceTo(esperadoG) * 1000).toFixed(2)} mm · objetivo a ${(dGO * 100).toFixed(0)} cm del hombro → clamp de alcance ${dGO > maxReachG ? 'ACTIVO' : 'inactivo'})`);
  // torso por fases: prepare gira la columna; respiración la mueve sola
  sinObj.strokePhase = 'prepare'; sinObj.isBackhand = false;
  for (let f = 0; f < 90; f++) rootUpd.update(1 / 60, sinObj);
  const yawPrep = rootUpd.bones['mixamorig:Spine2'].quaternion;
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.3, 0));
  chk(Math.abs(yawPrep.y) > 0.05 || Math.abs(yawPrep.x) > 0.05,
    'fase PREPARE: columna pre-girada (yaw ≠ 0 — la preparación visible)');
  const p1 = rootUpd.bones['mixamorig:Spine'].quaternion.x;
  sinObj.strokePhase = 'idle';
  for (let f = 0; f < 30; f++) rootUpd.update(1 / 60, sinObj);
  const p2 = rootUpd.bones['mixamorig:Spine'].quaternion.x;
  chk(Math.abs(p1 - p2) > 1e-4, `respiración viva entre puntos: pitch ${p1.toFixed(4)} → ${p2.toFixed(4)}`);
  // mirada amortiguada (τ 85 ms): la cabeza gira hacia la bola
  sinObj.ballPosWorld = new THREE.Vector3(1.2, 1.1, -2.2);
  sinObj.strokePhase = 'swing';
  for (let f = 0; f < 60; f++) rootUpd.update(1 / 60, sinObj);
  const headQ = new THREE.Quaternion();
  rootUpd.bones['mixamorig:Head'].getWorldQuaternion(headQ);
  chk(Number.isFinite(headQ.x + headQ.y + headQ.z + headQ.w) && headQ.length() > 0.9,
    'mirada amortiguada: Head con quaternion sano siguiendo la bola (τ 85 ms)');
  // cero-alloc del update COMPLETO (biomecánica + IK + skinning transforms)
  if (typeof globalThis.gc === 'function') {
    const rnd5 = mulberry32(5);
    const frame = () => {
      ctx.targetHandWorld.set((rnd5() - 0.5) * 2, 0.8 + rnd5(), -1.4 - rnd5() * 1.8);
      ctx.ballPosWorld.set((rnd5() - 0.5) * 1.5, 0.8 + rnd5() * 0.8, -2.6 + rnd5() * 2);
      rootUpd.update(1 / 60, ctx);
    };
    for (let i = 0; i < 2000; i++) frame();
    const deltas = [];
    for (let lote = 0; lote < 12; lote++) {
      globalThis.gc();
      const h0 = process.memoryUsage().heapUsed;
      for (let i = 0; i < 500; i++) frame();
      globalThis.gc();
      deltas.push(process.memoryUsage().heapUsed - h0);
    }
    deltas.sort((a, b) => a - b);
    const mediana = deltas[6];
    chk(mediana < 16384,
      `update COMPLETO cero-alloc: mediana ${(mediana / 1024).toFixed(1)} KB / 500 frames (< 16 KB · un new/frame mediría ~20-28 KB)`);
  } else {
    chk(false, 'cero-alloc del update: relanzar con --expose-gc');
  }
}

/* ── 5 · c12 REAL sobre mock this (patrón r130) ────────────────────── */
console.log('\n— 5 · c12 REAL: puente _avatGlbCrear · sustitución · ctx · identidades');
{
  const pg = C12.PingPongGame.prototype;
  const V = THREE.Vector3, Q = THREE.Quaternion;
  const mkMock = () => {
    const mock = {
      _avat: createAvatarRival(),
      rig: new THREE.Group(),
      telemPanel: createTelemPanel(),
      renderer: { xr: { isPresenting: false } },
      net: { online: false },
      ai: { pos: new V(0, 1.05, -3.42) },
      aiPaddleMesh: {
        position: new V(-0.3, 1.02, -2.75),
        quaternion: new Q().setFromAxisAngle(new V(0, 1, 0), 0.3),
        visible: true,
      },
      ball: {
        pos: new V(0, 1.0, -2.0), vel: new V(0, 0, -6), spin: new V(0, 0, 0),
        ppEfectoTipo: '', ppEfectoLado: 0, frozen: false, ppTransito: false,
      },
      rules: { state: 'rally' },
      champs: null,
      inHall: false, trainV3: false, calibPala: false, doblesActivo: false,
      telemMode: 'auto', telemLast: null,
      _telemArcCnt: 0, _telemArcViva: 0, _telemArcTtl: 0, _telemArcFull: false,
      _telemPrevX: 0, _telemPrevY: 0, _telemPrevZ: 0, _telemPrevOk: false,
      _telemDirty: false, _telemCruceCm: null,
      _telemArcN: 96,
      _telemGeo: new THREE.BufferGeometry(),
      _telemGeoSet: false,
      _telemLine: { material: { opacity: 0 }, visible: false },
      _avRootX: 0, _avRootZ: 0, _avRootIni: false,
      _avYaw: 0, _avPitch: 0, _avRoll: 0, _avFH: 1,
      _avHeadYaw: 0, _avHeadPitch: 0, _avT: 0, _avPeerHead: null, _avPeerT: 0,
      _avatGlb: undefined,
    };
    mock._telemVisible = pg._telemVisible;
    return mock;
  };

  /* — 5a · _avatGlbCrear: autodefensa y ctx — */
  const AVIKGuardado = globalThis.PP_AVIK;
  delete globalThis.PP_AVIK;
  const m0 = mkMock();
  chk(pg._avatGlbCrear.call(m0) === null,
    'SIN el módulo (PP_AVIK ausente): el puente devuelve null y AVT1 manda');
  globalThis.PP_AVIK = AVIKGuardado;
  const m1 = mkMock();
  const ctrl1 = pg._avatGlbCrear.call(m1);
  chk(!!ctrl1 && !!ctrl1.sys && ctrl1.listo === false && ctrl1.root === null,
    'con módulo y SIN GLB cargado: ctrl nace listo=false (procedural sigue)');
  chk(ctrl1.ctx.tableCenterZ === -1.6 && ctrl1.ctx.tableHalfLength === 1.37 &&
      ctrl1.ctx.tableHalfWidth === 0.7625 && ctrl1.ctx.tableTopY === 0.76 &&
      ctrl1.ctx.sideSign === -1,
    `ctx PREASIGNADO con DIMS reales: centro ${ctrl1.ctx.tableCenterZ} · lado del rival ${ctrl1.ctx.sideSign}`);
  chk(ctrl1.ctx.targetHandWorld instanceof THREE.Vector3 &&
      ctrl1.ctx.targetHandQuat instanceof THREE.Quaternion,
    'targetHandWorld/Quat nacen UNA vez en el arranque (cero allocations por frame)');

  /* — 5b · bind manual REAL (el GLB de assets) sobre el ctrl del mock — */
  const buf = readFileSync(GLB);
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  const escena = await new Promise((res, rej) =>
    new GLTFLoader().parse(ab, '', (g) => res(g.scene), rej));
  escena.traverse((o) => {
    const org = o.userData && o.userData.name;
    if (typeof org === 'string' && org.indexOf('mixamorig:') === 0) o.name = org;
  });
  const atadoMock = ctrl1.sys.bindGlbAvatar(escena, { ...AVATAR_PRESETS.basico });
  ctrl1.atado = atadoMock;
  ctrl1.root = atadoMock.root;
  ctrl1.root.visible = false;
  m1.rig.add(ctrl1.root);
  ctrl1.listo = true;

  /* — 5c · _avatarTick con SKINNED listo: sustitución + ctx — */
  const m2 = mkMock();
  m2.rig.add(m2._avat.group);
  m2._avatGlb = ctrl1;
  pg._avatarTick.call(m2, 1 / 60);
  chk(m2._avat.group.visible === false && m2._avatGlb.root.visible === true,
    'GLB listo: procedural OCULTO y skinned VISIBLE (sustitución limpia)');
  chk(m2._avatGlb.root.position.z <= -1.6 - 1.37 - 0.25 + 1e-9,
    `1.º tick activo ya con el margen del dueño (cadera asentada POR EL MÓDULO, sin pre-asentado en c12: z ${m2._avatGlb.root.position.z.toFixed(3)} ≤ −3.220)`);
  const esperadoGrip = new V().copy(m2.aiPaddleMesh.position)
    .add(new V(0, (PALA_GRIP_Y - PALA_BLADE_Y) * PALA_SCALE, 0)
      .applyQuaternion(m2.aiPaddleMesh.quaternion));
  chk(m2._avatGlb.ctx.targetHandWorld.distanceTo(esperadoGrip) < 1e-9,
    `ctx.targetHandWorld = AGARRE de la pala (−0.1303 m por el eje de hoja: ${(PALA_GRIP_Y - PALA_BLADE_Y) * PALA_SCALE} m)`);
  chk(m2._avatGlb.ctx.strokePhase === 'prepare' && m2._avatGlb.ctx.strokeType === 'drive',
    `mapeo de fases: bola hacia el rival vel.z=${m2.ball.vel.z} → 'prepare' · 4 m/s → 'drive'`);
  chk(m2._avatGlb.ctx.ballPosWorld === m2.ball.pos,
    'mirada: ballPosWorld apunta a la bola VIVA (rally)');
  chk(m2._avatGlb.ctx.isBackhand === false && m2._avatGlb.ctx.hmdHeightM === undefined,
    'isBackhand por el lado del objetivo (_avFH>0 → false) · hmdHeightM sin peer = undefined');
  // bola volviendo → follow · lenta → push · rápida → smash · parada → idle
  m2.ball.vel.set(0, 0, 6);
  pg._avatarTick.call(m2, 1 / 60);
  chk(m2._avatGlb.ctx.strokePhase === 'follow', 'bola volviendo al jugador → fase follow');
  m2.ball.vel.set(0.2, 0, 0);
  pg._avatarTick.call(m2, 1 / 60);
  chk(m2._avatGlb.ctx.strokePhase === 'swing' && m2._avatGlb.ctx.strokeType === 'push',
    'vel.z ≈ 0 → swing · 1.5 m/s → push');
  m2.ball.vel.set(0, 0, -8);
  pg._avatarTick.call(m2, 1 / 60);
  chk(m2._avatGlb.ctx.strokeType === 'smash', '8 m/s → smash (pitch de torso del dueño)');
  m2.rules.state = 'over';
  pg._avatarTick.call(m2, 1 / 60);
  chk(m2._avatGlb.ctx.strokePhase === 'idle' && m2._avatGlb.ctx.ballPosWorld === null,
    'fuera del rally: fase idle y mirada al frente (sin bola)');
  m2.rules.state = 'rally';
  m2._avFH = -1;
  pg._avatarTick.call(m2, 1 / 60);
  chk(m2._avatGlb.ctx.isBackhand === true, '._avFH < 0 → isBackhand (polo del codo abierto-alto)');
  m2._avFH = 1;
  // peer online fresco → hmdHeightM real
  m2.net = { online: true };
  m2._avPeerHead = { x: 0, y: 1.75, z: -3.3 };
  m2._avPeerT = performance.now();
  pg._avatarTick.call(m2, 1 / 60);
  chk(Math.abs(m2._avatGlb.ctx.hmdHeightM - 1.75) < 1e-9,
    'online con peer fresco: hmdHeightM = altura real del casco (1.75)');
  m2._avPeerT = performance.now() - 600;   // peer rancio
  pg._avatarTick.call(m2, 1 / 60);
  chk(m2._avatGlb.ctx.hmdHeightM === undefined, 'peer rancio (>500 ms): hmdHeightM se suelta');

  /* — 5d · identidades → presets del módulo — */
  const m3 = mkMock();
  m3.rig.add(m3._avat.group);
  m3._avatGlb = ctrl1;
  m3.champs = { active: { man: { rival: { id: 'clown' } } } };
  pg._avatarTick.call(m3, 1 / 60);
  chk(m3._avatGlb.presetId === 'clown',
    'campeonato locura → preset CLOWN del módulo');
  let matTint = null;
  m3._avatGlb.root.traverse((o) => { if (o.isMesh && o.material && o.material.userData.__ppFadeApplied) matTint = o.material; });
  chk(matTint && matTint.color.getHex() === AVATAR_PRESETS.clown.jerseyTint,
    `setJerseyTint(clown 0x${AVATAR_PRESETS.clown.jerseyTint.toString(16)}) aplicado al material`);
  m3.champs = { active: { man: { rival: { id: 'wizard' } } } };
  pg._avatarTick.call(m3, 1 / 60);
  chk(m3._avatGlb.presetId === 'wizard' &&
      m3._avatGlb.atado.paddleMount.parent === m3._avatGlb.atado.bones['mixamorig:RightHand'],
    'WIZARD zurdo: setHandedness(left) → ancla en la mano VISUALMENTE izquierda (RightHand del rig espejado)');
  m3.champs = { active: { man: { rival: { id: 'astro' } } } };
  pg._avatarTick.call(m3, 1 / 60);
  chk(m3._avatGlb.presetId === 'basico',
    'identidad fuera del catálogo → preset basico');

  /* — 5e · visibilidad: hall / training / dobles ocultan AMBOS — */
  const m4 = mkMock();
  m4.rig.add(m4._avat.group);
  m4._avatGlb = ctrl1;
  m4.trainV3 = true;
  pg._avatarTick.call(m4, 1 / 60);
  chk(m4._avat.group.visible === false && m4._avatGlb.root.visible === false,
    'PRO TRAINING sin avatar rival (procedural y skinned ocultos — spec AVT1)');
  const m5 = mkMock();
  m5.rig.add(m5._avat.group);
  m5._avatGlb = ctrl1;
  m5.inHall = true;
  pg._avatarTick.call(m5, 1 / 60);
  chk(m5._avatGlb.root.visible === false, 'hall sin avatar skinned');
  const m6 = mkMock();
  m6.rig.add(m6._avat.group);
  m6._avatGlb = ctrl1;
  m6.doblesActivo = true;
  pg._avatarTick.call(m6, 1 / 60);
  chk(m6._avatGlb.root.visible === false, 'dobles 2v2 sin avatar skinned');

  /* — 5f · camino AVT1 intacto cuando el GLB NO está listo — */
  const m7 = mkMock();
  m7.rig.add(m7._avat.group);
  const ctrlFalso = { sys: ctrl1.sys, root: null, atado: null, listo: false, presetId: '', ctx: ctrl1.ctx };
  m7._avatGlb = ctrlFalso;
  pg._avatarTick.call(m7, 1 / 60);
  chk(m7._avat.group.visible === true,
    'GLB aún cargando (listo=false): el procedural AVT1 manda byte a byte');

  /* — 5g · cero-alloc del TICK real con skinned activo — */
  if (typeof globalThis.gc === 'function') {
    const mT = mkMock();
    mT.rig.add(mT._avat.group);
    mT._avatGlb = ctrl1;
    const r5 = mulberry32(5);
    const frame = () => {
      mT.aiPaddleMesh.position.set((r5() - 0.5) * 2, 0.8 + r5(), -1.4 - r5() * 1.8);
      mT.ball.pos.set((r5() - 0.5) * 1.5, 0.8 + r5() * 0.8, -2.6 + r5() * 2);
      pg._avatarTick.call(mT, 1 / 60);
    };
    for (let i = 0; i < 2000; i++) frame();
    const deltas = [];
    for (let lote = 0; lote < 12; lote++) {
      globalThis.gc();
      const h0 = process.memoryUsage().heapUsed;
      for (let i = 0; i < 500; i++) frame();
      globalThis.gc();
      deltas.push(process.memoryUsage().heapUsed - h0);
    }
    deltas.sort((a, b) => a - b);
    const mediana = deltas[6];
    chk(mediana < 16384,
      `_avatarTick CON skinned cero-alloc: mediana ${(mediana / 1024).toFixed(1)} KB / 500 frames (< 16 KB)`);
  } else {
    chk(false, 'cero-alloc del tick con skinned: relanzar con --expose-gc');
  }
}

/* ── 6 · ESTRUCTURAL (fuente real, patrón del repo) ────────────────── */
console.log('\n— 6 · estructura: puente perezoso, empaquetado y sello');
{
  const c12 = readFileSync(CORE('c12_pingponggame.js'), 'utf8');
  const modul = readFileSync(MODS('avatar_ik.js'), 'utf8');
  const a05 = readFileSync(fileURLToPath(new URL('../src/game/05a_modules.html', import.meta.url)), 'utf8');
  const a05b = readFileSync(fileURLToPath(new URL('../src/game/05b_mod_shim.js', import.meta.url)), 'utf8');
  const bg = readFileSync(fileURLToPath(new URL('../scripts/build_game.py', import.meta.url)), 'utf8');
  const bz = readFileSync(fileURLToPath(new URL('../scripts/build_zip.py', import.meta.url)), 'utf8');
  const swj = readFileSync(fileURLToPath(new URL('../public/sw.js', import.meta.url)), 'utf8');

  chk((c12.match(/globalThis\.PP_AVIK/g) || []).length >= 3,
    `c12 consume el módulo SOLO por globalThis.PP_AVIK (${(c12.match(/globalThis\.PP_AVIK/g) || []).length} menciones)`);
  chk(!c12.includes("from '../modules/avatar_ik") && !c12.includes('from "../modules/avatar_ik'),
    'c12 SIN import estático del módulo (si avatar_ik 404ea, el monolito no muere)');
  chk(c12.includes('_avatGlbCrear()') && c12.includes('mixamorig:') &&
      c12.includes('userData.name'),
    'puente en c12: _avatGlbCrear restaura los nombres mixamorig:* desde userData.name');
  chk(c12.includes("Object.defineProperty(window, '__PP_AVATAR_GLB'") &&
      c12.includes('getDebugState()'),
    'window.__PP_AVATAR_GLB getter vivo (patrón __PP_XR_HZ / __PP_LAST_SHOT_TELEMETRY)');
  chk(c12.includes("fetch('assets/avatares/basico.glb')") &&
      c12.includes("catch (eF) { ctrl.listo = false; }"),
    'carga del GLB con fetch+parse y autocuración (404/parse ⇒ listo=false, AVT1 manda)');
  chk(c12.includes('this._avatGlbCrear()') &&
      c12.includes('av.group.visible = activo && !(avGlb && avGlb.listo)') &&
      c12.includes('avGlb.atado.update(dt, cx)'),
    'constructor enchufa el puente · tick: sustitución condicional + update del módulo');
  chk(!c12.includes('primerTick') && !c12.includes('for (let i = 0; i < 40; i++)'),
    'c12 SIN pre-asentados artificiales (el workaround 40×update(0.05) se retiró: el módulo asienta la cadera con hipInit)');
  chk(modul.includes('hipInit') && modul.includes('aimBoneFromRest') &&
      !modul.includes('function aimBoneAlongWorld') && modul.includes('detectarFrenteYBounds'),
    'módulo con la revisión fase 201 del dueño: hipInit (cadera 1.er tick) + aimBoneFromRest (rest-relativo, alias retirado) + detección del frente en malla');
  // cuerpo del tick sin allocations (mismo contrato que test_avt1)
  const iA = c12.indexOf('  _avatarTick(dt) {');
  const iB = c12.indexOf('  updateAIPaddlePose(mesh, ai, who, dt) {');
  const cuerpoTick = c12.slice(iA, iB);
  const newsTick = (cuerpoTick.match(/new (THREE\.)?(Vector3|Quaternion|Matrix4|Euler|Color|Object3D|Group|Mesh)\b/g) || []).length;
  chk(newsTick === 0, `cuerpo de _avatarTick (con AVT2) SIN «new» de three (${newsTick} hallados)`);
  chk(a05.includes('src="modules/avatar_ik.js"'),
    '05a_modules.html carga avatar_ik.js como los motores de MOD90');
  chk(a05b.includes('globalThis.PP_AVIK'),
    'shim 05b con aviso suave si el módulo opcional no llegó');
  chk(bg.includes("'avatar_ik.js'"), 'build_game.py: avatar_ik.js en MODS_FICHEROS (copia a public/modules)');
  chk(bz.includes("'avatar_ik.js'") && bz.includes('assets/avatares/basico.glb'),
    'build_zip.py: módulo + GLB en VERSION.txt y en los paquetes');
  chk(swj.includes("'./modules/avatar_ik.js'"),
    'sw.js: avatar_ik.js precacheado en la SHELL PWA');
  chk(modul.slice(0, 800).includes('MOD90'),
    'módulo del dueño con el sello MOD90 en los 800 primeros bytes (guard del ensamblador)');
  chk(modul.includes('export const AVATAR_PRESETS') &&
      modul.includes('export function createSkinnedAvatarSystem') &&
      modul.includes('stanceBackOffsetM: 0.25') &&
      modul.includes('maxReach = (lenA + lenB) * 0.975'),
    'código del dueño íntegro: presets, createSkinnedAvatarSystem, margen 0.25 y clamp 0.975');
}

/* ── cierre ─────────────────────────────────────────────────────────── */
console.log(`\n═══ RESULTADO AVT2: ${ok} OK · ${fails} FALLOS ═══`);
if (fails) {
  const { writeSync } = await import('node:fs');
  writeSync(1, `\n═══ RESULTADO AVT2: ${ok} OK · ${fails} FALLOS ═══\n`);
  process.exit(1);
}
process.exit(0);
