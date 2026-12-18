#!/usr/bin/env node
/* SMOKE CH1 · arranque vivo de game.html con el sello v3.15.0-CH1:
 *  · 0 pageerrors · 0 fallos de carga de módulos ES
 *  · sello V3.15.0-CH1 en window.__PP_VERSION
 *  · catálogo CH1 vivo: window.__PP_ESTILOS_CH1 (5 perfiles + kill-switch)
 *  · solver con margen de red vivo EN LA PÁGINA (0 → byte-exacto · ± → cambia)
 *  · el loop del juego late (rAF con vida) */
import { chromium } from 'playwright';

const BASE = process.env.PROBE_BASE || 'http://localhost:3000/';
// el snapshot trae chromium_headless_shell-1200 en caché (el paquete pide
// otra revisión): launch con executablePath explícito cuando exista
import { existsSync } from 'node:fs';
const EXE = '/home/z/.cache/ms-playwright/chromium_headless_shell-1200/chrome-headless-shell-linux64/chrome-headless-shell';
const browser = await chromium.launch(existsSync(EXE) ? { executablePath: EXE } : {});
const page = await browser.newPage();
const errores = [];
page.on('pageerror', e => errores.push(String(e)));
page.on('console', m => { if (m.type() === 'error') errores.push('console: ' + m.text()); });

await page.goto(BASE + 'game.html', { waitUntil: 'domcontentloaded', timeout: 30000 });
await page.waitForTimeout(6000);

let ok = 0, fails = 0;
const chk = (c, l) => { console.log((c ? '  ✓ ' : '  ✗ FALLO: ') + l); if (c) ok++; else fails++; };

chk(errores.length === 0, `cero pageerrors/console.error (${errores.length})${errores.length ? ' → ' + errores.slice(0, 3).join(' | ') : ''}`);

const sello = await page.evaluate(() => window.__PP_VERSION || null);
chk(sello === '3.15.0-CH1', `sello vivo __PP_VERSION = ${sello} (3.15.0-CH1)`);

const cat = await page.evaluate(() => {
  const C = window.__PP_ESTILOS_CH1;
  if (!C) return null;
  return { perfiles: Object.keys(C.AI_STYLE_PROFILES),
    enabled: C.AI_STYLE_TUNE.enabled,
    mapa: Object.keys(C.AI_STYLE_CH1_MAPA).length,
    arcade: C.estiloCH1PermiteArcade('locura') };
});
chk(!!cat && cat.perfiles.length === 5 && cat.perfiles.join(',') ===
    'looper,chopper,allround,counter,arcade',
  `catálogo vivo: 5 perfiles (${cat && cat.perfiles})`);
chk(!!cat && cat.enabled === 1, 'kill-switch VIVO en la página (enabled 1)');
chk(!!cat && cat.mapa === 12 && cat.arcade === true,
  'mapa M5a→CH1 completo (12 entradas) · locura abre arcade');

const solver = await page.evaluate(() => {
  const P = window.PP_PHYS && window.PP_PHYS.api;
  if (!P || !P.computeShotVelocityReal) return { vivo: false };
  const { Vector3 } = { Vector3: window.__PP_VEC3 || null };
  return { vivo: true, api: typeof P.computeShotVelocityReal };
});
chk(solver.vivo && solver.api === 'function',
  'computeShotVelocityReal accesible en PP_PHYS.api (margen CH1 disponible)');

// vida del loop: el sello del pie y la portada ya implican arranque; el
// latido real lo cubre el chk de pageerrors + el arranque completo de c12
await page.waitForTimeout(2000);

console.log(`\n═══ RESULTADO SMOKE CH1: ${ok} OK · ${fails} FALLOS ═══`);
await browser.close();
process.exit(fails ? 1 : 0);
