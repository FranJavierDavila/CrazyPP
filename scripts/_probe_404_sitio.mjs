#!/usr/bin/env node
/* Lista TODOS los 404 del sitio ensamblado (mismo montaje que el smoke del deploy) */
import { chromium } from '/home/z/my-project/node_modules/playwright/index.mjs';
import http from 'http';
import fs from 'fs';
import path from 'path';

const SITE = '/home/z/my-project/pages-site';
const PREFIX = '/CrazyPP';
const PORT = 3007;

class Prefixed {
  constructor(req, res) { this.req = req; this.res = res; }
}
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p === PREFIX) p = '/';
  else if (p.startsWith(PREFIX + '/')) p = p.slice(PREFIX.length);
  const f = path.join(SITE, p === '/' ? 'index.html' : p);
  if (fs.existsSync(f) && fs.statSync(f).isFile()) {
    const ext = path.extname(f).toLowerCase();
    const mime = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json',
      '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary',
      '.webmanifest': 'application/manifest+json', '.css': 'text/css', '.txt': 'text/plain',
      '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.webp': 'image/webp' }[ext] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': mime });
    fs.createReadStream(f).pipe(res);
  } else {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('no');
  }
});

(async () => {
  await new Promise(r => server.listen(PORT, '127.0.0.1', r));
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const faltan = new Set();
  const origen = `http://127.0.0.1:${PORT}`;
  page.on('response', r => {
    if (r.url().startsWith(origen) && r.status() >= 400) {
      let p = r.url().split(origen)[1];
      if (p.startsWith(PREFIX)) p = p.slice(PREFIX.length);
      if (!p.startsWith('/socket.io') && !p.startsWith('/api/') && p !== '/favicon.ico')
        faltan.add(r.status() + ' ' + p);
    }
  });
  const perr = [];
  page.on('pageerror', e => perr.push(String(e)));
  await page.goto(`${origen}${PREFIX}/game.html`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(22000);
  const ver = await page.evaluate('() => window.__PP_VERSION || null').catch(() => null);
  await browser.close();
  server.close();
  console.log('__PP_VERSION:', ver);
  console.log('pageerrors:', perr.length ? perr.join(' | ') : '0');
  console.log('=== 404 ÚNICOS (' + faltan.size + ') ===');
  [...faltan].sort().forEach(l => console.log(l));
})();
