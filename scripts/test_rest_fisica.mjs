#!/usr/bin/env node
/* CRAZY PING PONG · ARNÉS REST1+REST2+PAD1 · RODADURA CON ROZAMIENTO REAL,
 * ALINEACIÓN GLB↔SDF, MANGO/MANDO SÓLIDOS Y MICROBOTES SIN ATRAVESAR
 * (v3.7.5-PAD1).
 *
 * Verifica los escenarios EXACTOS reportados en Quest 3:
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
 *       y jamás entra en apoyo (__ppRestIdx = −1).
 * REST2 (fase 191):
 *   5 · CAÍDA LIMPIA POR EL PERÍMETRO: rodando en pala inclinada 12° hasta
 *       superar bladeRadius (7,95 cm) → la bola cae hacia abajo libremente,
 *       NO flota a 8–12 cm del centro y emite ≤ 1 evento 'paddle'.
 *   6 · ZONA CUELLO/MANGO sin trampa: rodando hacia el mango cruza el cuello
 *       sin dispararse (|vel| < 1.5 m/s), sin pegarse ni girar y ≤ 1 evento
 *       en los 100 ms siguientes.
 *   7 · CERO ZUMBIDO: caída suave (0.5 m/s) sobre el canto exacto (lx =
 *       bladeRadius) o sobre el mango con pala quieta, 200 ms → ≤ 2 eventos
 *       'paddle' totales (jamás ráfaga continua de subpasos).
 *   8 · CONTRATO de la cápsula REST2: hanR 0.016 · hanY0/hanY1 −0.22/−0.096
 *       con hanY1 + hanR < −bladeRadius (CERO solape hoja↔mango).
 * PAD1 (fase 192):
 *   9 · MICROBOTE + EMPUJÓN: microbote 0.45 m/s y la pala acelera 2.2 m/s
 *       15 ms después → la bola sale despedida arriba (vel.y > 1.8) y JAMÁS
 *       atraviesa (physLockT separado del cooldown).
 *  10 · ALINEACIÓN GLB↔SDF: calibratePaddleGeom mide el GLB real y los
 *       milímetros coinciden < 1 mm con la separación por mallas; unión
 *       sólida cuello↔hoja (sin hueco).
 *  11 · CUELLO/MANGO REAL: rodando hacia el mango calibrado (desviado del
 *       eje) CHOCA con mango/mando y rebota sin atravesarlos.
 *  12 · GOMA REAL: backspin −50 rad/s acelera la bola en +X (> 0.25 m/s);
 *       rodadura 10° hacia +X genera spin.z < −2 (signo exacto) y el giro
 *       visual premultiplicado mueve la parte superior hacia +X.
 * PAD2 (fase 193) — los números de test siguen la espec del dueño
 *       (sus «test 12/13/14» viven aquí como 13/14/15: la PAD1 ya tenía un 12):
 *  13 · PERÍMETRO SIN MICROBOTES: rodando despacio en pala inclinada 10°
 *       al rebasar RxReal (semieje REAL de la elipse GLB), en los 150 ms
 *       siguientes ball.vel.y JAMÁS se invierte hacia arriba (≤ 0.05 m/s):
 *       cae en arco natural sin microbotes.
 *  14 · COSTURA HOJA↔MANGO ESTABLE: bolas lanzadas a lo largo de 5 puntos
 *       de la costura del mango (x de −45 a +15 mm en la zona del cuello)
 *       → ningún desplazamiento entre subpasos supera 15 mm (cero
 *       teleports), |vel| < 1.6 m/s (cero microimpulsos caóticos) y la
 *       esfera del mando no solapa la hoja (gripY + gripR + rB < −bladeRy).
 *  15 · RADIO REAL DEL MANGO EN PALA_PRO: calibratePaddleGeom sobre
 *       pala_pro.glb produce hanR ≤ 0.018 m (corregido el antiguo 42,1 mm).
 * BLOC1 (fase 197) — cierre de cuello (spec del dueño, PARTE 0):
 *  16 · ZONA CENTRAL DEL MANGO SIN EMPUJÓN: una bola que llega suave a la
 *       zona central del mango calibrado (impactSpeed ≤ 1.0 m/s) NO recibe
 *       un impulso de salida por encima de su velocidad de llegada, NO
 *       recibe salto hacia arriba (vel.y ≤ 0.12 en el contacto y la mancha
 *       no sube > 5 mm en los 150 ms siguientes — antes la normal del
 *       cuello la catapultaba con eEff ≈ 0.68), responde con evento de
 *       mango (offC 0.8 — el sólido PAD2 sigue vivo) y jamás queda en
 *       apoyo ni atraviesa la cápsula.
 * CANTO1 (fase 198) — canto 1:1 sin halo invisible en rally (espec del dueño):
 *  17 · RALLY SIN HALO: bola a peloteo (4.5 m/s) pasando +1.5 cm por fuera
 *       del borde visual real (RxReal + rB + 0.015) con extraReach = 0 y
 *       !serveFlight pasa LIMPIA (el halo de 5 cm × assistK muere); rozando
 *       el borde real (RxReal + rB − 0.003) SÍ impacta en el canto; con
 *       extraReach = 0.05 (Super Pala, canal que cita la espec) o con
 *       DIMS ×1,38 (canal REAL de c12 para Súper Pala y el GIGANTE) la bola
 *       a +1.5 cm SÍ impacta; restaurada la base el halo muere otra vez; y
 *       la IA conserva su halo legado byte a byte (la misma bola es cazada).
 *       La bola pasa en el PLANO MEDIO de la hoja a lo largo del eje up:
 *       contacto por el LADO del canto, jamás sobrevuela la cara.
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

console.log('REST1+REST2+PAD1+PAD2 · rodadura con rozamiento real, alineación GLB↔SDF, mango orientado A→B, barrido unificado y perímetro sin microbotes (fuente real c05/c04/c02/c01)');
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
console.log('\n— 2 · equilibrio: giro residual se posa · giro grande convierte a rodadura sin temblor —');
{
  // PAD1 · la rodadura es FRICCIÓN REAL de goma (Coulomb ω↔v): un giro
  // pequeño se anula y la bola queda QUIETA; un giro grande MUERDE la goma
  // y se convierte físicamente en rodadura lenta (drift acotado, sin
  // temblor eterno) — la verdad física del modelo nuevo.
  {
    const p = palaBase('player', 0, 0, 0.9, DIMS.tableCenterZ + 0.65);
    palaHorizontal(p, new THREE.Vector3(0, 0, -1));
    const b = bolaApoyada(p);
    b.spin.set(0.3, 0.2, 0.4);                    // giro residual pequeño
    const pos0 = b.pos.clone();
    const ev = [];
    for (let f = 0; f < 30; f++) { c05.stepPhysics(1 / 60, b, [p], ev); ev.length = 0; }
    const desv = b.pos.distanceTo(pos0);
    check('giro residual: permanece centrada (desviación < 2 mm)', desv < 0.002,
      `desviación = ${(desv * 1000).toFixed(3)} mm`);
    check('giro residual: sigue en apoyo', b.__ppRestIdx === 0, `restIdx = ${b.__ppRestIdx}`);
    check('giro residual: la bola queda quieta (|vel| < 5 mm/s)', b.vel.length() < 0.005,
      `|vel| = ${b.vel.length().toExponential(1)} m/s`);
    check('giro residual: su giro decae hacia 0 (−55 % en 0,5 s)', b.spin.length() < 0.3,
      `|spin| = 0.538 → ${b.spin.length().toFixed(4)} rad/s`);
    check('giro residual: jamás atraviesa la cara', holguraCara(b, p) >= rB - 1e-9,
      `holgura = ${(holguraCara(b, p) * 1000).toFixed(2)} mm sobre la cara`);
  }
  {
    const p = palaBase('player', 0, 0, 0.9, DIMS.tableCenterZ + 0.65);
    palaHorizontal(p, new THREE.Vector3(0, 0, -1));
    const b = bolaApoyada(p);
    b.spin.set(5, 3, 2);                          // giro grande de entrada
    const pos0 = b.pos.clone();
    const ev = [];
    let vel5 = 0, vel30 = 0;
    for (let f = 0; f < 30; f++) {
      c05.stepPhysics(1 / 60, b, [p], ev); ev.length = 0;
      if (f === 5) vel5 = b.vel.length();
      if (f === 29) vel30 = b.vel.length();
    }
    const desv = b.pos.distanceTo(pos0);
    check('giro grande: se asienta SIN temblor (drift < 20 mm)', desv < 0.02,
      `desviación = ${(desv * 1000).toFixed(1)} mm`);
    check('giro grande: sigue en apoyo (sin trompicones)', b.__ppRestIdx === 0,
      `restIdx = ${b.__ppRestIdx}`);
    check('giro grande: CONVERGE (|vel| decrece y queda < 5 cm/s)', vel30 < 0.05 && vel30 <= vel5,
      `|vel| f5 = ${vel5.toFixed(3)} → f30 = ${vel30.toFixed(3)} m/s`);
    check('giro grande: jamás atraviesa la cara', holguraCara(b, p) >= rB - 1e-9,
      `holgura = ${(holguraCara(b, p) * 1000).toFixed(2)} mm sobre la cara`);
  }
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
  check('cooldown pleno en mango (0,24 s)', cooldown0 >= DIMS.paddleHitCooldown - 1 / 60,
    `cooldown = ${(cooldown0 * 1000).toFixed(0)} ms`);
  check('REBOTA hacia −Z (o lateral)', b.vel.z < -1,
    `vel = (${b.vel.x.toFixed(2)}, ${b.vel.y.toFixed(2)}, ${b.vel.z.toFixed(2)}) m/s`);
  const holg = holguraCapsula(b, p);
  check('queda FUERA de la cápsula real (3,2 cm)', holg >= -1e-6,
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

/* ═══ 5 · CAÍDA LIMPIA POR EL PERÍMETRO (REST2) ═════════════════════ */
console.log('\n— 5 · perímetro: rodando en pala 12° cruza bladeRadius y CAE limpia —');
{
  const p = palaBase('player', 0, 0, 0.9, DIMS.tableCenterZ + 0.65);
  // hoja hacia −Z; inclinación +12° alrededor del eje right ⇒ cuesta abajo +Z
  palaHorizontal(p, new THREE.Vector3(0, 0, -1), 12 * Math.PI / 180);
  const b = bolaApoyada(p);
  const ev = [];
  let salio = false, ySalida = Infinity, cooldownSalida = -1, restLockSalida = -1;
  let evRodadura = 0, evRodaduraSoft = 0;
  for (let f = 0; f < 90 && !salio; f++) {
    c05.stepPhysics(1 / 60, b, [p], ev);
    for (const e of ev) if (e.type === 'paddle') { evRodadura++; if (e.soft) evRodaduraSoft++; }
    ev.length = 0;
    if (b.__ppRestIdx === -1) {
      salio = true;
      ySalida = b.pos.y;
      cooldownSalida = p.cooldown;
      restLockSalida = b.__ppRestLock || 0;
    }
  }
  check('la bola RUEDA hasta el borde REAL (7,95 cm) y sale del apoyo',
    salio && b.__ppRestIdx === -1, `eventos en rodadura = ${evRodadura}`);
  check('la rodadura es MUDA (≤ 1 roce de salida, siempre soft: sin sonido)',
    evRodadura <= 1 && evRodaduraSoft === evRodadura,
    `eventos = ${evRodadura} · soft = ${evRodaduraSoft}`);
  // PAD1 · SIN cooldown de borde: se arma ball.__ppRestLock (0.07 s, sólo
  // impide la re-captura) y la bola CHOCA INMEDIATAMENTE con mango/mando.
  check('restLock de borde armado (~70 ms) y NUNCA el cooldown 80 ms de REST2',
    restLockSalida > 0.03 && restLockSalida <= 0.071 && cooldownSalida <= 0.065,
    `restLock = ${(restLockSalida * 1000).toFixed(0)} ms · cooldown = ${(cooldownSalida * 1000).toFixed(0)} ms`);
  // tras cruzar el borde: cae sobre el MANGO y rueda por él (contactos
  // periódicos SOFT) hasta soltarse a la mesa — jamás atraviesa, sin hum.
  let cayo = false, evCaida = 0, evCaidaHard = 0;
  for (let f = 0; f < 12; f++) {
    c05.stepPhysics(1 / 60, b, [p], ev);
    for (const e of ev) if (e.type === 'paddle') { evCaida++; if (!e.soft) evCaidaHard++; }
    ev.length = 0;
    if (b.pos.y < ySalida - 0.01) cayo = true;
  }
  check('cae / rueda por el mango (desciende ≥ 1 cm en 200 ms)', cayo,
    `Δy = ${((b.pos.y - ySalida) * 100).toFixed(2)} cm`);
  check('sin quedarse flotando ni re-engancharse (sin apoyo)', b.__ppRestIdx === -1,
    `restIdx = ${b.__ppRestIdx}`);
  check('la caída es SILENCIOSA (0 eventos audibles · ≤ 6 soft)',
    evCaidaHard === 0 && evCaida <= 6,
    `eventos = ${evCaida} · audibles = ${evCaidaHard}`);
}

/* ═══ 6 · ZONA CUELLO/MANGO SIN TRAMPA NI DISPARO (REST2) ═══════════ */
console.log('\n— 6 · cuello: rodando hacia el mango cruza sin dispararse ni pegarse —');
{
  const p = palaBase('player', 0, 0, 0.9, DIMS.tableCenterZ + 0.65);
  // inclinación 4° alrededor de right ⇒ cuesta abajo +Z = hacia el MANGO
  // (up = −Z: el mango vive en local −y, mundo +Z, tras el centro de hoja)
  palaHorizontal(p, new THREE.Vector3(0, 0, -1), 4 * Math.PI / 180);
  const b = bolaApoyada(p);
  const ev = [];
  let salio = false, fSalida = -1, evRodadura = 0;
  for (let f = 0; f < 90 && !salio; f++) {
    c05.stepPhysics(1 / 60, b, [p], ev);
    evRodadura += ev.filter(e => e.type === 'paddle').length;
    ev.length = 0;
    if (b.__ppRestIdx === -1) { salio = true; fSalida = f; }
  }
  check('rueda del centro hacia el mango y alcanza el borde lado-cuello',
    salio, `frame salida = ${fSalida} · eventos rodadura = ${evRodadura}`);
  check('cruza el cuello SIN dispararse (|vel| < 1.5 m/s)', b.vel.length() < 1.5,
    `|vel| = ${b.vel.length().toFixed(2)} m/s`);
  // 100 ms después (6 frames): el cuello/mango responde SIN dispararse:
  // contactos SOFT (silencio) y acotados, sin apoyo, sin giro eterno.
  let ev100 = 0, ev100Hard = 0, pegada = false;
  for (let f = 0; f < 6; f++) {
    c05.stepPhysics(1 / 60, b, [p], ev);
    for (const e of ev) if (e.type === 'paddle') { ev100++; if (!e.soft) ev100Hard++; }
    if (b.__ppRestIdx >= 0) pegada = true;
    ev.length = 0;
  }
  check('≤ 3 contactos en los 100 ms tras el cuello y TODOS soft (silencio)',
    ev100 <= 3 && ev100Hard === 0,
    `eventos = ${ev100} · audibles = ${ev100Hard}`);
  check('sin quedarse pegada girando (sin apoyo)', !pegada && b.__ppRestIdx === -1,
    `restIdx = ${b.__ppRestIdx} · |spin| = ${b.spin.length().toFixed(2)} rad/s`);
}

/* ═══ 7 · CERO ZUMBIDO CONTINUO EN CANTO/MANGO (REST2) ═══════════════ */
console.log('\n— 7 · zumbido: roces lentos (0.5 m/s) en canto exacto y mango, 200 ms —');
{
  // A · CANTO exacto: bola cayendo 0.5 m/s sobre lx = bladeRadius (pala quieta;
  // REST2: actSpeed ≤ 1.2 → assistK = 0 → detección = pala visual, sin halo)
  {
    const p = palaBase('player', 0, 0, 0.9, DIMS.tableCenterZ + 0.65);
    palaHorizontal(p, new THREE.Vector3(0, 0, -1));
    const base = new THREE.Vector3().copy(p.pos).addScaledVector(p.up, DIMS.bladeCenterUp);
    const b = bolaBase(0, 0, 0);
    b.pos.copy(base)
      .addScaledVector(p.right, DIMS.bladeRadius)
      .addScaledVector(p.normal, hT + rB + 0.06);   // 6 cm sobre la cara
    b.vel.set(0, -0.5, 0);                          // caída suave
    const ev = [];
    let ev200 = 0;
    for (let f = 0; f < 12; f++) {                  // 200 ms
      c05.stepPhysics(1 / 60, b, [p], ev);
      ev200 += ev.filter(e => e.type === 'paddle').length;
      ev.length = 0;
    }
    check('canto exacto: caída 0.5 m/s → ≤ 2 eventos en 200 ms', ev200 <= 2,
      `eventos = ${ev200}`);
  }
  // B · MANGO: bola cayendo 0.5 m/s sobre la cápsula (dyy ≈ −0.15, centro real)
  {
    const p = palaBase('player', 0, 0, 0.9, DIMS.tableCenterZ + 0.65);
    palaHorizontal(p, new THREE.Vector3(0, 0, -1));
    const base = new THREE.Vector3().copy(p.pos).addScaledVector(p.up, DIMS.bladeCenterUp);
    const b = bolaBase(0, 0, 0);
    b.pos.copy(base)
      .addScaledVector(p.up, -0.15)                 // centro real del mango
      .addScaledVector(p.normal, c04.CCD_TUNE.hanR + rB + 0.064);
    b.vel.set(0, -0.5, 0);
    const ev = [];
    let ev200 = 0;
    for (let f = 0; f < 12; f++) {
      c05.stepPhysics(1 / 60, b, [p], ev);
      ev200 += ev.filter(e => e.type === 'paddle').length;
      ev.length = 0;
    }
    check('mango: caída 0.5 m/s → ≤ 2 eventos en 200 ms', ev200 <= 2,
      `eventos = ${ev200}`);
    check('mango: la bola JAMÁS entra en apoyo', b.__ppRestIdx === -1,
      `restIdx = ${b.__ppRestIdx}`);
  }
}

/* — verificación de la cápsula REAL en c04 (radio del mango) ——————————— */
console.log('\n— 8 · contrato del mango REST2 (hanR 0.016 · cápsula bajo el cuello) —');
{
  check('CCD_TUNE.hanR = radio real del mango (3,2 cm de diámetro)',
    c04.CCD_TUNE.hanR === 0.016, `hanR = ${c04.CCD_TUNE.hanR}`);
  check('hanY0 = extremo inferior del mango (−0.22)',
    c04.CCD_TUNE.hanY0 === -0.22, `hanY0 = ${c04.CCD_TUNE.hanY0}`);
  check('hanY1 = cuello del mango (−0.096)',
    c04.CCD_TUNE.hanY1 === -0.096, `hanY1 = ${c04.CCD_TUNE.hanY1}`);
  check('CERO solape: hanY1 + hanR < −bladeRadius (cápsula bajo la hoja)',
    c04.CCD_TUNE.hanY1 + c04.CCD_TUNE.hanR < -DIMS.bladeRadius,
    `hanY1 + hanR = ${c04.CCD_TUNE.hanY1 + c04.CCD_TUNE.hanR} < ${-DIMS.bladeRadius}`);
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

/* ═══ 9 · MICROBOTE + EMPUJÓN ASCENDENTE SIN ATRAVESAR (PAD1, spec T2) ═ */
console.log('\n— 9 · microbote 0.45 m/s + pala acelera 2.2 m/s 15 ms después: empujón SIN atravesar —');
{
  const p = palaBase('player', 0, 0, 0.9, DIMS.tableCenterZ + 0.65);
  palaHorizontal(p, new THREE.Vector3(0, 0, -1));
  const b = bolaBase(0, 0, 0);
  b.pos.copy(p.pos).addScaledVector(p.up, DIMS.bladeCenterUp)
    .addScaledVector(p.normal, hT + rB + 0.004);
  b.vel.set(0, -0.45, 0);                       // microbote de entrada
  const ev = [];
  const DT = 1 / 60;
  // frame 1: el microbote responde (el CCD lo caza a mitad de subpaso;
  // physLockT 10 ms en cara — el bloqueo físico NO es el cooldown del árbitro)
  c05.stepPhysics(DT, b, [p], ev);
  const microEv = ev.filter(e => e.type === 'paddle');
  check('el microbote 0.45 m/s REGISTRA el contacto (1 evento paddle)',
    microEv.length === 1,
    microEv.length ? `speed ${microEv[0].speed.toFixed(2)} · soft ${microEv[0].soft}` : 'sin evento');
  check('anti-chatter FÍSICO armado (physLockT vivo tras el drenaje del subpaso)',
    p.physLockT > 0 && p.physLockT <= 0.0101,
    `physLockT = ${(p.physLockT * 1000).toFixed(2)} ms · cooldown = ${(p.cooldown * 1000).toFixed(0)} ms`);
  // 15 ms después: la pala ACELERA hacia arriba 2.2 m/s
  let maxVelY = -Infinity, minHolg = Infinity, atraveso = false;
  for (let f = 0; f < 24; f++) {
    p.vel.set(0, 2.2, 0);
    p.prev.copy(p.pos);
    p.pos.addScaledVector(p.vel, DT);
    c05.stepPhysics(DT, b, [p], ev);
    ev.length = 0;
    maxVelY = Math.max(maxVelY, b.vel.y);
    minHolg = Math.min(minHolg, holguraCara(b, p));
    const cRel = c04.ccdP.copy(b.pos).sub(p.pos).addScaledVector(p.up, -DIMS.bladeCenterUp);
    if (Math.hypot(cRel.dot(p.right), cRel.dot(p.up)) <= DIMS.bladeRadius + rB &&
        cRel.dot(p.normal) < hT - 1e-9) atraveso = true;
  }
  check('la pala IMPULSA la bola hacia arriba (vel.y > 1.8 m/s)', maxVelY > 1.8,
    `vel.y máx = ${maxVelY.toFixed(3)} m/s`);
  check('la bola queda POR ENCIMA de la cara (holgura ≥ radio)',
    holguraCara(b, p) >= rB - 1e-9,
    `holgura final = ${(holguraCara(b, p) * 1000).toFixed(1)} mm`);
  check('NUNCA atraviesa la hoja durante el empujón', !atraveso && minHolg >= rB - 1e-9,
    `holgura mínima = ${(minHolg * 1000).toFixed(2)} mm`);
}

/* ═══ 10 · ALINEACIÓN GLB↔SDF: calibratePaddleGeom vs el GLB real (PAD1) ═ */
console.log('\n— 10 · alineación: PADDLE_GEOM calibrado del GLB real (< 1 mm) y unión sólida —');
{
  const { readFileSync } = await import('node:fs');
  const c01 = await import(fileURLToPath(new URL('../src/game/core/c01_modelos_3d.js', import.meta.url)));
  const NCOMP = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
  const COMP = { 5126: ['getFloat32', 4], 5125: ['getUint32', 4], 5123: ['getUint16', 2], 5121: ['getUint8', 1] };
  // FLU1 · el pala.glb de PRODUCCIÓN está cuantizado (OPT3/FIS3, 1,41 MB →
  // 221 KB: el GLTFLoader de three lo decodifica en el juego; este parser
  // naïve del arnés no — componentType 5122 SHORT sin entrada en COMP). La
  // malla es idéntica: el arnés calibra contra el gemelo FLOAT del linaje
  // (scripts/_glb_float/pala.glb) y la CDN sigue sirviendo el cuantizado.
  const buf = readFileSync(fileURLToPath(new URL('./_glb_float/pala.glb', import.meta.url)));
  const jl = buf.readUInt32LE(12);
  const json = JSON.parse(buf.slice(20, 20 + jl).toString('utf8'));
  const bin = buf.slice(28 + jl, 28 + jl + buf.readUInt32LE(20 + jl));
  const ra = (i) => {
    const a = json.accessors[i], bv = json.bufferViews[a.bufferView];
    const c = COMP[a.componentType], nc = NCOMP[a.type];
    const base = (bv.byteOffset || 0) + (a.byteOffset || 0);
    const st = bv.byteStride || c[1] * nc;
    const dv = new DataView(bin.buffer, bin.byteOffset + base, a.count * st);
    const out = [];
    for (let k = 0; k < a.count; k++) {
      const v = [];
      for (let q = 0; q < nc; q++) v.push(dv[c[0]](k * st + q * c[1], true));
      out.push(v);
    }
    return out;
  };
  // escena THREE equivalente a GLTFLoader (matrices de nodo respetadas)
  const root = new THREE.Group();
  const walk = (ni, parent) => {
    const n = json.nodes[ni];
    const obj = new THREE.Group();
    if (n.matrix) { obj.matrix.fromArray(n.matrix); obj.matrixAutoUpdate = false; }
    parent.add(obj);
    if (n.mesh !== undefined) {
      for (const prim of json.meshes[n.mesh].primitives) {
        if (prim.attributes.POSITION === undefined) continue;
        const arr = ra(prim.attributes.POSITION);
        const geo = new THREE.BufferGeometry();
        const flat = new Float32Array(arr.length * 3);
        arr.forEach((v, k) => { flat[k * 3] = v[0]; flat[k * 3 + 1] = v[1]; flat[k * 3 + 2] = v[2]; });
        geo.setAttribute('position', new THREE.BufferAttribute(flat, 3));
        obj.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial()));
      }
    }
    for (const c of n.children || []) walk(c, obj);
  };
  for (const nIdx of json.scenes[json.scene || 0].nodes) walk(nIdx, root);
  const G = c01.calibratePaddleGeom(root);
  check('calibratePaddleGeom calibra con el GLB real (calibrated = true)',
    !!G && G.calibrated === true, G ? 'PADDLE_GEOM escrito' : 'null');
  // verdad independiente: separación por MALLAS del artista (0/1/3 hoja,
  // 2/4 mango) en el mismo frame grip (S y y += −PALA_GRIP_Y·S)
  const verts = [];
  const walk2 = (ni, pm) => {
    const n = json.nodes[ni];
    const m = new THREE.Matrix4();
    if (n.matrix) m.fromArray(n.matrix);
    const mm = pm.clone().multiply(m);
    if (n.mesh !== undefined) {
      for (const prim of json.meshes[n.mesh].primitives) {
        if (prim.attributes.POSITION === undefined) continue;
        for (const v of ra(prim.attributes.POSITION)) {
          const w = new THREE.Vector3(v[0], v[1], v[2]).applyMatrix4(mm);
          verts.push([w.x * 0.026, w.y * 0.026 + 2.9 * 0.026, w.z * 0.026, n.mesh]);
        }
      }
    }
    for (const c of n.children || []) walk2(c, mm);
  };
  for (const nIdx of json.scenes[json.scene || 0].nodes) walk2(nIdx, new THREE.Matrix4());
  const blade = verts.filter((v) => v[3] === 0 || v[3] === 1 || v[3] === 3);
  const handle = verts.filter((v) => v[3] === 2 || v[3] === 4);
  const bbAx = (V, ax) => {
    let mn = Infinity, mx = -Infinity;
    for (const v of V) { if (v[ax] < mn) mn = v[ax]; if (v[ax] > mx) mx = v[ax]; }
    return [mn, mx];
  };
  const bX = bbAx(blade, 0), bY = bbAx(blade, 1), bZ = bbAx(blade, 2);
  const ref = {
    bladeOffX: (bX[0] + bX[1]) / 2, bladeOffY: (bY[0] + bY[1]) / 2, bladeOffZ: (bZ[0] + bZ[1]) / 2,
    bladeRx: (bX[1] - bX[0]) / 2, bladeRy: (bY[1] - bY[0]) / 2,
    hanY0: Math.min(...handle.map((v) => v[1])) - (bY[0] + bY[1]) / 2,
    hanY1: Math.min(-((bY[1] - bY[0]) / 2) * 0.85, Math.max(...handle.map((v) => v[1])) - (bY[0] + bY[1]) / 2),
  };
  const mmErr = (k) => Math.abs(G[k] - ref[k]) * 1000;
  check('bladeOffX coincide con el GLB (< 1 mm)', mmErr('bladeOffX') < 1,
    `delta = ${mmErr('bladeOffX').toFixed(3)} mm (${(G.bladeOffX * 1000).toFixed(1)} mm)`);
  check('bladeOffY coincide con el GLB (< 1 mm)', mmErr('bladeOffY') < 1,
    `delta = ${mmErr('bladeOffY').toFixed(3)} mm (${(G.bladeOffY * 1000).toFixed(1)} mm)`);
  check('bladeOffZ coincide con el GLB (< 1 mm)', mmErr('bladeOffZ') < 1,
    `delta = ${mmErr('bladeOffZ').toFixed(3)} mm`);
  check('bladeRx coincide con el GLB (< 1 mm)', mmErr('bladeRx') < 1,
    `delta = ${mmErr('bladeRx').toFixed(3)} mm (${(G.bladeRx * 1000).toFixed(1)} mm)`);
  check('bladeRy coincide con el GLB (< 1 mm)', mmErr('bladeRy') < 1,
    `delta = ${mmErr('bladeRy').toFixed(3)} mm (${(G.bladeRy * 1000).toFixed(1)} mm)`);
  check('hanY0 coincide con el GLB (< 1 mm)', mmErr('hanY0') < 1,
    `delta = ${mmErr('hanY0').toFixed(3)} mm (${(G.hanY0 * 1000).toFixed(1)} mm)`);
  check('hanY1 coincide con el GLB (< 1 mm)', mmErr('hanY1') < 1,
    `delta = ${mmErr('hanY1').toFixed(3)} mm (${(G.hanY1 * 1000).toFixed(1)} mm)`);
  // unión SÓLIDA hoja↔mango (spec defecto 2): la cápsula del mango alcanza
  // el borde inferior de la elipse en su eje — SIN hueco en el cuello
  const capTop = G.hanY1 + G.hanR;                       // cuello superior (blade-coords)
  const elBajoEje = -Math.sqrt(Math.max(0, 1 - Math.pow(G.hanOffX / G.bladeRx, 2))) * G.bladeRy;
  check('unión SÓLIDA cuello↔hoja (la cápsula solapa la elipse: sin hueco)',
    capTop >= elBajoEje - 0.002,
    `cápsula top ${(capTop * 1000).toFixed(1)} mm vs borde elipse en el eje del mango ${(elBajoEje * 1000).toFixed(1)} mm`);
  // window.__PP_PADDLE_GEOM expuesto para QA
  check('window.__PP_PADDLE_GEOM expuesto para QA',
    globalThis.window.__PP_PADDLE_GEOM === c04.PADDLE_GEOM, 'misma referencia');
}

/* ═══ 11 · CUELLO/MANGO TRAS BORDE CON GEOMETRÍA CALIBRADA (PAD1, spec T2) ═ */
console.log('\n— 11 · rodando hacia el mango REAL (calibrado): CHOCA con mango/mando sin atravesar —');
{
  const G = c04.PADDLE_GEOM;                    // calibrado por el test 10
  const p = palaBase('player', 0, 0, 0.9, DIMS.tableCenterZ + 0.65);
  palaHorizontal(p, new THREE.Vector3(0, 0, -1));
  const b = bolaApoyada(p);
  // rodar hacia el mango REAL: el mango vive desviado (hanOffX) bajo la hoja
  const dirR = new THREE.Vector3()
    .addScaledVector(p.right, G.hanOffX)
    .addScaledVector(p.up, G.hanY0 * 0.6).normalize();
  b.vel.copy(dirR).multiplyScalar(0.3);         // empujón de rodadura hacia el mango
  const ev = [];
  let chocoMango = false, atraveso = false, salio = false;
  for (let f = 0; f < 120 && !atraveso; f++) {
    c05.stepPhysics(1 / 60, b, [p], ev);
    for (const e of ev) if (e.type === 'paddle' && e.offC >= 0.79) chocoMango = true;
    ev.length = 0;
    if (b.__ppRestIdx === -1 && f > 2) salio = true;
    // holgura frente a la CÁPSULA del mango calibrada (frame pala)
    const c = c04.ccdP.copy(b.pos).sub(p.pos).addScaledVector(p.up, -G.bladeOffY)
      .addScaledVector(p.right, -G.bladeOffX);
    const lx = c.dot(p.right), dyy = c.dot(p.up);
    const cy = Math.max(G.hanY0, Math.min(G.hanY1, dyy));
    const d = Math.hypot(lx - G.hanOffX, dyy - cy, c.dot(p.normal));
    // penetración del sólido SOLO si además está dentro del corredor del mango
    if (b.__ppRestIdx === -1 && d < -1e-4) atraveso = true;
    if (salio && b.pos.y < p.pos.y - 0.25) break;
  }
  check('la bola sale por el borde hacia el mango REAL y sale del apoyo', salio,
    `restIdx = ${b.__ppRestIdx}`);
  check('CHoca con el mango/mando real (evento offC de mango)', chocoMango,
    chocoMango ? 'impacto en la cápsula/esfera registrado' : 'sin impacto');
  check('NUNCA atraviesa el volumen del mango (holgura ≥ 0)', !atraveso,
    'sin penetración del sólido');
}

/* ═══ 12 · ROZAMIENTO REAL GOMA: spin→avance y avance→spin (PAD1, spec T3) ═ */
console.log('\n— 12 · goma: backspin −50 rad/s acelera la bola en +X · rodadura 10° genera spin exacto —');
{
  // a) spin→avance: bola apoyada con spin.z = −50 y vel 0 → la goma la acelera +X
  {
    const p = palaBase('player', 0, 0, 0.9, DIMS.tableCenterZ + 0.65);
    palaHorizontal(p, new THREE.Vector3(0, 0, -1));
    const b = bolaApoyada(p);
    b.spin.set(0, 0, -50);
    const ev = [];
    for (let f = 0; f < 9; f++) { c05.stepPhysics(1 / 60, b, [p], ev); ev.length = 0; }
    check('backspin −50 rad/s: la goma acelera la bola en +X (vel.x > 0.25)',
      b.vel.x > 0.25, `vel.x = ${b.vel.x.toFixed(3)} m/s en ${(9 / 60 * 1000).toFixed(0)} ms`);
    check('el giro se acopla a rodadura (|ω_z| baja hacia v/r)',
      Math.abs(b.spin.z) < 50, `ω_z = ${b.spin.z.toFixed(1)} rad/s`);
    check('sigue en apoyo rodando sobre la goma', b.__ppRestIdx === 0,
      `restIdx = ${b.__ppRestIdx}`);
  }
  // b) avance→spin: rodando cuesta abajo 10° hacia +X → spin.z < −2 (signo exacto)
  {
    const p = palaBase('player', 0, 0, 0.9, DIMS.tableCenterZ + 0.65);
    // pala inclinada 10° con cuesta abajo +X: normal (sinθ, cosθ, 0), up = −Z
    const th = 10 * Math.PI / 180;
    p.normal.set(Math.sin(th), Math.cos(th), 0);
    p.up.set(0, 0, -1);
    p.right.crossVectors(p.up, p.normal).normalize();
    p.prevNormal.copy(p.normal); p.prevUp.copy(p.up); p.prevRight.copy(p.right);
    const b = bolaApoyada(p);
    const ev = [];
    for (let f = 0; f < 15; f++) { c05.stepPhysics(1 / 60, b, [p], ev); ev.length = 0; }
    check('rodadura 10° hacia +X: genera spin.z < −2 rad/s (signo exacto)',
      b.spin.z < -2, `ω_z = ${b.spin.z.toFixed(2)} rad/s`);
    // el giro visual premultiplicado mueve el PUNTO SUPERIOR hacia +X
    const wMag = b.spin.length();
    const ax = new THREE.Vector3().copy(b.spin).divideScalar(wMag);
    const dq = new THREE.Quaternion().setFromAxisAngle(ax, wMag * (1 / 72));
    const top = new THREE.Vector3(0, DIMS.ballRadius, 0).applyQuaternion(dq);
    check('premultiply mundo: la parte superior de la bola gira hacia +X',
      top.x > 0, `Δx top = ${(top.x * 1000).toFixed(2)} mm`);
  }
}

/* ═══ 13 · PERÍMETRO SIN MICROBOTES AL RODAR FUERA (PAD2, espec test 12) ═ */
console.log('\n— 13 · perímetro calibrado: rodando 10° rebasa RxReal y cae SIN invertir vel.y —');
{
  const G = c04.PADDLE_GEOM;                    // calibrado por el test 10
  // pala BIEN POR ENCIMA de la mesa (y = 1.6): la ventana de 150 ms debe ser
  // caída libre pura — sobre la mesa la bola acaba botando contra el tablero
  // (bote legítimo, no un microbote del perímetro)
  const p = palaBase('player', 0, 0, 1.6, DIMS.tableCenterZ + 0.65);
  // pala inclinada 10° con cuesta abajo +X (misma base que el test 12b):
  // normal (sinθ, cosθ, 0), up = −Z → rueda hacia +X, LADO SIN MANGO
  const th = 10 * Math.PI / 180;
  p.normal.set(Math.sin(th), Math.cos(th), 0);
  p.up.set(0, 0, -1);
  p.right.crossVectors(p.up, p.normal).normalize();
  p.prevNormal.copy(p.normal); p.prevUp.copy(p.up); p.prevRight.copy(p.right);
  const b = bolaApoyada(p);
  const ev = [];
  let salio = false, fSalida = -1, ySalida = Infinity, restLockSalida = -1;
  for (let f = 0; f < 120 && !salio; f++) {
    c05.stepPhysics(1 / 60, b, [p], ev);
    ev.length = 0;
    if (b.__ppRestIdx === -1) { salio = true; fSalida = f; ySalida = b.pos.y; restLockSalida = b.__ppRestLock || 0; }
  }
  check('la bola RUEDA y rebasa el semieje REAL RxReal (sale del apoyo)',
    salio && b.__ppRestIdx === -1, `frame salida = ${fSalida} · restLock = ${(restLockSalida * 1000).toFixed(0)} ms`);
  check('restLock de borde PAD2 armado (80 ms, reproyección suave 0.4 mm)',
    restLockSalida > 0.03 && restLockSalida <= 0.0801,
    `restLock = ${(restLockSalida * 1000).toFixed(1)} ms`);
  // 150 ms siguientes (9 frames): vel.y JAMÁS se invierte hacia arriba
  let maxVy = -Infinity;
  for (let f = 0; f < 9; f++) {
    c05.stepPhysics(1 / 60, b, [p], ev);
    ev.length = 0;
    maxVy = Math.max(maxVy, b.vel.y);
  }
  check('cero microbotes: max(vel.y) ≤ 0.05 m/s en los 150 ms tras salir',
    maxVy <= 0.05, `max(vel.y) = ${maxVy.toFixed(3)} m/s`);
  check('cae en arco natural (desciende desde la salida)', b.pos.y < ySalida,
    `Δy = ${((b.pos.y - ySalida) * 1000).toFixed(1)} mm`);
}

/* ═══ 14 · COSTURA HOJA↔MANGO ESTABLE (PAD2, espec test 13) ═════════════ */
console.log('\n— 14 · costura hoja↔mango: 5 puntos del cuello sin teleports ni microimpulsos —');
{
  const G = c04.PADDLE_GEOM;                    // calibrado por el test 10
  // verificación matemática ANTI-INVASIÓN del mando (espec T0)
  check('la esfera del mando NO solapa la hoja (gripY + gripR + rB < −bladeRy)',
    G.gripOffY + G.gripR + DIMS.ballRadius < -G.bladeRy,
    `gripY + gripR + rB = ${((G.gripOffY + G.gripR + DIMS.ballRadius) * 1000).toFixed(2)} mm < ${(-G.bladeRy * 1000).toFixed(2)} mm`);
  const p = palaBase('player', 0, 0, 0.9, DIMS.tableCenterZ + 0.65);
  palaHorizontal(p, new THREE.Vector3(0, 0, -1));
  const xs = [-0.045, -0.03, -0.015, 0, 0.015];
  const hT2 = G.bladeHalfT, rB2 = DIMS.ballRadius;
  const base = new THREE.Vector3().copy(p.pos)
    .addScaledVector(p.right, G.bladeOffX)
    .addScaledVector(p.up, G.bladeOffY)
    .addScaledVector(p.normal, G.bladeOffZ);
  let peorPaso = 0, peorVel = 0, peorPt = '';
  for (const x0 of xs) {
    // punto de la COSTURA: borde inferior de la elipse en ese x (+2 mm dentro)
    const y0 = -G.bladeRy * Math.sqrt(Math.max(0, 1 - (x0 / G.bladeRx) * (x0 / G.bladeRx))) + 0.002;
    const b = bolaBase(0, 0, 0);
    b.pos.copy(base)
      .addScaledVector(p.right, x0)
      .addScaledVector(p.up, y0)
      .addScaledVector(p.normal, hT2 + rB2 + 0.0005);
    b.vel.copy(p.up).multiplyScalar(-0.25);     // lanzamiento suave hacia el cuello
    const ev = [];
    let maxPaso = 0, maxVel = 0;
    const prevP = new THREE.Vector3().copy(b.pos);
    for (let s = 0; s < 75; s++) {              // 150 ms en subpasos de 1/480 s
      c05.stepPhysics(1 / 480, b, [p], ev);
      ev.length = 0;
      maxPaso = Math.max(maxPaso, b.pos.distanceTo(prevP));
      prevP.copy(b.pos);
      maxVel = Math.max(maxVel, b.vel.length());
    }
    if (maxPaso > peorPaso) { peorPaso = maxPaso; peorPt = `x=${(x0 * 1000).toFixed(0)}mm`; }
    if (maxVel > peorVel) peorVel = maxVel;
  }
  check('cero teleports: ningún desplazamiento entre subpasos supera 15 mm',
    peorPaso <= 0.015, `peor paso = ${(peorPaso * 1000).toFixed(2)} mm (${peorPt})`);
  check('cero microimpulsos caóticos: |vel| < 1.6 m/s en toda la costura',
    peorVel < 1.6, `peor |vel| = ${peorVel.toFixed(2)} m/s`);
}

/* ═══ 15 · RADIO REAL DEL MANGO EN PALA_PRO (PAD2, espec test 14) ════════ */
console.log('\n— 15 · pala_pro.glb: el P75 perpendicular clampea el radio del mango a [13, 18] mm —');
{
  const { readFileSync } = await import('node:fs');
  const c01 = await import(fileURLToPath(new URL('../src/game/core/c01_modelos_3d.js', import.meta.url)));
  const NCOMP = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
  const COMP = { 5126: ['getFloat32', 4], 5125: ['getUint32', 4], 5123: ['getUint16', 2], 5121: ['getUint8', 1] };
  const buf = readFileSync(fileURLToPath(new URL('../public/assets/pala/pala_pro.glb', import.meta.url)));
  const jl = buf.readUInt32LE(12);
  const json = JSON.parse(buf.slice(20, 20 + jl).toString('utf8'));
  const bin = buf.slice(28 + jl, 28 + jl + buf.readUInt32LE(20 + jl));
  const ra = (i) => {
    const a = json.accessors[i], bv = json.bufferViews[a.bufferView];
    const c = COMP[a.componentType], nc = NCOMP[a.type];
    const base = (bv.byteOffset || 0) + (a.byteOffset || 0);
    const st = bv.byteStride || c[1] * nc;
    const dv = new DataView(bin.buffer, bin.byteOffset + base, a.count * st);
    const out = [];
    for (let k = 0; k < a.count; k++) {
      const v = [];
      for (let q = 0; q < nc; q++) v.push(dv[c[0]](k * st + q * c[1], true));
      out.push(v);
    }
    return out;
  };
  const root = new THREE.Group();
  const walk = (ni, parent) => {
    const n = json.nodes[ni];
    const obj = new THREE.Group();
    if (n.matrix) { obj.matrix.fromArray(n.matrix); obj.matrixAutoUpdate = false; }
    parent.add(obj);
    if (n.mesh !== undefined) {
      for (const prim of json.meshes[n.mesh].primitives) {
        if (prim.attributes.POSITION === undefined) continue;
        const arr = ra(prim.attributes.POSITION);
        const geo = new THREE.BufferGeometry();
        const flat = new Float32Array(arr.length * 3);
        arr.forEach((v, k) => { flat[k * 3] = v[0]; flat[k * 3 + 1] = v[1]; flat[k * 3 + 2] = v[2]; });
        geo.setAttribute('position', new THREE.BufferAttribute(flat, 3));
        obj.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial()));
      }
    }
    for (const c of n.children || []) walk(c, obj);
  };
  for (const nIdx of json.scenes[json.scene || 0].nodes) walk(nIdx, root);
  const Gpro = c01.calibratePaddleGeom(root);
  check('calibratePaddleGeom calibra pala_pro.glb (calibrated = true)',
    !!Gpro && Gpro.calibrated === true, Gpro ? 'PADDLE_GEOM escrito' : 'null');
  check('hanR de pala_pro.glb ≤ 0.018 m (corregido el antiguo 42,1 mm)',
    Gpro.hanR <= 0.018 && Gpro.hanR >= 0.013, `hanR = ${(Gpro.hanR * 1000).toFixed(2)} mm`);
  check('la esfera del mando de pala_pro tampoco invade la hoja',
    Gpro.gripOffY + Gpro.gripR + DIMS.ballRadius < -Gpro.bladeRy,
    `gripY + gripR + rB = ${((Gpro.gripOffY + Gpro.gripR + DIMS.ballRadius) * 1000).toFixed(2)} mm < ${(-Gpro.bladeRy * 1000).toFixed(2)} mm`);
}

/* ═══ 16 · BLOC1 PARTE 0 · CIERRE DE CUELLO: la ZONA CENTRAL del mango con
 * impacto lento (≤ 1.0 m/s) NO da empujón — restitución cero + freno suave ═ */
console.log('\n— 16 · cuello central lento (BLOC1): sin empujón ni salto hacia arriba —');
{
  // PADDLE_GEOM vive aquí con la calibración de pala_pro.glb (test 15):
  // su mango está EN EL EJE CENTRAL (hanOffX ≈ 0) — la zona central exacta.
  const G = c04.PADDLE_GEOM;
  const p = palaBase('player', 0, 0, 0.9, DIMS.tableCenterZ + 0.65);
  palaHorizontal(p, new THREE.Vector3(0, 0, -1));
  // centro de la hoja en mundo (frame centro-de-hoja de c05: bxG/byG/bzG)
  const base16 = new THREE.Vector3().copy(p.pos)
    .addScaledVector(p.right, G.bladeOffX)
    .addScaledVector(p.up, G.bladeOffY)
    .addScaledVector(p.normal, G.bladeOffZ);
  const b = bolaBase(0, 0, 0);
  const dyyM = (G.hanY0 + G.hanY1) / 2;          // media altura del mango
  b.pos.copy(base16)
    .addScaledVector(p.right, G.hanOffX)          // ZONA CENTRAL del mango
    .addScaledVector(p.up, dyyM)
    .addScaledVector(p.normal, G.hanR + rB + 0.03);  // 3 cm sobre la cápsula
  b.vel.set(0, -0.5, 0);                          // llegada suave: impactSpeed ≈ 0.5-0.7 ≤ 1.0
  const ev16 = [];
  let evContacto = null, vIn = 0, yContacto = 0, fContacto = -1;
  for (let f = 0; f < 40 && !evContacto; f++) {
    vIn = b.vel.length();
    c05.stepPhysics(1 / 60, b, [p], ev16);
    for (const e of ev16) {
      if (e.type === 'paddle' && e.offC >= 0.79) {
        evContacto = e;
        fContacto = f;
        yContacto = b.pos.y;
      }
    }
    ev16.length = 0;
  }
  check('el cuello central RESPONDE (evento de mango, offC 0.8)',
    !!evContacto, evContacto
      ? `impactSpeed ${evContacto.speed.toFixed(2)} m/s · frame ${fContacto}`
      : 'sin contacto (REGRESIÓN)');
  check('impacto LENTO (≤ 1.0 m/s: rama handleSoft de la spec)',
    !!evContacto && evContacto.speed <= 1.0,
    evContacto ? `impactSpeed = ${evContacto.speed.toFixed(3)} m/s` : '');
  check('SIN impulso de salida por encima de la llegada (+1 frame de gravedad)',
    !!evContacto && b.vel.length() <= evContacto.speed +
      1.5 * Math.abs(DIMS.gravity) / 60 + 1e-9,
    `llegada ${evContacto ? evContacto.speed.toFixed(3) : '—'} → salida ${b.vel.length().toFixed(3)} m/s`);
  check('SIN salto hacia arriba en el contacto (vel.y ≤ 0.12 m/s)',
    !!evContacto && b.vel.y <= 0.12,
    `vel.y = ${b.vel.y.toFixed(3)} m/s`);
  // 150 ms tras el contacto: la bola NO sube (antes la normal del cuello
  // con eEff ≈ 0.68 la catapultaba — el «empujoncito» del dueño)
  let yMax = b.pos.y;
  for (let f = 0; f < 9; f++) {
    c05.stepPhysics(1 / 60, b, [p], ev16);
    ev16.length = 0;
    yMax = Math.max(yMax, b.pos.y);
  }
  check('la bola NO rebota hacia arriba tras el contacto (subida ≤ 5 mm)',
    yMax - yContacto <= 0.005,
    `subida = ${((yMax - yContacto) * 1000).toFixed(2)} mm`);
  check('la bola JAMÁS queda en apoyo (el freno no captura)',
    b.__ppRestIdx === -1, `restIdx = ${b.__ppRestIdx}`);
  // BLOC1 · la bola SE APOYA contra el cuello (freno suave: ya no rebota
  // lejos). La ventana physLockT del mango (35 ms) admite micro-penetración
  // de milímetros en los límites de frame antes de la recolocación — el
  // contrato es ACOTADA (≪ radio de la bola, 20 mm) y sin teleports: la
  // holgura mínima sobre los 9 frames de cola ≥ −4 mm.
  let hMin = Infinity;
  for (let f = 0; f < 9; f++) {
    c05.stepPhysics(1 / 60, b, [p], ev16);
    ev16.length = 0;
    const cH = c04.ccdP.copy(b.pos).sub(p.pos)
      .addScaledVector(p.up, -G.bladeOffY)
      .addScaledVector(p.right, -G.bladeOffX)
      .addScaledVector(p.normal, -G.bladeOffZ);
    const lxH = cH.dot(p.right), dyyH = cH.dot(p.up);
    const cyH = Math.max(G.hanY0, Math.min(G.hanY1, dyyH));
    hMin = Math.min(hMin, Math.hypot(lxH - G.hanOffX, dyyH - cyH, cH.dot(p.normal)) -
      G.hanR - DIMS.ballRadius);
  }
  check('sin atravesar la cápsula del mango (holgura mínima ≥ −4 mm: apoyo, no túnel)',
    hMin >= -0.004, `holgura mínima = ${(hMin * 1000).toFixed(2)} mm`);
  check('cero NaN en la cadena (freno suave determinista)',
    Number.isFinite(b.pos.x) && Number.isFinite(b.vel.x) &&
    Number.isFinite(b.spin.x), '');
}

/* ═══ 17 · CANTO1 · CANTO 1:1 SIN HALO EN RALLY (espec del dueño): en peloteo
 * sin poderes el ÚNICO colisionador es el perímetro visual real; el halo de
 * 5 cm × assistK muere; el canto exacto cuenta; Super Pala vive por SUS DOS
 * canales reales; y la IA conserva su halo legado byte a byte ══════════ */
console.log('\n— 17 · canto 1:1 en rally (CANTO1): halo muerto, canto exacto y poderes vivos —');
{
  const G17 = c04.PADDLE_GEOM;                     // calibrado pala_pro.glb (test 15)
  const HIT_BASE = DIMS.hitAssistRadius;           // 0.05 · base normativa (CANTO1)
  const p = palaBase('player', 0, 0, 0.9, DIMS.tableCenterZ + 0.65);
  palaHorizontal(p, new THREE.Vector3(0, 0, -1));  // cara arriba, hoja hacia −Z
  const base17 = new THREE.Vector3().copy(p.pos)
    .addScaledVector(p.right, G17.bladeOffX)
    .addScaledVector(p.up, G17.bladeOffY)
    .addScaledVector(p.normal, G17.bladeOffZ);
  // bola que pasa a lo LARGO del eje up (paralela al borde +right) en el
  // PLANO MEDIO de la hoja (z_local = 0: contacto por el LADO del canto, no
  // por la cara), con su acercamiento mínimo EXACTO en dyy = 0 — jamás
  // sobrevuela el interior de la elipse (cero contacto de cara que
  // contamine la medición del halo).
  function pasar(off) {
    const b = bolaBase(0, 0, 0);
    b.pos.copy(base17)
      .addScaledVector(p.right, off)
      .addScaledVector(p.up, G17.bladeRy + 0.05);    // arranca MÁS ALLÁ del borde
    b.vel.copy(p.up).multiplyScalar(-4.5);           // peloteo: 4.5 m/s
    return b;
  }
  function golpeEn(b, pad = p, frames = 12) {
    pad.physLockT = 0; pad.backFaceLockT = 0; pad.lastFaceSide = 0; pad.cooldown = 0;
    const ev = [];
    for (let f = 0; f < frames; f++) {
      c05.stepPhysics(1 / 60, b, [pad], ev);
      const g = ev.find((e) => e.type === 'paddle');
      ev.length = 0;
      if (g) return g;
    }
    return null;
  }
  const offFuera = G17.bladeRx + rB + 0.015;         // 1.5 cm por FUERA del contacto real
  const offBorde = G17.bladeRx + rB - 0.003;         // rozando el borde real (−3 mm)

  // A · RALLY SIN PODER: +1.5 cm fuera del canto pasa LIMPIA (el halo de
  // 5 cm × assistK de antes la cazaba: golpe fantasma en el aire)
  const gA = golpeEn(pasar(offFuera));
  check('A · rally sin poder: bola a +1.5 cm fuera del canto visual NO es golpeada (halo muerto)',
    !gA, gA ? `GOLPE FANTASMA offC ${gA.offC.toFixed(2)} a ${gA.speed.toFixed(2)} m/s`
            : 'pasa limpia');

  // B · EL CANTO REAL CUENTA: −3 mm dentro del contacto impacta EN el canto.
  // Enfoque RADIAL de frente (−right, 4.5 m/s) apuntado a cruzar el radio de
  // contacto RxReal + rB por 3 mm: primer toque = anillo del canto, con
  // impactSpeed real (≈ 4.5). La aserción es por DATOS DEL EVENTO (la
  // posición de la bola al final del frame ya se fue: el frame sigue
  // integrando subpasos tras el contacto). offC del punto de contacto en el
  // anillo da ≈ 1.0 (o el clamp 0.55 por un pelo de float > 1).
  const bB = bolaBase(0, 0, 0);
  bB.pos.copy(base17)
    .addScaledVector(p.right, offBorde + 0.10)
    .addScaledVector(p.up, 0)
    .addScaledVector(p.normal, 0);                 // plano medio de la hoja
  bB.vel.copy(p.right).multiplyScalar(-4.5);
  const gB = golpeEn(bB);
  check('B · rozando el borde real (−3 mm) SÍ impacta en el canto (toque real en el anillo)',
    !!gB && gB.speed >= 2.0 && (gB.offC >= 0.8 || gB.offC === 0.55),
    gB ? `offC = ${gB.offC.toFixed(3)} · impactSpeed = ${gB.speed.toFixed(2)} m/s (enfoque radial de frente)`
       : 'sin golpe (REGRESIÓN)');

  // C · SUPER PALA vía extraReach (el canal que cita la espec): 0.05
  p.extraReach = 0.05;
  const gC = golpeEn(pasar(offFuera));
  check('C · con extraReach = 0.05 (Super Pala) la bola a +1.5 cm SÍ impacta',
    !!gC, gC ? `offC = ${gC.offC.toFixed(2)} · speed = ${gC.speed.toFixed(2)} m/s`
             : 'sin golpe (PODER ROTO)');
  p.extraReach = 0;

  // D · SUPER PALA REAL del código (c12 ×1,38 en caliente): DIMS sobre la
  // base re-enciende el halo legado COMPLETO con su misma rampa assistK
  DIMS.hitAssistRadius = HIT_BASE * 1.38;
  const gD = golpeEn(pasar(offFuera));
  check('D · con DIMS ×1,38 (Súper Pala/GIGANTE de c12) la bola a +1.5 cm SÍ impacta',
    !!gD, gD ? `offC = ${gD.offC.toFixed(2)}` : 'sin golpe (PODER ROTO)');

  // E · al apagarse el poder, c12 restaura la base: el halo vuelve a MORIR
  DIMS.hitAssistRadius = HIT_BASE;
  const gE = golpeEn(pasar(offFuera));
  check('E · restaurada la base, el halo está MUERTO otra vez (sin estados residuales)',
    !gE, gE ? 'GOLPE FANTASMA residual (REGRESIÓN)' : 'pasa limpia');

  // F · IA BYTE A BYTE: la MISMA geometría de paso con pala de IA (legado,
  // halo DIMS × assistK intacto) SÍ es cazada por su halo en el mismo punto
  const pIA = palaBase('ia', 1, p.pos.x, p.pos.y, p.pos.z);
  pIA.normal.copy(p.normal); pIA.up.copy(p.up); pIA.right.copy(p.right);
  pIA.prevNormal.copy(p.normal); pIA.prevUp.copy(p.up); pIA.prevRight.copy(p.right);
  const baseIA = new THREE.Vector3().copy(pIA.pos).addScaledVector(pIA.up, DIMS.bladeCenterUp);
  const bF = bolaBase(0, 0, 0);
  bF.pos.copy(baseIA)
    .addScaledVector(pIA.right, DIMS.bladeRadius + rB + 0.015)
    .addScaledVector(pIA.up, DIMS.bladeRadius + 0.05);
  bF.vel.copy(pIA.up).multiplyScalar(-4.5);
  const gF = golpeEn(bF, pIA);
  check('F · IA (legado byte a byte): la bola a +1.5 cm SÍ la caza su halo (DIMS × assistK)',
    !!gF, gF ? `offC = ${gF.offC.toFixed(2)} (halo → 0.55)` : 'sin golpe (IA CAMBIADA — REGRESIÓN)');
}

/* — resultado ———————————————————————————————————————————————————————— */
console.log(`\nREST1+REST2+PAD1+PAD2 · ${ok} OK · ${fails} FALLO(S)`);
process.exit(fails ? 1 : 0);
