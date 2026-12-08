#!/usr/bin/env node
/* CRAZY PING PONG · AVT2 (v3.10.0) · GENERADOR DEL GLB PLACEHOLDER
 * =====================================================================
 * Genera public/assets/avatares/basico.glb — avatar SKINNED de MEDIO
 * CUERPO con rig Mixamo (nombres EXACTOS mixamorig:*) para el módulo
 * src/game/modules/avatar_ik.js del dueño.
 *
 * CONTRATO del módulo (bindGlbAvatar):
 *  · Huesos llamados mixamorig:Hips/Spine/Spine1/Spine2/Neck/Head y
 *    {Left|Right}{Shoulder,Arm,ForeArm,Hand}.
 *  · Malla de medio cuerpo: y LOCAL ∈ [0, 1.0] desde el CORTE del
 *    muslo (y=0) a la CORONILLA (y=1.0) — el módulo la escala ×h·0.678
 *    y la eleva h·0.322 (1.80 m ⇒ 1.2204 / 0.5796).
 *  · Personaje MIRANDO A +Z (Mixamo por defecto): brazo DERECHO en +X.
 *  · UN material MeshStandardMaterial (el fundido alfa del corte se
 *    inyecta por shader onBeforeCompile; jerseyTint repinta color).
 *
 * EL DUEÑO SUSTITUYE ESTE GLB por el de TRIPO (mismo rig y orientación,
 * misma convención de escala) — regenerando no hace falta: el cargador
 * de c12 lee el fichero tal cual.
 *
 * Uso: node scripts/gen_avatar_glb_avt2.mjs
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/* GLTFExporter usa FileReader.readAsArrayBuffer para el chunk binario del
 * GLB — Node no trae FileReader: pollo el mínimo con Blob.arrayBuffer(). */
if (typeof globalThis.FileReader === 'undefined') {
  globalThis.FileReader = class {
    readAsArrayBuffer(blob) {
      blob.arrayBuffer().then((ab) => {
        this.result = ab;
        this.onloadend && this.onloadend({ target: this });
        this.onload && this.onload({ target: this });
      }, (e) => { this.onerror && this.onerror(e); });
    }
    readAsDataURL(blob) {
      blob.arrayBuffer().then((ab) => {
        this.result = 'data:application/octet-stream;base64,' +
          Buffer.from(ab).toString('base64');
        this.onloadend && this.onloadend({ target: this });
        this.onload && this.onload({ target: this });
      }, (e) => { this.onerror && this.onerror(e); });
    }
  };
}

const SALIDA = fileURLToPath(new URL('../public/assets/avatares/basico.glb', import.meta.url));

/* ── 1 · ESQUELETO (posiciones locales del GLB, coronilla = y 1.0) ──── */
const bone = (name, parent, x, y, z) => {
  const b = new THREE.Bone();
  b.name = name;
  b.position.set(x, y, z);
  if (parent) parent.add(b);
  return b;
};
const hips = bone('mixamorig:Hips', null, 0, 0.336, 0);
const spine = bone('mixamorig:Spine', hips, 0, 0.090, 0);
const spine1 = bone('mixamorig:Spine1', spine, 0, 0.099, 0);
const spine2 = bone('mixamorig:Spine2', spine1, 0, 0.090, 0);
const neck = bone('mixamorig:Neck', spine2, 0, 0.106, 0);
const head = bone('mixamorig:Head', neck, 0, 0.082, 0);
/* brazo derecho en +X (personaje mirando a +Z) — T-pose de Mixamo */
const rSho = bone('mixamorig:RightShoulder', spine2, 0.05, 0.085, 0);
const rArm = bone('mixamorig:RightArm', rSho, 0.12, 0, 0);
const rFore = bone('mixamorig:RightForeArm', rArm, 0.25, 0, 0);
const rHand = bone('mixamorig:RightHand', rFore, 0.22, 0, 0);
/* brazo izquierdo espejado en −X */
const lSho = bone('mixamorig:LeftShoulder', spine2, -0.05, 0.085, 0);
const lArm = bone('mixamorig:LeftArm', lSho, -0.12, 0, 0);
const lFore = bone('mixamorig:LeftForeArm', lArm, -0.25, 0, 0);
const lHand = bone('mixamorig:LeftHand', lFore, -0.22, 0, 0);
const BONES = [hips, spine, spine1, spine2, neck, head,
  rSho, rArm, rFore, rHand, lSho, lArm, lFore, lHand];
const IDX = Object.fromEntries(BONES.map((b, i) => [b.name, i]));

/* ── 2 · MALLA de medio cuerpo (piezas fusionadas en UNA geometría) ─── */
const piezas = [];
const geo = (g) => { g.deleteAttribute('uv'); return g; };

// torso: pecho + yugo, óvalo suave (12×4 segmentos para mezclar pesos)
{
  const t = geo(new THREE.CylinderGeometry(0.152, 0.128, 0.75, 12, 4));
  t.scale(1.25, 1, 0.85);
  t.translate(0, 0.375, 0);
  piezas.push(t);
}
// pelvis (corte del muslo → cadera)
{
  const p = geo(new THREE.CylinderGeometry(0.132, 0.150, 0.14, 12, 1));
  p.scale(1.25, 1, 0.85);
  p.translate(0, 0.07, 0);
  piezas.push(p);
}
// cuello
{
  const n = geo(new THREE.CylinderGeometry(0.052, 0.060, 0.14, 8, 1));
  n.translate(0, 0.745, 0);
  piezas.push(n);
}
// cabeza (coronilla en y 1.0)
{
  const h = geo(new THREE.SphereGeometry(0.108, 16, 12));
  h.scale(0.92, 1.06, 0.96);
  h.translate(0, 0.892, 0.012);
  piezas.push(h);
}
// hombros (juntas esféricas)
for (const s of [1, -1]) {
  const o = geo(new THREE.SphereGeometry(0.062, 10, 8));
  o.translate(s * 0.17, 0.700, 0);
  piezas.push(o);
}
// brazos: húmero (0.17→0.42) · antebrazo (0.42→0.64) · mano (box) — por lado
for (const s of [1, -1]) {
  const up = geo(new THREE.CylinderGeometry(0.054, 0.050, 0.25, 8, 2));
  up.rotateZ(s * Math.PI / 2);
  up.translate(s * 0.295, 0.700, 0);
  piezas.push(up);
  const fo = geo(new THREE.CylinderGeometry(0.046, 0.040, 0.22, 8, 2));
  fo.rotateZ(s * Math.PI / 2);
  fo.translate(s * 0.53, 0.700, 0);
  piezas.push(fo);
  const ha = geo(new THREE.BoxGeometry(0.115, 0.078, 0.040));
  ha.translate(s * 0.695, 0.700, 0);
  piezas.push(ha);
}
const malla = mergeGeometries(piezas, false);

/* ── 3 · PESOS de piel (mezcla lineal por estaciones, bandas de 5 cm) ── */
const ESTACIONES_Y = [
  ['mixamorig:Hips', 0.336], ['mixamorig:Spine', 0.426],
  ['mixamorig:Spine1', 0.525], ['mixamorig:Spine2', 0.615],
  ['mixamorig:Neck', 0.721], ['mixamorig:Head', 0.815],
];
function pesosCentrales(y) {
  if (y <= 0.296) return [[IDX['mixamorig:Hips'], 1]];
  if (y >= 0.865) return [[IDX['mixamorig:Head'], 1]];
  for (let i = 0; i < ESTACIONES_Y.length - 1; i++) {
    const [nA, yA] = ESTACIONES_Y[i];
    const [nB, yB] = ESTACIONES_Y[i + 1];
    const mid = (yA + yB) / 2;
    if (y <= mid + 0.025 || i === ESTACIONES_Y.length - 2) {
      const wA = Math.min(1, Math.max(0, (mid + 0.05 - y) / 0.10));
      return [[IDX[nA], wA], [IDX[nB], 1 - wA]];
    }
  }
  return [[IDX['mixamorig:Head'], 1]];
}
function pesosBrazo(x, y, lado) {
  const S = `mixamorig:${lado}Shoulder`, A = `mixamorig:${lado}Arm`,
    F = `mixamorig:${lado}ForeArm`, H = `mixamorig:${lado}Hand`;
  const ax = Math.abs(x);
  if (y > 0.72) return [[IDX[S], 1]];                       // esfera del hombro por encima de la línea
  if (ax < 0.20) return [[IDX[S], 0.5], [IDX[A], 0.5]];     // junta escapular
  if (ax < 0.42 - 0.03) return [[IDX[A], 1]];               // húmero
  if (ax < 0.42 + 0.03) return [[IDX[A], 0.5], [IDX[F], 0.5]]; // junta del codo
  if (ax < 0.64 - 0.03) return [[IDX[F], 1]];               // antebrazo
  if (ax < 0.64 + 0.03) return [[IDX[F], 0.5], [IDX[H], 0.5]]; // junta de muñeca
  return [[IDX[H], 1]];                                     // mano
}
{
  const pos = malla.getAttribute('position');
  const n = pos.count;
  const si = new Uint16Array(n * 4);
  const sw = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const x = pos.getX(i), y = pos.getY(i);
    let w;
    // brazos: fuera del óvalo del torso y por debajo de la línea de hombros
    if (Math.abs(x) > 0.145 && y < 0.76) {
      w = pesosBrazo(x, y, x > 0 ? 'Right' : 'Left');
    } else {
      w = pesosCentrales(y);
    }
    for (let k = 0; k < 4; k++) {
      si[i * 4 + k] = w[k] ? w[k][0] : 0;
      sw[i * 4 + k] = w[k] ? w[k][1] : 0;
    }
  }
  malla.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
  malla.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
}

/* ── 4 · Escena + bind + export GLB binario ─────────────────────────── */
const escena = new THREE.Group();
escena.name = 'pp_avt2_placeholder';
escena.add(hips);                       // raíz del esqueleto
const mat = new THREE.MeshStandardMaterial({
  color: 0xb9bdc7, roughness: 0.72, metalness: 0.05,
});
const skinned = new THREE.SkinnedMesh(malla, mat);
skinned.name = 'pp_avt2_medio_cuerpo';
skinned.castShadow = true;
skinned.receiveShadow = true;
escena.add(skinned);
escena.updateMatrixWorld(true);
skinned.bind(new THREE.Skeleton(BONES));   // inversos del bind T-pose actual

const exporter = new GLTFExporter();
exporter.parse(escena, (glb) => {
  mkdirSync(SALIDA.slice(0, SALIDA.lastIndexOf('/')), { recursive: true });
  writeFileSync(SALIDA, Buffer.from(glb));
  console.log(`✓ GLB placeholder: ${SALIDA}`);
  console.log(`  ${BONES.length} huesos · ${malla.getAttribute('position').count} vértices · ${glb.byteLength.toLocaleString('es')} B`);
}, (err) => { console.error('FALLO export:', err); process.exit(1); }, { binary: true });
