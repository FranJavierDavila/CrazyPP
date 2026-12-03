/* probe_avt2_brazos · diagnóstico numérico de las DOS cadenas del skinned
 * en partida real vs IA (mismo camino que probe_avt2_escena): imprime
 * hombro/codo/mano dominante y libre + agarre de la pala + root, en
 * momentos del saque y del rally, para validar la cinemática del brazo. */
import { chromium } from 'playwright';

const BASE = process.env.PROBE_BASE || 'http://localhost:3000/';
const b = await chromium.launch({
  args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader',
         '--disable-dev-shm-usage', '--no-sandbox',
         '--autoplay-policy=no-user-gesture-required'],
});
const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
p.on('pageerror', (e) => console.log('PAGEERROR:', String(e && e.message || e)));
await p.addInitScript(() => {
  try { window.__pp2DPlay = true; localStorage.setItem('pp_lang', 'es'); } catch (e) {}
});
await p.goto(BASE + 'game.html', { waitUntil: 'domcontentloaded', timeout: 30000 });
await p.waitForFunction(() => window.__PP_VERSION && window.__PP_GAME, null, { timeout: 30000 });
await p.waitForTimeout(1500);
for (let i = 0; i < 60; i++) {
  const glb = await p.evaluate(() => window.__PP_AVATAR_GLB);
  if (glb && glb.hasSkinnedMesh) break;
  await p.waitForTimeout(250);
}
await p.evaluate(() => {
  const g = window.__PP_GAME;
  g.mode = 'pre-hall';
  g.switchMode('match');
});
await p.waitForTimeout(1200);

const dump = (etiqueta) => p.evaluate((t) => {
  const g = window.__PP_GAME;
  const c = g._avatGlb;
  if (!c || !c.listo) return { t, error: 'no listo' };
  const cad = c.atado.getChains();
  const pos = (o) => {
    o.updateWorldMatrix(true, false);
    const e = o.matrixWorld.elements;
    return [+e[12].toFixed(3), +e[13].toFixed(3), +e[14].toFixed(3)];
  };
  return {
    t,
    state: g.rules.state,
    fase: c.ctx.strokePhase, tipo: c.ctx.strokeType, bh: c.ctx.isBackhand,
    root: [ +c.root.position.x.toFixed(3), +c.root.position.z.toFixed(3) ],
    agarre: [ +c.ctx.targetHandWorld.x.toFixed(3), +c.ctx.targetHandWorld.y.toFixed(3), +c.ctx.targetHandWorld.z.toFixed(3) ],
    dom: {
      hombro: pos(cad.dom.arm), codo: pos(cad.dom.foreArm), mano: pos(cad.dom.hand),
      sideX: cad.dom.sideX,
    },
    libre: {
      hombro: pos(cad.off.arm), codo: pos(cad.off.foreArm), mano: pos(cad.off.hand),
      sideX: cad.off.sideX,
    },
  };
}, etiqueta);
console.log(JSON.stringify(await dump('t+1.2s'), null, 1));
await p.waitForTimeout(2500);
console.log(JSON.stringify(await dump('t+3.7s'), null, 1));
await p.waitForTimeout(3000);
console.log(JSON.stringify(await dump('t+6.7s'), null, 1));
await p.waitForTimeout(3000);
console.log(JSON.stringify(await dump('t+9.7s'), null, 1));
await b.close();
process.exit(0);
