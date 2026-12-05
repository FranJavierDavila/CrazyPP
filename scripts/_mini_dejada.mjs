import { chromium } from 'playwright';
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
await p.addInitScript(() => { window.__pp2DPlay = true; localStorage.setItem('pp_lang', 'es'); });
await p.goto('http://localhost:3000/game.html', { waitUntil: 'domcontentloaded', timeout: 30000 });
await p.waitForFunction(() => window.__PP_GAME, null, { timeout: 30000 });
await p.waitForTimeout(1200);
for (let i = 0; i < 60; i++) {
  const glb = await p.evaluate(() => window.__PP_AVATAR_GLB);
  if (glb && glb.hasSkinnedMesh) break;
  await p.waitForTimeout(250);
}
await p.evaluate(() => { const g = window.__PP_GAME; g.mode = 'pre-hall'; g.switchMode('match'); });
await p.waitForTimeout(2500);
await p.evaluate(() => {
  const g = window.__PP_GAME;
  const r = g.renderer;
  if (!r.__ppCam) { r.__ppCam = true; r.__ppOrig = r.render.bind(r); }
  r.render = (scene, cam) => {
    cam.position.set(0.55, 1.45, -1.75);
    cam.lookAt(0.05, 1.12, -3.15);
    return r.__ppOrig(scene, cam);
  };
  // ocultar el banner JUGAR EN VR solo en el probe (como el dueño)
  ['#vrbtn', '#status'].forEach((id) => {
    const e = document.querySelector(id);
    if (e) e.style.display = 'none';
  });
});
let lungeMax = 0, capturada = false;
for (let k = 0; k < 40 && !capturada; k++) {
  if (k % 5 === 0) {
    await p.evaluate(() => {
      const g = window.__PP_GAME;
      g.rules.state = 'rally';
      if (g.ball.frozen !== undefined) g.ball.frozen = false;
      // bola CORTA y baja en el campo del RIVAL (justo tras la red)
      g.ball.pos.set(0.10, 0.98, -1.92);
      g.ball.vel.set(0, -0.4, -0.5);
      if (g.ball.spin) g.ball.spin.set(0, 0, 0);
      g.demoServeTimer = 1e9; g.demoToss = null;
    });
  }
  const vivo = await p.evaluate(() => {
    const c = window.__PP_GAME._avatGlb;
    if (!c || !c.listo || !c.root || !c.root.visible) return null;
    const pose = c.atado.getUltimaPose();
    return { lunge: pose ? pose.lungeT : 0 };
  });
  if (vivo && vivo.lunge > lungeMax) lungeMax = vivo.lunge;
  if (vivo && vivo.lunge > 0.42) {
    await p.screenshot({ path: '/home/z/my-project/download/avt2_f204_estocada.png' });
    capturada = true;
    console.log(`  · estocada capturada con lungeT ${vivo.lunge.toFixed(2)}`);
  }
  await p.waitForTimeout(280);
}
if (!capturada) {
  console.log(`  · sin umbral de zancada (lungeMax ${lungeMax.toFixed(2)}) — captura igualmente`);
  await p.screenshot({ path: '/home/z/my-project/download/avt2_f204_estocada.png' });
}
await b.close();
