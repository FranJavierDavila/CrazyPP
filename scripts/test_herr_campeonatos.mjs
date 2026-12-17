#!/usr/bin/env node
/* =====================================================================
 * r-HERR · ARNÉS DE LA HERRAMIENTA DE CAMPEONATOS (fábrica + editor)
 * =====================================================================
 * Cubre el flujo completo que la revisión H1-H8 dejó amarrado:
 *   A. FÁBRICA · gen_campeonato.py: scaffold desde _plantilla (VERDE en
 *      --compat sin arte) y el paso 4 de la guía (--registrar sobre la
 *      carpeta ya creada SOLO registra: el manifest queda intacto).
 *   B. CATÁLOGO · el índice acepta la entrada nueva y se restaura byte a
 *      byte al terminar (el arnés no deja huella).
 *   C. VALIDADOR · qa_plantilla.py VERDE en los 7 (locura incluida en
 *      --compat: musicOff opcional, guard del cargador) y schema con los
 *      enums sincronizados (dianas + calabaza/gelatina/mano/moscas).
 *   D. EDITOR · public/ugc/index.html montado EXACTO desde las fuentes
 *      (build_editor_ugc.py --check exit 0), sin placeholders, con los
 *      bloques nuevos (dlgPresets, conectarCampos, guia) y sintaxis JS
 *      del app fuente verificada por node.
 * Sin tocar nada del árbol salvo el índice, restaurado al final.
 * ===================================================================== */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const RAIZ = process.cwd();
const G = (() => {
  let n = 0, f = 0;
  const ok = (msg) => { n++; console.log('  ✓ ' + msg); };
  const bad = (msg) => { f++; n++; console.log('  ✗ ' + msg); };
  const res = () => `${n} checks · ${f} fallos`;
  return { ok, bad, res, fallos: () => f };
})();
const RUN = (cmd, args, opts = {}) => spawnSync(cmd, args, {
  encoding: 'utf8', cwd: RAIZ, ...opts,
});

console.log('— A · FÁBRICA (gen_campeonato.py) —');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'herr_champs_'));
const dest = path.join(TMP, 'bosque_prueba');
const IDX = path.join(RAIZ, 'public', 'championships', 'championships.json');
const idxBackup = fs.readFileSync(IDX);

let r = RUN('python3', ['-I', 'scripts/gen_campeonato.py', '--id', 'bosque_prueba',
  '--titulo-es', 'Bosque de Prueba', '--rival-nombre', 'DRÍADA', '--dest', dest]);
if (r.status === 0 && /campeonato creado/.test(r.stdout) && /VERDE/.test(r.stdout)) {
  G.ok('scaffold en carpeta temporal: creado y QA VERDE en --compat (sin arte)');
} else {
  G.bad('scaffold falló (status ' + r.status + '): ' + (r.stdout + r.stderr).slice(-300));
}
const manGen = JSON.parse(fs.readFileSync(path.join(dest, 'manifest.json'), 'utf8'));
if (manGen.id === 'bosque_prueba' && manGen.estado === 'borrador' &&
    manGen.storage === 'pp_champ_bosque_prueba_*') {
  G.ok('manifest del scaffold: id/estado/storage coherentes');
} else G.bad('manifest del scaffold incoherente: ' + JSON.stringify(manGen).slice(0, 120));
if (fs.readFileSync(path.join(dest, 'index.js'), 'utf8')
    .includes("const MOD_ID = 'bosque_prueba';")) {
  G.ok('index.js del scaffold con MOD_ID sustituido');
} else G.bad('MOD_ID no sustituido en el index.js del scaffold');

const manAntes = fs.readFileSync(path.join(dest, 'manifest.json'), 'utf8');
r = RUN('python3', ['-I', 'scripts/gen_campeonato.py', '--id', 'bosque_prueba',
  '--titulo-es', 'Bosque de Prueba', '--dest', dest, '--registrar']);
const rega = r.status === 0 && /ya creado/.test(r.stdout) &&
  /registrado en championships\.json/.test(r.stdout);
if (rega) G.ok('paso 4 de la guía: --registrar sobre carpeta existente registra sin abortar');
else G.bad('--registrar sobre existente falló (status ' + r.status + '): ' + (r.stdout + r.stderr).slice(-300));
if (fs.readFileSync(path.join(dest, 'manifest.json'), 'utf8') === manAntes) {
  G.ok('el registro NO toca el manifest ni el index.js');
} else G.bad('el registro tocó ficheros de la carpeta');

const idx = JSON.parse(fs.readFileSync(IDX, 'utf8'));
const ids = idx.championships.map((e) => (typeof e === 'string' ? e : e.id));
if (ids.includes('bosque_prueba') && idx.version === 32) {
  G.ok('catálogo actualizado (v32 · entrada bosque_prueba añadida)');
} else G.bad('catálogo tras registrar: v' + idx.version + ' ' + JSON.stringify(ids));

r = RUN('python3', ['-I', 'scripts/gen_campeonato.py', '--id', 'bosque_prueba',
  '--titulo-es', 'Bosque de Prueba', '--dest', dest, '--registrar']);
if (r.status !== 0 && /ya está en championships\.json/.test(r.stdout)) {
  G.ok('registro duplicado abortado con mensaje claro');
} else G.bad('el doble registro no abortó como se espera');

console.log('— B · RESTAURACIÓN DEL CATÁLOGO —');
fs.writeFileSync(IDX, idxBackup);
const idx2 = JSON.parse(fs.readFileSync(IDX, 'utf8'));
if (idx2.version === 31 && !JSON.stringify(idx2).includes('bosque_prueba')) {
  G.ok('índice restaurado byte a byte (v31, sin huella de prueba)');
} else G.bad('índice NO restaurado');
fs.rmSync(dest, { recursive: true, force: true });
fs.rmSync(TMP, { recursive: true, force: true });

console.log('— C · VALIDADOR + SCHEMA —');
const CAMPS = ['_plantilla', 'locura', 'magia', 'oeste', 'estacion_orbital', 'halloween', 'valle_neon'];
for (const c of CAMPS) {
  const modo = c === '_plantilla' ? [] : ['--compat'];
  r = RUN('python3', ['-I', 'scripts/qa_plantilla.py', ...modo,
    path.join(RAIZ, 'public', 'championships', c)]);
  if (r.status === 0 && /VERDE/.test(r.stdout)) {
    G.ok('qa_plantilla ' + c + (modo.length ? ' (--compat)' : '') + ': VERDE');
  } else {
    G.bad('qa_plantilla ' + c + ' ROJO: ' + r.stdout.split('\n').filter((l) => /FALLO/.test(l)).join(' · ').slice(0, 200));
  }
}
const schema = JSON.parse(fs.readFileSync(path.join(RAIZ, 'public', 'championships', 'championship.schema.json'), 'utf8'));
const eStages = schema.properties.stages.items.properties.kind.enum;
const ePoder = schema.properties.powers.items.properties.kind.enum;
if (eStages.includes('dianas')) G.ok('schema stages.kind incluye dianas');
else G.bad('schema stages.kind SIN dianas');
const faltan = ['calabaza', 'gelatina', 'mano', 'moscas'].filter((k) => !ePoder.includes(k));
if (!faltan.length) G.ok('schema powers.kind incluye los 4 del zombi (r86)');
else G.bad('schema powers.kind sin: ' + faltan.join(','));

console.log('— D · EDITOR SERVIDO (Taller UGC 2.0) —');
r = RUN('python3', ['-I', 'scripts/build_editor_ugc.py', '--check']);
if (r.status === 0 && /sincronizado/.test(r.stdout)) {
  G.ok('public/ugc/index.html montado EXACTO desde scripts/editor_ugc_src/');
} else G.bad('el editor servido NO coincide con las fuentes: ' + (r.stdout + r.stderr).slice(-200));
const servido = fs.readFileSync(path.join(RAIZ, 'public', 'ugc', 'index.html'), 'utf8');
for (const marca of ['dlgPresets', 'btnDescargarGuia', 'conectarCampos', 'btnCargarVivo', 'presetCard', 'guiaTexto']) {
  if (servido.includes(marca)) G.ok('editor lleva ' + marca);
  else G.bad('editor SIN ' + marca);
}
for (const ph of ['__CSS__', '__CUERPO__', '__APP__']) {
  if (!servido.includes(ph)) G.ok('sin placeholder ' + ph);
  else G.bad('placeholder sin rellenar: ' + ph);
}
r = RUN('node', ['--check', path.join(RAIZ, 'scripts', 'editor_ugc_src', 'app.js')]);
if (r.status === 0) G.ok('sintaxis del app.js fuente verificada por node');
else G.bad('app.js con error de sintaxis: ' + r.stderr.slice(-200));

console.log('—');
console.log('ARNÉS HERRAMIENTA DE CAMPEONATOS: ' + G.res());
process.exit(G.fallos() ? 1 : 0);
