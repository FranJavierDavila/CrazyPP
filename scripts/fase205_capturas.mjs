#!/usr/bin/env node
/* fase205_capturas · verificación VISUAL de LA TIENDA en el vivo
 * =====================================================================
 * Capturas del dueño (1280×800): vestíbulo con la tarjeta TIENDA, la
 * cartela compuesta (arte + contenido vivo), las categorías (avatares/
 * marcos/bolas/halls/superpoderes/recarga/próximamente) y MI PERFIL
 * filtrado (sólo libre o comprado). Comprueba también 0 excepciones y
 * el flujo REAL de clicks (vestíbulo → tienda → categoría).
 * Uso: node scripts/fase205_capturas.mjs   (servidor :3000 ya en marcha)
 */
import { chromium } from 'playwright';

const BASE = process.env.PROBE_BASE || 'http://localhost:3000/';
const SALIDA = process.env.F205_SALIDA || '/tmp/f205';
let fallos = 0;
const chk = (ok, msg) => {
  console.log((ok ? '  ✓ ' : '  ✗ FALLO: ') + msg);
  if (!ok) fallos++;
};

const b = await chromium.launch({
  executablePath: process.env.F205_CHROME ||
    '/home/z/.cache/ms-playwright/chromium-1200/chrome-linux64/chrome',
  args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader',
         '--disable-dev-shm-usage', '--no-sandbox',
         '--autoplay-policy=no-user-gesture-required'],
});
const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
const errores = [];
p.on('pageerror', (e) => errores.push(String(e && e.message || e)));
p.on('console', (m) => {
  if (m.type() === 'error' &&
      !/favicon|socket\.io|net::|ERR_|Failed to load resource/i.test(m.text())) {
    errores.push('console: ' + m.text());
  }
});
await p.addInitScript(() => {
  try {
    window.__pp2DPlay = true;
    localStorage.setItem('pp_lang', 'es');
    localStorage.setItem('pp_player_name', 'XAVIER');
    localStorage.setItem('pp_compras', JSON.stringify(['marco:magenta']));
    localStorage.setItem('pp_mesaskin', 'blanca');
    localStorage.setItem('pp_bolaskin', 'neon');
  } catch (e) { /* */ }
});
await p.goto(BASE + 'game.html', { waitUntil: 'domcontentloaded', timeout: 30000 });
await p.waitForFunction(() => window.__PP_VERSION && window.__PP_GAME,
  null, { timeout: 30000 });
await p.waitForTimeout(1800);
chk(true, 'juego vivo (VERSION ' +
  (await p.evaluate(() => window.__PP_VERSION)) + ')');

await p.evaluate(() => {
  for (const id of ['vrbtn', 'status']) {
    const el = document.getElementById(id);
    if (el) el.style.display = 'none';
  }
});
const foto = async (n) => {
  await p.waitForTimeout(420);
  await p.screenshot({ path: `${SALIDA}/${n}.png` });
  console.log('  📸 ' + n);
};

/* abre el vestíbulo (menú principal) */
await p.evaluate(() => {
  const g = window.__PP_GAME;
  if (!g.menuOpen) g.toggleMenu();
  g.menuPage = 'main';
  g._uiModoVals = {};          // re-decide con el arte ya en caché
  g.drawMenu();
});
await p.evaluate(() => {
  const g = window.__PP_GAME;
  const hay = g.menuRects.some((r) => r.id === 'page:tienda');
  console.log('TARJETA TIENDA EN RECTS: ' + hay);
});
await foto('01_vestibulo');

/* flujo REAL: click en la tarjeta TIENDA del vestíbulo */
await p.evaluate(() => {
  const g = window.__PP_GAME;
  const i = g.menuRects.findIndex((r) => r.id === 'page:tienda');
  g.menuClick(i);
});
chk(await p.evaluate(() => window.__PP_GAME.menuPage === 'tienda'),
  'click tienda → menuPage=tienda (flujo real)');
await foto('02_tienda_cartela');

/* hover de una categoría: la máscara amarilla del dueño */
await p.evaluate(() => {
  const g = window.__PP_GAME;
  const i = g.menuRects.findIndex((r) => r.id === 'page:tiendapo');
  g.menuHover = [i];
  g.drawMenu();
});
await foto('03_tienda_hover_mascara');
await p.evaluate(() => {
  const g = window.__PP_GAME;
  g.menuHover = [];
  g.drawMenu();
});

/* flujo REAL: click en la categoría SUPERPODERES */
await p.evaluate(() => {
  const g = window.__PP_GAME;
  const i = g.menuRects.findIndex((r) => r.id === 'page:tiendapo');
  g.menuClick(i);
});
chk(await p.evaluate(() => window.__PP_GAME.menuPage === 'tiendapo'),
  'click categoría → menuPage=tiendapo (flujo real)');
await foto('04_tiendapo_superpoderes');

/* resto de categorías por navegación directa (mismo despacho) */
const paginas = [
  ['tiendav', '05_tiendav_avatares'],
  ['tiendama', '06_tiendama_marcos'],
  ['tiendabo', '07_tiendabo_bolas'],
  ['tiendaha', '08_tiendaha_halls'],
  ['tiendarec', '09_tiendarec_recarga'],
  ['tiendapa', '10_tiendapa_proximamente'],
];
for (const [pg, fotoN] of paginas) {
  await p.evaluate((pg) => {
    const g = window.__PP_GAME;
    g.menuPage = pg;
    g._compraArm = null;
    g.drawMenu();
  }, pg);
  await foto(fotoN);
}

/* compra REAL de dos toques: Marco Neón (700) en la tienda */
await p.evaluate(() => {
  const g = window.__PP_GAME;
  g.stats.data.monedas = 5000;
  g.menuPage = 'tiendama';
  g._teScroll = { marco: 2 };   // fila del Neón (índice 9 → fila 3)
  g.drawMenu();
  const i = g.menuRects.findIndex((r) => r.id === 'pmarco:neon');
  g.menuClick(i);               // 1.º toque: arma
  g.menuClick(i);               // 2.º toque: compra + equipa
});
await foto('11_compra_marco_neon');
chk(await p.evaluate(() => {
  const g = window.__PP_GAME;
  const compras = JSON.parse(localStorage.getItem('pp_compras') || '[]');
  return compras.indexOf('marco:neon') >= 0 &&
    g._perfil.marco === 'neon';
}), 'compra 2 toques → pp_compras marco:neon + equipado');

/* MI PERFIL: la rejilla avatar/marco SÓLO libre o comprado */
await p.evaluate(() => {
  const g = window.__PP_GAME;
  g.menuPage = 'perfil_edit';
  g._peTab = 'avatar';
  g.drawMenu();
});
await foto('12_perfil_edit_avatar_filtrado');
await p.evaluate(() => {
  const g = window.__PP_GAME;
  const ids = g.menuRects
    .filter((r) => r.id && r.id.indexOf('pavatar:') === 0)
    .map((r) => r.id.slice(8));
  console.log('AVATARES EN MI PERFIL: ' + ids.join(','));
});
chk(await p.evaluate(() => {
  const g = window.__PP_GAME;
  const visibles = g.menuRects
    .filter((r) => r.id && r.id.indexOf('pavatar:') === 0)
    .length;
  return visibles > 0 && visibles < 25;   // catálogo = 25 (24 + Cyber)
}), 'Mi Perfil avatar: muestra menos que el catálogo completo (filtro)');

/* Mi Perfil avatar tras COMPRAR cyber: debe aparecer */
await p.evaluate(() => {
  const g = window.__PP_GAME;
  g.stats.data.monedas = 9000;
  g._comprar('avatar', 'cyber', 1200);
  g.drawMenu();
});
chk(await p.evaluate(() => {
  const g = window.__PP_GAME;
  return g.menuRects.some((r) => r.id === 'pavatar:cyber');
}), 'Cyber comprado → aparece en Mi Perfil (equipable)');
await foto('13_perfil_avatar_cyber');

/* vuelta a la tienda desde una categoría (shell volver) */
await p.evaluate(() => {
  const g = window.__PP_GAME;
  g.menuPage = 'tiendapo';
  g.drawMenu();
  const i = g.menuRects.findIndex((r) => r.id === 'page:tienda');
  g.menuClick(i);
});
chk(await p.evaluate(() => window.__PP_GAME.menuPage === 'tienda'),
  'volver de categoría → tienda');

chk(errores.length === 0,
  `0 excepciones JS en toda la sesión (${errores.length})`);
if (errores.length) console.log(errores.slice(0, 6).join('\n'));

await b.close();
console.log(fallos === 0 ? 'CAPTURAS F205: TODO OK' :
  `CAPTURAS F205: ${fallos} fallos`);
process.exit(fallos === 0 ? 0 : 1);
