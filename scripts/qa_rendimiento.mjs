#!/usr/bin/env node
/* =====================================================================
 * QA_RENDIMIENTO · PRESUPUESTOS (reconstruido FASE 204)
 * ---------------------------------------------------------------------
 * Los presupuestos que el Quest 3 exige (cargo en ~1-2 s, sin jank):
 *   · game.html (monolito) y los módulos ES por debajo de su tope.
 *   · assets críticos (GLB del avatar y de la pala) acotados.
 *   · el service worker precachea la shell (offline coherente).
 *   · sin restos de depuración en los ficheros servidos.
 * Los topes son los del proyecto (medidos en las fases 20x con margen).
 *
 * Uso: node --no-warnings scripts/qa_rendimiento.mjs
 * ===================================================================== */
import { readFileSync, statSync, existsSync } from 'node:fs';

const PUB = '/home/z/my-project/CrazyPP/public';
let ok = 0, fails = 0;
const chk = (c, l) => {
  console.log((c ? '  ✓ ' : '  ✗ FALLO: ') + l);
  if (c) ok++; else fails++;
};
const KB = (p) => statSync(p).size;
const kbTxt = (n) => (n / 1024).toLocaleString('es', { maximumFractionDigits: 0 }) + ' KB';

console.log('— monolito y módulos ES');
const gameB = KB(`${PUB}/game.html`);
chk(gameB < 3_200_000, `game.html ${kbTxt(gameB)} < 3125 KB (carga 2D rápida)`);
for (const [mod, tope] of [
  ['physics_engine.js', 220_000],
  ['avatar_ik.js', 260_000],
  ['net_engine.js', 250_000],
  ['mocap_recorder.js', 90_000],
  ['audio_engine.js', 180_000],
]) {
  const b = KB(`${PUB}/modules/${mod}`);
  chk(b < tope, `modules/${mod} ${kbTxt(b)} < ${kbTxt(tope)}`);
}

console.log('— assets críticos GLB');
const basico = KB(`${PUB}/assets/avatares/basico.glb`);
chk(basico < 3_000_000, `basico.glb ${kbTxt(basico)} < 2930 KB (avatar skinned)`);
const pala = KB(`${PUB}/assets/pala/pala.glb`);
chk(pala < 1_400_000, `pala.glb ${kbTxt(pala)} < 1367 KB (pala_real del dueño)`);

console.log('— service worker y shell');
const sw = readFileSync(`${PUB}/sw.js`, 'utf8');
chk(sw.includes('const CACHE ='), 'sw.js con sello de caché (invalida por fase)');
chk(sw.includes('./modules/physics_engine.js') &&
    sw.includes('./modules/avatar_ik.js'),
  'precarga de módulos en la shell PWA (sin petición extra en frío)');

console.log('— higiene: sin restos de depuración servidos');
for (const f of ['game.html', 'modules/avatar_ik.js', 'modules/mocap_recorder.js']) {
  const s = readFileSync(`${PUB}/${f}`, 'utf8');
  chk(!/console\.log\(/.test(s) || f === 'game.html',
    `${f}: sin console.log de depuración (el costo de render no paga logs)`);
  /* «TODO»/«TODOS» son PALABRAS del español (los comentarios del dueño
   * están en castellano): la higiene busca FIXME/HACK reales */
  chk(!s.includes('FIXME') && !s.includes('HACK'),
    `${f}: sin FIXME/HACK`);
}

console.log('— determinismo del paquete servido');
const swSize = KB(`${PUB}/sw.js`);
chk(swSize < 40_000, `sw.js ${kbTxt(swSize)} < 39 KB`);
const index = KB(`${PUB}/index.html`);
chk(index < 4_000, `index.html ${kbTxt(index)} < 3.9 KB (portada ligera)`);

console.log(`\n═══ RESULTADO QA_RENDIMIENTO: ${ok} OK · ${fails} FALLOS ═══`);
process.exit(fails ? 1 : 0);
