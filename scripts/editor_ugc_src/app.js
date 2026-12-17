'use strict';
/* EL TALLER UGC 3.0 · PLANTILLA GUIADA · r-PLANTILLA (r85 → r-HERR 2.0 → 3.0).
 * Editor standalone de campeonatos de CRAZY PING PONG: se presenta COMO UNA
 * PLANTILLA desde la que trabajar y, en 11 pasos muy visuales, va PIDIENDO LOS
 * RECURSOS (artes, sonidos, poses, medallones…) con checklists persistentes
 * mientras cubre TODAS las variables del manifest contract 1.
 * Sin dependencias. Todo local: carga manifest.json → edita → exporta manifest.json.
 * Los recursos marcados y el borrador se autoguardan en localStorage. */

const $ = (id) => document.getElementById(id);
const ESTADOS_RIVAL = ['present', 'idle', 'focused', 'surprised', 'hungry', 'panic',
  'laughing', 'crazy', 'angry', 'picando', 'loosing', 'defeated', 'victory',
  'duelo', 'derrotado', 'triunfante'];
const KINDS_PRUEBA = ['dianas', 'arkanoid', 'objetos', 'escudo', 'impulso', 'tren', 'custom'];
const KINDS_PODER = ['confeti', 'globos', 'mareo', 'orbe', 'arena', 'burla', 'dinamita',
  'disparo', 'estampida', 'split', 'portals', 'fuego', 'sombras', 'crazyball', 'bola',
  'mano', 'moscas', 'calabaza', 'gelatina'];
const KINDS_STATS = ['puntos', 'duelos', 'fecha'];
const RUTAS_ASSET = /^assets\/[A-Za-z0-9_\-]+\.(png|jpg|jpeg|webp|mp3|wav|ogg|glb|mp4)$/;
const LS_DRAFT = 'pp_ugc_draft3';
const LS_REC = 'pp_ugc_rec3';

let MAN = null;          // manifest vivo
let imgMapaW = 0, imgMapaH = 0;
let pasoAct = 0;

/* ------------------------------------------------------------- utilidades */
function el(tag, cls, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html != null) e.innerHTML = html;
  return e;
}
function aviso(msg, tipo) {
  const d = $('estado');
  d.className = 'aviso ' + (tipo || 'info');
  d.innerHTML = msg;
}
function download(nombre, texto) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([texto], { type: 'application/json' }));
  a.download = nombre;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

/* ------------------------------------------------- plantilla de partida */
function plantilla() {
  return {
    id: 'mi_campeonato',
    version: 1,
    contract: 1,
    estado: 'borrador',
    title: { es: 'Mi Campeonato', en: 'My Championship' },
    description: { es: 'Descripción corta de la tienda del HUB.', en: 'Short HUB shop description.' },
    tema: 'neutro',
    rival: {
      id: 'mi_campeonato_rival', name: 'RIVAL', kind: 'stock',
      states: ['present', 'idle', 'focused', 'surprised', 'panic', 'laughing',
        'crazy', 'angry', 'picando', 'loosing', 'defeated', 'victory'],
      oppLabel: 'rival',
      personalidad: { agresividad: 3, precision: 3, constancia: 3, caracter: 'frio',
        celebracion: 'Texto del artista', cerebro: 'equilibrado' },
    },
    rivalVisual: { modo: 'precarga', base: 'present.webp', ext: 'webp', alto: 2.15,
      anchoFijo: 0, material: 'basic', alphaTest: 0.25, aspecto: true,
      flotacion: { activo: true, amplitud: 0.012, periodo: 1.4 } },
    storage: 'pp_champ_mi_campeonato_*',
    assets: 'assets/',
    camino: { patron: 'duelo_prueba',
      duelo: { puntos: 11 },
      dificultad: { modo: 'formula', difMul: 1.0, paso: 0.15, difFinal: 1.35 },
      worldMetric: 'duelwins',
      leyenda: { activa: true, aiMulMul: 1.15, chanceSuma: 0.06, chanceMax: 0.6,
        cooldownResta: 1.5, cooldownMin: 6.0, primerResta: 1.0, primerMin: 3.0, pruebaExtra: 1 } },
    stages: [
      { id: 'duelo1', name: 'Duelo 1', kind: 'duelo' },
      { id: 'prueba1', name: 'Dianas del taller', kind: 'dianas',
        rules: { modo: 'objetivos', objetivo: 6, puntos: 2, premio: 'Trofeo' } },
      { id: 'duelo2', name: 'Duelo 2', kind: 'duelo' },
      { id: 'prueba2', name: 'Moscas veloces', kind: 'dianas',
        rules: { modo: 'movimiento', objetivo: 4, puntos: 3, premio: 'Insignia' } },
      { id: 'final', name: 'DUELO FINAL', kind: 'duelo', rules: { jefe: true } },
    ],
    pruebas: { dianas: { spawnX: 0.85, spawnYMin: 0.45, spawnYMax: 1.3, spawnZMin: -0.55,
      spawnZMax: -1.7, radio: 0.155, maxVivas: [2, 4], hold: { x: 0.0, z: -0.5, T: 1.5, H: 0.42 },
      recambioMs: 900, deadT: 0.7, tiempoBase: 20, tiempoPorObjetivo: 10, tiempoMax: 90 } },
    powers: [
      { kind: 'confeti', name: 'Confeti', icon: 'assets/power_0.png', cooldown: 18,
        duration: 6, warn: 2, activacion: 'rally', chance: 0.35 },
      { kind: 'globos', name: 'Globos', icon: 'assets/power_1.png', cooldown: 20,
        duration: 8, warn: 2, activacion: 'puntos', cadaCuantos: 3 },
    ],
    playerPower: { kind: 'mega_pala', reachMul: 1.38, duration: 8.0, trigger: 'crazy_combo_rally6' },
    powerTrigger: { chance: 0.32, cooldown: 13.0, minRallyHits: 1, warn: 2.0,
      bolsa: 'rotatoria', primerCd: 6, garantiaS: 22, postCdMin: 10, postCdMax: 15 },
    audio: { music: 'assets/bso.mp3', musicVolume: 0.18,
      musicOpts: { fadeIn: 0.8, ancla: true, syncMode: 'ramp', gateStart: true,
        gateOn: false, renace: true, stopFade: 0 },
      sounds: { laugh: 'assets/risas.mp3' } },
    room: { floor: 'assets/sala_floor.jpg', ceil: 'assets/sala_ceil.jpg',
      back: 'assets/sala_back.jpg', front: 'assets/sala_front.jpg',
      left: 'assets/sala_left.jpg', right: 'assets/sala_right.jpg' },
    decor: { pieces: [] },
    mapa: { modo: 'canvas', planoW: 1.66, rotY: 0.42 },
    cartel: { cvW: 1024, cvH: 512, w: 2.3, h: 1.15 },
    hud: { activo: true },
    procedural: { art: false, audio: false, binaryAssets: 0 },
    estructura: 'duelo → prueba → duelo → prueba → duelo final',
    trophy: { name: { es: 'Trofeo', en: 'Trophy' }, arte: 'assets/insignia.png', rotY: 0.62 },
    coronacion: { titulo: { es: '¡CAMPEÓN!', en: 'CHAMPION!' },
      mensaje: { es: 'Has conquistado el campeonato.', en: 'You conquered the championship.' },
      dur: 14, insignia: 'assets/insignia.png', stats: ['puntos', 'duelos', 'fecha'] },
    i18n: {
      es: { bienvenida: 'Bienvenido', instr_titulo: 'Cómo se juega',
        instr_lineas: ['Norma provisional de la prueba'],
        duelo_vs: '¡DUELO! VS RIVAL · Ronda {n}', prueba_vs: '¡PRUEBA! {nombre} · Intento {n}',
        sello_leyenda: 'Sello de leyenda {n} conseguido',
        leyenda_medalla: 'LEYENDA COMPLETA: los 5 sellos son tuyos.',
        coronacion_titulo: '¡CAMPEÓN!', coronacion_msg: 'El trono es tuyo.',
        reset_ok: 'Registros eliminados.' },
      en: { bienvenida: 'Welcome', instr_titulo: 'How to play',
        instr_lineas: ['Provisional trial rule'],
        duelo_vs: 'DUEL! VS RIVAL · Round {n}', prueba_vs: 'TRIAL! {nombre} · Attempt {n}',
        sello_leyenda: 'Legend seal {n} earned',
        leyenda_medalla: 'FULL LEGEND: all 5 seals are yours.',
        coronacion_titulo: 'CHAMPION!', coronacion_msg: 'The throne is yours.',
        reset_ok: 'Records wiped.' },
    },
    rewards: { wins: 'Recompensa por vencer', champion: 'Recompensa por coronar' },
    notes: ['v1 · campeonato generado con EL TALLER UGC 3.0 (plantilla guiada)'],
  };
}

/* -------------------------------------- presets de plantilla (r-HERR 2.0) */
function presets(clave) {
  const p = plantilla();
  if (clave === 'rapido') {
    p.stages = [
      { id: 'duelo1', name: 'Duelo 1', kind: 'duelo' },
      { id: 'prueba1', name: 'Dianas del taller', kind: 'dianas',
        rules: { modo: 'objetivos', objetivo: 6, puntos: 2, premio: 'Insignia' } },
      { id: 'final', name: 'DUELO FINAL', kind: 'duelo', rules: { jefe: true } },
    ];
    p.estructura = 'duelo → prueba → duelo final';
    p.notes = ['v1 · campeonato generado con EL TALLER UGC 3.0 (preset rápido · 3 etapas)'];
  } else if (clave === 'pruebas') {
    p.stages = [
      { id: 'prueba1', name: 'Dianas fijas', kind: 'dianas',
        rules: { modo: 'objetivos', objetivo: 6, puntos: 2, premio: 'Insignia' } },
      { id: 'prueba2', name: 'Dianas veloces', kind: 'dianas',
        rules: { modo: 'movimiento', objetivo: 4, puntos: 3, premio: 'Trofeo' } },
      { id: 'prueba3', name: 'Contrarreloj', kind: 'dianas',
        rules: { modo: 'contrarreloj', objetivo: 8, puntos: 1, premio: 'Corona' } },
    ];
    p.camino.worldMetric = 'puntos';
    p.estructura = '3 pruebas de habilidad sin duelos (ranking por puntos)';
    p.notes = ['v1 · campeonato generado con EL TALLER UGC 3.0 (preset pruebas puras · 3 etapas)'];
  } else {
    p.notes = ['v1 · campeonato generado con EL TALLER UGC 3.0 (preset clásico · 5 etapas)'];
  }
  return p;
}

/* ------------------------------------- cargar del juego (vivos) */
const VIVOS_FALLBACK = ['_plantilla', 'locura', 'magia', 'oeste', 'estacion_orbital', 'halloween', 'valle_neon'];
async function listaVivos() {
  try {
    const r = await fetch('../championships/championships.json', { cache: 'no-store' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const idx = await r.json();
    const ids = (idx.championships || []).map((e) => (typeof e === 'string' ? e : e.id)).filter(Boolean);
    return ['_plantilla'].concat(ids);
  } catch (e) {
    return VIVOS_FALLBACK;  // servido fuera del juego (file://): lista estática
  }
}
async function cargarVivo(id) {
  try {
    const r = await fetch('../championships/' + encodeURIComponent(id) + '/manifest.json', { cache: 'no-store' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    cargarManifest(await r.text());
  } catch (e) {
    aviso('✗ No se pudo cargar <b>' + id + '</b> desde el juego (' + e.message + '). Si abres este editor como fichero local, usa «Cargar manifest.json» con el fichero del campeonato.', 'err');
  }
}

/* ------------------------------------------- guía adaptada (export) */
function guiaTexto(m) {
  const rutas = [];
  const scan = (o) => {
    if (typeof o === 'string') { if (RUTAS_ASSET.test(o)) rutas.push(o); return; }
    if (Array.isArray(o)) { o.forEach(scan); return; }
    if (o && typeof o === 'object') { Object.values(o).forEach(scan); }
  };
  scan({ a: m.room, b: m.audio, c: m.powers, d: m.decor, e: m.trophy, f: m.coronacion, g: m.mapa, h: m.rivalVisual });
  const estados = (m.rival && m.rival.states || []).map((s) => s + '.' + ((m.rivalVisual && m.rivalVisual.ext) || 'webp'));
  const unicos = Array.from(new Set(rutas)).sort();
  const mapa = (m.mapa && m.mapa.modo === 'arte') ? ['  mapa (póster): ' + (m.mapa.arte || 'assets/mapa.webp') + ' — con ' + (m.stages || []).length + ' nodos medidos'] : [];
  const recs = recursosDe(m);
  const recLineas = recs.length ? [''].concat(recs.map((r) =>
    '   ' + (recMarcado(m.id, r.path) ? '✓ LISTO ' : '☐ falta ') + r.path + '  (' + r.why + ')')) : [];
  return [
    'GUIA DE INSTALACIÓN · campeonato «' + ((m.title && m.title.es) || m.id) + '» (id: ' + m.id + ')',
    'Generada por EL TALLER UGC 3.0 · PLANTILLA GUIADA · CRAZY PING PONG',
    '',
    '1 · CARPETA: public/championships/' + m.id + '/',
    "   index.js  → copia el de public/championships/_plantilla/index.js y cambia",
    "                la línea  const MOD_ID = '_plantilla';  por  const MOD_ID = '" + m.id + "';",
    '',
    '2 · ASSETS: sube en ' + m.id + '/assets/ los ficheros que cita el manifest:',
    ].concat(unicos.map((r) => '   ' + r)).concat([
    '   Poses del rival (512×1024, alfa real, pies al borde inferior):',
    ]).concat(estados.map((s) => '   ' + s)).concat(mapa).concat(recLineas).concat([
    '   Convención completa: public/championships/_plantilla/assets/LEEME-ARTE.txt',
    '',
    '3 · VALIDAR: python3 scripts/qa_plantilla.py public/championships/' + m.id,
    '   (también desde EL TALLER: botón Validar)',
    '',
    '4 · REGISTRAR (cuando esté probado en el headset):',
    '   python3 scripts/gen_campeonato.py --id ' + m.id + ' --titulo-es "' + ((m.title && m.title.es) || m.id) + '" --registrar',
    '   (sobre la carpeta ya creada SOLO registra; no toca el manifest)',
    '   El estado del manifest manda: sólo «publicado» aparece en el menú.',
    '   Previsualizar sin publicar: abre el juego con ?champ=' + m.id,
    '',
  ]).concat(m.ventana ? [
    'VENTANA DE ACTIVACIÓN: ' + m.ventana.desde + ' → ' + m.ventana.hasta,
    '   Fuera de esas fechas el campeonato NO sale en el menú (?champ=' + m.id + ' sí).',
    '   MM-DD se repite cada año (temporada); YYYY-MM-DD es un evento puntual.',
    '   Se ajusta después con: python3 scripts/catalogo_champs.py ventana ' + m.id + ' --desde MM-DD --hasta MM-DD',
    '',
  ] : []).join('\n');
}

/* ------------------------------------------------ RECURSOS del taller */
/* La caja «RECURSOS QUE PIDE ESTE PASO»: lista viva de ficheros que el
 * manifest cita, con checkbox persistente por campeonato en localStorage. */
function recStore() {
  try { return JSON.parse(localStorage.getItem(LS_REC) || '{}'); } catch (e) { return {}; }
}
function recKey(id, path) { return String(id || '') + '|' + path; }
function recMarcado(id, path) { return !!recStore()[recKey(id, path)]; }
function recToggle(id, path, on) {
  const s = recStore();
  if (on) s[recKey(id, path)] = 1; else delete s[recKey(id, path)];
  try { localStorage.setItem(LS_REC, JSON.stringify(s)); } catch (e) { /* sin storage */ }
  pintarRecursosTodas();
}
function recursosDe(m) {
  const out = [];
  const add = (path, paso, why) => {
    if (path && RUTAS_ASSET.test(path)) out.push({ path: path, paso: paso, why: why });
  };
  ['floor', 'ceil', 'back', 'front', 'left', 'right'].forEach((k) =>
    add(m.room && m.room[k], 'sala', 'plano de la sala (' + k + ')'));
  (m.decor && m.decor.pieces || []).forEach((p, i) =>
    add(p.file, 'sala', 'troquel ' + (i + 1) + ' del decorado (PNG con alfa)'));
  add(m.audio && m.audio.music, 'audio', 'BSO del campeonato');
  add(m.audio && m.audio.sounds && m.audio.sounds.laugh, 'audio', 'risa del rival');
  (m.rival && m.rival.states || []).forEach((s) =>
    add('assets/' + s + '.' + ((m.rivalVisual && m.rivalVisual.ext) || 'webp'), 'rival',
      'pose «' + s + '» del rival (512×1024, alfa real)'));
  const base = m.rivalVisual && m.rivalVisual.base;
  if (base) add((String(base).indexOf('assets/') === 0 ? '' : 'assets/') + base, 'rival', 'base del standee');
  (m.powers || []).forEach((p) =>
    add(p.icon, 'poderes', 'medallón del poder «' + p.kind + '»'));
  if (m.mapa && m.mapa.modo === 'arte')
    add(m.mapa.arte || 'assets/mapa.webp', 'mapa', 'póster del camino (' + (m.stages || []).length + ' nodos)');
  add(m.trophy && m.trophy.arte, 'final', 'arte del trofeo/insignia');
  add(m.coronacion && m.coronacion.insignia, 'final', 'insignia de la coronación');
  add('assets/normas_' + (m.id || '') + '.png', 'final', 'cartel de normas del artista 1024×512 (opcional)');
  const vistos = new Set(); const res = [];
  out.forEach((r) => {
    const k = r.paso + '|' + r.path;
    if (!vistos.has(k)) { vistos.add(k); res.push(r); }
  });
  return res;
}
function pintarRecursos(cual) {
  const lista = document.querySelector('[data-lista="' + cual + '"]');
  const cont = document.querySelector('[data-cont="' + cual + '"]');
  if (!lista || !MAN) return;
  const todos = recursosDe(MAN);
  const filtra = cual === 'export' ? todos : todos.filter((r) => r.paso === cual);
  lista.innerHTML = '';
  if (!filtra.length) {
    lista.innerHTML = '<p class="recVacia">Este paso no cita ficheros todavía.</p>';
  } else {
    filtra.forEach((r) => {
      const row = el('div', 'recRow' + (recMarcado(MAN.id, r.path) ? ' listo' : ''));
      row.appendChild(el('span', 'fich', r.path));
      row.appendChild(el('span', 'porque', r.why));
      const lab = el('label', 'recTengo');
      const chk = document.createElement('input');
      chk.type = 'checkbox';
      chk.checked = recMarcado(MAN.id, r.path);
      chk.onchange = () => recToggle(MAN.id, r.path, chk.checked);
      lab.appendChild(chk);
      lab.appendChild(document.createTextNode('✓ lo tengo'));
      row.appendChild(lab);
      lista.appendChild(row);
    });
  }
  if (cont) cont.textContent = filtra.filter((r) => recMarcado(MAN.id, r.path)).length + '/' + filtra.length + ' listos';
}
const PASOS_LISTA = ['identidad', 'rival', 'sala', 'audio', 'camino', 'mapa',
  'poderes', 'pruebas', 'textos', 'final', 'export'];
function pintarRecursosTodas() { PASOS_LISTA.forEach(pintarRecursos); }

/* ------------------------------------------------------------ bindings */
const BIND = [
  ['f_id', 'id', 'txt'], ['f_version', 'version', 'num'], ['f_estado', 'estado', 'txt'],
  ['f_tema', 'tema', 'txt'], ['f_titulo_es', 'title.es', 'txt'], ['f_titulo_en', 'title.en', 'txt'],
  ['f_desc_es', 'description.es', 'txt'], ['f_desc_en', 'description.en', 'txt'],
  ['f_storage', 'storage', 'txt'], ['f_assets', 'assets', 'txt'],
  ['f_ventana_desde', 'ventana.desde', 'txt'], ['f_ventana_hasta', 'ventana.hasta', 'txt'],
  ['f_rival_nombre', 'rival.name', 'txt'], ['f_rival_kind', 'rival.kind', 'txt'],
  ['f_opp', 'rival.oppLabel', 'txt'],
  ['f_rival_alto', 'rivalVisual.alto', 'num'], ['f_rival_ext', 'rivalVisual.ext', 'txt'],
  ['f_rival_celebracion', 'rival.personalidad.celebracion', 'txt'],
  ['f_rival_caracter', 'rival.personalidad.caracter', 'txt'],
  ['f_rival_agresividad', 'rival.personalidad.agresividad', 'num'],
  ['f_rival_precision', 'rival.personalidad.precision', 'num'],
  ['f_rival_constancia', 'rival.personalidad.constancia', 'num'],
  ['f_rival_cerebro', 'rival.personalidad.cerebro', 'txt'],
  ['f_rv_modo', 'rivalVisual.modo', 'txt'], ['f_rv_base', 'rivalVisual.base', 'txt'],
  ['f_rv_ancho', 'rivalVisual.anchoFijo', 'num'], ['f_rv_material', 'rivalVisual.material', 'txt'],
  ['f_rv_alpha', 'rivalVisual.alphaTest', 'num'], ['f_rv_aspecto', 'rivalVisual.aspecto', 'chk'],
  ['f_flot_activo', 'rivalVisual.flotacion.activo', 'chk'],
  ['f_flot_amp', 'rivalVisual.flotacion.amplitud', 'num'],
  ['f_flot_per', 'rivalVisual.flotacion.periodo', 'num'],
  ['f_room_floor', 'room.floor', 'txt'], ['f_room_ceil', 'room.ceil', 'txt'],
  ['f_room_back', 'room.back', 'txt'], ['f_room_front', 'room.front', 'txt'],
  ['f_room_left', 'room.left', 'txt'], ['f_room_right', 'room.right', 'txt'],
  ['f_tint_final', 'room.variants.final.tint', 'num'],
  ['f_audio_music', 'audio.music', 'txt'], ['f_audio_vol', 'audio.musicVolume', 'num'],
  ['f_audio_laugh', 'audio.sounds.laugh', 'txt'],
  ['f_mo_fadein', 'audio.musicOpts.fadeIn', 'num'], ['f_mo_sync', 'audio.musicOpts.syncMode', 'txt'],
  ['f_mo_stopfade', 'audio.musicOpts.stopFade', 'num'], ['f_mo_ancla', 'audio.musicOpts.ancla', 'chk'],
  ['f_mo_gatestart', 'audio.musicOpts.gateStart', 'chk'], ['f_mo_gateon', 'audio.musicOpts.gateOn', 'chk'],
  ['f_mo_renace', 'audio.musicOpts.renace', 'chk'],
  ['f_patron', 'camino.patron', 'txt'], ['f_duelo_puntos', 'camino.duelo.puntos', 'num'],
  ['f_difMul', 'camino.dificultad.difMul', 'num'], ['f_paso', 'camino.dificultad.paso', 'num'],
  ['f_difFinal', 'camino.dificultad.difFinal', 'num'], ['f_worldMetric', 'camino.worldMetric', 'txt'],
  ['f_tabla_json', 'camino.dificultad.tabla', 'json'],
  ['f_leg_activa', 'camino.leyenda.activa', 'chk'],
  ['f_leg_aiMulMul', 'camino.leyenda.aiMulMul', 'num'],
  ['f_leg_chanceSuma', 'camino.leyenda.chanceSuma', 'num'],
  ['f_leg_chanceMax', 'camino.leyenda.chanceMax', 'num'],
  ['f_leg_pruebaExtra', 'camino.leyenda.pruebaExtra', 'num'],
  ['f_leg_cdResta', 'camino.leyenda.cooldownResta', 'num'],
  ['f_leg_cdMin', 'camino.leyenda.cooldownMin', 'num'],
  ['f_leg_primerResta', 'camino.leyenda.primerResta', 'num'],
  ['f_leg_primerMin', 'camino.leyenda.primerMin', 'num'],
  ['f_mapa_modo', 'mapa.modo', 'txt'], ['f_mapa_arte', 'mapa.arte', 'txt'],
  ['f_mapa_planoW', 'mapa.planoW', 'num'], ['f_mapa_rotY', 'mapa.rotY', 'num'],
  ['f_pt_chance', 'powerTrigger.chance', 'num'], ['f_pt_cooldown', 'powerTrigger.cooldown', 'num'],
  ['f_pt_minrally', 'powerTrigger.minRallyHits', 'num'], ['f_pt_warn', 'powerTrigger.warn', 'num'],
  ['f_pt_primer', 'powerTrigger.primerCd', 'num'], ['f_pt_garantia', 'powerTrigger.garantiaS', 'num'],
  ['f_pt_bolsa', 'powerTrigger.bolsa', 'txt'],
  ['f_pt_postmin', 'powerTrigger.postCdMin', 'num'], ['f_pt_postmax', 'powerTrigger.postCdMax', 'num'],
  ['f_pr_spawnX', 'pruebas.dianas.spawnX', 'num'],
  ['f_pr_ymin', 'pruebas.dianas.spawnYMin', 'num'], ['f_pr_ymax', 'pruebas.dianas.spawnYMax', 'num'],
  ['f_pr_zmin', 'pruebas.dianas.spawnZMin', 'num'], ['f_pr_zmax', 'pruebas.dianas.spawnZMax', 'num'],
  ['f_pr_radio', 'pruebas.dianas.radio', 'num'],
  ['f_pr_maxvivas', 'pruebas.dianas.maxVivas', 'csv'],
  ['f_pr_recambio', 'pruebas.dianas.recambioMs', 'num'], ['f_pr_deadT', 'pruebas.dianas.deadT', 'num'],
  ['f_pr_hold_x', 'pruebas.dianas.hold.x', 'num'], ['f_pr_hold_z', 'pruebas.dianas.hold.z', 'num'],
  ['f_pr_hold_T', 'pruebas.dianas.hold.T', 'num'], ['f_pr_hold_H', 'pruebas.dianas.hold.H', 'num'],
  ['f_pr_tbase', 'pruebas.dianas.tiempoBase', 'num'],
  ['f_pr_tpor', 'pruebas.dianas.tiempoPorObjetivo', 'num'],
  ['f_pr_tmax', 'pruebas.dianas.tiempoMax', 'num'],
  ['f_trophy_es', 'trophy.name.es', 'txt'], ['f_trophy_en', 'trophy.name.en', 'txt'],
  ['f_insignia', 'trophy.arte', 'txt'], ['f_trophy_rotY', 'trophy.rotY', 'num'],
  ['f_coro_titulo_es', 'coronacion.titulo.es', 'txt'], ['f_coro_titulo_en', 'coronacion.titulo.en', 'txt'],
  ['f_coro_dur', 'coronacion.dur', 'num'], ['f_coro_insignia', 'coronacion.insignia', 'txt'],
  ['f_coro_msg_es', 'coronacion.mensaje.es', 'txt'], ['f_coro_msg_en', 'coronacion.mensaje.en', 'txt'],
  ['f_i18n_bienvenida_es', 'i18n.es.bienvenida', 'txt'], ['f_i18n_bienvenida_en', 'i18n.en.bienvenida', 'txt'],
  ['f_i18n_instr_titulo_es', 'i18n.es.instr_titulo', 'txt'], ['f_i18n_instr_titulo_en', 'i18n.en.instr_titulo', 'txt'],
  ['f_duelo_vs_es', 'i18n.es.duelo_vs', 'txt'], ['f_duelo_vs_en', 'i18n.en.duelo_vs', 'txt'],
  ['f_prueba_vs_es', 'i18n.es.prueba_vs', 'txt'], ['f_prueba_vs_en', 'i18n.en.prueba_vs', 'txt'],
  ['f_sello_es', 'i18n.es.sello_leyenda', 'txt'], ['f_sello_en', 'i18n.en.sello_leyenda', 'txt'],
  ['f_medalla_es', 'i18n.es.leyenda_medalla', 'txt'], ['f_medalla_en', 'i18n.en.leyenda_medalla', 'txt'],
  ['f_coro_i18n_es', 'i18n.es.coronacion_titulo', 'txt'], ['f_coro_i18n_en', 'i18n.en.coronacion_titulo', 'txt'],
  ['f_coro_msg_i18n_es', 'i18n.es.coronacion_msg', 'txt'], ['f_coro_msg_i18n_en', 'i18n.en.coronacion_msg', 'txt'],
  ['f_reset_es', 'i18n.es.reset_ok', 'txt'], ['f_reset_en', 'i18n.en.reset_ok', 'txt'],
  ['f_rew_wins', 'rewards.wins', 'txt'], ['f_rew_champ', 'rewards.champion', 'txt'],
  ['f_hud_chk', 'hud.activo', 'chk'],
  ['f_cartel_cvw', 'cartel.cvW', 'num'], ['f_cartel_cvh', 'cartel.cvH', 'num'],
  ['f_cartel_w', 'cartel.w', 'num'], ['f_cartel_h', 'cartel.h', 'num'],
  ['f_proc_art', 'procedural.art', 'chk'], ['f_proc_audio', 'procedural.audio', 'chk'],
  ['f_proc_bin', 'procedural.binaryAssets', 'num'],
  ['f_estructura', 'estructura', 'txt'],
];
function getRuta(o, ruta) {
  return ruta.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
}
function setRuta(o, ruta, v) {
  const ks = ruta.split('.');
  let cur = o;
  for (let i = 0; i < ks.length - 1; i++) {
    if (cur[ks[i]] == null || typeof cur[ks[i]] !== 'object') cur[ks[i]] = {};
    cur = cur[ks[i]];
  }
  cur[ks[ks.length - 1]] = v;
}
function delRuta(o, ruta) {
  const ks = ruta.split('.');
  let cur = o;
  for (let i = 0; i < ks.length - 1; i++) {
    if (cur == null || typeof cur[ks[i]] !== 'object') return;
    cur = cur[ks[i]];
  }
  delete cur[ks[ks.length - 1]];
}
/* Los campos del BIND escriben EN VIVO en el manifest (fix r-HERR) y
 * autoguardan el borrador (r-PLANTILLA). El tipo json sólo escucha «change»
 * (evita avisar de JSON roto en cada tecla); el csv parsea «2,4». */
function conectarCampos() {
  for (const [id, ruta, tipo] of BIND) {
    const e = $(id);
    if (!e || e.dataset.bindOk) continue;
    const escribir = () => {
      if (!MAN) return;
      if (tipo === 'chk') {
        setRuta(MAN, ruta, !!e.checked);
      } else if (tipo === 'num') {
        setRuta(MAN, ruta, +e.value || 0);
      } else if (tipo === 'json') {
        const crudo = String(e.value).trim();
        if (!crudo) { delRuta(MAN, ruta); }
        else {
          try { setRuta(MAN, ruta, JSON.parse(crudo)); } catch (err) {
            aviso('⚠ JSON inválido (no se exporta tal cual): corrige o vacía el campo.', 'err');
            return;
          }
        }
      } else if (tipo === 'csv') {
        const crudo = String(e.value).trim();
        if (!crudo) { delRuta(MAN, ruta); }
        else {
          const nums = crudo.split(',').map((s) => +s.trim()).filter((n) => !isNaN(n));
          if (nums.length) setRuta(MAN, ruta, nums); else delRuta(MAN, ruta);
        }
      } else {
        setRuta(MAN, ruta, e.value);
      }
      if (ruta === 'id') {
        MAN.storage = 'pp_champ_' + MAN.id + '_*';
        if (MAN.rival) MAN.rival.id = MAN.id + '_rival';
        const st = $('f_storage');
        if (st) st.value = MAN.storage;
      }
      guardar();
    };
    if (tipo === 'json') e.addEventListener('change', escribir);
    else { e.addEventListener('input', escribir); e.addEventListener('change', escribir); }
    e.dataset.bindOk = '1';
  }
}
function pintarCampos() {
  for (const [id, ruta, tipo] of BIND) {
    const e = $(id);
    if (!e) continue;
    const v = getRuta(MAN, ruta);
    if (tipo === 'chk') e.checked = (v === true);
    else if (tipo === 'json') e.value = (v == null) ? '' : JSON.stringify(v);
    else if (tipo === 'csv') e.value = Array.isArray(v) ? v.join(',') : (v == null ? '' : String(v));
    else e.value = (v == null) ? '' : v;
  }
  const chips = $('chipsEstados');
  chips.innerHTML = '';
  const actuales = (MAN.rival && MAN.rival.states) || [];
  for (const st of ESTADOS_RIVAL) {
    const c = el('span', 'chip' + (actuales.indexOf(st) >= 0 ? ' on' : ''), st);
    c.onclick = () => {
      const i = MAN.rival.states.indexOf(st);
      if (i >= 0) MAN.rival.states.splice(i, 1); else MAN.rival.states.push(st);
      c.classList.toggle('on');
      pintarRecursosTodas(); guardar(); validarSilencioso();
    };
    chips.appendChild(c);
  }
  const chipsSt = $('chipsStats');
  chipsSt.innerHTML = '';
  const stats = (MAN.coronacion && MAN.coronacion.stats) || [];
  for (const st of KINDS_STATS) {
    const c = el('span', 'chip' + (stats.indexOf(st) >= 0 ? ' on' : ''), st);
    c.onclick = () => {
      if (!MAN.coronacion.stats) MAN.coronacion.stats = [];
      const i = MAN.coronacion.stats.indexOf(st);
      if (i >= 0) MAN.coronacion.stats.splice(i, 1); else MAN.coronacion.stats.push(st);
      c.classList.toggle('on');
      guardar();
    };
    chipsSt.appendChild(c);
  }
  pintarListaTx('listaInstrEs', MAN.i18n.es.instr_lineas || []);
  pintarListaTx('listaInstrEn', (MAN.i18n.en && MAN.i18n.en.instr_lineas) || []);
  pintarEtapas();
  pintarPoderes();
  pintarDecor();
  pintarNodos();
  pintarRecursosTodas();
  pintarCobertura();
  $('filaMapaArte').style.display = MAN.mapa && MAN.mapa.modo === 'arte' ? 'flex' : 'none';
}
function pintarListaTx(idLista, arr) {
  const caja = $(idLista);
  caja.innerHTML = '';
  arr.forEach((tx, i) => {
    const fila = el('div', 'liTx');
    const inp = document.createElement('input');
    inp.value = tx;
    inp.oninput = () => { arr[i] = inp.value; guardar(); };
    const del = el('button', 'min', '✕');
    del.onclick = () => { arr.splice(i, 1); pintarListaTx(idLista, arr); guardar(); };
    fila.appendChild(inp); fila.appendChild(del);
    caja.appendChild(fila);
  });
}

/* --------------------------------------------------------------- etapas */
function pintarEtapas() {
  const caja = $('listaEtapas');
  caja.innerHTML = '';
  const etapas = MAN.stages || [];
  etapas.forEach((st, i) => {
    const d = el('div', 'etapa' + (st.kind === 'duelo' ? ' duelo' : ''));
    const cab = el('div', 'cab');
    cab.appendChild(el('span', 'num', String(i + 1)));
    const inpN = document.createElement('input');
    inpN.value = st.name || '';
    inpN.style.cssText = 'flex:1;min-width:120px;background:#0d1729;border:1px solid #24365c;border-radius:8px;color:#e8eef8;padding:6px 9px;font-weight:700';
    inpN.oninput = () => { st.name = inpN.value; guardar(); };
    cab.appendChild(inpN);
    const selK = document.createElement('select');
    selK.style.cssText = 'background:#0d1729;border:1px solid #24365c;border-radius:8px;color:#7ec8ff;padding:6px 9px;font-weight:700';
    selK.innerHTML = '<option value="duelo">⚔ duelo</option>' +
      KINDS_PRUEBA.map((k) => '<option value="' + k + '">🎯 ' + k + '</option>').join('');
    selK.value = st.kind;
    selK.onchange = () => { st.kind = selK.value; pintarEtapas(); pintarNodos(); guardar(); };
    cab.appendChild(selK);
    const btns = [['↑', () => { if (i > 0) { etapas.splice(i - 1, 0, etapas.splice(i, 1)[0]); pintarEtapas(); guardar(); } }],
      ['↓', () => { if (i < etapas.length - 1) { etapas.splice(i + 1, 0, etapas.splice(i, 1)[0]); pintarEtapas(); guardar(); } }],
      ['🗑', () => { etapas.splice(i, 1); pintarEtapas(); pintarNodos(); guardar(); }]];
    for (const [txt, fn] of btns) {
      const b = el('button', 'min', txt);
      b.onclick = fn;
      cab.appendChild(b);
    }
    d.appendChild(cab);
    if (st.kind !== 'duelo') {
      const reg = el('div', 'reglas');
      const rules = st.rules || (st.rules = {});
      const f = (label, clave, tipo, extra) => {
        const c = el('div', 'campo corto');
        c.innerHTML = '<label>' + label + '</label>';
        const inp = document.createElement('input');
        if (tipo === 'num') inp.type = 'number';
        Object.assign(inp, extra || {});
        inp.value = rules[clave] == null ? '' : rules[clave];
        inp.oninput = () => { rules[clave] = (tipo === 'num') ? (+inp.value || 0) : inp.value; guardar(); };
        c.appendChild(inp);
        return c;
      };
      const fila1 = el('div', 'fila');
      const selM = el('div', 'campo corto');
      selM.innerHTML = '<label>modo</label>';
      const s = document.createElement('select');
      s.innerHTML = '<option>objetivos</option><option>movimiento</option><option>contrarreloj</option>';
      s.value = rules.modo || 'objetivos';
      s.onchange = () => { rules.modo = s.value; guardar(); };
      selM.appendChild(s);
      fila1.appendChild(selM);
      fila1.appendChild(f('objetivo', 'objetivo', 'num', { min: 1, max: 30, step: 1 }));
      fila1.appendChild(f('puntos', 'puntos', 'num', { min: 1, max: 10, step: 1 }));
      const pre = el('div', 'campo');
      pre.innerHTML = '<label>premio</label>';
      const inpP = document.createElement('input');
      inpP.value = rules.premio || '';
      inpP.oninput = () => { rules.premio = inpP.value; guardar(); };
      pre.appendChild(inpP);
      fila1.appendChild(pre);
      reg.appendChild(fila1);
      d.appendChild(reg);
    } else {
      const reg = el('div', 'reglas');
      const rules = st.rules || (st.rules = {});
      const div = el('div', 'chk');
      const cj = document.createElement('input');
      cj.type = 'checkbox';
      cj.checked = rules.jefe === true;
      cj.onchange = () => {
        if (cj.checked) rules.jefe = true; else delete rules.jefe;
        guardar();
      };
      const sp = document.createElement('span');
      sp.textContent = 'DUELO FINAL / jefe (tratamiento de jefe y coronación al ganar)';
      div.appendChild(cj); div.appendChild(sp);
      reg.appendChild(div);
      d.appendChild(reg);
    }
    caja.appendChild(d);
  });
  $('infoCamino').textContent = etapas.length + ' etapas · patrón recomendado: duelo → prueba → duelo → prueba → DUELO FINAL';
  pintarCobertura();
}

/* --------------------------------------------------------------- poderes */
function pintarPoderes() {
  const caja = $('listaPoderes');
  caja.innerHTML = '';
  (MAN.powers || []).forEach((p, i) => {
    const fila = el('div', 'fila');
    const mk = (label, clave, tipo, min, max, step) => {
      const c = el('div', 'campo ' + (tipo === 'txt' ? '' : 'corto'));
      c.innerHTML = '<label>' + label + '</label>';
      const inp = document.createElement('input');
      if (tipo === 'num') { inp.type = 'number'; inp.min = min; inp.max = max; inp.step = step; }
      inp.value = p[clave] == null ? '' : p[clave];
      inp.oninput = () => { p[clave] = (tipo === 'num') ? (+inp.value || 0) : inp.value; guardar(); };
      c.appendChild(inp);
      return c;
    };
    const selK = el('div', 'campo corto');
    selK.innerHTML = '<label>kind</label>';
    const s = document.createElement('select');
    s.innerHTML = KINDS_PODER.map((k) => '<option>' + k + '</option>').join('');
    s.value = p.kind;
    s.onchange = () => { p.kind = s.value; pintarRecursosTodas(); guardar(); };
    selK.appendChild(s);
    fila.appendChild(selK);
    fila.appendChild(mk('nombre', 'name', 'txt'));
    fila.appendChild(mk('icono', 'icon', 'txt'));
    const selAct = el('div', 'campo corto');
    selAct.innerHTML = '<label>activacion</label>';
    const sA = document.createElement('select');
    sA.innerHTML = '<option value="rally">rally (por golpeo)</option><option value="puntos">puntos (cadaCuantos)</option>';
    sA.value = p.activacion || 'rally';
    sA.onchange = () => { p.activacion = sA.value; guardar(); };
    selAct.appendChild(sA);
    fila.appendChild(selAct);
    fila.appendChild(mk('chance', 'chance', 'num', 0, 1, 0.01));
    fila.appendChild(mk('cadaCuantos', 'cadaCuantos', 'num', 1, 20, 1));
    fila.appendChild(mk('cooldown', 'cooldown', 'num', 4, 60, 1));
    fila.appendChild(mk('duración', 'duration', 'num', 2, 30, 1));
    fila.appendChild(mk('warn', 'warn', 'num', 0, 10, 0.5));
    const b = el('button', 'min', '🗑');
    b.onclick = () => { MAN.powers.splice(i, 1); pintarPoderes(); pintarRecursosTodas(); guardar(); };
    fila.appendChild(b);
    caja.appendChild(fila);
  });
  pintarCobertura();
}

/* ---------------------------------------------------------------- decor */
function pintarDecor() {
  const caja = $('listaDecor');
  caja.innerHTML = '';
  const piezas = (MAN.decor && MAN.decor.pieces) || [];
  piezas.forEach((p, i) => {
    const fila = el('div', 'fila');
    const mk = (label, clave, min, max, step) => {
      const c = el('div', 'campo corto');
      c.innerHTML = '<label>' + label + '</label>';
      const inp = document.createElement('input');
      inp.type = 'number'; inp.min = min; inp.max = max; inp.step = step;
      inp.value = p[clave] == null ? '' : p[clave];
      inp.oninput = () => { p[clave] = +inp.value || 0; guardar(); };
      c.appendChild(inp);
      return c;
    };
    const cF = el('div', 'campo');
    cF.innerHTML = '<label>fichero (assets/…)</label>';
    const inpF = document.createElement('input');
    inpF.value = p.file || '';
    inpF.oninput = () => { p.file = inpF.value; pintarRecursosTodas(); guardar(); };
    cF.appendChild(inpF);
    fila.appendChild(cF);
    fila.appendChild(mk('alto m', 'h', 0.1, 3, 0.05));
    fila.appendChild(mk('x', 'x', -3, 3, 0.05));
    fila.appendChild(mk('z', 'z', -3.4, 0, 0.05));
    fila.appendChild(mk('sway', 'sway', 0, 1.2, 0.05));
    const b = el('button', 'min', '🗑');
    b.onclick = () => { piezas.splice(i, 1); pintarDecor(); pintarRecursosTodas(); guardar(); };
    fila.appendChild(b);
    caja.appendChild(fila);
  });
}

/* ----------------------------------------------------------------- mapa */
function pintarNodos() {
  const caja = $('listaNodos');
  caja.innerHTML = '';
  const nodos = (MAN.mapa && MAN.mapa.nodos) || [];
  $('infoNodos').textContent = nodos.length + ' nodos · deben ser EXACTAMENTE ' +
    (MAN.stages || []).length + ' (uno por etapa, en orden)';
  nodos.forEach((n, i) => {
    const fila = el('div', 'liTx');
    fila.style.margin = '4px 0';
    const inp = document.createElement('input');
    inp.value = 'nodo ' + (i + 1) + ' · x ' + n.x + ' · y ' + n.y + ' · r ' + (n.r || 110);
    inp.readOnly = true;
    const bDel = el('button', 'min', '🗑');
    bDel.onclick = () => { nodos.splice(i, 1); pintarNodos(); marcaNodos(); guardar(); };
    fila.appendChild(inp); fila.appendChild(bDel);
    caja.appendChild(fila);
  });
  marcaNodos();
  pintarCobertura();
}
function marcaNodos() {
  const wrap = $('mapaWrap');
  wrap.querySelectorAll('.marcaNodo').forEach((m) => m.remove());
  const img = wrap.querySelector('img');
  if (!img || !img.naturalWidth) return;
  const esc = img.clientWidth / imgMapaW;
  (MAN.mapa && MAN.mapa.nodos || []).forEach((n, i) => {
    const m = el('div', 'marcaNodo', String(i + 1));
    const r = (n.r || 110) * esc;
    m.style.cssText += 'left:' + n.x * esc + 'px;top:' + n.y * esc + 'px;width:' + r * 2 + 'px;height:' + r * 2 + 'px;';
    wrap.appendChild(m);
  });
}
function cargarImagenMapa(file) {
  const img = new Image();
  img.onload = () => {
    imgMapaW = img.naturalWidth; imgMapaH = img.naturalHeight;
    $('mapaCaja').hidden = false;
    const wrap = $('mapaWrap');
    wrap.innerHTML = '';
    wrap.appendChild(img);
    img.onclick = (ev) => {
      if (!MAN.mapa) MAN.mapa = {};
      if (!Array.isArray(MAN.mapa.nodos)) MAN.mapa.nodos = [];
      const r = img.getBoundingClientRect();
      const x = Math.round((ev.clientX - r.left) * imgMapaW / r.width);
      const y = Math.round((ev.clientY - r.top) * imgMapaH / r.height);
      MAN.mapa.nodos.push({ x, y, r: 110, ts: 1 });
      pintarNodos();
      guardar();
    };
    marcaNodos();
    aviso('Póster cargado (' + imgMapaW + '×' + imgMapaH + '). CLIC sobre cada medallón, EN ORDEN de etapas.', 'ok');
  };
  img.src = URL.createObjectURL(file);
}

/* --------------------------------------------------------------- export */
function manifestFinal() {
  const m = JSON.parse(JSON.stringify(MAN));
  m.id = String(m.id || 'mi_campeonato').toLowerCase().replace(/[^a-z0-9_-]/g, '_');
  m.storage = 'pp_champ_' + m.id + '_*';
  m.rival.id = m.id + '_rival';
  m.contract = 1;
  if (!m.assets || !String(m.assets).trim()) m.assets = 'assets/';
  if (m.ventana) {
    m.ventana.desde = String(m.ventana.desde || '').trim();
    m.ventana.hasta = String(m.ventana.hasta || '').trim();
    const rxV = /^(\d{4}-)?\d{2}-\d{2}$/;
    if (!m.ventana.desde || !m.ventana.hasta ||
        !rxV.test(m.ventana.desde) || !rxV.test(m.ventana.hasta)) {
      aviso('⚠ Ventana incompleta o malformada (se espera MM-DD o YYYY-MM-DD) — NO se exporta: el campeonato queda SIEMPRE activo.', 'err');
      delete m.ventana;
    }
  }
  if (m.mapa && m.mapa.modo === 'arte') {
    if (!m.mapa.arte) { delete m.mapa.nodos; }
    if (m.mapa.nodos && m.mapa.nodos.length !== m.stages.length) {
      aviso('⚠ Nodos del mapa (' + m.mapa.nodos.length + ') ≠ etapas (' + m.stages.length + ') — el juego caería a rejilla. Igálalos.', 'err');
    }
  } else if (m.mapa) {
    delete m.mapa.nodos;
  }
  if (m.note && String(m.note).trim()) {
    m.notes = (m.notes || []).concat([String(m.note).trim()]);
  }
  delete m.note;
  if (m.estructura != null && !String(m.estructura).trim()) delete m.estructura;
  return m;
}
function validar(man) {
  const errs = [], oks = [];
  const m = man || MAN;
  if (!m) return ['sin manifest cargado'];
  if (!/^[a-z0-9_-]{2,24}$/.test(m.id || '')) errs.push('id inválido (^[a-z0-9_-]{2,24}$)');
  if (!m.title || !m.title.es) errs.push('title.es obligatorio');
  if ((m.title && m.title.es || '').length > 40) errs.push('title.es supera 40 caracteres');
  if (!m.assets || !String(m.assets).trim()) errs.push('assets obligatorio (carpeta de recursos)');
  if (m.ventana) {
    const rxV = /^(\d{4}-)?\d{2}-\d{2}$/;
    if (!rxV.test(String(m.ventana.desde || '').trim()) ||
        !rxV.test(String(m.ventana.hasta || '').trim())) {
      errs.push('ventana requiere desde/hasta MM-DD (recurrente anual) o YYYY-MM-DD (absoluta)');
    } else {
      oks.push('ventana ' + String(m.ventana.desde).trim() + ' → ' + String(m.ventana.hasta).trim() + ': fuera de fechas NO sale en el menú (?champ=<id> sí)');
    }
  }
  const etapas = m.stages || [];
  if (etapas.length < 2) errs.push('al menos 2 etapas');
  const ids = new Set();
  for (let i = 0; i < etapas.length; i++) {
    const s = etapas[i];
    if (!s.id) errs.push('etapa ' + (i + 1) + ' sin id');
    else if (ids.has(s.id)) errs.push('id de etapa duplicado: ' + s.id);
    if (s.id) ids.add(s.id);
    if (!['duelo'].concat(KINDS_PRUEBA).includes(s.kind)) errs.push('etapa ' + (i + 1) + ' kind desconocido: ' + s.kind);
    if (s.kind !== 'duelo' && !s.rules) errs.push('prueba ' + (i + 1) + ' sin rules (modo/objetivo)');
  }
  if (etapas.length && etapas[etapas.length - 1].kind !== 'duelo') {
    oks.push('la última etapa NO es duelo: la coronación funcionará igual (el FINAL del arte puede ser prueba)');
  }
  const rutas = [];
  const scan = (o) => {
    if (typeof o === 'string') { if (RUTAS_ASSET.test(o)) rutas.push(o); return; }
    if (Array.isArray(o)) { o.forEach(scan); return; }
    if (o && typeof o === 'object') { Object.values(o).forEach(scan); }
  };
  scan({ a: m.room, b: m.audio, c: m.powers, d: m.decor, e: m.trophy, f: m.coronacion, g: m.mapa, h: m.rivalVisual });
  if (m.rival.states && m.rival.states.length < 2) errs.push('el rival necesita al menos 2 estados');
  if (m.mapa && m.mapa.modo === 'arte' && (!m.mapa.nodos || m.mapa.nodos.length !== etapas.length)) {
    errs.push('mapa modo arte con ' + ((m.mapa.nodos || []).length) + ' nodos ≠ ' + etapas.length + ' etapas (o usa modo canvas)');
  }
  for (const p of (m.powers || [])) {
    if (!KINDS_PODER.includes(p.kind)) errs.push('poder kind desconocido: ' + p.kind);
    if (p.activacion === 'puntos') {
      if (!(p.cadaCuantos >= 1)) errs.push('poder ' + p.kind + ': activacion puntos necesita cadaCuantos >= 1');
    } else if (!(p.chance >= 0 && p.chance <= 1)) {
      errs.push('poder ' + p.kind + ': chance fuera de 0..1');
    }
  }
  if (!errs.length) oks.push('assets citados con ruta correcta · contract 1 · la lista de recursos del paso 11 marca lo que ya tienes');
  return errs;
}
function validarSilencioso() {
  const errs = validar();
  aviso(errs.length ? ('⚠ ' + errs.join(' · ')) : '✔ Sin errores de validación (' + (MAN.stages || []).length + ' etapas · ' + recursosDe(MAN).length + ' recursos citados).', errs.length ? 'err' : 'ok');
}

/* ------------------------------------------------------- cobertura (badge) */
function cobertura() {
  let vivas = 0, total = 0;
  for (const [, ruta, tipo] of BIND) {
    const v = getRuta(MAN, ruta);
    total++;
    if (tipo === 'chk') { if (v === true) vivas++; }
    else if (v != null && v !== '' && !(Array.isArray(v) && !v.length)) vivas++;
  }
  const extras = (MAN.stages || []).length + (MAN.powers || []).length +
    ((MAN.decor && MAN.decor.pieces) || []).length + ((MAN.mapa && MAN.mapa.nodos) || []).length +
    ((MAN.rival && MAN.rival.states) || []).length +
    ((MAN.i18n.es && MAN.i18n.es.instr_lineas) || []).length +
    ((MAN.i18n.en && MAN.i18n.en.instr_lineas) || []).length;
  total += extras; vivas += extras;
  return { vivas: vivas, total: total };
}
function pintarCobertura() {
  if (!MAN) return;
  const c = cobertura();
  const tx = '🧬 ' + c.vivas + '/' + c.total + ' variables vivas';
  const b1 = $('cobBadge'), b2 = $('cobBadge2');
  if (b1) b1.textContent = tx;
  if (b2) b2.textContent = tx;
}

/* ----------------------------------------------- autoguardado del borrador */
let tGuarda = null;
function guardar() {
  if (!MAN) return;
  if (tGuarda) clearTimeout(tGuarda);
  tGuarda = setTimeout(() => {
    try { localStorage.setItem(LS_DRAFT, JSON.stringify(MAN)); } catch (e) { /* sin storage */ }
  }, 700);
}
setInterval(() => {
  if (!MAN) return;
  try { localStorage.setItem(LS_DRAFT, JSON.stringify(MAN)); } catch (e) { /* sin storage */ }
}, 3000);

/* ------------------------------------------------------------ el asistente */
function montarRail() {
  const rail = $('rail');
  rail.innerHTML = '';
  document.querySelectorAll('.paso').forEach((s, i) => {
    const b = el('button', 'railPaso');
    b.type = 'button';
    b.id = 'rail-' + s.id;
    b.innerHTML = '<span class="railNum">' + (i + 1) + '</span>' +
      '<span class="railIco">' + (s.dataset.ico || '•') + '</span>' +
      '<span class="railNom">' + (s.dataset.nom || '') + '</span>';
    b.onclick = () => irAPaso(i);
    rail.appendChild(b);
  });
}
function irAPaso(i) {
  const pasos = document.querySelectorAll('.paso');
  if (i < 0) i = 0;
  if (i >= pasos.length) i = pasos.length - 1;
  pasoAct = i;
  pasos.forEach((s, j) => s.classList.toggle('activo', j === i));
  document.querySelectorAll('.railPaso').forEach((b, j) => {
    b.classList.toggle('activo', j === i);
    b.classList.toggle('hecho', j < i);
  });
  $('progresoFill').style.width = Math.round((i + 1) / pasos.length * 100) + '%';
  $('pasoInfo').innerHTML = 'PASO <b>' + (i + 1) + '/' + pasos.length + '</b> · ' + (pasos[i].dataset.nom || '');
  $('btnPrev').disabled = (i === 0);
  $('btnNext').textContent = (i === pasos.length - 1) ? '⬇ Exportar manifest' : 'Siguiente ▶';
  window.scrollTo(0, 0);
  pintarRecursosTodas();
}

/* ---------------------------------------------------------------- carga */
function cargarManifest(texto) {
  let m = null;
  try { m = JSON.parse(texto); } catch (e) {
    aviso('✗ JSON inválido: ' + e.message, 'err');
    return;
  }
  if (!m.stages || !m.rival) {
    aviso('✗ No parece un manifest de campeonato (faltan stages/rival).', 'err');
    return;
  }
  MAN = m;
  pintarCampos();
  irAPaso(0);
  guardar();
  aviso('✔ Manifest cargado: <b>' + (MAN.title ? MAN.title.es : MAN.id) + '</b> · ' + MAN.stages.length + ' etapas. Puedes saltar a cualquier paso del asistente: todos los campos están al día.', 'ok');
}

/* --------------------------------------------------------------- export */
function exportar() {
  if (!MAN) { aviso('Carga o crea un campeonato primero.', 'err'); return; }
  const m = manifestFinal();
  const txt = JSON.stringify(m, null, 2);
  $('dlgJsonPre').textContent = txt;
  $('dlgJson').showModal();
  $('btnDescargar').onclick = () => download('manifest.json', txt);
  $('btnDescargarGuia').onclick = () => download('GUIA-' + m.id + '.txt', guiaTexto(m));
  $('btnCopiar').onclick = async () => {
    try { await navigator.clipboard.writeText(txt); $('btnCopiar').textContent = '✔ Copiado'; setTimeout(() => { $('btnCopiar').textContent = '📋 Copiar'; }, 1500); } catch (e) { /* */ }
  };
}

/* -------------------------------------------------------------- eventos */
$('btnCargar').onclick = () => $('cargaMan').click();
$('cargaMan').onchange = (ev) => {
  const f = ev.target.files[0];
  if (!f) return;
  const r = new FileReader();
  r.onload = () => cargarManifest(String(r.result));
  r.readAsText(f);
};
$('btnPlantilla').onclick = () => $('dlgPresets').showModal();
document.querySelectorAll('[data-preset]').forEach((b) => {
  b.onclick = () => {
    MAN = presets(b.dataset.preset);
    pintarCampos();
    irAPaso(0);
    $('dlgPresets').close();
    guardar();
    aviso('🌱 Plantilla <b>' + b.dataset.preset + '</b> cargada: recorre los 11 pasos (cada uno te pide sus recursos), cambia el id, el título, el rival y las etapas. La guía del arte está en el botón 📖.', 'ok');
  };
});
$('btnReset').onclick = () => {
  try { localStorage.removeItem(LS_DRAFT); } catch (e) { /* */ }
  MAN = presets('clasico');
  pintarCampos();
  irAPaso(0);
  $('dlgPresets').close();
  aviso('🗑 Borrador borrado y plantilla clásica limpia cargada. Empezamos de cero.', 'ok');
};
(async () => {
  const sel = $('selVivos');
  if (!sel) return;
  const ids = await listaVivos();
  sel.innerHTML = ids.map((i) => '<option value="' + i + '">' + i + '</option>').join('');
})();
$('btnCargarVivo').onclick = () => {
  const sel = $('selVivos');
  if (!sel || !sel.value) return;
  $('dlgPresets').close();
  cargarVivo(sel.value);
};
$('btnValidar').onclick = () => { if (MAN) validarSilencioso(); };
$('btnValidar2').onclick = () => { if (MAN) validarSilencioso(); };
$('btnExportar').onclick = exportar;
$('btnExportar2').onclick = exportar;
$('btnGuia').onclick = () => $('dlgGuia').showModal();
$('btnGuia2').onclick = () => $('dlgGuia').showModal();
$('btnAddDuelo').onclick = () => {
  if (!MAN) return;
  const n = (MAN.stages || []).filter((s) => String(s.id).startsWith('duelo')).length + 1;
  MAN.stages.push({ id: 'duelo' + n, name: 'Duelo ' + n, kind: 'duelo' });
  pintarEtapas(); pintarNodos(); guardar();
};
$('btnAddPrueba').onclick = () => {
  if (!MAN) return;
  const n = (MAN.stages || []).filter((s) => String(s.id).startsWith('prueba')).length + 1;
  MAN.stages.push({ id: 'prueba' + n, name: 'Prueba ' + n, kind: 'dianas',
    rules: { modo: 'objetivos', objetivo: 6, puntos: 2, premio: 'Premio' } });
  pintarEtapas(); pintarNodos(); guardar();
};
$('btnAddPoder').onclick = () => {
  if (!MAN) return;
  MAN.powers.push({ kind: 'confeti', name: 'Nuevo poder', icon: 'assets/power_' + MAN.powers.length + '.png',
    cooldown: 18, duration: 6, warn: 2, activacion: 'rally', chance: 0.32 });
  pintarPoderes(); pintarRecursosTodas(); guardar();
};
$('btnAddDecor').onclick = () => {
  if (!MAN) return;
  if (!MAN.decor) MAN.decor = {};
  if (!Array.isArray(MAN.decor.pieces)) MAN.decor.pieces = [];
  MAN.decor.pieces.push({ file: 'assets/decor' + (MAN.decor.pieces.length + 1) + '.png', h: 1.1, x: -2.3, z: -2.45, sway: 0.4 });
  pintarDecor(); pintarRecursosTodas(); guardar();
};
document.querySelectorAll('[data-addtx]').forEach((b) => {
  b.onclick = () => {
    const cual = b.dataset.addtx;
    const arr = (cual === 'instrEs') ? MAN.i18n.es.instr_lineas : MAN.i18n.en.instr_lineas;
    arr.push('');
    pintarListaTx(cual === 'instrEs' ? 'listaInstrEs' : 'listaInstrEn', arr);
    guardar();
  };
});
$('cargaMapa').onchange = (ev) => { if (ev.target.files[0]) cargarImagenMapa(ev.target.files[0]); };
$('btnNodoClear').onclick = () => { if (MAN && MAN.mapa) { MAN.mapa.nodos = []; pintarNodos(); guardar(); } };
$('f_mapa_modo').addEventListener('change', () => {
  $('filaMapaArte').style.display = $('f_mapa_modo').value === 'arte' ? 'flex' : 'none';
  pintarRecursosTodas();
});
$('btnPrev').onclick = () => irAPaso(pasoAct - 1);
$('btnNext').onclick = () => {
  if (pasoAct >= document.querySelectorAll('.paso').length - 1) { exportar(); return; }
  if (MAN) validarSilencioso();
  irAPaso(pasoAct + 1);
};
window.addEventListener('resize', () => marcaNodos());

/* ------------------------------------------------------------- arranque */
conectarCampos();
montarRail();
(function iniciar() {
  let restaurado = false;
  try {
    const crudo = localStorage.getItem(LS_DRAFT);
    if (crudo) {
      const m = JSON.parse(crudo);
      if (m && m.stages && m.rival) { MAN = m; restaurado = true; }
    }
  } catch (e) { /* borrador corrupto: plantilla limpia */ }
  if (!MAN) MAN = presets('clasico');
  pintarCampos();
  irAPaso(0);
  aviso(restaurado
    ? '♻ <b>Borrador restaurado</b>: sigues donde lo dejaste (se autoguarda en este navegador). Recorre los pasos del asistente y marca en cada caja 📦 los recursos que ya tienes.'
    : '🌱 <b>PLANTILLA LISTA</b>: estás trabajando sobre una plantilla clásica de ' + MAN.stages.length + ' etapas con TODAS las variables del contrato (' + cobertura().total + '). Recorre los 11 pasos del asistente — cada uno te pide SUS recursos en la caja 📦. Cambia el id, el título, el rival… y exporta cuando esté verde.', 'ok');
})();

/* ═══════════════ r-SIMULADOR · maqueta 3D de la estancia (fase 316) ══════════
 * Ventana flotante con un diorama CSS puro — SIN librerías (funciona por
 * file:// y sin red). La maqueta se decora EN TIEMPO REAL con el manifest
 * vivo (MAN) y con los recursos marcados «✓ lo tengo»: cada pieza sale
 * MONTADA (verde, arte real si el taller está servido junto al juego) o
 * FANTASMA (borde discontinuo, pendiente de arte). Sincronía por sondeo de
 * 400 ms sobre [MAN + recursos marcados]: cero acoplamientos con el resto
 * del taller. Vista/posición/tamaño persisten en pp_ugc_sim3.            */
const LS_SIM = 'pp_ugc_sim3';
let simWin = null, simVista = null, simMundo = null, simCont = null;
let simYaw = 0.62, simPitch = 0.44, simZoom = 1, simFirma = null;
const SIM_RESET = { yaw: 0.62, pitch: 0.44, zoom: 1 };
const simEsc = (s) => String(s == null ? '' : s).replace(/[&<>\u0022\u0027]/g,
  (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const simNombre = (ruta) => {
  const b = String(ruta || '').split('/').pop().replace(/\.[a-z0-9]+$/i, '');
  return b.length > 13 ? b.slice(0, 12) + '…' : b;
};
function simStore() {
  try { return JSON.parse(localStorage.getItem(LS_SIM) || '{}') || {}; }
  catch (e) { return {}; }
}
function simGuardaVista() {
  if (!simWin) return;
  try { localStorage.setItem(LS_SIM, JSON.stringify({
    ...simStore(), abierto: !simWin.hidden,
    x: simWin.offsetLeft, y: simWin.offsetTop, w: simWin.offsetWidth, h: simWin.offsetHeight,
    yaw: +simYaw.toFixed(3), pitch: +simPitch.toFixed(3), zoom: +simZoom.toFixed(3),
  })); } catch (e) { /* sin storage */ }
}
function simMarcado(ruta) {
  if (!MAN || !ruta) return false;
  if (recMarcado(MAN.id, ruta)) return true;
  /* rivalVisual.base puede venir sin el prefijo assets/ — acepta ambas formas */
  const alt = String(ruta).indexOf('assets/') === 0 ? ruta.slice(7) : 'assets/' + ruta;
  return recMarcado(MAN.id, alt);
}
function simRutaViva(ruta) {
  return '../championships/' + encodeURIComponent((MAN && MAN.id) || '') + '/' + String(ruta || '');
}
function simAplicaVista() {
  if (!simVista || !simMundo) return;
  const r = simVista.getBoundingClientRect();
  const base = Math.max(0.4, Math.min(1, r.width / 620, r.height / 470)) * simZoom;
  simMundo.style.transform = 'scale(' + base.toFixed(3) + ') rotateX(' + simPitch.toFixed(3) + 'rad) rotateY(' + simYaw.toFixed(3) + 'rad)';
}
/* prop vertical: pie en el suelo (y=-125), arte real si existe, símbolo si no */
function simPropHtml(o) {
  const mont = o.montado ? ' montado' : ' fantasma';
  const img = o.ruta ? '<img src="' + simEsc(simRutaViva(o.ruta)) + '" alt="" loading="lazy" onerror="this.remove()">' : '';
  const tip = (o.ruta ? o.ruta + ' · ' : '') + (o.montado ? '✓ montado' : '☐ pendiente («✓ lo tengo» en su caja 📦)');
  return '<div class="simProp' + mont + '" style="width:' + Math.round(o.w) + 'px;height:' + Math.round(o.h) + 'px;transform:translate(-50%,-50%) translate3d(' + o.x + 'px,' + o.y + 'px,' + o.z + 'px)' + (o.rot ? ' rotateY(' + o.rot + 'rad)' : '') + '" title="' + simEsc(tip) + '">' +
    (o.ico ? '<span class="simIco">' + o.ico + '</span>' : '') + img +
    (o.tag ? '<span class="simTag">' + simEsc(o.tag) + '</span>' : '') + '</div>';
}
function simRepinta() {
  if (!simMundo) return;
  const titulo = simWin && simWin.querySelector('.simTitulo');
  if (!MAN) {
    if (simMundo) simMundo.innerHTML = '';
    if (titulo) titulo.textContent = '🧊 SIMULADOR · sin campeonato';
    if (simCont) simCont.textContent = '—';
    return;
  }
  if (titulo) titulo.textContent = '🧊 SIMULADOR · ' + (MAN.id || 'campeonato') + ' · ' + ((MAN.title && MAN.title.es) || '');
  const recs = recursosDe(MAN);
  const total = recs.length;
  const hecha = recs.filter((r) => recMarcado(MAN.id, r.path)).length;
  const P = [];
  const cara = (w, h, tr, cls, tip) =>
    P.push('<div class="simCara ' + cls + '" style="width:' + w + 'px;height:' + h + 'px;transform:translate(-50%,-50%) ' + tr + '" title="' + simEsc(tip) + '"></div>');
  /* sala 440×300×250 — 2 paredes sólidas + 2 fantasma para ver el interior */
  const piso = simMarcado(MAN.room && MAN.room.floor);
  P.push('<div class="simCara ' + (piso ? 'montado simPisoMontado' : 'fantasma simPisoFantasma') + '" style="width:440px;height:300px;transform:translate(-50%,-50%) rotateX(90deg) translateZ(-125px)" title="' + simEsc((MAN.room && MAN.room.floor || 'sala.floor') + ' · ' + (piso ? '✓ montado' : '☐ pendiente')) + '"></div>');
  const ceil = simMarcado(MAN.room && MAN.room.ceil);
  cara(440, 300, 'rotateX(90deg) translateZ(125px)', 'fantasma' + (ceil ? ' montado' : ''), (MAN.room && MAN.room.ceil || 'sala.ceil') + ' · ' + (ceil ? '✓ montado' : '☐ pendiente'));
  const back = simMarcado(MAN.room && MAN.room.back);
  cara(440, 250, 'translateZ(-150px)', (back ? 'montado' : 'fantasma'), (MAN.room && MAN.room.back || 'sala.back') + ' · ' + (back ? '✓ montado' : '☐ pendiente'));
  const front = simMarcado(MAN.room && MAN.room.front);
  cara(440, 250, 'translateZ(150px)', 'fantasma' + (front ? ' montado' : ''), (MAN.room && MAN.room.front || 'sala.front') + ' · ' + (front ? '✓ montado' : '☐ pendiente') + ' (pared fantasma)');
  const left = simMarcado(MAN.room && MAN.room.left);
  cara(300, 250, 'translateX(-220px) rotateY(90deg)', (left ? 'montado' : 'fantasma'), (MAN.room && MAN.room.left || 'sala.left') + ' · ' + (left ? '✓ montado' : '☐ pendiente'));
  const right = simMarcado(MAN.room && MAN.room.right);
  cara(300, 250, 'translateX(220px) rotateY(90deg)', (right ? 'montado' : 'fantasma'), (MAN.room && MAN.room.right || 'sala.right') + ' · ' + (right ? '✓ montado' : '☐ pendiente'));
  /* mesa ITTF (2.74×1.525 m a 55 px/m · canto · red · 4 patas) */
  P.push('<div class="simMesaTop" style="width:151px;height:84px;transform:translate(-50%,-50%) translate3d(0,-83px,0) rotateX(90deg)" title="mesa ITTF 2.74 × 1.525 m"><span class="simLinea"></span></div>');
  P.push('<div class="simMesaBorde" style="width:151px;height:84px;transform:translate(-50%,-50%) translate3d(0,-83px,0) rotateX(90deg) translateZ(-5px)"></div>');
  P.push('<div class="simRed" style="width:151px;height:14px;transform:translate(-50%,-50%) translate3d(0,-75px,0)" title="red"></div>');
  [[-60, -28], [60, -28], [-60, 28], [60, 28]].forEach((p) =>
    P.push('<div class="simPata" style="width:7px;height:40px;transform:translate(-50%,-50%) translate3d(' + p[0] + 'px,-105px,' + p[1] + 'px)"></div>'));
  /* jugador (tú) y rival standee */
  P.push(simPropHtml({ x: -26, y: -79, z: 108, w: 46, h: 92, ico: '🏓', tag: 'TÚ', montado: true }));
  const rAlto = Math.max(1.6, Math.min(2.6, (MAN.rivalVisual && MAN.rivalVisual.alto) || 2.15)) * 55;
  P.push(simPropHtml({
    x: 0, y: -125 + rAlto / 2, z: -100, w: rAlto * 0.55, h: rAlto,
    ruta: (MAN.rivalVisual && MAN.rivalVisual.base) || '',
    montado: simMarcado(MAN.rivalVisual && MAN.rivalVisual.base),
    ico: '👹', tag: simNombre((MAN.rival && MAN.rival.name) || 'RIVAL'),
  }));
  /* troqueles del decorado (paso SALA) en sus coordenadas reales */
  ((MAN.decor && MAN.decor.pieces) || []).forEach((p, i) => {
    const h = Math.max(0.5, Math.min(2.4, p.h || 1.1)) * 55;
    P.push(simPropHtml({
      x: (+p.x || 0) * 55, y: -125 + h / 2, z: (+p.z || -2.4) * 55, w: h * 0.8, h,
      rot: ((i % 3) - 1) * 0.05, ruta: p.file, montado: simMarcado(p.file),
      ico: '🖼', tag: simNombre(p.file),
    }));
  });
  /* BSO + risa (paso AUDIO): altavoz en la pared izquierda */
  const bso = simMarcado(MAN.audio && MAN.audio.music);
  P.push(simPropHtml({
    x: -216, y: -80, z: 42, w: 38, h: 38, rot: Math.PI / 2,
    ruta: (MAN.audio && MAN.audio.music) || '', montado: bso,
    ico: bso ? '🔊' : '🔇', tag: simNombre((MAN.audio && MAN.audio.music) || 'BSO'),
  }));
  if (bso) P.push('<div class="simNota" style="transform:translate3d(-196px,-96px,42px)">♪</div><div class="simNota" style="transform:translate3d(-186px,-88px,42px);animation-delay:1.3s">♫</div>');
  const risa = simMarcado(MAN.audio && MAN.audio.sounds && MAN.audio.sounds.laugh);
  P.push(simPropHtml({
    x: -216, y: -58, z: 84, w: 26, h: 26, rot: Math.PI / 2,
    ruta: (MAN.audio && MAN.audio.sounds && MAN.audio.sounds.laugh) || '', montado: risa,
    ico: risa ? '😄' : '🙂', tag: 'risa',
  }));
  /* medallones de los superpoderes (paso PODERES) en la pared derecha */
  (MAN.powers || []).forEach((p, i) => {
    P.push(simPropHtml({
      x: 216, y: -84, z: -84 + i * 34, w: 26, h: 26, rot: Math.PI / 2,
      ruta: p.icon || '', montado: simMarcado(p.icon),
      ico: '✨', tag: p.kind || 'poder',
    }));
  });
  /* póster del mapa (paso MAPA) + trofeo/insignia (paso CORONACIÓN) + normas */
  const arteMapa = (MAN.mapa && MAN.mapa.modo === 'arte') ? (MAN.mapa.arte || 'assets/mapa.webp') : '';
  P.push(simPropHtml({
    x: -216, y: -58, z: -55, w: 96, h: 56, rot: Math.PI / 2,
    ruta: arteMapa, montado: simMarcado(arteMapa), ico: '🗺', tag: 'mapa',
  }));
  P.push(simPropHtml({
    x: 150, y: -74, z: -146, w: 44, h: 44,
    ruta: (MAN.trophy && MAN.trophy.arte) || '', montado: simMarcado(MAN.trophy && MAN.trophy.arte),
    ico: '🏆', tag: simNombre((MAN.trophy && MAN.trophy.arte) || 'trofeo'),
  }));
  P.push(simPropHtml({
    x: 150, y: -44, z: -146, w: 30, h: 30,
    ruta: (MAN.coronacion && MAN.coronacion.insignia) || '', montado: simMarcado(MAN.coronacion && MAN.coronacion.insignia),
    ico: '👑', tag: 'insignia',
  }));
  const normas = 'assets/normas_' + (MAN.id || '') + '.png';
  P.push(simPropHtml({
    x: -140, y: -62, z: -146, w: 76, h: 38, ruta: normas, montado: simMarcado(normas),
    ico: '📜', tag: 'normas',
  }));
  const nEt = (MAN.stages || []).length;
  P.push('<div class="simCartelEtapas" style="width:172px;height:36px;transform:translate(-50%,-50%) translate3d(0,-102px,-146px)" title="camino: ' + simEsc(MAN.estructura || '') + '">' + nEt + ' ETAPAS' + (MAN.camino && MAN.camino.duelo ? ' · A ' + (MAN.camino.duelo.puntos || 11) : '') + '</div>');
  /* dianas de las pruebas (paso PRUEBAS) flotando en el campo del rival */
  const hayDianas = (MAN.stages || []).some((s) => s.kind && s.kind !== 'duelo');
  if (hayDianas) {
    const d = (MAN.pruebas && MAN.pruebas.dianas) || {};
    const dx = Math.max(-90, Math.min(90, (+d.spawnX || 0.85) * 55));
    [(-45), (-68), (-91)].forEach((dz, i) =>
      P.push('<div class="simProp fantasma" style="width:22px;height:22px;transform:translate(-50%,-50%) translate3d(' + dx + 'px,' + (-58 - i * 4) + 'px,' + dz + 'px)" title="diana de prueba (pruebas.dianas)"><span class="simIco">🎯</span></div>'));
  }
  simMundo.innerHTML = P.join('');
  if (simCont) simCont.textContent = hecha + '/' + total + ' montados · ' + nEt + ' etapas';
  simAplicaVista();
}
function simTick() {
  if (!simWin || simWin.hidden) return;
  let f = '';
  try { f = JSON.stringify([MAN, recStore()]); } catch (e) { f = 't' + Date.now(); }
  if (f === simFirma) return;
  simFirma = f;
  simRepinta();
}
setInterval(simTick, 400);
function simCrear() {
  if (simWin) return;
  simWin = document.createElement('div');
  simWin.id = 'simWin';
  simWin.hidden = true;
  simWin.innerHTML = '<div class="simBar" id="simBar">' +
    '<span class="simTitulo">🧊 SIMULADOR · maqueta de la estancia</span>' +
    '<button id="simResetV" type="button" title="re-centrar la vista">⟲ vista</button>' +
    '<button id="simCerrar" type="button" title="cerrar (el botón 🧊 Simulador lo reabre)">✕</button>' +
    '</div>' +
    '<div class="simCuerpo"><div class="simVista" id="simVista"><div class="simMundo" id="simMundo"></div></div>' +
    '<div class="simResize" id="simResize" title="arrastra para redimensionar"></div></div>' +
    '<div class="simPie"><span class="simCont" id="simCont">0/0 montados</span>' +
    '<span class="simAyu">arrastra = orbitar · rueda = zoom · doble clic = re-centrar</span></div>';
  document.body.appendChild(simWin);
  simVista = $('simVista'); simMundo = $('simMundo'); simCont = $('simCont');
  const bar = $('simBar');
  let arr = null;
  bar.addEventListener('pointerdown', (ev) => {
    if (ev.target.tagName === 'BUTTON' || window.matchMedia('(max-width: 640px)').matches) return;
    arr = { x: ev.clientX - simWin.offsetLeft, y: ev.clientY - simWin.offsetTop };
    bar.setPointerCapture(ev.pointerId);
  });
  bar.addEventListener('pointermove', (ev) => {
    if (!arr) return;
    simWin.style.left = Math.max(4, Math.min(window.innerWidth - 80, ev.clientX - arr.x)) + 'px';
    simWin.style.top = Math.max(4, Math.min(window.innerHeight - 50, ev.clientY - arr.y)) + 'px';
  });
  bar.addEventListener('pointerup', () => { arr = null; simGuardaVista(); });
  const rz = $('simResize');
  let red = null;
  rz.addEventListener('pointerdown', (ev) => {
    red = { x: ev.clientX, y: ev.clientY, w: simWin.offsetWidth, h: simWin.offsetHeight };
    rz.setPointerCapture(ev.pointerId);
    ev.preventDefault();
  });
  rz.addEventListener('pointermove', (ev) => {
    if (!red) return;
    simWin.style.width = Math.max(300, red.w + ev.clientX - red.x) + 'px';
    simWin.style.height = Math.max(240, red.h + ev.clientY - red.y) + 'px';
    simAplicaVista();
  });
  rz.addEventListener('pointerup', () => { red = null; simGuardaVista(); });
  let orb = null;
  simVista.addEventListener('pointerdown', (ev) => {
    orb = { x: ev.clientX, y: ev.clientY };
    simVista.classList.add('arrastre');
    simVista.setPointerCapture(ev.pointerId);
  });
  simVista.addEventListener('pointermove', (ev) => {
    if (!orb) return;
    simYaw += (ev.clientX - orb.x) * 0.0056;
    simPitch = Math.max(-0.35, Math.min(1.25, simPitch + (ev.clientY - orb.y) * 0.0042));
    orb = { x: ev.clientX, y: ev.clientY };
    simAplicaVista();
  });
  simVista.addEventListener('pointerup', () => { orb = null; simVista.classList.remove('arrastre'); simGuardaVista(); });
  simVista.addEventListener('wheel', (ev) => {
    ev.preventDefault();
    simZoom = Math.max(0.5, Math.min(2.4, simZoom * (ev.deltaY < 0 ? 1.08 : 0.93)));
    simAplicaVista(); simGuardaVista();
  }, { passive: false });
  simVista.addEventListener('dblclick', () => {
    simYaw = SIM_RESET.yaw; simPitch = SIM_RESET.pitch; simZoom = SIM_RESET.zoom;
    simAplicaVista(); simGuardaVista();
  });
  $('simResetV').onclick = () => {
    simYaw = SIM_RESET.yaw; simPitch = SIM_RESET.pitch; simZoom = SIM_RESET.zoom;
    simAplicaVista(); simGuardaVista();
  };
  $('simCerrar').onclick = () => {
    simWin.hidden = true;
    const b = $('btnSim'); if (b) b.classList.remove('sel');
    simGuardaVista();
  };
  window.addEventListener('resize', simAplicaVista);
}
(function simArranca() {
  const b = $('btnSim');
  if (!b) return;
  b.onclick = () => {
    simCrear();
    if (simWin.hidden) {
      const s = simStore();
      if (s.w && s.x != null) {
        simWin.style.left = s.x + 'px'; simWin.style.top = s.y + 'px';
        simWin.style.width = s.w + 'px'; simWin.style.height = s.h + 'px';
      } else {
        simWin.style.left = Math.max(8, window.innerWidth - 520) + 'px';
        simWin.style.top = '64px';
        simWin.style.width = '500px'; simWin.style.height = '400px';
      }
      if (typeof s.yaw === 'number') { simYaw = s.yaw; simPitch = s.pitch; simZoom = s.zoom; }
      simWin.hidden = false;
      b.classList.add('sel');
      simFirma = null;
      simTick();
    } else {
      simWin.hidden = true;
      b.classList.remove('sel');
      simGuardaVista();
    }
  };
})();
