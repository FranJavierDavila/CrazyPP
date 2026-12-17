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
/* r-PLANTILLA · las marcas de la plantilla guiada 3.0 se suman a las del 2.0 */
for (const marca of ['dlgPresets', 'btnDescargarGuia', 'conectarCampos', 'btnCargarVivo', 'presetCard', 'guiaTexto', 'f_ventana_desde', 'catalogo_champs']) {
  if (servido.includes(marca)) G.ok('editor lleva ' + marca);
  else G.bad('editor SIN ' + marca);
}
for (const marca3 of ['railPaso', 'recursosCaja', 'paso-export', 'pp_ugc_draft3', 'pp_ugc_rec3',
  'btnNext', 'cobBadge', 'f_assets', 'f_pr_maxvivas', 'f_tabla_json', 'playerPower',
  'recursosDe', 'pintarRecursosTodas', 'btnReset', 'btnPrev']) {
  if (servido.includes(marca3)) G.ok('editor 3.0 lleva ' + marca3);
  else G.bad('editor 3.0 SIN ' + marca3);
}
for (const ph of ['__CSS__', '__CUERPO__', '__APP__']) {
  if (!servido.includes(ph)) G.ok('sin placeholder ' + ph);
  else G.bad('placeholder sin rellenar: ' + ph);
}
r = RUN('node', ['--check', path.join(RAIZ, 'scripts', 'editor_ugc_src', 'app.js')]);
if (r.status === 0) G.ok('sintaxis del app.js fuente verificada por node');
else G.bad('app.js con error de sintaxis: ' + r.stderr.slice(-200));

console.log('— E · VENTANA DE ACTIVACIÓN (unidades de c11 + filtro en list()) —');
const c11src = fs.readFileSync(path.join(RAIZ, 'src', 'game', 'core', 'c11_champloader.js'), 'utf8');
const extraeFn = (nombre) => {
  const m = c11src.match(new RegExp('export function ' + nombre + '\\([\\s\\S]*?\\n\\}'));
  if (!m) return null;
  return m[0].replace(/^export /, '');
};
const codigo = extraeFn('ventanaActiva') + '\n' + extraeFn('fechaHoyStr');
if (codigo.includes('function ventanaActiva') && codigo.includes('function fechaHoyStr')) {
  G.ok('ventanaActiva + fechaHoyStr extraídas de c11 (exportadas, fin de la pieza)');
} else {
  G.bad('no se pudieron extraer las funciones de ventana de c11');
}
const { ventanaActiva } = new Function(codigo + '\nreturn { ventanaActiva };')();
const CASOS = [
  ['ausente → siempre activo', [undefined, '2026-12-17'], true],
  ['null → siempre activo', [null, '2026-12-17'], true],
  ['incompleta → siempre activo', [{ desde: '10-01' }, '2026-12-17'], true],
  ['malformada → fail-open (visible, no mudo)', [{ desde: 'navidad', hasta: 'xx' }, '2026-12-17'], true],
  ['anual DENTRO', [{ desde: '10-01', hasta: '11-03' }, '2026-10-15'], true],
  ['anual extremo DESDE inclusivo', [{ desde: '10-01', hasta: '11-03' }, '2026-10-01'], true],
  ['anual extremo HASTA inclusivo', [{ desde: '10-01', hasta: '11-03' }, '2026-11-03'], true],
  ['anual FUERA antes', [{ desde: '10-01', hasta: '11-03' }, '2026-09-30'], false],
  ['anual FUERA después', [{ desde: '10-01', hasta: '11-03' }, '2026-11-04'], false],
  ['giro de año DENTRO (diciembre)', [{ desde: '12-01', hasta: '01-06' }, '2026-12-25'], true],
  ['giro de año DENTRO (enero)', [{ desde: '12-01', hasta: '01-06' }, '2027-01-03'], true],
  ['giro de año FUERA (verano)', [{ desde: '12-01', hasta: '01-06' }, '2026-06-10'], false],
  ['giro de año FUERA (febrero)', [{ desde: '12-01', hasta: '01-06' }, '2027-02-01'], false],
  ['absoluta DENTRO', [{ desde: '2027-02-14', hasta: '2027-02-21' }, '2027-02-20'], true],
  ['absoluta extremo inclusivo', [{ desde: '2027-02-14', hasta: '2027-02-21' }, '2027-02-21'], true],
  ['absoluta FUERA (año anterior)', [{ desde: '2027-02-14', hasta: '2027-02-21' }, '2026-02-20'], false],
  ['absoluta con giro de año', [{ desde: '2026-12-24', hasta: '2027-01-06' }, '2026-12-31'], true],
];
for (const [nombre, args, esperado] of CASOS) {
  const got = ventanaActiva(args[0], args[1]);
  if (got === esperado) G.ok('ventanaActiva: ' + nombre);
  else G.bad('ventanaActiva «' + nombre + '» → ' + got + ' (esperado ' + esperado + ')');
}
if (c11src.includes('ventanaActiva(e.manifest && e.manifest.ventana, fechaHoyStr())')) {
  G.ok('list() del champloader filtra por la ventana');
} else G.bad('list() NO filtra por la ventana');

console.log('— F · GESTOR DE CATÁLOGO OFFLINE (catalogo_champs.py) —');
// el gestor opera sobre public/championships/<id> (lo que el juego carga):
// el campeonato de prueba se crea ahí y se limpia al terminar
const destF = path.join(RAIZ, 'public', 'championships', 'temporada_prueba');
r = RUN('python3', ['-I', 'scripts/gen_campeonato.py', '--id', 'temporada_prueba',
  '--titulo-es', 'Temporada de Prueba', '--dest', destF]);
if (r.status === 0) G.ok('campeonato de prueba para el gestor creado');
else G.bad('gen del campeonato de prueba falló');
const idxBackupF = fs.readFileSync(IDX);
r = RUN('python3', ['-I', 'scripts/catalogo_champs.py', 'lista']);
if (r.status === 0 && /CATÁLOGO DE CAMPEONATOS/.test(r.stdout) && /halloween/.test(r.stdout)) {
  G.ok('lista: tabla del catálogo con los campeonatos del juego');
} else G.bad('lista falló: ' + (r.stdout + r.stderr).slice(-200));
r = RUN('python3', ['-I', 'scripts/catalogo_champs.py', 'añade', 'temporada_prueba']);
const idxF = JSON.parse(fs.readFileSync(IDX, 'utf8'));
if (r.status === 0 && [idxF.championships.map((e) => (typeof e === 'string' ? e : e.id))].flat().includes('temporada_prueba')) {
  G.ok('añade: entrada en el índice (v' + idxF.version + ')');
} else G.bad('añade falló: ' + (r.stdout + r.stderr).slice(-200));
r = RUN('python3', ['-I', 'scripts/catalogo_champs.py', 'estado', 'temporada_prueba', 'listo']);
let manF = JSON.parse(fs.readFileSync(path.join(destF, 'manifest.json'), 'utf8'));
if (r.status === 0 && manF.estado === 'listo' && /estado borrador → listo/.test(r.stdout)) {
  G.ok('estado: ciclo de vida escrito en el manifest con nota (v' + manF.version + ')');
} else G.bad('estado falló: ' + (r.stdout + r.stderr).slice(-200));
r = RUN('python3', ['-I', 'scripts/catalogo_champs.py', 'ventana', 'temporada_prueba', '--desde', '10-01', '--hasta', '11-03']);
manF = JSON.parse(fs.readFileSync(path.join(destF, 'manifest.json'), 'utf8'));
if (r.status === 0 && manF.ventana && manF.ventana.desde === '10-01' && manF.ventana.hasta === '11-03') {
  G.ok('ventana: recurrente anual escrita en el manifest (10-01 → 11-03)');
} else G.bad('ventana falló: ' + (r.stdout + r.stderr).slice(-200));
r = RUN('python3', ['-I', 'scripts/qa_plantilla.py', '--compat', destF]);
if (r.status === 0 && /ventana de activación recurrente anual/.test(r.stdout)) {
  G.ok('qa_plantilla valida la ventana (línea OK en --compat sin arte)');
} else G.bad('qa_plantilla no valida la ventana: ' + r.stdout.slice(-200));
manF.ventana = { desde: 'navidad', hasta: 'no-se' };
fs.writeFileSync(path.join(destF, 'manifest.json'), JSON.stringify(manF, null, 1));
r = RUN('python3', ['-I', 'scripts/qa_plantilla.py', destF]);
if (r.status !== 0 && /ventana malformada/.test(r.stdout)) {
  G.ok('qa_plantilla FALLA con ventana malformada (el núcleo la ignora y queda siempre activo)');
} else G.bad('qa_plantilla NO marca la ventana malformada');
r = RUN('python3', ['-I', 'scripts/catalogo_champs.py', 'ventana', 'temporada_prueba', '--quita']);
manF = JSON.parse(fs.readFileSync(path.join(destF, 'manifest.json'), 'utf8'));
if (r.status === 0 && !manF.ventana) G.ok('ventana --quita: siempre activo de nuevo');
else G.bad('ventana --quita falló: ' + (r.stdout + r.stderr).slice(-200));
r = RUN('python3', ['-I', 'scripts/catalogo_champs.py', 'quita', 'temporada_prueba']);
const idxF2 = JSON.parse(fs.readFileSync(IDX, 'utf8'));
if (r.status === 0 && ![idxF2.championships.map((e) => (typeof e === 'string' ? e : e.id))].flat().includes('temporada_prueba')) {
  G.ok('quita: salida del índice (la carpeta queda en el disco hasta limpiarla)');
} else G.bad('quita falló: ' + (r.stdout + r.stderr).slice(-200));
fs.writeFileSync(IDX, idxBackupF);
const idxRest = JSON.parse(fs.readFileSync(IDX, 'utf8'));
if (idxRest.version === 31) G.ok('índice restaurado byte a byte tras el gestor (v31)');
else G.bad('índice NO restaurado (v' + idxRest.version + ')');
fs.rmSync(destF, { recursive: true, force: true });

console.log('—');
console.log('ARNÉS HERRAMIENTA DE CAMPEONATOS: ' + G.res());
process.exit(G.fallos() ? 1 : 0);
