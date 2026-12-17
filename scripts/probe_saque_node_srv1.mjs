/* SRV1 · sondeo Node (fuente REAL c04/c05): por qué el SERVE_LAB conecta
 * desde 5 cm. Se calibra PADDLE_GEOM con los valores medidos del GLB y se
 * traza el barrido EXACTO (SDFs exportados + _solidHit) para la pose del
 * lab (yaw 180 · pala (0.30,1.05,−0.60) · swing −2.6 m/s).              */
import * as THREE from 'three';

/* patrón del repo: globals del navegador los aporta el arnés (ANTES de
 * importar los módulos del juego — c00/c02 los leen al cargar) */
globalThis.window = globalThis.window || globalThis;

const { c04, c05, DIMS, SERVE_TUNE } = await (async () => {
  const m4 = await import('../src/game/core/c04_fisica_ccd.js');
  const m5 = await import('../src/game/core/c05_colisiones_ia_golpeo.js');
  const m2 = await import('../src/game/core/c02_cfg_escena.js');
  return { c04: m4, c05: m5, DIMS: m2.DIMS, SERVE_TUNE: m2.SERVE_TUNE };
})();

/* PADDLE_GEOM calibrado — MEDIDO del GLB vivo (log de calibratePaddleGeom):
 * hoja (18.2, 119.9, 0.3) mm · rx 79.9 · ry 85.7 · halfT 4.4 ·
 * mango A→B (−36.4, −95.4, 0)→(−66.6, −157.3, 0) · hanR 16.7 ·
 * mando (−57.5, −138.6, 0) r 26 */
const G = c04.PADDLE_GEOM;
G.bladeOffX = 0.0182; G.bladeOffY = 0.1199; G.bladeOffZ = 0.0003;
G.bladeRx = 0.0799; G.bladeRy = 0.0857; G.bladeHalfT = 0.0044;
G.hanAx = -0.0364; G.hanAy = -0.0954; G.hanAz = 0.0;
G.hanBx = -0.0666; G.hanBy = -0.1573; G.hanBz = 0.0;
G.hanR = 0.0167;
G.gripOffX = -0.0575; G.gripOffY = -0.1386; G.gripOffZ = 0.0;
G.gripR = 0.026;
G.calibrated = true;

const rB = DIMS.ballRadius;
console.log('serveFlightAssist =', SERVE_TUNE.serveFlightAssist,
  '· extraReach(medium) = 0.045 · lateInPlane =', SERVE_TUNE.lateInPlane,
  '· serveMinExit =', SERVE_TUNE.serveMinExit, '· rB =', rB);

/* pose del lab: yaw 180 ⇒ right=(−1,0,0) up=(0,1,0) n=(0,0,−1) */
const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI, 0, 'YXZ'));
const mkPad = () => {
  const p = c04.createPaddleSim('player', 0);
  p.active = true; p.cooldown = 0; p.glitchT = 0;
  p.serveFlight = true; p.extraReach = 0.045;
  p.pos.set(0.30, 1.05, -0.60); p.prev.copy(p.pos);
  p.vel.set(0, 0, -2.6); p.omega.set(0, 0, 0);
  p.normal.set(0, 0, 1).applyQuaternion(q);
  p.right.set(1, 0, 0).applyQuaternion(q);
  p.up.set(0, 1, 0).applyQuaternion(q);
  p.prevNormal.copy(p.normal); p.prevRight.copy(p.right); p.prevUp.copy(p.up);
  return p;
};

/* centro de hoja mundo para mapear locales */
const _p = mkPad();
const center = new THREE.Vector3().copy(_p.pos)
  .addScaledVector(_p.right, G.bladeOffX)
  .addScaledVector(_p.up, G.bladeOffY)
  .addScaledVector(_p.normal, G.bladeOffZ);
console.log('centro hoja mundo =', center.toArray().map((x) => +x.toFixed(4)));

console.log('\n== barrido por dist (bola en (0.30,1.05,−0.60−d)) ==');
for (const d of [0.06, 0.05, 0.04, 0.03, 0.02, 0.01, 0.005, 0]) {
  const pad = mkPad();
  const bl = { pos: new THREE.Vector3(0.30, 1.05, -0.60 - d),
    vel: new THREE.Vector3(0, -0.2, -0.1), spin: new THREE.Vector3(),
    __ppRestIdx: -1, radius: rB };
  const prev = bl.pos.clone().addScaledVector(bl.vel, -1 / 72);
  const evs = [];
  c05.testPaddleContact(bl, prev, [pad], evs, 1 / 72);
  const rel = bl.pos.clone().sub(center);
  const lx = rel.dot(pad.right), dyy = rel.dot(pad.up), lhz = rel.dot(pad.normal);
  const db = c04.sdfBladeElliptic(lx, dyy, lhz, G.bladeRx, G.bladeRy, G.bladeHalfT);
  const dh = c04.sdfCapsuleAB(lx, dyy, lhz, G.hanAx, G.hanAy, G.hanAz, G.hanBx, G.hanBy, G.hanBz, G.hanR);
  const dg = Math.hypot(lx - G.gripOffX, dyy - G.gripOffY, lhz - G.gripOffZ) - G.gripR;
  const asis = SERVE_TUNE.serveFlightAssist + 0.045;
  const dbe = c04.sdfBladeElliptic(lx, dyy, lhz, G.bladeRx + asis, G.bladeRy + asis, G.bladeHalfT);
  console.log(`d=${d.toFixed(3)} ev=${JSON.stringify(evs.map((e) => e.type))} ` +
    `loc(lx=${lx.toFixed(4)},dyy=${dyy.toFixed(4)},lhz=${lhz.toFixed(4)}) ` +
    `sdf hoja=${db.toFixed(4)} mango=${dh.toFixed(4)} mando=${dg.toFixed(4)} | halo=${(dbe - rB).toFixed(4)} ` +
    `| _solidHit(t=${c04._solidHit.t.toFixed(4)},part=${c04._solidHit.part})`);
}
