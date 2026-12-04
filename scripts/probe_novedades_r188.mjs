// probe_novedades_r188 · verifica public/novedades.html + actualizar.html
// (overflow a 375 px, enlaces, contenido) y saca capturas para inspección.
import { chromium } from 'playwright';
import { mkdirSync } from 'fs';

mkdirSync('/tmp/render', { recursive: true });
const { fileURLToPath } = await import('node:url');
const RAIZ = fileURLToPath(new URL('..', import.meta.url));
const base = 'file://' + RAIZ + 'public/';
const b = await chromium.launch();
let fallos = 0;
const chk = (ok, msg) => { console.log((ok ? '  ✓ ' : '  ✗ ') + msg); if (!ok) fallos++; };

for (const [pg, ancho] of [['novedades.html', 375], ['novedades.html', 900],
                           ['actualizar.html', 375]]) {
  const p = await b.newPage({ viewport: { width: ancho, height: 800 } });
  await p.goto(base + pg, { waitUntil: 'load' });
  const r = await p.evaluate(() => ({
    overX: document.documentElement.scrollWidth >
           document.documentElement.clientWidth,
    enlaces: [...document.querySelectorAll('a')].map((a) =>
      ({ t: a.textContent.trim().slice(0, 40), h: a.getAttribute('href') })),
    h1: document.querySelector('h1')?.textContent || '',
    arts: document.querySelectorAll('article').length,
  }));
  console.log(`${pg} @${ancho}px → h1="${r.h1}" · artículos=${r.arts}`);
  chk(!r.overX, `sin overflow horizontal a ${ancho}px`);
  if (pg === 'novedades.html') {
    // CHP5 fase 212: la tarjeta 3.10.11-CHMP5 entra en cabeza
    chk(r.arts === 16,
      'las 16 tarjetas de versión (3.7.0/3.7.1/3.7.2/3.7.7/3.7.8/3.7.9/3.7.10/' +
      '3.9.0/3.10.0/3.10.2/3.10.3/3.10.4/3.10.5/3.10.7/3.10.9/3.10.11)');   // cambio intencional por sello (fase 212: +3.10.11-CHMP5)
    chk(r.enlaces.some((e) => e.h === 'game.html'), 'enlace volver al juego');
    chk(r.enlaces.some((e) => e.h === 'actualizar.html'), 'enlace a actualizar');
  } else {
    chk(r.enlaces.some((e) => e.h === 'novedades.html'),
        'actualizar enlaza a novedades');
  }
  if (ancho === 375) {
    await p.screenshot({ path: `/tmp/render/nov_${pg.replace('.html', '')}.png`,
                         fullPage: true });
  }
  await p.close();
}
await b.close();
console.log(fallos ? `FALLOS: ${fallos}` : 'PROBE NOVEDADES: TODO OK');
process.exit(fallos ? 1 : 0);
