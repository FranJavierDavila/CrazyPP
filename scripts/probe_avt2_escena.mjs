#!/usr/bin/env node
/* probe_avt2_escena · CAPTURA VISUAL del avatar SKINNED (GLB real Tripo)
 * en PARTIDA REAL vs IA (c12 switchMode('match'), la vía del botón B):
 * el juego corre su rally de verdad (saque de la IA, física, pala IA) y el
 * puente c12 §10 conduce el skinned con el agarre REAL de la pala lejana.
 * Guarda capturas PNG en /home/z/my-project/download/.
 * Uso: (servidor :3000 sobre public/) node scripts/probe_avt2_escena.mjs */
import { chromium } from 'playwright';

const BASE = process.env.PROBE_BASE || 'http://localhost:3000/';
const SALIDA = '/home/z/my-project/download';
let fallos = 0;
const chk = (ok, msg) => { console.log((ok ? '  ✓ ' : '  ✗ ') + msg); if (!ok) fallos++; };

const b = await chromium.launch({
  args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader',
         '--disable-dev-shm-usage', '--no-sandbox',
         '--autoplay-policy=no-user-gesture-required'],
});
const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
const pageErrors = [];
p.on('pageerror', (e) => pageErrors.push(String(e && e.message || e)));
p.on('console', (m) => {
  if (m.type() === 'error' && !/favicon|socket\.io|net::|ERR_|Failed to load resource/i.test(m.text())) {
    pageErrors.push('console: ' + m.text());
  }
});

await p.addInitScript(() => {
  try {
    window.__pp2DPlay = true;
    localStorage.setItem('pp_lang', 'es');
    localStorage.setItem('pp_player_name', 'XAVIER');
  } catch (e) { /* */ }
});

await p.goto(BASE + 'game.html', { waitUntil: 'domcontentloaded', timeout: 30000 });
await p.waitForFunction(() => window.__PP_VERSION && window.__PP_GAME,
  null, { timeout: 30000 });
await p.waitForTimeout(1500);

// esperar al bind del GLB (fetch + parse + bind) — tope 15 s
let glb = null;
for (let i = 0; i < 60; i++) {
  glb = await p.evaluate(() => window.__PP_AVATAR_GLB);
  if (glb && glb.hasSkinnedMesh) break;
  await p.waitForTimeout(250);
}
chk(!!glb && glb.hasSkinnedMesh === true, 'GLB real bindeado (hasSkinnedMesh)');
chk(pageErrors.length === 0, `0 excepciones JS al arrancar (${pageErrors.length})`);

// PARTIDA REAL vs IA: la vía del botón B (switchMode) — exitHall + startMatch.
// En el boot g.mode ya es 'match' (early return sin exitHall): se marca un
// modo distinto para que el cambio real se ejecute.
const estado = await p.evaluate(() => {
  const g = window.__PP_GAME;
  const ctrl = g._avatGlb;
  if (!ctrl || !ctrl.listo) return { error: 'GLB no listo' };
  g.mode = 'pre-hall';
  g.switchMode('match');
  return {
    listo: ctrl.listo,
    huesos: ctrl.atado ? Object.keys(ctrl.atado.bones).length : 0,
    modo: g.mode, inHall: g.inHall,
    reglas: g.rules ? g.rules.state : null,
  };
});
console.log('  · partida real:', JSON.stringify(estado));
chk(!estado.error, 'switchMode(match) ejecutado (salida del hall real)');
chk(estado.inHall === false, 'inHall=false tras switchMode (rival skinned activable)');

// dejar que la IA saque y el rally corra: capturas en momentos distintos
const dump = () => p.evaluate(() => {
  const g = window.__PP_GAME;
  const c = g._avatGlb;
  return {
    state: g.rules.state,
    fase: c.ctx.strokePhase, tipo: c.ctx.strokeType, bh: c.ctx.isBackhand,
    root: c.root.position.toArray().map((v) => +v.toFixed(3)),
    visible: c.root.visible,
    procedural: g._avat.group.visible,
    dbg: c.atado.getDebugState(),
  };
});

await p.waitForTimeout(4500);   // saque IA en curso
console.log('  · t+4.5 s:', JSON.stringify(await dump()));
await p.screenshot({ path: SALIDA + '/avt2_partida_saque.png' });
console.log('  · captura: avt2_partida_saque.png');

await p.waitForTimeout(4000);   // rally vivo
console.log('  · t+8.5 s:', JSON.stringify(await dump()));
await p.screenshot({ path: SALIDA + '/avt2_partida_rally.png' });
console.log('  · captura: avt2_partida_rally.png');

// primer plano del rival en el rally vivo (cámara plantada justo antes del render)
await p.evaluate(() => {
  const g = window.__PP_GAME;
  const r = g.renderer;
  if (!r || r.__ppRetrato) return;
  r.__ppRetrato = true;
  const origRender = r.render.bind(r);
  r.render = (scene, cam) => {
    cam.position.set(0, 1.66, -0.55);
    cam.lookAt(-0.1, 1.22, -3.2);
    return origRender(scene, cam);
  };
});
await p.waitForTimeout(1500);
await p.screenshot({ path: SALIDA + '/avt2_partida_primerplano.png' });
console.log('  · captura: avt2_partida_primerplano.png');

const fin = await dump();
console.log('  · debug final:', JSON.stringify(fin));
chk(fin.visible === true, 'el skinned VISIBLE en la partida real');
chk(fin.procedural === false, 'el procedural AVT1 queda oculto (sustitución limpia)');
chk(pageErrors.length === 0, `0 excepciones JS al final (${pageErrors.length}) ${pageErrors.slice(0, 2).join(' | ')}`);

await b.close();
console.log(fallos ? `FALLOS: ${fallos}` : 'PROBE ESCENA AVT2: TODO OK');
process.exit(fallos ? 1 : 0);
