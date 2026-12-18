#!/usr/bin/env node
/* Verificación en vivo del sitio publicado: versión, errores y 404 */
import { chromium } from '/home/z/my-project/node_modules/playwright/index.mjs';

const URL = process.argv[2] || 'https://crazypp-avt2-gs0b.zai-ai.site';
const origen = URL.replace(/\/$/, '');
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const fallos = new Set();
const perr = [];
page.on('response', r => {
  try {
    const u = r.url();
    if (u.startsWith(origen) && r.status() >= 400) {
      const p = u.slice(origen.length) || '/';
      if (!p.startsWith('/socket.io') && !p.startsWith('/api/') && p !== '/favicon.ico')
        fallos.add(r.status() + ' ' + p.split('?')[0]);
    }
  } catch (e) { /* */ }
});
page.on('pageerror', e => perr.push(String(e).slice(0, 160)));
await page.goto(`${origen}/game.html`, { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForTimeout(22000);
const ver = await page.evaluate('window.__PP_VERSION || null').catch(() => 'EVAL_ERROR');
const badge = await page.evaluate("(document.getElementById('verBadge')||{}).textContent || null").catch(() => null);
await browser.close();
console.log('URL:', origen);
console.log('window.__PP_VERSION:', ver);
console.log('badge verBadge:', badge);
console.log('pageerrors:', perr.length ? '\n  ' + perr.join('\n  ') : '0');
console.log('4xx/5xx propios:', fallos.size ? '\n  ' + [...fallos].sort().join('\n  ') : '0');
