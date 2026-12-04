/* SRV1 · sondeo 3: rejilla en coordenadas LOCALES DE LA HOJA CALIBRADA.
 * Coloca la bola exactamente a (lx, dyy) del centro real de la hoja del
 * GLB (bxG/byG aplicados con el yaw 180 del lab) y cubre:
 *   · cara real (|lx|,|dyy| ≤ semiejes medidos)
 *   · canto y halo de asistencia (hasta +40 mm)
 *   · corredor del mango (abajo)
 * Escenarios: frontal · cayendo (saque real) · palaQuieta.             */
import { chromium } from 'playwright';

const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
const pg = await b.newPage({ viewport: { width: 1280, height: 800 } });
await pg.goto('http://localhost:3000/game.html', { waitUntil: 'domcontentloaded' });
await pg.waitForFunction('window.__PP_GAME !== undefined', null, { timeout: 60000 });
await pg.waitForFunction('window.__PP_PADDLE_GEOM && window.__PP_PADDLE_GEOM.calibrated === true', null, { timeout: 30000 });

const r = await pg.evaluate(`(() => {
  const D = window.__ppDebug, G = window.__PP_PADDLE_GEOM;
  const serveMinExit = D.serveTune.serveFlightAssist != null ? D.serveTune.serveMinExit : 0.65;
  // pose del lab por defecto: yaw 180 ⇒ right=(−1,0,0) · up=(0,1,0) · n=(0,0,−1)
  const padX = 0.30, padY = 1.05;
  const bx = -G.bladeOffX, by = G.bladeOffY + G.bladeOffX * 0;  // (re-right) → mundo:
  // centro hoja mundo = pad + right·bxG + up·byG = (padX − bxG, padY + byG)
  const cx = padX - G.bladeOffX, cy = padY + G.bladeOffY;
  const mk = (lx, dyy) => ({ offX: (cx + (-lx)) - padX, offY: (cy + dyy) - padY,
                             serveFlight: true });
  const casos = {
    frontal: (lx, dyy) => mk(lx, dyy),
    cayendo: (lx, dyy) => Object.assign(mk(lx, dyy), {
      ballVelY: -2.5, ballVelZ: -0.15, padVelY: 1.2, padVelZ: -2.2 }),
    palaQuieta: (lx, dyy) => Object.assign(mk(lx, dyy), {
      ballVelY: -2.5, ballVelZ: -0.15, padVelX: 0, padVelY: 0, padVelZ: -0.1 }),
  };
  const offs = [-0.10, -0.09, -0.077, -0.06, -0.04, -0.02, 0, 0.02, 0.04, 0.06,
                0.077, 0.09, 0.10, 0.115, 0.13];
  const res = { geom: { rx: G.bladeRx, ry: G.bladeRy, halfT: G.bladeHalfT,
      bxG: G.bladeOffX, byG: G.bladeOffY, cx, cy, serveMinExit }, casos: {} };
  for (const [cn, fn] of Object.entries(casos)) {
    const rows = [];
    for (const dyy of offs) {
      for (const lx of offs) {
        if (Math.hypot(lx, dyy) > 0.145) continue;
        const v = window.__PP_SERVE_LAB(fn(lx, dyy));
        rows.push({ lx, dyy, hit: v.hit, sp: v.exitSpeed, vz: v.exitZ,
          ev: v.events.join(',') });
      }
    }
    res.casos[cn] = rows;
  }
  return res;
})()`);

const g = r.geom;
console.log(`GEOM rx=${g.rx.toFixed(4)} ry=${g.ry.toFixed(4)} halfT=${g.halfT.toFixed(4)} · serveMinExit=${g.serveMinExit}`);
for (const [cn, rows] of Object.entries(r.casos)) {
  const hits = rows.filter((x) => x.hit);
  const sinSuelo = hits.filter((x) => x.sp < g.serveMinExit);
  const muertos = rows.filter((x) => !x.hit)
    .map((x) => `(${x.lx.toFixed(3)},${x.dyy.toFixed(3)})`);
  console.log(`== ${cn} == puntos=${rows.length} hits=${hits.length} hits<serveMinExit=${sinSuelo.length}`);
  if (sinSuelo.length) console.log('   con suelo roto:', sinSuelo.slice(0, 10)
    .map((x) => `(${x.lx},${x.dyy} sp=${x.sp})`).join(' '));
  console.log('   muertos:', muertos.join(' ') || '(ninguno)');
  console.log('   muestra:', rows.filter((x) => x.hit).slice(0, 5)
    .map((x) => `(${x.lx},${x.dyy} sp=${x.sp} vz=${x.vz})`).join(' '));
}
await b.close();
