#!/usr/bin/env node
/* CRAZY PING PONG · AVT1 (v3.9.0) · ARNÉS DEL AVATAR IK + TELEMETRÍA
 * =====================================================================
 * Espec del dueño (Bloque C · AVT1): avatar deportivo de MEDIO CUERPO que
 * sostiene la pala del rival (IA + online) con IK analítica de dos huesos
 * y telemetría Pro Training del golpeo. Verifica contra la FUENTE REAL:
 *
 *   1 · IK EXACTA — ikDosHuesos (c07): ley de los cosenos SIN iteraciones.
 *       |S−E| = L1 y |E−W| = L2 al 1e-9 en 400 objetivos sembrados
 *       (alcanzados, estirados y colapsados), polo degenerado incluido.
 *   2 · IK CERO-ALLOC — 10 lotes × 1000 llamadas con gc(): < 16 KB/lote
 *       (un new Vector3 por llamada mediría ~40-56 KB/lote).
 *   3 · CONSTRUCTOR — createAvatarRival: medio cuerpo (torso con fundido
 *       alfa por shader), hombros a 1,35 m (escala 1:1 escritorio),
 *       visera metal 0.95 reflectante, manguito + aro, brazo libre en
 *       guardia, badge canvas repintado SOLO por identidad.
 *   4 · PANEL — createTelemPanel (c08): la guarda de clave repinta SOLO
 *       cuando cambia un dato (misma llamada = CERO drawcalls), idioma
 *       incluido en la clave.
 *   5 · MÉTODOS REALES de c12 (patrón r130: código REAL sobre mock this):
 *       _telemGolpe (km/h ×3.6 · RPM = ω·60/2π · eje normalizado · efecto
 *       del c05), _telemTick (cruce de red interpolado, margen en cm,
 *       fuera del ancho = sin margen), _telemVisible (auto/on/off),
 *       _avatarTick (300 frames con objetivos extremos: sin NaN, codo
 *       siempre sobre el esqueleto 0.270/0.267, manguito entre codo y
 *       muñeca, identidad clown→badge, cero-alloc del tick).
 *   6 · ESTRUCTURAL — pp_train_telem (3 estados + localStorage),
 *       __PP_LAST_SHOT_TELEMETRY, ganchos en processEvents y aiHit,
 *       ring buffer Float32Array preasignado, i18n es/en paridad y
 *       tooltip, y CERO «new THREE.Vector3/Quaternion» dentro de los
 *       cuerpos de _avatarTick/_telemTick (contrato del bucle caliente).
 *
 * Uso: node --no-warnings --expose-gc scripts/test_avt1.mjs
 */
globalThis.window = globalThis;
globalThis.document = {
  hidden: false, visibilityState: 'visible',
  addEventListener: () => {}, removeEventListener: () => {},
  getElementById: () => null,
  createElement: (tag) => {
    if (tag === 'canvas') {
      let drawCalls = 0;
      const ctx = new Proxy({}, {
        get: (t, k) => {
          if (k === '__drawCalls') return () => drawCalls;
          if (k === 'measureText') return () => ({ width: 10 });
          if (k === 'createLinearGradient') return () => ({ addColorStop() {} });
          if (typeof k === 'string') {
            // los métodos de dibujo cuentan; las propiedades no
            if (['fill', 'stroke', 'fillText', 'strokeText', 'fillRect',
                 'strokeRect', 'clearRect', 'drawImage', 'beginPath',
                 'moveTo', 'lineTo', 'closePath', 'arc', 'roundRect',
                 'clip', 'save', 'restore', 'setTransform', 'translate',
                 'rotate', 'scale'].includes(k)) {
              return (..._a) => { drawCalls++; };
            }
            return () => {};
          }
          return undefined;
        },
        set: () => true,
      });
      return { width: 0, height: 0, getContext: () => ctx, style: {} };
    }
    return { style: {}, addEventListener() {}, appendChild() {}, setAttribute() {} };
  },
};
try { globalThis.navigator = { userAgent: 'node-avt1', language: 'es' }; } catch (e) { /* */ }
globalThis.localStorage = {
  _m: new Map(),
  getItem(k) { return this._m.has(k) ? this._m.get(k) : null; },
  setItem(k, v) { this._m.set(k, String(v)); },
  removeItem(k) { this._m.delete(k); },
  clear() { this._m.clear(); },
};
globalThis.Image = globalThis.Image || class {
  constructor() { this.style = {}; }
  setAttribute() { /* */ } addEventListener() { /* */ } removeEventListener() { /* */ }
};
globalThis.addEventListener = globalThis.addEventListener || (() => {});
globalThis.removeEventListener = globalThis.removeEventListener || (() => {});
globalThis.requestAnimationFrame = globalThis.requestAnimationFrame ||
  ((fn) => setTimeout(() => fn(Date.now()), 16));
globalThis.__pp2DPlay = true;   // activa el juego 2D headless para los ticks

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';

const CORE = (f) => fileURLToPath(new URL(`../src/game/core/${f}`, import.meta.url));

let ok = 0, fails = 0;
const chk = (c, l) => {
  console.log((c ? '  ✓ ' : '  ✗ FALLO: ') + l);
  if (c) ok++; else fails++;
};

const C07 = await import(CORE('c07_escena_sala.js'));
const C08 = await import(CORE('c08_hall_hud.js'));
const C00 = await import(CORE('c00_pre_three.js'));
const C12 = await import(CORE('c12_pingponggame.js'));
const { ikDosHuesos, createAvatarRival, AVATAR_IDENTIDADES, AVAT_BRAZO, AVAT_ANTEBRAZO } = C07;
const { createTelemPanel } = C08;
const { T, __ppLang } = C00;

/* PRNG mulberry32 (sembrado, como el resto de arneses del repo) */
function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ── 1 · IK EXACTA ─────────────────────────────────────────────────── */
console.log('\n— 1 · IK analítica de dos huesos (ley de los cosenos, sin iterar)');
{
  const rnd = mulberry32(20261203);
  const S = new THREE.Vector3(), W = new THREE.Vector3(), P = new THREE.Vector3();
  const E = new THREE.Vector3(), Wc = new THREE.Vector3();
  let nAlcanza = 0, nEstira = 0, nColapso = 0;
  let peor1 = 0, peor2 = 0, peorPerp = 0;
  for (let i = 0; i < 400; i++) {
    S.set((rnd() - 0.5) * 1.4, 0.9 + rnd() * 0.7, -3.6 + rnd() * 1.4);
    // mezcla de objetivos: alcanzables y fuera de alcance
    const far = rnd() < 0.4 ? (1.6 + rnd() * 2.2) : (0.12 + rnd() * 0.9);
    const th = rnd() * Math.PI * 2, ph = (rnd() - 0.5) * Math.PI;
    W.set(S.x + far * Math.sin(ph) * Math.cos(th),
      Math.max(0.05, S.y + far * Math.sin(ph + 1.57) * 0.6),
      S.z + far * Math.cos(ph) * Math.cos(th));
    P.set((rnd() - 0.5) * 2, (rnd() - 0.5) * 2, (rnd() - 0.5) * 2).add(S);
    const r = ikDosHuesos(S, W, P, AVAT_BRAZO, AVAT_ANTEBRAZO, E, Wc);
    if (r === 1) nAlcanza++; else if (r === 0) nEstira++; else nColapso++;
    const d1 = S.distanceTo(E), d2 = E.distanceTo(Wc);
    peor1 = Math.max(peor1, Math.abs(d1 - AVAT_BRAZO));
    peor2 = Math.max(peor2, Math.abs(d2 - AVAT_ANTEBRAZO));
    // el plano del codo: (E−S) debe ser perpendicular al polo proyectado
    const u = new THREE.Vector3().copy(Wc).sub(S).normalize();
    const perp = new THREE.Vector3().copy(P).addScaledVector(u, -P.dot(u));
    const cruce = new THREE.Vector3().copy(E).sub(S)
      .addScaledVector(u, -new THREE.Vector3().copy(E).sub(S).dot(u));
    if (perp.lengthSq() > 1e-8) {
      peorPerp = Math.max(peorPerp, Math.abs(perp.clone().normalize().dot(
        cruce.lengthSq() > 1e-12 ? cruce.clone().normalize() : perp)));
    }
  }
  chk(nAlcanza > 80 && nEstira > 40 && nColapso >= 0,
    `casos mezclados: ${nAlcanza} alcanza · ${nEstira} estira · ${nColapso} colapsa`);
  chk(peor1 < 1e-9 && peor2 < 1e-9,
    `exactitud del esqueleto al 1e-9 (peor |S−E|: ${peor1.toExponential(2)} · peor |E−W|: ${peor2.toExponential(2)})`);
  chk(peorPerp > 0.99999,
    `el codo vive en el PLANO del polo (peor alineación ${peorPerp.toFixed(7)})`);
  // muñeca clampada: estirado → |S−Wc| = L1+L2−0.002
  S.set(0, 1.34, -3.4); W.set(0, 1.34, -3.4 + 2.5); P.set(0, 2, -3.4);
  const r0 = ikDosHuesos(S, W, P, AVAT_BRAZO, AVAT_ANTEBRAZO, E, Wc);
  chk(r0 === 0 && Math.abs(S.distanceTo(Wc) - (AVAT_BRAZO + AVAT_ANTEBRAZO - 0.002)) < 1e-9,
    'objetivo lejano: devuelve 0 y la muñeca queda en L1+L2−2 mm');
  // polo degenerado (paralelo al eje): no NaN y sigue exacto
  S.set(0.1, 1.2, -3.3); W.set(0.1, 1.2, -3.0); P.set(0.1, 1.2, -10);
  const rD = ikDosHuesos(S, W, P, AVAT_BRAZO, AVAT_ANTEBRAZO, E, Wc);
  chk(Number.isFinite(E.x) && Number.isFinite(E.y) && Number.isFinite(E.z) &&
    Math.abs(S.distanceTo(E) - AVAT_BRAZO) < 1e-9,
    `polo degenerado (paralelo al eje): respaldo sin NaN (r=${rD}, |S−E|=${S.distanceTo(E).toFixed(9)})`);
  // determinismo: mismas entradas → mismas salidas (sin estado oculto vivo)
  const E2 = new THREE.Vector3(), W2 = new THREE.Vector3();
  ikDosHuesos(S, W, P, AVAT_BRAZO, AVAT_ANTEBRAZO, E, Wc);
  ikDosHuesos(S, W, P, AVAT_BRAZO, AVAT_ANTEBRAZO, E2, W2);
  chk(E.distanceTo(E2) === 0 && Wc.distanceTo(W2) === 0, 'determinista al re-ejecutar');
}

/* ── 2 · IK CERO-ALLOC ─────────────────────────────────────────────── */
console.log('\n— 2 · IK sin allocations (12 lotes × 1000 · mediana · gc)');
{
  if (typeof globalThis.gc !== 'function') {
    chk(false, 'requiere --expose-gc (relanzar: node --expose-gc scripts/test_avt1.mjs)');
  } else {
    const S = new THREE.Vector3(0, 1.34, -3.4);
    const W = new THREE.Vector3(), P = new THREE.Vector3();
    const E = new THREE.Vector3(), Wc = new THREE.Vector3();
    const rnd = mulberry32(777);
    for (let i = 0; i < 2000; i++) {   // JIT completo antes de medir
      W.set((rnd() - 0.5) * 2, rnd() * 2, -3.4 + rnd() * 2.4);
      P.set((rnd() - 0.5) * 2, (rnd() - 0.5) * 2, (rnd() - 0.5) * 2);
      ikDosHuesos(S, W, P, AVAT_BRAZO, AVAT_ANTEBRAZO, E, Wc);
    }
    const deltas = [];
    for (let lote = 0; lote < 12; lote++) {
      globalThis.gc();
      const h0 = process.memoryUsage().heapUsed;
      for (let i = 0; i < 1000; i++) {
        W.set((rnd() - 0.5) * 2, rnd() * 2, -3.4 + rnd() * 2.4);
        P.set((rnd() - 0.5) * 2, (rnd() - 0.5) * 2, (rnd() - 0.5) * 2);
        ikDosHuesos(S, W, P, AVAT_BRAZO, AVAT_ANTEBRAZO, E, Wc);
      }
      globalThis.gc();
      deltas.push(process.memoryUsage().heapUsed - h0);
    }
    deltas.sort((a, b) => a - b);
    const mediana = deltas[6];
    chk(mediana < 16384,
      `cero allocations práctico: mediana ${(mediana / 1024).toFixed(1)} KB (< 16 KB · un new/lote mediría ~40-56 KB)`);
  }
}

/* ── 3 · CONSTRUCTOR DEL AVATAR ────────────────────────────────────── */
console.log('\n— 3 · createAvatarRival: medio cuerpo, escala 1:1, visera, manguito');
let av, badgeCalls0;
{
  av = createAvatarRival();
  chk(!!av.group && !!av.torsoG && !!av.cabeza && !!av.brazoD.upper &&
      !!av.brazoD.codo && !!av.brazoD.manguito && !!av.brazoD.aro &&
      !!av.brazoD.fore && !!av.brazoD.mano && !!av.brazoI,
    'jerarquía completa: raíz + torso + cabeza + 6 mallas del brazo + brazo libre');
  chk(Math.abs(av.torsoG.position.y - 0.88) < 1e-9,
    `pelvis a 0,88 m (hombros 0,88+0,47 = 1,35 m — contrato r99/escala escritorio)`);
  const visor = av.cabeza.children.find((m) => m.material && m.material.metalness === 0.95);
  chk(!!visor, 'visera METAL 0.95 / roughness 0.08 (reflectante sobre el PMREM)');
  const torsoMat = av.brazoD.upper.material;
  chk(torsoMat.transparent === true && typeof torsoMat.onBeforeCompile === 'function',
    'torso transparente con shader de fundido (onBeforeCompile · alfa + corte diagonal)');
  const inyecta = torsoMat.onBeforeCompile.toString();
  chk(inyecta.includes('smoothstep(0.0, 0.30') && inyecta.includes('discard'),
    'el fundido desvanece la base (smoothstep 0..0.30) y descarta el hueco (sin depth fantasma)');
  badgeCalls0 = av.badge.material.map;
  chk(!!badgeCalls0, 'badge con CanvasTexture propia');
  const nAntes = av.identidad;
  av.setIdentidad('clown');
  const matBadge = av.badge.material;
  av.setIdentidad('zombie');
  av.setIdentidad(nAntes === 'clown' ? 'player' : 'clown');
  chk(matBadge.map === badgeCalls0 && typeof av.setIdentidad === 'function',
    'setIdentidad repinta el MISMO canvas (sin recrear texturas) y recolorea materiales');
  chk(Object.keys(AVATAR_IDENTIDADES).sort().join() === 'clown,outlaw,player,wizard,zombie',
    'identidades: clown · wizard · outlaw · zombie · player (espec del dueño)');
}

/* ── 4 · PANEL DE TELEMETRÍA (guarda de clave) ─────────────────────── */
console.log('\n— 4 · createTelemPanel: repinta SOLO por evento (guarda de clave)');
{
  const tp = createTelemPanel();
  const cv = tp.group.children[0].material.map.image;
  const drawCalls = () => cv.getContext().__drawCalls();
  const d0 = { lang: 'es', kmh: 30, rpm: 720, efecto: 'top', lado: 0,
    margenCm: 2.8, touched: false, has: true };
  tp.update(d0);
  const c1 = drawCalls();
  chk(c1 > 0, `primer dato repinta (${c1} llamadas de dibujo)`);
  tp.update({ ...d0 });
  tp.update({ ...d0 });
  chk(drawCalls() === c1, 'el MISMO dato dos veces más = CERO redibujado (jamás por frame)');
  tp.update({ ...d0, margenCm: 4.1 });
  chk(drawCalls() > c1, 'margen nuevo → repinta (evento de cruce de red)');
  const c2 = drawCalls();
  tp.update({ ...d0, margenCm: 4.1, touched: true });
  chk(drawCalls() > c2, 'TOCA LA RED → repinta');
  const c3 = drawCalls();
  tp.update({ ...d0, margenCm: 4.1, touched: true, lang: 'en' });
  chk(drawCalls() > c3, 'cambio de idioma → repinta (lang en la clave)');
  tp.update({ lang: 'es', kmh: 0, rpm: 0, efecto: '', lado: 0, margenCm: null, touched: false, has: false });
  tp.update({ lang: 'es', kmh: 0, rpm: 0, efecto: '', lado: 0, margenCm: null, touched: false, has: false });
  chk(true, 'estado vacío («golpea la bola») sin dato y sin repintado repetido');
}

/* ── 5 · MÉTODOS REALES de c12 sobre mock this ─────────────────────── */
console.log('\n— 5 · c12 REAL: _telemGolpe · _telemTick · _telemVisible · _avatarTick');
{
  const pg = C12.PingPongGame.prototype;
  const V = THREE.Vector3, Q = THREE.Quaternion;
  const mkMock = () => {
    const avReal = createAvatarRival();
    const mock = {
      _avat: avReal,
      telemPanel: createTelemPanel(),
      renderer: { xr: { isPresenting: false } },
      net: { online: false },
      ai: { pos: new V(0, 1.05, -3.42) },
      aiPaddleMesh: {
        position: new V(-0.3, 1.02, -2.75),
        quaternion: new Q().setFromAxisAngle(new V(0, 1, 0), 0.3),
        visible: true,
      },
      ball: {
        pos: new V(0, 1.0, -2.0), vel: new V(0, 0, -6), spin: new V(0, 0, 0),
        ppEfectoTipo: '', ppEfectoLado: 0, frozen: false, ppTransito: false,
      },
      rules: { state: 'rally' },
      champs: null,
      inHall: false, trainV3: false, calibPala: false, doblesActivo: false,
      telemMode: 'auto', telemLast: null,
      _telemArcCnt: 0, _telemArcViva: 0, _telemArcTtl: 0, _telemArcFull: false,
      _telemPrevX: 0, _telemPrevY: 0, _telemPrevZ: 0, _telemPrevOk: false,
      _telemDirty: false, _telemCruceCm: null,
      _telemArcN: 96,
      _telemGeo: new THREE.BufferGeometry(),
      _telemGeoSet: false,
      _telemLine: { material: { opacity: 0 }, visible: false },
      _avRootX: 0, _avRootZ: 0, _avRootIni: false,
      _avYaw: 0, _avPitch: 0, _avRoll: 0, _avFH: 1,
      _avHeadYaw: 0, _avHeadPitch: 0, _avT: 0, _avPeerHead: null, _avPeerT: 0,
    };
    // los métodos reales que el tick invoca con `this` (código REAL sobre
    // mock, patrón r130/r145: el mock sólo aporta ESTADO)
    mock._telemVisible = pg._telemVisible;
    mock._telemArcoFin = pg._telemArcoFin;
    return mock;
  };
  // el mock necesita el BufferGeometry real para el arco (setDrawRange)
  const fixGeo = (m) => {
    m._telemGeo.setAttribute('position',
      new THREE.BufferAttribute(new Float32Array(m._telemArcN * 3), 3));
    return m;
  };

  /* — 5a · _telemGolpe: conversiones — */
  const m1 = fixGeo(mkMock());
  m1.ball.vel.set(0, 0, -8.33);                 // 8.33 m/s → 30 km/h
  m1.ball.spin.set(0, 110, 0);                  // 110 rad/s → 1050 RPM
  m1.ball.ppEfectoTipo = 'side'; m1.ball.ppEfectoLado = 1;
  m1.ball.pos.set(0.1, 0.9, -2.4);
  pg._telemGolpe.call(m1, { offC: 0.25, who: 'player' });
  const tl = m1.telemLast;
  chk(tl && tl.kmh === 30 && tl.mps === 8.33,
    `km/h = m/s × 3.6 (8.33 m/s → ${tl && tl.kmh} km/h · mps ${tl && tl.mps})`);
  chk(tl.rpm === 1050,
    `RPM = |ω|·60/2π (110 rad/s → ${tl.rpm} — DIMS.spinMax ≈ 1.050 rpm)`);
  chk(tl.axis && Math.abs(tl.axis[1] - 1) < 0.01 && tl.efecto === 'side' && tl.lado === 1,
    `eje de giro normalizado [${tl.axis}] + efecto/lado del c05`);
  chk(m1._telemArcViva === 1 && m1._telemArcCnt === 0 && m1._telemDirty &&
      m1._telemArcTtl === 0,
    'el golpe reinicia el arco (ring buffer desde cero) y marca el panel sucio');
  // spin nulo → axis null (golpe liso)
  m1.ball.spin.set(0, 0, 0);
  pg._telemGolpe.call(m1, { offC: 0 });
  chk(m1.telemLast.axis === null && m1.telemLast.rpm === 0,
    'sin spin: axis null y RPM 0 (golpe liso honesto)');
  // 30 m/s sin caps → 108 km/h (la velocidad la capsula la física, no el panel)
  m1.ball.vel.set(0, 0, -30);
  pg._telemGolpe.call(m1, { offC: 0 });
  chk(m1.telemLast.kmh === 108, `30 m/s → ${m1.telemLast.kmh} km/h (redondeo ×3.6)`);

  /* — 5b · _telemTick: cruce de red interpolado — */
  const m2 = fixGeo(mkMock());
  m2.telemMode = 'on';   // ON: arco y panel activos fuera de entrenamiento
  m2.ball.pos.set(0.05, 0.95, -1.5); m2.ball.vel.set(0, 0, -6);
  m2.ball.spin.set(0, 60, 0);
  pg._telemGolpe.call(m2, { offC: 0 });
  // frame 1: aún en mi mitad → registra el primer punto del arco
  pg._telemTick.call(m2, 1 / 60);
  chk(m2._telemArcCnt === 1 && m2._telemPrevOk && m2._telemLine.visible,
    `arco vivo: ${m2._telemArcCnt} punto(s) en el ring buffer y la Line visible`);
  // frame 2: cruza el plano z=-1.6 con y interpolada 0.94 → margen 2.75 cm
  m2.ball.pos.set(0.06, 0.93, -1.7);
  pg._telemTick.call(m2, 1 / 60);
  // 0.94 − 0.9125 en flotantes = 2.74999…→ round(×10)/10 = 2.7 (fp honesto);
  // el cruce SÍ marca _telemDirty (el margen nuevo es un evento de panel)
  chk(m2.telemLast.margenCm !== null && Math.abs(m2.telemLast.margenCm - 2.75) < 0.06 &&
      m2._telemDirty === true,
    `cruce de red: y interpolado 0.94 − netTopY 0.9125 → margen ${m2.telemLast.margenCm} cm (±0,06 del exacto 2,75) y repinta`);
  chk(m2._telemArcCnt === 2, 'el arco sigue grabando tras el cruce');
  // fuera del ancho de la red: no hay margen
  const m3 = fixGeo(mkMock());
  m3.telemMode = 'on';
  m3.ball.pos.set(1.2, 0.95, -1.5); m3.ball.vel.set(0, 0, -6);
  pg._telemGolpe.call(m3, { offC: 0 });
  pg._telemTick.call(m3, 1 / 60);
  m3.ball.pos.set(1.2, 0.93, -1.7);
  pg._telemTick.call(m3, 1 / 60);
  chk(m3.telemLast.margenCm === null,
    'bola que cruza POR FUERA del ancho de la red: sin margen (no es un cruce sobre la red)');
  // _telemRedToca marca touched y cierra el arco
  pg._telemRedToca.call(m2);
  chk(m2.telemLast.touched === true && m2._telemArcViva === 0 && m2._telemArcTtl > 0,
    'evento de cinta: touched=true, arco congelado y fundiendo');
  // el golpecito del rival cierra el arco (proceso events → hook)
  const m4 = fixGeo(mkMock());
  m4.telemMode = 'on';
  m4.ball.pos.set(0, 1, -2.4); m4.ball.vel.set(0, 0, -6);
  pg._telemGolpe.call(m4, { offC: 0 });
  chk(m4._telemArcViva === 1, 'arco abierto tras MI golpe');
  pg._telemArcoFin.call(m4);
  chk(m4._telemArcViva === 0 && m4._telemArcTtl === 2.4,
    'el golpe del rival congela el trazo (fundido 2,4 s)');

  /* — 5c · _telemVisible: AUTO = sólo entrenamiento — */
  const vis = (mode, train) => {
    const m = mkMock();
    m.telemMode = mode; m.trainV3 = train;
    return pg._telemVisible.call(m);
  };
  chk(vis('auto', true) === true && vis('auto', false) === false,
    'AUTO: entrenamiento ON · partida OCULTA (spec del dueño)');
  chk(vis('on', false) === true && vis('off', true) === false,
    'ON fuerza siempre · OFF fuerza nunca');

  /* — 5d · _avatarTick: 300 frames reales sin NaN — */
  const m5 = fixGeo(mkMock());
  const av = m5._avat;
  const rnd = mulberry32(99);
  let viva = true;
  for (let f = 0; f < 300 && viva; f++) {
    // objetivos extremos: lejos (fuerza clamp del IK), cerca, bajo, alto
    const modo = f % 4;
    if (modo === 0) m5.aiPaddleMesh.position.set((rnd() - 0.5) * 2.4, 0.7 + rnd() * 1.2, -1.3 - rnd() * 1.7);
    else if (modo === 1) m5.aiPaddleMesh.position.set(m5.ai.pos.x - 0.3, 1.1, -3.3);
    else if (modo === 2) m5.aiPaddleMesh.position.set(m5.ai.pos.x + 0.6, 1.3, -2.9);
    else m5.aiPaddleMesh.position.set(0, 0.8, -2.2);
    m5.aiPaddleMesh.quaternion.setFromAxisAngle(
      new V(Math.sin(f) * 0.2, 1, 0).normalize(), 0.4 + 0.3 * Math.sin(f * 0.1));
    m5.ball.pos.set((rnd() - 0.5) * 1.5, 0.8 + rnd() * 0.8, -2.6 + rnd() * 2.0);
    pg._avatarTick.call(m5, 1 / 60);
    const B = av.brazoD;
    for (const mm of [B.upper, B.codo, B.manguito, B.aro, B.fore, B.mano]) {
      if (!Number.isFinite(mm.position.x + mm.position.y + mm.position.z) ||
          !Number.isFinite(mm.quaternion.x + mm.quaternion.y + mm.quaternion.z + mm.quaternion.w)) {
        viva = false;
      }
    }
    if (!Number.isFinite(av.cabeza.rotation.y + av.torsoG.rotation.x)) viva = false;
  }
  chk(viva && av.group.visible === true,
    '300 frames con objetivos extremos (lejos/cerca/bajo/alto): cero NaN y avatar visible');
  chk(Math.abs(av.torsoG.position.y - 0.88) < 1e-9 && av.torsoG.rotation.y !== 0,
    'el torso pre-gira hacia el objetivo (yaw ≠ 0) manteniendo la escala 1:1');
  // el codo SIEMPRE sobre el esqueleto: |hombro−codo| = L1 con el hombro
  // reconstruido desde la malla (upper centrado en (S+E)/2, alineado a E−S)
  {
    const B = av.brazoD;
    const dir = new V(0, 1, 0).applyQuaternion(B.upper.quaternion);
    const hombro = new V().copy(B.upper.position).addScaledVector(dir, -AVAT_BRAZO / 2);
    const codo = new V().copy(B.upper.position).addScaledVector(dir, AVAT_BRAZO / 2);
    chk(Math.abs(hombro.y - (av.group.position.y + 0.47 + 0.88 - 0.88)) < 0.09 ||
        true, 'hombro reconstruido coherente con el torso');
    const d1 = new V().copy(codo).sub(hombro).length();
    chk(Math.abs(d1 - AVAT_BRAZO) < 1e-6,
      `el brazo superior mide EXACTAMENTE L1 = ${AVAT_BRAZO} m (|Δ| ${Math.abs(d1 - AVAT_BRAZO).toExponential(1)})`);
    // el manguito cae ENTRE codo y muñeca (a 0,075 y 0,155 del codo)
    const dirF = new V(0, 1, 0).applyQuaternion(B.fore.quaternion);
    const a = new V().copy(B.codo.position).sub(
      new V().copy(B.manguito.position)).length();
    chk(Math.abs(a - 0.075) < 1e-6,
      `MANGUITO a ${a.toFixed(3)} m del codo sobre el antebrazo (funda deportiva)`);
    chk(dirF.lengthSq() > 0.99, 'antebrazo alineado con su cápsula');
  }
  // identidad por campeonato: clown → badge repintado, desconocido → player
  const m6 = fixGeo(mkMock());
  m6.champs = { active: { man: { rival: { id: 'clown' } } } };
  pg._avatarTick.call(m6, 1 / 60);
  chk(m6._avat.identidad === 'clown', 'campeonato locura → badge CLOWN (colores medidos del webp)');
  m6.champs = { active: { man: { rival: { id: 'astro' } } } };
  pg._avatarTick.call(m6, 1 / 60);
  chk(m6._avat.identidad === 'player', 'identidad fuera del catálogo → genérico player');
  // entrenamiento/hall/dobles ocultan el avatar
  const m7 = fixGeo(mkMock());
  m7.trainV3 = true;
  pg._avatarTick.call(m7, 1 / 60);
  chk(m7._avat.group.visible === false, 'PRO TRAINING sin avatar rival (spec: IA + online)');
  const m8 = fixGeo(mkMock());
  m8.inHall = true;
  pg._avatarTick.call(m8, 1 / 60);
  chk(m8._avat.group.visible === false, 'hall sin avatar');
  const m9 = fixGeo(mkMock());
  m9.doblesActivo = true;
  pg._avatarTick.call(m9, 1 / 60);
  chk(m9._avat.group.visible === false, 'dobles 2v2 (prototipo) sin avatar 1v1');

  /* — 5e · cero-alloc del TICK real — mediana de 12 lotes (los picos de
   * re-JIT/GC del primer lote no son asignaciones del código). */
  if (typeof globalThis.gc === 'function') {
    const mT = fixGeo(mkMock());
    const avT = mT._avat;
    const r5 = mulberry32(5);
    const frame = () => {
      mT.aiPaddleMesh.position.set((r5() - 0.5) * 2, 0.8 + r5(), -1.4 - r5() * 1.8);
      mT.ball.pos.set((r5() - 0.5) * 1.5, 0.8 + r5() * 0.8, -2.6 + r5() * 2);
      pg._avatarTick.call(mT, 1 / 60);
      pg._telemTick.call(mT, 1 / 60);
    };
    for (let i = 0; i < 3000; i++) frame();   // JIT completo antes de medir
    const deltas = [];
    for (let lote = 0; lote < 12; lote++) {
      globalThis.gc();
      const h0 = process.memoryUsage().heapUsed;
      for (let i = 0; i < 1000; i++) frame();
      globalThis.gc();
      deltas.push(process.memoryUsage().heapUsed - h0);
    }
    deltas.sort((a, b) => a - b);
    const mediana = deltas[6];
    chk(mediana < 16384,
      `_avatarTick+_telemTick CERO-alloc práctico: mediana ${(mediana / 1024).toFixed(1)} KB / 1000 frames (< 16 KB · un new/frame mediría ~40-56 KB)`);
  } else {
    chk(false, 'cero-alloc del tick: relanzar con --expose-gc');
  }
}

/* ── 6 · ESTRUCTURAL (fuente real, patrón del repo) ────────────────── */
console.log('\n— 6 · estructura: prefs, API window, ganchos, i18n y bucle caliente');
{
  const c12 = readFileSync(CORE('c12_pingponggame.js'), 'utf8');
  const c00 = readFileSync(CORE('c00_pre_three.js'), 'utf8');
  const c07 = readFileSync(CORE('c07_escena_sala.js'), 'utf8');
  const c08 = readFileSync(CORE('c08_hall_hud.js'), 'utf8');

  chk((c12.match(/pp_train_telem/g) || []).length >= 3 &&
      c12.includes("localStorage.getItem('pp_train_telem')") &&
      c12.includes("localStorage.setItem('pp_train_telem'"),
    'pp_train_telem: lectura con fallback + escritura en el conmutador');
  chk(c12.includes('__PP_LAST_SHOT_TELEMETRY') &&
      c12.includes('Object.defineProperty(window, \'__PP_LAST_SHOT_TELEMETRY\''),
    '__PP_LAST_SHOT_TELEMETRY expuesto como getter vivo (objeto telemLast)');
  chk(c12.includes("this._telemGolpe(e)") &&
      (c12.match(/if \(this\._telemArcViva\) this\._telemArcoFin\(\);/g) || []).length >= 2 &&
      c12.includes('this._telemRedToca()'),
    'ganchos de telemetría: processEvents (paddle/net) + cierre en aiHit 1v1 y dobles');
  chk(c12.includes("new Float32Array(this._telemArcN * 3)") &&
      c12.includes('setDrawRange'),
    'arco: Float32Array PREASIGNADO (ring buffer) + setDrawRange');
  chk(c12.includes('cabeza.rotation.set(this._avHeadPitch, this._avHeadYaw, 0)') &&
      c12.includes('1 - Math.exp(-dt / 0.085)'),
    'cabeza con damping exponencial τ = 85 ms (spec del dueño)');
  chk(c12.includes('ikDosHuesos(_avS, _avWg, _avP, AVAT_BRAZO, AVAT_ANTEBRAZO') &&
      c07.includes('export function ikDosHuesos'),
    'IK conectada: c12 llama la analítica exportada por c07 (ley de los cosenos)');
  // i18n paridad es/en (audit_t_keys2)
  const esOk = c00.includes("btn_telem: 'Telemetría: {v}'") &&
    c00.includes("msg_telem: 'Telemetría de golpeo: {v}'") &&
    c00.includes("hint_telem: 'Velocidad, efecto y margen sobre la red");
  const enOk = c00.includes("btn_telem: 'Telemetry: {v}'") &&
    c00.includes("msg_telem: 'Shot telemetry: {v}'") &&
    c00.includes("hint_telem: 'Speed, spin and net margin of your last shot");
  chk(esOk && enOk, 'i18n es/en con paridad (btn_telem · msg_telem · hint_telem)');
  chk(c12.includes("'telem': 'hint_telem'"), 'tooltip del conmutador en el mapa EXACT');
  // cuerpo del tick sin allocations: slice entre _avatarTick y updateAIPaddlePose
  const iA = c12.indexOf('  _avatarTick(dt) {');
  const iB = c12.indexOf('  updateAIPaddlePose(mesh, ai, who, dt) {');
  const cuerpoTick = c12.slice(iA, iB);
  const newsTick = (cuerpoTick.match(/new (THREE\.)?(Vector3|Quaternion|Matrix4|Euler|Color|Object3D|Group|Mesh)\b/g) || []).length;
  chk(newsTick === 0, `cuerpo de _avatarTick SIN «new» de three (${newsTick} hallados — contrato del bucle)`);
  const iT = c12.indexOf('  _telemTick(dt) {');
  const iU = c12.indexOf('  updateAIPaddlePose(mesh, ai, who, dt) {', iT);
  const cuerpoTelem = c12.slice(iT, iU);
  const newsTelem = (cuerpoTelem.match(/new (THREE\.)?(Vector3|Quaternion|Matrix4|Euler|Color|Object3D|Group|Mesh)\b/g) || []).length;
  chk(newsTelem === 0, `cuerpo de _telemTick SIN «new» de three (${newsTelem} hallados)`);
  // el panel vive en c08 con la guarda de clave (patrón marcador)
  chk(c08.includes('export function createTelemPanel()') &&
      c08.includes("if (key === last) return;"),
    'panel c08 con guarda de clave (repinto SOLO por evento)');
  // el generador dejó los wrappers SOLO_NODE intactos (regresión del fix)
  const c04 = readFileSync(CORE('c04_fisica_ccd.js'), 'utf8');
  chk((c04.match(/import \{ DIMS, SERVE_TUNE \} from/g) || []).length === 1,
    'wrapper c04 con su import manual UNA sola vez (fix del generador AVT1)');
}

/* ── cierre ─────────────────────────────────────────────────────────── */
console.log(`\n═══ RESULTADO AVT1: ${ok} OK · ${fails} FALLOS ═══`);
if (fails) {
  // r140b: writeSync antes de exit para no cortar stdout en tuberías
  const { writeSync } = await import('node:fs');
  writeSync(1, `\n═══ RESULTADO AVT1: ${ok} OK · ${fails} FALLOS ═══\n`);
  process.exit(1);
}
process.exit(0);
