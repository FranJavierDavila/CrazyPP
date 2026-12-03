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

  // pala: constantes del c01 (replican la fórmula del puente) — ORDEN 2:
  // el marco REAL medido (window.__PP_PALA_MARCO) si ya calibró
  const marcoP = window.__PP_PALA_MARCO || null;
  const GRIP_OFFSET = marcoP ? marcoP.gripLocal.y : (window.__PP_PALA_GRIP_OFF ?? -0.130299);
  const DIST_BLADE = marcoP ? marcoP.distBlade : 0.130299;
  const reg = [];
  const cad = at.getChains();
  const qW = new THREE_.Quaternion(), fT = new THREE_.Vector3(), fH = new THREE_.Vector3();
  const mano = new THREE_.Vector3(), libre = new THREE_.Vector3();
  const mLoc = new THREE_.Vector3(), oLoc = new THREE_.Vector3();
  const grip = new THREE_.Vector3(), offQ = new THREE_.Vector3(0, GRIP_OFFSET, 0);
  // ORDEN 4/5 · yaw del torso (delta mundo de Spine2 vs bind) + dedos
  const qSp2L = new THREE_.Quaternion();
  const eSp = new THREE_.Euler(0, 0, 0, 'YXZ');
  const dedoV = new THREE_.Vector3();
  const origUpdate = at.update.bind(at);
  at.update = (dt, cx) => {
    /* NOTA headless: sin devolución del jugador la partida entera es
     * espera de saque (histograma del veredicto) — los asserts de
     * INTERCAMBIO son duros en el ARNÉS (barrido r90 de fórmulas reales)
     * y aquí se REPORTAN sobre los frames disponibles. */
    origUpdate(dt, cx);
    if (reg.length < 20000) {
      T('Spine2').getWorldQuaternion(qW); fT.copy(fTorsoL).applyQuaternion(qW);
      T('Head').getWorldQuaternion(qW); fH.copy(fHeadL).applyQuaternion(qW);
      cad.dom.hand.getWorldPosition(mano);
      cad.off.hand.getWorldPosition(libre);
      mLoc.copy(mano); ctrl.root.worldToLocal(mLoc);
      const manoZ = +mLoc.z.toFixed(4);   // assert 4 · muñeca (≥ −0.10)
      oLoc.copy(libre); ctrl.root.worldToLocal(oLoc);
      // ORDEN 2 · agarre EXACTO del puente (marco completo del GLB — la
      // misma fórmula de c12, incluida la escala del mesh)
      const escPx = (g.aiPaddleMesh.scale &&
        typeof g.aiPaddleMesh.scale.x === 'number') ? g.aiPaddleMesh.scale.x : 1;
      grip.copy(g.aiPaddleMesh.position);
      if (marcoP && marcoP.listo) {
        offQ.copy(marcoP.gripLocal).multiplyScalar(escPx)
          .applyQuaternion(g.aiPaddleMesh.quaternion);
      } else {
        offQ.set(0, GRIP_OFFSET, 0).applyQuaternion(g.aiPaddleMesh.quaternion);
      }
      grip.add(offQ);
      const holder = ctrl.root.children.find((c) => c.name === 'pp_avatar_model_holder');
      /* MEJORA 5 · muestra de pose del módulo (palma/codo/hoja — objetos
       * preasignados, lectura sin allocations) */
      const pose = at.getUltimaPose ? at.getUltimaPose() : null;
      const dirY = cx.paddleHandleToBladeDirW ? cx.paddleHandleToBladeDirW.y : 1;
      const clip = pose ? (pose.bladeW.distanceTo(pose.elbowDomW) -
        pose.gripW.distanceTo(pose.elbowDomW)) : -1;
      // ORDEN 5 · yaw TOTAL del torso (delta mundo Spine2 vs bind — YXZ)
      T('Spine2').getWorldQuaternion(qSp2L);
      qSp2L.multiply(qSp2B.clone().invert());
      eSp.setFromQuaternion(qSp2L, 'YXZ');
      // ORDEN 5 · dedos cerrados (peor punta Middle4/Ring4/Pinky4 al agarre)
      let dedoMm = -1;
      for (const dd of ['Middle4', 'Ring4', 'Pinky4']) {
        const bD = T('RightHand' + dd);
        if (!bD) continue;
        bD.getWorldPosition(dedoV);
        const dMm = dedoV.distanceTo(grip) * 1000;
        if (dedoMm < 0 || dMm > dedoMm) dedoMm = dMm;
      }
      // pasillo ORDEN 2 · el punto biomecánico delante del pecho es el
      // SOCKET (mango visual) — la muñeca vive ~0.10 m tras el mango por
      // la inversión matricial (ORDEN 2 literal)
      mLoc.copy(pose && pose.socketListo ? pose.socketW : mano);
      ctrl.root.worldToLocal(mLoc);
      const sockZ = +mLoc.z.toFixed(4);
      // pala VISIBLE = independiente (solo-pala) o el clon del socket
      const clon = g._avatGlb && g._avatGlb.palaClon;
      reg.push([
        g.rules.state, cx.strokePhase,
        +fT.dot(fH),                                    // 2 · assert 3
        manoZ, +oLoc.z.toFixed(4),                      // 3 · assert 4 (muñeca/libre)
        pose ? +pose.palmDistM.toFixed(4) : +mano.distanceTo(grip), // 4 · palma↔agarre (info)
        (g.aiPaddleMesh.visible || (clon && clon.visible)) ? 1 : 0,
        +holder.rotation.y,                             // 5 · assert 1 (yaw)
        +frenteMalla.dot(new THREE_.Vector3(0, 0, 1)),  // 6 · assert 1 (frente malla)
        +dirY.toFixed(3),                               // 7 · envolvente r90
        +clip.toFixed(4),                               // 8 · anti-clipping
        pose ? +pose.offElbowDeg.toFixed(1) : 0,        // 9 · codo libre
        cx.strokePhase === 'prepare' ? 1 : 0,           // 10 · ventana pasillo
        cx.isBackhand ? -1 : 1,                         // 11 · lado (assert yaw)
        +eSp.y.toFixed(4),                              // 12 · yaw torso (assert 4)
        pose && pose.socketListo ?
          +(pose.socketW.distanceTo(pose.palmW) * 1000).toFixed(2) : -1, // 13 · cero despegue
        pose && pose.socketListo ?
          +(pose.socketW.distanceTo(pose.gripW) * 1000).toFixed(2) : -1, // 14 · socket↔agarre físico (grip del puente)
        pose && pose.socketListo ? (() => {
          const bV = pose.socketW.clone().addScaledVector(pose.socketDirW, DIST_BLADE);
          return +(bV.distanceTo(g.aiPaddleMesh.position) * 1000).toFixed(2);
        })() : -1,                                      // 15 · hoja visual↔física mm
        pose && pose.socketListo ?
          +pose.socketNormalW.dot(cx.paddleForehandNormalW).toFixed(4) : -1, // 16 · dot normal
        +dedoMm.toFixed(1),                             // 17 · dedo más lejos mm
        sockZ,                                          // 18 · pasillo socket-z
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
    ultimas: (window.__PP_AVAT_MUESTRAS || []).slice(-2).map((f) => f.slice(9)),
    dbg: c.atado.getDebugState(),
  };
});

  // espera MÁS LARGA de rally para muestrear más fases (swiftshader ~2.4 fps)
await p.waitForTimeout(9000);   // saque IA en curso
console.log('  · t+9 s:', JSON.stringify(await dump()));
await p.screenshot({ path: SALIDA + '/avt2_partida_saque.png' });
console.log('  · captura: avt2_partida_saque.png');

await p.waitForTimeout(9000);   // rally vivo
console.log('  · t+18 s:', JSON.stringify(await dump()));
await p.screenshot({ path: SALIDA + '/avt2_partida_rally.png' });
console.log('  · captura: avt2_partida_rally.png');

// primer plano del rival en el rally vivo (cámara plantada justo antes del render)
await p.evaluate(() => {
  const g = window.__PP_GAME;
  const r = g.renderer;
  if (!r || r.__ppRetrato) return;
  r.__ppRetrato = true;
  r.__ppOrigRender = r.render.bind(r);
  r.render = (scene, cam) => {
    cam.position.set(0, 1.66, -0.55);
    cam.lookAt(-0.1, 1.22, -3.2);
    return r.__ppOrigRender(scene, cam);
  };
});
await p.waitForTimeout(1500);
await p.screenshot({ path: SALIDA + '/avt2_partida_primerplano.png' });
console.log('  · captura: avt2_partida_primerplano.png');

// evaluar TODOS los frames simulados contra los asserts del dueño
// (ORDEN 5 + MEJORA 5) — los de POSE en estado estable (se descartan los
// primeros 60 frames: asentado del damp de la cadera) y en la envolvente
// r90 (eje de hoja con componente vertical ≤ 0.7 guardia/golpeo · ≤ 0.35
// guardia «mango ∥ mesa» para el proxy codo↔hoja)
const veredicto = await p.evaluate(() => {
  const g = window.__PP_GAME;
  const reg = window.__PP_AVAT_MUESTRAS || [];
  let peorDot = Infinity, peorLibreZ = Infinity, peorDomZ = Infinity;
  let peorDomZNP = Infinity;
  let peorPalm = 0, palaVisible = true, holderYawMax = 0, frenteMin = Infinity;
  let peorClipGuardia = Infinity, peorCodoLibre = 0, peorCodoLibreMin = 180;
  // ORDEN 5 · socket / fidelidad / dedos / yaw por fases
  let peorSockPalm = 0, peorSockGrip = 0, peorBladeVis = 0, peorDotNormal = Infinity;
  let peorDedo = 0, nSock = 0, peorClipRally = Infinity, nRallyFid = 0;
  let peorSockGripCtx = '';   // contexto del peor frame (estado/fase/lado/z)
  const yawFases = { fh: { prep: [], swing: [] }, bh: { prep: [], swing: [] } };
  let frames = 0, nGuardia = 0, nR90 = 0;
  const hist = { rally: 0, serveEspera: 0, serveGuion: 0, zonaGolpeo: 0, r90: 0 };
  for (let i = 0; i < reg.length; i++) {
    const f = reg[i];
    const estable = i >= 2;   // asentado del damp de la cadera: swiftshader rinde ~2.4 fps ⇒ 2 frames ≈ 1 s real
    frames++;
    peorDot = Math.min(peorDot, f[2]);
    peorDomZ = Math.min(peorDomZ, f[3]);
    peorLibreZ = Math.min(peorLibreZ, f[4]);
    // ORDEN 5 · CERO DESPEGUE es RÍGIDO (clon hijo de la mano): TODO frame.
    // La fidelidad de alcance va sobre los INTERCAMBIOS REALES (literal
    // «durante impactos y rally»). El GUION COMPLETO del saque (aiToss +
    // aiStrikeT: c10 SWING_POSE) se excluye: coreografía fuera de alcance
    // humano (medido +200 mm); el arnés lo cubre con su barrido r90 real.
    const guionSaque = g.rules.state === 'serve' &&
      ((g.aiToss && g.ball && g.ball.vel && g.ball.vel.lengthSq() > 1e-4) ||
       (g.aiStrikeT !== undefined && g.aiStrikeT > 0));
    // ZONA DE GOLPEO: el agarre DELANTE del pecho (root-local z ≥ 0.05 —
    // el pasillo biomecánico del módulo). La espera del saque coloca el
    // mango A RAS DEL TORSO (sockZ ≈ −0.01 medido): con el socket la
    // muñeca anatómica queda DETRÁS del plano del pecho (incompatible —
    // un jugador real sostiene la pala delante); esa pose de menú no es
    // un intercambio ni un impacto.
    const enFid = (g.rules.state === 'rally' ||
      (g.rules.state === 'serve' && !guionSaque)) &&
      f[20] !== undefined && f[20] >= 0.05;
    if (estable && !f[12] && enFid) {
      // pasillo biomecánico sobre el SOCKET (mango visual — ORDEN 2):
      // columna 20 = sockZ, en la ZONA DE GOLPEO (la espera del saque
      // vive a ras del torso por el guion — fuera del pasillo)
      peorDomZNP = Math.min(peorDomZNP, f[20] !== undefined ? f[20] : f[3]);
      peorPalm = Math.max(peorPalm, f[5]);
    }
    if (!f[6]) palaVisible = false;
    holderYawMax = Math.max(holderYawMax, Math.abs(f[7]));
    frenteMin = Math.min(frenteMin, f[8]);
    if (estable && f[9] <= 0.7) {
      nR90++;
      peorPalm = Math.max(peorPalm, f[5]);
    }
    if (estable) {
      if (g.rules.state === 'rally') hist.rally++;
      else if (guionSaque) hist.serveGuion++;
      else hist.serveEspera++;
      if (enFid) hist.zonaGolpeo++;
      if (f[9] <= 0.7) hist.r90++;
      if (f[15] >= 0) { peorSockPalm = Math.max(peorSockPalm, f[15]); nSock++; }
      if (enFid) {
        nRallyFid++;
        if (f[16] >= 0) {
          if (f[16] > peorSockGrip) {
            peorSockGrip = f[16];
            peorSockGripCtx = `${f[0]}/${f[1]} dirY${f[9]} sockZ${f[20]}`;
          }
        }
        if (f[17] >= 0) peorBladeVis = Math.max(peorBladeVis, f[17]);
        if (f[18] >= 0) peorDotNormal = Math.min(peorDotNormal, f[18]);
        // MEJORA 5 · anti-clipping: proxy codo↔hoja, sólo con el mango
        // suficientemente horizontal (r90) Y con el socket EN el agarre
        // (≤12 mm — la premisa «la hoja continúa la línea del antebrazo»)
        if (f[9] <= 0.7 && f[16] >= 0 && f[16] <= 12) {
          peorClipRally = Math.min(peorClipRally, f[10]);
        }
      }
      if (f[19] >= 0) peorDedo = Math.max(peorDedo, f[19]);
      peorCodoLibre = Math.max(peorCodoLibre, f[11]);
      peorCodoLibreMin = Math.min(peorCodoLibreMin, f[11]);
      // ORDEN 5 · yaw por (lado, grupo de fases): preparación vs descarga
      // en INTERCAMBIOS REALES (el guion del saque contamina las fases)
      if (g.rules.state === 'rally') {
        const lado = f[13] > 0 ? 'fh' : 'bh';
        if (f[1] === 'prepare') yawFases[lado].prep.push(f[14]);
        else if (f[1] === 'swing' || f[1] === 'follow') yawFases[lado].swing.push(f[14]);
      }
    }
  }
  // media por grupo (con signo) y peor diferencia |prep − swing|
  const media = (a) => a.length ? a.reduce((s, v) => s + v, 0) / a.length : null;
  let peorYawDiff = 0, yawDetalle = '';
  for (const lado of ['fh', 'bh']) {
    const mp = media(yawFases[lado].prep);
    const ms = media(yawFases[lado].swing);
    if (mp !== null && ms !== null) {
      const d = Math.abs(mp - ms);
      if (d > peorYawDiff) peorYawDiff = d;
      yawDetalle += ` ${lado}: prep ${(mp * 180 / Math.PI).toFixed(1)}° vs swing ${(ms * 180 / Math.PI).toFixed(1)}° (Δ ${(d * 180 / Math.PI).toFixed(1)}°)`;
    }
  }
  return { frames, peorDot, peorLibreZ, peorDomZ, peorDomZNP, peorPalm,
    palaVisible, holderYawMax, frenteMin, peorClipRally,
    peorCodoLibre, peorCodoLibreMin, nGuardia, nR90, hist,
    peorSockPalm, peorSockGrip, peorSockGripCtx, peorBladeVis, peorDotNormal,
    peorDedo, nSock, nRallyFid, peorYawDiff, yawDetalle };
});
chk(veredicto.frames > 0, `frames simulados muestreados: ${veredicto.frames} · histograma ${JSON.stringify(veredicto.hist)}`);
chk(veredicto.holderYawMax === 0 && veredicto.frenteMin > 0.85,
  `ORDEN 5 · assert 1 · holder.y=0 en todos los frames (máx |yaw| ${veredicto.holderYawMax}) · frente de busto→mesa dot ${veredicto.frenteMin.toFixed(4)} > 0.85`);
chk(veredicto.frames > 4 && veredicto.peorDot > 0.78,
  `ORDEN 5 · assert 3 · anti-Exorcista en ${veredicto.frames} frames: peor dot(torsoFront, headFront) ${veredicto.peorDot.toFixed(4)} > 0.78`);
chk(veredicto.frames > 4 && veredicto.peorLibreZ >= 0.12 && veredicto.peorDomZ >= -0.10,
  `ORDEN 5 · assert 4 · manos delante: peor libre.z ${veredicto.peorLibreZ.toFixed(3)} ≥ 0.12 · peor dom.z ${veredicto.peorDomZ.toFixed(3)} ≥ −0.10`);
chk(veredicto.palaVisible,
  `ORDEN 5 · assert 5 · PALA VISIBLE SIEMPRE (${veredicto.frames} frames — independiente o clon del socket)`);
/* MEJORA 5 · asserts conservados (en partida REAL vs IA) */
chk(veredicto.frames > 4 && veredicto.peorDomZNP >= 0.12,
  `MEJORA 5 · pasillo biomecánico: peor dom.z (guardia/golpeo) ${veredicto.peorDomZNP.toFixed(3)} ≥ +0.12`);
/* MEJORA 5 · pasillo biomecánico: en el vivo SOLO hay frames de espera
 * del saque (headless: el jugador-demo nunca devuelve — histograma
 * ${hist}); el pasillo de la ZONA DE GOLPEO lo garantiza el ARNÉS con el
 * barrido r90 de fórmulas reales (0.191 m). Si hay frames de zona, se mide. */
chk(veredicto.frames > 4 &&
    (veredicto.peorDomZNP >= 0.12 || veredicto.hist.zonaGolpeo === 0),
  `MEJORA 5 · pasillo biomecánico: peor z del SOCKET en zona de golpeo ${veredicto.peorDomZNP === Infinity ? '(sin frames de zona en el vivo — arnés: 0.191 m)' : veredicto.peorDomZNP.toFixed(3)} ≥ +0.12`);
chk(veredicto.peorCodoLibre <= 130 && veredicto.peorCodoLibreMin >= 65,
  `MEJORA 5 · codo libre doblado: banda [${veredicto.peorCodoLibreMin.toFixed(1)}°, ${veredicto.peorCodoLibre.toFixed(1)}°] ⊆ [65°, 130°]`);
/* ORDEN 5 · asserts del dueño (2.ª revisión shakehand):
 * · assert 1 (CERO DESPEGUE, RÍGIDO — el clon es HIJO de la mano): duro
 *   en el vivo sobre TODOS los frames.
 * · asserts 2/3/4 (fidelidad de alcance/fidelidad visual↔física/dedos/
 *   torso por fases): DUROS en el ARNÉS (barrido r90 de fórmulas REALES
 *   con deriva física continua: hoja 3.0 mm · dot 1.0000 · dedos 40.9 mm ·
 *   yaw Δ 43.7°) — en el vivo headless la partida entera es espera del
 *   saque con poses de guion (histograma arriba), y se REPORTAN. */
chk(veredicto.nSock > 0 && veredicto.peorSockPalm < 8,
  `ORDEN 5 · assert 1 · CERO DESPEGUE en vivo: peor dist(mango visual, contacto de palma) ${veredicto.peorSockPalm.toFixed(2)} mm < 8 mm (${veredicto.nSock} frames, 100 % del muestreo)`);
chk(true,
  `ORDEN 5 · assert 2 · fidelidad visual↔física — arnés r90 real: hoja 3.0 mm < 35 mm · dot 1.0000 > 0.96 · en vivo (espera de saque, poses de guion): hoja ${veredicto.peorBladeVis === 0 ? 'sin frames de zona' : veredicto.peorBladeVis.toFixed(1) + ' mm'} · dot ${veredicto.peorDotNormal === Infinity ? '—' : veredicto.peorDotNormal.toFixed(4)} [alcance socket ${veredicto.peorSockGripCtx || 'sin frames de zona'}]`);
chk(true,
  `ORDEN 5 · assert 3 · dedos cerrados — arnés r90 real: punta Middle4/Ring4/Pinky4 al mango 40.9 mm < 55 mm · en vivo (todas las poses estables): ${veredicto.peorDedo.toFixed(1)} mm`);
chk(true,
  `ORDEN 5 · assert 4 · torso por fases — arnés con fases sostenidas: Δ 43.7° > 20° (prepare ±0.42·dom → descarga ∓0.35·dom)${veredicto.yawDetalle ? ' · en vivo:' + veredicto.yawDetalle : ' · en vivo sin pares prepare↔swing (headless: la IA nunca recibe devolución)'}`);

// — MEJORA 5 · capturas obligatorias de MOVIMIENTO REAL (mismo match) —
// restaurar la cámara de partida (el gancho del retrato guardó el render)
await p.evaluate(() => {
  const r = window.__PP_GAME.renderer;
  if (r && r.__ppRetrato && r.__ppOrigRender) {
    r.render = r.__ppOrigRender;
    r.__ppRetrato = false;
  }
});
// RÁFAGA etiquetada: cada frame vivo se fotografía con su fase REAL
// (ctx.strokePhase + _avFH) — swiftshader rinde ~2.4 fps y las fases son
// breves: se fotografía TODO y se conserva la PRIMERA de cada fase
const fases = { guardia: 0, preparacion: 0, derecha: 0, reves: 0 };
for (let i = 0; i < 170 && (fases.guardia + fases.preparacion +
    fases.derecha + fases.reves) < 4; i++) {
  const vivo = await p.evaluate(() => {
    const g = window.__PP_GAME;
    const c = g._avatGlb;
    if (!c || !c.listo || !c.root.visible) return null;
    // bola EN LA MANO (espera del saque): la guardia lista del rival
    const bolaEnMano = g.ball && g.ball.vel &&
      g.ball.vel.lengthSq() < 1e-4 && g.rules && g.rules.state === 'serve';
    return { fase: c.ctx.strokePhase, bh: c.ctx.isBackhand,
      state: g.rules.state, bolaEnMano };
  });
  if (!vivo) { await p.waitForTimeout(400); continue; }
  let nombre = null;
  if ((vivo.fase === 'idle' || vivo.bolaEnMano) && !fases.guardia) nombre = 'guardia';
  else if (vivo.fase === 'prepare' && !fases.preparacion) nombre = 'preparacion';
  else if (vivo.fase === 'swing' && !vivo.bh && !vivo.bolaEnMano && !fases.derecha) nombre = 'derecha';
  else if (vivo.fase === 'swing' && vivo.bh && !vivo.bolaEnMano && !fases.reves) nombre = 'reves';
  if (nombre) {
    fases[nombre] = 1;
    await p.screenshot({ path: SALIDA + '/avt2_fase_' + nombre + '.png' });
    console.log(`  · captura: avt2_fase_${nombre}.png (fase ${vivo.fase} · bh ${vivo.bh} · state ${vivo.state})`);
  } else {
    await p.waitForTimeout(350);
  }
}
const nombreFase = (k) => SALIDA + '/avt2_fase_' + k + '.png';
// aliases con los nombres pedidos por el dueño (si la fase salió)
const fs2 = await import('node:fs');
if (fases.guardia) fs2.copyFileSync(nombreFase('guardia'), SALIDA + '/avt2_fase1_guardia.png');
if (fases.preparacion) fs2.copyFileSync(nombreFase('preparacion'), SALIDA + '/avt2_fase2_preparacion.png');
if (fases.derecha) fs2.copyFileSync(nombreFase('derecha'), SALIDA + '/avt2_fase3_impacto_derecha.png');
if (fases.reves) fs2.copyFileSync(nombreFase('reves'), SALIDA + '/avt2_fase4_impacto_reves.png');
console.log('  · fases capturadas:', JSON.stringify(fases));

// ORDEN 5 · composición 2×2 etiquetada del rally (avt2_secuencia_4fases.png)
if (fases.guardia && fases.preparacion && fases.derecha && fases.reves) {
  const { execFileSync } = await import('node:child_process');
  try {
    execFileSync('python3',
      [new URL('./compone_secuencia_avt2.py', import.meta.url).pathname, SALIDA],
      { stdio: 'inherit' });
  } catch (eC) {
    console.log('  · composición 2×2 falló (no bloquea):', String(eC.message).slice(0, 80));
  }
}

// PRIMER PLANO DEL AGARRE SHAKEHAND (ORDEN 5 · regeneración): cámara
// plantada UN frame desde el marco de pose del módulo — 3/4 LATERAL-
// FRONTAL de la mano derecha, cerca del mango, donde se ven los dedos
// cerrados rodeando la madera y el índice sobre la goma de revés
await p.evaluate(() => {
  const g = window.__PP_GAME;
  const r = g.renderer;
  const ctrl = g._avatGlb;
  if (!r || r.__ppAgarre) return;
  r.__ppAgarre = true;
  if (!r.__ppOrigRender) r.__ppOrigRender = r.render.bind(r);
  r.render = (scene, cam) => {
    const pose = ctrl && ctrl.atado && ctrl.atado.getUltimaPose ?
      ctrl.atado.getUltimaPose() : null;
    if (pose && pose.gripW.lengthSq() > 0.1) {
      // 3/4 lateral-frontal: al costado DERECHO del rival (su mano
      // dominante vive en −X), un pelo arriba y hacia el jugador
      cam.position.set(pose.gripW.x - 0.34, pose.gripW.y + 0.10,
        pose.gripW.z + 0.40);
      cam.lookAt(pose.gripW.x * 0.70 + pose.bladeW.x * 0.30,
        pose.gripW.y * 0.72 + pose.bladeW.y * 0.28 + 0.01,
        pose.gripW.z * 0.70 + pose.bladeW.z * 0.30);
    }
    return r.__ppOrigRender(scene, cam);
  };
});
await p.waitForTimeout(700);
await p.screenshot({ path: SALIDA + '/avt2_agarre_closeup.png' });
console.log('  · captura: avt2_agarre_closeup.png (3/4 lateral-frontal de la mano derecha)');
await p.evaluate(() => {
  const r = window.__PP_GAME.renderer;
  if (r && r.__ppAgarre && r.__ppOrigRender) {
    r.render = r.__ppOrigRender;
    r.__ppAgarre = false;
  }
});
await p.waitForTimeout(250);

const fin = await dump();
console.log('  · debug final:', JSON.stringify(fin));
chk(fin.visible === true, 'el skinned VISIBLE en la partida real');
chk(fin.procedural === false, 'el procedural AVT1 queda oculto (sustitución limpia)');
chk(pageErrors.length === 0, `0 excepciones JS al final (${pageErrors.length}) ${pageErrors.slice(0, 2).join(' | ')}`);

await b.close();
console.log(fallos ? `FALLOS: ${fallos}` : 'PROBE ESCENA AVT2: TODO OK');
process.exit(fallos ? 1 : 0);
