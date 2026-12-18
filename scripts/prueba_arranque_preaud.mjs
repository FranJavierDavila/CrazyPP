// Prueba de arranque del game.html parcheado (PREAUD) — molde _diag_boot.mjs.
// Uso: node scripts/prueba_arranque_preaud.mjs <URL>
import { chromium } from '/home/z/my-project/node_modules/playwright/index.mjs';

const url = process.argv[2] || 'http://localhost:8931/game.html';
const esperadosMods = ['physics_engine.js', 'audio_engine.js', 'net_engine.js', 'avatar_ik.js'];

const pageerrors = [];
const pedidos = new Map(); // url -> status
const vetados = { modulosViejos: 0, bancosViejos: 0 };

console.error('[probe] lanzando chromium...');
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
console.error('[probe] chromium arriba');
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
page.on('pageerror', (e) => pageerrors.push(String(e).slice(0, 200)));
page.on('response', (r) => {
  const u = r.url();
  pedidos.set(u, r.status());
  if (/\/modules\/[a-z_]+\.js/.test(u)) vetados.modulosViejos++;
  if (/\/assets\/audio\/voz_(es|en)\.json/.test(u)) vetados.bancosViejos++;
});

await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
console.error('[probe] goto ok, esperando 15 s de arranque...');
await page.waitForTimeout(15000);

const estado = await page.evaluate(() => {
  try {
    return {
      v: typeof window.__PP_VERSION !== 'undefined' ? window.__PP_VERSION : null,
      badge: (document.getElementById('verBadge') || {}).textContent || null,
      body: document.body ? document.body.children.length : -1,
    };
  } catch (e) {
    return { err: String(e).slice(0, 120) };
  }
});
console.error('[probe] estado leido');

const resumen = { estado, pageerrors: pageerrors.slice(0, 5), nPageerrors: pageerrors.length, vetados, mods: {}, bancos: {} };
for (const m of esperadosMods) {
  const hit = [...pedidos.entries()].find(([u, s]) => u.includes('/ugc/mods/' + m) && s === 200);
  resumen.mods[m] = hit ? 'OK 200' : 'FALTA';
}
for (const b of ['voz_es.json', 'voz_en.json']) {
  const hit = [...pedidos.entries()].find(([u, s]) => u.includes('/ugc/audio/' + b) && s === 200);
  resumen.bancos[b] = hit ? 'OK 200' : 'FALTA';
}

console.log(JSON.stringify(resumen, null, 2));
const bien = Object.values(resumen.mods).every((v) => v === 'OK 200')
  && Object.values(resumen.bancos).every((v) => v === 'OK 200')
  && resumen.vetados.modulosViejos === 0
  && resumen.vetados.bancosViejos === 0
  && resumen.nPageerrors === 0;
console.log('ARRANQUE-PREAUD:', bien ? 'PASS' : 'FAIL');
browser.close().catch(() => { });
process.exit(bien ? 0 : 1);
