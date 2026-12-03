#!/usr/bin/env node
/* probe_avt2_escena · CAPTURA VISUAL + LOS 5 ASSERTS DUROS del dueño
 * (c12 · ORDEN 5) del avatar SKINNED (GLB real Tripo) en PARTIDA REAL
 * vs IA (c12 switchMode('match'), la vía del botón B): el juego corre
 * su rally de verdad (saque de la IA, física, pala IA) y el puente c12
 * §10 conduce el skinned con el agarre REAL de la pala lejana.
 *
 * Los 5 asserts se miden POR FRAME dentro de la página (hook en
 * atado.update) y se evalúan sobre TODOS los frames simulados:
 *   1 · modelHolder.rotation.y === 0 y dot(frenteRealBusto→mesa) > 0.85
 *   2 · bind sin espejar: RightArm.x < −0.10 · LeftArm.x > +0.10 (root-local)
 *   3 · anti-Exorcista: dot(torsoFrontW, headFrontW) > 0.78 en TODOS los frames
 *   4 · anti-brazo-en-la-espalda: libre.z ≥ 0.12 · dom.z ≥ −0.10 (root-local)
 *   5 · pala visible y dist(manoDom, AGARRE pala) < 0.05 m en TODOS los frames
 * Guarda capturas PNG en /home/z/my-project/download/.
 * Uso: (servidor :3000 sobre public/) node scripts/probe_avt2_escena.mjs */
import { chromium } from 'playwright';

const BASE = process.env.PROBE_BASE || 'http://localhost:3000/';
const SALIDA = '/home/z/my-project/download';
let fallos = 0;
const chk = (ok, msg) => { console.log((ok ? '  ✓ ' : '  ✗ ') + msg); if (!ok) fallos++; };

const b = await chromium.launch({
  args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader',
         '--disable-dev-shm-usage', '--no-sandbox',
         '--autoplay-policy=no-user-gesture-required'],
});
const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
const pageErrors = [];
p.on('pageerror', (e) => pageErrors.push(String(e && e.message || e)));
p.on('console', (m) => {
  if (m.type() === 'error' && !/favicon|socket\.io|net::|ERR_|Failed to load resource/i.test(m.text())) {
    pageErrors.push('console: ' + m.text());
  }
});

await p.addInitScript(() => {
  try {
    window.__pp2DPlay = true;
    localStorage.setItem('pp_lang', 'es');
    localStorage.setItem('pp_player_name', 'XAVIER');
  } catch (e) { /* */ }
});

await p.goto(BASE + 'game.html', { waitUntil: 'domcontentloaded', timeout: 30000 });
await p.waitForFunction(() => window.__PP_VERSION && window.__PP_GAME,
  null, { timeout: 30000 });
await p.waitForTimeout(1500);

// esperar al bind del GLB (fetch + parse + bind) — tope 15 s
let glb = null;
for (let i = 0; i < 60; i++) {
  glb = await p.evaluate(() => window.__PP_AVATAR_GLB);
  if (glb && glb.hasSkinnedMesh) break;
  await p.waitForTimeout(250);
}
chk(!!glb && glb.hasSkinnedMesh === true, 'GLB real bindeado (hasSkinnedMesh)');
chk(pageErrors.length === 0, `0 excepciones JS al arrancar (${pageErrors.length})`);

// PARTIDA REAL vs IA: la vía del botón B (switchMode) — exitHall + startMatch.
const estado = await p.evaluate(async () => {
  const g = window.__PP_GAME;
  const ctrl = g._avatGlb;
  if (!ctrl || !ctrl.listo) return { error: 'GLB no listo' };
  // misma instancia de three que el monolito (importmap → vendor)
  const THREE_ = await import('./vendor/three/build/three.module.js');
  g.mode = 'pre-hall';
  g.switchMode('match');

  /* — ORDEN 5 · hook de muestreo POR FRAME en el update del módulo —
   * mide los 5 asserts con las mediciónes honestas (quaternions MUNDO
   * contra bind; root-local con worldToLocal; agarre replicando la
   * fórmula de c12 con los constantes del c01). */
  const at = ctrl.atado;
  const T = (n) => at.bones['mixamorig:' + n];
  const qSp2B = new THREE_.Quaternion(), qHeadB = new THREE_.Quaternion();
  T('Spine2').getWorldQuaternion(qSp2B);
  T('Head').getWorldQuaternion(qHeadB);
  const fTorsoL = new THREE_.Vector3(0, 0, 1).applyQuaternion(qSp2B.clone().invert());
  const fHeadL = new THREE_.Vector3(0, 0, 1).applyQuaternion(qHeadB.clone().invert());
  // assert 1: frente REAL del busto en malla (diferencia de mitades del pecho)
  let skinned = null;
  at.root.traverse((o) => { if (o.isSkinnedMesh && !skinned) skinned = o; });
  const _vv = new THREE_.Vector3();
  const yS2 = T('Spine2').getWorldPosition(new THREE_.Vector3()).y;
  const yN2 = T('Neck').getWorldPosition(new THREE_.Vector3()).y;
  const banda = [];
  for (let i = 0; i < skinned.geometry.attributes.position.count; i += 2) {
    skinned.getVertexPosition(i, _vv);
    skinned.localToWorld(_vv);
    if (_vv.y > yS2 + 0.03 && _vv.y < yN2 - 0.03 && Math.abs(_vv.x) < 0.20) {
      banda.push([_vv.x, _vv.y, _vv.z]);
    }
  }
  banda.sort((a, b2) => a[2] - b2[2]);
  const mit = Math.floor(banda.length / 2);
  const medio = (arr) => {
    const s = [0, 0, 0];
    arr.forEach((q) => { s[0] += q[0]; s[1] += q[1]; s[2] += q[2]; });
    return s.map((x) => x / Math.max(1, arr.length));
  };
  const mBk = medio(banda.slice(0, mit));
  const mFr = medio(banda.slice(mit));
  const frenteMalla = new THREE_.Vector3(mFr[0] - mBk[0], 0, mFr[2] - mBk[2]).normalize();

  // assert 2: hombros en bind (root-local)
  const pRA = T('RightArm').getWorldPosition(new THREE_.Vector3());
  const pLA = T('LeftArm').getWorldPosition(new THREE_.Vector3());

  // pala: constantes del c01 (replican la fórmula del puente)
  const GRIP_OFFSET = (window.__PP_PALA_GRIP_OFF ?? -0.130299);
  const reg = [];
  const cad = at.getChains();
  const qW = new THREE_.Quaternion(), fT = new THREE_.Vector3(), fH = new THREE_.Vector3();
  const mano = new THREE_.Vector3(), libre = new THREE_.Vector3();
  const mLoc = new THREE_.Vector3(), oLoc = new THREE_.Vector3();
  const grip = new THREE_.Vector3(), offQ = new THREE_.Vector3(0, GRIP_OFFSET, 0);
  const origUpdate = at.update.bind(at);
  at.update = (dt, cx) => {
    origUpdate(dt, cx);
    if (reg.length < 20000) {
      T('Spine2').getWorldQuaternion(qW); fT.copy(fTorsoL).applyQuaternion(qW);
      T('Head').getWorldQuaternion(qW); fH.copy(fHeadL).applyQuaternion(qW);
      cad.dom.hand.getWorldPosition(mano);
      cad.off.hand.getWorldPosition(libre);
      mLoc.copy(mano); ctrl.root.worldToLocal(mLoc);
      oLoc.copy(libre); ctrl.root.worldToLocal(oLoc);
      offQ.set(0, GRIP_OFFSET, 0).applyQuaternion(g.aiPaddleMesh.quaternion);
      grip.copy(g.aiPaddleMesh.position).add(offQ);
      const holder = ctrl.root.children.find((c) => c.name === 'pp_avatar_model_holder');
      reg.push([
        g.rules.state, cx.strokePhase,
        +fT.dot(fH),                                    // 2 · assert 3
        +mLoc.z.toFixed(4), +oLoc.z.toFixed(4),         // 3 · assert 4
        +mano.distanceTo(grip),                         // 4 · assert 5
        g.aiPaddleMesh.visible ? 1 : 0,
        +holder.rotation.y,                             // 5 · assert 1 (yaw)
        +frenteMalla.dot(new THREE_.Vector3(0, 0, 1)),  // 6 · assert 1 (frente malla)
      ]);
    }
  };
  window.__PP_AVAT_MUESTRAS = reg;
  window.__PP_AVAT_BIND = {
    rightArmX: +pRA.x.toFixed(4), leftArmX: +pLA.x.toFixed(4),
    frenteMallaZ: +frenteMalla.z.toFixed(4), nBanda: banda.length,
  };
  return {
    listo: ctrl.listo,
    huesos: ctrl.atado ? Object.keys(ctrl.atado.bones).length : 0,
    modo: g.mode, inHall: g.inHall,
    reglas: g.rules ? g.rules.state : null,
  };
});
console.log('  · partida real:', JSON.stringify(estado));
chk(!estado.error, 'switchMode(match) ejecutado (salida del hall real)');
chk(estado.inHall === false, 'inHall=false tras switchMode (rival skinned activable)');

// asserts 1 y 2 (medidos sobre el bind en la página)
const bind = await p.evaluate(() => window.__PP_AVAT_BIND);
chk(bind.rightArmX < -0.10 && bind.leftArmX > 0.10,
  `ORDEN 5 · assert 2 · bind sin espejar: RightArm.x ${bind.rightArmX} < −0.10 · LeftArm.x ${bind.leftArmX} > +0.10`);

const dump = () => p.evaluate(() => {
  const g = window.__PP_GAME;
  const c = g._avatGlb;
  return {
    state: g.rules.state,
    fase: c.ctx.strokePhase, tipo: c.ctx.strokeType, bh: c.ctx.isBackhand,
    root: c.root.position.toArray().map((v) => +v.toFixed(3)),
    visible: c.root.visible,
    procedural: g._avat.group.visible,
    frames: (window.__PP_AVAT_MUESTRAS || []).length,
    dbg: c.atado.getDebugState(),
  };
});

await p.waitForTimeout(4500);   // saque IA en curso
console.log('  · t+4.5 s:', JSON.stringify(await dump()));
await p.screenshot({ path: SALIDA + '/avt2_partida_saque.png' });
console.log('  · captura: avt2_partida_saque.png');

await p.waitForTimeout(4000);   // rally vivo
console.log('  · t+8.5 s:', JSON.stringify(await dump()));
await p.screenshot({ path: SALIDA + '/avt2_partida_rally.png' });
console.log('  · captura: avt2_partida_rally.png');

// primer plano del rival en el rally vivo (cámara plantada justo antes del render)
await p.evaluate(() => {
  const g = window.__PP_GAME;
  const r = g.renderer;
  if (!r || r.__ppRetrato) return;
  r.__ppRetrato = true;
  const origRender = r.render.bind(r);
  r.render = (scene, cam) => {
    cam.position.set(0, 1.66, -0.55);
    cam.lookAt(-0.1, 1.22, -3.2);
    return origRender(scene, cam);
  };
});
await p.waitForTimeout(1500);
await p.screenshot({ path: SALIDA + '/avt2_partida_primerplano.png' });
console.log('  · captura: avt2_partida_primerplano.png');

// evaluar TODOS los frames simulados contra los 5 asserts del dueño
const veredicto = await p.evaluate(() => {
  const reg = window.__PP_AVAT_MUESTRAS || [];
  let peorDot = Infinity, peorLibreZ = Infinity, peorDomZ = Infinity;
  let peorDist = 0, palaVisible = true, holderYawMax = 0, frenteMin = Infinity;
  let frames = 0;
  for (const f of reg) {
    frames++;
    peorDot = Math.min(peorDot, f[2]);
    peorDomZ = Math.min(peorDomZ, f[3]);
    peorLibreZ = Math.min(peorLibreZ, f[4]);
    peorDist = Math.max(peorDist, f[5]);
    if (!f[6]) palaVisible = false;
    holderYawMax = Math.max(holderYawMax, Math.abs(f[7]));
    frenteMin = Math.min(frenteMin, f[8]);
  }
  return { frames, peorDot, peorLibreZ, peorDomZ, peorDist, palaVisible, holderYawMax, frenteMin };
});
chk(veredicto.frames > 0, `frames simulados muestreados: ${veredicto.frames}`);
chk(veredicto.holderYawMax === 0 && veredicto.frenteMin > 0.85,
  `ORDEN 5 · assert 1 · holder.y=0 en todos los frames (máx |yaw| ${veredicto.holderYawMax}) · frente de busto→mesa dot ${veredicto.frenteMin.toFixed(4)} > 0.85`);
chk(veredicto.peorDot > 0.78,
  `ORDEN 5 · assert 3 · anti-Exorcista en ${veredicto.frames} frames: peor dot(torsoFront, headFront) ${veredicto.peorDot.toFixed(4)} > 0.78`);
chk(veredicto.peorLibreZ >= 0.12 && veredicto.peorDomZ >= -0.10,
  `ORDEN 5 · assert 4 · manos delante: peor libre.z ${veredicto.peorLibreZ.toFixed(3)} ≥ 0.12 · peor dom.z ${veredicto.peorDomZ.toFixed(3)} ≥ −0.10`);
chk(veredicto.palaVisible && veredicto.peorDist < 0.05,
  `ORDEN 5 · assert 5 · PALA EN MANO: visible siempre · peor dist(mano dom, AGARRE) ${(veredicto.peorDist * 1000).toFixed(1)} mm < 50 mm`);

const fin = await dump();
console.log('  · debug final:', JSON.stringify(fin));
chk(fin.visible === true, 'el skinned VISIBLE en la partida real');
chk(fin.procedural === false, 'el procedural AVT1 queda oculto (sustitución limpia)');
chk(pageErrors.length === 0, `0 excepciones JS al final (${pageErrors.length}) ${pageErrors.slice(0, 2).join(' | ')}`);

await b.close();
console.log(fallos ? `FALLOS: ${fallos}` : 'PROBE ESCENA AVT2: TODO OK');
process.exit(fallos ? 1 : 0);
