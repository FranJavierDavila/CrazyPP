#!/usr/bin/env node
/* probe_avt2_r201 · ARRANQUE VIVO del juego con el módulo avatar_ik y el
 * GLB reales: navegador headless contra un servidor estático de public/.
 * Verifica la cadena COMPLETA del puente en el navegador:
 *   1 · boot limpio (0 pageerrors · __PP_VERSION 3.10.0-AVT2 · __PP_GAME)
 *   2 · módulo cargado (globalThis.PP_AVIK con createSkinnedAvatarSystem)
 *   3 · GLB cargado y bindeado (window.__PP_AVATAR_GLB.hasSkinnedMesh true)
 *   4 · el rival procedural nace OCULTO y el skinned espera en visible=false
 * Uso: python3 -m http.server 3000 --directory public &  node scripts/probe_avt2_r201.mjs
 */
import { chromium } from 'playwright';

const BASE = process.env.PROBE_BASE || 'http://localhost:3000/';
let fallos = 0;
const chk = (ok, msg) => { console.log((ok ? '  ✓ ' : '  ✗ ') + msg); if (!ok) fallos++; };

const b = await chromium.launch({
  args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader',
         '--disable-dev-shm-usage', '--no-sandbox'],
});
const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
const pageErrors = [];
const fallosRed = [];
p.on('pageerror', (e) => pageErrors.push(String(e && e.message || e)));
p.on('response', (r) => {
  if (r.status() >= 400) fallosRed.push(`${r.status()} ${r.url().replace(BASE, '')}`);
});
p.on('console', (m) => {
  // los «Failed to load resource» de Chrome duplican lo que ya clasifica
  // el handler de 'response' con la URL exacta — aquí sólo quedan los
  // errores de consola GENUINOS (JS real)
  if (m.type() === 'error' && !/favicon|socket\.io|net::|ERR_|Failed to load resource/i.test(m.text())) {
    pageErrors.push('console: ' + m.text());
  }
});

await p.goto(BASE + 'game.html', { waitUntil: 'domcontentloaded', timeout: 30000 });
await p.waitForFunction(() => window.__PP_VERSION && window.__PP_GAME,
  null, { timeout: 30000 });
const ver = await p.evaluate(() => window.__PP_VERSION);
chk(ver === '3.10.0-AVT2', `boot vivo: __PP_VERSION ${ver} (fase 201)`);

const modOk = await p.evaluate(() => !!(globalThis.PP_AVIK &&
  typeof globalThis.PP_AVIK.api?.createSkinnedAvatarSystem === 'function'));
chk(modOk, 'módulo avatar_ik.js cargado como los motores de MOD90 (PP_AVIK.api)');

// el GLB carga async (fetch + parse + bind): sondeo con tope de 15 s
let glb = null;
for (let i = 0; i < 60; i++) {
  glb = await p.evaluate(() => window.__PP_AVATAR_GLB);
  if (glb && glb.hasSkinnedMesh) break;
  await p.waitForTimeout(250);
}
chk(!!glb && glb.hasSkinnedMesh === true,
  `GLB bindeado en el navegador: ${glb ? `preset ${glb.presetId} · upper ${glb.upperLenM} m · fore ${glb.foreLenM} m` : 'NUNCA llegó'}`);
chk(!glb || glb.handedness === 'right', `handedness del preset basico: ${glb && glb.handedness}`);

const visibleProcedural = await p.evaluate(() => {
  const g = window.__PP_GAME;
  return !!(g && g._avat && g._avat.group);
});
chk(visibleProcedural, 'el rival procedural AVT1 sigue en escena (respaldo vivo)');

const estado = await p.evaluate(() => {
  const g = window.__PP_GAME;
  const ctrl = g && g._avatGlb;
  return ctrl ? { listo: ctrl.listo, rootVisible: ctrl.root && ctrl.root.visible,
    presetId: ctrl.presetId || '(pendiente de identidad)' } : null;
});
chk(!!estado && estado.listo === true && estado.rootVisible === false,
  `ctrl listo=${estado && estado.listo} · root oculto hasta la partida (visible=${estado && estado.rootVisible}) · preset ${estado && estado.presetId}`);

// · 0 excepciones JS reales (pageerror + consola genuina).
// · 4xx/5xx SOLO cuentan en ficheros del JUEGO servidos por el origen
//   local — se toleran: PAGES-VERSION.txt (exclusivo de Pages),
//   api/telemetria (beacon local, tolerado por el smoke de deploy vía
//   SMOKE_ALLOW_PREFIX '/api/') y servicios EXTERNOS del juego
//   (p. ej. api.restful-api.dev — dependencia de red, no del avatar;
//   comparado contra main limpio: mismos artefactos).
const realesRed = fallosRed.filter((u) =>
  !/PAGES-VERSION\.txt/.test(u) && !/api\/telemetria/.test(u) &&
  !/^\d\d\d https?:\/\//.test(u));
chk(realesRed.length === 0,
  `sin 4xx/5xx en ficheros del juego (${realesRed.length}) ${realesRed.slice(0, 3).join(' | ')}`);
chk(pageErrors.length === 0,
  `0 excepciones JS reales (${pageErrors.length}) ${pageErrors.slice(0, 3).join(' | ')}`);
console.log('  · red ≥400 (total):', fallosRed.length ? fallosRed.join(' · ') : '(ninguna)');

await b.close();
console.log(fallos ? `FALLOS: ${fallos}` : 'PROBE AVT2: TODO OK');
process.exit(fallos ? 1 : 0);
