#!/usr/bin/env node
/* =====================================================================
 * PROBE CH1 (v3.15.0-CH1) · ESTILOS TÁCTICOS IA SOBRE FÍSICA COMPARTIDA
 * ---------------------------------------------------------------------
 * Verifica, en Node con la física real enchufada (c02 + módulo MOD90):
 *   A · kill-switch vivo: AI_STYLE_TUNE.enabled = 0 → decisión idéntica
 *       byte a byte con perfil inyectado y sin él (legado garantizado).
 *   B · catálogo: los 5 perfiles con sus campos completos.
 *   C · mapa M5a→CH1 determinista (carrera/campeonatos/reto).
 *   D · arcade gating: solo campeonatos con reglas especiales.
 *   E · misread de spin: determinista (hash exacto) y ACOTADO.
 *   F · tempo lag: shock de ritmo / flanco 'net' congela el reloj de
 *       predicción — el legado nunca se congela.
 *   G · margen de red del solver: margenExtra acotado [-0.04, +0.08];
 *       sin argumento la salida es EXACTA a la del legado.
 *   H · coste: 2000 frames de decisión con perfil activo, montura estable.
 * Uso: node --no-warnings --expose-gc scripts/probe_ch1.mjs
 * ===================================================================== */
import * as THREE from 'three';
import {
  AI_STYLE_TUNE, AI_STYLE_PROFILES, AI_STYLE_CH1_MAPA, estiloCH1PermiteArcade,
  AI_PRESETS, DIMS, SERVE_TUNE,
} from '../../src/game/core/c02_cfg_escena.js';
import { initPhysicsEngine, computeShotVelocityReal } from '../../src/game/modules/physics_engine.js';
import { OpponentAI } from '../../src/game/core/c06_logros_stats_ia_rival.js';
import { CH2_TUNE } from '../../src/game/modules/physics_engine.js';
if (typeof process !== 'undefined' && process.env && process.env.CH2_ON === '1') CH2_TUNE.enabled = 1;

// el arnés siembra el PRNG antes de usar los subsistemas (doctrina c05)
let _sem = 12345;
Math.random = () => {
  _sem = (Math.imul(_sem, 1664525) + 1013904223) | 0;
  return ((_sem >>> 0) / 4294967296);
};

globalThis.window = globalThis;   // c06 consulta window.__aiDbg en update()
globalThis.__ppLang = 'es';
initPhysicsEngine({ DIMS, SERVE_TUNE, T: THREE });

let ok = 0, fails = 0;
const chk = (c, l) => { console.log((c ? '  ✓ ' : '  ✗ FALLO: ') + l); if (c) ok++; else fails++; };

/* réplica del hash determinista de c06 (aserción exacta del misread) */
function chRuido(semilla, sal) {
  let h = (semilla ^ sal) | 0;
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  h ^= h >>> 15;
  return ((h >>> 0) * (2 / 4294967296)) - 1;
}

const Z_AI = DIMS.tableCenterZ - DIMS.tableHalfLength - 0.35;
/* bola ENCIMA de la pala (contacto en un frame → decisión completa).
 * y a tableTopY+0.10: dentro del alcance de pala (0,21 m) desde el reposo
 * (pala a tableTopY) — con la bola a 1,02 m la IA tendría que caminar y
 * ninguna rama decidiría en un frame. spin SIEMPRE clonado: la rama
 * mishit MUTA ball.spin y las corridas comparten semilla. */
function bolaAlPaddle(spin) {
  return {
    pos: new THREE.Vector3(0, DIMS.tableTopY + 0.10, Z_AI),
    vel: new THREE.Vector3(0.3, 0.2, -6.5),
    spin: spin ? spin.clone() : new THREE.Vector3(),
    ppEfecto: false, ppPortal: false, ppCalabaza: false, ppIman: null,
  };
}
/* bola LEJOS (sin contacto: solo predicción + detector de ritmo) */
function bolaLejos(spin) {
  return {
    pos: new THREE.Vector3(-0.2, 1.02, DIMS.tableCenterZ - 1.1),
    vel: new THREE.Vector3(0.3, 0.4, -6.5),
    spin: spin ? spin.clone() : new THREE.Vector3(),
    ppEfecto: false, ppPortal: false, ppCalabaza: false, ppIman: null,
  };
}
const CTX = () => ({
  canHit: true, validBounce: true, oppPadX: 0.3, oppPadZ: DIMS.tableCenterZ + 1.0,
  rallyHits: 4, netTouched: false, prevBall: null,
});
function aiNuevo() {
  // missBase ~0: el arnés prueba la decisión LIMPIA (el fallo decidido es
  // un azar que ya cubren los arneses de la casa; aquí manda el estilo)
  const ai = new OpponentAI(Object.assign({}, AI_PRESETS.medium, { missBase: 0.00001 }),
    -1, new THREE.Vector3(0, DIMS.tableTopY, Z_AI));
  ai.pos.copy(ai.home);
  return ai;
}
function unGolpe(ai, ball, ctx) {
  ai.hitCooldown = 0;
  const r = ai.update(1 / 60, ball, ctx);
  const d = ai._disparo;
  return { r, v: d ? d.v.clone() : null, limpio: !!(d && d.target),
    errX: ai.errX, errY: ai.errY, lag: ai._tempoT,
    spin: d ? d.spin.clone() : null };
}
function corrida(estilo, spin, enabled) {
  AI_STYLE_TUNE.enabled = enabled;
  const ai = aiNuevo();
  ai.estiloCH1 = estilo;
  ai.reset();
  _sem = 777;
  return unGolpe(ai, bolaAlPaddle(spin), CTX());
}

console.log('\n— A · KILL-SWITCH VIVO (enabled 0 → legado byte a byte)');
{
  const spin = new THREE.Vector3(-14, 6, 0);
  const legado = corrida(null, spin, 0);
  const dormido = corrida(AI_STYLE_PROFILES.looper, spin, 0);
  chk(!!legado.v && legado.limpio && !!dormido.v && dormido.limpio &&
      legado.v.distanceToSquared(dormido.v) === 0 &&
      legado.errX === dormido.errX && legado.errY === dormido.errY &&
      legado.lag === 0 && dormido.lag === 0,
    'enabled=0: perfil inyectado y legado producen la MISMA decisión exacta');
  const vivo = corrida(AI_STYLE_PROFILES.looper, spin, 1);
  chk(!!vivo.v && vivo.limpio && vivo.lag === 0 &&
      (vivo.v.distanceToSquared(legado.v) > 0 ||
       vivo.spin.distanceToSquared(legado.spin) > 0 ||
       vivo.errX !== legado.errX),
    'enabled=1: el perfil SÍ cambia la decisión (capa viva)');
}

console.log('\n— B · CATÁLOGO AI_STYLE_PROFILES');
{
  const req = ['id', 'es', 'en', 'spinRead', 'tempoLag', 'netMargenAdd',
    'depth', 'spin', 't', 'tx', 'kinds'];
  for (const id of ['looper', 'chopper', 'allround', 'counter', 'arcade']) {
    const p = AI_STYLE_PROFILES[id];
    chk(!!p && req.every((k) => p[k] !== undefined) &&
        p.kinds.smash !== undefined && p.spinRead >= 0 && p.spinRead <= 1,
      `perfil ${id}: campos completos (spinRead ${p && p.spinRead})`);
  }
  chk(AI_STYLE_PROFILES.arcade.arcade === true, 'arcade marcado con flag arcade');
  chk(AI_STYLE_TUNE.enabled === 1 && AI_STYLE_TUNE.version === 1,
    'kill-switch VIVO en producción (enabled 1 · versión de la tabla)');
}

console.log('\n— C · MAPA M5a → CH1 (carrera/campeonatos/reto)');
{
  chk(AI_STYLE_CH1_MAPA.looper === 'looper' && AI_STYLE_CH1_MAPA.atacante === 'looper',
    'looper/atacante → LOOPER');
  chk(AI_STYLE_CH1_MAPA.chopero === 'chopper' && AI_STYLE_CH1_MAPA.defensivo === 'chopper',
    'chopero/defensivo → CHOPPER');
  chk(AI_STYLE_CH1_MAPA.bloqueador === 'counter' && AI_STYLE_CH1_MAPA.relampago === 'counter',
    'bloqueador/relámpago → COUNTER');
  chk(AI_STYLE_CH1_MAPA.allround === 'allround' && AI_STYLE_CH1_MAPA.nervioso === 'allround',
    'allround/nervioso → ALL-ROUND');
  chk(AI_STYLE_CH1_MAPA.clasico === null, 'clásico → null (legado)');
}

console.log('\n— D · ARCADE GATING (modos competitivos/estándar limpios)');
{
  chk(estiloCH1PermiteArcade('locura') === true,
    "campeonato 'locura' (reglas especiales): arcade NATIVO");
  chk(estiloCH1PermiteArcade('ranking') === false && estiloCH1PermiteArcade(null) === false,
    'partido estándar / sin campeonato: arcade DEGRADADO (bloqueado)');
  AI_STYLE_TUNE.enabled = 0;
  chk(estiloCH1PermiteArcade('locura') === false,
    'kill-switch 0: ni locura abre el arcade');
  AI_STYLE_TUNE.enabled = 1;
}

console.log('\n— E · MISREAD DE GIRO: determinista (hash exacto) y ACOTADO');
{
  const spin = new THREE.Vector3(-30, 22, 0);   // |ω| 37 ≥ spinIntenRef → inten 1
  const legado = corrida(null, spin, 0);
  const con1 = corrida(AI_STYLE_PROFILES.counter, spin, 1);
  const con2 = corrida(AI_STYLE_PROFILES.counter, spin, 1);
  const d1 = Math.abs(con1.errX - legado.errX);
  const d2 = Math.abs(con2.errX - legado.errX);
  const tope = AI_STYLE_TUNE.spinErrLado + AI_STYLE_TUNE.tempoMargen + 1e-9;
  // corrida no arma shocks → la contribución esperada es EXACTAMENTE
  // |h1| · fallo · spinErrLado con fallo = (1-0.72)·1 y _semPunto = 1
  const esperado = Math.abs(chRuido(1, 0x9e37)) * (1 - AI_STYLE_PROFILES.counter.spinRead) *
    AI_STYLE_TUNE.spinErrLado;
  chk(Math.abs(d1 - d2) < 1e-12 && Math.abs(d1 - esperado) < 1e-9,
    `determinista: Δ=${d1.toFixed(6)} m = |h1|·fallo·tope (hash, sin azar)`);
  chk(d1 <= tope, `acotado: ${d1.toFixed(4)} m ≤ ${tope.toFixed(3)} m`);
  const suave = corrida(AI_STYLE_PROFILES.chopper, new THREE.Vector3(1, 0, 0), 1);
  chk(Math.abs(suave.errX - legado.errX) < tope &&
      Math.abs(suave.errX - legado.errX) <=
        AI_STYLE_TUNE.spinErrLado * (1 - AI_STYLE_PROFILES.chopper.spinRead) *
        (1 / AI_STYLE_TUNE.spinIntenRef) + 1e-9,
    'spin débil: misread escala con la intensidad (≈0)');
}

console.log('\n— F · TEMPO LAG (cambio de ritmo / roce de cinta)');
{
  AI_STYLE_TUNE.enabled = 1;
  // shock por caída de velocidad (roce de cinta: vz ×0.35) — bola LEJOS:
  // jamás hay contacto y el detector manda
  const ai = aiNuevo();
  ai.estiloCH1 = AI_STYLE_PROFILES.looper;   // lag 0.04 s
  ai.reset();
  const b = bolaLejos();
  ai.hitCooldown = 0;
  ai.update(1 / 60, b, CTX());               // frame 1: arma _velHPrev
  b.vel.z *= 0.35;                            // el roce corta vz
  ai.hitCooldown = 0;
  ai.update(1 / 60, b, CTX());               // frame 2: shock
  chk(ai._tempoT > 0, `caída de ritmo arma el tempo lag (${ai._tempoT.toFixed(3)} s)`);
  chk(ai._tempoMargen === AI_STYLE_TUNE.tempoMargen,
    'margen de colocación extra armado (0.10 m)');
  // el reloj de predicción SE CONGELA mientras el lag vive
  const t0 = ai.predictTimer;
  ai.hitCooldown = 0;
  ai.update(1 / 60, b, CTX());
  chk(ai.predictTimer === t0,
    'lag activo: predictTimer congelado (reacción tardía y visible)');
  // flanco netTouched dispara SIN caída de velocidad (looper: lag 40 ms
  // > 1 frame — el lag de chopper, 15 ms, se consume EN el mismo frame:
  // comportamiento correcto, pero no observable con chk)
  const ai2 = aiNuevo();
  ai2.estiloCH1 = AI_STYLE_PROFILES.looper;
  ai2.reset();
  const b2 = bolaLejos();
  ai2.hitCooldown = 0;
  ai2.update(1 / 60, b2, CTX());
  const ctxN = CTX();
  ctxN.netTouched = true;
  ai2.hitCooldown = 0;
  ai2.update(1 / 60, b2, ctxN);
  chk(ai2._tempoT > 0, "flanco ctx.netTouched (evento 'net') arma el lag");
  // y el legado NUNCA se congela
  AI_STYLE_TUNE.enabled = 0;
  const ai3 = aiNuevo();
  ai3.reset();
  ai3.hitCooldown = 0;
  ai3.update(1 / 60, bolaLejos(), CTX());
  ai3.hitCooldown = 0;
  ai3.update(1 / 60, bolaLejos(), CTX());
  chk(ai3._tempoT === 0, 'legado: sin lag (capa dormida)');
  AI_STYLE_TUNE.enabled = 1;
}

console.log('\n— G · MARGEN DE RED DEL SOLVER (byte-exacto sin argumento)');
{
  // escenario donde el despeje LIGA (bola baja → tiro tenso): el margen
  // del perfil cambia el lift que el solver legal aplica
  const from = new THREE.Vector3(0, 0.55, DIMS.tableCenterZ - 1.25);
  const target = new THREE.Vector3(0, DIMS.tableTopY + DIMS.ballRadius,
    DIMS.tableCenterZ + DIMS.tableHalfLength * 0.9);
  const spin = new THREE.Vector3();
  const legado = computeShotVelocityReal(from, target, 0.45, 8, spin);
  const cero = computeShotVelocityReal(from, target, 0.45, 8, spin, 0);
  chk(legado.distanceToSquared(cero) === 0,
    'margenExtra 0 / ausente → salida EXACTA (goldens intactos)');
  const chop = computeShotVelocityReal(from, target, 0.45, 8, spin, 0.06);
  const loop = computeShotVelocityReal(from, target, 0.45, 8, spin, -0.02);
  chk(chop.distanceToSquared(legado) > 0 && loop.distanceToSquared(legado) > 0 &&
      chop.y > legado.y && loop.y < chop.y,
    `despeje por perfil: vy legado ${legado.y.toFixed(3)} · chopper +0.06 → ${chop.y.toFixed(3)} · looper −0.02 → ${loop.y.toFixed(3)}`);
  const clamped = computeShotVelocityReal(from, target, 0.45, 8, spin, 5.0);
  const borde = computeShotVelocityReal(from, target, 0.45, 8, spin, 0.08);
  chk(clamped.distanceToSquared(borde) === 0,
    'margenExtra ACOTADO a [-0.04, +0.08] m (5 m → 0.08)');
}

console.log('\n— H · COSTE (2000 frames con perfil · montura estable)');
{
  AI_STYLE_TUNE.enabled = 1;
  if (globalThis.gc) globalThis.gc();
  const m0 = process.memoryUsage().heapUsed;
  const ai = aiNuevo();
  ai.estiloCH1 = AI_STYLE_PROFILES.allround;
  ai.reset();
  const b = bolaAlPaddle(new THREE.Vector3(-20, 10, 0));
  const ctx = CTX();
  for (let i = 0; i < 2000; i++) {
    ai.hitCooldown = 0;
    b.vel.z = -6.5 - (i % 5) * 0.1;        // ritmo vivo (shocks periódicos)
    ai.update(1 / 60, b, ctx);
    b.pos.set(0, DIMS.tableTopY + 0.10, Z_AI);   // la devolución repondría la bola
    b.vel.set(0.3, 0.2, -6.5);
    b.spin.set(-20, 10, 0);
  }
  if (globalThis.gc) globalThis.gc();
  const crece = (process.memoryUsage().heapUsed - m0) / 1048576;
  chk(crece < 4, `crecimiento de montura ${crece.toFixed(2)} MB < 4 MB (sin fugas)`);
}

console.log(`\n═══ RESULTADO PROBE CH1: ${ok} OK · ${fails} FALLOS ═══`);
process.exit(fails ? 1 : 0);
