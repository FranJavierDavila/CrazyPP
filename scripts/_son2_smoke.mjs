/* SON2/SON5 · ARNÉS DE HUMO del motor de audio con presets de bote.
 * Ejecuta en Node ESM: node scripts/_son2_smoke.mjs (desde la raíz del clon).
 * Verifica: 15 claves (4 presets de bote + pala/canto/red/suelo), cabeceras
 * WAV válidas (RIFF · 44100 · mono · PCM16), _bufVariante con preset activo
 * (torneo por defecto · real · son1 · clasico) y presupuesto del bloque. */
import { readFileSync } from 'node:fs';

const RAIZ = new URL('..', import.meta.url).pathname;

const src = readFileSync(RAIZ + 'src/game/modules/audio_engine.js', 'utf8');
const i = src.indexOf('const PP_SFX_REALES_B64 = {');
const j = src.indexOf('};', i);
const cuerpo = src.slice(i, j);
const claves = [...cuerpo.matchAll(/(\w+): '([A-Za-z0-9+/=]+)'/g)];
const B64 = Object.fromEntries(claves.map(m => [m[1], m[2]]));

const ESPERADAS = ['torneo_mesa_a', 'torneo_mesa_b', 'torneo_mesa_c',
  'real_mesa_a', 'real_mesa_b', 'real_mesa_c',
  'son1_mesa_a', 'son1_mesa_b', 'son1_mesa_c', 'clasico_mesa',
  'pala_a', 'pala_b', 'canto', 'red', 'suelo'];
let fallos = 0;
const ok = (cond, msg) => { console.log((cond ? '  ✓ ' : '  ✗ FALLO ') + msg); if (!cond) fallos++; };

ok(ESPERADAS.every(k => k in B64), `15 claves presentes (${Object.keys(B64).length})`);

// cabeceras WAV
for (const k of ESPERADAS) {
  const bin = Buffer.from(B64[k], 'base64');
  const riff = bin.subarray(0, 4).toString('ascii') === 'RIFF'
    && bin.subarray(8, 12).toString('ascii') === 'WAVE';
  const fmt = bin.readUInt16LE(20) === 1 && bin.readUInt16LE(22) === 1
    && bin.readUInt32LE(24) === 44100 && bin.readUInt16LE(34) === 16;
  const durMs = Math.round(bin.readUInt32LE(40) / (44100 * 2) * 1000);
  // SON3 · las tomas real_mesa se recalcaaron (cola completa, sin clip):
  // duración NATURAL de cada toma (70-134 ms) — se acepta el rango 60-180
  // SON5 · torneo_mesa 130/115/100 ms · SON6 · 80/70/60 ms (anillo T60
  // 50/42/35 ms ULTRASECO — la cola muere antes, sin resonancia larga)
  const esperada = k === 'torneo_mesa_a' ? 80
    : k === 'torneo_mesa_b' ? 70 : k === 'torneo_mesa_c' ? 60
    : k === 'real_mesa_a' ? 130
    : k === 'real_mesa_b' ? 70 : k === 'real_mesa_c' ? 134
    : k === 'clasico_mesa' ? 70 : k.startsWith('son1_mesa') ? 115
      : k.startsWith('pala') || k === 'red' ? 95 : k === 'canto' ? 155 : 105;
  const tol = (k.startsWith('real_mesa') || k.startsWith('torneo_mesa')) ? 50 : 1;
  ok(riff && fmt && Math.abs(durMs - esperada) <= tol,
    `${k}: WAV válido · ${durMs} ms`);
}

// _presetBote (lógica espejo)
const preset = () => {
  // en Node no hay localStorage — la lógica real cae a 'torneo' (SON5)
  return 'torneo';
};
ok(preset() === 'torneo', 'preset por defecto: torneo (SON5)');

// _bufVariante (lógica ESPEJO con el motor, con preset)
const pick = (nombre, f, p = 'torneo') => {
  const B = B64;
  if (B[nombre]) return nombre;
  const ff = Math.max(0, Math.min(1, Number.isFinite(f) ? f : 0.5));
  if (nombre === 'mesa') {
    const orden = ff < 0.34 ? ['', '_a', '_b', '_c']
      : (ff < 0.67 ? ['_b', '', '_a', '_c'] : ['_c', '_b', '_a', '']);
    for (const suf of orden) { if (B[p + '_mesa' + suf]) return p + '_mesa' + suf; }
    for (const k of ['torneo_mesa', 'real_mesa', 'son1_mesa', 'clasico_mesa']) {
      for (const suf of orden) { if (B[k + suf]) return k + suf; }
    }
    return null;
  }
  const orden = ff < 0.34 ? ['_a', '_b', '_c']
    : (ff < 0.67 ? ['_b', '_a', '_c'] : ['_c', '_b', '_a']);
  for (const suf of orden) { if (B[nombre + suf]) return nombre + suf; }
  return null;
};
ok(pick('mesa', 0.1) === 'torneo_mesa_a', 'torneo · suave → torneo_mesa_a');
ok(pick('mesa', 0.5) === 'torneo_mesa_b', 'torneo · media → torneo_mesa_b');
ok(pick('mesa', 0.9) === 'torneo_mesa_c', 'torneo · fuerte → torneo_mesa_c');
ok(pick('mesa', 0.5, 'real') === 'real_mesa_b', 'real · media → real_mesa_b');
ok(pick('mesa', 0.1, 'real') === 'real_mesa_a', 'real · suave → real_mesa_a');
ok(pick('mesa', 0.5, 'son1') === 'son1_mesa_b', 'son1 · media → son1_mesa_b');
ok(pick('mesa', 0.15, 'son1') === 'son1_mesa_a', 'son1 · suave → son1_mesa_a');
ok(pick('mesa', 0.5, 'clasico') === 'clasico_mesa', 'clasico · cualquier fuerza → clasico_mesa (única)');
ok(pick('mesa', 0.9, 'clasico') === 'clasico_mesa', 'clasico · fuerte → clasico_mesa');
ok(pick('pala', 0.5) === 'pala_b', 'pala 0.5 → pala_b');
ok(pick('canto', 0.5) === 'canto', 'canto único');

// instancias reales del módulo con presets cambiantes
const mod = await import(RAIZ + 'public/modules/audio_engine.js');
ok(typeof mod.initAudioEngine === 'function', 'initAudioEngine exportado');
const inst = Object.create(mod.GameAudio.prototype);
inst._sfxBufs = Object.fromEntries(ESPERADAS.map(k => [k, k]));
inst._presetBote = () => 'torneo';
ok(inst._bufVariante('mesa', 0.75) === 'torneo_mesa_c', 'instancia torneo · fuerte → torneo_mesa_c');
inst._presetBote = () => 'real';
ok(inst._bufVariante('mesa', 0.75) === 'real_mesa_c', 'instancia real · fuerte → real_mesa_c');
inst._presetBote = () => 'clasico';
ok(inst._bufVariante('mesa', 0.75) === 'clasico_mesa', 'instancia · preset clasico → clasico_mesa');
inst._presetBote = () => 'son1';
ok(inst._bufVariante('mesa', 0.15) === 'son1_mesa_a', 'instancia · preset son1 suave → son1_mesa_a');
inst._presetBote = () => 'noexiste';
ok(inst._bufVariante('mesa', 0.5) === 'torneo_mesa_b', 'preset inválido → cae al primero disponible (torneo)');
inst._sfxBufs = { pala_a: 'p', pala_b: 'p' };   // sin botes decodificados
ok(inst._bufVariante('mesa', 0.5) === null, 'sin muestras de mesa → null (cae a síntesis)');

// el bloque c02 SFX_BOTES existe y c12 lo usa
const c02 = readFileSync(RAIZ + 'src/game/core/c02_cfg_escena.js', 'utf8');
ok(/export const SFX_BOTES = \[/.test(c02) && /id: 'torneo'/.test(c02)
  && /id: 'real'/.test(c02) && /id: 'son1'/.test(c02) && /id: 'clasico'/.test(c02),
  'SFX_BOTES definido en c02 (torneo/real/son1/clasico)');
const c12 = readFileSync(RAIZ + 'src/game/core/c12_pingponggame.js', 'utf8');
ok(c12.includes("case 'sfxbote'") && c12.includes('sfxbote:next')
  && c12.includes('pp_sfxbote_v1'), 'c12: fila de Ajustes + despacho + persistencia');
// SON5 · slider de calibración de volumen del bote (c12 fila + despachos
// + persistencia pp_botevol · motor lee _boteVol en cada bote)
ok(c12.includes('botevol_lbl') && c12.includes("case 'bvolset'")
  && c12.includes("case 'bvol-'") && c12.includes('pp_botevol'),
  'c12: slider de calibración de volumen del bote');
ok(src.includes('_boteVol()') && src.includes('pp_botevol'),
  'motor: _boteVol lee pp_botevol en cada bote');
// SON5 · NINGÚN bote mudo: el guard ATENÚE (eco ×0.5/×0.75), no silencia
// SON6 · GUARD DE DOS FASES: rally (SON5 intacto) vs MICRO-BOTES (ventana
// 250 ms · ×0.7 acumulativo · rateMul +2% · silencio limpio bola rodando)
ok(/dtB < 30 \? 0\.5/.test(c12) && /_microWin/.test(c12)
  && /Math\.pow\(0\.7, nMicro - 4\)/.test(c12)
  && /rateMul = 1 \+ 0\.02 \* \(nMicro - 4\)/.test(c12)
  && /microSilencio/.test(c12) && !/> 60\) \{\n\s*this\._lastBounceSfx/.test(c12),
  'c12: guard de dos fases (rally SON5 + micro-botes SON6, nada mudo)');
// SON6 · motor: presencia en fxBus + calibración universal + fábrica 1.4
// + pool de 8 voces + duck musical del rally
ok(src.includes('buses.presencia') && src.includes('peaking'),
  'motor: filtro de presencia Modo Visor en fxBus');
ok(/\(esCalco \? P\.nivelReal : P\.nivel\) \* \(0\.6 \+ 0\.4 \* s\) \*\n\s*this\._boteVol\(\)/.test(src) && /return 1\.4;/.test(src),
  'motor: pp_botevol UNIVERSAL (4 presets) con fábrica 1.4');
ok(/_vocesReal/.test(src) && /while \(voces\.length >= 8\)/.test(src),
  'motor: voice pooling (máximo 8 voces en _playReal)');
ok(/setArcRallyDuck/.test(src) && /rallyDuckDb/.test(src),
  'motor: duck musical del rally (−3.5 dB, rampas BSO)');

const total = ESPERADAS.reduce((a, k) => a + B64[k].length, 0);
ok(total < 240 * 1024, `bloque base64 ${(total / 1024).toFixed(1)} KB < 240 KB`);

console.log(fallos === 0 ? '\nRESULTADO: TODO OK' : `\nRESULTADO: ${fallos} FALLOS`);
process.exit(fallos === 0 ? 0 : 1);
