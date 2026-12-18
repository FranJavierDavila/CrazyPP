#!/usr/bin/env node
/* Diagnóstico fino del arranque: consola, timing de __PP_VERSION, SW */
import { chromium } from '/home/z/my-project/node_modules/playwright/index.mjs';

const origen = (process.argv[2] || 'http://127.0.0.1:13009').replace(/\/$/, '');
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const perr = [];
const cons = [];
page.on('pageerror', e => perr.push(String(e).slice(0, 200)));
page.on('console', m => { if (cons.length < 30) cons.push(m.type() + ': ' + m.text().slice(0, 160)); });

await page.goto(`${origen}/game.html`, { waitUntil: 'domcontentloaded', timeout: 60000 });
for (const t of [1, 3, 6, 10, 15, 22, 30]) {
  await page.waitForTimeout(t === 1 ? 1000 : (t - (t === 3 ? 1 : t === 6 ? 3 : t === 10 ? 6 : t === 15 ? 10 : t === 22 ? 15 : 22 - 22 + 0)) * 1000);
  const r = await page.evaluate(`(() => ({ v: typeof window.__PP_VERSION !== 'undefined' ? window.__PP_VERSION : null,
    badge: (document.getElementById('verBadge') || {}).textContent || null,
    body: document.body ? document.body.children.length : -1,
    sw: typeof navigator.serviceWorker !== 'undefined' && navigator.serviceWorker.controller ? 'controlado' : 'sin-controlador',
    url: location.pathname }))().catch(e => ({ err: String(e).slice(0, 100) }))`).catch(e => ({ err: 'eval:' + String(e).slice(0, 100) }));
  console.log(`t=${t}s`, JSON.stringify(r));
}
await browser.close();
console.log('--- pageerrors:', perr.length ? perr.join(' | ') : '0');
console.log('--- consola (primeras):');
cons.slice(0, 12).forEach(c => console.log('   ', c));
