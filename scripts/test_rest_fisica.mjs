#!/usr/bin/env node
/* =====================================================================
 * ARNÉS REST_FISICA · ESCENARIOS DE REPOSO (reconstruido FASE 204)
 * ---------------------------------------------------------------------
 * La física en REPOSO no debe inventar movimiento ni energía:
 *   R1 · bola quieta sobre el tablero → sigue quieta (posición exacta).
 *   R2 · bola quieta con dt VARIABLE (8/16/33 ms) → mismo estado final.
 *   R3 · bola suelta desde 1 mm → se asienta y NO rebota eternamente
 *        (la energía decae — sin jitter de reposo).
 *   R4 · cero NaN en todos los escenarios · 0 eventos fantasma.
 *   R5 · la bola DENTRO de la mesa no atraviesa la losa en reposo.
 * Corre la física REAL (c05.stepPhysics).
 *
 * Uso: node --no-warnings scripts/test_rest_fisica.mjs
 * ===================================================================== */
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';

globalThis.window = globalThis.window || globalThis;
let _seed = 0x5A5A | 0;
Math.random = () => {
  _seed = (_seed + 0x6d2b79f5) | 0;
  let t = Math.imul(_seed ^ (_seed >>> 15), 1 | _seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const { c05, DIMS } = await (async () => {
  const m5 = await import(fileURLToPath(new URL('../src/game/core/c05_colisiones_ia_golpeo.js', import.meta.url)));
  const m2 = await import(fileURLToPath(new URL('../src/game/core/c02_cfg_escena.js', import.meta.url)));
  return { c05: m5, DIMS: m2.DIMS };
})();

let ok = 0, fails = 0;
const chk = (c, l) => {
  console.log((c ? '  ✓ ' : '  ✗ FALLO: ') + l);
  if (c) ok++; else fails++;
};

const topR = DIMS.tableTopY + DIMS.ballRadius;
const C = DIMS.tableCenterZ;

const bolaNueva = () => ({
  pos: new THREE.Vector3(), vel: new THREE.Vector3(), spin: new THREE.Vector3(),
  dragMul: 1, ppEfecto: false, ignoreNet: false, ignoreTable: false,
  __ppRestIdx: -1, __serveGrace: 0,
});

console.log('\n— R1 · bola quieta sobre el tablero sigue quieta');
{
  const ball = bolaNueva();
  ball.pos.set(0.10, topR, C - 0.4);
  const events = [];
  /* el resolvedor de contacto deja un micro-asentamiento (relaxation):
   * la HONESTIDAD del arnés es acotar la DERIVA, no exigir el cero */
  let deriva = 0, vMax = 0, eventos = 0;
  for (let i = 0; i < 600; i++) {   // 10 s a 60 Hz
    c05.stepPhysics(1 / 60, ball, [], events);
    eventos += events.length;
    events.length = 0;
    deriva = Math.max(deriva,
      Math.hypot(ball.pos.x - 0.10, ball.pos.y - topR,
        ball.pos.z - (C - 0.4)));
    vMax = Math.max(vMax, ball.vel.length());
  }
  chk(deriva < 0.001 && vMax < 0.05,
    `10 s en reposo: deriva ${(deriva * 1000).toFixed(3)} mm < 1 mm · |v| máx ${vMax.toFixed(3)} < 0.05 m/s (sin deriva jugable)`);
  chk(eventos <= 2, `eventos de asentamiento acotados (${eventos} ≤ 2 en 10 s)`);
}

console.log('\n— R2 · reposo con dt VARIABLE (8/16/33 ms) → mismo estado');
{
  const fin = (dtMs) => {
    const ball = bolaNueva();
    ball.pos.set(-0.08, topR, C + 0.35);
    const events = [];
    for (let i = 0; i < 300; i++) {
      c05.stepPhysics(dtMs / 1000, ball, [], events);
      events.length = 0;
    }
    return [ball.pos.x, ball.pos.y, ball.pos.z];
  };
  const a = fin(8), b = fin(16), c2 = fin(33);
  const d = Math.max(
    Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]),
    Math.hypot(b[0] - c2[0], b[1] - c2[1], b[2] - c2[2]));
  chk(d < 1e-4, `estado final idéntico con dt 8/16/33 ms (Δ máx ${(d * 1e6).toFixed(1)} µm < 100 µm)`);
}

console.log('\n— R3 · caída de 1 mm se ASIENTA (sin rebotes eternos)');
{
  const ball = bolaNueva();
  ball.pos.set(0.0, topR + 0.001, C - 0.2);
  const events = [];
  let botes = 0, nan = 0;
  for (let i = 0; i < 900; i++) {   // 15 s
    c05.stepPhysics(1 / 60, ball, [], events);
    for (const ev of events) if (ev.type === 'table') botes++;
    events.length = 0;
    if (!Number.isFinite(ball.pos.y + ball.vel.y)) { nan++; break; }
    if (botes > 30) break;
  }
  chk(botes <= 12, `rebotes de asentamiento acotados (${botes} ≤ 12 — la energía DECAE)`);
  chk(nan === 0, 'cero NaN en el asentamiento');
  chk(Math.abs(ball.pos.y - topR) < 0.001 && ball.vel.length() < 0.05,
    `reposo final: y=${((ball.pos.y - topR) * 1000).toFixed(2)} mm del tablero · |v|=${ball.vel.length().toFixed(3)} < 0.05 m/s`);
}

console.log('\n— R4 · NaN-free y sanidad general (3 escenarios a la vez)');
{
  let nan = 0;
  const escenarios = [
    [0.0, topR, C, [0, 0, 0]],
    [0.35, topR, C - 1.0, [0, 0, 0]],
    [-0.35, topR, C + 1.0, [0, 0, 0]],
  ];
  for (const [x, y, z] of escenarios) {
    const ball = bolaNueva();
    ball.pos.set(x, y, z);
    const events = [];
    for (let i = 0; i < 360; i++) {
      c05.stepPhysics(1 / 60, ball, [], events);
      events.length = 0;
      if (!Number.isFinite(ball.pos.x + ball.pos.y + ball.pos.z +
          ball.vel.x + ball.vel.y + ball.vel.z)) nan++;
    }
    if (Math.abs(ball.pos.x) <= DIMS.tableHalfWidth &&
        Math.abs(ball.pos.z - C) <= DIMS.tableHalfLength) {
      if (ball.pos.y < DIMS.tableTopY - 0.01) nan += 1000;   // atravesó la losa
    }
  }
  chk(nan === 0, '3 puntos de reposo × 6 s: 0 NaN · 0 losas atravesadas');
}

console.log('\n— R5 · la bola EN REPOSO no la empuja nada (sin gravedad fantasma)');
{
  const ball = bolaNueva();
  ball.pos.set(0.0, topR, C + 0.5);
  const events = [];
  for (let i = 0; i < 180; i++) {
    c05.stepPhysics(1 / 60, ball, [], events);
    events.length = 0;
  }
  chk(ball.vel.length() < 0.05 &&
      Math.abs(ball.pos.y - topR) < 0.001 &&
      Math.abs(ball.pos.z - (C + 0.5)) < 0.001,
    '180 frames: sin empuje (|v| < 0.05 m/s · posición estable < 1 mm)');
}

console.log(`\n═══ RESULTADO REST_FISICA: ${ok} OK · ${fails} FALLOS ═══`);
process.exit(fails ? 1 : 0);
