/*
 * AVT2 · PROBE DEL FRENTE EN ESCENA (three.js REAL + GLB REAL del dueño).
 *
 * Responde a la revisión del dueño: ¿hacia qué eje apunta REALMENTE el
 * rostro/pecho de basico.glb al instanciarlo (no según el JSON)?
 *  · Muestrea la SkinnedMesh CON skinning aplicado (getVertexPosition +
 *    matrixWorld) — la geometría VISIBLE, no los joints.
 *  · Métricas candidatas para autodetectar el frente:
 *      A) banda cabeza: densidad de vértices por mitad Z
 *      B) banda cabeza: extremo ±z (nariz vs cráneo/cola) + población
 *         cerca del extremo (puntiagudo = cara)
 *      C) banda pecho: extremo ±z y densidad
 *  · Compara con el frente del ESQUELETO (cross de hombros) — el rig de
 *    Tripo viene espejado (labels Left/Right intercambiados respecto a la
 *    malla visible), lo que explica el «de espaldas» en escena.
 *  · Mide también bounds Y de la malla skinneada (escala data-driven) y
 *    alturas de hombro/cabeza en mundo.
 *
 * Uso: node --no-warnings scripts/probe_avt2_facing.mjs
 */
globalThis.window = globalThis;
globalThis.document = {
  hidden: false, visibilityState: 'visible',
  addEventListener: () => {}, removeEventListener: () => {},
  getElementById: () => null,
  createElement: () => ({ style: {}, getContext: () => ({}), addEventListener() {} }),
  createElementNS: (ns, tag) => ({
    style: {}, crossOrigin: null, _cbs: {},
    addEventListener(t, fn) { (this._cbs[t] = this._cbs[t] || []).push(fn); },
    removeEventListener() {},
    set src(v) { setTimeout(() => (this._cbs.load || []).forEach((f) => f()), 0); },
    get src() { return this._ppSrc; },
  }),
};
try { globalThis.navigator = { userAgent: 'node-avt2-probe', language: 'es' }; } catch (e) { /* */ }
globalThis.localStorage = {
  _m: new Map(),
  getItem(k) { return this._m.has(k) ? this._m.get(k) : null; },
  setItem(k, v) { this._m.set(k, String(v)); },
  removeItem(k) { this._m.delete(k); },
  clear() { this._m.clear(); },
};
globalThis.self = globalThis.self || globalThis;
globalThis.addEventListener = globalThis.addEventListener || (() => {});
globalThis.removeEventListener = globalThis.removeEventListener || (() => {});
globalThis.requestAnimationFrame = globalThis.requestAnimationFrame ||
  ((fn) => setTimeout(() => fn(Date.now()), 16));

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const MODS = (f) => fileURLToPath(new URL(`../src/game/modules/${f}`, import.meta.url));
const GLB = fileURLToPath(new URL('../public/assets/avatares/basico.glb', import.meta.url));

const AVIK = await import(MODS('avatar_ik.js'));
const SYS = AVIK.createSkinnedAvatarSystem(THREE);

const buf = readFileSync(GLB);
const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
const escena = await new Promise((res, rej) =>
  new GLTFLoader().parse(ab, '', (g) => res(g.scene), rej));
escena.traverse((o) => {
  const org = o.userData && o.userData.name;
  if (typeof org === 'string' && org.indexOf('mixamorig:') === 0) o.name = org;
});

const atado = SYS.bindGlbAvatar(escena, { ...AVIK.AVATAR_PRESETS.basico });
const escenaReal = escena; // se movió a modelHolder dentro del bind
escenaReal.updateMatrixWorld(true);

let skinned = null;
escenaReal.traverse((o) => { if (o.isSkinnedMesh && !skinned) skinned = o; });
if (!skinned) { console.error('SIN SkinnedMesh'); process.exit(1); }

const posAttr = skinned.geometry.attributes.position;
const nV = posAttr.count;
const MALLA = escenaReal.parent === null ? skinned.parent : skinned.parent;
// muestreo con skinning REAL (bind pose): getVertexPosition aplica
// bindMatrix/skin, luego matrixWorld del nodo malla -> VISIBLE en mundo
const PAZO = 7;                    // stride de muestreo
const pts = [];
const _v = new THREE.Vector3();
const count = Math.floor(nV / PAZO);
for (let i = 0; i < nV; i += PAZO) {
  skinned.getVertexPosition(i, _v);
  skinned.localToWorld(_v);
  pts.push([_v.x, _v.y, _v.z]);
}
console.log(`vértices totales ${nV} · muestreados ${count} (stride ${PAZO})`);

let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9, minZ = 1e9, maxZ = -1e9;
for (const p of pts) {
  minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]);
  minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]);
  minZ = Math.min(minZ, p[2]); maxZ = Math.max(maxZ, p[2]);
}
console.log(`bounds VISUALES (bind, mundo, escala nativa del holder ×${escenaReal.parent.scale.x.toFixed(4)}):`);
console.log(`  x[${minX.toFixed(4)}, ${maxX.toFixed(4)}] y[${minY.toFixed(4)}, ${maxY.toFixed(4)}] z[${minZ.toFixed(4)}, ${maxZ.toFixed(4)}]`);

// ── métricas por bandas (en mundo; el root está en identidad) ─────────
function banda(y0, y1, etiqueta) {
  const sel = pts.filter((p) => p[1] >= y0 && p[1] <= y1);
  if (!sel.length) { console.log(`  ${etiqueta}: sin vértices`); return null; }
  const nPos = sel.filter((p) => p[2] > 0).length;
  const nNeg = sel.length - nPos;
  const zPos = sel.map((p) => p[2]).filter((z) => z > 0);
  const zNeg = sel.map((p) => p[2]).filter((z) => z < 0);
  const ePos = zPos.length ? Math.max(...zPos) : 0;
  const eNeg = zNeg.length ? Math.min(...zNeg) : 0;
  // población a <12 mm del extremo (puntiagudo = pocos vértices)
  const cercaPos = zPos.filter((z) => z > ePos - 0.012).length;
  const cercaNeg = zNeg.filter((z) => z < eNeg + 0.012).length;
  console.log(`  ${etiqueta} n=${sel.length}: mitad +z=${nPos} · mitad −z=${nNeg} · ` +
    `ext +z=${ePos.toFixed(4)} (cerca:${cercaPos}) · ext −z=${eNeg.toFixed(4)} (cerca:${cercaNeg})`);
  return { nPos, nNeg, ePos, eNeg, cercaPos, cercaNeg, n: sel.length };
}

const neck = atado.bones['mixamorig:Neck'], head = atado.bones['mixamorig:Head'];
const sp2 = atado.bones['mixamorig:Spine2'];
neck.updateMatrixWorld(true); head.updateMatrixWorld(true); sp2.updateMatrixWorld(true);
const yNeck = new THREE.Vector3(); neck.getWorldPosition(yNeck);
const yHead = new THREE.Vector3(); head.getWorldPosition(yHead);
const ySp2 = new THREE.Vector3(); sp2.getWorldPosition(ySp2);
const escala = escenaReal.parent.scale.x;
const offY = escenaReal.parent.position.y;
console.log(`\n joints mundo: Neck y=${yNeck.y.toFixed(3)} · Head y=${yHead.y.toFixed(3)} · Spine2 y=${ySp2.y.toFixed(3)}`);
console.log(` (nativos: neck ${(yNeck.y - offY) / escala} head ${(yHead.y - offY) / escala})`);

console.log('\n— BANDAS (mundo bind; VERDAD conocida de las capturas: la cara mira −Z) —');
const bCabeza = banda(yNeck.y + (maxY - yNeck.y) * 0.55, maxY, 'CABEZA   (sup 55% del cráneo)');
const bCara = banda(yHead.y - 0.04, yNeck.y + (maxY - yNeck.y) * 0.35, 'CARA/OJOS(rango ojos-nariz)');
const bPecho = banda(ySp2.y + 0.02, yNeck.y - 0.02, 'PECHO    (spine2→neck)');
const bBoca = banda(yNeck.y - 0.06, yNeck.y + 0.04, 'BOCA     (alrededor de Neck)');

// ── frente según el esqueleto (falla si el rig viene espejado) ────────
const ls = new THREE.Vector3(), rs = new THREE.Vector3();
atado.bones['mixamorig:LeftShoulder'].getWorldPosition(ls);
atado.bones['mixamorig:RightShoulder'].getWorldPosition(rs);
const ldir = ls.clone().sub(rs).normalize();
const fwdSkel = ldir.clone().cross(new THREE.Vector3(0, 1, 0)).normalize();
console.log(`\n— ESQUELETO — LeftShoulder x=${ls.x.toFixed(4)} · RightShoulder x=${rs.x.toFixed(4)} · fwd(skel)=(${fwdSkel.x.toFixed(3)},${fwdSkel.y.toFixed(3)},${fwdSkel.z.toFixed(3)})`);
console.log(`  VERDAD visual (capturas del dueño): la cara/pecho mira −Z => rig ESPEJADO si fwd(skel)=+Z`);

// verdicto de cada métrica candidata
function verdicto(b) {
  if (!b) return '—';
  const density = b.nNeg > b.nPos ? '−Z' : '+Z';
  const ext = Math.abs(b.eNeg) > b.ePos ? '−Z' : '+Z';
  const punta = b.cercaPos < b.cercaNeg ? '+Z' : '−Z'; // pocos vértices cerca del extremo = nariz
  return `densidad→${density} · extremo→${ext} · punta→${punta}`;
}
console.log('\n— VEREDICTOS (esperado: −Z) —');
console.log(`  CABEZA:  ${verdicto(bCabeza)}`);
console.log(`  CARA:    ${verdicto(bCara)}`);
console.log(`  PECHO:   ${verdicto(bPecho)}`);
console.log(`  BOCA:    ${verdicto(bBoca)}`);

// ── estado del brazo dominante SIN corregir (para el informe ANTES) ────
console.log('\n— BRAZO dominante (update de guardia, sin target) —');
atado.update(1 / 60, { sideSign: -1, tableCenterZ: -1.6, tableHalfLength: 1.37,
  tableHalfWidth: 0.7625, tableTopY: 0.76 });
const arm = atado.bones['mixamorig:RightArm'];
const fore = atado.bones['mixamorig:RightForeArm'];
const hand = atado.bones['mixamorig:RightHand'];
const pArm = new THREE.Vector3(), pFore = new THREE.Vector3(), pHand = new THREE.Vector3();
arm.getWorldPosition(pArm); fore.getWorldPosition(pFore); hand.getWorldPosition(pHand);
console.log(`  RightArm    (${pArm.x.toFixed(3)}, ${pArm.y.toFixed(3)}, ${pArm.z.toFixed(3)})`);
console.log(`  RightForeArm(${pFore.x.toFixed(3)}, ${pFore.y.toFixed(3)}, ${pFore.z.toFixed(3)})`);
console.log(`  RightHand   (${pHand.x.toFixed(3)}, ${pHand.y.toFixed(3)}, ${pHand.z.toFixed(3)})`);
const st = atado.getDebugState();
console.log(`  debug: upper ${st.upperLenM} · fore ${st.foreLenM} · hip(${st.hipX}, ${st.hipZ})`);

// ── escala data-driven ────────────────────────────────────────────────
const hMesh = maxY - minY;
console.log('\n— ESCALA data-driven —');
console.log(`  malla visual y[${minY.toFixed(4)}, ${maxY.toFixed(4)}] altura ${hMesh.toFixed(4)} m (nativa, incl. node rot)`);
console.log(`  NOTE: bounds ya incluyen node transforms del GLB; escala final = (1.80−0.5796)/altura`);
