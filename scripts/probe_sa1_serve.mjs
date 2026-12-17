#!/usr/bin/env node
/* SA1 · SONDA DEL SAQUE — SPIN DEL JUGADOR SAGRADO (v3.14.2-SA1).
 * Ejecuta la FUENTE REAL (c04 → módulo MOD90) en Node y verifica que la
 * asistencia progresiva del saque (applyServeProgressiveAssist) ya NO
 * diluye el efecto intencionado del jugador:
 *   · brush ≥ SERVE_TUNE.spinPreserveMin (12 rad/s) → spin 100 % intacto
 *     (la mezcla de VELOCIDAD conserva su papel; el Magnus del gesto curva).
 *   · roce sin efecto (< umbral) → auxilio histórico byte a byte
 *     (spin × w·0,5 hacia la referencia).
 *   · palanca VIVA: subir el umbral a 200 re-activa la dilución del brush.
 *   · fuera del margen angular (err ≥ margin) NADA se toca (w = 0).
 * Uso: node --no-warnings scripts/probe_sa1_serve.mjs
 */
import * as THREE from 'three';

const m4 = await import(new URL('../src/game/core/c04_fisica_ccd.js', import.meta.url));
const m2 = await import(new URL('../src/game/core/c02_cfg_escena.js', import.meta.url));
const DIMS = m2.DIMS;
const SERVE_TUNE = m2.SERVE_TUNE;
const A = m4.applyServeProgressiveAssist;

let ok = 0, fails = 0;
function chk(cond, label) {
  if (cond) { ok++; console.log('  ✓ ' + label); }
  else { fails++; console.log('  ✗ FALLO: ' + label); }
}

chk(SERVE_TUNE.spinPreserveMin === 12, '0 · spinPreserveMin = 12 en c02 (espejo juego/Node)');

/* escenario: bola del saque en el lado propio, salida lenta (×0.55 de la
 * referencia legal, MISMA dirección → err ≈ 0 < margen) — el vuelo no es
 * legal (no llega al campo rival) pero el error angular está dentro del
 * margen: la asistencia ENGANA con w > 0. Escala buscada de forma
 * determinista entre candidatas (la primera que engata). */
const C = DIMS.tableCenterZ, HL = DIMS.tableHalfLength;
const pos = new THREE.Vector3(0.15, DIMS.tableTopY + DIMS.ballRadius + 0.18,
  C - HL - DIMS.serveEndLineTol - 0.12);
const hint = { x: 0.12, spd: 3.2 };
const ref = m4.findServeVelocity(pos.clone(), 1, hint);
chk(ref && ref.v && ref.v.length() > 1.2, '1 · referencia legal del solver (v ≥ 1.2 m/s)');

let escala = null, base;
for (const k of [0.55, 0.5, 0.6, 0.45, 0.65]) {
  const v = ref.v.clone().multiplyScalar(k);
  const sim = m4.simulateServePath(pos.clone(), v, new THREE.Vector3(), 1);
  if (!sim.ok && !(sim.ownBounce && sim.oppBounce) && v.length() >= SERVE_TUNE.assistMinSpeed) {
    escala = k; base = v; break;
  }
}
chk(escala !== null, `2 · vuelo ILEGAL dentro del margen angular encontrado (escala ${escala})`);

/* ── A · brush intencionado (|spin| = 30 ≥ 12): el spin QUEDA INTACTO ── */
{
  const ball = { pos: pos.clone(), vel: base.clone(), spin: new THREE.Vector3(-30, 0, 0) };
  const spin0 = ball.spin.clone();
  const out = A(ball, { vel: new THREE.Vector3(0, 0, 2.5) }, m2 ? null : null);
  chk(out.w > 0, 'A · la asistencia ENGATA (w > 0, mezcla de velocidad viva)');
  chk(ball.spin.equals(spin0),
    'A · SPIN 100 % INTACTO con brush 30 rad/s (SAQ1 — el asistente no lo diluye)');
  chk(!ball.vel.equals(base), 'A · la VELOCIDAD sí se mezcla (papel de legalidad intacto)');
}

/* ── B · roce sin efecto (|spin| = 5 < 12): auxilio histórico ───────── */
{
  const ball = { pos: pos.clone(), vel: base.clone(), spin: new THREE.Vector3(-5, 0, 0) };
  const spin0 = ball.spin.clone();
  const out = A(ball, { vel: new THREE.Vector3(0, 0, 2.5) }, null);
  chk(out.w > 0, 'B · la asistencia engata también con roce débil');
  chk(!ball.spin.equals(spin0),
    'B · spin DÉBIL SÍ recibe el auxilio histórico (lerp × w·0,5 — byte a byte)');
}

/* ── C · palanca VIVA: umbral 200 → el brush vuelve a diluirse ──────── */
{
  const salva = SERVE_TUNE.spinPreserveMin;
  SERVE_TUNE.spinPreserveMin = 200;
  const ball = { pos: pos.clone(), vel: base.clone(), spin: new THREE.Vector3(-30, 0, 0) };
  const spin0 = ball.spin.clone();
  A(ball, { vel: new THREE.Vector3(0, 0, 2.5) }, null);
  chk(!ball.spin.equals(spin0),
    'C · palanca VIVA: spinPreserveMin=200 re-activa la dilución (consola)');
  SERVE_TUNE.spinPreserveMin = salva;
  chk(SERVE_TUNE.spinPreserveMin === 12, 'C · umbral restaurado a 12');
}

/* ── D · fuera del margen (err ≥ margin): NADA se toca ──────────────── */
{
  // SAQ1 · velocidad INVERTIDA (hacia el jugador): err ≈ π, muy fuera del
  // margen angular — un saque claramente mal orientado NO se corrige jamás.
  const ball = { pos: pos.clone(),
    vel: base.clone().negate(),
    spin: new THREE.Vector3(-30, 0, 0) };
  const v0 = ball.vel.clone(), s0 = ball.spin.clone();
  const out = A(ball, { vel: new THREE.Vector3(0, 0, 2.5) }, null);
  chk(out.w === 0 && ball.vel.equals(v0) && ball.spin.equals(s0),
    `D · saque mal orientado (err ${out.err.toFixed(2)} rad ≥ margen): NI velocidad NI spin se tocan`);
}

/* ── E · determinismo: el mismo caso dos veces = mismo resultado ────── */
{
  const b1 = { pos: pos.clone(), vel: base.clone(), spin: new THREE.Vector3(-30, 0, 0) };
  const b2 = { pos: pos.clone(), vel: base.clone(), spin: new THREE.Vector3(-30, 0, 0) };
  A(b1, { vel: new THREE.Vector3(0, 0, 2.5) }, null);
  A(b2, { vel: new THREE.Vector3(0, 0, 2.5) }, null);
  chk(b1.vel.equals(b2.vel) && b1.spin.equals(b2.spin),
    'E · determinismo total (misma ecuación compartida, 1/480 intacta)');
}

console.log(`\nSA1 SERVE · ${ok} OK · ${fails} FALLO(S) (probe_sa1_serve)`);
process.exit(fails ? 1 : 0);
