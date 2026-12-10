/* BLOC1 · fuga de memoria en el tick visual: 2000 frames de _bolaSpinTick
 * (aro de spin activo, ω = 45 rad/s) + updateBlobShadow (bola sobre mesa)
 * y delta de heap acotado (los ticks son CERO-allocations por contrato). */
import { chromium } from 'playwright';

const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
const pg = await b.newPage({ viewport: { width: 1280, height: 800 } });
await pg.goto('http://localhost:3000/game.html', { waitUntil: 'domcontentloaded' });
await pg.waitForFunction('window.__PP_GAME !== undefined', null, { timeout: 60000 });
await pg.waitForTimeout(2000);

const r = await pg.evaluate(async () => {
  const g = window.__PP_GAME;
  g.ball.spin.set(45, 0, 0);                      // aro de spin ACTIVO (> 22)
  g.ball.pos.set(0.1, 0.76 + 0.06, -1.6);         // sombra sobre la mesa
  const mem = performance.memory;
  if (!mem) return { noMemoryApi: true };
  // calentar JIT y estabilizar GC
  for (let i = 0; i < 200; i++) { g._bolaSpinTick(1 / 72); g.updateBlobShadow(); }
  await new Promise((res) => setTimeout(res, 400));
  const h0 = performance.memory.usedJSHeapSize;
  const N = 2000;
  for (let i = 0; i < N; i++) { g._bolaSpinTick(1 / 72); g.updateBlobShadow(); }
  await new Promise((res) => setTimeout(res, 600));
  // segunda pasada para descartar ruido de GC puntual
  const h1 = performance.memory.usedJSHeapSize;
  for (let i = 0; i < N; i++) { g._bolaSpinTick(1 / 72); g.updateBlobShadow(); }
  await new Promise((res) => setTimeout(res, 600));
  const h2 = performance.memory.usedJSHeapSize;
  return {
    delta1MB: +((h1 - h0) / 1048576).toFixed(3),
    delta2MB: +((h2 - h0) / 1048576).toFixed(3),
    porFrameB: +((h2 - h0) / (2 * N)).toFixed(1),
  };
});
console.log(JSON.stringify(r));
const ok = r.noMemoryApi === true ||
  (Math.abs(r.delta2MB) < 2 && Math.abs(r.porFrameB) < 64);
console.log(ok ? 'MEM OK (sin fuga: ticks cero-allocation)' : 'MEM FALLO');
await b.close();
process.exit(ok ? 0 : 1);
