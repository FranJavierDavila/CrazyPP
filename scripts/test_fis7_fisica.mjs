#!/usr/bin/env node
/* CRAZY PING PONG · ARNÉS FIS7 (fase 317) · PATADA DE CINTA EN EL ROCE POR
 * ENCIMA — completa la propuesta 3·2 del cierre FEEL1 que r-FEEL2-B (fase
 * 314) cubrió en la TELA (yC < netTopY). La bola que BESA la BANDA
 * (yC ∈ [netTopY, netTopY+r], cruce limpio con roce) apoya su BASE sobre el
 * tape — misma geometría que el bote en mesa (contacto abajo) — y la rama
 * seguía ESCALANDO el giro sin devolver Δv tangencial. La ecuación es LA
 * MISMA de la casa (doctrina FIS1 · bounceOnTable): slip ux = vx + r·ωz ·
 * uz = vz − r·ωx con el giro ENTRANTE al contacto, impulso de cascarón
 * (m_eff = 2/5·m) con TOPE DE COULOMB cintaGrazeMu·Jn — Jn = el impulso
 * normal que la rama YA aplicó (vyPre − |vy| post, exacto con y sin red
 * blanda) — acoplo Δωx = −(3/2r)·Δvz · Δωz = +(3/2r)·Δvx y tope
 * slip/(1+cascaronAcoplo): el freno jamás invierte el deslizamiento.
 *  · topspin que besa la banda SALE PROPULSADO (pasa rozada)
 *  · backspin se AHOGA (muere en la red)
 *  · roce casi horizontal apenas patan (el presupuesto es el impulso
 *    normal real — Jn entra entero en el tope de Coulomb)
 * Determinista (cero aleatoriedad). El sello y los goldens NO se tocan
 * (patrón §180: el comportamiento nuevo queda amarrado por ESTE arnés por
 * separado; con cintaGrazeMu = 0 el módulo es byte a byte el legado).
 * Uso: node --no-warnings scripts/test_fis7_fisica.mjs
 */
import * as THREE from 'three';
import { initPhysicsEngine, stepPhysics, FEEL2_TUNE, RESP_TUNE,
         BOTE_TUNE } from '../src/game/modules/physics_engine.js';
import { DIMS, SERVE_TUNE } from '../src/game/core/c02_cfg_escena.js';

initPhysicsEngine({ DIMS, SERVE_TUNE, T: THREE });

let okN = 0, koN = 0;
function chk(cond, nombre, detalle = '') {
  if (cond) { okN++; console.log('  ✓ ' + nombre + (detalle ? ' · ' + detalle : '')); }
  else { koN++; console.log('  ✗ FALLO ' + nombre + (detalle ? ' · ' + detalle : '')); }
}
const v = (x, y, z) => new THREE.Vector3(x, y, z);

/* --- tiro determinista que CRUZA el plano de red por la BANDA (roce de
 * cinta por encima, la bola PASA): nace 3 mm antes del plano con vz=2.0
 * (cruza en el primer subpaso, f≈0.72) y la Y calibrada para que el cruce
 * interpolado caiga en el centro de la banda [netTopY, netTopY+r].
 * `mu` 0/0.25 conmuta el kill-switch; `softNet` fuerza la red blanda.
 * El tiro GEMELO `ignoreNet` mide el estado EXACTO de pre-colisión (el
 * vuelo de un subpaso es idéntico: gravedad + aero + Magnus no ven la red).
 * --- */
function casoRoce(spinX, spinZ, vy, mu, softNet) {
  const prevMu = FEEL2_TUNE.cintaGrazeMu, prevSoft = DIMS.softNet;
  FEEL2_TUNE.cintaGrazeMu = mu;
  DIMS.softNet = softNet;
  const nz = DIMS.tableCenterZ;
  const dt = 1 / 480;
  const yIni = DIMS.netTopY + 0.0098;            // banda: centro ≈ netTopY + 10 mm
  const ball = {
    pos: v(0.05, yIni, nz - 0.003), vel: v(0, vy, 2.0),   // vx = 0: el slip X
    spin: v(spinX, 0, spinZ), __netCdT: 0, ignoreNet: false,   // sólo entra en el caso lateral
  };
  const events = [];
  stepPhysics(dt, ball, [], events, null);       // UN subpaso: medir POST-roce
  DIMS.softNet = prevSoft;
  FEEL2_TUNE.cintaGrazeMu = prevMu;
  const net = events.filter((e) => e.type === 'net');
  return { ball, net };
}

function casoVuelo(spinX, spinZ, vy) {           // gemelo SIN red: pre-colisión
  const nz = DIMS.tableCenterZ;
  const ball = {
    pos: v(0.05, DIMS.netTopY + 0.0098, nz - 0.003), vel: v(0, vy, 2.0),
    spin: v(spinX, 0, spinZ), __netCdT: 0, ignoreNet: true,
  };
  stepPhysics(1 / 480, ball, [], [], null);
  return ball;
}

console.log('— B2 · PATADA DE CINTA EN EL ROCE POR ENCIMA (collideNet vía stepPhysics) —');
const MU = FEEL2_TUNE.cintaGrazeMu;
const r = DIMS.ballRadius;

const vuelo = casoVuelo(120, 0, -1.5);           // estado EXACTO de pre-colisión
const vzPre = vuelo.vel.z, vyPre = vuelo.vel.y, wxPre = vuelo.spin.x;
const off = casoRoce(120, 0, -1.5, 0, 0);        // kill-switch: legado puro
chk(off.net.length === 1 && off.net[0].isTape === false,
    'B2 · roce por ENCIMA limpio (1 evento, isTape=false — la rama de la banda)');
chk(off.ball.vel.z > 0, 'B2 · la bola PASA (vz mantiene signo — distinto de la tela, que invierte)',
    'vz_post = ' + off.ball.vel.z.toFixed(3));
chk(Math.abs(off.ball.vel.z - vzPre * RESP_TUNE.netCuerpoVelZ) < 1e-12 &&
    Math.abs(off.ball.vel.y - vyPre * RESP_TUNE.netCuerpoVelY) < 1e-12 &&
    Math.abs(off.ball.spin.x - wxPre * RESP_TUNE.netCuerpoSpin) < 1e-9,
    'B2 · KILL-SWITCH cintaGrazeMu = 0 → byte a byte el legado (vz/vy/spin exactos)');

const on = casoRoce(120, 0, -1.5, MU, 0);        // loop que besa la banda
const vzOff = off.ball.vel.z;
const slipZ = vzOff - r * wxPre;                 // slip de la casa con giro ENTRANTE
const dvm = Math.abs(slipZ) * BOTE_TUNE.cascaronInercia * MU;
const jN = Math.abs(vyPre) - Math.abs(off.ball.vel.y);
const cap = Math.min(MU * jN, Math.hypot(0, slipZ) / (1 + BOTE_TUNE.cascaronAcoplo));
const kickEsp = Math.min(dvm, cap);              // Coulomb manda
chk(on.ball.vel.z - vzOff > 0.1,
    'B2 · topspin PROPULSA (pasa rozada, la fricción empuja adelante)',
    'Δvz = +' + (on.ball.vel.z - vzOff).toFixed(4) + ' m/s (esperado +' +
    kickEsp.toFixed(4) + ')');
chk(Math.abs(on.ball.vel.z - vzOff - kickEsp) < 1e-9,
    'B2 · la patada es EXACTA (−slip·cascarón·μ con tope μ·Jn)');
chk(Math.abs(on.ball.vel.y - off.ball.vel.y) < 1e-12 &&
    Math.abs(on.ball.vel.x - off.ball.vel.x) < 1e-12,
    'B2 · X/Y intactos por la patada (el slip lateral es 0 en este tiro)');
const kf = BOTE_TUNE.cascaronAcoplo / r;
chk(Math.abs(on.ball.spin.x - off.ball.spin.x - (-kf * kickEsp)) < 1e-6,
    'B2 · acoplo Δω de cascarón (Δωx = −3/2r·Δvz — la cinta come giro)',
    'ωx ' + wxPre.toFixed(0) + ' → ' + on.ball.spin.x.toFixed(1));

const back = casoRoce(-120, 0, -1.5, MU, 0);     // cortada que besa la banda
const vueloBack = casoVuelo(-120, 0, -1.5);      // su vuelo: Magnus con ωx<0 cambia vyPre
const offBack = casoRoce(-120, 0, -1.5, 0, 0);   // su gemelo legado: su JN propio
const wxBack = vueloBack.spin.x;                 // giro ENTRANTE exacto (con decaimiento)
chk(back.ball.vel.z - vzOff < -0.1,
    'B2 · backspin AHOGA (cae del lado del que golpea)',
    'Δvz = ' + (back.ball.vel.z - vzOff).toFixed(4) + ' m/s');
const dvmBack = Math.abs(offBack.ball.vel.z - r * wxBack) * BOTE_TUNE.cascaronInercia * MU;
const jNBack = Math.abs(vueloBack.vel.y) - Math.abs(offBack.ball.vel.y);
const kickBack = Math.min(dvmBack, MU * jNBack);
chk(Math.abs(back.ball.vel.z - offBack.ball.vel.z + kickBack) < 1e-9,
    'B2 · la cortada también es EXACTA (misma ecuación, signo opuesto)');

/* tope de Coulomb REAL: vy flojo → Jn pequeño → la patada queda ACOTADA */
const vueloCap = casoVuelo(120, 0, -0.25);
const offCap = casoRoce(120, 0, -0.25, 0, 0);
const onCap = casoRoce(120, 0, -0.25, MU, 0);
const jNCap = Math.abs(vueloCap.vel.y) - Math.abs(offCap.ball.vel.y);
const capKick = Math.min(MU * jNCap,
  Math.abs(offCap.ball.vel.z - r * vueloCap.spin.x) / (1 + BOTE_TUNE.cascaronAcoplo));
chk(Math.abs(onCap.ball.vel.z - offCap.ball.vel.z - capKick) < 1e-9 &&
    capKick < 0.06,
    'B2 · tope de Coulomb: roce flojo (|vy| chico) → patada ACOTADA al presupuesto',
    'kick = ' + (onCap.ball.vel.z - offCap.ball.vel.z).toFixed(4) +
    ' = μ·Jn (' + (MU * jNCap).toFixed(4) + ')');

/* lateral: slip X con spin.z → la fricción desvía y acopla Δωz, con el
 * tope de Coulomb VECTORIAL (un solo s escala ambos componentes) */
const vueloLat = casoVuelo(0, 60, -1.5);
const offLat = casoRoce(0, 60, -1.5, 0, 0);
const onLat = casoRoce(0, 60, -1.5, MU, 0);
const wzLat = vueloLat.spin.z;                   // su giro ENTRANTE exacto (eje z, con decaimiento)
const slipXL = vueloLat.vel.x + r * wzLat;       // vx no lo toca la rama · giro ENTRANTE
const slipZL = offLat.ball.vel.z;                // spin.x = 0 en este tiro
const dvxFull = -slipXL * BOTE_TUNE.cascaronInercia * MU;
const dvzFull = -slipZL * BOTE_TUNE.cascaronInercia * MU;
const jNL = Math.abs(vueloLat.vel.y) - Math.abs(offLat.ball.vel.y);
const capL = Math.min(MU * jNL,
  Math.hypot(slipXL, slipZL) / (1 + BOTE_TUNE.cascaronAcoplo));
const sL = Math.min(1, capL / Math.hypot(dvxFull, dvzFull));
chk(Math.abs(onLat.ball.vel.x - offLat.ball.vel.x - dvxFull * sL) < 1e-9 &&
    Math.abs(onLat.ball.vel.z - offLat.ball.vel.z - dvzFull * sL) < 1e-9,
    'B2 · spin LATERAL desvía (slip X en la misma ecuación, tope vectorial)',
    'Δvx = ' + (onLat.ball.vel.x - offLat.ball.vel.x).toFixed(4));
chk(Math.abs(onLat.ball.spin.z - offLat.ball.spin.z - kf * dvxFull * sL) < 1e-6,
    'B2 · acoplo lateral Δωz = +3/2r·Δvx');

/* el slip lateral de los tiros Z (vx = 0 · spin.z = 0) es EXACTAMENTE 0 */
chk(Math.abs(on.ball.vel.x) < 1e-12,
    'B2 · vx = 0 en los tiros Z: el slip lateral no contamina la patada');

/* red blanda: la cesión entra EN EL PRESUPUESTO (Jn real, no aproximado) */
const offB = casoRoce(120, 0, -1.5, 0, 0.5);
const onB = casoRoce(120, 0, -1.5, MU, 0.5);
const jNB = Math.abs(vyPre) - Math.abs(offB.ball.vel.y);   // cesión soft incluida
chk(Math.abs(onB.ball.vel.z - offB.ball.vel.z -
    Math.min(Math.abs(offB.ball.vel.z - r * wxPre) * BOTE_TUNE.cascaronInercia * MU,
             MU * jNB)) < 1e-9 && jNB > jN * 0.9,
    'B2 · red blanda: el presupuesto Jn usa el impulso REAL de la cesión',
    'kick = ' + (onB.ball.vel.z - offB.ball.vel.z).toFixed(4) +
    ' · Jn soft = ' + jNB.toFixed(3) + ' vs seco ' + jN.toFixed(3));

/* monotonia: más topspin → más patada (régimen no acotado) */
const on40 = casoRoce(40, 0, -1.5, MU, 0);
const on120 = on;
chk((on40.ball.vel.z - vzOff) > 0 &&
    (on120.ball.vel.z - vzOff) > (on40.ball.vel.z - vzOff),
    'B2 · monotona: ω 40 patea menos que ω 120',
    'Δ40 = +' + (on40.ball.vel.z - vzOff).toFixed(4) +
    ' < Δ120 = +' + (on120.ball.vel.z - vzOff).toFixed(4));

console.log('—');
console.log('ARNÉS FIS7 FÍSICA: ' + okN + ' OK · ' + koN + ' FALLO(S)');
process.exit(koN ? 1 : 0);
