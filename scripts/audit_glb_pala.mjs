/* PAD1 · Auditoría definitiva del GLB de la pala (composición de nodos verificada
 * contra THREE.Matrix4). Mide en el frame mount-local (q-frame: makePaddleVisual
 * 'grip' = S + position.y), con clasificación por MALLA (ground truth) y por la
 * heurística del spec (para calibratePaddleGeom en runtime).
 * Uso: node scripts/audit_glb_pala.mjs
 */
import { readFileSync } from 'node:fs';

const PALA_SCALE = 0.026;
const PALA_GRIP_Y = -2.9;
const NCOMP = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
const COMP = { 5126: ['getFloat32', 4], 5125: ['getUint32', 4], 5123: ['getUint16', 2], 5121: ['getUint8', 1] };

function parseGLB(path) {
  const buf = readFileSync(path);
  if (buf.readUInt32LE(0) !== 0x46546c67) throw new Error('no GLB: ' + path);
  const jsonLen = buf.readUInt32LE(12);
  const json = JSON.parse(buf.slice(20, 20 + jsonLen).toString('utf8'));
  let off = 20 + jsonLen, bin = null;
  if (off + 8 <= buf.length && buf.readUInt32LE(off + 4) === 0x004e4942) {
    bin = buf.slice(off + 8, off + 8 + buf.readUInt32LE(off));
  }
  return { json, bin };
}

function readAccessor(g, accIdx) {
  const acc = g.json.accessors[accIdx];
  const bv = g.json.bufferViews[acc.bufferView];
  const c = COMP[acc.componentType];
  const ncomp = NCOMP[acc.type];
  const base = (bv.byteOffset || 0) + (acc.byteOffset || 0);
  const stride = bv.byteStride || c[1] * ncomp;
  const dv = new DataView(g.bin.buffer, g.bin.byteOffset + base, acc.count * stride);
  const out = [];
  for (let i = 0; i < acc.count; i++) {
    const v = [];
    for (let k = 0; k < ncomp; k++) v.push(dv[c[0]](i * stride + k * c[1], true));
    out.push(v);
  }
  return out;
}

function nodeMatrix(n) {
  if (n.matrix) return n.matrix;
  const t = n.translation || [0, 0, 0], q = n.rotation || [0, 0, 0, 1], s = n.scale || [1, 1, 1];
  const [x, y, z, w] = q;
  const x2 = x + x, y2 = y + y, z2 = z + z;
  const xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2;
  const wx = w * x2, wy = w * y2, wz = w * z2;
  return [
    (1 - (yy + zz)) * s[0], (xy + wz) * s[0], (xz - wy) * s[0], 0,
    (xy - wz) * s[1], (1 - (xx + zz)) * s[1], (yz + wx) * s[1], 0,
    (xz + wy) * s[2], (yz - wx) * s[2], (1 - (xx + yy)) * s[2], 0,
    t[0], t[1], t[2], 1,
  ];
}
function mul(a, b) {
  const o = new Array(16).fill(0);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
    o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  }
  return o;
}
function ap(m, v) {
  return [
    m[0] * v[0] + m[4] * v[1] + m[8] * v[2] + m[12],
    m[1] * v[0] + m[5] * v[1] + m[9] * v[2] + m[13],
    m[2] * v[0] + m[6] * v[1] + m[10] * v[2] + m[14],
  ];
}

/** vértices en coords mount-local (grip-frame) + etiqueta de malla */
function collect(g) {
  const scene = g.json.scenes[g.json.scene || 0];
  const out = [];
  const walk = (ni, pm) => {
    const n = g.json.nodes[ni];
    const m = mul(pm, nodeMatrix(n));
    if (n.mesh !== undefined) {
      const mesh = g.json.meshes[n.mesh];
      for (const prim of mesh.primitives) {
        if (prim.attributes.POSITION === undefined) continue;
        for (const v of readAccessor(g, prim.attributes.POSITION)) {
          const w = ap(m, v);
          out.push([w[0] * PALA_SCALE, w[1] * PALA_SCALE - PALA_GRIP_Y * PALA_SCALE, w[2] * PALA_SCALE, n.mesh]);
        }
      }
    }
    for (const c of n.children || []) walk(c, m);
  };
  for (const nIdx of scene.nodes) walk(nIdx, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  return out;
}

const mm = (v) => (v * 1000).toFixed(1);
function bbox(V) {
  const b = [9e9, -9e9, 9e9, -9e9, 9e9, -9e9];
  for (const v of V) {
    if (v[0] < b[0]) b[0] = v[0]; if (v[0] > b[1]) b[1] = v[0];
    if (v[1] < b[2]) b[2] = v[1]; if (v[1] > b[3]) b[3] = v[1];
    if (v[2] < b[4]) b[4] = v[2]; if (v[2] > b[5]) b[5] = v[2];
  }
  return b;
}

function audit(path, bladeMeshes) {
  const V = collect(parseGLB(path));
  console.log('='.repeat(78));
  console.log('GLB:', path, '· vértices:', V.length);
  // per-malla
  const meshIds = [...new Set(V.map((v) => v[3]))];
  for (const id of meshIds) {
    const mv = V.filter((v) => v[3] === id);
    const b = bbox(mv);
    let sx = 0, sy = 0, sz = 0;
    for (const v of mv) { sx += v[0]; sy += v[1]; sz += v[2]; }
    console.log(`  mesh ${id}: ${mv.length} vtx · bbox X[${mm(b[0])},${mm(b[1])}] Y[${mm(b[2])},${mm(b[3])}] Z[${mm(b[4])},${mm(b[5])}] · centro (${mm(sx / mv.length)}, ${mm(sy / mv.length)}, ${mm(sz / mv.length)}) mm`);
    // perfil por franjas Y (anchura X y Z)
    const H = b[3] - b[2];
    for (let s = 0; s < 6; s++) {
      const y0 = b[2] + H * s / 6, y1 = b[2] + H * (s + 1) / 6;
      const sl = mv.filter((v) => v[1] >= y0 && v[1] <= y1);
      if (sl.length < 3) continue;
      const sb = bbox(sl);
      console.log(`    franja y[${mm(y0)},${mm(y1)}] n=${sl.length}: X[${mm(sb[0])},${mm(sb[1])}] (an ${mm(sb[1] - sb[0])}) Z[${mm(sb[4])},${mm(sb[5])}]`);
    }
  }
  // ---- clasificación ground truth por malla ----
  const bladeG = V.filter((v) => bladeMeshes.includes(v[3]));
  const handleG = V.filter((v) => !bladeMeshes.includes(v[3]));
  const report = (name, blade, handle) => {
    const bb = bbox(blade), hb = bbox(handle);
    let sx = 0, sy = 0, sz = 0;
    for (const v of blade) { sx += v[0]; sy += v[1]; sz += v[2]; }
    const bx = sx / blade.length, by = sy / blade.length, bz = sz / blade.length;
    const rx = (bb[1] - bb[0]) / 2, ry = (bb[3] - bb[2]) / 2, halfT = (bb[5] - bb[4]) / 2;
    let hx = 0, hz = 0, hMinY = 9e9, hMaxY = -9e9, hMaxR = 0, hMaxHalfW = 0;
    for (const v of handle) { hx += v[0]; hz += v[2]; if (v[1] < hMinY) hMinY = v[1]; if (v[1] > hMaxY) hMaxY = v[1]; }
    hx /= handle.length; hz /= handle.length;
    for (const v of handle) {
      const d = Math.hypot(v[0] - hx, v[2] - hz);
      if (d > hMaxR) hMaxR = d;
      if (Math.abs(v[0] - hx) > hMaxHalfW) hMaxHalfW = Math.abs(v[0] - hx);
    }
    console.log(`--- ${name} ---`);
    console.log(`  hoja: n=${blade.length} centro(${mm(bx)}, ${mm(by)}, ${mm(bz)}) · rx=${mm(rx)} ry=${mm(ry)} halfT=${mm(halfT)}`);
    console.log(`        bbox X[${mm(bb[0])},${mm(bb[1])}] Y[${mm(bb[2])},${mm(bb[3])}] Z[${mm(bb[4])},${mm(bb[5])}]`);
    console.log(`  mango: n=${handle.length} eje x≈${mm(hx)} z≈${mm(hz)} · Y[${mm(hMinY)}, ${mm(hMaxY)}] · halfW_x=${mm(hMaxHalfW)} · radioXZ=${mm(hMaxR)}`);
    const hanY1 = Math.min(-ry * 0.85, hMaxY - by);
    const geom = {
      bladeOffX: bx, bladeOffY: by, bladeOffZ: bz,
      bladeRx: rx, bladeRy: ry, bladeHalfT: Math.max(0.004, halfT),
      hanOffX: hx - bx, hanOffZ: hz - bz,
      hanY0: hMinY - by, hanY1, hanR: Math.max(0.016, hMaxHalfW),
      gripOffX: -bx, gripOffY: -by, gripOffZ: -bz, gripR: 0.036,
    };
    for (const [k, v] of Object.entries(geom)) console.log(`  ${k}: ${v.toFixed(5)} (${mm(v)} mm)`);
    console.log(`  cápsula vs hoja: hanY1+hanR = ${mm(hanY1 + geom.hanR)} · borde hoja abajo = ${mm(-ry)} · ${hanY1 + geom.hanR < -ry ? 'CERO solape' : 'unión sólida'}`);
    console.log(`  cuello real arriba del mango: mount-local Y máx = ${mm(hMaxY)} · borde inferior hoja en eje mango x=${mm(hx)}: ${mm(by - Math.sqrt(Math.max(0, ry * ry - (hx - bx) * (hx - bx))))}`);
    return geom;
  };
  const gG = report('GROUND TRUTH (por malla)', bladeG, handleG);
  // ---- heurística del spec (runtime) ----
  const gb = bbox(V);
  const H = gb[3] - gb[2];
  const midX = (gb[0] + gb[1]) / 2;
  const yCut = gb[2] + 0.42 * H;
  const bladeH = V.filter((v) => v[1] > yCut || Math.abs(v[0] - midX) > 0.025);
  const handleH = V.filter((v) => !(v[1] > yCut || Math.abs(v[0] - midX) > 0.025));
  console.log(`heurística spec: yCut=${mm(yCut)} midX=${mm(midX)} · blade ${bladeH.length} / handle ${handleH.length}`);
  const gH = report('HEURÍSTICA DEL SPEC (runtime)', bladeH, handleH);
  console.log('delta ground-truth vs heurística (mm):');
  for (const k of Object.keys(gG)) {
    if (typeof gG[k] === 'number') console.log(`  ${k}: ${mm(gH[k] - gG[k])}`);
  }
}

// pala.glb: mallas 0/1/3 = hoja (raw Y ≥ −0.957), 2/4 = mango (ground truth por bbox)
audit('public/assets/pala/pala.glb', [0, 1, 3]);
audit('public/assets/pala/pala_pro.glb', [0]);
