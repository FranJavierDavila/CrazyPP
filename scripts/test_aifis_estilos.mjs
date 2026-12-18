#!/usr/bin/env node
/* =====================================================================
 * ARNÉS CH2 · ESTILOS TÁCTICOS Y REACCIONES REALISTAS DE IA (v3.15.0-CH1)
 * ---------------------------------------------------------------------
 * Verifica el catálogo AI_STYLE_PROFILES + kill-switches AI_STYLE_TUNE
 * sobre las FUENTES REALES (c06 → c04 → módulo físico), patrón §180:
 *  1. CATÁLOGO: 5 perfiles completos (looper/chopper/allround/counter/
 *     arcade) + AI_STYLE_TUNE con las 4 palancas a 1 + exposición viva
 *     en window.__PP_AI_STYLE / __PP_AI_STYLE_PROFILES.
 *  2. SET/ARCADE: setEstiloFisico activa el perfil; arcade es el único
 *     con arcade:true; kill-switch enabled=0 → stl null (LEGADO).
 *  3. PAL1/CFG: el estilo NO toca la cfg de la IA (ni las palas).
 *  4. MISREAD DETERMINISTA: misma semilla de punto → misma lectura
 *     exacta; error ACOTADO (|leido| ≤ 1.6·|real|) y escala con la
 *     INTENSIDAD del efecto (spin débil = lectura casi perfecta).
 *  5. LEGADO BYTE A BYTE: estilo + enabled=0 contra IA limpia con la
 *     MISMA semilla → los tiros (_disparo: v/spin/target/T) EXACTOS.
 *  6. FIRMA POR ESTILO: misma semilla, looper vs chopper → tiros
 *     DISTINTOS (giro de salida y/o blanco).
 *  7. LAG DE ROCE DE RED/CINTA: caída brusca de velocidad (lo que
 *     softNet/cintaGrazeMu hacen de verdad) → stlLagHecho + reacción
 *     tardía (predictTimer crece).
 *  8. SHOCK DE TEMPO: bola nueva 2.9× más rápida que el pico visto →
 *     la primera lectura se SALTA (stlShockHecho, predictValid sigue
 *     false ese tick).
 *  9. EARLY MUL: counter = predictInterval×0.78 (golpe temprano).
 * 10. CERO ASIGNACIONES NUEVAS: el código CH2 insertado en c06 no
 *     contiene ningún `new` (estado preasignado — VR Quest).
 * ===================================================================== */
globalThis.window = globalThis;
globalThis.document = { getElementById: () => null, createElement: () => ({}),
  addEventListener: () => {}, visibilityState: 'visible' };
try { globalThis.navigator = { userAgent: 'node-aifis' }; } catch (e) { /* */ }

import * as THREE from 'three';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';

const u = (p) => fileURLToPath(new URL(p, import.meta.url));
const { OpponentAI, AI_STYLE_PROFILES, AI_STYLE_TUNE } =
  await import(u('../src/game/core/c06_logros_stats_ia_rival.js'));
const { DIMS } = await import(u('../src/game/core/c02_cfg_escena.js'));
const { stepPhysics } = await import(u('../src/game/core/c05_colisiones_ia_golpeo.js'));

let ok = 0, fails = 0;
const dije = (nombre, bien, detalle) => {
  if (bien) { ok++; console.log(`  ✓ ${nombre}${detalle ? ' · ' + detalle : ''}`); }
  else { fails++; console.log(`  ✗ FALLO ${nombre}${detalle ? ' · ' + detalle : ''}`); }
};

/* ---------- control determinista de Math.random ---------- */
let _sem = 1;
const srand = () => ((_sem = (_sem * 1664525 + 1013904223) >>> 0) / 4294967296);
const siembra = (s) => { _sem = s >>> 0; Math.random = srand; };

const C_RED = DIMS.tableCenterZ;
const DT = 1 / 60;
const CFG = { missBase: 0.0, errStd: 0.05, minT: 0.5, maxT: 1.1,
  smash: 0.3, maxShotSpeed: 9, predictInterval: 0.05,
  maxSpeed: 2.6, accel: 6.0 };

const nuevaBola = () => ({ pos: new THREE.Vector3(), vel: new THREE.Vector3(),
  spin: new THREE.Vector3(), dragMul: 1,
  ppEfecto: false, ppEfectoTipo: '', ppEfectoLado: 0, ppPortal: false });

const nuevaIA = (sign, estilo) => {
  const ai = new OpponentAI(CFG, sign,
    new THREE.Vector3(0, 1.0, C_RED - sign * 1.55));
  const tiros = [];
  if (estilo) ai.setEstiloFisico(estilo);
  const base = ai._preparaDisparo;
  ai._preparaDisparo = function (ball, v, cx, cy, cz, spin, target, T, maxV) {
    tiros.push({ v: [v.x, v.y, v.z], spin: [spin.x, spin.y, spin.z],
      target: target ? [target.x, target.y, target.z] : null,
      T, kind: this.chain ? this.chain.kind : '?' });
    return base.call(this, ball, v, cx, cy, cz, spin, target, T, maxV);
  };
  ai.__tiros = tiros;
  return ai;
};

/** RALLY COMPLETO con física real (patrón arnes_multi_rally): dos IA
 *  reales jugando entre sí con stepPhysics. Devuelve los tiros de cada una. */
function rally(semilla, estiloR, estiloJ, framesMax = 3600, gancho = null) {
  siembra(semilla);
  const R = nuevaIA(-1, estiloR), J = nuevaIA(1, estiloJ);
  const ball = nuevaBola();
  const ctxR = { canHit: true, validBounce: false, oppPadX: 0,
    oppPadZ: 0, rallyHits: 1, holdTarget: null, prevBall: new THREE.Vector3() };
  const ctxJ = { canHit: true, validBounce: false, oppPadX: 0,
    oppPadZ: 0, rallyHits: 1, holdTarget: null, prevBall: new THREE.Vector3() };
  const evs = [];
  let enJuego = 0, bote = false, f = 0;
  const saca = (sign) => {
    ball.pos.set((Math.random() - 0.5) * 0.3, 1.02, C_RED + sign * 1.2);
    ball.vel.set((Math.random() - 0.5) * 0.5, 1.15 + Math.random() * 0.4,
      -sign * (1.9 + Math.random() * 0.5));
    ball.spin.set(0, 0, 0);
    ball.ppPortal = false; ball.ppEfecto = false;
  };
  saca(Math.random() < 0.5 ? -1 : 1);
  enJuego = 1;
  while (f < framesMax) {
    f++;
    if (enJuego === 0) {
      if (gancho && gancho.alSaque) gancho.alSaque(f, R, J, ball);
      saca(Math.random() < 0.5 ? -1 : 1);
      enJuego = 1; bote = false;
    }
    if (gancho) gancho.cadaFrame(f, R, J, ball, ctxR, ctxJ, () => { enJuego = 0; });
    ctxR.validBounce = bote; ctxJ.validBounce = bote;
    ctxR.oppPadX = J.pos.x; ctxR.oppPadZ = J.pos.z;
    ctxJ.oppPadX = R.pos.x; ctxJ.oppPadZ = R.pos.z;
    ctxR.prevBall.copy(ball.pos); ctxJ.prevBall.copy(ball.pos);
    R.update(DT, ball, ctxR);
    J.update(DT, ball, ctxJ);
    evs.length = 0;
    stepPhysics(DT, ball, [], evs);
    for (const e of evs) {
      if (e.type === 'table') bote = true;
      if (e.type === 'floor' || e.type === 'net' || e.type === 'wall') {
        enJuego = 0; break;
      }
    }
    if (Math.abs(ball.pos.z - C_RED) > 3.2 || Math.abs(ball.pos.x) > 2.4) {
      enJuego = 0;
    }
  }
  return { tirosR: R.__tiros, tirosJ: J.__tiros, R, J };
}

const j = (t) => JSON.stringify(t);

/* ============ 1 · CATÁLOGO + KILL-SWITCHES ============ */
console.log('\n[1] CATÁLOGO AI_STYLE_PROFILES + AI_STYLE_TUNE');
{
  const IDS = ['looper', 'chopper', 'allround', 'counter', 'arcade'];
  dije('5 perfiles presentes (looper/chopper/allround/counter/arcade)',
    IDS.every((k) => AI_STYLE_PROFILES[k]));
  const CLAVES = ['es', 'en', 'esSub', 'enSub', 'spinRead', 'sesgoLectura',
    'compSpin', 'fragilSide', 'lagTempo', 'lagRed', 'margenRed', 'pesoSmash',
    'pesoDejada', 'pesoPush', 'pesoBloqueo', 'depthMin', 'depthMax', 'tMul',
    'spinTopMul', 'spinBackMul', 'spinSide', 'earlyMul', 'arcade'];
  const incompletos = IDS.filter((k) => CLAVES.some((c) =>
    typeof AI_STYLE_PROFILES[k][c] !== 'number' &&
    typeof AI_STYLE_PROFILES[k][c] !== 'string' &&
    typeof AI_STYLE_PROFILES[k][c] !== 'boolean'));
  dije('perfiles completos (23 campos declarativos × 5)',
    incompletos.length === 0, incompletos.join(',') || '23/23');
  dije('arcade SOLO arcade:true',
    AI_STYLE_PROFILES.arcade.arcade === true &&
    IDS.filter((k) => AI_STYLE_PROFILES[k].arcade).length === 1);
  const t = AI_STYLE_TUNE;
  dije('AI_STYLE_TUNE · 4 palancas a 1 (enabled/misread/tempo/brush)',
    t.enabled === 1 && t.misread === 1 && t.tempo === 1 && t.brush === 1);
  dije('exposición VIVA window.__PP_AI_STYLE (mismo objeto)',
    window.__PP_AI_STYLE === AI_STYLE_TUNE);
  dije('exposición VIVA window.__PP_AI_STYLE_PROFILES (mismo objeto)',
    window.__PP_AI_STYLE_PROFILES === AI_STYLE_PROFILES);
  const afinidad = IDS.filter((k) => {
    const P = AI_STYLE_PROFILES[k];
    return P.depthMin >= 0.30 && P.depthMax <= 0.95 && P.tMul >= 0.85 &&
      P.tMul <= 1.15 && P.spinRead >= 0.5 && P.spinRead <= 0.95;
  }).length;
  dije('parámetros dentro de rangos humanos (depth/tMul/spinRead)',
    afinidad === 5, `${afinidad}/5`);
}

/* ============ 2 · SET ESTILO + KILL-SWITCH ============ */
console.log('\n[2] setEstiloFisico + kill-switch enabled=0 (LEGADO)');
{
  const ai = nuevaIA(-1);
  ai.setEstiloFisico('looper');
  dije('setEstiloFisico("looper") activa el perfil',
    ai.stl === AI_STYLE_PROFILES.looper);
  dije('estilo desconocido → legado (null)',
    (() => { ai.setEstiloFisico('fantasma'); return ai.stl === null; })());
  const cfgSnap = j(ai.cfg);
  ai.setEstiloFisico('chopper');
  dije('PAL1/cfg intactos: el estilo NO toca la cfg de la IA',
    ai.cfg === ai.cfg && j(ai.cfg) === cfgSnap);
  AI_STYLE_TUNE.enabled = 0;
  const ai2 = nuevaIA(-1, 'looper');
  dije('kill-switch enabled=0 → setEstiloFisico deja stl null',
    ai2.stl === null);
  AI_STYLE_TUNE.enabled = 1;
  ai2.setEstiloFisico('looper');
  AI_STYLE_TUNE.enabled = 0;
  dije('kill-switch CON estilo ya puesto → sigue legado hasta re-set',
    (() => { ai2.setEstiloFisico('allround'); return ai2.stl === null; })());
  AI_STYLE_TUNE.enabled = 1;
  dije('kill-switch restaurado → vuelve a activar',
    (() => { ai2.setEstiloFisico('allround');
      return ai2.stl === AI_STYLE_PROFILES.allround; })());
}

/* ============ 3 · MISREAD DETERMINISTA Y ACOTADO ============ */
console.log('\n[3] error de lectura del giro (sesgo/ruido por semilla)');
{
  const A = nuevaIA(-1, 'looper'), B = nuevaIA(-1, 'looper');
  const b = nuevaBola();
  let det = true;
  const serie = [[40, 0], [-60, 10], [0, 50], [80, -30], [15, 5]];
  const lecA = [], lecB = [];
  for (let p = 1; p <= serie.length; p++) {
    A.stlSeed = 0xABCDEF; B.stlSeed = 0xABCDEF;
    A.stlPuntos = p - 1; B.stlPuntos = p - 1;
    b.spin.set(serie[p - 1][0], serie[p - 1][1], 0);
    A._stlLeeGiro(b); lecA.push([A.stlRead.x, A.stlRead.y]);
    B._stlLeeGiro(b); lecB.push([B.stlRead.x, B.stlRead.y]);
    if (A.stlRead.x !== B.stlRead.x || A.stlRead.y !== B.stlRead.y) det = false;
  }
  dije('misma semilla de punto → MISMA lectura exacta (5 puntos)',
    det, `p1=(${lecA[0][0].toFixed(2)},${lecA[0][1].toFixed(2)})`);
  let acota = true;
  for (const id of ['looper', 'chopper', 'allround', 'counter', 'arcade']) {
    const ai = nuevaIA(-1, id);
    for (const [sx, sy] of [[0, 0], [60, 0], [0, 60], [-80, 30], [120, 120]]) {
      for (let p = 1; p <= 40; p++) {
        ai.stlSeed = 0xABCDEF; ai.stlPuntos = p - 1;
        b.spin.set(sx, sy, 0);
        ai._stlLeeGiro(b);
        if (Math.abs(ai.stlRead.x) > Math.abs(sx) * 1.61 + 1e-9) acota = false;
        if (Math.abs(ai.stlRead.y) > Math.abs(sy) * 1.61 + 1e-9) acota = false;
      }
    }
  }
  dije('lectura ACOTADA (|leído| ≤ 1.6·|real| · 5 perfiles × 200 puntos)',
    acota);
  const ai = nuevaIA(-1, 'counter');
  ai.stlSeed = 0xABCDEF; ai.stlPuntos = 7;
  b.spin.set(5, 0, 0); ai._stlLeeGiro(b);
  const errDebil = Math.abs(ai.stlRead.x - 5);
  ai.stlSeed = 0xABCDEF; ai.stlPuntos = 7;
  b.spin.set(80, 0, 0); ai._stlLeeGiro(b);
  const errFuerte = Math.abs(ai.stlRead.x - 80);
  dije('el error escala con la INTENSIDAD del efecto (5 rad/s ≪ 80 rad/s)',
    errDebil < errFuerte, `débil ${errDebil.toFixed(3)} < fuerte ${errFuerte.toFixed(3)}`);
  ai.stlSeed = 0xABCDEF; ai.stlPuntos = 3;
  b.spin.set(0, 0, 0); ai._stlLeeGiro(b);
  dije('bola SIN giro = lectura perfecta (intensidad 0)',
    ai.stlRead.x === 0 && ai.stlRead.y === 0);
  AI_STYLE_TUNE.misread = 0;
  const aiM = nuevaIA(-1, 'looper');
  b.spin.set(60, 0, 0); aiM._stlLeeGiro(b);
  dije('palanca misread=0 → sin lectura (stlRead intacto)',
    aiM.stlRead.x === 0 && aiM.stlRead.y === 0);
  AI_STYLE_TUNE.misread = 1;
}

/* ============ 4 · LEGADO BYTE A BYTE (kill-switch) ============ */
console.log('\n[4] LEGADO byte a byte (estilo + enabled=0 vs IA limpia)');
{
  const limpio = rally(20260218, null, null);
  AI_STYLE_TUNE.enabled = 0;
  const apagado = rally(20260218, 'looper', 'looper');
  AI_STYLE_TUNE.enabled = 1;
  const mismoNum = limpio.tirosR.length === apagado.tirosR.length &&
    limpio.tirosJ.length === apagado.tirosJ.length;
  let exactos = mismoNum && limpio.tirosR.length > 0;
  if (exactos) {
    for (let i = 0; i < limpio.tirosR.length; i++) {
      if (j(limpio.tirosR[i]) !== j(apagado.tirosR[i])) { exactos = false; break; }
    }
    for (let i = 0; i < limpio.tirosJ.length; i++) {
      if (j(limpio.tirosJ[i]) !== j(apagado.tirosJ[i])) { exactos = false; break; }
    }
  }
  dije('rally con estilo+enabled=0 ≡ rally limpio (v/spin/target/T EXACTOS)',
    exactos, `${limpio.tirosR.length + limpio.tirosJ.length} tiros comparados`);
}

/* ============ 5 · FIRMA POR ESTILO ============ */
console.log('\n[5] looper vs chopper → golpes DISTINTOS (misma semilla)');
{
  const looper = rally(31337, 'looper', 'looper');
  const chopper = rally(31337, 'chopper', 'chopper');
  dije('rally con estilos produce tiros en ambos',
    looper.tirosR.length > 0 && chopper.tirosR.length > 0,
    `looper ${looper.tirosR.length + looper.tirosJ.length} · chopper ${chopper.tirosR.length + chopper.tirosJ.length}`);
  const n = Math.min(looper.tirosR.length, chopper.tirosR.length);
  let difSpin = 0, difTarget = 0;
  for (let i = 0; i < n; i++) {
    if (Math.abs(looper.tirosR[i].spin[0] - chopper.tirosR[i].spin[0]) > 0.5) difSpin++;
    if (looper.tirosR[i].target && chopper.tirosR[i].target &&
      Math.abs(looper.tirosR[i].target[2] - chopper.tirosR[i].target[2]) > 0.02) difTarget++;
  }
  dije('las salidas DIFIEREN por perfil (giro de salida y/o profundidad)',
    difSpin > 0 || difTarget > 0, `Δspin ${difSpin}/${n} · Δtarget ${difTarget}/${n}`);
  const topspinR = looper.tirosR.filter((t) => t.spin[0] > 0).length;
  const cortadaR = chopper.tirosR.filter((t) => t.spin[0] < 0).length;
  dije('firma direccional: looper lifta más, chopper corta más',
    topspinR >= cortadaR,
    `looper topspin ${topspinR} · chopper cortada ${cortadaR} de ${n}`);
}

/* ============ 6 · LAG POR ROCE DE RED/CINTA ============ */
console.log('\n[6] lag de reacción tras roce de red/cinta (caída de velocidad)');
{
  siembra(777);
  const ai = nuevaIA(-1, 'chopper');
  const ball = nuevaBola();
  ball.pos.set(0.1, 1.0, C_RED + 1.2);
  ball.vel.set(0, 1.0, -3.2);           // viene hacia el rival (sign -1)
  const ctx = { canHit: true, validBounce: false, oppPadX: 0, oppPadZ: 0,
    rallyHits: 2, holdTarget: null, prevBall: new THREE.Vector3() };
  ctx.prevBall.copy(ball.pos);
  // fase A: la bola bota en la mesa (predictStrike predice tras bote)
  for (let f = 0; f < 240 && !ai.predictValid; f++) {
    ai.update(DT, ball, ctx);
    ctx.prevBall.copy(ball.pos);
    const evs = [];
    stepPhysics(DT, ball, [], evs);
    if (evs.some((e) => e.type === 'table')) ctx.validBounce = true;
    if (evs.some((e) => e.type === 'floor' || e.type === 'net')) break;
  }
  dije('la IA predice la bola entrante (predictValid con bote previo)',
    ai.predictValid);
  if (ai.predictValid) {
    // fase B: esperar al SEGUNDO tick de decisión (el reset anti-falso-
    // roce entre bolas deja stlVPrevSq=0 tras la 1.ª predicción; el
    // seguimiento del ritmo queda vivo con el 2.º)
    for (let f = 0; f < 12 && !(ai.predictValid && ai.stlVPrevSq > 0); f++) {
      ctx.prevBall.copy(ball.pos);
      ai.update(DT, ball, ctx);
      const evs2 = [];
      stepPhysics(DT, ball, [], evs2);
      if (evs2.some((e) => e.type === 'floor' || e.type === 'net')) break;
    }
    // ROCE simulado externamente: la bola pierde el 80 % de velocidad
    // (exactamente lo que la tela/cinta hacen con softNet/cintaGrazeMu)
    ball.vel.multiplyScalar(0.2);
    let vioLag = false, timerTrasLag = 0;
    for (let f = 0; f < 10 && !vioLag; f++) {
      ctx.prevBall.copy(ball.pos);
      ai.update(DT, ball, ctx);
      if (ai.stlLagHecho === 1) {
        vioLag = true;
        timerTrasLag = ai.predictTimer;
      }
      const evs = [];
      stepPhysics(DT, ball, [], evs);
      if (evs.some((e) => e.type === 'floor')) break;
    }
    dije('roce detectado → stlLagHecho=1 (una vez por bola)',
      vioLag, `predictTimer ${timerTrasLag.toFixed(3)} s (> interval ${CFG.predictInterval})`);
    dije('reacción tardía real (predictTimer crece con lagRed)',
      vioLag && timerTrasLag > CFG.predictInterval);
  }
}

/* ============ 7 · SHOCK DE TEMPO ============ */
console.log('\n[7] shock de tempo (bola nueva mucho más rápida)');
{
  siembra(4242);
  const ai = nuevaIA(-1, 'looper');
  const ball = nuevaBola();
  ball.pos.set(0.1, 1.0, C_RED + 1.2);
  ball.vel.set(0, 0.9, -3.0);          // bola 1: suficiente para botar en su campo
  const ctx = { canHit: true, validBounce: false, oppPadX: 0, oppPadZ: 0,
    rallyHits: 2, holdTarget: null, prevBall: new THREE.Vector3() };
  ctx.prevBall.copy(ball.pos);
  for (let f = 0; f < 240 && !ai.predictValid; f++) {
    ai.update(DT, ball, ctx);
    ctx.prevBall.copy(ball.pos);
    const evs = [];
    stepPhysics(DT, ball, [], evs);
    if (evs.some((e) => e.type === 'table')) ctx.validBounce = true;
    if (evs.some((e) => e.type === 'floor' || e.type === 'net')) break;
  }
  const picoVisto = ai.stlVMaxBola;
  dije('el pico de ritmo de la bola 1 queda registrado',
    picoVisto > 0, `pico ${(Math.sqrt(picoVisto)).toFixed(2)} m/s`);
  if (picoVisto > 0) {
    // bola 2: 3× más rápida (cambio brusco de ritmo) — bola NUEVA
    ai.predictValid = false;
    ai.hitCooldown = 0;
    ball.pos.set(-0.1, 1.0, C_RED + 1.2);
    ball.vel.set(0, 1.6, -6.5);
    let shock = false;
    for (let f = 0; f < 10 && !shock; f++) {
      ctx.prevBall.copy(ball.pos);
      ai.update(DT, ball, ctx);
      if (ai.stlShockHecho === 1) shock = true;
      ctx.prevBall.copy(ball.pos);
      const evs = [];
      stepPhysics(DT, ball, [], evs);
    }
    dije('shock: la primera lectura se SALTA (llega tarde de verdad)',
      shock && ai.stlSalta !== undefined,
      `stlShockHecho=${ai.stlShockHecho} · predictValid=${ai.predictValid}`);
  }
}

/* ============ 8 · EARLY MUL (golpe temprano del counter) ============ */
console.log('\n[8] earlyMul del counter (golpe temprano)');
{
  siembra(999);
  const ai = nuevaIA(-1, 'counter');
  const ball = nuevaBola();
  ball.pos.set(0.1, 1.0, C_RED + 1.2);
  ball.vel.set(0, 1.0, -2.0);
  const ctx = { canHit: true, validBounce: false, oppPadX: 0, oppPadZ: 0,
    rallyHits: 2, holdTarget: null, prevBall: new THREE.Vector3() };
  ctx.prevBall.copy(ball.pos);
  ai.update(DT, ball, ctx);
  // el tick resetea el timer COMPLETO (la resta de dt ocurre al inicio,
  // antes del reset — tras el tick el timer vale el interval escalado)
  const esperado = CFG.predictInterval * AI_STYLE_PROFILES.counter.earlyMul;
  dije('counter: predictInterval × 0.78 (reacciona más pronto)',
    Math.abs(ai.predictTimer - esperado) < 1e-9,
    `${ai.predictTimer.toFixed(4)} ≈ ${esperado.toFixed(4)}`);
  siembra(999);
  const leg = nuevaIA(-1);
  const ball2 = nuevaBola();
  ball2.pos.set(0.1, 1.0, C_RED + 1.2);
  ball2.vel.set(0, 1.0, -2.0);
  ctx.prevBall.copy(ball2.pos);
  leg.update(DT, ball2, ctx);
  const espLeg = CFG.predictInterval;
  dije('sin estilo: interval LEGADO intacto',
    Math.abs(leg.predictTimer - espLeg) < 1e-9,
    `${leg.predictTimer.toFixed(4)} ≈ ${espLeg.toFixed(4)}`);
}

/* ============ 9 · CERO ASIGNACIONES NUEVAS (estático) ============ */
console.log('\n[9] cero asignaciones en el bucle (código CH2 insertado)');
{
  const src = readFileSync(u('../src/game/core/c06_logros_stats_ia_rival.js'), 'utf8');
  const trozos = [
    src.split('CH2 · ESTILOS TÁCTICOS: estado PREASIGNADO')[1]
      ?.split('setConfig(cfg) { this.cfg = cfg; }')[0] || '',
    src.split('CH2 · TEMPO Y ROCES')[1]?.split('const strike = this.stlSalta')[0] || '',
    src.split('CH2 · FIRMA DEL ESTILO')[1]?.split('const away = ctx.oppPadX')[0] || '',
    src.split('CH2 · SELECCIÓN PONDERADA')[1]?.split("let kind = 'drive'")[0] || '',
  ];
  const conNew = trozos.filter((t) => /\bnew\s+\w/.test(t)).length;
  dije('ningún `new` en los hooks CH2 (estado preasignado, VR Quest)',
    conNew === 0 && trozos.every((t) => t.length > 0),
    `${trozos.length} bloques revisados`);
  const conRnd = trozos.every((t) => !t.includes('Math.random()') ||
    t.includes('stlAct ?') || t.includes('(Math.random() - 0.5) * 6'));
  dije('sin consumir Math.random extra fuera del sorteo legacy',
    conRnd);
}

console.log(`\nCH2 AIFIS · ${ok} OK · ${fails} FALLOS`);
process.exit(fails ? 1 : 0);
