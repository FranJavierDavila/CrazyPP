#!/usr/bin/env node
/* CRAZY PING PONG · ARNÉS r-FEEL2 (fase 314) · LAS DOS MEJORAS FÍSICAS DEL
 * CIERRE FEEL1, SOBRE LA FUENTE REAL (src/game/modules/physics_engine.js):
 *  · A · GOMA «MATADORA» DE BACKSPIN: restitución por giro entrante —
 *    premia SOLO el backspin (superficie del contacto contra la llegada),
 *    monotona hasta saturar en matSpinRef; el topspin y el sidespin puro
 *    NO cambian nada; FIS off y kill-switch matSpinGain = 0 byte a byte.
 *  · B · PATADA DE CINTA CON SPIN: el giro que sobrevive al roce devuelve
 *    Δv_z (topspin sigue adelante y pasa; backspin se frena), acotado a
 *    matKickMax; con matKickZ = 0 byte a byte; X/Y intactos por la patada.
 * Determinista (cero aleatoriedad): mismas posiciones y velocidades, una
 * sola llamada por caso. El sello y el golden NO se tocan: con kill-switch
 * en 0 el módulo es byte a byte el legado (los 4 goldens quedan intactos,
 * verificado aparte). Uso: node --no-warnings scripts/test_feel2_fisica.mjs
 */
import * as THREE from 'three';
import { initPhysicsEngine, collidePaddleSweep, tmpPrev, FEEL2_TUNE,
         RESP_TUNE } from '../src/game/modules/physics_engine.js';
import { DIMS, SERVE_TUNE } from '../src/game/core/c02_cfg_escena.js';

initPhysicsEngine({ DIMS, SERVE_TUNE, T: THREE });

let okN = 0, koN = 0;
function chk(cond, nombre, detalle = '') {
  if (cond) { okN++; console.log('  ✓ ' + nombre + (detalle ? ' · ' + detalle : '')); }
  else { koN++; console.log('  ✗ FALLO ' + nombre + (detalle ? ' · ' + detalle : '')); }
}
const v = (x, y, z) => new THREE.Vector3(x, y, z);

/* --- pala estática legado (IA, sin calibrar): hoja centrada en
 * (0, DIMS.bladeCenterUp, 0), cara +Z. Bola que cae hacia la cara por -Z
 * con componente tangencial +Y. La convención: N = +Z, T = +Y ⇒
 * eje kick N × T = −X ⇒ backspin = spin.x NEGATIVO. --- */
function casoPala(spinVec, velTang) {
  const bcU = DIMS.bladeCenterUp;
  const pad = {
    pos: v(0, 0, 0), prev: v(0, 0, 0),
    normal: v(0, 0, 1), prevNormal: v(0, 0, 1),
    right: v(1, 0, 0), prevRight: v(1, 0, 0),
    up: v(0, 1, 0), prevUp: v(0, 1, 0),
    vel: v(0, 0, 0), omega: v(0, 0, 0), who: 'ia',
    glitchT: 0, serveFlight: false,
  };
  const ball = {
    pos: v(0, bcU, 0.012), vel: v(0, velTang, -3.0),
    spin: spinVec.clone(), __netCdT: 0,
  };
  tmpPrev.set(0, bcU, 0.22);          // el segmento [prev → pos] cruza la cara
  const events = [];
  const hit = collidePaddleSweep(ball, pad, 0, 1, events, 0);
  return { hit, vz: ball.vel.z, spinPost: ball.spin.clone(), events };
}

console.log('— A · GOMA «MATADORA» DE BACKSPIN (restitución por giro entrante) —');
const GAIN0 = FEEL2_TUNE.matSpinGain;
FEEL2_TUNE.matSpinGain = 0;                       // kill-switch → legado
const a0 = casoPala(v(0, 0, 0), 1.2);
chk(a0.hit, 'A · el contacto legado ocurre (pala estática, bola cruzando)');
chk(a0.vz > 1.5, 'A · la bola sale de la cara (restitución legado)',
    'vz = ' + a0.vz.toFixed(3));
const legado = a0.vz;
const w80 = 80, w40 = 40;
const aTop = casoPala(v(w80, 0, 0), 1.2);        // topspin (spin.x > 0)
chk(Math.abs(aTop.vz - legado) < 1e-12,
    'A · topspin entrante NO castiga (byte a byte con el legado)');
const aSide = casoPala(v(0, 0, w80), 1.2);       // sidespin puro (eje N)
chk(Math.abs(aSide.vz - legado) < 1e-12,
    'A · sidespin puro NO patea (eje kick = N × T ⇒ ω_kick = 0)');
FEEL2_TUNE.matSpinGain = GAIN0;                   // vivo de nuevo
const aBack80 = casoPala(v(-w80, 0, 0), 1.2);    // backspin pleno
const aBack40 = casoPala(v(-w40, 0, 0), 1.2);    // backspin medio
const d80 = aBack80.vz - legado, d40 = aBack40.vz - legado;
chk(d80 > 0.05, 'A · backspin pleno LANZA (e sube ≈ matSpinGain)',
    'Δvz = +' + d80.toFixed(3) + ' m/s (esperado ≈ +' +
    (GAIN0 * 3.0).toFixed(2) + ')');
chk(d40 > 0 && d40 < d80,
    'A · monotona y saturante (ω 40 → mitad del efecto de ω 80)',
    'Δ40 = +' + d40.toFixed(3) + ' < Δ80 = +' + d80.toFixed(3));
chk(Math.abs(d80 - GAIN0 * 3.0) < 1e-6,
    'A · la ganancia es EXACTAMENTE matSpinGain a matSpinRef (e·impacto)');
FEEL2_TUNE.matSpinGain = 0;
const aOff = casoPala(v(-w80, 0, 0), 1.2);
chk(Math.abs(aOff.vz - legado) < 1e-12,
    'A · KILL-SWITCH vivo: matSpinGain = 0 → byte a byte el legado');
FEEL2_TUNE.matSpinGain = GAIN0;

console.log('— B · PATADA DE CINTA CON SPIN (collideNet vía stepPhysics) —');
const { stepPhysics } = await import('../src/game/modules/physics_engine.js');
function casoCinta(spinX, kickZ) {
  const prev = FEEL2_TUNE.matKickZ;
  FEEL2_TUNE.matKickZ = kickZ;
  const nz = DIMS.tableCenterZ;
  const yC = DIMS.netTopY - 0.015;               // banda de la cinta
  const ball = {
    pos: v(0.05, yC, nz - 0.003), vel: v(0.4, 0.5, 2.0),
    spin: v(spinX, 0, 0), __netCdT: 0, ignoreNet: false,
  };
  const events = [];
  stepPhysics(1 / 480, ball, [], events, null);  // UN subpaso: medir POST-cinta
  FEEL2_TUNE.matKickZ = prev;
  const net = events.filter((e) => e.type === 'net');
  return { ball, net };
}
const b0 = casoCinta(0, 0);                      // legado: sin patada, sin giro
chk(b0.net.length === 1 && b0.net[0].isTape === true,
    'B · roce de cinta limpio (1 evento isTape)', 'vz_post = ' + b0.ball.vel.z.toFixed(3));
chk(b0.ball.vel.z < 0, 'B · la cinta devuelve la bola (rebote Z legado)');
const legCinta = b0.ball.vel.z;
// esperado exacto con DIMS base (softNet = 0 ⇒ soft = 0): spin sobrevive
// ×netCintaSpin sin factor; el caso CON red blanda va como prueba aparte
const kickEsp = Math.min(FEEL2_TUNE.matKickMax,
  0.6 * 60 * RESP_TUNE.netCintaSpin * DIMS.ballRadius);
const bTop = casoCinta(60, 0.6);                 // topspin vivo
const bTopOff = casoCinta(60, 0);                // mismo giro, patada muerta
chk(Math.abs(bTop.ball.vel.z - bTopOff.ball.vel.z - kickEsp) < 1e-3,
    'B · topspin + cinta: patada EXACTA (+k·ω_x·r acotado)',
    'Δvz = +' + (bTop.ball.vel.z - bTopOff.ball.vel.z).toFixed(4) +
    ' (esperado +' + kickEsp.toFixed(4) + ')');
chk(Math.abs(bTop.ball.vel.x - bTopOff.ball.vel.x) < 1e-12 &&
    Math.abs(bTop.ball.vel.y - bTopOff.ball.vel.y) < 1e-12,
    'B · X/Y intactos por la patada (sólo Δv_z, mismo giro)');
const bBack = casoCinta(-60, 0.6);               // backspin vivo
const bBackOff = casoCinta(-60, 0);
chk(Math.abs(bBack.ball.vel.z - bBackOff.ball.vel.z + kickEsp) < 1e-3,
    'B · backspin + cinta: la bola se queda (cae del lado del que golpeó)',
    'Δvz = ' + (bBack.ball.vel.z - bBackOff.ball.vel.z).toFixed(4));
chk(Math.abs((bTop.ball.vel.z - bTopOff.ball.vel.z) +
             (bBack.ball.vel.z - bBackOff.ball.vel.z)) < 1e-9,
    'B · la patada es SIMÉTRICA en el signo del giro (top/back opuestos)');
const bCap = casoCinta(400, 0.6);                // giro enorme → techo
const bCapOff = casoCinta(400, 0);
chk(Math.abs(bCap.ball.vel.z - bCapOff.ball.vel.z - 0.30) < 1e-3,
    'B · la patada respeta matKickMax (0,30 m/s) con giro extremo');
const bSoft = casoCinta(60, 0.0);
chk(bSoft.net.length === 1 &&
    Math.abs(bSoft.net[0].flexImpulse - b0.net[0].flexImpulse) < 1e-12,
    'B · RED BLANDA intacta: flexImpulse idéntico sin patada');
const softNet0 = DIMS.softNet;                   // con red blanda la patada
DIMS.softNet = 0.5;                              // se amortigua con la cesión
const bBlanda = casoCinta(60, 0.6);
const bBlandaOff = casoCinta(60, 0);             // MISMA cesión, patada muerta
DIMS.softNet = softNet0;
const kickBlanda = Math.min(FEEL2_TUNE.matKickMax,
  0.6 * 60 * RESP_TUNE.netCintaSpin * (1 - 0.15 * Math.min(1, 2.0 * 0.35)) *
  DIMS.ballRadius);
chk(Math.abs(bBlanda.ball.vel.z - bBlandaOff.ball.vel.z - kickBlanda) < 1e-3,
    'B · red blanda: la patada lleva el MISMO factor (1−0.15·soft)',
    'Δvz = +' + (bBlanda.ball.vel.z - bBlandaOff.ball.vel.z).toFixed(4) +
    ' (esperado +' + kickBlanda.toFixed(4) + ')');

console.log('—');
console.log('ARNÉS FEEL2 FÍSICA: ' + okN + ' OK · ' + koN + ' FALLO(S)');
process.exit(koN ? 1 : 0);
