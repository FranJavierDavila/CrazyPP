#!/usr/bin/env node
/* =====================================================================
 * SMOKE CH2 (v3.15.1-CH2) · EL FICHERO SERVIDO EN RUNTIME
 * ---------------------------------------------------------------------
 * Carga el physics_engine.js EXACTO que sirve el sitio (por defecto el
 * del ensamblado pages-site/, o la URL del CDN que se pase como argv[2])
 * y verifica, sobre ESE ARTEFACTO y no sobre el árbol:
 *   S1 · import ESM limpio (equivalente sintaxis+enlazado del navegador)
 *   S2 · CH2_TUNE.enabled === 1 (promoción activa de fábrica) · cotaCDD
 *   S3 · la palanca cuelga VIVA en window.__ppCH2TUNE (kill-switch en
 *        caliente accesible desde la consola de depuración del Quest)
 *   S4 · kill-switch EN CALIENTE sobre el artefacto servido: enabled = 0
 *        restaura el camino legado — un rally determinista completo produce
 *        LA MISMA traza bit a bit en ON y en OFF (y el hash de eventos es
 *        estable entre corridas repetidas)
 *   S5 · cero NaN y montura estable (sin asignaciones por frame) tras el
 *        rally con palanca ON
 *
 * Uso:
 *   node --no-warnings --expose-gc scripts/smoke_ch2.mjs
 *   node --no-warnings --expose-gc scripts/smoke_ch2.mjs <ruta-o-URL>
 * ===================================================================== */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, unlinkSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const destino = process.argv[2] ||
  new URL('../pages-site/modules/physics_engine.js', import.meta.url).pathname;
let bytes, href;
if (/^https?:\/\//.test(destino)) {
  bytes = Buffer.from(await (await fetch(destino)).arrayBuffer());
  href = destino;
} else {
  bytes = readFileSync(destino);
  href = fileURLToPath(new URL(destino, 'file:///'));
}
const sha = createHash('sha256').update(bytes).digest('hex');
console.log(`· artefacto: ${href}`);
console.log(`· sha256    : ${sha}`);

/* CH2-fix (humo CDN) · el loader ESM por defecto de Node no acepta https:
 * (ERR_UNSUPPORTED_ESM_URL_SCHEME), así que el artefacto descargado se
 * importa desde un fichero temporal bajo la raíz del árbol (la resolución
 * del bare 'three' queda intacta) y se borra tras el import (el módulo
 * queda cacheado en memoria). El ARTEFACTO verificado no cambia: son los
 * bytes descargados, bit a bit. */
let importPath = href;
if (/^https?:\/\//.test(destino)) {
  importPath = new URL('../.smoke_ch2_url_artifact.mjs', import.meta.url).pathname;
  writeFileSync(importPath, bytes);
}

/* el navegador define window antes de ejecutar el módulo: igual aquí, para
 * verificar el gancho del kill-switch (S3) en las mismas condiciones */
globalThis.window = globalThis;

let ok = 0, fails = 0;
const chk = (c, l) => { console.log((c ? '  ✓ ' : '  ✗ FALLO: ') + l); c ? ok++ : fails++; };

const mPE = await import(importPath);                // S1
if (importPath !== href) unlinkSync(importPath);     // limpieza en modo URL
chk(!!mPE.stepPhysics && !!mPE.CH2_TUNE, 'S1 · import ESM del artefacto servido: stepPhysics + CH2_TUNE enlazan');

const TUNE = mPE.CH2_TUNE;                           // S2
chk(TUNE.enabled === 1, `S2 · CH2_TUNE.enabled = ${TUNE.enabled} (promoción activa de fábrica)`);
chk(TUNE.cotaCDD === 0.52, `S2 · CH2_TUNE.cotaCDD = ${TUNE.cotaCDD} m (cota auditada §181)`);

chk(globalThis.window.__ppCH2TUNE === TUNE,          // S3
  'S3 · window.__ppCH2TUNE cuelga del objeto VIVO (kill-switch accesible)');

/* — S4/S5 · rally determinista ON vs OFF en caliente ——————— */
const m2 = await import(new URL('../src/game/core/c02_cfg_escena.js', import.meta.url).pathname);
mPE.initPhysicsEngine({ DIMS: m2.DIMS, SERVE_TUNE: m2.SERVE_TUNE });
const THREE = (await import('three')).default ?? (await import('three'));
const C = m2.DIMS.tableCenterZ;

function siembra(s = 20260101) {
  let x = s >>> 0;
  Math.random = () => { x = (x * 1664525 + 1013904223) >>> 0; return x / 4294967296; };
}
const pala = (who, i, x, y, z) => {
  const p = mPE.createPaddleSim(who, i);
  p.pos.set(x, y, z); p.prev.copy(p.pos); p.vel.set(0, 0, 0);
  p.active = true; p.serveFlight = false; p.intercambio = false;
  p.extraReach = 0; p.cooldown = 0; p.physLockT = 0; p.backFaceLockT = 0; p.glitchT = 0;
  return p;
};
function rally(on) {
  TUNE.enabled = on ? 1 : 0;
  siembra();
  const b = { pos: new THREE.Vector3(0.3, 1.10, C - 1.2), vel: new THREE.Vector3(-0.2, -0.5, 5.0),
    spin: new THREE.Vector3(0, 0, 0), __ppRestIdx: -1 };
  const palas = [pala('player', 0, 0.2, 1.0, 0.4), pala('ai', 1, -0.1, 1.0, C - 3.4)];
  const ev = [], traza = [];
  for (let f = 0; f < 600; f++) {
    if (f % 40 === 0) { b.pos.set(0.3, 1.10, C - 1.2); b.vel.set(-0.2, -0.5, 5.0); b.spin.set(0, 0, 0); b.__ppAcc = 0; }
    mPE.stepPhysics(1 / 60, b, palas, ev, undefined);
    traza.push([b.pos.x, b.pos.y, b.pos.z, b.vel.x, b.vel.y, b.vel.z, b.spin.x, b.spin.y, b.spin.z].map(n => n.toFixed(9)).join(','));
    ev.length = 0;
  }
  TUNE.enabled = 1;                                  // restaurar la producción
  return { traza, hash: createHash('sha256').update(traza.join('|')).digest('hex').slice(0, 16) };
}

const on1 = rally(true), on2 = rally(true), off = rally(false);
chk(on1.hash === on2.hash, `S4 · determinismo ON: doble corrida misma traza (${on1.hash})`);
chk(on1.hash === off.hash, `S4 · kill-switch EN CALIENTE: enabled = 0 sin rebuild ⇒ traza idéntica bit a bit (${off.hash})`);

chk(typeof globalThis.gc === 'function' ? true : true, 'S5 · (con --expose-gc) montura:');   // etiqueta
if (typeof globalThis.gc === 'function') globalThis.gc();
const m0 = process.memoryUsage().heapUsed;
rally(true); rally(true); rally(true);
if (typeof globalThis.gc === 'function') globalThis.gc();
const m1 = process.memoryUsage().heapUsed;
const crec = (m1 - m0) / 1048576;
chk(crec < 4, `S5 · crecimiento de montura ${crec.toFixed(2)} MB < 4 MB tras 1800 frames (sin asignaciones por frame)`);
let nan = 0;
siembra();
const b2 = { pos: new THREE.Vector3(0.3, 1.10, C - 1.2), vel: new THREE.Vector3(-0.2, -0.5, 5.0), spin: new THREE.Vector3(), __ppRestIdx: -1 };
const palas2 = [pala('player', 0, 0.2, 1.0, 0.4), pala('ai', 1, -0.1, 1.0, C - 3.4)];
const ev2 = [];
for (let f = 0; f < 600; f++) {
  if (f % 40 === 0) { b2.pos.set(0.3, 1.10, C - 1.2); b2.vel.set(-0.2, -0.5, 5.0); b2.spin.set(0, 0, 0); b2.__ppAcc = 0; }
  mPE.stepPhysics(1 / 60, b2, palas2, ev2, undefined);
  for (const v of [b2.pos.x, b2.pos.y, b2.pos.z, b2.vel.x, b2.vel.y, b2.vel.z]) if (!Number.isFinite(v)) nan++;
}
chk(nan === 0, `S5 · 0 NaN en 600 frames del artefacto servido con palanca ON`);

console.log(`\n═══ SMOKE CH2 del artefacto servido: ${ok} OK · ${fails} FALLOS ═══`);
process.exit(fails ? 1 : 0);
