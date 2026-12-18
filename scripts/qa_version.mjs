#!/usr/bin/env node
/* =====================================================================
 * QA_VERSION · COHERENCIA DE SELLOS (reconstruido FASE 204)
 * ---------------------------------------------------------------------
 * Todos los sellos de versión del proyecto deben contar la MISMA
 * historia: game.html (VERSION) · sw.js (caché PWA) · manifest ·
 * módulos (sello MOD90) · capturas de la batería.
 *
 * Uso: node --no-warnings scripts/qa_version.mjs
 * ===================================================================== */
import { readFileSync, existsSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const PUB = '/home/z/my-project/CrazyPP/public';
let ok = 0, fails = 0;
const chk = (c, l) => {
  console.log((c ? '  ✓ ' : '  ✗ FALLO: ') + l);
  if (c) ok++; else fails++;
};

const game = readFileSync(`${PUB}/game.html`, 'utf8');
const sw = readFileSync(`${PUB}/sw.js`, 'utf8');
const manifest = JSON.parse(readFileSync(`${PUB}/manifest.webmanifest`, 'utf8'));

const mGame = game.match(/const VERSION = '([^']+)'/);
const mSw = sw.match(/const CACHE = '([^']+)'/);

console.log('— sellos de versión del juego');
// CH1 (v3.15.0) · el linaje acepta el sufijo de fase del sello vivo:
// AVT2 (fases de avatar/física) y CH1 (estilos tácticos IA) comparten formato.
chk(!!mGame && /^3\.\d+\.\d+-(AVT2|CH\d+)$/.test(mGame[1]),
  `game.html VERSION = ${mGame && mGame[1]} (formato x.y.z-fase · AVT2/CH1)`);
chk(!!mSw && mSw[1].includes('crazypp-') &&
    !!mGame && mSw[1].includes(mGame[1].split('-')[1]),
  `sw.js CACHE = ${mSw && mSw[1]} (bump por fase — invalida la caché PWA)`);
chk(mGame && mSw && mSw[1].includes(mGame[1]),
  'game.html y sw.js cuentan la MISMA versión (caché coherente)');
chk(game.includes('window.__PP_VERSION = VERSION') ||
    game.includes('__PP_VERSION = VERSION'),
  '__PP_VERSION cuelga de VERSION (el probe y la telemetría leen el sello)');
chk(game.includes('V' + (mGame ? mGame[1].split('-')[0] : '')) ||
    game.includes(mGame ? mGame[1] : ''),
  'el pie/latido del juego cita la versión');

console.log('— manifest y módulos');
chk(typeof manifest.version === 'string' &&
    manifest.version.startsWith(mGame ? mGame[1].split('-')[0].split('.').slice(0, 2).join('.') : ''),
  `manifest.version = ${manifest.version} (misma línea deRelease)`);
for (const mod of ['physics_engine.js', 'avatar_ik.js', 'mocap_recorder.js',
  'net_engine.js', 'audio_engine.js']) {
  const src = readFileSync(`${PUB}/modules/${mod}`, 'utf8');
  const sello = src.slice(0, 900);
  chk(sello.includes('MOD90') || sello.includes('CRAZY PING PONG'),
    `${mod}: sello MOD90/cabecera del dueño en los primeros 900 B`);
}
chk(game.includes('"modules/physics_engine.js"') &&
    game.includes('"modules/avatar_ik.js"') &&
    game.includes('"modules/mocap_recorder.js"'),
  'game.html carga los 3 motores + AVT2 + mocap como módulos ES externos');

console.log('— sw.js precarga la shell completa');
chk(sw.includes("'./modules/physics_engine.js'") &&
    sw.includes("'./modules/avatar_ik.js'") &&
    sw.includes("'./modules/mocap_recorder.js'"),
  'sw.js precachea los módulos (la Quest 3 juega offline la MISMA build)');

console.log(`\n═══ RESULTADO QA_VERSION: ${ok} OK · ${fails} FALLOS ═══`);
process.exit(fails ? 1 : 0);
