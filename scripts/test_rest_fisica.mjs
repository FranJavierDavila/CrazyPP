#!/usr/bin/env node
/* CRAZY PING PONG · ARNÉS REST1 · FÍSICA DE RODADURA, LANZAMIENTO DESDE
 * REPOSO Y MANGO (v3.7.3-REST1, espec del dueño).
 *
 * Verifica los 4 escenarios EXACTOS reportados en Quest 3:
 *   1 · RODADURA en pala inclinada 8°: la bola rueda > 2 cm cuesta abajo en
 *       0,25 s (no se queda clavada en el centro), con giro acoplado ω = (N × u)/r.
 *   2 · EQUILIBRIO en pala horizontal: la bola quieta permanece centrada y su
 *       giro decae a ~0 (histéresis de la goma, no temblor eterno).
 *   3 · LANZAMIENTO vertical desde reposo: la pala acelera hacia arriba
 *       (0 → 2,4 m/s en 4 frames) y decelera (1,8) → la bola DESPEGA con su
 *       velocidad pico real (vel.y ≥ 2.0), estrictamente POR ENCIMA de la cara
 *       y sin atravesarla jamás.
 *   4 · IMPACTO EN EL MANGO (onHandle): pala horizontal con mango hacia −Z,
 *       bola a +6 m/s en +Z → rebota hacia −Z, queda FUERA de la cápsula real
 *       (4 cm) y jamás entra en apoyo (__ppRestIdx = −1).
 *
 * Ejecuta la FUENTE REAL (c05 + c04 + c02) en Node — el mismo código del Quest.
 * Cero golden: son aserciones físicas (los contratos hash viven en
 * test_fisica.mjs / test_fisica_c05.mjs, que siguen mandando).
 *
 * Uso: node --no-warnings scripts/test_rest_fisica.mjs
 */
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';

/* patrón del repo (test_fisica_c05, arnes_rallies…): los globals del
 * navegador los aporta EL ARNÉS, la fuente no se toca para los tests. */
globalThis.window = globalThis.window || globalThis;

/* El golpe de canto/mango lleva jitter DELIBERADO (v3.0.5 P1, c05) sobre
 * Math.random: PRNG sembrado (mulberry32) para un arnés determinista. */
let _seed = 0x9e3779b9;
Math.random = () => {
  _seed |= 0; _seed = (_seed + 0x6d2b79f5) | 0;
  let t = Math.imul(_seed ^ (_seed >>> 15), 1 | _seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const { c05, c04, DIMS, SERVE_TUNE } = await (async () => {
  const m5 = await import(fileURLToPath(new URL('../src/game/core/c05_colisiones_ia_golpeo.js', import.meta.url)));
  const m4 = await import(fileURLToPath(new URL('../src/game/core/c04_fisica_ccd.js', import.meta.url)));
  const m2 = await import(fileURLToPath(new URL('../src/game/core/c02_cfg_escena.js', import.meta.url)));
  return { c05: m5, c04: m4, DIMS: m2.DIMS, SERVE_TUNE: m2.SERVE_TUNE };
})();

let ok = 0, fails = 0;
const fallos = [];
function check(nombre, cond, detalle = '') {
  if (cond) { ok++; console.log(`  ✓ ${nombre}${detalle ? ' · ' + detalle : ''}`); }
  else { fails++; fallos.push(nombre); console.log(`  ✗ ${nombre}${detalle ? ' · ' + detalle : ''}`); }
}

/* — fábricas (mismo patrón que test_fisica_c05) ——————————————————————— */
function bolaBase(x, y, z, vx = 0, vy = 0, vz = 0) {
  return {
    pos: new THREE.Vector3(x, y, z),
    vel: new THREE.Vector3(vx, vy, vz),
    spin: new THREE.Vector3(),
    __ppRestIdx: -1,
    __ppRestT: 0,
    __ppRestPush: 0,
  };
}

function palaBase(who, index, x, y, z) {
  const p = c04.createPaddleSim(who, index);
  p.pos.set(x, y, z);
  p.prev.copy(p.pos);
  p.vel.set(0, 0, 0);
  p.active = true;
  p.serveFlight = false;
  p.intercambio = false;
  p.extraReach = 0;
  return p;
}

/* Basis de pala HORIZONTAL cara arriba (normal +Y) con la hoja orientada
 * hacia `upDir` (unitario ⊥ normal). right se elige para base derecha:
 * right × up = normal. Aplica un giro adicional de `tiltRad` alrededor de
 * `tiltAxis` (el eje mundo right tras la horizontalización). */
function palaHorizontal(p, upDir, tiltRad = 0) {
  const up = new THREE.Vector3().copy(upDir);
  const normal = new THREE.Vector3(0, 1, 0);
  const right = new THREE.Vector3().crossVectors(up, normal).normalize(); // up × normal = right (mano derecha: right×up=normal)
  p.normal.copy(normal);
  p.up.copy(up);
  p.right.copy(right);
  p.prevNormal.copy(normal);
  p.prevUp.copy(up);
  p.prevRight.copy(right);
  if (tiltRad !== 0) {
    const q = new THREE.Quaternion().setFromAxisAngle(right, tiltRad);
    p.normal.applyQuaternion(q);
    p.up.applyQuaternion(q);
    p.right.applyQuaternion(q);
    p.prevNormal.copy(p.normal);
    p.prevUp.copy(p.up);
    p.prevRight.copy(p.right);
  }
  return p;
}

/* Bola apoyada en el CENTRO de la hoja de `p`, fuera del semigrosor
 * (hT + rB + 1 mm) — como la deja el contacto de reposo REST1. */
function bolaApoyada(p) {
  const b = bolaBase(0, 0, 0);
  const base = new THREE.Vector3().copy(p.pos).addScaledVector(p.up, DIMS.bladeCenterUp);
  b.pos.copy(base)
    .addScaledVector(p.normal, c04.CCD_TUNE.bladeHalfT + DIMS.ballRadius + 0.001);
  b.__ppRestIdx = p.index;
  b.__ppRestSide = 1;
  b.__ppRestLx = 0;
  b.__ppRestDy = 0;
  b.__ppRestT = 0;
  b.__ppRestPush = 0;
  return b;
}

/* Distancia del centro de la bola al SÓLIDO de la cápsula del mango
 * (en el frame de la pala: eje up·[hanY0, hanY1] desde el centro de hoja,
 * radio hanR) menos el radio de la bola: ≥ 0 ⇒ fuera del contacto. */
function holguraCapsula(ball, p) {
  const c = c04.ccdP.copy(ball.pos).sub(p.pos).addScaledVector(p.up, -DIMS.bladeCenterUp); // frame centro-de-hoja
  const lx = c.dot(p.right), dyy = c.dot(p.up), lhz = c.dot(p.normal);
  const cy = Math.max(c04.CCD_TUNE.hanY0, Math.min(c04.CCD_TUNE.hanY1, dyy));
  const d = Math.hypot(lx, dyy - cy, lhz);
  return d - c04.CCD_TUNE.hanR - DIMS.ballRadius;
}

/* Holgura de la bola sobre la CARA de la hoja (a lo largo de la normal,
 * sólo si está sobre el disco): ≥ 0 ⇒ nunca dentro del semigrosor. */
function holguraCara(ball, p) {
  const c = c04.ccdP.copy(ball.pos).sub(p.pos).addScaledVector(p.up, -DIMS.bladeCenterUp);
  const alongN = c.dot(p.normal);
  const radial = Math.hypot(c.dot(p.right), c.dot(p.up));
  return radial <= DIMS.bladeRadius + DIMS.ballRadius ? alongN - c04.CCD_TUNE.bladeHalfT : Infinity;
}

console.log('REST1 · rodadura real, despegue newtoniano y mango honesto (fuente real c05/c04/c02)');
const hT = c04.CCD_TUNE.bladeHalfT;
const rB = DIMS.ballRadius;

/* ═══ 1 · RODADURA EN PALA INCLINADA 8° ═══════════════════════════════ */
console.log('\n— 1 · rodadura en pala inclinada 8° (rueda > 2 cm en 0,25 s) —');
{
  const p = palaBase('player', 0, 0, 0.9, DIMS.tableCenterZ + 0.65);
  // hoja hacia −Z; inclinación +8° alrededor del eje right ⇒ cuesta abajo +Z
  palaHorizontal(p, new THREE.Vector3(0, 0, -1), 8 * Math.PI / 180);
  const b = bolaApoyada(p);
  const z0 = b.pos.z, y0 = b.pos.y;
  const ev = [];
  const FRAMES = 15; // 0,25 s a 60 Hz
  let minHolguraCara = Infinity, maxPenetroCara = 0;
  for (let f = 0; f < FRAMES; f++) {
    c05.stepPhysics(1 / 60, b, [p], ev);
    ev.length = 0;
    // la bola ha de seguir FUERA de la cara (nunca dentro del semigrosor)
    const cRel = new THREE.Vector3().copy(b.pos)
      .sub(p.pos).addScaledVector(p.up, -DIMS.bladeCenterUp);
    const alongN = cRel.dot(p.normal);
    const radial = Math.hypot(cRel.dot(p.right), cRel.dot(p.up));
    const dentro = radial <= DIMS.bladeRadius + rB;
    const holg = dentro ? alongN - hT : Infinity;
    if (holg !== Infinity) minHolguraCara = Math.min(minHolguraCara, holg);
    if (dentro && alongN < hT - 1e-9) maxPenetroCara = Math.max(maxPenetroCara, hT - alongN);
  }
  const dz = b.pos.z - z0;                      // cuesta abajo = +Z
  check('la bola RUEDA cuesta abajo (Δz > 2 cm)', dz > 0.02, `Δz = ${(dz * 100).toFixed(2)} cm`);
  check('no se queda clavada en el centro', dz > 0.005, `Δx = ${(b.pos.x * 100).toFixed(2)} cm`);
  check('sigue en apoyo rodando (no cayó)', b.__ppRestIdx === 0, `restIdx = ${b.__ppRestIdx}`);
  check('jamás atraviesa la cara de la hoja', maxPenetroCara <= 1e-9,
    `holgura mínima sobre cara = ${(minHolguraCara * 1000).toFixed(2)} mm`);
  // giro acoplado a la rodadura real: ω = (N × u)/r con u = velocidad tangencial
  const u = new THREE.Vector3().copy(b.vel)
    .addScaledVector(p.normal, -b.vel.dot(p.normal));   // tangencial (pala quieta)
  const wIdeal = new THREE.Vector3().copy(p.normal).cross(u).divideScalar(DIMS.ballRadius);
  const errRel = wIdeal.length() > 1e-6
    ? b.spin.clone().sub(wIdeal).length() / wIdeal.length() : 0;
  check('giro coherente con ω = (N × u)/r', errRel < 0.25,
    `|ω| = ${b.spin.length().toFixed(2)} rad/s · ideal ${wIdeal.length().toFixed(2)} · err ${(errRel * 100).toFixed(1)}%`);
  check('el giro apunta en el sentido real de rodadura',
    b.spin.dot(wIdeal) > 0, `ω·ω_ideal = ${b.spin.dot(wIdeal).toFixed(2)}`);
}

/* ═══ 2 · EQUILIBRIO EN PALA HORIZONTAL ═══════════════════════════════ */
console.log('\n— 2 · equilibrio en pala horizontal (permanece centrada, giro decae) —');
{
  const p = palaBase('player', 0, 0, 0.9, DIMS.tableCenterZ + 0.65);
  palaHorizontal(p, new THREE.Vector3(0, 0, -1));
  const b = bolaApoyada(p);
  b.spin.set(5, 3, 2);                          // giro residual de entrada
  const pos0 = b.pos.clone();
  const ev = [];
  for (let f = 0; f < 15; f++) { c05.stepPhysics(1 / 60, b, [p], ev); ev.length = 0; }
  const desv = b.pos.distanceTo(pos0);
  check('permanece centrada (desviación < 1 mm)', desv < 0.001,
    `desviación = ${(desv * 1000).toFixed(3)} mm`);
  check('sigue en apoyo', b.__ppRestIdx === 0, `restIdx = ${b.__ppRestIdx}`);
  check('la bola queda quieta (vel ≈ 0)', b.vel.length() < 1e-6,
    `|vel| = ${b.vel.length().toExponential(1)} m/s`);
  check('su giro decae cerca de 0', b.spin.length() < 0.5,
    `|spin| = ${b.spin.length().toFixed(4)} rad/s`);
  check('jamás atraviesa la cara', holguraCara(b, p) >= rB - 1e-9,
    `holgura = ${(holguraCara(b, p) * 1000).toFixed(2)} mm sobre la cara`);
}

/* ═══ 3 · LANZAMIENTO VERTICAL DESDE REPOSO ═══════════════════════════ */
console.log('\n— 3 · lanzamiento vertical desde reposo (acelera 0→2,4 · despega al decelerar) —');
{
  const p = palaBase('player', 0, 0, 0.9, DIMS.tableCenterZ + 0.65);
  palaHorizontal(p, new THREE.Vector3(0, 0, -1));
  const b = bolaApoyada(p);
  const ev = [];
  const clearFace = () => holguraCara(b, p);    // holgura sobre la cara (m)
  const DT = 1 / 60;
  let minY = Infinity;                          // holgura mínima sobre la cara (m)
  // 4 frames acelerando 0 → 0,6 → 1,2 → 1,8 → 2,4 m/s (la bola cabalga la cara)
  const velAsc = [0.6, 1.2, 1.8, 2.4];
  for (const vy of velAsc) {
    p.vel.set(0, vy, 0);
    p.prev.copy(p.pos);
    p.pos.addScaledVector(p.vel, DT);
    c05.stepPhysics(DT, b, [p], ev);
    ev.length = 0;
    minY = Math.min(minY, clearFace());
  }
  check('la bola ACOMPAÑA la pala en la aceleración (vel.y ≈ 2,4)',
    Math.abs(b.vel.y - 2.4) < 0.2, `vel.y = ${b.vel.y.toFixed(3)} m/s`);
  check('cabalgó la cara sin atravesarla jamás', minY >= rB - 1e-9,
    `holgura mínima = ${(minY * 1000).toFixed(2)} mm ≥ radio ${(rB * 1000).toFixed(0)} mm`);
  check('siguía en apoyo antes del despegue', b.__ppRestIdx === 0, `restIdx = ${b.__ppRestIdx}`);
  // frame de DECELERACIÓN 2,4 → 1,8 m/s: DESPEGUE NEWTONIANO (aN = −36 m/s²)
  const yPala = p.pos.y, vAntes = b.vel.y, restAntes = b.__ppRestIdx;
  p.vel.set(0, 1.8, 0);
  p.prev.copy(p.pos);
  p.pos.addScaledVector(p.vel, DT);
  c05.stepPhysics(DT, b, [p], ev);
  const evPaddle = ev.filter(e => e.type === 'paddle');
  check('DESPEGA al decelerar (apoyo liberado)', restAntes === 0 && b.__ppRestIdx === -1,
    `rest ${restAntes} → ${b.__ppRestIdx}`);
  check('sale con su velocidad pico real (vel.y ≥ 2,0)', b.vel.y >= 2.0,
    `vel.y ${vAntes.toFixed(2)} → ${b.vel.y.toFixed(3)} m/s`);
  check('queda ESTRICTAMENTE por encima de la cara',
    clearFace() >= rB + 0.0038,                 // colocación hT + rB + 4 mm
    `holgura = ${(clearFace() * 1000).toFixed(2)} mm`);
  check('el árbitro CUENTA el despegue (evento paddle)', evPaddle.length === 1,
    evPaddle.length ? `speed ${evPaddle[0].speed.toFixed(2)} · soft ${evPaddle[0].soft}` : 'sin evento');
  check('cooldown corto anti-chatter (40 ms, no 240)', p.cooldown <= 0.045,
    `cooldown = ${(p.cooldown * 1000).toFixed(0)} ms`);
  // nunca atraviesa: 6 frames más de vuelo libre, la pala desacelera a 0
  let atraveso = false;
  for (let f = 0; f < 6; f++) {
    p.vel.set(0, Math.max(0, 1.8 - 0.3 * (f + 1)), 0);
    p.prev.copy(p.pos);
    p.pos.addScaledVector(p.vel, DT);
    c05.stepPhysics(DT, b, [p], ev);
    ev.length = 0;
    if (b.pos.y < p.pos.y + DIMS.bladeCenterUp + hT - 1e-9 &&
        Math.hypot(b.pos.x - p.pos.x, b.pos.z - p.pos.z) < DIMS.bladeRadius + rB &&
        b.__ppRestIdx !== 0) atraveso = true;
  }
  check('vuelo posterior: la pala JAMÁS la atraviesa', !atraveso,
    `vel.y final = ${b.vel.y.toFixed(2)} · alt = ${(clearFace() * 1000).toFixed(0)} mm`);
}

/* ═══ 4 · IMPACTO EN EL MANGO HORIZONTAL (onHandle) ═══════════════════ */
console.log('\n— 4 · mango horizontal hacia −Z (bola +6 m/s rebota, fuera de la cápsula) —');
{
  const gz = DIMS.tableCenterZ + 0.65;
  const p = palaBase('player', 0, 0, 0.9, gz);
  // pala HORIZONTAL (normal +Y) con la hoja hacia +Z ⇒ el MANGO sobresale hacia −Z
  palaHorizontal(p, new THREE.Vector3(0, 0, 1));
  const b = bolaBase(0, 0.9, gz - 0.14, 0, 0, 6);   // llega a +6 m/s por el eje del mango
  const ev = [];
  c05.stepPhysics(1 / 60, b, [p], ev);
  const evPaddle = ev.filter(e => e.type === 'paddle');
  const cooldown0 = p.cooldown;                 // al salir del frame del golpe
  check('el mango REGISTRA el impacto (evento paddle)', evPaddle.length === 1,
    evPaddle.length ? `speed ${evPaddle[0].speed.toFixed(2)} · offC ${evPaddle[0].offC}` : 'sin evento');
  check('cooldown pleno en mango (0,24 s)', cooldown0 >= DIMS.paddleHitCooldown - 0.012,
    `cooldown = ${(cooldown0 * 1000).toFixed(0)} ms`);
  check('REBOTA hacia −Z (o lateral)', b.vel.z < -1,
    `vel = (${b.vel.x.toFixed(2)}, ${b.vel.y.toFixed(2)}, ${b.vel.z.toFixed(2)}) m/s`);
  const holg = holguraCapsula(b, p);
  check('queda FUERA de la cápsula real (4 cm)', holg >= -1e-6,
    `holgura = ${(holg * 1000).toFixed(2)} mm del sólido`);
  check('NO entra en apoyo (sin secuestro)', b.__ppRestIdx === -1, `restIdx = ${b.__ppRestIdx}`);
  // 3 frames más: la bola se aleja LIMPIA — el mango ya no la recaptura (trampa eliminada)
  let recapturada = false;
  for (let f = 0; f < 3; f++) {
    c05.stepPhysics(1 / 60, b, [p], ev);
    if (ev.some(e => e.type === 'restTouch') || b.__ppRestIdx >= 0) recapturada = true;
    ev.length = 0;
  }
  check('la trampa de la cápsula está ELIMINADA (no recaptura)', !recapturada,
    `pos final z = ${(b.pos.z - gz).toFixed(3)} m · vel.z = ${b.vel.z.toFixed(2)}`);
}

/* — verificación de la cápsula REAL en c04 (radio del mango) ——————————— */
console.log('\n— 5 · contrato del mango real (hanR 0.020 · normal analítica) —');
{
  check('CCD_TUNE.hanR = radio real del mango (4 cm de diámetro)',
    c04.CCD_TUNE.hanR === 0.020, `hanR = ${c04.CCD_TUNE.hanR}`);
  // normal analítica exacta: punto LATERAL de la cápsula
  const n = new THREE.Vector3();
  c04.capsuleNormalLocal(0.02, -0.14, 0, c04.CCD_TUNE.hanY0, c04.CCD_TUNE.hanY1, n);
  check('capsuleNormalLocal lateral apunta radialmente', Math.abs(n.x - 1) < 1e-9 && Math.abs(n.y) < 1e-9,
    `n = (${n.x.toFixed(3)}, ${n.y.toFixed(3)}, ${n.z.toFixed(3)})`);
  c04.capsuleNormalLocal(0, -0.25, 0, c04.CCD_TUNE.hanY0, c04.CCD_TUNE.hanY1, n);
  check('capsuleNormalLocal tapa apunta −up', Math.abs(n.y + 1) < 1e-9,
    `n = (${n.x.toFixed(3)}, ${n.y.toFixed(3)}, ${n.z.toFixed(3)})`);
  c04.capsuleNormalLocal(0, -0.14, 0, c04.CCD_TUNE.hanY0, c04.CCD_TUNE.hanY1, n);
  check('capsuleNormalLocal sobre el eje = normal de salvaguarda +z', Math.abs(n.z - 1) < 1e-9,
    `n = (${n.x.toFixed(3)}, ${n.y.toFixed(3)}, ${n.z.toFixed(3)})`);
}

/* — resultado ———————————————————————————————————————————————————————— */
console.log(`\nREST1 · ${ok} OK · ${fails} FALLO(S)`);
if (fails) { console.log('FALLOS: ' + fallos.join(' · ')); process.exit(1); }
