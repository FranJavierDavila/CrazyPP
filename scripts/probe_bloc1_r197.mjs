/* BLOC1 · verificación LIVE del paquete (fase 197): boot 3.7.9-BLOC1 sin
 * pageerrors y las CUATRO PARTES vivas sobre el build real:
 *   P0 · cuello: el cuello responde en vivo (ARNÉS REST 16 en Node) — aquí
 *        se comprueba que PADDLE_GEOM sigue calibrado y la pala viva existe.
 *   P1 · aro de spin: hijo único 'ppSpinAro' bajo ballMesh; con |ω| > 22
 *        rad/s aparece alineado (opacidad clamp((ω−22)/55)·0.75) y con
 *        |ω| baja se oculta (sin allocations: material compartido).
 *   P2 · sombra de contacto: el blob vive SÓLO sobre la mesa (visible con
 *        0 ≤ h ≤ 0.65 y oculto fuera/atrás) con uniforms uOpacity/uSharp.
 *   P3 · acústica: GameAudio.swish existe y no rompe; tableBounce/tableEdge
 *        aceptan (normX, normZ) y net acepta tang (firmas nuevas).
 * Además: regresión SRV1 (fantasma muerto + golpeo real) sobre BLOC1.     */
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';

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
  const g = window.__PP_GAME;
  out.ver = window.__PP_VERSION;
  out.calib = window.__PP_PADDLE_GEOM.calibrated;

  /* ── PARTE 1 · aro de spin ─────────────────────────────────────────── */
  const aro = g._spinAro;
  out.aroExiste = !!aro && aro.parent === g.ballMesh && aro.name === 'ppSpinAro';
  out.aroUnMaterial = !!aro && !!aro.material && !aro.material.map;
  // spin ALTO (40 rad/s): visible, opacidad esperada 0.75·(40−22)/55 = 0.2455
  g.ball.spin.set(40, 0, 0);
  g._bolaSpinTick(1 / 72);
  out.aroOn = aro.visible === true;
  out.aroOp = +aro.material.opacity.toFixed(4);
  out.aroAncho = +aro.scale.z.toFixed(3);
  // y el TOPE angular: 1 tick de 1/72 s a 40 rad/s = 0.5556 rad (< π·0.65)
  // el corte del tope se prueba con dt gigante simulado (dt 0.2 s →
  // min(40·0.2, π·0.65) = π·0.65 = 2.042 rad — sin saltos erráticos)
  const q0 = g.ballMesh.quaternion.clone();
  g._bolaSpinTick(0.2);
  const q1 = g.ballMesh.quaternion.clone();
  const ang = 2 * Math.acos(Math.min(1, Math.abs(q0.dot(q1))));
  out.topeOk = ang <= Math.PI * 0.65 + 1e-6;
  out.angTick = +ang.toFixed(4);
  // spin BAJO (10 rad/s): el aro se oculta (bajo el umbral 22)
  g.ball.spin.set(10, 0, 0);
  g._bolaSpinTick(1 / 72);
  out.aroOff = aro.visible === false;
  g.ball.spin.set(0, 0, 0);
  g._bolaSpinTick(1 / 72);

  /* ── PARTE 2 · sombra de contacto ──────────────────────────────────── */
  const blob = g.blob;
  out.blobShader = !!blob && !!blob.material.uniforms &&
    'uOpacity' in blob.material.uniforms && 'uSharp' in blob.material.uniforms;
  const DIMS = { top: 0.76, cz: -1.6, hw: 0.7625, hl: 1.37 };
  // SOBRE la mesa a h = 0.05: visible, opacidad alta y borde afilado
  g.ball.pos.set(0.1, DIMS.top + 0.05, DIMS.cz);
  g.updateBlobShadow();
  out.sombraOn = blob.visible === true;
  out.sombraOp = +blob.material.uniforms.uOpacity.value.toFixed(3);
  out.sombraSharp = +blob.material.uniforms.uSharp.value.toFixed(3);
  out.sombraY = +blob.position.y.toFixed(4);
  // LEJOS (h = 0.6): visible pero tenue (desvanecido hacia el techo 0.65)
  g.ball.pos.set(0.1, DIMS.top + 0.6, DIMS.cz);
  g.updateBlobShadow();
  out.sombraLejosOp = +blob.material.uniforms.uOpacity.value.toFixed(3);
  // FUERA del tablero (x > halfWidth + 0.12): oculta a cero
  g.ball.pos.set(DIMS.hw + 0.3, DIMS.top + 0.05, DIMS.cz);
  g.updateBlobShadow();
  out.sombraFueraOff = blob.visible === false;
  // BAJO el tablero (h < 0): oculta a cero
  g.ball.pos.set(0.1, DIMS.top - 0.3, DIMS.cz);
  g.updateBlobShadow();
  out.sombraBajoOff = blob.visible === false;
  // restaurar la bola del demo
  g.ball.pos.set(0, DIMS.top + 0.3, DIMS.cz);

  /* ── PARTE 3 · acústica ────────────────────────────────────────────── */
  out.swishFn = typeof g.audio.swish === 'function';
  out.swishNoRompe = (() => { try { g.audio.swish(0, 0.5); return true; } catch (e) { return false; } })();
  out.mesaFirma = (() => { try { g.audio.tableBounce(0, 0.5, 0.1, 0.2); g.audio.tableEdge(0, 0.5, 0.9, 0.9); return true; } catch (e) { return false; } })();
  out.redFirma = (() => { try { g.audio.net(0, 0.3, 0.8); return true; } catch (e) { return false; } })();

  /* ── regresión SRV1 sobre el build BLOC1 ───────────────────────────── */
  const G = window.__PP_PADDLE_GEOM;
  const noHitFantasma = window.__PP_SERVE_LAB({});
  out.fantasmaMuerto = noHitFantasma.hit === false;
  const v = window.__PP_SERVE_LAB({ offX: -G.bladeOffX, offY: G.bladeOffY,
    dist: 0.005, ballVelY: -2.0, ballVelZ: -0.05 });
  out.labHit = v.hit; out.labSp = v.exitSpeed;
  const bl = g.ball;
  out.bolaNaN = ![bl.pos.x, bl.pos.y, bl.pos.z, bl.vel.x, bl.vel.y, bl.vel.z]
    .every(Number.isFinite);
  return out;
})()`);
console.log(JSON.stringify(r, null, 1));
console.log('pageerrors:', errs.length);
for (const e of errs.slice(0, 5)) console.log('  ·', e.slice(0, 200));

let ok = r.ver === VERSION_ESPERADA && r.calib === true &&
  r.aroExiste && r.aroUnMaterial && r.aroOn && r.aroOff && r.topeOk &&
  Math.abs(r.aroOp - 0.2455) < 0.01 && r.aroAncho > 1.2 &&
  r.blobShader && r.sombraOn && r.sombraOp > 0.15 && r.sombraSharp > 0.5 &&
  r.sombraY >= 0.76 && r.sombraLejosOp < r.sombraOp &&
  r.sombraFueraOff && r.sombraBajoOff &&
  r.swishFn && r.swishNoRompe && r.mesaFirma && r.redFirma &&
  r.fantasmaMuerto && r.labHit && r.labSp >= 0.65 && r.bolaNaN === false &&
  errs.every((e) => e.includes('PAGES-VERSION.txt') || e.includes('/api/telemetria'));
console.log(ok ? 'PROBE BLOC1: TODO OK' : 'PROBE BLOC1: FALLO');
await b.close();
process.exit(ok ? 0 : 1);
