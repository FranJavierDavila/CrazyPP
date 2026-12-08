/* SRV1 · verificación LIVE final: boot 3.7.7-SRV1 sin pageerrors,
 * PADDLE_GEOM calibrado, __PP_SERVE_LAB vivo (golpeo de saque ok) y
 * estado de la bola sin NaN tras un periodo de demo.                    */
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';

// UNIF1 · la versión esperada sale de la ÚNICA fuente de verdad (VERSION.json):
// el arnés ya no se rompe en cada bump del sello (mismo patrón que qa_rendimiento).
const VERSION_ESPERADA = JSON.parse(
  readFileSync(new URL('../src/game/VERSION.json', import.meta.url), 'utf8')).version;

const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
const pg = await b.newPage({ viewport: { width: 1280, height: 800 } });
const errs = [];
pg.on('pageerror', (e) => errs.push(String(e)));
pg.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text() + ' @' + ((m.location() || {}).url || '?')); });
await pg.goto('http://localhost:3000/game.html', { waitUntil: 'domcontentloaded' });
await pg.waitForFunction('window.__PP_GAME !== undefined', null, { timeout: 60000 });
await pg.waitForFunction('window.__PP_PADDLE_GEOM && window.__PP_PADDLE_GEOM.calibrated === true', null, { timeout: 30000 });
await pg.waitForTimeout(2500);

const r = await pg.evaluate(`(() => {
  const out = {};
  out.ver = window.__PP_VERSION;
  out.calib = window.__PP_PADDLE_GEOM.calibrated;
  out.labVivo = typeof window.__PP_SERVE_LAB === 'function';
  // golpeo de saque REAL: bola alineada con el CENTRO de la hoja calibrada
  // (el caso por defecto del lab pone la bola 12 cm bajo el centro, en el
  // corredor del mango — el emplazamiento del ANTIGUO golpe fantasma: su
  // "no hit" tras el fix es el REGISTRO de la regresión corregida)
  const G = window.__PP_PADDLE_GEOM;
  const noHitFantasma = window.__PP_SERVE_LAB({});
  out.fantasmaMuerto = noHitFantasma.hit === false;
  const v = window.__PP_SERVE_LAB({ offX: -G.bladeOffX, offY: G.bladeOffY,
    dist: 0.005, ballVelY: -2.0, ballVelZ: -0.05 });
  out.labHit = v.hit; out.labSp = v.exitSpeed;
  // estado de la bola tras la demo (sin NaN)
  const g = window.__PP_GAME;
  const b = g && g.ball;
  out.bolaNaN = !b ? null :
    ![b.pos.x, b.pos.y, b.pos.z, b.vel.x, b.vel.y, b.vel.z].every(Number.isFinite);
  out.geomRx = +(window.__PP_PADDLE_GEOM.bladeRx * 1000).toFixed(1);
  return out;
})()`);
console.log(JSON.stringify(r, null, 1));
console.log('pageerrors:', errs.length);
for (const e of errs.slice(0, 5)) console.log('  ·', e.slice(0, 200));
const ok = r.ver === VERSION_ESPERADA && r.calib === true && r.labVivo &&
  r.fantasmaMuerto && r.labHit && r.labSp >= 0.65 &&
  r.bolaNaN === false && errs.every((e) => e.includes('PAGES-VERSION.txt') ||
    e.includes('/api/telemetria') ||
    // FIN2 fase 199 · ruido EXTERNO al juego: el almacén remoto JSON
    // (c00, api.restful-api.dev — demo pública de terceros) responde 405
    // desde el 03-12 sin cambio nuestro; el fallo upstream no bloquea el
    // arranque ni el juego local (el juego lo trata como best-effort).
    e.includes('api.restful-api.dev'));
console.log(ok ? 'LIVE OK' : 'LIVE FALLO');
await b.close();
process.exit(ok ? 0 : 1);
