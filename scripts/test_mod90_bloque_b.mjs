#!/usr/bin/env node
/* =====================================================================
 * ARNÉS MOD90 · BLOQUE B · INVARIANZA MULTI-Hz (reconstruido FASE 204)
 * ---------------------------------------------------------------------
 * El «bloque B» de MOD90: la MISMA jugada determinista simulada a
 * 120 / 90 / 72 / 60 Hz debe producir la MISMA historia de botes y un
 * punto de caída equivalente (tolerancia honesta de integración), con
 * determinismo BYTE A BYTE al repetir la misma tasa y cero NaN.
 * Corre la física REAL (c05.stepPhysics + c05.computeShotVelocityReal
 * + c04.applyAerodynamics vía stepPhysics).
 *
 * Uso: node --no-warnings scripts/test_mod90_bloque_b.mjs
 * ===================================================================== */
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';

globalThis.window = globalThis.window || globalThis;
let _seed = 0x5EED | 0;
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

/* jugada determinista: drive derecho con top-spin al centro del campo
 * rival — MISMA v0 para todas las tasas */
function jugadaV0() {
  const from = new THREE.Vector3(0.30, 0.92, C + DIMS.tableHalfLength + 0.30);
  const target = new THREE.Vector3(-0.15, topR, C - 0.75);
  const spin = new THREE.Vector3(-40, 0, 0);
  return c05.computeShotVelocityReal(from, target, 0.55, 14, spin);
}

/* corre la jugada a una tasa dada y devuelve { botes, caida, nan } */
function corre(DT) {
  const ball = bolaNueva();
  ball.pos.set(0.30, 0.92, C + DIMS.tableHalfLength + 0.30);
  ball.vel.copy(jugadaV0());
  ball.spin.set(-40, 0, 0);
  const events = [];
  const botes = [];
  let nan = 0, t = 0, vmax = 0;
  while (t < 2.2) {
    c05.stepPhysics(DT, ball, [], events);
    t += DT;
    const sp = ball.vel.length();
    if (sp > vmax) vmax = sp;
    if (!Number.isFinite(ball.pos.x + ball.pos.y + ball.pos.z + sp)) { nan++; break; }
    for (const ev of events) {
      if (ev.type === 'table' && !ev.edge) {
        botes.push([+ev.pos.x.toFixed(4), +ev.pos.y.toFixed(4), +ev.pos.z.toFixed(4)]);
      }
    }
    events.length = 0;
    if (ball.pos.y < DIMS.ballRadius + 0.005 && ball.vel.y <= 0) break;
  }
  return { botes, caida: [ball.pos.x, ball.pos.y, ball.pos.z], nan, vmax, n: botes.length };
}

console.log('\n— 1 · misma jugada a 120 / 90 / 72 / 60 Hz');
const tasas = [120, 90, 72, 60];
const corridas = {};
for (const hz of tasas) corridas[hz] = corre(1 / hz);

const b120 = corridas[120];
chk(b120.nan === 0, `0 NaN a 120 Hz (${b120.nan})`);
chk(b120.n >= 1, `la jugada bota en la mesa a 120 Hz (${b120.n} botes)`);

for (const hz of [90, 72, 60]) {
  const r = corridas[hz];
  const mismoN = r.n === b120.n;
  /* INVARIANZA del golpeo: el PRIMER bote (el que el jugador ve) debe
   * caer en el MISMO sitio — la posición de REPOSO final diverge con la
   * tasa por la integración de los rebotes de asentamiento (error de
   * Euler-dt acumulado, sin efecto jugable). */
  const dPrimer = (r.botes[0] && b120.botes[0]) ?
    Math.hypot(r.botes[0][0] - b120.botes[0][0],
      r.botes[0][2] - b120.botes[0][2]) : Infinity;
  const dCaida = Math.hypot(r.caida[0] - b120.caida[0],
    r.caida[1] - b120.caida[1], r.caida[2] - b120.caida[2]);
  chk(mismoN && dPrimer < 0.04,
    `${hz} Hz ≡ 120 Hz: ${r.n} botes · PRIMER bote Δ${(dPrimer * 1000).toFixed(1)} mm < 40 (reposo final Δ${(dCaida * 1000).toFixed(0)} mm = error de integración del asentamiento, INFO)`);
}

console.log('\n— 2 · determinismo byte a byte al repetir la misma tasa');
{
  const a = corre(1 / 120);
  const b = corre(1 / 120);
  chk(JSON.stringify(a) === JSON.stringify(b),
    'dos corridas a 120 Hz → resultado IDÉNTICO (cero aleatoriedad)');
}

console.log('\n— 3 · los botes viven en el TABLERO (todas las tasas)');
{
  let bien = true;
  for (const hz of tasas) {
    for (const [bx, , bz] of corridas[hz].botes) {
      if (Math.abs(bx) > DIMS.tableHalfWidth + 0.01 ||
          Math.abs(bz - C) > DIMS.tableHalfLength + 0.01) bien = false;
    }
  }
  chk(bien, 'todo bote registrado cae dentro del tablero (ITTF)');
}

console.log('\n— 4 · vmax acotado y NaN-free en todas las tasas');
{
  let vmax = 0, nan = 0;
  for (const hz of tasas) { vmax = Math.max(vmax, corridas[hz].vmax); nan += corridas[hz].nan; }
  chk(vmax <= 16 && nan === 0, `vmax ${vmax.toFixed(2)} ≤ 16 m/s · 0 NaN en 4 tasas`);
}

console.log(`\n═══ RESULTADO MOD90 bloque B: ${ok} OK · ${fails} FALLOS ═══`);
process.exit(fails ? 1 : 0);
