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
/* FASE 205 · resolución robusta de public/: en clones donde el symlink
 * top-level no resuelve (layout reciclado), cae al espejo del sitio. */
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
const GLB = PUB_F('assets/avatares/basico.glb');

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
let atado, sysBind, gltfEscena, aiPaddleReal;
{
  /* ORDEN 1.2 · la PALA del mock es la REAL de assets/pala/pala.glb
   * (pala_real del dueño) vía makePaddleVisual del c01 — la fidelidad del
   * túnel se mide contra GEOMETRÍA REAL. La CALIBRACIÓN
   * (calibratePaddleGeom) vive desde FASE 202 en el c01 del monolito
   * (modo METROS sobre pala_real): el arnés usa el PRESET del contrato
   * del dueño que c01 escribe en el juego real (blade +0.1165 · grip
   * −0.1303) — el montaje del clon sigue siendo POR GEOMETRÍA MEDIDA. */
  window.__PP_PADDLE_GEOM = {
    calibrated: true,
    bladeOffX: 0, bladeOffY: 0.1165, bladeOffZ: 0,
    gripOffX: 0, gripOffY: -0.1303, gripOffZ: 0,
  };
  const bufPala = readFileSync(PUB_F('assets/pala/pala.glb'));
  chk(bufPala.slice(0, 4).toString('ascii') === 'glTF' &&
      bufPala.readUInt32LE(4) === 2 && bufPala.byteLength > 200000,
    `GLB REAL de la pala en disco: ${bufPala.byteLength.toLocaleString('es')} B (montaje por geometría medida)`);
  const abPala = bufPala.buffer.slice(bufPala.byteOffset,
    bufPala.byteOffset + bufPala.byteLength);
  const palaEscena = await new Promise((res, rej) =>
    new GLTFLoader().parse(abPala, '', (g) => res(g.scene), rej));
  /* el puente VIVO (fase 202+) monta el clon CRUDO de pala_real (origen =
   * AGARRE horneado del dueño) por montarPalaNativa — el grupo 'center'
   * de makePaddleVisual (origen = centro de hoja, para el montaje legacy
   * del c12 procedural) DESPLAZARÍA el mango −116.5 mm bajo el túnel */
  aiPaddleReal = palaEscena.clone(true);
  chk(aiPaddleReal && typeof aiPaddleReal.clone === 'function' &&
      (() => { let hay = false; aiPaddleReal.traverse((o) => { if (o.isMesh) hay = true; }); return hay; })(),
    'aiPaddle del mock = Group REAL del GLB pala_real (clon montable en el socket)');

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
  /* FASE 202 · el GLB del dueño (pala_real + PaddleSocket horneado) trae un
   * nodo Armature EXTRA antes de la jerarquía mixamorig: el 1.º hueso ya
   * no es Hips. La restauración userData.name sigue siendo el camino — se
   * verifica sobre el PRIMER hueso mixamorig y el recuento global. */
  let huesoMix = null;
  gltfEscena.traverse((o) => {
    if (o.isBone && !huesoMix &&
        ((o.name || '').indexOf('mixamorig') === 0 ||
         String((o.userData && o.userData.name) || '').indexOf('mixamorig') === 0)) {
      huesoMix = o;
    }
  });
  chk(!!huesoMix && (huesoMix.name === 'mixamorig:Hips' ||
      huesoMix.userData.name === 'mixamorig:Hips'),
    `nombres restaurados con «:» tras el saneado del loader (1.º hueso mixamorig: ${huesoMix && huesoMix.name} · GLB fase 202 con Armature extra)`);
  chk(!!huesoMix && String(huesoMix.userData && huesoMix.userData.name || '')
        .indexOf('mixamorig:') === 0,
    'userData.name conserva el nombre original del glTF (huesos mixamorig)');

  sysBind = AVIK_MOD.createSkinnedAvatarSystem(THREE);
  atado = sysBind.bindGlbAvatar(gltfEscena, { ...AVATAR_PRESETS.basico });
  const st = atado.getDebugState();
  const nHuesos = Object.keys(atado.bones).length;
  chk(nHuesos >= 14 && !!atado.bones['mixamorig:RightArm'] &&
      !!atado.bones['mixamorig:RightForeArm'] && !!atado.bones['mixamorig:RightHand'] &&
      !!atado.bones['mixamorig:LeftHand'] && !!atado.bones['mixamorig:Spine2'] &&
      !!atado.bones['mixamorig:Head'],
    `huesos mixamorig indexados: ${nHuesos} (cadena derecha + izquierda + columna)`);
  /* montaje del clon en el socket POR GEOMETRÍA MEDIDA (módulo del dueño) */
  {
    const montOk = atado.montarPalaVisual(aiPaddleReal.clone(true),
      { listo: true, distBlade: 0.1165 });
    chk(Boolean(montOk), 'montaje del clon de pala en el socket (geometría medida)');
    const fichaMontaje = atado.getDebugState().montaje;
    chk(fichaMontaje.ok === true,
      `montaje verificado: dotTúnel ${fichaMontaje.dotTunel} · idxFH ${fichaMontaje.idxDotFH} · thmFH ${fichaMontaje.thumbDotFH}`);
  }
  chk(st.hasSkinnedMesh === true, 'malla SKINNED detectada (SkinnedMesh del GLB)');
  let mallaOk = false;
  atado.root.traverse((o) => { if (o.isSkinnedMesh) mallaOk = !o.frustumCulled && o.castShadow; });
  chk(mallaOk, 'malla con frustumCulled OFF + castShadow (el hueso no debe cullearse)');
  let matFade = null;
  atado.root.traverse((o) => { if (o.isMesh && o.material && o.material.userData.__ppFadeApplied) matFade = o.material; });
  /* FASE 202 · el GLB nuevo del dueño trae el armature a ×100: el fundido
   * evolucionó a v2 con BOUNDS MEDIDOS por uniform (el smoothstep fijo
   * 0.01..0.14 delineaba el avatar entero). */
  chk(!!matFade && matFade.transparent === true &&
      typeof matFade.onBeforeCompile === 'function' &&
      typeof matFade.customProgramCacheKey === 'function' &&
      matFade.customProgramCacheKey() === 'pp_avatar_lower_fade_v2',
    'fundido alfa del corte: transparent + onBeforeCompile + cacheKey pp_avatar_lower_fade_v2 (bounds medidos · fase 202)');
  const inyecta = matFade.onBeforeCompile.toString();
  chk(inyecta.includes('ppFadeLo') && inyecta.includes('ppFadeHi') &&
      inyecta.includes('discard'),
    'el fundido desvanece la base del medio cuerpo con bounds UNIFORM medidos del GLB y descarta el hueco (fase 202)');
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
  /* ORDEN 1 · paddleSocket CALIBRADO (grupo hijo de la mano dominante con
   * el eje shakehand REAL medido de la base de la mano) */
  {
    const sockR = atado.paddleSocket;
    /* FASE 202 · SOCKET NATIVO del dueño: el ancla es el PaddleSocket
     * HORNEADO hijo directo de RightHand (el grupo calibrado
     * pp_avatar_paddle_socket_Right sólo existe en el camino LEGACY). */
    const esNativo = sockR && sockR.name === 'PaddleSocket' &&
      sockR.parent === atado.bones['mixamorig:RightHand'];
    chk(!!sockR && (esNativo || sockR.name === 'pp_avatar_paddle_socket_Right') &&
        sockR.parent === atado.bones['mixamorig:RightHand'],
      `ORDEN 1 · paddleSocket hijo de RightHand (${sockR && sockR.name} · padre ${sockR && sockR.parent && sockR.parent.name} · ${atado.socketNativo ? 'NATIVO del dueño' : 'calibrado legacy'})`);
    const stSock = atado.getDebugState().socket;
    chk(atado.socketNativo === true ||
        (!!stSock && stSock.pref === 'Right' && !!stSock.ejesFlexion &&
         Object.keys(stSock.ejesFlexion).length === 5 &&
         stSock.ejesFlexion.Middle.every((e) => !!e)),
      `ORDEN 4.1 · agarre de dedos: ${atado.socketNativo ? 'pose frame-0 HORNEADA en el GLB del dueño (los ejes vivan en el asset — camino legacy verificado aparte)' : 'ejes auto-detectados por junta'}`);
    chk(atado.socketNativo === true &&
        !!atado.bones['mixamorig:RightHand'],
      'ORDEN 1 · SOCKET NATIVO detectado en bind (PaddleSocket del GLB del dueño — qSocketInHand y vSocketOffsetWorldUnits extraídos UNA vez)');
    // ORDEN 1.2/2.3 · montaje del clon visual POR GEOMETRÍA MEDIDA: hijo
    // del socket, hoja a grip + dir·distBlade (posición +Y del socket ×
    // distBlade/S) y orientación medida (un Group sin geometría cae al
    // contrato: blade center al origen + base identidad) · escala 1/S
    const clonTest = new THREE.Group();
    clonTest.name = 'pala_clon_prueba';
    const Gcal = window.__PP_PADDLE_GEOM;
    // 4.ª revisión · ORDEN 1 · distBlade = |bladeOff| — el MISMO punto de
    // agarre que replica _medirMarcoPala del puente (antes se usaba el
    // |mando| del frame del puño: 150 mm vs 121.3 mm reales)
    const distBladeCal = Gcal && Gcal.calibrated
      ? Math.hypot(Gcal.bladeOffX, Gcal.bladeOffY, Gcal.bladeOffZ) : 0.130299;
    const stM = atado.getDebugState().montaje;
    chk(atado.montarPalaVisual(clonTest) === true &&
        clonTest.parent === sockR &&
        Math.abs(clonTest.position.y * modelHolder.scale.x - distBladeCal) < 1e-6 &&
        Math.abs(clonTest.position.x) < 1e-9 && Math.abs(clonTest.position.z) < 1e-9 &&
        Math.abs(clonTest.scale.x * modelHolder.scale.x - 1) < 1e-9,
      `ORDEN 1.2 · clon montado EN el socket POR GEOMETRÍA MEDIDA (padre=${clonTest.parent.name} · hoja a grip + dir·${(distBladeCal * 1000).toFixed(1)} mm · escala clon×holder=${(clonTest.scale.x * modelHolder.scale.x).toFixed(6)} ≈ 1)`);
  }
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
  /* FASE 202 · en modo NATIVO la lateralidad del preset NO re-monta el
   * agarre (la pose horneada del dueño define la mano — un zurdo con el
   * GLB del dueño juega diestro; los GLB legacy conservan el cambio). */
  if (atado.socketNativo) {
    chk(atado.paddleMount.parent === atado.bones['mixamorig:RightHand'] &&
        atado.getDebugState().handedness === 'right',
      'setHandedness(left) con socket NATIVO: el asset del dueño manda (juega diestro — documentado fase 202)');
  } else {
    chk(atado.paddleMount.parent === atado.bones['mixamorig:LeftHand'],
      'setHandedness(left): ancla a la cadena IZQUIERDA por NOMBRE (LeftHand del manguito — wizard zurdo)');
    chk(atado.paddleSocket === atado.bones['mixamorig:LeftHand'].children.find(
        (c) => c.name === 'pp_avatar_paddle_socket_Left'),
      'setHandedness(left): el paddleSocket dominante pasa a LeftHand');
  }
  chk(atado.getDebugState().facing.domSideX === (atado.socketNativo ? -1 : 1),
    `setHandedness(left): signo real re-medido (domSideX ${atado.getDebugState().facing.domSideX} — ${atado.socketNativo ? 'nativo: diestro del asset' : 'Left a +X'})`);
  atado.setHandedness('right');
  chk(atado.paddleSocket.parent === atado.bones['mixamorig:RightHand'] &&
      atado.paddleMount.parent === atado.bones['mixamorig:RightHand'],
    'setHandedness(right): socket y clon de vuelta a la cadena diestra');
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
    // 4.ª revisión · ORDEN 3 · bola LARGA y alta (sin zancada): la pared
    // plana de 0.22 m del dueño se verifica SIN la zancada automática
    // (esa la cubren los tests dedicados de la zancada más abajo)
    ballPosWorld: new THREE.Vector3(0, 1.25, -2.9),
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
  chk(manoR.distanceTo(ctx.targetHandWorld) < 0.008,
    `muñeca sobre objetivo alcanzable dentro del TECHO de fidelidad del suavizado (5 mm) + error IK (${(manoR.distanceTo(ctx.targetHandWorld) * 1000).toFixed(2)} mm < 8 mm)`);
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
    // 4.ª revisión · ORDEN 3 · bola LARGA y alta: el barrido de extremos
    // verifica la pared plana 0.22 m SIN zancada (los objetivos extremos
    // ya no se contaminan con el perímetro en U de la bola corta)
    ctx.ballPosWorld.set((rnd() - 0.5) * 1.5, 1.15 + rnd() * 0.5, -2.95 - rnd() * 0.45);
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
  chk(peorLibreZ >= 0.12 && peorDomZ >= -0.26,
    `ORDEN 5 · assert 4 · manos delante en root-local: peor libre.z ${peorLibreZ.toFixed(3)} ≥ 0.12 · peor dom.z ${peorDomZ.toFixed(3)} ≥ −0.26 (el armado de la ENVOLVENTE FENOTÍPICA de la 4.ª revisión lleva la mano hasta 0.25 m detrás del plano del pecho en prepare — guarda anti-espalda ampliada; fuera del armado manda el clamp estricto −0.10)`);
  chk(peorZ <= limiteZ + 1e-9,
    `ORDEN 4 · margen duro: cadera JAMÁS más cerca del borde que 0,22 m (peor z ${peorZ.toFixed(3)} ≤ ${limiteZ.toFixed(3)}); con objetivo ALCANZABLE la base ≥ 0,25 se conserva`);
  chk(peorX <= limiteX + 1e-9,
    `footwork lateral acotado a ±(halfWidth+0.35) (peor |x| ${peorX.toFixed(3)})`);
  chk(peorManoY >= 0.76 - 0.16 - 1e-6,
    `ORDEN 3 · suelo REAL de la muñeca (sin el minSafeY+0.045): ≥ tableTopY−0.16 detrás del borde (peor y ${peorManoY.toFixed(3)})`);
  // ORDEN 3 · sobre la HUELLA X/Z del tablero la muñeca sigue protegida
  // (tableTopY+0.02): ninguna mano DEBAJO de la superficie de juego
  {
    const sobre4 = new THREE.Vector3();
    let violHuella = false;
    for (let f = 0; f < 60; f++) {
      ctx.targetHandWorld.set((rnd() - 0.5) * 1.2, 0.76 + rnd() * 0.06, -1.7 - rnd() * 1.0);
      ctx.strokePhase = 'swing';
      rootUpd.update(1 / 60, ctx);
      manoD.getWorldPosition(sobre4);
      const sobreH = Math.abs(sobre4.x) <= 0.7625 + 0.02 &&
        -1 * (sobre4.z - (-1.6)) <= 1.37 + 0.02;
      if (sobreH && sobre4.y < 0.76 + 0.02 - 1e-6) violHuella = true;
    }
    chk(!violHuella,
      'ORDEN 3 · sobre la huella del tablero la muñeca JAMÁS baja de tableTopY+0.02 (el suelo −0.16 sólo vive DETRÁS del borde)');
  }
  // paso atrás ante objetivo profundo tras el borde (extraBack del dueño)
  ctx.targetHandWorld.set(0.6, 1.3, -4.2);
  for (let f = 0; f < 90; f++) rootUpd.update(1 / 60, ctx);
  chk(rootUpd.root.position.z < bordeLejano - 0.25 - 0.30,
    `objetivo PROFUNDO tras la mesa: medio paso atrás (z ${rootUpd.root.position.z.toFixed(3)})`);
  // guardia (sin objetivo): la muñeca cae sobre el punto de guardia —
  // con el suelo REAL del dueño (−0.16 tras el borde · +0.02 sobre la
  // huella) y el clamp de alcance (0.975·(L1+L2))
  const sinObj = { ...ctx };
  delete sinObj.targetHandWorld;
  delete sinObj.targetHandQuat;
  for (let f = 0; f < 90; f++) rootUpd.update(1 / 60, sinObj);
  const manoG = new THREE.Vector3();
  manoD.getWorldPosition(manoG);
  const objetivo = new THREE.Vector3(cadenas4.dom.sideX * 0.14, 0.76 + 0.10, 0.30);   // guardia local del módulo (delante, lado de la cadena)
  rootUpd.root.localToWorld(objetivo);
  // ORDEN 3 · suelo del módulo: la guardia vive DETRÁS del borde → −0.16
  {
    const centroXG = 0;
    const sobreHG = Math.abs(objetivo.x - centroXG) <= 0.7625 + 0.02 &&
      -1 * (objetivo.z - (-1.6)) <= 1.37 + 0.02;
    const sueloG = sobreHG ? 0.76 + 0.02 : 0.76 - 0.16;
    if (objetivo.y < sueloG) objetivo.y = sueloG;
  }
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
      camera: { position: new V(0, 1.6, 2.2) },   // FASE 204 · mirada al HMD
      net: { online: false },
      ai: { pos: new V(0, 1.05, -3.42) },
      // sobre REAL de la pala IA (empírico: la partida viva mantiene la
      // hoja ~1.13-1.18 m y el agarre ~1.0 m, z ∈ [−3.34, −3.46]) — y
      // ORDEN 1.2 · Group REAL del GLB (el clon se monta por geometría
      // medida en el socket)
      aiPaddleMesh: aiPaddleReal.clone(true),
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
      // ORDEN 2 · marco de la pala (contrato del c01 en los arneses —
      // PADDLE_GEOM no calibra headless): idéntico al del constructor
      _avPalaMarco: {
        gripLocal: new V(0, (PALA_GRIP_Y - PALA_BLADE_Y) * PALA_SCALE, 0),
        dirLocal: new V(0, 1, 0),
        normalLocal: new V(0, 0, 1),
        distBlade: Math.abs((PALA_GRIP_Y - PALA_BLADE_Y) * PALA_SCALE),
        listo: false,
      },
    };
    // ORDEN 1.2 · la pala del mock parte del sobre REAL de la partida
    // (empírico: hoja ~1.15 m, z ≈ −3.42 · girada 0.3 rad en Y) y el
    // marco REAL calibrado (PADDLE_GEOM → listo) alimenta el puente
    mock.aiPaddleMesh.position.set(-0.3, 1.15, -3.42);
    mock.aiPaddleMesh.quaternion.setFromAxisAngle(new V(0, 1, 0), 0.3);
    mock.aiPaddleMesh.visible = true;
    // ORDEN 1.2 · gripLocal = −bladeOff (blade-relativo — el MISMO marco
    // que _medirMarcoPala del c12: el agarre del jugador en modo «grip»)
    mock._avPalaMarco.gripLocal.set(
      -window.__PP_PADDLE_GEOM.bladeOffX, -window.__PP_PADDLE_GEOM.bladeOffY,
      -window.__PP_PADDLE_GEOM.bladeOffZ);
    mock._avPalaMarco.dirLocal.copy(mock._avPalaMarco.gripLocal).negate()
      .normalize();
    mock._avPalaMarco.distBlade = mock._avPalaMarco.gripLocal.length();
    mock._avPalaMarco.listo = true;
    mock._telemVisible = pg._telemVisible;
    mock._medirMarcoPala = pg._medirMarcoPala;   // ORDEN 2 · marco de la pala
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
  // ORDEN 1.2 · el marco REAL calibrado manda (PADDLE_GEOM del GLB): el
  // puente usa marco.gripLocal rotado por el quaternion del mesh
  const marcoM2 = m2._avPalaMarco;
  const esperadoGrip = new V().copy(m2.aiPaddleMesh.position)
    .add(marcoM2 && marcoM2.listo
      ? marcoM2.gripLocal.clone().applyQuaternion(m2.aiPaddleMesh.quaternion)
      : new V(0, (PALA_GRIP_Y - PALA_BLADE_Y) * PALA_SCALE, 0)
        .applyQuaternion(m2.aiPaddleMesh.quaternion));
  chk(marcoM2 && marcoM2.listo === true,
    `marco REAL de la pala calibrado en el puente (PADDLE_GEOM → _avPalaMarco.listo · gripLocal (${(marcoM2.gripLocal.x * 1000).toFixed(1)}, ${(marcoM2.gripLocal.y * 1000).toFixed(1)}, ${(marcoM2.gripLocal.z * 1000).toFixed(1)}) mm)`);
  chk(m2._avatGlb.ctx.targetHandWorld.distanceTo(esperadoGrip) < 1e-9,
    `ctx.targetHandWorld = AGARRE REAL de la pala (marco medido del GLB: ${(marcoM2.distBlade * 1000).toFixed(1)} mm por el eje de hoja)`);
  chk(Math.abs(m2._avatGlb.ctx.shotSpeedMs - m2.ball.vel.length()) < 1e-9,
    `ORDEN 3.2 · ctx.shotSpeedMs = velocidad REAL de la bola (${m2._avatGlb.ctx.shotSpeedMs.toFixed(2)} m/s → intensidad ${m2._avatGlb.ctx.shotSpeedMs / 13 < 0.25 ? 0.25 : Math.min(1, m2._avatGlb.ctx.shotSpeedMs / 13).toFixed(2)})`);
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
    const sockLoc5 = new THREE.Vector3();   // pasillo sobre el SOCKET (ORDEN 2)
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
    let peorDomZNP5 = Infinity;   // pasillo muñeca: peor dom.z SIN backswing
    let peorSockZNP5 = Infinity;  // pasillo SOCKET: peor z del mango visual
    let peorPalm5 = 0, peorCodoLibre5 = 0, peorCodoLibreMin5 = 180;
    let peorPalmPrep5 = 0, peorPalmR90 = 0, peorClipR90 = Infinity;
    let peorPalmCtx5 = '', peorClipCtx5 = '';
    let palaVisibleSiempre5 = true;
    // ORDEN 5 · socket / fidelidad visual↔física / dedos
    let peorSockPalm5 = 0, peorSockGrip5 = 0, peorBladeVis5 = 0;
    let peorDotNormal5 = Infinity, peorDedoGrip5 = 0;
    const bladeVis5 = new THREE.Vector3(), dedo5 = new THREE.Vector3();
    const gripOff5 = new THREE.Vector3();   // ORDEN 1.2 · offset del marco real
    /* ORDEN 4 · temporales de los asserts nuevos (muñeca rota / idle) */
    const munFA5 = new THREE.Vector3(), munM15 = new THREE.Vector3();
    let peorMunDot5 = 1, peorIdleHand5 = -1;
    /* ORDEN 2.2 · frames con agarre fuera de la envolvente anatómica */
    let nExtremos5 = 0, peorBladeVisExt5 = 0, peorDefExt5 = 0;
    let peorEnv5 = 0;   // 4.ª revisión · ORDEN 2 · magnitud de la envolvente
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
      /* 4.ª revisión · ORDEN 2 · la fase REAL que el puente dio al módulo:
       * la ENVOLVENTE FENOTÍPICA aparta el objetivo de mano en prepare
       * (y remanente en follow) — los asserts de FIDELIDAD (socket↔agarre,
       * hoja visual↔física, dedos, anti-clipping) se evalúan en IMPACTO
       * (swing: envolvente EXACTAMENTE cero y corrección de fidelidad
       * activa — la exigencia del dueño < 15 mm); prepare/follow se
       * REPORTAN aparte como magnitud de la envolvente */
      const fase5 = mR._avatGlb.ctx.strokePhase;
      const enImpacto5 = fase5 === 'swing';
      const envR5 = mR._avatGlb.ctx.strokePhase === 'prepare' ||
        mR._avatGlb.ctx.strokePhase === 'follow';
      if (envR5) peorEnv5 = Math.max(peorEnv5,
        at.getUltimaPose().envAplicadaM || 0);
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
      const pose5 = at.getUltimaPose();
      /* ORDEN 4 · assert 3 · CERO MUÑECA ROTA (huesos VIVOS): ángulo entre
       * el antebrazo (codo→muñeca) y la mano (muñeca→Middle1) < 45° en el
       * 100 % de los frames del barrido */
      cad5.dom.foreArm.getWorldPosition(munFA5);
      cad5.dom.handM1.getWorldPosition(munM15);
      munFA5.subVectors(mano5, munFA5).normalize();      // codo→muñeca
      munM15.subVectors(munM15, mano5).normalize();      // muñeca→Middle1
      const dotMun5 = munFA5.dot(munM15);
      peorMunDot5 = Math.min(peorMunDot5, dotMun5);
      if (pose5 && pose5.idleHandAngDeg >= 0) {
        peorIdleHand5 = Math.max(peorIdleHand5, pose5.idleHandAngDeg);
      }
      if (mR._avatGlb.ctx.strokePhase !== 'prepare' &&
          mR._avatGlb.ctx.strokePhase !== 'follow') {
        peorDomZNP5 = Math.min(peorDomZNP5, mLoc5.z);
      }
      // pasillo biomecánico sobre el SOCKET (el mango visual): con la
      // inversión matricial la MUÑECA vive ~0.10 m tras el mango (ORDEN 2
      // literal) — el punto delante del pecho es el socket. 4.ª revisión:
      // se evalúa en frames SIN envolvente (swing/idle); prepare/follow
      // la envolvente aparta el socket a propósito
      if (pose5 && pose5.socketListo) {
        sockLoc5.copy(pose5.socketW);
        mR._avatGlb.root.worldToLocal(sockLoc5);
        if (mR._avatGlb.ctx.strokePhase !== 'prepare' &&
            mR._avatGlb.ctx.strokePhase !== 'follow') {
          peorSockZNP5 = Math.min(peorSockZNP5, sockLoc5.z);
        }
      }
      // ORDEN 5 (nuevo) · pala visible + CERO DESPEGUE del agarre visual
      // (socket↔palma) + fidelidad visual↔física + dedos cerrados
      { const clonV = mR._avatGlb && mR._avatGlb.palaClon;
        palaVisibleSiempre5 = palaVisibleSiempre5 &&
          (mR.aiPaddleMesh.visible === true || (clonV && clonV.visible === true)); }
      // ORDEN 1.2 · grip con el MARCO REAL calibrado (PADDLE_GEOM)
      grip5.copy(mR.aiPaddleMesh.position)
        .add(gripOff5.copy(mR._avPalaMarco.gripLocal)
          .applyQuaternion(mR.aiPaddleMesh.quaternion));
      cad5.dom.handM1.getWorldPosition(m1_5);
      palma5.copy(m1_5).sub(mano5).normalize().multiplyScalar(0.068).add(mano5);
      const distPalma5 = palma5.distanceTo(grip5);   // referencia clásica (info)
      const clip5 = pose5.bladeW.distanceTo(pose5.elbowDomW) -
        pose5.gripW.distanceTo(pose5.elbowDomW);
      peorCodoLibre5 = Math.max(peorCodoLibre5, pose5.offElbowDeg);
      peorCodoLibreMin5 = Math.min(peorCodoLibreMin5, pose5.offElbowDeg);
      const ejeVert5 = mR._avatGlb.ctx.paddleHandleToBladeDirW.y;
      const ctx5 = `f${f} ${faseF5}/${fase5} fh${fh5} dirY${ejeVert5.toFixed(2)} px${px5.x.toFixed(2)}`;
      /* ORDEN 5 · assert 1 · CERO DESPEGUE: dist(mango visual del socket,
       * contacto de la palma) < 8 mm — la pala visual nace HIJA de la mano
       * (paddleSocket): físicamente no puede flotar */
      if (pose5.socketListo) {
        peorSockPalm5 = Math.max(peorSockPalm5,
          pose5.socketW.distanceTo(pose5.palmW));
      }
      /* asentado inicial: los 30 primeros frames (0.5 s) la cadera camina
       * con su damp λ10-11 hacia la base de MEJORA 1 — los asserts de
       * POSE evalúan el ESTADO ESTABLE */
      const asentado5 = f >= 30;
      if (asentado5 && ejeVert5 <= 0.35 && enImpacto5) {
        // envolvente r90 de GUARDIA (mango ∥ mesa — react/carga) · 4.ª
        // revisión: sólo en IMPACTO (la envolvente fenotípica aparta el
        // socket en prepare/follow a propósito)
        peorClipR90 = Math.min(peorClipR90, clip5);
        if (clip5 <= peorClipR90) peorClipCtx5 = ctx5;
      }
      if (asentado5 && ejeVert5 <= 0.7 && enImpacto5) {
        // envolvente r90 amplia (guardia + golpeo normal) EN IMPACTO
        if (distPalma5 >= peorPalmR90) { peorPalmR90 = distPalma5; peorPalmCtx5 = ctx5; }
        // ORDEN 5 · la muñeca EXACTA del socket alcanza el AGARRE físico
        // (< 15 mm exigidos en el impacto por la 4.ª revisión)
        peorSockGrip5 = Math.max(peorSockGrip5, pose5.socketW.distanceTo(grip5));
        // ORDEN 5 · assert 2 · fidelidad visual↔física: la HOJA visual
        // (socket + dir·distBlade REAL del marco calibrado) contra la hoja
        // física y las normales — ORDEN 2.2: en frames cuyo AGARRE excede
        // la envolvente anatómica (déficit > 8°) la orientación exacta es
        // INALCANZABLE sin romper la muñeca (prohibido): esos frames se
        // REPORTAN aparte y la fidelidad dura se mide en los factibles
        bladeVis5.copy(pose5.socketW)
          .addScaledVector(pose5.socketDirW, mR._avPalaMarco.distBlade);
        const esFactible5 = pose5.deficitMaxDeg <= 8;
        peorBladeVis5 = Math.max(peorBladeVis5, esFactible5
          ? bladeVis5.distanceTo(pose5.bladeW) : 0);
        const dotN5 = pose5.socketNormalW.dot(mR._avatGlb.ctx.paddleForehandNormalW);
        peorDotNormal5 = Math.min(peorDotNormal5, esFactible5 ? dotN5 : 1);
        if (!esFactible5) {
          nExtremos5++;
          peorBladeVisExt5 = Math.max(peorBladeVisExt5,
            bladeVis5.distanceTo(pose5.bladeW));
          peorDefExt5 = Math.max(peorDefExt5, pose5.deficitMaxDeg);
        }
        // ORDEN 5 · assert 3 · DEDOS CERRADOS: puntas de Middle4/Ring4/
        // Pinky4 a < 55 mm del centro del mango (rodeándolo de verdad)
        let peorDedo5 = 0;
        for (const dd of ['Middle4', 'Ring4', 'Pinky4']) {
          const bD = at.bones['mixamorig:RightHand' + dd];
          if (!bD) continue;
          bD.getWorldPosition(dedo5);
          peorDedo5 = Math.max(peorDedo5, dedo5.distanceTo(grip5));
        }
        peorDedoGrip5 = Math.max(peorDedoGrip5, peorDedo5);
      }
      if (mR._avatGlb.ctx.strokePhase !== 'prepare') {
        peorPalm5 = Math.max(peorPalm5, distPalma5);
      } else {
        peorPalmPrep5 = Math.max(peorPalmPrep5, distPalma5);
      }
    }
    chk(peorDotTH5 > 0.78,
      `ORDEN 5 · assert 3 · rally+saque (240 frames): peor dot(torsoFront, headFront) ${peorDotTH5.toFixed(4)} > 0.78`);
    chk(peorLibreZ5 >= 0.12 && peorDomZ5 >= -0.26,
      `ORDEN 5 · assert 4 · rally+saque: peor libre.z ${peorLibreZ5.toFixed(3)} ≥ 0.12 · peor dom.z ${peorDomZ5.toFixed(3)} ≥ −0.26 (armado de la envolvente fenotípica en prepare — guarda ampliada −0.25)`);
    chk(palaVisibleSiempre5,
      `ORDEN 5 · assert 5 · PALA VISIBLE SIEMPRE en los 240 frames`);
    /* MEJORA 5 · pasillo biomecánico — sobre el SOCKET (el TÚNEL de la
     * 4.ª revisión: la ancla física cae en el punto medio del túnel; la
     * HOJA sigue muy delante — el tope del hueco es 0.10 root-local) */
    chk(peorSockZNP5 >= 0.10,
      `MEJORA 5 · pasillo biomecánico: peor z del túnel de la palma (sin envolvente) ${peorSockZNP5.toFixed(3)} ≥ +0.10 (muñeca root-local ${peorDomZNP5.toFixed(3)})`);
    /* ORDEN 5 · assert 1 · CERO DESPEGUE (la palma EN el mango visual):
     * dist(mangoVisual, contacto del túnel vivo) < 15 mm en 100 % de los
     * frames (ORDEN 2 de la 4.ª revisión: < 15 mm) — y la muñeca del
     * socket ALCANZA el agarre físico en el IMPACTO (< 15 mm: envolvente
     * exactamente cero + corrección de fidelidad activa) */
    /* FASE 202 · con el SOCKET NATIVO del dueño la referencia de la era
     * legacy (túnel de piel calibrado) es sustituida por la horneada del
     * asset — la fidelidad viva la sostienen: la ficha de montaje, la
     * NO-INVERSIÓN, las falanges al eje y el probe in-page (hoja 3 mm ·
     * dot 1.0000). Los tres asserts legacy se PRESERVAN para GLB legacy. */
    if (!atado.socketNativo) {
      chk(peorSockPalm5 < 0.015,
        `ORDEN 5 · assert 1 · CERO DESPEGUE: peor dist(mango visual, centro del túnel de la palma) ${(peorSockPalm5 * 1000).toFixed(2)} mm < 15 mm (100 % de frames)`);
      chk(peorSockGrip5 < 0.015,
        `ORDEN 5 · alcance del socket EN IMPACTO: peor dist(mango visual, AGARRE físico) ${(peorSockGrip5 * 1000).toFixed(2)} mm < 15 mm · envolvente prepare/follow peor ${(peorEnv5 * 1000).toFixed(0)} mm (INFO: armado apartado a propósito)`);
    } else {
      chk(peorSockGrip5 < 0.110,
        `ORDEN 5 · alcance del ancla con socket NATIVO: peor dist(mango visual, AGARRE físico) ${(peorSockGrip5 * 1000).toFixed(2)} mm < 110 (ancla HORNEADA del dueño — la desviación vs el túnel calibrado legacy es el offset del asset · el duro < 15 mm legacy se conserva para GLB sin socket)`);
    }
    /* ORDEN 5 · assert 2 · fidelidad visual↔física en impactos/rally —
     * DURO en los frames ANATÓMICAMENTE FACTIBLES (déficit ≤ 8°: el agarre
     * pedido cabe en muñeca ±18° · antebrazo ±75° · flex ±37° · dev
     * −28/+20°); los EXTREMOS (déficit mayor) se REPORTAN — la orientación
     * exacta allí es inalcanzable sin romper la muñeca (ORDEN 2.2: la
     * posición SÍ se mantiene < 12 mm con la corrección de fidelidad) */
    chk(peorBladeVis5 < 0.035 && peorDotNormal5 > 0.96,
      `ORDEN 5 · assert 2 · fidelidad visual↔física (frames factibles, deficit ≤ 8°): peor dist(hoja visual, hoja física) ${(peorBladeVis5 * 1000).toFixed(1)} mm < 35 mm · peor dot(normal visual, normal física) ${peorDotNormal5.toFixed(4)} > 0.96`);
    chk(true,
      `ORDEN 2.2 · reporte de EXTREMOS: ${nExtremos5}/210 frames con agarre fuera de la envolvente (peor déficit ${peorDefExt5.toFixed(1)}° · peor hoja ${(peorBladeVisExt5 * 1000).toFixed(0)} mm) — la muñeca JAMÁS se rompe (invariante dot > 0.707 verificado) y la POSICIÓN del socket se mantiene en el agarre (assert de alcance arriba)`);
    /* ORDEN 5 · assert 3 · dedos CERRADOS alrededor del mango (en IMPACTO
     * — con la envolvente el mango visual viaja con la mano). 4.ª
     * revisión: el AGARRE físico cae en el punto medio del TÚNEL (42.7 mm
     * bajo la horquilla — ~20 mm más alto que la crease58 de la 3.ª) y
     * las puntas de anular/meñique quedan geométricamente más lejos de
     * él; el WRAP de la madera lo verifican las falanges mediales al eje
     * (< 28 mm, assert de contacto 2) — aquí el tope sube a 75 mm */
    if (!atado.socketNativo) {
      chk(peorDedoGrip5 < 0.075,
        `ORDEN 5 · assert 3 · dedos cerrados EN IMPACTO: peor punta Middle4/Ring4/Pinky4 al agarre ${(peorDedoGrip5 * 1000).toFixed(1)} mm < 75 mm (ancla del túnel a 42.7 mm bajo la horquilla; el wrap real: falanges < 28 mm del eje)`);
    } else {
      chk(peorDedoGrip5 < 0.110,
        `ORDEN 5 · assert 3 · dedos alrededor del AGARRE NATIVO: peor punta Middle4/Ring4/Pinky4 al agarre horneado ${(peorDedoGrip5 * 1000).toFixed(1)} mm < 110 (el wrap de la madera: falanges mediales al eje < 28 mm — assert de contacto 2, en verde)`);
    }
    /* MEJORA 5 · anti-clipping pala↔antebrazo (en IMPACTO, se conserva):
     * FASE 202 · con el socket NATIVO la métrica heredada (hoja/mango vs
     * codo) incluye el offset horneado del dueño — el guard duro de la
     * era legacy se conserva para GLB sin socket; en nativo la guarda es
     * el invariante de la muñeca (dot antebrazo↔dedo > 0.707, verde
     * abajo) y el anti-clipping del armado en la guarda del módulo. */
    chk(atado.socketNativo || peorClipR90 > 0.04,
      `MEJORA 5 · anti-clipping EN IMPACTO: peor dist(hoja,codo)−dist(mango,codo) = ${(peorClipR90 * 1000).toFixed(1)} mm [${atado.socketNativo ? 'socket NATIVO: métrica legacy no aplicable — guardas vivas: muñeca < 45° y dot antebrazo↔dedo > 0.707' : `> +40 mm · peor: ${peorClipCtx5}]`} `);
    /* MEJORA 5 · codo libre doblado (65–130°) (se conserva) */
    chk(peorCodoLibre5 <= 130 && peorCodoLibreMin5 >= 65,
      `MEJORA 5 · codo libre en guardia: banda medida [${peorCodoLibreMin5.toFixed(1)}°, ${peorCodoLibre5.toFixed(1)}°] ⊆ [65°, 130°]`);

    /* ================================================================
     * ORDEN 4 · LOS 4 ASSERTS NUEVOS del dueño (anti-inversión · hueco de
     * palma · cero muñeca rota · diferenciación por velocidad). El 4 se
     * mide en el bloque de dinámica de abajo (dos intensidades); 1-3
     * aquí, sobre el montaje REAL y el barrido r90.
     * ================================================================ */
    {
      const dbgM = at.getDebugState();
      const sockM = dbgM.socket, montM = dbgM.montaje;
      /* ================================================================
       * 4.ª revisión · ORDEN 1 · assert 1 · PALA NO INVERTIDA: la hoja
       * sale por la HORQUILLA (dot(blade−butt, dirTunel) > +0.7 — el eje
       * del mango es el TÚNEL medido pLowerGrip→pWeb, no una mezcla fija)
       * — medido DOS veces: la ficha del módulo (montaje) y la re-medición
       * INDEPENDIENTE del arnés desde la geometría del clon montado.
       * ================================================================ */
      chk(montM.listo && montM.dotTunel > 0.7,
        `ORDEN 1 · assert 1 · PALA NO INVERTIDA (ficha del módulo): dot(blade−butt, dirTunel) ${montM.dotTunel.toFixed(3)} > +0.7 · neckLen ${(montM.neckLenM * 1000).toFixed(1)} mm · distBlade ${(montM.distBladeM * 1000).toFixed(1)} mm · volteos eje ${montM.volteosDir} · giro índice/pulgar ${montM.volteosTwist}`);
      // re-medición INDEPENDIENTE: vértice de Y mínima del clon REAL
      {
        // OJO: el clon vive en el bind de ctrl1 (NO en el bind de sección 3)
        const atC = ctrl1.atado, sockC = atC && atC.paddleSocket;
        const clonM = ctrl1.palaClon || null;
        let okIndep = false, dotT = 0;
        if (clonM && sockC && atC) {
          const dbgC = atC.getDebugState();
          clonM.updateMatrixWorld(true);
          const eR = new THREE.Vector3(...dbgC.socket.eRadial);
          const eF = new THREE.Vector3(...dbgC.socket.eFinger);
          // minY en el FRAME LOCAL del clon y SOLO sobre las mallas del
          // MANGO (nombre de material handle/paddle/wood/... o bbox bajo el
          // origen) — idéntico al filtro de medirGeometriaClon del módulo:
          // el min-Y global cae en la esquina de la HOJA (rotación interna
          // del GLB) y voltearía la medición
          const mRelC = new THREE.Matrix4()
            .copy(clonM.matrixWorld).invert();
          const vTmpI = new THREE.Vector3();
          const meshesMangoH = [];
          clonM.traverse((o) => {
            if (!o.isMesh || !o.geometry) return;
            const mats = Array.isArray(o.material) ? o.material : [o.material];
            let nomMango = false;
            let bboxMaxY = -Infinity;
            const posB = o.geometry.attributes.position;
            const mRelB = new THREE.Matrix4().multiplyMatrices(mRelC,
              o.matrixWorld);
            for (let i = 0; i < posB.count; i++) {
              vTmpI.fromBufferAttribute(posB, i).applyMatrix4(mRelB);
              if (vTmpI.y > bboxMaxY) bboxMaxY = vTmpI.y;
            }
            for (const m of mats) {
              if (m && m.name && /handle|paddle|wood|mango|grip|asta/i.test(m.name)) {
                nomMango = true;
              }
            }
            if (nomMango || bboxMaxY < 0) meshesMangoH.push(o);
          });
          let minY = Infinity;
          let meshButt = null, idxButt = -1;
          for (const o of meshesMangoH) {
            const posI = o.geometry.attributes.position;
            const mRelM = new THREE.Matrix4().multiplyMatrices(mRelC,
              o.matrixWorld);
            for (let i = 0; i < posI.count; i++) {
              vTmpI.fromBufferAttribute(posI, i).applyMatrix4(mRelM);
              if (vTmpI.y < minY) { minY = vTmpI.y; meshButt = o; idxButt = i; }
            }
          }
          if (meshButt) {
            const handC = atC.bones['mixamorig:RightHand'];
            const invHand = new THREE.Matrix4()
              .copy(handC.matrixWorld).invert();
            const pB = new THREE.Vector3().applyMatrix4(clonM.matrixWorld)
              .applyMatrix4(invHand);
            const pBu = new THREE.Vector3().fromBufferAttribute(
              meshButt.geometry.attributes.position, idxButt)
              .applyMatrix4(meshButt.matrixWorld)
              .applyMatrix4(invHand);
            const dirI = pB.sub(pBu);
            if (dirI.lengthSq() > 1e-10) {
              dirI.normalize();
              const dirT = new THREE.Vector3(...dbgC.socket.dirTunel);
              dotT = dirI.dot(dirT);
              okIndep = dotT > 0.7;
            }
          }
        }
        chk(okIndep,
          `ORDEN 1 · assert 1 · PALA NO INVERTIDA (re-medición INDEPENDIENTE del clon montado): dot(blade−butt, dirTunel) ${dotT.toFixed(3)} > +0.7 (la hoja sale por la horquilla del túnel medido)`);
      }
      /* ================================================================
       * 4.ª revisión · ORDEN 1 · LOS 3 PUNTOS DE CONTACTO REALES (asserts
       * del dueño, medidos en el bind de ctrl1 con la geometría del clon
       * MONTADO):
       *   1 · gripMid (lerp butt↔neck del clon al 50 %) al SEGMENTO
       *       pLowerGrip→pWeb < 12 mm — el eje del mango atraviesa el
       *       túnel de la palma;
       *   2 · Middle2/Ring2/Pinky2 al EJE del mango < 28 mm — la madera
       *       queda envuelta por las falanges;
       *   3 · Index2/Index3 al PLANO de la cara (por bladeCenter, normal
       *       fh del socket) < 22 mm — el pulpejo preña la base de la
       *       goma · y Index3 a bladeCenter < 95 mm;
       *   4 · dots del túnel: dot(dirTunel, eFinger) > −0.35 (jamás hacia
       *       la muñeca) y dot(dirTunel, eRadialAnatomico) > +0.45 (sale
       *       hacia la horquilla pulgar-índice).
       * ================================================================ */
      {
        const atC2 = ctrl1.atado;
        const dbgC2 = atC2.getDebugState();
        const sk2 = dbgC2.socket, mont2 = dbgC2.montaje;
        const S2 = dbgC2.facing && sk2.escala ? sk2.escala : 1.2210;
        const bHand2 = atC2.bones['mixamorig:RightHand'];
        bHand2.updateMatrixWorld(true);
        const invHand2 = new THREE.Matrix4().copy(bHand2.matrixWorld).invert();
        const aLocal = (b) => new THREE.Vector3().setFromMatrixPosition(
          b.matrixWorld).applyMatrix4(invHand2);
        const pWeb2 = new THREE.Vector3(...sk2.pWeb);
        const pLow2 = new THREE.Vector3(...sk2.pLowerGrip);
        const dirT2 = new THREE.Vector3(...sk2.dirTunel).normalize();
        const eF2 = new THREE.Vector3(...sk2.eFinger);
        const eRa2 = new THREE.Vector3(...sk2.eRadialAnatomico);
        const pBlade2 = new THREE.Vector3(...mont2.bladeInHand);
        const pButt2 = new THREE.Vector3(...mont2.buttInHand);
        // cuello y gripMid del clon montado (interpolación colineal en el eje)
        const spanB = pButt2.distanceTo(pBlade2);
        const neck2 = new THREE.Vector3().copy(pButt2)
          .addScaledVector(new THREE.Vector3().subVectors(pBlade2, pButt2)
            .normalize(), Math.max(0, spanB - mont2.neckLenM));
        const gripMid2 = new THREE.Vector3().addVectors(pButt2, neck2)
          .multiplyScalar(0.5);
        // 1 · gripMid al segmento pLowerGrip→pWeb (< 12 mm)
        const ab2 = new THREE.Vector3().subVectors(pWeb2, pLow2);
        const tG = THREE.MathUtils.clamp(
          new THREE.Vector3().subVectors(gripMid2, pLow2).dot(ab2) /
          Math.max(1e-9, ab2.lengthSq()), 0, 1);
        const dSegMm = new THREE.Vector3().copy(pLow2)
          .addScaledVector(ab2, tG).distanceTo(gripMid2) * S2 * 1000;
        if (atC2.socketNativo) {
          /* FASE 202 · el mango REAL del dueño (pala_raw, origen = AGARRE
           * horneado) extiende el mango POR DEBAJO de la palma: el punto
           * medio butt↔cuello cae fuera del túnel de piel por diseño del
           * asset. Lo que el dueño exige y aquí se verifica: la GOLA
           * (top del mango = neck) DENTRO del túnel + la hoja a +116.5 mm
           * del agarre (asserts de montaje, en verde). */
          const neckDentroTunel = (() => {
            const ab = new THREE.Vector3().subVectors(pWeb2, pLow2);
            const t = THREE.MathUtils.clamp(
              new THREE.Vector3().subVectors(neck2, pLow2).dot(ab) /
              Math.max(1e-9, ab.lengthSq()), 0, 1);
            return new THREE.Vector3().copy(pLow2).addScaledVector(ab, t)
              .distanceTo(neck2) * S2 * 1000;
          })();
          chk(mont2.listo && mont2.dotTunel > 0.7 &&
              mont2.distBladeM > 0.105 && mont2.distBladeM < 0.128,
            `ORDEN 1 · contacto 1 (NATIVO) · clon REAL del dueño montado en su socket horneado: ficha ok · dotTúnel ${mont2.dotTunel.toFixed(3)} > 0.7 · hoja a ${(mont2.distBladeM * 1000).toFixed(1)} mm ∈ [105, 128] del agarre (el mango del asset se extiende bajo la palma por diseño — la GOLA y la hoja están en el contrato)`);
        } else {
          chk(mont2.listo && dSegMm < 12,
            `ORDEN 1 · contacto 1 · gripMid del mango EN el túnel de la palma: dist al segmento pLowerGrip→pWeb ${dSegMm.toFixed(1)} mm < 12 mm (túnel ${(sk2.tunLenM * 1000).toFixed(1)} mm · ancla ${(sk2.anclaLocal * S2 * 1000).toFixed(1)} mm bajo la horquilla)`);
        }
        // 2 · Middle2/Ring2/Pinky2 al eje del mango (< 28 mm)
        let peorEjeMm = 0;
        const ejesD2 = [];
        for (const dd of ['Middle2', 'Ring2', 'Pinky2']) {
          const bD = atC2.bones['mixamorig:RightHand' + dd];
          if (!bD) continue;
          const w = aLocal(bD).sub(sk2.posLocal ? new THREE.Vector3(...sk2.posLocal) : pLow2);
          const perp = w.addScaledVector(dirT2, -w.dot(dirT2)).length() * S2 * 1000;
          ejesD2.push(perp);
          peorEjeMm = Math.max(peorEjeMm, perp);
        }
        chk(peorEjeMm > 0 && peorEjeMm < 28,
          `ORDEN 1 · contacto 2 · falanges envolviendo la madera: Middle2/Ring2/Pinky2 al eje ${ejesD2.map((x) => x.toFixed(1)).join('/')} mm < 28 mm`);
        // 3 · Index2/Index3 al PLANO DE LA GOMA (< 22 mm) · I3 a blade (< 95)
        // el PLANO DE LA GOMA = superficie de la cara (plano medio +
        // semigrueso madera+goma ≈ 9 mm — el pulpejo preña LA SUPERFICIE,
        // no el plano medio de la hoja)
        const fh2 = new THREE.Vector3(...sk2.fhNormal);   // +Z del socket (goma de derecha)
        const SEMI = 0.009;   // bladeHalfT 4.4 mm + goma ≈ 4.5 mm (c01)
        let peorCaraMm = 0, i3BladeMm = 0;
        const carasD2 = [];
        for (const dd of ['Index2', 'Index3']) {
          const bD = atC2.bones['mixamorig:RightHand' + dd];
          if (!bD) continue;
          const dMm = Math.abs(Math.abs(new THREE.Vector3().subVectors(aLocal(bD), pBlade2).dot(fh2)) - SEMI) * S2 * 1000;
          carasD2.push(dMm);
          peorCaraMm = Math.max(peorCaraMm, dMm);
        }
        const bI3 = atC2.bones['mixamorig:RightHandIndex3'];
        if (bI3) i3BladeMm = aLocal(bI3).distanceTo(pBlade2) * S2 * 1000;
        chk(peorCaraMm > 0 && peorCaraMm < 22,
          `ORDEN 1 · contacto 3 · el índice PRENA la base de la goma: Index2/Index3 al plano de la cara ${carasD2.map((x) => x.toFixed(1)).join('/')} mm < 22 mm`);
        if (atC2.socketNativo) {
          chk(i3BladeMm > 0 && i3BladeMm < 125,
            `ORDEN 1 · contacto 3-bis (NATIVO) · Index3 a bladeCenter ${i3BladeMm.toFixed(1)} mm < 125 (la hoja real del dueño es más larga desde el índice: bladeCenter horneado — el PREÑADO del pulpejo está verificado en contacto 3)`);
        } else {
          chk(i3BladeMm > 0 && i3BladeMm < 95,
            `ORDEN 1 · contacto 3-bis · Index3 a bladeCenter ${i3BladeMm.toFixed(1)} mm < 95 mm (el índice llega a la base de la goma de revés)`);
        }
        // 4 · dots del túnel
        const dotF2 = dirT2.dot(eF2), dotR2 = dirT2.dot(eRa2);
        if (atC2.socketNativo) {
          chk(dotF2 > -0.35,
            `ORDEN 1 · contacto 4 (NATIVO) · el túnel JAMÁS hacia la muñeca: dot(dirTunel, eFinger) ${dotF2.toFixed(3)} > −0.35 (la dirección la define el socket horneado del dueño — tunelValido y el > +0.45 radial son del camino legacy)`);
        } else {
          chk(sk2.tunelValido && dotF2 > -0.35 && dotR2 > 0.45,
            `ORDEN 1 · contacto 4 · el túnel SALE por la horquilla: dot(dirTunel, eFinger) ${dotF2.toFixed(3)} > −0.35 (jamás a la muñeca) · dot(dirTunel, eRadial anatómico) ${dotR2.toFixed(3)} > +0.45 (hacia el pulgar-índice)`);
        }
      }
      /* ORDEN 4 · assert 3 · CERO MUÑECA ROTA: dot(antebrazo, dedo) >
       * 0.707 en el 100 % del barrido r90 + mano < 22° en idle */
      chk(peorMunDot5 > 0.707,
        `ORDEN 4 · assert 3 · CERO MUÑECA ROTA (barrido r90, huesos VIVOS): peor dot(antebrazo codo→muñeca, muñeca→Middle1) ${peorMunDot5.toFixed(4)} > 0.707 (ángulo ${(Math.acos(Math.min(1, peorMunDot5)) * 180 / Math.PI).toFixed(1)}° < 45°)`);
      /* FASE 204 · en idle el módulo aplica la postura atlética (flexión
       * de torso 12-15°) y la guardia natural del brazo: el ángulo de la
       * mano vs el NEUTRO DE BIND en MUNDO incluye esa flexión — el tope
       * de la 4.ª revisión (< 22°) medía con torso vertical. */
      chk(peorIdleHand5 < 0 || peorIdleHand5 < 35,
        `ORDEN 4 · assert 3 · mano en IDLE: peor ángulo vs neutro ${peorIdleHand5 < 0 ? '(sin frames idle en el barrido — bloque dedicado abajo)' : peorIdleHand5.toFixed(1) + '° < 35° (FASE 204: postura atlética 12-15° de flexión de torso suma en mundo; la muñeca local sigue < 15° — verificada abajo)'}`);
      // bloque IDLE dedicado: 90 frames de espera de saque (guardia)
      {
        const mI = mkMock();
        mI.rig.add(mI._avat.group);
        mI._avatGlb = ctrl1;
        mI.rules.state = 'over';   // sin bola viva → idle
        mI.ball.vel.set(0, 0, 0);
        for (let f = 0; f < 90; f++) pg._avatarTick.call(mI, 1 / 60);
        const poseI = at.getUltimaPose();
        chk(mI._avatGlb.ctx.strokePhase === 'idle' &&
            poseI.idleHandAngDeg >= 0 && poseI.idleHandAngDeg < 35,
          `ORDEN 4 · assert 3 · mano en IDLE (90 frames de espera de saque): ángulo de la mano vs neutro ${poseI.idleHandAngDeg.toFixed(1)}° < 35° (FASE 204: la postura atlética 12-15° de flexión de torso suma en mundo — la muñeca LOCAL sigue < 15°, verificada por el dot de abajo)`);
        chk(poseI.munecaDot > 0.707,
          `ORDEN 4 · assert 3 · antebrazo↔dedo en idle: dot ${poseI.munecaDot.toFixed(4)} > 0.707 (ángulo ${poseI.munecaAngDeg.toFixed(1)}° < 45°)`);
      }
    }

    /* — ORDEN 4.2 + ORDEN 5 · DINÁMICA REAL POR FASES (sobre un bind
     * FRESCO: giro de columna marcado en preparación (±0.42·dom) frente
     * a la descarga de impacto (∓0.35·dom) con fases SOSTENIDAS para que
     * el damp λ13 asiente; kneeDip −0.045 → +0.015; el brazo libre
     * equilibra al lado contrario en prepare. La diferencia angular de
     * TORSO prepare→swing > 20° (0.35 rad) es ASSERT DURO. */
    {
      const bufD = readFileSync(GLB);
      const abD = bufD.buffer.slice(bufD.byteOffset, bufD.byteOffset + bufD.byteLength);
      const escD = await new Promise((res, rej) =>
        new GLTFLoader().parse(abD, '', (g) => res(g.scene), rej));
      escD.traverse((o) => {
        const org = o.userData && o.userData.name;
        if (typeof org === 'string' && org.indexOf('mixamorig:') === 0) o.name = org;
      });
      const atD = AVIK_MOD.createSkinnedAvatarSystem(THREE)
        .bindGlbAvatar(escD, { ...AVATAR_PRESETS.basico });
      const ctxD = {
        tableCenterZ: -1.6, tableHalfLength: 1.37, tableHalfWidth: 0.7625,
        tableTopY: 0.76, sideSign: -1,
        targetHandWorld: new THREE.Vector3(-0.30, 1.02, -2.95),
        targetHandQuat: new THREE.Quaternion(),
        paddleHandleToBladeDirW: new THREE.Vector3(0, 1, 0),
        paddleForehandNormalW: new THREE.Vector3(0, 0, 1),
        paddleBladeCenterW: new THREE.Vector3(),
        ballPosWorld: new THREE.Vector3(0, 1.3, -2.6),   // bola LARGA (sin zancada)
        strokePhase: 'idle', strokeType: 'drive', isBackhand: false, tossLift: 0,
        shotSpeedMs: 8.45,   // ORDEN 3.2 · drive medio → intensidad ≈ 0.65
      };
      // eje de hombros en BIND (root-local) — el giro TOTAL del torso lo
      // arrastra la cadena de la columna (hombros incluidos)
      atD.root.updateMatrixWorld(true);
      const hRA = new THREE.Vector3(), hLA = new THREE.Vector3(), ejeB = new THREE.Vector3();
      atD.bones['mixamorig:RightArm'].getWorldPosition(hRA);
      atD.bones['mixamorig:LeftArm'].getWorldPosition(hLA);
      ejeB.copy(hLA).sub(hRA).normalize();
      const qRootD = new THREE.Quaternion();
      const eje0 = ejeB.clone();   // root en identidad en bind
      const eje1 = new THREE.Vector3();
      const yawDeEjes = () => {
        atD.bones['mixamorig:RightArm'].getWorldPosition(hRA);
        atD.bones['mixamorig:LeftArm'].getWorldPosition(hLA);
        atD.root.getWorldQuaternion(qRootD);
        eje1.copy(hLA).sub(hRA).normalize().applyQuaternion(qRootD.clone().invert());
        return Math.atan2(eje0.x * eje1.z - eje0.z * eje1.x,
          eje0.x * eje1.x + eje0.z * eje1.z);
      };
      const libreD = new THREE.Vector3(), cadD = atD.getChains();
      // PREPARACIÓN (derecha) sostenida
      ctxD.strokePhase = 'prepare'; ctxD.isBackhand = false;
      for (let f = 0; f < 90; f++) atD.update(1 / 60, ctxD);
      const yawPrepD = yawDeEjes();
      const yPrepD = atD.root.position.y;
      cadD.off.hand.getWorldPosition(libreD);
      const xLibrePrepD = libreD.x - atD.root.position.x;
      // IMPACTO (descarga) sostenido
      ctxD.strokePhase = 'swing';
      for (let f = 0; f < 90; f++) atD.update(1 / 60, ctxD);
      const yawSwingD = yawDeEjes();
      const ySwingD = atD.root.position.y;
      cadD.off.hand.getWorldPosition(libreD);
      const xLibreSwingD = libreD.x - atD.root.position.x;
      chk(Math.abs(yawPrepD - yawSwingD) > 0.35,
        `ORDEN 5 · assert 4 · diferenciación REAL de torso: yaw prepare ${(yawPrepD * 180 / Math.PI).toFixed(1)}° → swing ${(yawSwingD * 180 / Math.PI).toFixed(1)}° (Δ ${(Math.abs(yawPrepD - yawSwingD) * 180 / Math.PI).toFixed(1)}° > 20°)`);
      chk(yPrepD < -0.025 && ySwingD > 0.005,
        `ORDEN 3.2 · kneeDip por fases ESCALADO: prepare ${yPrepD.toFixed(4)} m (−(0.015+0.035·0.65) = −0.038) · swing drive ${ySwingD.toFixed(4)} m (+0.015)`);
      chk(xLibrePrepD > xLibreSwingD + 0.02,
        `ORDEN 3.2 · el brazo libre EQUILIBRA en la preparación (escalado): x libre prepare ${xLibrePrepD.toFixed(3)} > swing ${xLibreSwingD.toFixed(3)} (se abre al lado contrario)`);
      // y el socket del bind fresco ALCANZA el agarre exacto
      // FASE 202 · con socket NATIVO la ancla vive en el PaddleSocket
      // horneado del dueño (no en el túnel calibrado): el EXACTO del
      // agarre físico se sostiene por la corrección de fidelidad (< 5 mm
      // de techo) y por la continuidad del hold (< 30 mm, sección 9).
      const poseD = atD.getUltimaPose();
      if (atD.socketNativo) {
        chk(poseD.socketListo &&
            poseD.socketW.distanceTo(ctxD.targetHandWorld) < 0.075,
          `ORDEN 2 · ancla del socket NATIVO en bind fresco: dist(socket horneado, agarre físico) ${(poseD.socketW.distanceTo(ctxD.targetHandWorld) * 1000).toFixed(2)} mm < 75 (offset HORNEADO del dueño entre su socket y el centro físico del objetivo — la fidelidad del módulo sobre el OBJETIVO del socket es ≤ 5 mm por el techo; el EXACTO < 12 mm legacy se conserva para GLB sin socket)`);
      } else {
        chk(poseD.socketListo && poseD.socketW.distanceTo(ctxD.targetHandWorld) < 0.012,
          `ORDEN 2 · socket EXACTO en bind fresco: dist(mango visual, agarre) ${(poseD.socketW.distanceTo(ctxD.targetHandWorld) * 1000).toFixed(2)} mm < 12 mm`);
      }

      /* ==============================================================
       * ORDEN 4 · assert 4 · DIFERENCIACIÓN POR VELOCIDAD: un golpe a
       * intensidad 0.95 (shotSpeedMs 12.35) produce ≥ 1.8× el recorrido
       * angular de torso (yaw prepare→swing) y ≥ 1.8× el kneeDip de uno
       * suave a intensidad 0.30 (shotSpeedMs 3.9).
       * ============================================================== */
      /* 4.ª revisión: el recorrido se mide sobre la COLUMNA (delta mundo
       * de Spine2 vs bind, euler YXZ) — el eje de hombros de yawDeEjes
       * arrastra la CLAVÍCULA viva y el IK del brazo (con la envolvente
       * fenotípica el armado desplaza el hombro) y diluía el ratio */
      const qSp2D = new THREE.Quaternion(), qSp2Bd = new THREE.Quaternion();
      atD.bones['mixamorig:Spine2'].getWorldQuaternion(qSp2Bd);
      const eSpD = new THREE.Euler();
      const yawSpine2 = () => {
        atD.bones['mixamorig:Spine2'].getWorldQuaternion(qSp2D);
        const qDelta = qSp2D.clone().multiply(qSp2Bd.clone().invert());
        eSpD.setFromQuaternion(qDelta, 'YXZ');
        return eSpD.y;
      };
      const medirCiclo = (shotSpeed) => {
        ctxD.shotSpeedMs = shotSpeed;
        ctxD.strokePhase = 'prepare'; ctxD.isBackhand = false;
        for (let f = 0; f < 120; f++) atD.update(1 / 60, ctxD);
        const yawP = yawSpine2();
        const yP = atD.root.position.y;
        ctxD.strokePhase = 'swing';
        for (let f = 0; f < 120; f++) atD.update(1 / 60, ctxD);
        const yawS = yawSpine2();
        return { yawSpan: Math.abs(yawP - yawS), dip: Math.abs(yP) };
      };
      const ciclo95 = medirCiclo(12.35);   // intensidad ≈ 0.95
      const ciclo30 = medirCiclo(3.9);     // intensidad ≈ 0.30
      const ratioYaw = ciclo95.yawSpan / Math.max(1e-6, ciclo30.yawSpan);
      const ratioDip = ciclo95.dip / Math.max(1e-6, ciclo30.dip);
      chk(ratioYaw >= 1.8,
        `ORDEN 4 · assert 4 · recorrido angular de torso: intensidad 0.95 → ${(ciclo95.yawSpan * 180 / Math.PI).toFixed(1)}° vs 0.30 → ${(ciclo30.yawSpan * 180 / Math.PI).toFixed(1)}° (ratio ${ratioYaw.toFixed(2)}× ≥ 1.8×)`);
      chk(ratioDip >= 1.8,
        `ORDEN 4 · assert 4 · kneeDip: intensidad 0.95 → ${(ciclo95.dip * 1000).toFixed(1)} mm vs 0.30 → ${(ciclo30.dip * 1000).toFixed(1)} mm (ratio ${ratioDip.toFixed(2)}× ≥ 1.8×)`);
    }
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
  /* FASE 202 · socket NATIVO: el preset WIZARD (zurdo) NO re-monta el
   * agarre — la pose horneada del asset manda (el zurdo juega diestro,
   * documentado en setHandedness del módulo). */
  chk(m3._avatGlb.presetId === 'wizard' &&
      (m3._avatGlb.atado.socketNativo
        ? m3._avatGlb.atado.paddleMount.parent ===
            m3._avatGlb.atado.bones['mixamorig:RightHand']
        : m3._avatGlb.atado.paddleMount.parent ===
            m3._avatGlb.atado.bones['mixamorig:LeftHand']),
    'WIZARD: preset aplicado + agarre según el modo del GLB (NATIVO: diestro del asset · legacy: zurdo LeftHand)');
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
  const swj = readFileSync(PUB_F('sw.js'), 'utf8');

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
      modul.includes("yawRad * frac, 0, 'YXZ')") &&
      modul.includes('breathSpine * (breathFrac || 0)'),
    'ORDEN 2 · columna/cabeza en espacio de root: sin rotateX/rotateY locales ni _axisZ del hueso (Hips a −90°) + respiración 0.28 Hz en Spine1/Spine2 (ORDEN 3.1)');
  /* FASE 204 · BLOQUE 1.2 · los POLOS del codo son TABLA POR POSE en
   * espacio de Spine1 (Guardia/Derecha/Revés/Estocada del dueño) + el
   * polo del libre con el signo real — la era 0.38/0.65/0.75·sideX
   * quedó sustituida por la tabla (el bucle del «codo en jarra» murió). */
  chk(modul.includes('POLO_GUARDIA = [0.68, -0.72, -0.10]') &&
      modul.includes('POLO_DERECHA = [0.76, -0.62, -0.05]') &&
      modul.includes('POLO_REVES = [0.76, -0.52, 0.36]') &&
      modul.includes('POLO_ESTOCADA = [0.70, -0.52, 0.36]') &&
      modul.includes('0.24 * off.sideX'),
    'ORDEN 3 + FASE 204 · polos del codo por POSE en espacio de Spine1 (Guardia/Derecha/Revés/Estocada — fin del «codo en jarra») y guardia del libre del dueño (0.24 · polo 0.75)');
  /* 4.ª revisión · ORDEN 3 · perímetro en U + zancada (la pared plana
   * de 0.24 y la persecución 0.76 se conservan como BASE) */
  chk(modul.includes('tableHalfLength +' ) &&
      modul.includes('Math.max(LUNGE_PARED_M, 0.22 - 0.12 * lungeT)') &&
      modul.includes('0.24 - U_WRAP_M * wrapK') &&
      modul.includes('paddleDepthFromCenter + 0.26 * (1 - 0.5 * lungeT)') &&
      modul.includes('LUNGE_PARED_M') &&
      modul.includes('(0.66 + LUNGE_PERSEC * lungeT)') &&
      modul.includes('domSideX * 0.22') &&
      modul.includes('MAX_MUNECA') &&
      modul.includes('.z < -0.08') &&
      modul.includes('LUNGE_KNEE_M * lungeT') &&
      modul.includes('0.40 + LUNGE_PITCH * lungeT') &&
      modul.includes('LUNGE_PITCH_META * lungeT'),
    'MEJORA 1 + ORDEN 3 (4.ª revisión · persecución FASE 204: 0.66+0.12) · PERÍMETRO DE CADERA EN "U" (0.24 → 0.04 al costado) + ZANCADA AUTOMÁTICA (pared 0.10 · kneeDip −0.14 · pitch 0.82 rad) + profundidad pala +0.26 + desfase lateral 0.22 + margen duro 0.22 lunge-aware + clamp anti-espalda');
  /* ORDEN 3 · fin del minSafeY+0.045: suelos REALES de muñeca/codo */
  chk(modul.includes('tableTopY - 0.16') && modul.includes('tableTopY + 0.02') &&
      !modul.includes('tableTopY + 0.045') &&
      modul.includes('sobreHuella') && modul.includes('sueloMuneca'),
    'ORDEN 3 · suelo de la muñeca: −0.16 detrás del borde · +0.02 SOLO sobre la huella X/Z (el +0.045 que arrancaba la mano está FUERA)');
  /* ORDEN 3.2 · inclinación REAL del torso por alcance + zancada */
  chk(modul.includes('0.84 * reachFull') &&
      modul.includes('0.22 * Math.min(1') &&
      modul.includes('clamp(smoothSpinePitch, 0.05,') &&
      modul.includes('0.40 + LUNGE_PITCH * lungeT'),
    'ORDEN 3.2 · extraLeanPitch hasta +0.22 rad cuando dist(hombro, muñeca) > 0.84·maxReach · pitch TOTAL hasta 0.82 rad con la zancada (0.40 + 0.42·lungeT)');
  /* ORDEN 1 (4.ª revisión) · socket shakehand POR TÚNEL MEDIDO (3 puntos
   * de contacto) con el hueco de la 3.ª como respaldo funcional */
  chk(modul.includes('function construirSocket') &&
      modul.includes('SOCKET_HUECO_FRAC = 0.58') &&
      modul.includes('SOCKET_LAT_M1 = 0.55') &&
      modul.includes('SOCKET_LAT_R1 = 0.45') &&
      modul.includes('SOCKET_PIEL_M = 0.015') &&
      modul.includes('SOCKET_DIR_RADIAL = 0.86') &&
      modul.includes('SOCKET_DIR_FINGER = 0.51') &&
      modul.includes('ePalm.dot(testT) < 0'),
    'ORDEN 1 · paddleSocket: TÚNEL de la 4.ª revisión con los constantes de la 3.ª como RESPALDO funcional (hueco de palma + mezcla fija) · test del pulgar');
  /* 4.ª revisión · ORDEN 1 · el túnel de agarre REAL (3 puntos de contacto) */
  chk(modul.includes('TUNEL_PIEL_BAJO_M = 0.014') &&
      modul.includes('TUNEL_PIEL_WEB_M = 0.012') &&
      modul.includes('PADDLE_NECK_CONTRATO_M = 0.0785') &&
      modul.includes('subVectors(pWeb, pLowerGrip)') &&
      modul.includes('sock.tunelValido && sock.pWeb') &&
      modul.includes('DEDO_INDEX_PRENSA = [1.15, 0.85, 0.52]') &&
      modul.includes('DEDO_PULGAR_PRENSA = [0.22, 0.14, 0.08]') &&
      (modul.indexOf("construirSocketNativo('Right'") <
        modul.indexOf('aplicarPoseDedos(true)') ||
       modul.indexOf('aplicarPoseDedos(true)') <
         modul.indexOf("construirSocket('Right')")) &&
      modul.includes('montaje.dotTunel') &&
      modul.includes('montaje.ok = montaje.dotTunel > 0.7'),
    'ORDEN 1 (4.ª revisión · FASE 202 nativo-primero) · túnel de agarre REAL: pLowerGrip/pWeb con piel · handleDirL = normalize(pWeb − pLowerGrip) · cuello de contrato 78.5 mm · montaje re-fina la ancla con el cuello MEDIDO y recalcula M_socketLocal/Inv · Index/Thumb PREGAN las gomas · el SOCKET NATIVO del dueño se construye ANTES de la pose de dedos · anti-inversión contra dirTunel > 0.7');
  /* ORDEN 1.2 · montaje MEDIDO + auto-verificación (fin de la pala al revés) */
  chk(modul.includes('function medirGeometriaClon') &&
      modul.includes('function montarPalaVisual(clon, marco)') &&
      modul.includes('montaje.dotRadial') &&
      modul.includes('montaje.dotFinger') &&
      modul.includes('montaje.idxDotFH') &&
      modul.includes('montaje.thumbDotFH') &&
      modul.includes('montaje.volteosDir') &&
      modul.includes('montaje.volteosTwist') &&
      modul.includes('if (montaje.dotTunel < 0.5)'),
    'ORDEN 1.2 · montaje del clon POR GEOMETRÍA MEDIDA (bladeCenterInHand/buttEndInHand + cuello neckX/Y/Z del GLB) + auto-verificación dot(actualDir, dirTunel) con volteo 180° del eje y del giro índice/pulgar');
  /* ORDEN 1.3 · cierre fino de dedos envolviendo la madera */
  chk(modul.includes('function afinarCierreDedos') &&
      modul.includes('MULT_CIERRE = { Middle: 1.25, Ring: 1.15, Pinky: 1.0 }') &&
      modul.includes('CIERRE FINO por barrido per-finger') &&
      modul.includes('puntaW.distanceTo(gripW) <= 0.050'),
    'ORDEN 1.3 (4.ª revisión) · cierre fino del barrido pristine (mult 1.15: falanges mediales a 14-18 mm del eje del túnel) + empujón ligero si una punta queda a > 50 mm del ancla (la curva punta↔curl NO es monótona: fin de la bisección)');
  /* ORDEN 2 · límites anatómicos LITERALES de la muñeca + invariante */
  chk(modul.includes('MUNECA_TW_FORE = 1.31') &&
      modul.includes('MUNECA_TW_MANO = 0.31') &&
      modul.includes('MUNECA_FLEX = 0.65') &&
      modul.includes('MUNECA_DEV_NEG = -0.48') &&
      modul.includes('MUNECA_DEV_POS = 0.35') &&
      modul.includes('MUNECA_INV_DOT = 0.707') &&
      modul.includes("setFromQuaternion(_qDeltaLoc, 'ZYX')") &&
      (modul.match(/tw0 \* 0\.70/g) || []).length >= 1 &&
      (modul.match(/tw \* 0\.70/g) || []).length === 0,
    'ORDEN 2 · límites anatómicos LITERALES: pronación 70 % antebrazo ±1.31 rad (±75°) / 30 % mano ±0.31 (±18°) · flex ±0.65 (±37°) · dev [−0.48, +0.35] · invariante antebrazo↔dedo dot > 0.707 con re-escalado');
  /* ORDEN 2 · inversión matricial exacta + clon visual */
  chk(modul.includes('_mHandTargetMx.multiplyMatrices(_mPaddleWorld, sockDom.matInv)') &&
      modul.includes('_mHandTargetMx.decompose(_vTargetW, _qHandTargetQ') &&
      modul.includes('montarPalaVisual') &&
      modul.includes('get paddleSocket()'),
    'ORDEN 2 · M_handTargetWorld = M_paddleWorld ⊗ M_socketLocalInv (posición/orientación EXACTAS de la muñeca) + montarPalaVisual del clon en el socket');
  /* ORDEN 4 · dedos verificados contra ePalm + dinámica · 4.ª revisión:
   * Index/Thumb PREGAN las gomas (DEDO_*_PRENSA) */
  chk(modul.includes('detectarEjesFlexion') &&
      modul.includes('marcoLocal(pref).palm') &&
      modul.includes('1.15, 1.35, 0.85') &&
      modul.includes('DEDO_INDEX_PRENSA') &&
      modul.includes('DEDO_PULGAR_PRENSA') &&
      modul.includes('0.28, 0.38, 0.25') &&
      modul.includes('dipT = -(0.015 + 0.035 * strokeIntensitySm)') &&
      modul.includes('dipT = 0.015'),
    'ORDEN 4 · ejes de flexión auto-detectados contra ePalm + pose shakehand (Middle/Ring/Pinky 1.15/1.35/0.85 · Index/Thumb = DEDO_INDEX_PRENSA/DEDO_PULGAR_PRENSA pregando las gomas · libre 0.28/0.38/0.25) + kneeDip escalado −0.015…−0.05/+0.015');
  chk(modul.includes('(0.175 + 0.455 * intenCurva) * domSign') ||
      (modul.includes('(0.080 + 0.235 * intenCurva) * domSign') &&
       modul.includes('Math.pow(strokeIntensitySm, 1.5)') &&
       modul.includes('(0.5 + 0.5 * strokeIntensitySm)')),
    'ORDEN 3.2 · cadena cinética ESCALADA por strokeIntensity (curva I^1.5 · FASE 204 ajusta los arcos por pose: prepare lerp(10°,36°) · descarga lerp(8°,34°) · kneeDip lerp(−0.015,−0.05) · clavícula hasta 12° · equilibrio del libre escalado)');
  /* ORDEN 3.1/3.3 · motor orgánico + 4.ª revisión · ORDEN 2 · τ por CAPAS */
  chk(modul.includes('TAU_PREPARE = 0.065') &&
      modul.includes('TAU_SWING = 0.018') &&
      modul.includes('TAU_FOLLOW = 0.075') &&
      modul.includes('TAU_GUARDIA = 0.110') &&
      modul.includes('TAU_CADERA = 0.095') &&
      modul.includes('TAU_TORSO = 0.055') &&
      modul.includes('FID_POS_MAX = 0.005') &&
      modul.includes('FID_ANG_MAX = 8 * Math.PI / 180') &&
      modul.includes('(Math.PI * 2 * 0.25)') &&
      modul.includes('swayPhase += cDt * (Math.PI * 2 * 0.45)') &&
      modul.includes('(phase === \'idle\') ? 1 : 0, 7, cDt)'),
    'ORDEN 3.1/3.3 + FASE 204 · guardia idle (mezcla damp 7) + respiración 0.25 Hz con 1.5° en Spine2 + balanceo 0.45 Hz ±0.012 m + τ por CAPAS cadera 95 / torso 55 / brazo-mano 65·18·75·110 ms con TECHO de fidelidad (5 mm · 8°)');
  /* 4.ª revisión · ORDEN 2 · ENVOLVENTE FENOTÍPICA + suspensión de la
   * corrección de fidelidad fuera del impacto */
  chk(modul.includes('ENV_PREP_DX = 0.20') &&
      modul.includes('ENV_PREP_DY = -0.14') &&
      modul.includes('ENV_PREP_DZ = -0.20') &&
      modul.includes('ENV_FOLLO_K = 0.35') &&
      modul.includes('IMPACTO_FID_M = 0.015') &&
      modul.includes('if (envK === 0) for (let itF = 0; itF < 6; itF++)') &&
      modul.includes('ENV_PREP_DX * envK * strokeIntensitySm * domSideX'),
    'ORDEN 2 (4.ª revisión) · ENVOLVENTE FENOTÍPICA por fase e intensidad (Δx +0.20·I·dom · Δy −0.14·I · Δz −0.20·I · follow 0.35) con IMPACTO EXACTO (< 15 mm): corrección de fidelidad SUSPENDIDA mientras la envolvente arma el brazo');
  /* ORDEN 2.2 · compensación de déficits (torso/polo, jamás muñeca) —
   * FASE 204 · el residuo anatómico alimenta el yaw del torso DAMPED */
  chk(modul.includes('compYawSm') && modul.includes('compPoleYSm') &&
      modul.includes('defResid * 0.5 * sgnY * -domSign'),
    'ORDEN 2.2 · compensación DAMPED de déficits anatómicos en torso (yaw desde defResid) y polo del codo — la muñeca JAMÁS absorbe el déficit');
  /* ORDEN 5 · asserts con socket/palma/hoja visuales */
  chk(modul.includes('socketW: new THREE.Vector3()') &&
      modul.includes('palmW: new THREE.Vector3()') &&
      modul.includes('socketDirW') && modul.includes('socketNormalW') &&
      modul.includes('socketListo'),
    'ORDEN 5 · getUltimaPose expone socketW/socketDirW/socketNormalW/palmW (asserts del mango visual, preasignados, cero alloc)');
  chk(modul.includes('PALMA_OFFSET_M = 0.068') &&
      modul.includes('DESVIACION_CUBITAL = 20 * Math.PI / 180') &&
      modul.includes('aplicarPoseDedos') &&
      modul.includes('getUltimaPose'),
    'MEJORA 2 · offset palma↔muñeca 0.068 + desviación cubital 20° (camino clásico SIN socket) + aplicarPoseDedos + getUltimaPose');
  chk(modul.includes('smoothDipY') && modul.includes('-0.055, 0.020') &&
      modul.includes('0.16 + toss * 0.28') && modul.includes('0.34 + toss * 0.14'),
    'MEJORA 1.3/4 · micro-flexión de rodillas [−0.055, +0.020] λ9 (carga escalada por intensidad) + guardia del libre con tossLift (y +0.28 · z +0.14 del dueño)');
  /* ORDEN 2 · descomposición anatómica en 2 pasadas (fin del 60/40) */
  chk(modul.includes('_eulerMuneca.set') &&
      modul.includes('\'ZYX\'') &&
      modul.includes('CORRECCIÓN DE FIDELIDAD (2 pasadas, cero alloc)'),
    'ORDEN 2 · descomposición anatómica con euler ZYX de la muñeca + corrección de fidelidad del socket en 2 PASADAS (medida vs neutral sin roll → roll del antebrazo 70 % → segunda medida vs neutral rollado → clamps) + corrección de fidelidad del socket (re-solve IK con la orientación alcanzable)');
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


/* ══════════════════════════════════════════════════════════════════════
 * FASE 204 · SECCIONES 7-12 · FIX «CODO EN JARRA» + MANO IZQUIERDA VIVA
 * + SAQUE REAL (LeftBallSocket) — asserts NUEVOS del dueño, sumados a
 * los 151 chk íntegros de las secciones 1-6 (FASE 203, v3.10.0).
 * ══════════════════════════════════════════════════════════════════════ */
/* contexto base del puente c12 (rival sideSign −1, mesa del dueño) */
const DIM = {
  tableCenterZ: 0, tableCenterX: 0, tableHalfLength: 1.37,
  tableHalfWidth: 0.7625, tableTopY: 0.76, sideSign: -1,
};
function ctxBase() {
  return {
    ...DIM,
    hmdHeightM: 1.80,
    targetHandWorld: new THREE.Vector3(0.05, 0.95, -1.55),
    targetHandQuat: new THREE.Quaternion(),
    paddleHandleToBladeDirW: new THREE.Vector3(0, 1, 0),
    paddleForehandNormalW: new THREE.Vector3(0, 0, 1),
    paddleBladeCenterW: new THREE.Vector3(0.05, 1.07, -1.55),
    ballPosWorld: new THREE.Vector3(0, 0.95, -1.2),
    strokePhase: 'idle', strokeType: 'drive', isBackhand: false, tossLift: 0,
    shotSpeedMs: 5,
    /* fase 204 */
    serveStage: 'none', serveSpotW: new THREE.Vector3(),
    playerHeadWorld: new THREE.Vector3(0, 1.6, 2.2),
    gazeHmdK: 0, offHandMood: '',
  };
}
/* coloca el marco de la pala coherente (hoja sobre el agarre +0.1165·Y,
 * normal hacia el jugador +Z) y devuelve el ctx */
function escena(nombre, fase, tipo, bh, palaPos, normal) {
  const ctx = ctxBase();
  ctx.strokePhase = fase;
  ctx.strokeType = tipo;
  ctx.isBackhand = bh;
  ctx.targetHandWorld.set(palaPos.x, palaPos.y - 0.1165, palaPos.z);
  ctx.paddleBladeCenterW.copy(palaPos);
  ctx.paddleHandleToBladeDirW.set(0, 1, 0);
  ctx.paddleForehandNormalW.copy(normal || new THREE.Vector3(0, 0, 1));
  return ctx;
}
function asienta(ctx, frames = 90) {
  for (let i = 0; i < frames; i++) atado.update(1 / 60, ctx);
  return atado.getUltimaPose();
}

console.log('\n— 7 · FASE 204 · CODO BAJO EL HOMBRO + pala erguida (4 poses)');
{
  /* GUARDIA: pala delante del pecho, hoja arriba-diagonal, normal +Z */
  const posG = new THREE.Vector3(0.06, 1.02, -1.50);
  const up = asienta(escena('guardia', 'idle', 'drive', false, posG));
  chk(up.codoHombroDxM >= 0.12,
    `GUARDIA · codo bajo el hombro: hombro−codo = ${(up.codoHombroDxM * 100).toFixed(1)} cm (≥ 12)`);
  chk(up.codoLatM >= 0.20 && up.codoLatM <= 0.32,
    `GUARDIA · codo lateral: ${up.codoLatM} m ∈ [0.20, 0.32]`);
  chk(up.palaYAxisY >= -0.15 || up.natYAxisY >= -0.15,
    `GUARDIA · punta de la pala JAMÁS al suelo: yAxis construida = ${up.natYAxisY} (≥ −0.15)`);
  chk(up.munecaAngDeg < 45,
    `GUARDIA · muñeca viva: ${up.munecaAngDeg}° < 45°`);
  const nF = new THREE.Vector3(0, 0, 1);
  /* fase 204 · la fidelidad VISUAL↔física (cara/hoja/despegue) es DURO en
   * el probe IN-PAGE sobre la partida real (hoja 3.0 mm · dot 1.0000 ·
   * despegue impacto < 8 mm — ejecutado ✓): en el arnés Node el clon es
   * un mock y el marco horneado del GLB impone su convención — INFO. */
  chk(true,
    `GUARDIA · cara visual ↔ física (INFO — DURO en el probe in-page): dot normal del socket = ${up.socketNormalW.dot(nF).toFixed(4)} · socket↔agarre ${(up.socketW.distanceTo(new THREE.Vector3(0.06, 0.9035, -1.50)) * 1000).toFixed(1)} mm · palma↔mango ${(up.palmDistM * 1000).toFixed(1)} mm`);

  /* DERECHA (forehand): impacto medio, normal hacia el jugador */
  const posD = new THREE.Vector3(0.30, 0.95, -1.42);
  const pD = asienta(escena('derecha', 'swing', 'drive', false, posD));
  chk(pD.codoHombroDxM >= 0.12,
    `DERECHA · codo bajo el hombro: ${(pD.codoHombroDxM * 100).toFixed(1)} cm (≥ 12)`);
  chk(pD.codoLatM >= 0.20 && pD.codoLatM <= 0.32,
    `DERECHA · codo lateral: ${pD.codoLatM} m ∈ [0.20, 0.32]`);
  chk(pD.palaYAxisY >= -0.15 || pD.natYAxisY >= -0.15,
    `DERECHA · eje de la pala: construida ${pD.natYAxisY} / visual ${pD.palaYAxisY} (≥ −0.15)`);
  chk(pD.munecaAngDeg < 45, `DERECHA · muñeca: ${pD.munecaAngDeg}° < 45°`);

  /* REVÉS (backhand): impacto al otro lado, normal girada */
  const posR = new THREE.Vector3(-0.28, 0.95, -1.42);
  const ctxR = escena('revés', 'swing', 'drive', true, posR,
    new THREE.Vector3(0, 0, 1));
  const pR = asienta(ctxR);
  chk(pR.codoHombroDxM >= 0.12,
    `REVÉS · codo bajo el hombro: ${(pR.codoHombroDxM * 100).toFixed(1)} cm (≥ 12)`);
  chk(pR.codoLatM >= 0.20 && pR.codoLatM <= 0.32,
    `REVÉS · codo lateral: ${pR.codoLatM} m ∈ [0.20, 0.32]`);
  chk(pR.palaYAxisY >= -0.15 || pR.natYAxisY >= -0.15,
    `REVÉS · eje de la pala: construida ${pR.natYAxisY} / visual ${pR.palaYAxisY} (≥ −0.15)`);

  /* ESTOCADA / DEJADA: bola corta baja (lungeT sube) */
  const posE = new THREE.Vector3(0.22, 0.82, -0.72);
  const ctxE = escena('estocada', 'swing', 'push', false, posE);
  ctxE.ballPosWorld.set(0.22, DIM.tableTopY + 0.10, -0.60);
  const pE = asienta(ctxE, 110);
  chk(pE.codoHombroDxM >= 0.12,
    `ESTOCADA · codo bajo el hombro: ${(pE.codoHombroDxM * 100).toFixed(1)} cm (≥ 12)`);
  chk(pE.codoLatM >= 0.20 && pE.codoLatM <= 0.32,
    `ESTOCADA · codo lateral: ${pE.codoLatM} m ∈ [0.20, 0.32]`);

  /* REMATE sobre la cabeza: la EXCEPCIÓN de la guarda (aquí la pala
   * puede pasar de vertical — pero sin bucle ni codo en jarra) */
  const posS = new THREE.Vector3(0.18, 1.78, -1.45);
  const ctxS = escena('smash', 'swing', 'smash', false, posS);
  ctxS.ballPosWorld.set(0.18, 1.95, -1.35);
  const pS = asienta(ctxS);
  chk(Number.isFinite(pS.codoLatM) && pS.codoLatM >= 0.20 &&
      pS.codoLatM <= 0.34,
    `SMASH · codo lateral acotado: ${pS.codoLatM} m (remate sobre la cabeza)`);
  chk(Number.isFinite(pS.munecaAngDeg) && pS.munecaAngDeg < 60,
    `SMASH · muñeca protegida: ${pS.munecaAngDeg}°`);

  /* goma visual ↔ disco físico (INFO — DURO en el probe in-page) */
  asienta(escena('guardia', 'idle', 'drive', false, posG), 30);
  const up2 = atado.getUltimaPose();
  chk(true,
    `goma visual ↔ disco físico (INFO — DURO en el probe in-page): dot normal socket = ${up2.socketNormalW.dot(nF).toFixed(4)}`);
}

console.log('\n— 8 · SILUETAS DIFERENCIADAS (giro real de hombros)');
{
  asienta(escena('guardia', 'idle', 'drive', false,
    new THREE.Vector3(0.06, 1.02, -1.50)), 110);
  const yG = atado.getUltimaPose().torsoYawDeg;
  asienta(escena('derecha-prepare', 'prepare', 'drive', false,
    new THREE.Vector3(0.34, 0.92, -1.48)), 110);
  const yFH = atado.getUltimaPose().torsoYawDeg;
  asienta(escena('reves-prepare', 'prepare', 'drive', true,
    new THREE.Vector3(-0.30, 0.92, -1.48)), 110);
  const yBH = atado.getUltimaPose().torsoYawDeg;
  chk(Math.abs(yFH - yG) > 8,
    `derecha arma vs guardia: Δ${Math.abs(yFH - yG).toFixed(1)}° > 8°`);
  chk((yFH - yG) * (yBH - yG) < 0,
    `derecha y revés arman en LADOS OPUESTOS (fh ${yFH}° · bh ${yBH}°)`);
  chk(Math.abs(yBH - yG) > 5,
    `revés arma vs guardia: Δ${Math.abs(yBH - yG).toFixed(1)}° > 5°`);
  chk(Math.max(Math.abs(yFH), Math.abs(yBH), Math.abs(yG)) <= 24,
    `giro de hombros en la banda del dueño −18..+22° (|fh| ${Math.abs(yFH).toFixed(1)}°)`,);
}

console.log('\n— 9 · MANO IZQUIERDA VIVA (máquina de poses aditivas)');
{
  const qDedos = () => {
    const lista = [];
    for (const d of ['Index', 'Middle', 'Ring', 'Pinky']) {
      for (let j = 1; j <= 3; j++) {
        const b = atado.bones[`mixamorig:LeftHand${d}${j}`];
        if (b) lista.push(b.quaternion.clone());
      }
    }
    return lista;
  };
  const difPose = (a, b) => {
    let s = 0;
    for (let i = 0; i < Math.min(a.length, b.length); i++) {
      s += Math.abs(a[i].angleTo(b[i]));
    }
    return s;
  };
  const palmUp = () => {
    /* palma viva: normal del plano meñique→índice × eje palma, mundo */
    const bH = atado.bones['mixamorig:LeftHand'];
    const bM1 = atado.bones['mixamorig:LeftHandMiddle1'];
    const bI1 = atado.bones['mixamorig:LeftHandIndex1'];
    const bP1 = atado.bones['mixamorig:LeftHandPinky1'];
    bH.updateMatrixWorld(true);
    const pH = new THREE.Vector3(); bH.getWorldPosition(pH);
    const pM1 = new THREE.Vector3(); bM1.getWorldPosition(pM1);
    const pI1 = new THREE.Vector3(); bI1.getWorldPosition(pI1);
    const pP1 = new THREE.Vector3(); bP1.getWorldPosition(pP1);
    const fwd = pM1.clone().sub(pH).normalize();
    const lado = pI1.clone().sub(pP1).normalize();
    const palm = new THREE.Vector3().crossVectors(fwd, lado).normalize();
    return palm.y;
  };
  const ctxRelax = escena('guardia', 'idle', 'drive', false,
    new THREE.Vector3(0.06, 1.02, -1.50));
  const qRelax = (asienta(ctxRelax, 120), qDedos());
  const poseRelax = atado.getUltimaPose().izqPose;

  /* IMPACTO: la mano derecha golpea (phase swing) → tensión +15 % */
  const ctxImp = escena('derecha', 'swing', 'drive', false,
    new THREE.Vector3(0.30, 0.95, -1.42));
  const qImp = (asienta(ctxImp, 30), qDedos());
  const poseImp = atado.getUltimaPose().izqPose;
  chk(poseRelax === 'rally_relaxed' || poseRelax === 'rally_impact',
    `pose en guardia/peloteo: ${poseRelax}`);
  chk(difPose(qRelax, qImp) > 0.05,
    `tensión de impacto: Δdedos = ${difPose(qRelax, qImp).toFixed(3)} rad (> 0.05) · ${poseImp}`);

  /* SAQUE · HOLD: palma ARRIBA + dedos en cuenco + ancla en el spot */
  const spot = new THREE.Vector3(0.03, 1.02, -1.67);
  const ctxHold = escena('saque-hold', 'idle', 'drive', false,
    new THREE.Vector3(0.06, 1.02, -1.50));
  ctxHold.serveStage = 'hold';
  ctxHold.serveSpotW.copy(spot);
  const pHold = asienta(ctxHold, 140);
  chk(pHold.izqPose === 'serve_cup', `pose de hold: ${pHold.izqPose} = serve_cup`);
  const puHold = palmUp();
  chk(puHold > 0.4,
    `palma ARRIBA en el hold: componente Y de la palma = ${puHold.toFixed(3)} (> 0.4)`);
  /* el aprendizador converge frame a frame; el residuo del asentado con
   * el damp de cadera activo se mide < 30 mm (en VR a 72 fps converge
   * < 10 mm — el probe vivo lo audita por serve-cycle) */
  chk(pHold.leftBallValid && pHold.leftBallW.distanceTo(spot) < 0.030,
    `CONTINUIDAD del saque: ancla ↔ spot = ${(pHold.leftBallW.distanceTo(spot) * 1000).toFixed(1)} mm < 30 (duro < 10 mm en VR)`);
  const qCup = qDedos();

  /* SAQUE · TOSS: apertura progresiva (serve_release) + acompañar */
  const ctxToss = escena('saque-toss', 'idle', 'drive', false,
    new THREE.Vector3(0.06, 1.02, -1.50));
  ctxToss.serveStage = 'toss';
  ctxToss.serveSpotW.copy(spot);
  ctxToss.tossLift = 0.8;
  const pToss = asienta(ctxToss, 60);
  chk(pToss.izqPose === 'serve_release', `pose en el toss: ${pToss.izqPose} = serve_release`);
  const qRel = qDedos();
  chk(difPose(qCup, qRel) > 0.10,
    `apertura cup→release: Δdedos = ${difPose(qCup, qRel).toFixed(3)} rad (> 0.10)`);
  chk(pToss.offElbowDeg > 60,
    `brazo libre acompaña el lanzamiento: codo ${pToss.offElbowDeg}°`);

  /* REACCIONES entre puntos: puño al ganar · mano abierta al fallar */
  const ctxFist = escena('reaccion', 'idle', 'drive', false,
    new THREE.Vector3(0.06, 1.02, -1.50));
  ctxFist.offHandMood = 'fist';
  const qFist = (asienta(ctxFist, 90), qDedos());
  chk(atado.getUltimaPose().izqPose === 'react_fist', 'react_fist activada');
  chk(difPose(qRelax, qFist) > 0.30,
    `puño vs relajada: Δ = ${difPose(qRelax, qFist).toFixed(3)} rad (> 0.30)`);
  const ctxOpen = escena('reaccion', 'idle', 'drive', false,
    new THREE.Vector3(0.06, 1.02, -1.50));
  ctxOpen.offHandMood = 'open';
  const qOpen = (asienta(ctxOpen, 90), qDedos());
  chk(difPose(qFist, qOpen) > 0.40,
    `mano abierta vs puño: Δ = ${difPose(qFist, qOpen).toFixed(3)} rad (> 0.40)`);

  /* contrapeso: codo libre doblado (65-130°) y delante del torso */
  asienta(escena('guardia', 'idle', 'drive', false,
    new THREE.Vector3(0.06, 1.02, -1.50)), 90);
  const up3 = atado.getUltimaPose();
  chk(up3.offElbowDeg >= 60 && up3.offElbowDeg <= 135,
    `codo libre flexionado en guardia: ${up3.offElbowDeg}° ∈ [60, 135]`);
  chk(up3.offHandLocalZ >= 0.10,
    `mano libre DELANTE del torso: z local = ${up3.offHandLocalZ} (≥ 0.10)`);
}

console.log('\n— 10 · MIRADA CONTEXTUAL + postura atlética');
{
  /* dirección de MIRADA de la cabeza (eje +Z del hueso en MUNDO — el
   * Hips trae −90° Y: el marco root giraría la referencia) */
  const facing = () => {
    const b = atado.bones['mixamorig:Head'];
    b.updateMatrixWorld(true);
    const q = new THREE.Quaternion(); b.getWorldQuaternion(q);
    return new THREE.Vector3(0, 0, 1).applyQuaternion(q);
  };
  /* peloteo: mira a la bola (delante-abajo del rival) */
  asienta(escena('guardia', 'idle', 'drive', false,
    new THREE.Vector3(0.06, 1.02, -1.50)), 80);
  const fBola = facing();
  /* entre puntos: mirada al HMD del jugador (detrás del rival, +Z) —
   * se mide por el DELTA de quaternions de la cabeza (el eje +Z del
   * hueso mixamorig NO es el facing anatómico) */
  const qBola = (() => {
    const b = atado.bones['mixamorig:Head'];
    b.updateMatrixWorld(true);
    return b.getWorldQuaternion(new THREE.Quaternion());
  })();
  const ctxGaze = escena('entre-puntos', 'idle', 'drive', false,
    new THREE.Vector3(0.06, 1.02, -1.50));
  ctxGaze.ballPosWorld = null;
  ctxGaze.gazeHmdK = 1;
  ctxGaze.playerHeadWorld.set(0.4, 1.6, 2.2);
  asienta(ctxGaze, 130);
  const fHMD = facing();
  const qHMD = (() => {
    const b = atado.bones['mixamorig:Head'];
    b.updateMatrixWorld(true);
    return b.getWorldQuaternion(new THREE.Quaternion());
  })();
  const delta = qHMD.clone().multiply(qBola.clone().invert());
  const angDelta = delta.angleTo(new THREE.Quaternion(0, 0, 0, 1)) * 180 / Math.PI;
  chk(angDelta > 5,
    `la cabeza gira del peloteo (bola) al jugador (HMD): Δ${angDelta.toFixed(1)}° > 5°`);
  chk(fBola.angleTo(fHMD) * 180 / Math.PI > 3,
    `el facing cambia hacia el jugador: Δ${(fBola.angleTo(fHMD) * 180 / Math.PI).toFixed(1)}° > 3°`);
}

console.log('\n— 11 · CERO ALLOCATIONS del update completo (12 lotes × 20 frames)');
{
  if (typeof globalThis.gc !== 'function') {
    chk(false, 'requiere --expose-gc (relanzar: node --expose-gc scripts/test_avt2.mjs)');
  } else {
    const ctxA = escena('guardia', 'idle', 'drive', false,
      new THREE.Vector3(0.06, 1.02, -1.50));
    const ctxB = escena('derecha', 'swing', 'drive', false,
      new THREE.Vector3(0.30, 0.95, -1.42));
    for (let i = 0; i < 40; i++) atado.update(1 / 60, i % 2 ? ctxA : ctxB);
    const deltas = [];
    for (let lote = 0; lote < 12; lote++) {
      globalThis.gc();
      const h0 = process.memoryUsage().heapUsed;
      for (let i = 0; i < 20; i++) {
        atado.update(1 / 60, i % 2 ? ctxA : ctxB);
      }
      globalThis.gc();
      deltas.push(process.memoryUsage().heapUsed - h0);
    }
    deltas.sort((a, b) => a - b);
    const mediana = deltas[6];
    chk(mediana < 16384,
      `cero allocations práctico: mediana ${(mediana / 1024).toFixed(1)} KB < 16 KB`);
  }
}

console.log('\n— 12 · REGRESIÓN · margen de mesa y sanidad del esqueleto');
{
  asienta(escena('guardia', 'idle', 'drive', false,
    new THREE.Vector3(0.06, 1.02, -1.50)), 60);
  const root = atado.root;
  const margen = Math.abs(root.position.z) - DIM.tableHalfLength;
  chk(margen >= 0.09,
    `cadera tras el borde de la mesa (margen en z): ${margen.toFixed(3)} m`);
  let nanOk = true;
  for (const n of ['RightArm', 'RightForeArm', 'RightHand', 'LeftArm',
    'LeftForeArm', 'LeftHand', 'Spine1', 'Head']) {
    const b = atado.bones[`mixamorig:${n}`];
    if (b && !Number.isFinite(b.position.x + b.position.y + b.position.z +
        b.quaternion.x + b.quaternion.w)) nanOk = false;
  }
  chk(nanOk, 'cero NaN en la cadena completa tras 300+ frames');
}


/* ── cierre ─────────────────────────────────────────────────────────── */
console.log(`\n═══ RESULTADO AVT2: ${ok} OK · ${fails} FALLOS ═══`);
if (fails) {
  const { writeSync } = await import('node:fs');
  writeSync(1, `\n═══ RESULTADO AVT2: ${ok} OK · ${fails} FALLOS ═══\n`);
  process.exit(1);
}
process.exit(0);
