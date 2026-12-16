/* SRV1 · sondeo del saque en juego REAL (headless):
 *  1) PADDLE_GEOM calibrado del GLB (valores exactos)
 *  2) SERVE_TUNE / tiers / DIMS críticos
 *  3) __PP_SERVE_LAB en las 3 zonas (centro / borde real / halo de asistencia)
 *  4) 0 pageerrors durante toda la sonda                              */
import { chromium } from 'playwright';

const URL = 'http://localhost:3000/game.html';
const b = await chromium.launch({
  args: ['--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'],
});
const pg = await b.newPage({ viewport: { width: 1280, height: 800 } });
const errs = [];
pg.on('pageerror', (e) => errs.push(String(e)));
pg.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
await pg.goto(URL, { waitUntil: 'domcontentloaded' });
await pg.waitForFunction('() => window.__PP_GAME && window.__PP_VERSION', null, { timeout: 60000 });

// esperar calibración del GLB (loadPaddleModel → calibratePaddleGeom)
let geo = null;
try {
  await pg.waitForFunction('() => window.__PP_PADDLE_GEOM && window.__PP_PADDLE_GEOM.calibrated === true', null, { timeout: 20000 });
  geo = await pg.evaluate('() => JSON.parse(JSON.stringify(window.__PP_PADDLE_GEOM))');
} catch { geo = 'NO-CALIBRADO'; }
console.log('== PADDLE_GEOM ==');
console.log(JSON.stringify(geo, null, 1));

const tune = await pg.evaluate(`() => {
  const D = window.__ppDebug;
  return { serveTune: D.serveTune, tiers: D.serveTiers,
    ballRadius: D.DIMS.ballRadius, bladeRadius: D.DIMS.bladeRadius,
    hitAssistRadius: D.DIMS.hitAssistRadius, tossMinRise: D.DIMS.tossMinRise,
    minExitSpeed: D.DIMS.minExitSpeed, maxBallSpeed: D.DIMS.maxBallSpeed,
    gravity: D.DIMS.gravity, serveAssistVy: D.DIMS.serveAssistVy,
    ver: window.__PP_VERSION };
}`);
console.log('== TUNE ==');
console.log(JSON.stringify(tune, null, 1));

// — barrido del saque en las 3 zonas (pala calibrada, serveFlight vivo) —
const lab = await pg.evaluate(`() => {
  const out = {};
  const casos = {
    centro:      { offX: 0.00,  offY: 0.00 },
    borde_int:   { offX: 0.075, offY: 0.00 },
    borde_diag:  { offX: 0.055, offY: 0.045 },
    halo_2cm:    { offX: 0.095, offY: 0.00 },
    halo_4cm:    { offX: 0.115, offY: 0.00 },
    halo_grace:  { offX: 0.135, offY: 0.00 },
    bajo_mano:   { offX: 0.00,  offY: -0.10 },
  };
  for (const [k, o] of Object.entries(casos)) {
    out[k] = window.__PP_SERVE_LAB({ offX: o.offX, offY: o.offY, serveFlight: true });
  }
  return out;
}`);
console.log('== SERVE_LAB (serveFlight=true, pala calibrada) ==');
for (const [k, v] of Object.entries(lab)) {
  console.log(`  ${k.padEnd(12)} hit=${v.hit ? 'SÍ' : 'NO'} speed=${v.exitSpeed} vz=${v.exitZ} ev=${JSON.stringify(v.events)}`);
}
console.log('== pageerrors ==', errs.length);
for (const e of errs.slice(0, 6)) console.log('  ·', e.slice(0, 300));
await b.close();
