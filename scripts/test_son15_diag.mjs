#!/usr/bin/env node
/**
 * test_son15_diag.mjs — SON15 · DIAGNÓSTICO del sonido de la pala del
 * jugador con la FÍSICA REAL (physics_engine + DIMS/SERVE_TUNE reales
 * extraídos de c02 por parsing): reproduce la secuencia del saque
 * (apoyo → toss → golpe real) y un golpe de rally, y DUMPEA cada evento
 * 'paddle' (who · soft · speed · cooldown). El sonido de c12
 * (processEvents → audio.paddle) solo suena con !e.soft — este arnés
 * dice EXACTAMENTE qué eventos llegan mudos.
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

// DIMS/SERVE_TUNE REALES de c02 (bloques de literales, evaluados sin
// cargar la escena — c02/c00 arrancan WebGL y en headless se cuelgan)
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
const dump = (etiqueta, events, pad) => {
  console.log('\n· ' + etiqueta);
  const evs = events.filter((e) => e.type === 'paddle' ||
    e.type === 'restTouch');
  if (!evs.length) console.log('    (sin eventos paddle/restTouch)');
  for (const e of evs) {
    console.log('    ' + e.type + ' · who=' + e.who + ' · soft=' + !!e.soft +
      ' · sfx=' + (e.sfx === undefined ? '—' : !!e.sfx) +
      ' · speed=' + (e.speed ?? 0).toFixed(2) + ' · cooldown=' +
      ((pad.cooldown ?? 0)).toFixed(3) + ' s' +
      (e.soft ? '  ← c12 lo deja MUDO' : '  ← SONARÍA') +
      (e.sfx === false ? '  · sfx=false: el SONIDO queda fuera (toss/roce)' :
        e.sfx === true ? '  · sfx=true: SONIDO garantizado' : ''));
  }
};

console.log('DIMS clave: bladeRadius=' + DIMS.bladeRadius +
  ' · bladeHalfT=' + DIMS.bladeHalfT +
  ' · ballRadius=' + DIMS.ballRadius +
  ' · paddleHitCooldown=' + DIMS.paddleHitCooldown +
  ' · restEventMin=' + SERVE_TUNE.restEventMin +
  ' · restPadSpeed=' + SERVE_TUNE.restPadSpeed);

/* — CASO A · GOLPE DE RALLY (bola del rival a 4 m/s, pala avanzando) — */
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
  dump('A · RALLY: bola a 4 m/s + pala avanzando', evs, pad);
}

/* — CASO B · GOLPE REAL DEL SAQUE (serveFlight=true, bola cayendo,
 *   pala subiendo al golpe) — */
{
  const pad = createPaddleSim('player', 0);
  pad.active = true;
  pad.serveFlight = true;
  const q = new THREE.Quaternion().setFromAxisAngle(new V3(1, 0, 0), 0.25);
  setPaddleBasis(pad, q);
  const ball = mkBall(0, 1.35, 1.75, 0, -1.6, 0.05);
  const evs = [];
  for (let f = 0; f < 60; f++) {
    updatePaddleSim(pad, new V3(0, 1.0 + f * 0.016, 1.9), q, now, DT);
    now += DT;
    stepPhysics(DT, ball, [pad], evs, null);
    if (evs.some((e) => e.type === 'paddle')) break;
  }
  dump('B · SAQUE: serveFlight=true · bola cayendo · pala subiendo', evs, pad);
}

/* — CASO C · TOSS (bola apoyada → la pala levanta: despegue) — */
{
  const pad = createPaddleSim('player', 0);
  pad.active = true;
  const qUp = new THREE.Quaternion().setFromAxisAngle(new V3(1, 0, 0),
    -Math.PI / 2);
  setPaddleBasis(pad, qUp);
  const hT = DIMS.bladeHalfT ?? 0.006;
  const ball = mkBall(0, 1.0 + hT + DIMS.ballRadius + 0.002, 1.9, 0, 0, 0);
  const evs = [];
  for (let f = 0; f < 30; f++) {
    updatePaddleSim(pad, new V3(0, 1.0, 1.9), qUp, now, DT);
    now += DT;
    stepPhysics(DT, ball, [pad], evs, null);
  }
  console.log('\n· C1 · apoyo: ' + (ball.__ppRestIdx === pad.index
    ? 'bola SEQUESTRA en la cara (restTouch ' +
      (evs.some((e) => e.type === 'restTouch') ? 'emitido' : 'sin evento') +
      ')'
    : 'bola NO capturada (pos ' + ball.pos.toArray().map((v) => v.toFixed(2))
      .join(',') + ')'));
  for (let f = 0; f < 45; f++) {
    updatePaddleSim(pad, new V3(0, 1.0 + f * 0.02, 1.9), qUp, now, DT);
    now += DT;
    stepPhysics(DT, ball, [pad], evs, null);
    if (evs.some((e) => e.type === 'paddle')) break;
  }
  dump('C2 · TOSS: despegue del apoyo (launchN real)', evs, pad);
}

/* — CASO D · GOLPE REAL DEL SAQUE justo tras el toss (cooldown vivo) — */
{
  const pad = createPaddleSim('player', 0);
  pad.active = true;
  pad.serveFlight = true;
  const qUp = new THREE.Quaternion().setFromAxisAngle(new V3(1, 0, 0),
    -Math.PI / 2);
  setPaddleBasis(pad, qUp);
  const hT = DIMS.bladeHalfT ?? 0.006;
  const ball = mkBall(0, 1.0 + hT + DIMS.ballRadius + 0.002, 1.9, 0, 0, 0);
  const evs = [];
  // apoyo + despegue (toss)
  for (let f = 0; f < 30; f++) {
    updatePaddleSim(pad, new V3(0, 1.0, 1.9), qUp, now, DT);
    now += DT;
    stepPhysics(DT, ball, [pad], evs, null);
  }
  for (let f = 0; f < 12; f++) {
    updatePaddleSim(pad, new V3(0, 1.0 + f * 0.02, 1.9), qUp, now, DT);
    now += DT;
    stepPhysics(DT, ball, [pad], evs, null);
  }
  const cdTrasToss = pad.cooldown;
  // el GOLPE del saque: 0.3 s después la pala (ya orientada) golpea la bola
  const qGolpe = new THREE.Quaternion().setFromAxisAngle(new V3(1, 0, 0), 0.25);
  setPaddleBasis(pad, qGolpe);
  const nFrames = Math.round(0.3 / DT);
  for (let f = 0; f < nFrames + 20; f++) {
    updatePaddleSim(pad, new V3(0, 1.6 + f * 0.018, 1.9), qGolpe, now, DT);
    now += DT;
    stepPhysics(DT, ball, [pad], evs, null);
    const ult = evs[evs.length - 1];
    if (ult && ult.type === 'paddle' && f > nFrames) break;
  }
  console.log('\n· D0 · cooldown del pad tras el toss: ' + cdTrasToss.toFixed(3) +
    ' s');
  dump('D · GOLPE REAL del saque (0,3 s tras el toss)', evs, pad);
}
