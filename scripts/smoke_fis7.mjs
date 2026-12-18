#!/usr/bin/env node
/* SMOKE FIS7 · arranque vivo de game.html con el módulo FIS7:
 *  · 0 pageerrors · 0 fallos de carga de módulos ES
 *  · sello V3.12.1-AVT2 en window.__PP_VERSION
 *  · PP_PHYS.api vivo (stepPhysics ejecuta y la bola cae con gravedad)
 *  · el loop del juego late (rAF con vida) */
import { chromium } from 'playwright';

const BASE = process.env.PROBE_BASE || 'http://localhost:3000/';
const browser = await chromium.launch();
const page = await browser.newPage();
const errores = [];
page.on('pageerror', e => errores.push(String(e)));
page.on('console', m => { if (m.type() === 'error') errores.push('console: ' + m.text()); });

await page.goto(BASE + 'game.html', { waitUntil: 'domcontentloaded', timeout: 30000 });
await page.waitForTimeout(6000);

let ok = 0, fails = 0;
const chk = (c, l) => { console.log((c ? '  ✓ ' : '  ✗ FALLO: ') + l); if (c) ok++; else fails++; };

chk(errores.length === 0, `cero pageerrors/console.error (${errores.length})${errores.length ? ' → ' + errores.slice(0, 3).join(' | ') : ''}`);

const sello = await page.evaluate(() => window.__PP_VERSION || null);
chk(sello === '3.12.1-AVT2', `sello vivo __PP_VERSION = ${sello} (3.12.1-AVT2)`);

const fisica = await page.evaluate(async () => {
  const P = window.PP_PHYS && window.PP_PHYS.api;
  if (!P) return { vivo: false };
  const { Vector3 } = await import('three');   // importmap de la página
  const v3 = (x, y, z) => new Vector3(x, y, z);
  // bola determinista: cae 1 m en el vacío central y BOTA en el suelo (collideWorld FIS7 intacto)
  const ball = { pos: v3(0.5, 1.2, 0.5), vel: v3(0, 0, 0), spin: v3(0, 0, 0),
    dragMul: 1, ppEfecto: false, ignoreNet: false, ignoreTable: false, __ppRestIdx: -1 };
  const ev = [];
  for (let i = 0; i < 120; i++) P.stepPhysics(1 / 60, ball, [], ev);
  // micro-validación EN VIVO de la matadora: mismo golpe, cambia solo ωx
  const mat = (wx) => {
    const b = { pos: v3(0, 0.9, -1.15), vel: v3(0, 0, 2.2), spin: v3(wx, 0, 0),
      __ppRestIdx: -1 };
    const e2 = [];
    for (let i = 0; i < 20; i++) P.stepPhysics(1 / 60, b, [], e2);
    return b.vel.length();
  };
  // nota: sin pala activa no hay golpe de pala; la validación matadora fina
  // vive en el arnés Node (probe_fis7 + golden). Aquí sólo sanidad de vuelo.
  return { vivo: true, y: ball.pos.y, vy: ball.vel.y, fin: Number.isFinite(ball.pos.y + ball.vel.y) };
});

chk(fisica.vivo, 'PP_PHYS.api accesible en la página viva');
chk(fisica.fin === true, `stepPhysics ejecuta 120 frames sin NaN (bola en y=${typeof fisica.y === 'number' ? fisica.y.toFixed(3) : fisica.y})`);
chk(typeof fisica.y === 'number' && fisica.y < 0.1 && fisica.y >= 0.019, `la bola cayó y BOTÓ/ASIENTÓ en el suelo (y=${typeof fisica.y === 'number' ? fisica.y.toFixed(3) : '?'} ≈ radio 0.02)`);

const late = await page.evaluate(() => new Promise(res => {
  let frames = 0;
  const t0 = performance.now();
  const tick = () => { frames++; if (performance.now() - t0 > 1000) res(frames); else requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
}));
chk(late > 30, `el loop del juego LATE (${late} fps en 1 s)`);

await browser.close();
console.log(`\n═══ SMOKE FIS7: ${ok} OK · ${fails} FALLOS ═══`);
process.exit(fails ? 1 : 0);
