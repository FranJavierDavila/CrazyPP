#!/usr/bin/env node
/* debug_pala_idle · dónde está la pala en guardia (idle) en el vivo */
import { chromium } from 'playwright';

const BASE = process.env.PROBE_BASE || 'http://localhost:3000/';
const b = await chromium.launch({
  args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader',
         '--disable-dev-shm-usage', '--no-sandbox'],
});
const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
await p.addInitScript(() => {
  try {
    window.__pp2DPlay = true;
    localStorage.setItem('pp_lang', 'es');
  } catch (e) { /* */ }
});
await p.goto(BASE + 'game.html', { waitUntil: 'domcontentloaded', timeout: 30000 });
await p.waitForFunction(() => window.__PP_VERSION && window.__PP_GAME, null, { timeout: 30000 });
for (let i = 0; i < 60; i++) {
  const glb = await p.evaluate(() => window.__PP_AVATAR_GLB);
  if (glb && glb.hasSkinnedMesh) break;
  await p.waitForTimeout(250);
}
await p.evaluate(() => { const g = window.__PP_GAME; g.mode = 'pre-hall'; g.switchMode('match'); });
await p.waitForTimeout(1500);
/* planta cámara lateral-cercana al lado derecho del rival */
await p.evaluate(() => {
  const r = window.__PP_GAME.renderer;
  r.__ppOrigRender = r.render.bind(r);
  r.render = (scene, cam) => {
    cam.position.set(1.15, 1.30, -2.35);
    cam.lookAt(-0.12, 1.05, -3.05);
    return r.__ppOrigRender(scene, cam);
  };
});
await p.waitForTimeout(900);
const info = await p.evaluate(() => {
  const g = window.__PP_GAME;
  const c = g._avatGlb;
  const at = c.atado;
  const out = { clones: [], handR: null, handL: null, pose: null };
  /* busca clones de pala en la escena */
  at.root.traverse((o) => {
    const n = (o.name || '').toLowerCase();
    if (o.isMesh && (n.includes('pala') || n.includes('paddle') || n.includes('blade') ||
        (o.parent && (o.parent.name || '').toLowerCase().includes('pala')))) {
      const wp = o.getWorldPosition(new (o.position.constructor)());
      out.clones.push({ name: o.name, parent: o.parent && o.parent.name,
        visible: o.visible, pos: [+wp.x.toFixed(3), +wp.y.toFixed(3), +wp.z.toFixed(3)] });
    }
  });
  const T = (n) => at.bones['mixamorig:' + n];
  if (T('RightHand')) {
    const w = T('RightHand').getWorldPosition(new (o3())());
    out.handR = [+w.x.toFixed(3), +w.y.toFixed(3), +w.z.toFixed(3)];
  }
  function o3() { return window.__PP_GAME.ball.pos.constructor; }
  if (T('LeftHand')) {
    const w = T('LeftHand').getWorldPosition(new (o3())());
    out.handL = [+w.x.toFixed(3), +w.y.toFixed(3), +w.z.toFixed(3)];
  }
  const pose = at.getUltimaPose();
  out.pose = { izq: pose.izqPose, natY: pose.natYAxisY, codoH: pose.codoHombroDxM,
    codoLat: pose.codoLatM };
  /* holder del avatar (montura de pala) */
  out.holder = at.modelHolder ? at.modelHolder.children.map((k) => k.name || k.type) : null;
  /* ¿el socket nativo tiene el clon? */
  if (at.socketDomActual && at.socketDomActual.grupo) {
    out.socketHijos = at.socketDomActual.grupo.children.map((k) =>
      (k.name || k.type) + ' vis=' + k.visible);
    const wp = at.socketDomActual.grupo.getWorldPosition(new (o3())());
    out.socketPos = [+wp.x.toFixed(3), +wp.y.toFixed(3), +wp.z.toFixed(3)];
  }
  return out;
});
console.log(JSON.stringify(info, null, 1));
await p.screenshot({ path: '/home/z/my-project/download/_debug_pala_idle_lateral.png' });
await b.close();
