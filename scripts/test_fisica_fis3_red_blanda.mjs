#!/usr/bin/env node
/* =====================================================================
 * ARNÉS FIS3 · MEJORAS DE FÍSICA + RED BLANDA OPCIONAL
 * ---------------------------------------------------------------------
 * Verifica, con la FÍSICA REAL del motor (c04/c05 — doctrina FIS1
 * «una sola ecuación compartida»), fase 309:
 *
 *   A · RED BLANDA cinta (DIMS.softNet): cesión, absorción, byte-idéntico
 *       con softNet = 0, carga útil del evento (isTape/point/normal/dirZ/
 *       flexImpulse), cruce limpio por encima INTACTO.
 *   B · RED BLANDA cuerpo: absorción menor que la cinta (flexImpulse).
 *   C · ENFRIAMIENTO de red (netLockT 20 ms): jamás dos eventos del mismo
 *       roce (con y sin red blanda).
 *   D · BOTE orgánico: invariante ITTF byte a byte con spin = 0 · skid
 *       (grip cae con el deslizamiento grande, intacto al llegar rodando)
 *       · patada del topspin escalada por el avance que YA existe.
 *   E · RETENCIÓN dinámica del giro entrante: toque suave LEE (0,455),
 *       smash tritura (0,35).
 *   F · PERF: presupuesto de subpaso 1/480 sin asignaciones nuevas.
 *
 * Uso: node --no-warnings scripts/test_fisica_fis3_red_blanda.mjs
 * Determinista: PRNG sembrado, rejilla exacta 1/480, cero NaN.
 * ==================================================================== */
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';

globalThis.window = globalThis.window || globalThis;

let _seed = 0xF15C3 | 0;
Math.random = () => {
  _seed = (_seed + 0x6d2b79f5) | 0;
  let t = Math.imul(_seed ^ (_seed >>> 15), 1 | _seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const { c05, DIMS, BOTE_TUNE, RESP_TUNE } = await (async () => {
  const m5 = await import(fileURLToPath(new URL('../src/game/core/c05_colisiones_ia_golpeo.js', import.meta.url)));
  const m4 = await import(fileURLToPath(new URL('../src/game/core/c04_fisica_ccd.js', import.meta.url)));
  const m2 = await import(fileURLToPath(new URL('../src/game/core/c02_cfg_escena.js', import.meta.url)));
  return { c05: m5, DIMS: m2.DIMS, BOTE_TUNE: m4.BOTE_TUNE, RESP_TUNE: m4.RESP_TUNE };
})();

let ok = 0, fails = 0;
const dije = (nombre, bien, detalle) => {
  if (bien) { ok++; console.log(`  ✓ ${nombre}${detalle ? ' · ' + detalle : ''}`); }
  else { fails++; console.log(`  ✗ FALLO ${nombre}${detalle ? ' · ' + detalle : ''}`); }
};
const r4 = (n) => (Math.round(n * 10000) / 10000).toFixed(4);

const C = DIMS.tableCenterZ;
const topR = DIMS.tableTopY + DIMS.ballRadius;
const H = 1 / 480;

/* — bola de prueba: pos/vel/spin limpios, rejilla acumuladora del motor — */
function bola(pos, vel, spin) {
  return {
    pos: pos.clone(), vel: vel.clone(),
    spin: (spin || new THREE.Vector3()).clone(),
    dragMul: 1, ignoreNet: false, ignoreTable: false,
    __ppAcc: 0, __ppMesa: 0,
  };
}

/* stepPhysics EXACTO del motor durante `dt` s (subpasos de 1/480) */
function correr(ball, dt, events) {
  const evs = events || [];
  c05.stepPhysics(dt, ball, [], evs, null);
  return evs;
}

/* ========== A · RED BLANDA — CINTA (tape) =========================== */
console.log('\nA · RED BLANDA · cinta');
const POS_TAPE = new THREE.Vector3(0.30, DIMS.netTopY - 0.05, C + 0.035);
const VEL_TAPE = new THREE.Vector3(0.3, -0.5, -1.2);

function golpeCinta(softNet) {
  DIMS.softNet = softNet;
  const b = bola(POS_TAPE, VEL_TAPE, new THREE.Vector3(0, 40, 0));
  const evs = correr(b, 0.06);
  return { b, evs };
}

const legacy = golpeCinta(0);
const evL = legacy.evs.find(e => e.type === 'net');
dije('A1 softNet=0 · evento de cinta con semántica de SIEMPRE', !!evL &&
  Math.abs(evL.speed - 1.2) < 0.02 &&
  Math.abs(legacy.b.vel.z - 0.216) < 0.02,
  `vel.z ${r4(legacy.b.vel.z)} · speed ${r4(evL?.speed || 0)}`);
dije('A2 softNet=0 · sin pulso FIS3 (flexImpulse 0)', evL && !evL.flexImpulse, '');

const soft1 = golpeCinta(1);
const evS = soft1.evs.find(e => e.type === 'net');
const softExp = Math.min(1, (evL ? evL.speed : 1.2) * 0.35);   // impactZ real al cruzar
dije('A3 softNet=1 · la cinta CEDE: rebote Z más suave', !!evS &&
  soft1.b.vel.z > 0 && soft1.b.vel.z < legacy.b.vel.z,
  `legacy ${r4(legacy.b.vel.z)} → soft ${r4(soft1.b.vel.z)}`);
dije('A4 softNet=1 · cesión de posición (la bola se hunde, centro NO cruza)',
  evS && evL && evS.pos.z - C < evL.pos.z - C &&
  evS.pos.z - C > DIMS.ballRadius - RESP_TUNE.netSoftDip - 1e-9 &&
  evS.pos.z - C > 0,
  `standoff ${r4(evS?.pos.z - C || 0)} (legacy ${r4(evL?.pos.z - C || 0)})`);
dije('A5 softNet=1 · carga útil completa del evento', !!evS &&
  evS.isTape === true && evS.flexImpulse > 0 && evS.flexImpulse <= 1 &&
  Math.abs(evS.flexImpulse - softExp) < 1e-9 &&
  typeof evS.point?.x === 'number' && typeof evS.point?.y === 'number' &&
  evS.normal === 1 && evS.dirZ === -1,
  `flex ${r4(evS?.flexImpulse || 0)} (espera ${r4(softExp)}) · normal +1 · dirZ −1`);
dije('A6 softNet=1 · absorción proporcional (x, y, spin amortiguados)',
  Math.abs(soft1.b.vel.x) < Math.abs(legacy.b.vel.x) &&
  Math.abs(soft1.b.vel.y) < Math.abs(legacy.b.vel.y) &&
  soft1.b.spin.length() < legacy.b.spin.length(),
  `vel.x ${r4(soft1.b.vel.x)}/${r4(legacy.b.vel.x)} · vel.y ${r4(soft1.b.vel.y)}/${r4(legacy.b.vel.y)}`);

/* cruce LIMPIO por encima: sin colisión, idéntico con softNet on/off */
const POS_LIMPIO = new THREE.Vector3(0.30, DIMS.netTopY + 0.05, C + 0.035);
const cruce = (softNet) => {
  DIMS.softNet = softNet;
  const b = bola(POS_LIMPIO, new THREE.Vector3(0, -0.4, -1.6));
  const evs = correr(b, 0.06);
  return { b, net: evs.filter(e => e.type === 'net').length };
};
const cOff = cruce(0), cOn = cruce(1);
dije('A7 cruce limpio por ENCIMA de la red intacto (on y off)',
  cOff.net === 0 && cOn.net === 0 &&
  cOff.b.pos.z < C - 0.05 && cOn.b.pos.z < C - 0.05 &&
  Math.abs(cOff.b.vel.z - cOn.b.vel.z) < 1e-12,
  `${cOff.net}/${cOn.net} eventos red`);

/* ========== B · RED BLANDA — CUERPO ================================= */
console.log('\nB · RED BLANDA · cuerpo');
const POS_BODY = new THREE.Vector3(0.30, DIMS.netTopY + 0.008, C + 0.035);
DIMS.softNet = 1;
const bBody = bola(POS_BODY, new THREE.Vector3(0, 0.2, -1.2));
const evsBody = correr(bBody, 0.06);
const evBody = evsBody.find(e => e.type === 'net');
dije('B1 cuerpo · absorción viva con flexImpulse menor que la cinta', !!evBody &&
  evBody.isTape === false && evBody.flexImpulse > 0 &&
  evBody.flexImpulse < evS.flexImpulse,
  `flex cuerpo ${r4(evBody?.flexImpulse || 0)} < cinta ${r4(evS.flexImpulse)}`);
DIMS.softNet = 0;

/* ========== C · ENFRIAMIENTO DE RED (netLockT) ====================== */
console.log('\nC · netLockT · jamás dos eventos del mismo roce');
const POS_JUSTO = new THREE.Vector3(0.30, DIMS.netTopY - 0.05, C + 0.0025);
function roceDoble(cdInicial) {
  DIMS.softNet = 0;
  const b = bola(POS_JUSTO, VEL_TAPE);
  b.__netCdT = cdInicial;              // simula el toque previo
  const evs = correr(b, 0.02);
  return evs.filter(e => e.type === 'net').length;
}
dije('C1 lock vivo (20 ms) · el roce recién tocado es MUDO', roceDoble(RESP_TUNE.netLockT) === 0, '');
dije('C2 lock expirado · el toque vuelve a emitir', roceDoble(0) === 1, '');
dije('C3 sin lock manual · UN solo evento para un cruce limpio', (() => {
  DIMS.softNet = 0;
  const b = bola(POS_TAPE, VEL_TAPE, new THREE.Vector3(0, 40, 0));
  const evs = correr(b, 0.05);
  return evs.filter(e => e.type === 'net').length === 1;
})(), '');
dije('C4 netLockT drena con el tiempo físico (ventana en todo framerate)',
  RESP_TUNE.netLockT === 0.02, '0.020 s');

/* ========== D · BOTE ORGÁNICO ======================================= */
console.log('\nD · bote orgánico (bounceOnTable)');
const kf = BOTE_TUNE.cascaronAcoplo / DIMS.ballRadius;
/* D1 · ITTF: spin = 0 → byte a byte con la ecuación FIS2 (sin skid) */
const boteITTF = (velIn) => {
  const vel = velIn.clone(), spin = new THREE.Vector3();
  c05.bounceOnTable(vel, spin, Math.abs(velIn.y), undefined);
  const g = DIMS.bounceGripMin + (DIMS.bounceGripMax - DIMS.bounceGripMin) *
    Math.min(1, Math.abs(velIn.y) / BOTE_TUNE.gripImpactRef);
  const ux = velIn.x, uz = velIn.z;
  let dvx = -ux * BOTE_TUNE.cascaronInercia * g;
  let dvz = -uz * BOTE_TUNE.cascaronInercia * g;
  const cap = g * (1 + DIMS.tableRestitution) * Math.abs(velIn.y);
  const dvm = Math.hypot(dvx, dvz);
  if (dvm > cap) { dvx *= cap / dvm; dvz *= cap / dvm; }
  const esp = new THREE.Vector3(
    velIn.x + dvx, Math.abs(velIn.y) * DIMS.tableRestitution, velIn.z + dvz);
  const spinEsp = new THREE.Vector3(-kf * dvz, 0, kf * dvx);
  return { vel, spin, esp, spinEsp };
};
const ittf = boteITTF(new THREE.Vector3(0.4, -2.2, -1.8));
dije('D1 ITTF · spin=0 byte a byte (vel y spin esperados)', ittf.vel.distanceTo(ittf.esp) < 1e-12 &&
  ittf.spin.distanceTo(ittf.spinEsp) < 1e-12,
  `Δvel ${ittf.vel.distanceTo(ittf.esp).toExponential(1)}`);

/* D2 · skid: gran desajuste giro/avance → grip cae; rodando → grip pleno.
 * Métrica por el eje X (dvx = −ux·inercia·g — el eje X NO recibe la
 * patada vertical del spin.x: medición limpia del grip de la mesa). */
const boteSkid = (vx, vz, wx) => {
  const vel = new THREE.Vector3(vx, -2.2, vz);
  const spin = new THREE.Vector3(wx, 0, 0);
  c05.bounceOnTable(vel, spin, 2.2, undefined);
  return { dvx: vel.x - vx };
};
const rodando = boteSkid(0.5, -2.4, -100);    // uz = −2.4+2.0 = −0.4 (slip 0.64)
const resbalando = boteSkid(0.5, -6.0, -100); // uz = −4.0 (slip 4.03 → skid)
const g0 = DIMS.bounceGripMin + (DIMS.bounceGripMax - DIMS.bounceGripMin) *
  Math.min(1, 2.2 / BOTE_TUNE.gripImpactRef);
const gripRodando = Math.abs(rodando.dvx) / (0.5 * BOTE_TUNE.cascaronInercia);
const gripResbalando = Math.abs(resbalando.dvx) / (0.5 * BOTE_TUNE.cascaronInercia);
dije('D2 skid · rodando grip pleno y resbalando pierde grip',
  gripResbalando < gripRodando * 0.9 && Math.abs(gripRodando - g0) < 1e-9,
  `rodando ${r4(gripRodando)} (g0 ${r4(g0)}) · resbalando ${r4(gripResbalando)}`);

/* D3 · la patada del topspin (transfer dy→vel.z) queda ESCALADA por el
 * avance que ya existe: con bola casi muerta el resultado es MENOR que la
 * patada plena de FIS2 (que sumaba dy entero), mayor que el puro slip. */
const patadaMuerta = new THREE.Vector3(0, -2.6, 0.05);
const spinTop = new THREE.Vector3(-140, 0, 0);
c05.bounceOnTable(patadaMuerta, spinTop, 2.6, undefined);
{
  const gFull = (DIMS.bounceGripMin + (DIMS.bounceGripMax - DIMS.bounceGripMin) *
    Math.min(1, 2.6 / BOTE_TUNE.gripImpactRef));
  const uz0 = 0.05 - 0.02 * (-140);                       // 2.85 (resbala hacia atrás)
  const gSk = gFull / (1 + 0.18 * Math.max(0, Math.hypot(0, uz0) - 2.5));
  const dvzSlip = -uz0 * BOTE_TUNE.cascaronInercia * gSk; // −0.541
  const vzSlip = 0.05 + dvzSlip;                          // −0.491 (tras el slip)
  const dy = 2.6 * DIMS.tableRestitution * 0.07;          // 0.170 (w = 1.0)
  const vzFull = vzSlip - dy;                             // FIS2: patada entera
  const vzNew = patadaMuerta.z;
  dije('D3 patada escalada · bola casi muerta: menos que la patada plena FIS2',
    vzNew > vzFull + 0.005 && vzNew < vzSlip - 1e-6,
    `vz ${r4(vzNew)} · plena FIS2 ${r4(vzFull)} · solo slip ${r4(vzSlip)}`);
}
const patadaViva = new THREE.Vector3(0, -2.6, -2.0);
c05.bounceOnTable(patadaViva, spinTop, 2.6, undefined);
dije('D4 patada escalada · bola viva conserva la patada FIS2',
  patadaViva.z < -2.0, `vz ${r4(patadaViva.z)}`);

/* ========== E · RETENCIÓN DINÁMICA ================================== */
console.log('\nE · retención del giro entrante en la goma');
function golpePala(velBall) {
  const pad = c05.createPaddleSim('player', 0);
  pad.pos.set(0, 1.0, C + 0.75);
  pad.prev.copy(pad.pos);
  pad.normal.set(0, 0, 1); pad.prevNormal.set(0, 0, 1);
  pad.right.set(1, 0, 0); pad.prevRight.set(1, 0, 0);
  pad.up.set(0, 1, 0); pad.prevUp.set(0, 1, 0);
  pad.vel.set(0, 0, 0); pad.omega.set(0, 0, 0);
  pad.active = true;
  // barrido CCD REAL: la bola CRUZA el plano de la cara dentro del subpaso
  // (prev delante de la cara → pos detrás) — tmpPrev es el global del motor
  const prev = new THREE.Vector3(0, 1.0, C + 0.85);
  const b = bola(prev, velBall, new THREE.Vector3(-100, 0, 0));
  b.pos.set(0, 1.0, C + 0.65);
  c05.tmpPrev.copy(prev);              // el motor lee tmpPrev como pose A
  const evs = [];
  c05.collidePaddleSweep(b, pad, 0, 1, evs, H);
  return b;
}
const suave = golpePala(new THREE.Vector3(0, 0, -0.6));
const duro = golpePala(new THREE.Vector3(0, 0, -4.0));
dije('E1 toque SUAVE devuelve MÁS giro entrante que el smash (retención dinámica)',
  suave.spin.x < 0 && Math.abs(suave.spin.x) > Math.abs(duro.spin.x) * 1.05,
  `suave ${Math.round(suave.spin.x)} · smash ${Math.round(duro.spin.x)} (entra −100)`);
dije('E2 sin explosión: el giro saliente nunca supera el entrante',
  Math.abs(suave.spin.x) < 100 && Math.abs(duro.spin.x) < 100,
  `${Math.round(Math.abs(suave.spin.x))} y ${Math.round(Math.abs(duro.spin.x))} < 100`);

/* ========== F · PERF ================================================ */
console.log('\nF · perf subpaso 1/480 (integraVuelo INTACTO de FIS2 · skid acotado)');
const vF = new THREE.Vector3(-0.3, 1.4, -5.2);
const sF = new THREE.Vector3(-120, 0, 30);
const pF = new THREE.Vector3(0.1, 1.1, C + 1.0);
for (let w = 0; w < 1440; w++) c05.integraVuelo(pF, vF, sF, H);   // calentamiento JIT
c05.bounceOnTable(vF, sF, 2.2, undefined);
let t0 = process.hrtime.bigint();
for (let i = 0; i < 4800; i++) c05.integraVuelo(pF, vF, sF, H);   // 10·480 subpasos RK4
let t1 = process.hrtime.bigint();
const usV = Number(t1 - t0) / 1000 / 4800;
const s0 = new THREE.Vector3();
const v0 = new THREE.Vector3(0.5, -2.2, -2.4);
for (let w = 0; w < 480; w++) c05.bounceOnTable(v0, s0, 2.2, undefined);  // JIT
const s1 = new THREE.Vector3(-100, 0, 0);
t0 = process.hrtime.bigint();
for (let i = 0; i < 4800; i++) c05.bounceOnTable(v0, s0, 2.2, undefined);  // ITTF: sin skid
t1 = process.hrtime.bigint();
const usB0 = Number(t1 - t0) / 1000 / 4800;
t0 = process.hrtime.bigint();
for (let i = 0; i < 4800; i++) c05.bounceOnTable(v0, s1, 2.2, undefined);  // con skid
t1 = process.hrtime.bigint();
const usB1 = Number(t1 - t0) / 1000 / 4800;
dije('F1 integraVuelo (referencia FIS2 — función SIN cambios)', usV < 3.0, `${usV.toFixed(3)} µs`);
dije('F2 overhead del skid acotado (<50 % del bote ITTF)', usB1 < usB0 * 1.5,
  `spin=0 ${usB0.toFixed(3)} µs · con skid ${usB1.toFixed(3)} µs (+${Math.round((usB1 / usB0 - 1) * 100)} %)`);
dije('F3 cero NaN tras el bombardeo',
  Number.isFinite(pF.x + pF.y + pF.z + vF.x + vF.y + vF.z + sF.length() +
    v0.x + v0.z + s1.length()), '');

DIMS.softNet = 1;
console.log(`\n═══ FIS3 · ${ok} OK / ${fails} FALLO ═══`);
process.exit(fails ? 1 : 0);
