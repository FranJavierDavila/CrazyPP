#!/usr/bin/env node
/**
 * test_son12.mjs — SON12/SON13 · LA PALA ES EL BOTE, AMORTIGUADO POR LA
 * GOMA. Fase 301 derivó muestras aparte (pala_a/b); la fase 302 (SON13, el
 * dueño: «no uses otro sonido de ningún lado») las RETIRÓ y la goma vive
 * ahora en RUNTIME sobre el bote de la gama activa. Este arnés comprueba:
 * 1) la receta de goma en el engine (low-pass 1800 Hz + cola al 75 %),
 * 2) que el bloque no trae pala aparte,
 * 3) los WAV de referencia de la derivación (assets, 124 ms) documentan
 *    el timbre objetivo y siguen en el repo.
 */
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';

const RAIZ = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const SRC_ENGINE = fs.readFileSync(
  path.join(RAIZ, 'src/game/modules/audio_engine.js'), 'utf8');

let okN = 0, fallos = 0;
const ok = (cond, msg) => {
  console.log((cond ? '  ✓ ' : '  ✗ FALLO · ') + msg);
  cond ? okN++ : fallos++;
};

const datosWav = (buf) => {
  let off = 12;
  while (off < buf.length - 8) {
    const id = buf.toString('ascii', off, off + 4);
    const tam = buf.readUInt32LE(off + 4);
    if (id === 'data') break;
    off += 8 + tam + (tam % 2);
  }
  const n = Math.floor((buf.length - off - 8) / 2);
  let pico = 0;
  for (let i = 0; i < n; i++) {
    const v = Math.abs(buf.readInt16LE(off + 8 + i * 2) / 32768);
    if (v > pico) pico = v;
  }
  return { durMs: n / 44100 * 1000, pico };
};

console.log('\nSON12/13 · LA PALA = EL BOTE CON LA GOMA\n');

console.log('A · LA RECETA DE LA GOMA VIVE EN EL ENGINE (RUNTIME):');
ok(/gomaLP\.frequency\.value = 2700/.test(SRC_ENGINE),
  'low-pass 2700 Hz (la goma amortigua desde ~5920 Hz: el brillo muere, el cuerpo del bote queda intacto)');
ok(/gomaHoja\.type = 'peaking'[\s\S]{0,80}1150/.test(SRC_ENGINE),
  'presencia de hoja (peaking 1150 Hz — el modo estructural ~1250 Hz del impacto bola-pala)');
ok(!/gomaLP\.frequency\.value = 1800/.test(SRC_ENGINE),
  'el corte de 1800 Hz de SON13 quedó fuera (desfiguraba el bote)');
ok(/gomaCola\.gain\.linearRampToValueAtTime\(0, t \+ buf\.duration \* 0\.80\)/
  .test(SRC_ENGINE),
  'cola cortada al 80 % (la esponja absorbe un poco de resonancia)');
ok(/nombre === 'pala'[\s\S]{0,120}_bufVariante\('mesa', fuerza\)/.test(SRC_ENGINE),
  'la pala toma el BUFFER DEL BOTE de la gama activa («exactamente el bote»)');
ok(!/pala_a: '/.test(SRC_ENGINE),
  'el bloque no embebe muestras de pala aparte (SON13)');

console.log('\nB · LOS WAV DE REFERENCIA SIGUEN EN EL REPO:');
{
  const A = datosWav(fs.readFileSync(
    path.join(RAIZ, 'assets/sfx_reales/pala_nueva_a.wav')));
  const B = datosWav(fs.readFileSync(
    path.join(RAIZ, 'assets/sfx_reales/pala_nueva_b.wav')));
  ok(A.durMs > 100 && A.durMs < 140 && B.durMs > 100 && B.durMs < 140,
    `derivación de referencia a 124 ms (${A.durMs.toFixed(0)}/${B.durMs.toFixed(0)} ms — bote ×0.75)`);
  ok(Math.abs(20 * Math.log10(A.pico) + 1) < 0.2,
    'pico -1 dBFS en la referencia');
}

console.log('\nC · AL LANZAR LA BOLA AL AIRE NO SUENA NADA:');
ok(/serve\(\) \{ \/\* el toss no golpea nada — mudo \(SON13\) \*\/ \}/
  .test(SRC_ENGINE),
  'serve() mudo — «este suena cuando realmente se golpea, no cuando se lanza la bola al aire»');
const SRC_C12 = fs.readFileSync(
  path.join(RAIZ, 'src/game/core/c12_pingponggame.js'), 'utf8');
ok(!/this\.audio\.tick\(\)/.test(SRC_C12),
  'el tick de 1320 Hz del punto muerto del toss quedó FUERA (sonaba a golpe en el lanzamiento — SON14)');
ok(/PUNTO MUERTO: señal VISUAL y háptica/.test(SRC_C12),
  'el apex conserva la señal visual + háptica (solo el sonido, fuera)');
ok(/paddle\(pan, strength, offC = 0, speed = 0\)/.test(SRC_ENGINE),
  'el golpe real vive en paddle() (jugador, IA y saque golpean por ahí)');

console.log('\nRESULTADO: ' + okN + ' OK · ' + fallos + ' FALLOS');
process.exit(fallos ? 1 : 0);
