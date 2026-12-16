#!/usr/bin/env node
/**
 * test_son15.mjs — SON15 · fase 304 · EL SONIDO DE LA PALA DEL JUGADOR Y
 * DE LOS SAQUES (física REAL headless: physics_engine + DIMS/SERVE_TUNE
 * reales de c02 por parsing — c02/c00 arrancan WebGL y se cuelgan):
 * 1) el golpe vivo del rally del jugador (speed ≥ restEventMin) emite el
 *    evento con sfx=true → SUENA aunque el roce previo del mismo swing lo
 *    marque soft (el ruleBlocked ya no muda el sonido),
 * 2) los roces/micro-contactos (< restEventMin) salen sfx=false → mudos,
 * 3) el despegue del apoyo (EL LANZAMIENTO del toss) sale sfx=false → al
 *    lanzar la bola al aire NO suena NADA,
 * 4) el golpe real del saque (serveFlight) con impacto vivo lleva sfx=true.
 * El sonido de c12 (processEvents → audio.paddle) suena con
 * e.sfx===true || (e.sfx===undefined && !e.soft).
 */
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';

const RAIZ = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
globalThis.window = globalThis;
globalThis.addEventListener = () => {};
globalThis.removeEventListener = () => {};
const LS = new Map();
globalThis.localStorage = {
  getItem: (k) => (LS.has(k) ? LS.get(k) : null),
  setItem: (k, v) => LS.set(k, String(v)),
};
globalThis.document = { addEventListener: () => {}, hidden: false };

const extraer = (src, nombre) => {
  const m = new RegExp('export const ' + nombre + ' = \\{').exec(src);
  let prof = 0;
  let j = m.index + m[0].length - 1;
  for (; j < src.length; j++) {
    if (src[j] === '{') prof++;
    else if (src[j] === '}') { prof--; if (prof === 0) break; }
  }
  const literal = src.slice(m.index + m[0].length, j);
  return new Function('return ({' + literal + '});')();
};
const srcC02 = fs.readFileSync(
  path.join(RAIZ, 'src/game/core/c02_cfg_escena.js'), 'utf8');
const DIMS = extraer(srcC02, 'DIMS');
const SERVE_TUNE = extraer(srcC02, 'SERVE_TUNE');

const { createPaddleSim, setPaddleBasis, updatePaddleSim, stepPhysics,
  initPhysicsEngine } = await import(
  '../src/game/modules/physics_engine.js');
initPhysicsEngine({ DIMS, SERVE_TUNE, T: (k) => k });

const THREE = await import('three');
const V3 = THREE.Vector3;
const DT = 1 / 120;
let now = 0;
const mkBall = (px, py, pz, vx, vy, vz) => ({
  pos: new V3(px, py, pz), vel: new V3(vx, vy, vz), spin: new V3(),
});

let okN = 0, fallos = 0;
const ok = (cond, msg) => {
  console.log((cond ? '  ✓ ' : '  ✗ FALLO · ') + msg);
  cond ? okN++ : fallos++;
};
const evsPaddle = (evs) => evs.filter((e) => e.type === 'paddle');

console.log('DIMS clave: bladeRadius=' + DIMS.bladeRadius +
  ' · restEventMin=' + SERVE_TUNE.restEventMin +
  ' · paddleHitCooldown=' + DIMS.paddleHitCooldown);

console.log('\nA · GOLPE VIVO DEL RALLY DEL JUGADOR:');
{
  const pad = createPaddleSim('player', 0);
  pad.active = true;
  const q = new THREE.Quaternion();
  setPaddleBasis(pad, q);
  const ball = mkBall(0, 1.0, 1.4, 0, 0, 4);
  const evs = [];
  for (let f = 0; f < 40; f++) {
    updatePaddleSim(pad, new V3(0, 1.0, 2.0 - f * 0.012), q, now, DT);
    now += DT;
    stepPhysics(DT, ball, [pad], evs, null);
  }
  const vivos = evsPaddle(evs).filter((e) => (e.speed ?? 0) >=
    SERVE_TUNE.restEventMin);
  const roces = evsPaddle(evs).filter((e) => (e.speed ?? 0) <
    SERVE_TUNE.restEventMin);
  ok(vivos.length >= 1 && vivos.every((e) => e.sfx === true),
    'el golpe vivo (' + vivos.map((e) => e.speed.toFixed(2)).join('/') +
    ' m/s) lleva sfx=true → SUENA aunque el árbitro lo marque soft');
  ok(roces.every((e) => e.sfx === false),
    'los roces (' + roces.map((e) => e.speed.toFixed(2)).join('/') +
    ' m/s) quedan sfx=false → mudos');
}

console.log('\nC · EL DESPEGUE DEL APOYO (EL LANZAMIENTO DEL TOSS):');
{
  const pad = createPaddleSim('player', 0);
  pad.active = true;
  pad.serveFlight = true;   // c12 pone servingToss durante el saque (29115)
  const qUp = new THREE.Quaternion().setFromAxisAngle(new V3(1, 0, 0),
    -Math.PI / 2);
  setPaddleBasis(pad, qUp);
  const hT = 0.006;
  const ball = mkBall(0, 1.0 + hT + DIMS.ballRadius + 0.002, 1.9, 0, 0, 0);
  const evs = [];
  for (let f = 0; f < 30; f++) {
    updatePaddleSim(pad, new V3(0, 1.0, 1.9), qUp, now, DT);
    now += DT;
    stepPhysics(DT, ball, [pad], evs, null);
  }
  // el toss: la pala sube con intención (la bola cabalga la cara y despega)
  for (let f = 0; f < 45; f++) {
    updatePaddleSim(pad, new V3(0, 1.0 + f * 0.02, 1.9), qUp, now, DT);
    now += DT;
    stepPhysics(DT, ball, [pad], evs, null);
  }
  const despegues = evsPaddle(evs);
  ok(despegues.length >= 1,
    'el despegue emite ' + despegues.length + ' evento(s) para el árbitro/red');
  ok(despegues.every((e) => e.sfx === false),
    'TODOS llevan sfx=false → al lanzar la bola al aire NO suena NADA');
}

console.log('\nD · GOLPE REAL DEL SAQUE (serveFlight, tras el toss):');
{
  const pad = createPaddleSim('player', 0);
  pad.active = true;
  pad.serveFlight = true;
  const qUp = new THREE.Quaternion().setFromAxisAngle(new V3(1, 0, 0),
    -Math.PI / 2);
  setPaddleBasis(pad, qUp);
  const hT = 0.006;
  const ball = mkBall(0, 1.0 + hT + DIMS.ballRadius + 0.002, 1.9, 0, 0, 0);
  const evs = [];
  for (let f = 0; f < 30; f++) {
    updatePaddleSim(pad, new V3(0, 1.0, 1.9), qUp, now, DT);
    now += DT;
    stepPhysics(DT, ball, [pad], evs, null);
  }
  for (let f = 0; f < 12; f++) {   // el despegue (toss)
    updatePaddleSim(pad, new V3(0, 1.0 + f * 0.02, 1.9), qUp, now, DT);
    now += DT;
    stepPhysics(DT, ball, [pad], evs, null);
  }
  // el golpe real del saque: la pala ACCELA (3-8 m/s reales) y golpea la
  // bola que cae — la velocidad relativa normal del impacto va a 2+ m/s
  const qGolpe = new THREE.Quaternion().setFromAxisAngle(new V3(1, 0, 0), 0.25);
  setPaddleBasis(pad, qGolpe);
  ball.vel.set(0, -2.4, 0.02);
  ball.pos.set(0, 1.35, 1.9);
  for (let f = 0; f < 25; f++) {
    updatePaddleSim(pad, new V3(0, 1.5 + f * 0.05, 1.9), qGolpe, now, DT);
    now += DT;
    stepPhysics(DT, ball, [pad], evs, null);
  }
  const golpeFase = evsPaddle(evs).slice(-5);
  ok(golpeFase.length >= 1,
    'el vuelo del saque emite eventos (' + golpeFase.length + ')');
  ok(golpeFase.filter((e) => (e.speed ?? 0) >= 1.5)
      .every((e) => e.sfx === true),
    'el toque real del saque (≥1.5 m/s) lleva sfx=true → suena');
  ok(golpeFase.filter((e) => (e.speed ?? 0) < 1.5)
      .every((e) => e.sfx === false),
    'el acompañamiento del despegue (<1.5 m/s) queda sfx=false → mudo');
}

console.log('\nRESULTADO: ' + okN + ' OK · ' + fallos + ' FALLOS');
process.exit(fallos ? 1 : 0);
