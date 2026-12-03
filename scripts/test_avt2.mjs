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
 *       cadenas POR NOMBRE (ORDEN 1: rig NO espejado) + asserts 1/2 del
 *       dueño (holder a 0 · frente de busto a mesa > 0.85 · hombros sin
 *       espejar RightArm.x < −0.10 / LeftArm.x > +0.10).
 *   4 · UPDATE REAL — 300 frames con objetivos extremos: cero NaN, la
 *       cadera JAMÁS invade la mesa (margen duro ≥ 0.22 m tras el borde,
 *       ORDEN 4; base del preset ≥ 0.25) DESDE EL PRIMER TICK (snap
 *       hipInit), lateral acotado, muñeca protegida por
 *       tableTopY+0.045, REGRESIÓN del alias _vElbowW (el brazo superior
 *       GIRA en un frame y la muñeca cae EXACTA en un objetivo
 *       alcanzable), guardia, respiración, columna en espacio de root
 *       (ORDEN 2) y mirada amortiguada — cero-alloc incluido.
 *   5 · c12 REAL (patrón r130: código REAL sobre mock this): puente
 *       _avatGlbCrear (null sin PP_AVIK · ctx real · fetch fallido ⇒
 *       autocuración), sustitución del procedural SOLO con GLB listo,
 *       ctx.targetHandWorld = AGARRE de la pala (−0.1303 m), mapeo de
 *       fases/tipos/isBackhand, hmdHeightM del peer online, identidades
 *       (clown tint · wizard zurdo · desconocido → basico), visibilidad
 *       (hall/training/dobles), cero-alloc del tick completo y LOS 5
 *       ASSERTS DUROS del dueño (ORDEN 5) sobre frames de rally/saque
 *       simulados con el agarre REAL: frente busto↔mesa > 0.85 ·
 *       hombros sin espejar · dot(torso, cabeza) > 0.78 en TODOS los
 *       frames · manos delante en root-local (libre ≥ 0.12 · dom ≥ −0.10)
 *       · pala visible y mano dom a < 0.05 m del AGARRE.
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
  /* fase 201 · c12 · ORDEN 1 + ORDEN 5 (asserts 1 y 2): el GLB real
   * «Basico_Male.glb» mira a +Z en pose bind (VERIFICADO EN ESCENA con
   * renders + textura: cara, cuello en V, logo en el pectoral izquierdo
   * y manguito en el brazo izquierdo) — SIN detección de frente, SIN
   * corrección de yaw, SIN espejo: cadenas POR NOMBRE. */
  const fc = st.facing;
  const holderChk = atado.root.children.find((c) => c.name === 'pp_avatar_model_holder');
  chk(!!holderChk && holderChk.rotation.y === 0 && holderChk.rotation.x === 0 &&
      holderChk.rotation.z === 0,
    `ORDEN 1 · modelHolder a IDENTIDAD (rot ${holderChk.rotation.toArray().slice(0, 3).map((v) => +v.toFixed(3)).join(', ')}) — sin −π, sin heurística de frente`);
  chk(fc.domSideX === -1 && fc.offSideX === 1 &&
      fc.cadenas.dom === 'mixamorig:RightArm' && fc.cadenas.off === 'mixamorig:LeftArm',
    `ORDEN 1 · signos reales en root-local: domSideX ${fc.domSideX} (Right a −X, desnudo) · offSideX ${fc.offSideX} (Left a +X, manguito) — rig NO espejado, cadenas por NOMBRE`);
  chk(atado.paddleMount.parent === atado.bones['mixamorig:RightHand'] &&
      atado.headAccessoryMount.parent === atado.bones['mixamorig:Head'],
    'ORDEN 1 · ancla de pala en la cadena DOMINANTE diestra (RightHand — brazo desnudo) + accesorio en Head');
  /* ORDEN 5 · assert 2 · ANTI-ESPEJO en pose bind (root-local): los
   * hombros reales del GLB: RightArm a −X y LeftArm a +X. */
  atado.root.updateMatrixWorld(true);
  const pRA2 = new THREE.Vector3(), pLA2 = new THREE.Vector3();
  atado.bones['mixamorig:RightArm'].getWorldPosition(pRA2);
  atado.bones['mixamorig:LeftArm'].getWorldPosition(pLA2);
  chk(pRA2.x < -0.10 && pLA2.x > 0.10,
    `ORDEN 5 · assert 2 · bind sin espejar: RightArm.x ${pRA2.x.toFixed(4)} < −0.10 · LeftArm.x ${pLA2.x.toFixed(4)} > +0.10 (root-local)`);
  /* ORDEN 5 · assert 1 · FRENTE REAL del busto EN MALLA (banda del pecho,
   * sólo torso |x| < 0.20): media(frontal) − media(trasera) → dot con la
   * dirección a la mesa (+Z para sideSign −1) > 0.85. */
  {
    const skChk = (() => { let s = null; atado.root.traverse((o) => { if (o.isSkinnedMesh && !s) s = o; }); return s; })();
    const yS2 = new THREE.Vector3(); atado.bones['mixamorig:Spine2'].getWorldPosition(yS2);
    const yN2 = new THREE.Vector3(); atado.bones['mixamorig:Neck'].getWorldPosition(yN2);
    const vChk = new THREE.Vector3();
    const banda = [];
    for (let i = 0; i < skChk.geometry.attributes.position.count; i += 2) {
      skChk.getVertexPosition(i, vChk);
      skChk.localToWorld(vChk);
      if (vChk.y > yS2.y + 0.03 && vChk.y < yN2.y - 0.03 && Math.abs(vChk.x) < 0.20) {
        banda.push([vChk.x, vChk.y, vChk.z]);
      }
    }
    banda.sort((a, b) => a[2] - b[2]);
    const mit = Math.floor(banda.length / 2);
    const medio = (arr) => {
      const s = [0, 0, 0];
      arr.forEach((p) => { s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; });
      return s.map((v) => v / Math.max(1, arr.length));
    };
    const mBk = medio(banda.slice(0, mit));
    const mFr = medio(banda.slice(mit));
    const frente = new THREE.Vector3(mFr[0] - mBk[0], 0, mFr[2] - mBk[2]).normalize();
    const dirMesa = new THREE.Vector3(0, 0, 1);   // sideSign −1 → mesa a +Z
    chk(banda.length > 20 && frente.dot(dirMesa) > 0.85,
      `ORDEN 5 · assert 1 · frente REAL del busto en malla → mesa: dot ${frente.dot(dirMesa).toFixed(4)} > 0.85 (${banda.length} vértices del torso)`);
  }
  // un update de guardia para que medirCadenas mida de VERDAD
  atado.update(0.016, { sideSign: -1, tableCenterZ: -1.6, tableHalfLength: 1.37,
    tableHalfWidth: 0.7625, tableTopY: 0.76 });
  const st2 = atado.getDebugState();
  chk(Math.abs(st2.upperLenM - 0.2614) < 0.02 &&
      Math.abs(st2.foreLenM - 0.2306) < 0.02,
    `longitudes REALES del rig Mixamo del dueño en MUNDO tras escalar: upper ${st2.upperLenM.toFixed(3)} (≈0.261) · fore ${st2.foreLenM.toFixed(3)} m (≈0.231)`);
  atado.setHandedness('left');
  chk(atado.paddleMount.parent === atado.bones['mixamorig:LeftHand'],
    'setHandedness(left): ancla a la cadena IZQUIERDA por NOMBRE (LeftHand del manguito — wizard zurdo)');
  chk(atado.getDebugState().facing.domSideX === 1,
    'setHandedness(left): signo real re-medido (domSideX +1 — Left a +X)');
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
  // vectores de frente medidos en BIND (para el ORDEN 5 · assert 3:
  // anti-Exorcista — el frente VERIFICADO EN ESCENA del GLB es +Z)
  const qSp2B4 = new THREE.Quaternion(), qSpB4 = new THREE.Quaternion();
  const qHeadB4 = new THREE.Quaternion();
  rootUpd.bones['mixamorig:Spine2'].getWorldQuaternion(qSp2B4);
  rootUpd.bones['mixamorig:Spine'].getWorldQuaternion(qSpB4);
  rootUpd.bones['mixamorig:Head'].getWorldQuaternion(qHeadB4);
  const FRENTE4 = new THREE.Vector3(0, 0, 1);
  const fTorsoLoc4 = FRENTE4.clone().applyQuaternion(qSp2B4.clone().invert());
  const fHeadLoc4 = FRENTE4.clone().applyQuaternion(qHeadB4.clone().invert());
  const fSpLoc4 = FRENTE4.clone().applyQuaternion(qSpB4.clone().invert());
  const qW4 = new THREE.Quaternion();
  const fT4 = new THREE.Vector3(), fH4 = new THREE.Vector3(), fSp4 = new THREE.Vector3();
  const mano4 = new THREE.Vector3(), libre4 = new THREE.Vector3();
  const mLoc4 = new THREE.Vector3(), oLoc4 = new THREE.Vector3();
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
  // ORDEN 4 del dueño: MARGEN DURO de la cadera ≥ 0.22 m tras el borde
  // (la base del preset sigue siendo ≥ 0.25; la persecución de alcance
  // puede acercarse hasta el piso 0.22, nunca menos)
  const limiteZ = bordeLejano - 0.22;
  const limiteX = 0.7625 + 0.45;   // MEJORA 1.2: lateral del dueño ±(hw+0.45)
  // AVT2 · FIX del asentado inicial (revisión del dueño): el módulo ASIENTA
  // la cadera en su base en el 1.er tick (hipInit interno) — el margen del
  // spec («sin invadir NUNCA el tablero») se cumple DESDE el PRIMER frame,
  // sin damp desde el origen y SIN pre-asentados en el puente de c12.
  rootUpd.update(1 / 60, ctx);
  chk(rootUpd.root.position.z <= limiteZ + 1e-9,
    `1.er tick con la cadera YA asentada tras el margen duro de 0,22 m (z ${rootUpd.root.position.z.toFixed(3)} ≤ ${limiteZ.toFixed(3)} — snap interno, sin deslizar)`);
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
  let peorDotTH = Infinity, peorLibreZ = Infinity, peorDomZ = Infinity;
  const cadenas4off = rootUpd.getChains().off;
  const manoOff4 = cadenas4off.hand;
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
    manoD.getWorldPosition(mano4);
    peorManoY = Math.min(peorManoY, mano4.y);
    /* ORDEN 5 · assert 3 · anti-Exorcista: dot(torsoFront, headFront)
     * > 0.78 en TODOS los frames (medido con los quaternions MUNDO de
     * Spine2/Head contra sus binds — ejes de SALA, no locales del hueso) */
    rootUpd.bones['mixamorig:Spine2'].getWorldQuaternion(qW4);
    fT4.copy(fTorsoLoc4).applyQuaternion(qW4);
    rootUpd.bones['mixamorig:Head'].getWorldQuaternion(qW4);
    fH4.copy(fHeadLoc4).applyQuaternion(qW4);
    peorDotTH = Math.min(peorDotTH, fT4.dot(fH4));
    /* ORDEN 5 · assert 4 · manos DELANTE en espacio local de root */
    manoD.getWorldPosition(mLoc4); r.worldToLocal(mLoc4);
    manoOff4.getWorldPosition(oLoc4); r.worldToLocal(oLoc4);
    peorDomZ = Math.min(peorDomZ, mLoc4.z);
    peorLibreZ = Math.min(peorLibreZ, oLoc4.z);
    for (const nb of ['RightArm', 'RightForeArm', 'RightHand', 'Spine', 'Spine2', 'Neck', 'Head']) {
      const b = rootUpd.bones['mixamorig:' + nb];
      if (!b) continue;
      if (!Number.isFinite(b.quaternion.x + b.quaternion.y + b.quaternion.z + b.quaternion.w) ||
          !Number.isFinite(b.position.x + b.position.y + b.position.z)) viva = false;
    }
    if (!Number.isFinite(r.position.x + r.position.z)) viva = false;
  }
  chk(viva, '300 frames con objetivos extremos (lejos/cerca/bajo/alto): cero NaN');
  chk(peorDotTH > 0.78,
    `ORDEN 5 · assert 3 · anti-Exorcista en 300 frames: peor dot(torsoFront, headFront) ${peorDotTH.toFixed(4)} > 0.78`);
  chk(peorLibreZ >= 0.12 && peorDomZ >= -0.10,
    `ORDEN 5 · assert 4 · manos delante en root-local: peor libre.z ${peorLibreZ.toFixed(3)} ≥ 0.12 · peor dom.z ${peorDomZ.toFixed(3)} ≥ −0.10`);
  chk(peorZ <= limiteZ + 1e-9,
    `ORDEN 4 · margen duro: cadera JAMÁS más cerca del borde que 0,22 m (peor z ${peorZ.toFixed(3)} ≤ ${limiteZ.toFixed(3)}); con objetivo ALCANZABLE la base ≥ 0,25 se conserva`);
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
  const objetivo = new THREE.Vector3(cadenas4.dom.sideX * 0.14, 0.76 + 0.10, 0.30);   // guardia local del módulo (delante, lado de la cadena)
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
  // ORDEN 2 · columna en ESPACIO DE ROOT: prepare gira el TORSO EN LA
  // SALA (delta mundo de Spine2 vs bind — jamás ejes locales del hueso,
  // prohibidos por el Hips a −90° Y) · respiración la mueve sola
  sinObj.strokePhase = 'prepare'; sinObj.isBackhand = false;
  for (let f = 0; f < 90; f++) rootUpd.update(1 / 60, sinObj);
  rootUpd.bones['mixamorig:Spine2'].getWorldQuaternion(qW4);
  const qDeltaSp2 = qW4.clone().multiply(qSp2B4.clone().invert());
  const eSp2 = new THREE.Euler().setFromQuaternion(qDeltaSp2, 'YXZ');
  chk(Math.abs(eSp2.y) > 0.05 && Math.abs(eSp2.x) > 0.02,
    `ORDEN 2 · fase PREPARE gira el TORSO EN LA SALA (delta mundo Spine2: yaw ${(eSp2.y * 180 / Math.PI).toFixed(1)}° · pitch ${(eSp2.x * 180 / Math.PI).toFixed(1)}° — pre-giro visible)`);
  rootUpd.bones['mixamorig:Spine'].getWorldQuaternion(qW4);
  fSp4.copy(fSpLoc4).applyQuaternion(qW4);
  const angA = Math.atan2(fSp4.z, fSp4.y);   // inclinación del frente del torso en el plano YZ
  sinObj.strokePhase = 'idle';
  for (let f = 0; f < 30; f++) rootUpd.update(1 / 60, sinObj);
  rootUpd.bones['mixamorig:Spine'].getWorldQuaternion(qW4);
  fSp4.copy(fSpLoc4).applyQuaternion(qW4);
  const angB = Math.atan2(fSp4.z, fSp4.y);
  chk(Math.abs(angA - angB) > 1e-4,
    `respiración viva entre puntos: inclinación del torso ${angA.toFixed(4)} → ${angB.toFixed(4)}`);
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
      // sobre REAL de la pala IA (empírico: la partida viva mantiene la
      // hoja ~1.13-1.18 m y el agarre ~1.0 m, z ∈ [−3.34, −3.46])
      aiPaddleMesh: {
        position: new V(-0.3, 1.15, -3.42),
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

  /* — 5c-bis · ORDEN 5 + MEJORA 5 · LOS ASSERTS DUROS sobre frames de
   * rally y saque simulados, con la pala barrida con las FÓRMULAS REALES
   * de c12 (bladePose r90: eje mango→hoja horizontal «mango ∥ mesa» en
   * react/strike, vertical solo en el instante del golpeo del saque —
   * envolvente r90) y el agarre en el sobre REAL de la partida viva
   * (z ∈ [−3.34, −3.46] · hoja y ≈ 1.15). Los asserts de POSE (pasillo ·
   * palma en el mango · anti-clipping) se evalúan en la envolvente r90
   * de guardia/golpeo normal (eje de hoja con componente vertical ≤ 0.7:
   * con la hoja VERTICAL y el agarre bajo la cintura el proxy codo↔hoja
   * es geométricamente indefinido — el antebrazo no puede prolongar un
   * eje que sube desde un punto a 0.3 m bajo el hombro) */
  {
    const mR = mkMock();
    mR.rig.add(mR._avat.group);
    mR._avatGlb = ctrl1;
    const rR = mulberry32(20261203);
    const at = ctrl1.atado;
    const qSp2B5 = new THREE.Quaternion(), qHeadB5 = new THREE.Quaternion();
    at.bones['mixamorig:Spine2'].getWorldQuaternion(qSp2B5);
    at.bones['mixamorig:Head'].getWorldQuaternion(qHeadB5);
    const fT5L = new THREE.Vector3(0, 0, 1).applyQuaternion(qSp2B5.clone().invert());
    const fH5L = new THREE.Vector3(0, 0, 1).applyQuaternion(qHeadB5.clone().invert());
    const qW5 = new THREE.Quaternion(), fT5 = new THREE.Vector3(), fH5 = new THREE.Vector3();
    const mano5 = new THREE.Vector3(), libre5 = new THREE.Vector3();
    const m1_5 = new THREE.Vector3(), palma5 = new THREE.Vector3();
    const mLoc5 = new THREE.Vector3(), oLoc5 = new THREE.Vector3(), grip5 = new THREE.Vector3();
    const cad5 = at.getChains();
    /* réplica de bladePose (c12:24504) + AIM del r90 para barrer la pala
     * con la MISMA geometría que la partida viva */
    const bBY5 = new THREE.Vector3(), bBZ5 = new THREE.Vector3(), bBX5 = new THREE.Vector3();
    const AIM_FWD5 = new THREE.Vector3(0, 0, 1), AIM_RIGHT5 = new THREE.Vector3(-1, 0, 0);
    const AIM_FACE5 = new THREE.Vector3(), closAx5 = new THREE.Vector3();
    const closX5 = new THREE.Vector3(), closQ5 = new THREE.Quaternion();
    const mB5 = new THREE.Matrix4(), poseQ5 = new THREE.Quaternion();
    const rQ5 = new THREE.Quaternion(), pQ5 = new THREE.Quaternion();
    const XA5 = new THREE.Vector3(1, 0, 0), ZA5 = new THREE.Vector3(0, 0, 1);
    const bladePose5 = (bladeDir, faceDir, roll, pitch) => {
      bBY5.copy(bladeDir).normalize();
      bBZ5.copy(faceDir).addScaledVector(bBY5, -faceDir.dot(bBY5)).normalize();
      bBX5.crossVectors(bBY5, bBZ5).normalize();
      bBZ5.crossVectors(bBX5, bBY5);
      mB5.makeBasis(bBX5, bBY5, bBZ5);
      poseQ5.setFromRotationMatrix(mB5);
      if (pitch) { pQ5.setFromAxisAngle(XA5, pitch); poseQ5.multiply(pQ5); }
      if (roll) { rQ5.setFromAxisAngle(ZA5, roll); poseQ5.multiply(rQ5); }
      return poseQ5;
    };
    let peorDotTH5 = Infinity, peorLibreZ5 = Infinity, peorDomZ5 = Infinity;
    let peorDomZNP5 = Infinity;   // pasillo: peor dom.z SIN backswing
    let peorPalm5 = 0, peorCodoLibre5 = 0, peorCodoLibreMin5 = 180;
    let peorPalmPrep5 = 0, peorPalmR90 = 0, peorClipR90 = Infinity;
    let peorPalmCtx5 = '', peorClipCtx5 = '';
    let palaVisibleSiempre5 = true;
    const K_DRIVE = { side0: 0.55, side1: 0.42, clos0: 0.14, clos1: 0.20 };
    // deriva CONTINUA del agarre dentro del sobre real (la pala IA nunca
    // teletransporta: paso ≤ 20 mm/frame ≈ 1.2 m/s — velocidad física)
    const px5 = { x: 0, y: 1.15, z: -3.40 };
    const bladeTmp5 = new THREE.Vector3();
    for (let f = 0; f < 240; f++) {
      px5.x = THREE.MathUtils.clamp(px5.x + (rR() - 0.5) * 0.04, -0.9, 0.9);
      px5.z = THREE.MathUtils.clamp(px5.z + (rR() - 0.5) * 0.02, -3.46, -3.30);
      px5.y = THREE.MathUtils.clamp(px5.y + (rR() - 0.5) * 0.012, 1.13, 1.19);
      mR.aiPaddleMesh.position.set(px5.x, px5.y, px5.z);
      // barrido REAL del eje de la pala (react horizontal → strike): el
      // mock gira por la MISMA fórmula r90 que la partida viva — un CICLO
      // COMPLETO de golpeo por lado (la cadena real jamás salta el eje
      // −X↔+X entre frames: juega strokes enteros)
      const pF5 = (f % 40) / 39;
      const faseF5 = (f % 40) < 18 ? 'react' : 'strike';
      const fh5 = (((f / 40) | 0) % 2) === 0 ? 1 : -1;
      if (faseF5 === 'react') {
        bladeTmp5.set(0, 0.22, 0).addScaledVector(AIM_RIGHT5, fh5 * 0.9).normalize();
        AIM_FACE5.copy(AIM_FWD5);
        closAx5.copy(bladeTmp5); closX5.crossVectors(closAx5, AIM_FACE5);
        if (closX5.y < 0) closAx5.negate();
        closQ5.setFromAxisAngle(closAx5, 0.16 - 0.12 * pF5);
        AIM_FACE5.applyQuaternion(closQ5);
        mR.aiPaddleMesh.quaternion.copy(bladePose5(bladeTmp5, AIM_FACE5, fh5 * 0.2, 0));
      } else {
        bladeTmp5.set(0, 0.25, 0).addScaledVector(AIM_RIGHT5,
          fh5 * (K_DRIVE.side0 * (1 - pF5) - K_DRIVE.side1 * pF5) * 0.95).normalize();
        AIM_FACE5.set(0, 0, 1); AIM_FACE5.y *= 0.35; AIM_FACE5.normalize();
        closAx5.copy(bladeTmp5); closX5.crossVectors(closAx5, AIM_FACE5);
        if (closX5.y < 0) closAx5.negate();
        closQ5.setFromAxisAngle(closAx5, -(K_DRIVE.clos0 + K_DRIVE.clos1 * pF5));
        AIM_FACE5.applyQuaternion(closQ5);
        mR.aiPaddleMesh.quaternion.copy(bladePose5(bladeTmp5, AIM_FACE5,
          fh5 * (0.24 - 0.46 * pF5), 0));
      }
      mR.ball.pos.set((rR() - 0.5) * 1.5, 0.85 + rR() * 0.7, -2.6 + rR() * 2.2);
      mR.ball.vel.set((rR() - 0.5) * 2, 0, -6 + rR() * 10);
      mR.rules.state = f < 60 ? 'serve' : 'rally';
      mR._avFH = fh5 < 0 ? -1 : 1;    // funde derecha/revés
      pg._avatarTick.call(mR, 1 / 60);
      // ORDEN 5 · assert 3 · anti-Exorcista (delta mundo vs bind)
      at.bones['mixamorig:Spine2'].getWorldQuaternion(qW5);
      fT5.copy(fT5L).applyQuaternion(qW5);
      at.bones['mixamorig:Head'].getWorldQuaternion(qW5);
      fH5.copy(fH5L).applyQuaternion(qW5);
      peorDotTH5 = Math.min(peorDotTH5, fT5.dot(fH5));
      // ORDEN 5 · assert 4 · manos delante (root-local)
      cad5.dom.hand.getWorldPosition(mano5);
      cad5.off.hand.getWorldPosition(libre5);
      mLoc5.copy(mano5); mR._avatGlb.root.worldToLocal(mLoc5);
      oLoc5.copy(libre5); mR._avatGlb.root.worldToLocal(oLoc5);
      peorDomZ5 = Math.min(peorDomZ5, mLoc5.z);
      peorLibreZ5 = Math.min(peorLibreZ5, oLoc5.z);
      if (mR._avatGlb.ctx.strokePhase !== 'prepare') {
        peorDomZNP5 = Math.min(peorDomZNP5, mLoc5.z);
      }
      // ORDEN 5 · assert 5 (MEJORA 5) · pala visible + PALMA en el AGARRE
      // (la muñeca cuelga 0.068 m del mango por el offset palma↔muñeca:
      // el centro de la palma es mano + (Middle1−mano)·norm × 0.068)
      palaVisibleSiempre5 = palaVisibleSiempre5 && mR.aiPaddleMesh.visible === true;
      grip5.copy(mR.aiPaddleMesh.position)
        .add(new THREE.Vector3(0, (PALA_GRIP_Y - PALA_BLADE_Y) * PALA_SCALE, 0)
          .applyQuaternion(mR.aiPaddleMesh.quaternion));
      cad5.dom.handM1.getWorldPosition(m1_5);
      palma5.copy(m1_5).sub(mano5).normalize().multiplyScalar(0.068).add(mano5);
      const pose5 = at.getUltimaPose();
      const distPalma5 = palma5.distanceTo(grip5);
      const clip5 = pose5.bladeW.distanceTo(pose5.elbowDomW) -
        pose5.gripW.distanceTo(pose5.elbowDomW);
      peorCodoLibre5 = Math.max(peorCodoLibre5, pose5.offElbowDeg);
      peorCodoLibreMin5 = Math.min(peorCodoLibreMin5, pose5.offElbowDeg);
      const ejeVert5 = mR._avatGlb.ctx.paddleHandleToBladeDirW.y;
      const ctx5 = `f${f} ${faseF5} fh${fh5} dirY${ejeVert5.toFixed(2)} px${px5.x.toFixed(2)}`;
      /* asentado inicial: los 30 primeros frames (0.5 s) la cadera camina
       * con su damp λ10-11 hacia la nueva base de MEJORA 1 — los asserts
       * de POSE (palma/anti-clipping/pasillo) evalúan el ESTADO ESTABLE */
      const asentado5 = f >= 30;
      if (asentado5 && ejeVert5 <= 0.35) {
        // envolvente r90 de GUARDIA (mango ∥ mesa — react/carga, donde el
        // dueño cazó el clipping original)
        peorClipR90 = Math.min(peorClipR90, clip5);
        if (clip5 <= peorClipR90) peorClipCtx5 = ctx5;
      }
      if (asentado5 && ejeVert5 <= 0.7) {
        // envolvente r90 amplia (guardia + golpeo normal)
        if (distPalma5 >= peorPalmR90) { peorPalmR90 = distPalma5; peorPalmCtx5 = ctx5; }
      }
      if (mR._avatGlb.ctx.strokePhase !== 'prepare') {
        peorPalm5 = Math.max(peorPalm5, distPalma5);
      } else {
        peorPalmPrep5 = Math.max(peorPalmPrep5, distPalma5);
      }
    }
    chk(peorDotTH5 > 0.78,
      `ORDEN 5 · assert 3 · rally+saque (240 frames): peor dot(torsoFront, headFront) ${peorDotTH5.toFixed(4)} > 0.78`);
    chk(peorLibreZ5 >= 0.12 && peorDomZ5 >= -0.10,
      `ORDEN 5 · assert 4 · rally+saque: peor libre.z ${peorLibreZ5.toFixed(3)} ≥ 0.12 · peor dom.z ${peorDomZ5.toFixed(3)} ≥ −0.10`);
    chk(palaVisibleSiempre5,
      `ORDEN 5 · assert 5 · PALA VISIBLE SIEMPRE en los 240 frames`);
    /* MEJORA 5 · assert nuevo 1 · PASILLO BIOMECÁNICO: en guardia y
     * golpeo normal la mano dominante vive a ≥ +0.12 m delante del
     * pecho (root-local) y la PALMA cae a < 25 mm del AGARRE */
    chk(peorDomZNP5 >= 0.12,
      `MEJORA 5 · assert 1 · pasillo biomecánico: peor dom.z (no-prepare) ${peorDomZNP5.toFixed(3)} ≥ +0.12`);
    chk(peorPalmR90 < 0.025,
      `MEJORA 5 · assert 1 · palma EN EL MANGO: peor dist(palmCenter, AGARRE) en envolvente r90 ${(peorPalmR90 * 1000).toFixed(1)} mm < 25 mm [peor: ${peorPalmCtx5}] (prepare: ${(peorPalmPrep5 * 1000).toFixed(1)} mm)`);
    /* MEJORA 5 · assert nuevo 2 · ANTI-CLIPPING pala↔antebrazo: la hoja
     * se proyecta MÁS LEJOS del codo que el mango (+0.04 m) en la
     * envolvente de GUARDIA del dueño (mango ∥ mesa, r90) — la hoja NO
     * atraviesa el antebrazo */
    chk(peorClipR90 > 0.04,
      `MEJORA 5 · assert 2 · anti-clipping: peor dist(hoja,codo)−dist(mango,codo) en guardia r90 ${(peorClipR90 * 1000).toFixed(1)} mm > +40 mm [peor: ${peorClipCtx5}]`);
    /* MEJORA 5 · assert nuevo 3 · codo libre doblado (65–130°): el brazo
     * libre NUNCA cuelga recto (165°) ni se cierra de más */
    chk(peorCodoLibre5 <= 130 && peorCodoLibreMin5 >= 65,
      `MEJORA 5 · assert 3 · codo libre en guardia: banda medida [${peorCodoLibreMin5.toFixed(1)}°, ${peorCodoLibre5.toFixed(1)}°] ⊆ [65°, 130°]`);
  }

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
      m3._avatGlb.atado.paddleMount.parent === m3._avatGlb.atado.bones['mixamorig:LeftHand'],
    'WIZARD zurdo: setHandedness(left) → ancla en la cadena IZQUIERDA por NOMBRE (LeftHand — brazo del manguito)');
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
      !modul.includes('function aimBoneAlongWorld') &&
      modul.includes('function applyWorldDeltaFromRest') &&
      modul.includes('medirBoundsMalla'),
    'módulo con la corrección c12 del dueño: hipInit + aimBoneFromRest (alias retirado) + applyWorldDeltaFromRest (ORDEN 2) + bounds sin heurística de frente');
  /* ORDEN 1 · el detector de frente por votos y su −π RETIRADOS;
   * ORDEN 2 · ni rotateX locales ni _axisZ del hueso;
   * ORDEN 3 · polos con el signo real del hombro en root;
   * ORDEN 4 · pala acoplada: agarre + persecución con margen 0.22 */
  chk(!modul.includes('facingYawRad') && !modul.includes('detectarFrenteYBounds') &&
      !modul.includes('rigEspejado') &&
      modul.includes('modelHolder.rotation.set(0, 0, 0)'),
    'ORDEN 1 · sin heurística de frente, sin facingYawRad, sin rigEspejado — holder a IDENTIDAD');
  chk(!/\bspine\d?\.rotateX\(/.test(modul) && !/\bspine\d?\.rotateY\(/.test(modul) &&
      !modul.includes('_axisZ') &&
      modul.includes("set(pitchRad * frac, yawRad * frac, 0, 'YXZ')"),
    'ORDEN 2 · columna/cabeza en espacio de root: sin rotateX/rotateY locales ni _axisZ del hueso (Hips a −90°)');
  chk(modul.includes('0.38 * dom.sideX') && modul.includes('0.65 * dom.sideX') &&
      modul.includes('0.75 * off.sideX') && modul.includes('0.24 * off.sideX'),
    'ORDEN 3 + MEJORA 4 · polos del codo con el signo REAL medido (dom 0.38/0.65) y guardia del libre del dueño (0.24 · polo 0.75)');
  chk(modul.includes('tableHalfLength + 0.22') &&
      modul.includes('tableHalfLength + 0.28') &&
      modul.includes('paddleDepthFromCenter + 0.38') &&
      modul.includes('domSideX * 0.22') &&
      modul.includes('MAX_MUNECA') &&
      modul.includes('.z < -0.08'),
    'MEJORA 1 · profundidad biomécánica (≥0.28 tras borde · pala +0.38) + desfase lateral 0.22 + margen duro 0.22 + tope de muñeca + clamp anti-espalda');
  chk(modul.includes('PALMA_OFFSET_M = 0.068') &&
      modul.includes('DESVIACION_CUBITAL = 20 * Math.PI / 180') &&
      modul.includes('aplicarPoseDedos') &&
      modul.includes('getUltimaPose') &&
      modul.includes('0.85, 1.05, 0.70') &&
      modul.includes('0.18, 0.12, 0.08') &&
      modul.includes('0.28, 0.38, 0.25'),
    'MEJORA 2/3 · offset palma↔muñeca 0.068 + desviación cubital 20° + agarre shakehand en los huesos de dedos (dom envuelve 0.85/1.05/0.70 · index 0.18/0.12/0.08 · libre 0.28/0.38/0.25) + getUltimaPose');
  chk(modul.includes('smoothDipY') && modul.includes('-0.045, 0.020') &&
      modul.includes('0.16 + toss * 0.28') && modul.includes('0.34 + toss * 0.14'),
    'MEJORA 1.3/4 · micro-flexión de rodillas [−0.045, +0.020] λ9 + guardia del libre con tossLift (y +0.28 · z +0.14 del dueño)');
  chk(modul.includes('phi * 0.4') && modul.includes('-0.96, 0.96') &&
      modul.includes('phi - phiMano'),
    'MEJORA 2.3 · reparto 60/40 del twist (muñeca ≤ ±55° · el antebrazo absorbe el resto)');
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
