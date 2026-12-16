/* SON1 · ARNÉS DE HUMO del motor de audio con las muestras nuevas.
 * Ejecuta en Node ESM: node scripts/_son1_smoke.mjs (desde la raíz del clon).
 * Verifica: 8 claves en PP_SFX_REALES_B64, cabeceras WAV válidas
 * (RIFF · 44100 Hz · mono · PCM16), selección de variante por fuerza y
 * tamano total del bloque. El AudioContext real no existe en Node — el
 * camorro de decode se prueba por cabecera y tamaño PCM esperado. */
import { readFileSync } from 'node:fs';

const RAIZ = new URL('..', import.meta.url).pathname;

// 1. extraer el const PP_SFX_REALES_B64 del módulo fuente
const src = readFileSync(RAIZ + 'src/game/modules/audio_engine.js', 'utf8');
const i = src.indexOf('const PP_SFX_REALES_B64 = {');
const j = src.indexOf('};', i);
const cuerpo = src.slice(i, j);
const claves = [...cuerpo.matchAll(/(\w+): '([A-Za-z0-9+/=]+)'/g)];
const B64 = Object.fromEntries(claves.map(m => [m[1], m[2]]));

const ESPERADAS = ['mesa_a', 'mesa_b', 'mesa_c', 'pala_a', 'pala_b', 'canto', 'red', 'suelo'];
let fallos = 0;
const ok = (cond, msg) => { console.log((cond ? '  ✓ ' : '  ✗ FALLO ') + msg); if (!cond) fallos++; };

ok(ESPERADAS.every(k => k in B64), `8 claves presentes: ${ESPERADAS.join(', ')}`);
ok(Object.keys(B64).length === 8, `exactamente 8 muestras (${Object.keys(B64).length})`);

// 2. cabeceras WAV: RIFF + fmt PCM + 44100 Hz mono 16-bit + tamaño de datos
for (const k of ESPERADAS) {
  const bin = Buffer.from(B64[k], 'base64');
  const riff = bin.subarray(0, 4).toString('ascii') === 'RIFF'
    && bin.subarray(8, 12).toString('ascii') === 'WAVE';
  const fmt = bin.readUInt16LE(20) === 1           // PCM (audioFormat uint16)
    && bin.readUInt16LE(22) === 1                  // mono
    && bin.readUInt32LE(24) === 44100              // sample rate
    && bin.readUInt16LE(34) === 16;                // 16-bit
  const durMs = Math.round(bin.readUInt32LE(40) / (44100 * 2) * 1000);
  const durEsperada = k.startsWith('mesa') ? 115 : k.startsWith('pala') || k === 'red' ? 95 : k === 'canto' ? 155 : 105;
  ok(riff && fmt && Math.abs(durMs - durEsperada) <= 1,
    `${k}: WAV válido · ${durMs} ms · ${(bin.length / 1024).toFixed(1)} KB`);
}

// 3. selección de variante por fuerza (lógica ESPEJO de _bufVariante)
const pick = (nombre, f) => {
  if (B64[nombre]) return nombre;
  const orden = f < 0.34 ? ['_a', '_b', '_c'] : (f < 0.67 ? ['_b', '_a', '_c'] : ['_c', '_b', '_a']);
  for (const suf of orden) { if (B64[nombre + suf]) return nombre + suf; }
  return null;
};
ok(pick('mesa', 0.1) === 'mesa_a', 'mesa suave (0.10) → mesa_a');
ok(pick('mesa', 0.33) === 'mesa_a', 'mesa 0.33 → mesa_a (límite)');
ok(pick('mesa', 0.34) === 'mesa_b', 'mesa 0.34 → mesa_b');
ok(pick('mesa', 0.66) === 'mesa_b', 'mesa 0.66 → mesa_b');
ok(pick('mesa', 0.67) === 'mesa_c', 'mesa 0.67 → mesa_c');
ok(pick('mesa', 1.0) === 'mesa_c', 'mesa fuerte (1.0) → mesa_c');
ok(pick('pala', 0.5) === 'pala_b', 'pala 0.5 → pala_b (con 2 variantes, media cae en la fuerte)');
ok(pick('pala', 0.8) === 'pala_b', 'pala fuerte (0.8) → pala_b');
ok(pick('canto', 0.5) === 'canto', 'canto único → canto');
ok(pick('red', 0.2) === 'red', 'red única → red');
ok(pick('suelo', 0.9) === 'suelo', 'suelo único → suelo');

// 4. peso total del bloque (presupuesto del repo)
const total = ESPERADAS.reduce((a, k) => a + B64[k].length, 0);
ok(total < 120 * 1024, `bloque base64 ${(total / 1024).toFixed(1)} KB < 120 KB`);

// 5. el módulo parsea y exporta lo esperado (import real del espejo público)
const mod = await import(RAIZ + 'public/modules/audio_engine.js');
ok(typeof mod.initAudioEngine === 'function', 'initAudioEngine exportado');
ok(typeof mod.GameAudio === 'function', 'GameAudio exportado');

// 6. _bufVariante REAL sobre una instancia (con _sfxBufs falsos)
const inst = Object.create(mod.GameAudio.prototype);
inst._sfxBufs = {
  mesa_a: 'A', mesa_b: 'B', mesa_c: 'C',
  pala_a: 'a', pala_b: 'b', canto: 'K', red: 'R', suelo: 'S',
};
ok(inst._bufVariante('mesa', 0.15) === 'A', 'instancia real: suave → A');
ok(inst._bufVariante('mesa', 0.9) === 'C', 'instancia real: fuerte → C');
ok(inst._bufVariante('pala', 0.75) === 'b', 'instancia real: pala fuerte → b');
ok(inst._bufVariante('canto', 0.5) === 'K', 'instancia real: único → K');
ok(inst._bufVariante('mesa', NaN) !== null, 'fuerza NaN → variante por defecto (0.5)');

console.log(fallos === 0 ? '\nRESULTADO: TODO OK' : `\nRESULTADO: ${fallos} FALLOS`);
process.exit(fallos === 0 ? 0 : 1);
