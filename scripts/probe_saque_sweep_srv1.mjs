/* SRV1 · sondeo 5: réplica exacta del SERVE_LAB vía __PP_PADDLE_SWEEP
 * para ver el EVENTO COMPLETO (offC, pos, speed, soft) y el estado final
 * de la bola. La reconstrucción de posición del golpe delata QUÉ volumen
 * del sólido calibrado hizo el contacto (cara/canto/mango/mando/halo).  */
import { chromium } from 'playwright';

const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
const pg = await b.newPage({ viewport: { width: 1280, height: 800 } });
await pg.goto('http://localhost:3000/game.html', { waitUntil: 'domcontentloaded' });
await pg.waitForFunction('window.__PP_GAME !== undefined', null, { timeout: 60000 });
await pg.waitForFunction('window.__PP_PADDLE_GEOM && window.__PP_PADDLE_GEOM.calibrated === true', null, { timeout: 30000 });

const r = await pg.evaluate(`(() => {
  const THREE = window.__PP_CORE ? null : null;
  const G = window.__PP_PADDLE_GEOM;
  const D = window.__ppDebug.DIMS;
  // réplica del SERVE_LAB: hay que construir el pad a mano con la MISMA forma
  // que createPaddleSim. Usamos THREE del propio juego vía __PP_CORE o el global.
  const T = window.__PP_GAME_THREE || window.THREE;
  const q = new T.Quaternion().setFromEuler(new T.Euler(0, Math.PI, 0, 'YXZ'));
  const mkPad = () => ({
    pos: new T.Vector3(0.30, 1.05, -0.60), prev: new T.Vector3(0.30, 1.05, -0.60),
    rawPrev: new T.Vector3(0.30, 1.05, -0.60),
    vel: new T.Vector3(0, 0, -2.6), velInst: new T.Vector3(), omega: new T.Vector3(),
    prevQuat: q.clone(), quatInit: true,
    normal: new T.Vector3(0, 0, 1).applyQuaternion(q),
    right: new T.Vector3(1, 0, 0).applyQuaternion(q),
    up: new T.Vector3(0, 1, 0).applyQuaternion(q),
    prevNormal: new T.Vector3(0, 0, 1).applyQuaternion(q),
    prevRight: new T.Vector3(1, 0, 0).applyQuaternion(q),
    prevUp: new T.Vector3(0, 1, 0).applyQuaternion(q),
    cooldown: 0, glitchT: 0, physLockT: 0, backFaceLockT: 0, lastFaceSide: 0,
    who: 'player', index: 0, serveFlight: true, extraReach: 0.045,
    intercambio: false, ppEfectoMul: 1, ppImanAim: false, active: true,
  });
  const casos = [];
  for (const dist of [0.06, 0.05, 0.04, 0.03, 0.02, 0.01]) {
    const pad = mkPad();
    const n = new T.Vector3(0, 0, -1);
    const bp = pad.pos.clone().addScaledVector(n, dist);
    const ball = { pos: bp.clone(), vel: new T.Vector3(0, -0.2, -0.1),
      spin: new T.Vector3(), radius: D.ballRadius };
    const prev = bp.clone().addScaledVector(ball.vel, -1 / 72);
    const evs = [];
    const ok = window.__PP_PADDLE_SWEEP(ball, prev, pad, evs);
    casos.push({ dist, ok,
      evs: evs.map((e) => ({ type: e.type, offC: e.offC, speed: e.speed,
        soft: e.soft, pos: e.pos ? e.pos.toArray().map((x) => +x.toFixed(4)) : null })),
      ballPos: ball.pos.toArray().map((x) => +x.toFixed(4)),
      ballVel: ball.vel.toArray().map((x) => +x.toFixed(4)) });
  }
  return { geom: { bxG: G.bladeOffX, byG: G.bladeOffY, bzG: G.bladeOffZ,
    rx: G.bladeRx, ry: G.bladeRy, hT: G.bladeHalfT,
    hanA: [G.hanAx, G.hanAy, G.hanAz], hanB: [G.hanBx, G.hanBy, G.hanBz],
    hanR: G.hanR, grip: [G.gripOffX, G.gripOffY, G.gripOffZ], gripR: G.gripR },
    casos };
})()`);
console.log('GEOM =', JSON.stringify(r.geom));
for (const c of r.casos) {
  console.log(`d=${c.dist} ok=${c.ok} ev=${JSON.stringify(c.evs)}`);
  console.log(`   ball.pos=${JSON.stringify(c.ballPos)} vel=${JSON.stringify(c.ballVel)}`);
}
await b.close();
