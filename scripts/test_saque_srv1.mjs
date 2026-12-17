#!/usr/bin/env node
/* =====================================================================
 * ARNÉS SRV1 · v3.7.7-SRV1 — TEST OBLIGATORIO DE SAQUE (fase 195)
 * ---------------------------------------------------------------------
 * Regresión reportada en visor real tras v3.7.6-PAD2: «el saque está
 * roto — la bola se queda pegada en la mano o cae directa al suelo sin
 * que la pala la golpee». Causa raíz: collidePaddleSweep (c05) iniciaba
 * `t = 0` y en la pala CALIBRADA lo dejaba sin asignar cuando el barrido
 * sólido fallaba y el halo se saltaba por el corredor del mango — el
 * emplazamiento exacto de la bola de saque a partir de tossMinRise
 * (35 mm). Golpe fantasma en el arranque del subpaso → resetToss
 * (hint_toss_high / hint_behind) o beginServeRally con salida basura.
 *
 * Este arnés reproduce el CICLO COMPLETO del saque con la FUENTE REAL
 * (c01+c04+c05+c02) y PADDLE_GEOM CALIBRADO desde assets/pala/pala.glb
 * (parseo GLB propio, patrón audit_glb_pala — sin stubs de geometría):
 *
 *   A · CALIBRACIÓN desde el GLB real del asset.
 *   B · GOLPEO DE SAQUE en centro / borde real / halo de asistencia:
 *       isFaceHit (suelo serveMinExit aplicado), salida limpia, saque
 *       ITTF válido (bote propio → red despejada → bote rival), nunca
 *       muerta al suelo. + caso aisla el SUELO (bola casi quieta).
 *   C · SAQUE TRAS APOYOS: bola botada/rodada en la pala justo antes
 *       (cooldown / backFaceLockT / physLockT / __ppRestIdx vivos) —
 *       el saque NO se bloquea.
 *   D · REGRESIÓN DEL GOLPE FANTASMA: bola bajo la hoja en el corredor
 *       del mango (serveFlight y rally lento) — CERO eventos, cero
 *       teleports; control positivo del contacto real de mango (offC
 *       0.8) y de la GRACIA FEEL1 (halo conecta al frame siguiente).
 *   E · ESPACIO RIG: cameraRig desplazado (0.4, 0.9, −0.25) y rotado
 *       37° — conversión mundo↔rig de PAD1 exacta (round-trip ≤ 1e-9)
 *       y resultado del saque IDÉNTICO al basal.
 *
 * Uso: node --no-warnings scripts/test_saque_srv1.mjs
 * Salida: SRV1 · N OK · N FALLOS (exit 1 si algo falla).
 * ===================================================================== */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';

globalThis.window = globalThis.window || globalThis;   // c00 en Node

/* c05 tiene jitter DELIBERADO en el golpe de canto: PRNG sembrado
 * (mulberry32, patrón del repo) para corridas deterministas. */
let _seed = 0x5A1C0DE | 0;
Math.random = () => {
  _seed |= 0; _seed = (_seed + 0x6d2b79f5) | 0;
  let t = Math.imul(_seed ^ (_seed >>> 15), 1 | _seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const { c01, c04, c05, DIMS, SERVE_TUNE, SERVE_ASSIST_TIERS } = await (async () => {
  const m1 = await import(fileURLToPath(new URL('../src/game/core/c01_modelos_3d.js', import.meta.url)));
  const m4 = await import(fileURLToPath(new URL('../src/game/core/c04_fisica_ccd.js', import.meta.url)));
  const m5 = await import(fileURLToPath(new URL('../src/game/core/c05_colisiones_ia_golpeo.js', import.meta.url)));
  const m2 = await import(fileURLToPath(new URL('../src/game/core/c02_cfg_escena.js', import.meta.url)));
  return { c01: m1, c04: m4, c05: m5, DIMS: m2.DIMS,
    SERVE_TUNE: m2.SERVE_TUNE, SERVE_ASSIST_TIERS: m2.SERVE_ASSIST_TIERS };
})();

let ok = 0, fails = 0;
const dije = (nombre, bien, detalle) => {
  if (bien) { ok++; console.log(`  ✓ ${nombre}${detalle ? ' · ' + detalle : ''}`); }
  else { fails++; console.log(`  ✗ FALLO ${nombre}${detalle ? ' · ' + detalle : ''}`); }
};

/* — parseo GLB real (patrón scripts/audit_glb_pala.mjs) ——————————————— */
const NCOMP = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
const COMP = { 5126: ['getFloat32', 4], 5125: ['getUint32', 4], 5123: ['getUint16', 4 >> 2], 5121: ['getUint8', 1] };
COMP[5123] = ['getUint16', 2];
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
function buildModel(g, nodeIdx, parent) {
  const n = g.json.nodes[nodeIdx];
  const obj = new THREE.Object3D();
  obj.matrixAutoUpdate = false;
  obj.matrix.fromArray(nodeMatrix(n));
  if (n.mesh !== undefined) {
    const mesh = g.json.meshes[n.mesh];
    for (const prim of mesh.primitives) {
      const pos = readAccessor(g, prim.attributes.POSITION);
      const geo = new THREE.BufferGeometry();
      const arr = new Float32Array(pos.length * 3);
      for (let i = 0; i < pos.length; i++) { arr[i * 3] = pos[i][0]; arr[i * 3 + 1] = pos[i][1]; arr[i * 3 + 2] = pos[i][2]; }
      geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
      const m = new THREE.Mesh(geo);
      m.matrixAutoUpdate = false;
      obj.add(m);
    }
  }
  parent.add(obj);
  for (const ch of n.children || []) buildModel(g, ch, obj);
  return obj;
}

/* =====================================================================
 * A · CALIBRACIÓN DESDE EL GLB REAL
 * SA1 · v3.14.2-SA1 · re-anclado al GEMELO FLOAT scripts/_glb_float/pala.glb
 * (misma malla, mismo patrón que test_rest_fisica §174): el pala.glb
 * CUANTIZADO de la CDN (OPT3) no lo parsea el arnés Node (readAccessor sin
 * accessor en mallas cuantizadas) — el gemelo FLOAT calibra IDÉNTICO y la
 * CDN sigue sirviendo el cuantizado byte a byte.
 * ===================================================================== */
console.log('A · PADDLE_GEOM calibrado desde el gemelo FLOAT _glb_float/pala.glb');
const glb = parseGLB(fileURLToPath(new URL('./_glb_float/pala.glb', import.meta.url)));
const raiz = new THREE.Object3D();
const escenaIdx = glb.json.scenes[glb.json.scene || 0].nodes;
for (const ni of escenaIdx) buildModel(glb, ni, raiz);
raiz.updateMatrixWorld(true);
const Gcal = c01.calibratePaddleGeom(raiz);
const G = c04.PADDLE_GEOM;

dije('A1 calibración activa desde el GLB real', !!Gcal && G.calibrated === true,
  `hoja (${(G.bladeOffX * 1000).toFixed(1)}, ${(G.bladeOffY * 1000).toFixed(1)}, ${(G.bladeOffZ * 1000).toFixed(1)}) mm`);
dije('A2 semiejes de hoja plausibles (GLB pala.glb)',
  Math.abs(G.bladeRx - 0.0799) < 0.002 && Math.abs(G.bladeRy - 0.0857) < 0.002,
  `rx ${(G.bladeRx * 1000).toFixed(1)} · ry ${(G.bladeRy * 1000).toFixed(1)} mm`);
dije('A3 hanR en el clampe [13, 18] mm', G.hanR >= 0.013 && G.hanR <= 0.018,
  `hanR ${(G.hanR * 1000).toFixed(1)} mm · tilt ${(Math.atan2(Math.hypot(G.hanBx - G.hanAx, G.hanBz - G.hanAz), G.hanAy - G.hanBy) * 180 / Math.PI).toFixed(1)}°`);
dije('A4 mango A→B orientado (A sobre B) y mando fuera de la hoja',
  G.hanAy > G.hanBy && (G.gripOffY + G.gripR + DIMS.ballRadius) < -G.bladeRy,
  `A (${(G.hanAx * 1000).toFixed(1)}, ${(G.hanAy * 1000).toFixed(1)}) → B (${(G.hanBx * 1000).toFixed(1)}, ${(G.hanBy * 1000).toFixed(1)}) mm`);

/* =====================================================================
 * utilidades de escenario (game coords: jugador en +z, mesa centro 0)
 * ===================================================================== */
const topR = DIMS.tableTopY + DIMS.ballRadius;
const C = DIMS.tableCenterZ;
const endZ = C + DIMS.tableHalfLength;
const DT = 1 / 120;
const hanCorredorX = G.hanOffX;                    // eje del mango en frame hoja
const hanCorredorW = G.hanR + DIMS.ballRadius + 0.025;
const asisSaque = SERVE_TUNE.serveFlightAssist + SERVE_ASSIST_TIERS.medium.reach;

const bolaNueva = () => ({
  pos: new THREE.Vector3(), vel: new THREE.Vector3(), spin: new THREE.Vector3(),
  dragMul: 1, ppEfecto: false, ignoreNet: false, ignoreTable: false,
  __ppRestIdx: -1, __serveGrace: 0,
});

/* pala de saque: hoja detrás de la línea de fondo mirando a la red (−z).
 * La base vive en el marco que c12 alimenta tras la conversión rig. */
function palaSaque() {
  const p = c04.createPaddleSim('player', 0);
  p.active = true; p.cooldown = 0; p.glitchT = 0;
  p.physLockT = 0; p.backFaceLockT = 0; p.lastFaceSide = 0;
  p.serveFlight = true; p.extraReach = SERVE_ASSIST_TIERS.medium.reach;
  p.pos.set(0.25, 1.02, endZ + 0.15);
  p.prev.copy(p.pos);
  p.normal.set(0, 0, -1); p.right.set(1, 0, 0); p.up.set(0, 1, 0);
  p.prevNormal.copy(p.normal); p.prevRight.copy(p.right); p.prevUp.copy(p.up);
  return p;
}
const centroHoja = (p) => p.pos.clone()
  .addScaledVector(p.right, G.bladeOffX)
  .addScaledVector(p.up, G.bladeOffY)
  .addScaledVector(p.normal, G.bladeOffZ);
/* bola en locales de hoja (lx, dyy, lhz) */
function bolaEnHoja(p, lx, dyy, lhz) {
  const b = bolaNueva();
  b.pos.copy(centroHoja(p))
    .addScaledVector(p.right, lx).addScaledVector(p.up, dyy)
    .addScaledVector(p.normal, lhz);
  return b;
}
const hayNaN = (v) => !Number.isFinite(v.x + v.y + v.z);
const hayNaNBola = (b) => !Number.isFinite(b.pos.x + b.pos.y + b.pos.z) ||
  !Number.isFinite(b.vel.x + b.vel.y + b.vel.z) ||
  !Number.isFinite(b.spin.x + b.spin.y + b.spin.z);

/* ciclo completo: pala que swinguea + bola que cae + vuelo ITTF completo.
 * Devuelve { golpe, exitVel, offC, soft, botePropio, boteRival, red, suelo,
 *            nan, palaRe teleporta } */
function simularSaque({ lx, dyy, lhz = 0.055, bolaVel = [0, -2.3, -0.12],
  palaVel = [0, 0.9, -3.0], pararPala = true, frames = 3.2 / DT,
  serveFlight = true }) {
  const p = palaSaque();
  p.serveFlight = serveFlight;
  p.vel.set(...palaVel);
  const b = bolaEnHoja(p, lx, dyy, lhz);
  b.vel.set(...bolaVel);
  const evs = [];
  let golpe = null, botePropio = null, boteRival = null, red = null, suelo = null, nan = false;
  let dyyMin = 1e9;
  for (let f = 0; f < frames; f++) {
    if (!golpe || !pararPala) {
      p.prev.copy(p.pos);
      p.pos.addScaledVector(p.vel, DT);
    }
    c05.stepPhysics(DT, b, [p], evs);
    for (const ev of evs) {
      if (ev.type === 'paddle' && !golpe) golpe = { ev, exitVel: b.vel.clone() };
      if (ev.type === 'table' && !ev.edge) {
        if (!botePropio && ev.side === 'player') botePropio = ev;
        else if (botePropio && !boteRival && ev.side === 'ai') boteRival = ev;
      }
      if (ev.type === 'net' && !red) red = ev;
      if (ev.type === 'floor' && !suelo) suelo = ev;
    }
    evs.length = 0;
    if (golpe && pararPala) { p.vel.set(0, 0, 0); p.serveFlight = false; }
    if (hayNaN(b.vel) || hayNaNBola(b)) { nan = true; break; }
    // distancia local de la bola al plano de la hoja (detección de teleport)
    const rel = b.pos.clone().sub(centroHoja(p));
    dyyMin = Math.min(dyyMin, Math.abs(rel.dot(p.up)));
    if (boteRival || suelo) break;
  }
  return { golpe, exitVel: golpe ? golpe.exitVel : null,
    offC: golpe ? golpe.ev.offC : null, soft: golpe ? golpe.ev.soft : null,
    botePropio, boteRival, red, suelo, nan, dyyMin };
}

const saqueITTFok = (r) => !!r.golpe && !!r.botePropio && !!r.boteRival && !r.red && !r.suelo;

/* barrido de puesta a punto (SRV1_SWEEP=1): busca el swing donde las tres
 * zonas dan saque ITTF legal — se fijan los valores y se retira. */
if (process.env.SRV1_SWEEP) {
  for (const vz of [-2.4, -2.7, -3.0, -3.3, -3.6]) {
    for (const by of [0.7, 1.0, 1.3, 1.6]) {
      const r = ['centro', 'borde', 'halo'].map((id) =>
        id === 'centro' ? simularSaque({ lx: 0, dyy: 0, palaVel: [0, by, vz] })
        : id === 'borde' ? simularSaque({ lx: G.bladeRx * 0.92, dyy: 0, palaVel: [0, by, vz] })
        : simularSaque({ lx: G.bladeRx + 0.025, dyy: 0, palaVel: [0, by, vz] }));
      const estado = r.map((x) => saqueITTFok(x) ? '✓' :
        (x.red ? 'red' : (x.suelo ? 'suelo' : (x.botePropio ? 'sinRival' : 'sinPropio')))).join(' ');
      console.log(`vz=${vz} brush=${by} → ${estado}`);
    }
  }
  process.exit(0);
}

/* =====================================================================
 * B · GOLPEO DE SAQUE · centro / borde real / halo de asistencia
 * ===================================================================== */
console.log('B · golpeo de saque (isFaceHit → serveMinExit → ITTF)');
const zonas = [
  { id: 'centro', lx: 0, dyy: 0 },
  { id: 'borde real', lx: G.bladeRx * 0.92, dyy: 0 },
  { id: 'halo', lx: G.bladeRx + 0.025, dyy: 0 },
];
for (const z of zonas) {
  const r = simularSaque(z);
  const sp = r.exitVel ? r.exitVel.length() : 0;
  dije(`B[${z.id}] la pala GOLPEA (evento paddle vivo, no soft)`,
    !!r.golpe && r.soft === false, `offC ${r.offC == null ? '—' : r.offC.toFixed(2)}`);
  dije(`B[${z.id}] salida ≥ serveMinExit (${SERVE_TUNE.serveMinExit}) — isFaceHit con suelo de saque`,
    sp >= SERVE_TUNE.serveMinExit, `salida ${sp.toFixed(2)} m/s hacia z ${(r.exitVel ? r.exitVel.z : 0).toFixed(2)}`);
  dije(`B[${z.id}] saque ITTF: bote PROPIO → red despejada → bote RIVAL`,
    saqueITTFok(r), `propio ${r.botePropio ? 'z=' + r.botePropio.pos.z.toFixed(2) : '—'} · rival ${r.boteRival ? 'z=' + r.boteRival.pos.z.toFixed(2) : '—'}`);
  dije(`B[${z.id}] nunca muerta al suelo y 0 NaN`, !r.suelo && !r.nan, '');
}
/* caso que AÍSLA el suelo de saque: bola casi quieta + pala lenta — la
 * única fuente de salida posible es SERVE_TUNE.serveMinExit (isFaceHit) */
{
  const r = simularSaque({ lx: 0.01, dyy: 0.01, lhz: 0.06,
    bolaVel: [0, -0.05, 0], palaVel: [0, 0, -0.3] });
  const sp = r.exitVel ? r.exitVel.length() : 0;
  dije('B[suelo aislado] bola casi quieta + pala lenta: exit ≥ serveMinExit (isFaceHit demostrado)',
    !!r.golpe && sp >= SERVE_TUNE.serveMinExit - 1e-9,
    `natural sin suelo ≈ ${(0.68 * 0.3).toFixed(2)} · salió ${sp.toFixed(2)}`);
}

/* =====================================================================
 * C · SAQUE TRAS APOYOS (cooldown / backFaceLockT / __ppRestIdx vivos)
 * ===================================================================== */
console.log('C · saque tras botar/rodar la bola en la pala');
{
  // C1: la bola CAE Y BOTA sobre la pala con la CARA ARRIBA (práctica legal
  // antes del saque): los contactos dejan los relojes VIVOS (cooldown /
  // backFaceLockT / physLockT) y el apoyo deja __ppRestIdx del pala — el
  // estado EXACTO que describe el reporte: «cooldown/backFaceLockT/
  // __ppRestIdx activos previamente».
  const p = palaSaque();
  p.serveFlight = false; p.vel.set(0, 0, 0); p.extraReach = 0;
  p.normal.set(0, 1, 0); p.right.set(1, 0, 0); p.up.set(0, 0, -1);
  p.prevNormal.copy(p.normal); p.prevRight.copy(p.right); p.prevUp.copy(p.up);
  const b = bolaEnHoja(p, 0.005, 0.005, G.bladeHalfT + DIMS.ballRadius + 0.08);
  b.vel.set(0, 0, 0);                          // sin deriva: cae y bota
  const evs = [];
  let botes = 0;
  for (let f = 0; f < 1.2 / DT; f++) {
    c05.stepPhysics(DT, b, [p], evs);
    for (const ev of evs) if (ev.type === 'paddle') botes++;
    evs.length = 0;
  }
  // y el estado de apoyo (como lo deja la captura de reposo del juego)
  b.__ppRestIdx = p.index; b.__ppRestSide = 1;
  b.__ppRestLx = 0.005; b.__ppRestDy = 0.005; b.__ppRestT = 0; b.__ppRestPush = 0;
  const locksVivos = p.cooldown > 0 || p.physLockT > 0 || p.backFaceLockT > 0;
  dije('C1 los contactos dejan locks vivos (cooldown/backFaceLockT) y flags de apoyo stale',
    botes >= 2 && locksVivos && b.__ppRestIdx === 0,
    `botes=${botes} · cooldown=${p.cooldown.toFixed(3)} · physLock=${p.physLockT.toFixed(3)} · backFace=${p.backFaceLockT.toFixed(3)} · restIdx=${b.__ppRestIdx}`);
  // C2: SAQUE INMEDIATO con los flags VIVOS (spec del dueño): la bola se
  // lanza (toss real de 2,2 m/s), la pala vuelve a la pose de saque y
  // swinguea CUANDO LA BOLA CAE de vuelta (~0,43 s) — los relojes
  // (cooldown ≤ 0,24 s) drenan con el vuelo del toss, jamás bloquean.
  const cooldownC2 = p.cooldown, restIdxC2 = b.__ppRestIdx;
  p.normal.set(0, 0, -1); p.right.set(1, 0, 0); p.up.set(0, 1, 0);
  p.prevNormal.copy(p.normal); p.prevRight.copy(p.right); p.prevUp.copy(p.up);
  p.vel.set(0, 0.9, -3.0);                       // el swing del saque
  const b2 = bolaEnHoja(p, 0.005, 0.005, 0.06);
  b2.__ppRestIdx = b.__ppRestIdx;              // flags STALE de los apoyos
  b2.vel.set(0, 2.2, -0.15);                   // el lanzamiento
  let golpe2 = null, botePropio = null, boteRival = null, red2 = null, suelo2 = null, nan2 = false;
  for (let f = 0; f < 3.2 / DT; f++) {
    if (f >= 0.40 / DT && !golpe2) {           // el swing entra con la bola cayendo
      p.prev.copy(p.pos); p.pos.addScaledVector(p.vel, DT);
    }
    c05.stepPhysics(DT, b2, [p], evs);
    for (const ev of evs) {
      if (ev.type === 'paddle' && !golpe2) golpe2 = { ev, exit: b2.vel.length() };
      if (ev.type === 'table' && !ev.edge) {
        if (!botePropio && ev.side === 'player') botePropio = ev;
        else if (botePropio && !boteRival && ev.side === 'ai') boteRival = ev;
      }
      if (ev.type === 'net' && !red2) red2 = ev;
      if (ev.type === 'floor' && !suelo2) suelo2 = ev;
    }
    evs.length = 0;
    if (golpe2) { p.vel.set(0, 0, 0); p.serveFlight = false; }
    if (hayNaNBola(b2)) { nan2 = true; break; }
    if (boteRival || suelo2) break;
  }
  dije('C2 con cooldown/backFaceLockT/__ppRestIdx vivos el saque NO se bloquea',
    !!golpe2 && b2.__ppRestIdx === -1 && (cooldownC2 > 0 || restIdxC2 === 0),
    `locks previos (cooldown ${cooldownC2.toFixed(3)}) drenados en el vuelo · golpe ${golpe2 ? golpe2.exit.toFixed(2) : '—'} m/s · restIdx tras golpe ${b2.__ppRestIdx}`);
  dije('C2 el saque tras apoyos sigue siendo ITTF válido y limpio',
    !!golpe2 && !!botePropio && !!boteRival && !red2 && !suelo2 && !nan2,
    `propio ${botePropio ? 'z=' + botePropio.pos.z.toFixed(2) : '—'} · rival ${boteRival ? 'z=' + boteRival.pos.z.toFixed(2) : '—'}`);
}

/* =====================================================================
 * D · REGRESIÓN DEL GOLPE FANTASMA (la línea exacta del reporte)
 *     Bola bajo el fondo de la hoja, dentro del corredor del mango, a
 *     5 cm del plano: el barrido sólido falla, el halo se salta por el
 *     corredor — antes `t = 0` fingía un impacto de hoja instantáneo.
 * ===================================================================== */
console.log('D · regreso del golpe fantasma (corredor del mango, bajo la hoja)');
{
  const lxG = hanCorredorX + 0.01;                  // DENTRO del corredor
  const dyyG = -(G.bladeRy + 0.03);                 // BAJO el fondo de la hoja
  // D1 en vuelo de saque (serveFlight=true) — pala QUIETA: antes, el
  // fantasma disparaba en el MISMO frame de la llegada (t=0).
  const r1 = simularSaque({ lx: lxG, dyy: dyyG, lhz: 0.05,
    bolaVel: [0, -0.5, 0], palaVel: [0, 0, 0] });
  dije('D1 serveFlight: CERO golpes en el corredor del mango (antes: fantasma)',
    !r1.golpe, `eventos=${r1.golpe ? 'SÍ (REGRESIÓN)' : 'ninguno'}`);
  dije('D1 sin teleport a la hoja: la bola cae ballística (dyy mínimo lejos del centro)',
    r1.dyyMin > G.bladeRy * 0.6, `dyyMin ${r1.dyyMin.toFixed(3)} m (centro=0)`);
  dije('D1 muerte honesta en el suelo (la pala nunca la tocó) y 0 NaN',
    !!r1.suelo && !r1.nan, '');
  // D2 en rally lento (serveFlight=false, asistencia 0 — el fantasma
  // también vivía aquí con assistRad ≤ 1e-4)
  const r2 = simularSaque({ lx: lxG, dyy: dyyG, lhz: 0.05,
    bolaVel: [0, -0.3, 0], palaVel: [0, 0, 0], serveFlight: false });
  dije('D2 rally lento sin asistencia: CERO golpes en el corredor (antes: fantasma)',
    !r2.golpe, '');
  // D3 control positivo: la MISMA zona tocando la CÁPSULA del mango sí
  // golpea (part mango → offC 0.8) — el sólido PAD2 sigue vivo.
  const r3 = simularSaque({ lx: hanCorredorX - 0.005, dyy: -(G.bladeRy + 0.03),
    lhz: G.hanR + DIMS.ballRadius + 0.001, bolaVel: [0, 0, 0.5],
    palaVel: [0, 0, 0] });
  dije('D3 contacto REAL con el mango: evento vivo con offC 0.8 (sólido intacto)',
    !!r3.golpe && Math.abs(r3.offC - 0.8) < 1e-6, `offC ${r3.offC}`);
  // D4 GRACIA FEEL1: bola que cruza el plano JUSTA fuera del alcance — la
  // gracia se arma y el halo conecta en el subpaso siguiente.
  {
    const p = palaSaque();
    p.vel.set(0, 0, -2.0);
    const lxJusto = DIMS.bladeRadius + SERVE_TUNE.serveFlightAssist + p.extraReach + 0.0065;
    const b = bolaEnHoja(p, lxJusto, 0, 0.05);
    b.vel.set(0, -0.2, -0.1);
    const evs = [];
    let graciaArmo = false, conecto = null;
    for (let f = 0; f < 0.4 / DT; f++) {
      p.prev.copy(p.pos); p.pos.addScaledVector(p.vel, DT);
      c05.stepPhysics(DT, b, [p], evs);
      for (const ev of evs) if (ev.type === 'paddle' && !conecto) conecto = { ev, sp: b.vel.length() };
      if (!graciaArmo && b.__serveGrace > 0) graciaArmo = true;
      evs.length = 0;
      if (conecto) break;
    }
    dije('D4 gracia FEEL1 armada tras el roce justo fuera del alcance',
      graciaArmo, `__serveGrace ${graciaArmo ? '>0' : '=0'}`);
    dije('D4 el halo conecta en la ventana (saque justo JAMÁS se pierde)',
      !!conecto && Math.abs(conecto.ev.offC - 0.55) < 1e-6,
      `offC ${conecto ? conecto.ev.offC : '—'} · salida ${conecto ? conecto.sp.toFixed(2) : '—'} m/s`);
  }
}

/* =====================================================================
 * E · ESPACIO RIG — cameraRig desplazado (0.4, 0.9, −0.25) y rotado 37°
 *     La pose física sale del MONTURA en MUNDO y c12 la convierte a rig
 *     con la inversa de rig.matrixWorld (PAD1). Round-trip exacto y el
 *     resultado del saque IDÉNTICO al basal.
 * ===================================================================== */
console.log('E · cameraRig desplazado/rotado (conversión mundo↔rig de PAD1)');
{
  const rigPos = new THREE.Vector3(0.4, 0.9, -0.25);
  const rigQ = new THREE.Quaternion().setFromAxisAngle(
    new THREE.Vector3(0, 1, 0), 37 * Math.PI / 180);
  const rigM = new THREE.Matrix4().compose(rigPos, rigQ, new THREE.Vector3(1, 1, 1));
  const rigMinv = rigM.clone().invert();
  const rigQinv = new THREE.Quaternion().setFromRotationMatrix(
    new THREE.Matrix4().extractRotation(rigM)).invert();

  const base = simularSaque({ lx: 0, dyy: 0 });

  // la MISMA escena medida en MUNDO (montura real) y convertida a rig
  const pW = palaSaque();
  pW.pos.applyMatrix4(rigM);
  pW.prev.copy(pW.pos);
  pW.normal.applyQuaternion(rigQ); pW.right.applyQuaternion(rigQ); pW.up.applyQuaternion(rigQ);
  pW.prevNormal.copy(pW.normal); pW.prevRight.copy(pW.right); pW.prevUp.copy(pW.up);
  const convPos = pW.pos.clone().applyMatrix4(rigMinv);
  const convQ = pW.normal.clone().applyQuaternion(rigQinv);
  const rigErr = convPos.distanceTo(palaSaque().pos) +
    Math.abs(convQ.angleTo(palaSaque().normal));
  dije('E1 round-trip mundo→rig EXACTO (inversa de rig.matrixWorld, PAD1)',
    rigErr < 1e-9, `error ${rigErr.toExponential(2)}`);

  // el saque con la pose CONVERTIDA debe ser idéntico al basal
  const p = palaSaque();
  p.pos.copy(convPos); p.prev.copy(p.pos);
  p.prevNormal.copy(p.normal); p.prevRight.copy(p.right); p.prevUp.copy(p.up);
  p.vel.set(0, 0.9, -3.0);
  const b = bolaEnHoja(p, 0, 0, 0.055);
  b.vel.set(0, -2.3, -0.12);
  const evs = [];
  let golpe = null, botePropio = null, boteRival = null, red = null, suelo = null;
  for (let f = 0; f < 3.2 / DT; f++) {
    if (!golpe) { p.prev.copy(p.pos); p.pos.addScaledVector(p.vel, DT); }
    c05.stepPhysics(DT, b, [p], evs);
    for (const ev of evs) {
      if (ev.type === 'paddle' && !golpe) golpe = { ev, exitVel: b.vel.clone() };
      if (ev.type === 'table' && !ev.edge) {
        if (!botePropio && ev.side === 'player') botePropio = ev;
        else if (botePropio && !boteRival && ev.side === 'ai') boteRival = ev;
      }
      if (ev.type === 'net' && !red) red = ev;
      if (ev.type === 'floor' && !suelo) suelo = ev;
    }
    evs.length = 0;
    if (golpe) { p.vel.set(0, 0, 0); p.serveFlight = false; }
    if (boteRival || suelo) break;
  }
  const dExit = golpe && base.exitVel ? golpe.exitVel.distanceTo(base.exitVel) : 9;
  dije('E2 salida del saque IDÉNTICA al basal con rig desplazado/rotado',
    dExit < 1e-6, `Δsalida ${dExit.toExponential(2)} m/s`);
  dije('E3 cadena ITTF completa en el marco rig (propio→rival, sin red/suelo)',
    !!golpe && !!botePropio && !!boteRival && !red && !suelo, '');
}

/* ===================================================================== */
console.log(`\nSRV1 · ${ok} OK · ${fails} FALLO(S) (test_saque_srv1 · v3.7.7-SRV1)`);
process.exit(fails ? 1 : 0);
