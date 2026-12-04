/* SRV1 · sondeo 4: trazas del SERVE_LAB — internos completos de un caso:
 * pose real de la pala (pos/prev/normal/right/up), bola (pos/vel),
 * eventos completos y SERVE_TUNE íntegro. Objetivo: ver EXACTAMENTE
 * dónde vive la cara de la hoja respecto de la bola en este lab.       */
import { chromium } from 'playwright';

const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
const pg = await b.newPage({ viewport: { width: 1280, height: 800 } });
await pg.goto('http://localhost:3000/game.html', { waitUntil: 'domcontentloaded' });
await pg.waitForFunction('window.__PP_GAME !== undefined', null, { timeout: 60000 });
await pg.waitForFunction('window.__PP_PADDLE_GEOM && window.__PP_PADDLE_GEOM.calibrated === true', null, { timeout: 30000 });

const r = await pg.evaluate(`(() => {
  const out = {};
  out.serveTune = JSON.parse(JSON.stringify(window.__ppDebug.serveTune));
  out.tiers = JSON.parse(JSON.stringify(window.__ppDebug.serveTiers));
  // caso por defecto del lab (sin offsets)
  const v = window.__PP_SERVE_LAB({});
  out.default = { hit: v.hit, exitVel: v.exitVel, exitSpeed: v.exitSpeed,
    events: v.events };
  // barrido fino de dist (bola acercándose a la cara) en el eje óptico
  const dists = [0.06, 0.05, 0.04, 0.03, 0.025, 0.02, 0.015, 0.01, 0.005, 0];
  out.dist = dists.map((d) => {
    const v2 = window.__PP_SERVE_LAB({ dist: d });
    return { d, hit: v2.hit, sp: v2.exitSpeed, ev: v2.events.join(',') };
  });
  // y con la bola cayendo fuerte (vy −2.5) cerca del plano
  out.cayendo = dists.map((d) => {
    const v2 = window.__PP_SERVE_LAB({ dist: d, ballVelY: -2.5 });
    return { d, hit: v2.hit, sp: v2.exitSpeed, ev: v2.events.join(',') };
  });
  return out;
})()`);
console.log('SERVE_TUNE =', JSON.stringify(r.serveTune, null, 1));
console.log('tiers =', JSON.stringify(r.tiers));
console.log('default =', JSON.stringify(r.default));
console.log('== dist (bola flotando, pala swings -z) ==');
for (const x of r.dist) console.log(`  d=${x.d.toFixed(3)} hit=${x.hit ? 'SÍ' : 'no'} sp=${x.sp} ev=${x.ev}`);
console.log('== cayendo (vy −2.5) ==');
for (const x of r.cayendo) console.log(`  d=${x.d.toFixed(3)} hit=${x.hit ? 'SÍ' : 'no'} sp=${x.sp} ev=${x.ev}`);
await b.close();
