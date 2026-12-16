#!/usr/bin/env node
/* =====================================================================
 * r194 · FASE 194 · EL RETO DEL DÍA (v3.7.7-DESA1)
 * =====================================================================
 * Arnés del nuevo MODO DE JUEGO diario determinista (CONFIG_DESAFIO en
 * c02 · Rules.formato en c06 · canal desafioMatch + hook del árbitro +
 * página de concha en c12). MÉTODO DE LA CASA: código REAL extraído por
 * llaves y ejecutado sobre mocks (mismo método r147/r148/r149).
 *
 * Escenarios:
 *   A. DETERMINISMO — misma fecha ⇒ mismo plan (rival/formato/situación);
 *      30 días seguidos recorren todo el pool; los campos son válidos.
 *   B. FORMATO DEL ÁRBITRO — Rules REAL: formato null = ITTF byte a
 *      byte; sprint a 5; deuce de 3; rotación del saque por punto;
 *      situación de entrada (0-3) con rotación correcta.
 *   C. RACHA Y PREMIO — método REAL _desafioResultado sobre localStorage
 *      simulado: premio único del día, escalado con racha, techo, racha
 *      encadenada, día perdido la reinicia, recorte del historial.
 *   D. AUTOCURACIÓN — _desafioAplica (formato+marcador+rival) y
 *      _desafioRetira (restauración) + el hook REAL del constructor.
 *   E. i18n — todas las claves des_* existen en es y en.
 *   F. DATO — integridad de CONFIG_DESAFIO (ids únicos, estilos y
 *      presets válidos, premios coherentes).
 *   G. CABLEADO — rejilla/cartela/concha/página/hook/menuClick/resetAll
 *      presentes en las fuentes + los 7 ficheros de arte en disco. */

import { readFileSync, existsSync, statSync } from 'node:fs';

const RAIZ = '/home/z/my-project';
const C00 = readFileSync(RAIZ + '/src/game/core/c00_pre_three.js', 'utf8');
const C02 = readFileSync(RAIZ + '/src/game/core/c02_cfg_escena.js', 'utf8');
const C06 = readFileSync(RAIZ + '/src/game/core/c06_logros_stats_ia_rival.js', 'utf8');
const C12 = readFileSync(RAIZ + '/src/game/core/c12_pingponggame.js', 'utf8');

let ok = 0, fail = 0;
const chk = (c, l) => {
  console.log((c ? '  ✓ ' : '  ✗ FALLO: ') + l);
  ok += c ? 1 : 0; fail += c ? 0 : 1;
};

/* — extracción por llaves (método r149) — */
function extraerMetodo(fuente, nombre) {
  const re = new RegExp('\\n  ' + nombre + '\\(([^)]*)\\)\\s*\\{');
  const m = fuente.match(re);
  if (!m) throw new Error('método no encontrado: ' + nombre);
  const ini = m.index + 1;
  let prof = 0, fin = -1;
  for (let i = fuente.indexOf('{', ini); i < fuente.length; i++) {
    if (fuente[i] === '{') prof++;
    else if (fuente[i] === '}') { prof--; if (prof === 0) { fin = i + 1; break; } }
  }
  return fuente.slice(ini, fin);
}

function extraerLiteral(fuente, marcaIni) {
  /* extrae un literal `{...}` a partir de una marca (p. ej. '\n  es: {') */
  const i = fuente.indexOf(marcaIni);
  if (i < 0) throw new Error('marca no encontrada: ' + marcaIni);
  const ini = fuente.indexOf('{', i);
  let prof = 0, fin = -1;
  for (let j = ini; j < fuente.length; j++) {
    if (fuente[j] === '{') prof++;
    else if (fuente[j] === '}') { prof--; if (prof === 0) { fin = j + 1; break; } }
  }
  return fuente.slice(ini, fin);
}

/* — c02 REAL: datos maestros (bloque DEPS fuera + export fuera + THREE mock) — */
const THREE_MOCK = {
  Quaternion: function () {
    this.setFromAxisAngle = () => this;
    this.multiplyQuaternions = () => this;
    return this;
  },
  Vector3: function () { return this; },
};
const puraC02 = C02
  .replace(/\/\* DEPS-FASE2-INICIO[\s\S]*?DEPS-FASE2-FIN \*\//g, '')
  .replace(/^export /gm, '');
const C2 = new Function('THREE', puraC02 +
  '; return { CONFIG_DESAFIO, OPPONENT_STYLES, CONFIG_TORNEOS, CONFIG_DIFICULTAD, ELO_CPU };')(THREE_MOCK);
const { CONFIG_DESAFIO, OPPONENT_STYLES, CONFIG_TORNEOS, ELO_CPU } = C2;

/* — c00 REAL: tablas es/en por extracción de literales — */
const tablaEs = new Function('return ' + extraerLiteral(C00, '\n  es: {'))();
const tablaEn = new Function('return ' + extraerLiteral(C00, '\n  en: {'))();

/* — c06 REAL: la clase Rules completa (mocks: T, CONFIG_TORNEOS) — */
const T_REAL = (k, vars) => {
  let s = (TLANG === 'en' ? (tablaEn[k] || tablaEs[k]) : (tablaEs[k] || tablaEn[k])) || k;
  if (vars) for (const v of Object.keys(vars)) {
    s = s.replace(new RegExp('\\{' + v + '\\}', 'g'), String(vars[v]));
  }
  return s;
};
let TLANG = 'es';
const newRules = () => {
  const cls = extraerMetodoClass(C06, 'class Rules');
  const F = new Function('T', 'CONFIG_TORNEOS',
    'return ' + cls + ';')(T_REAL, CONFIG_TORNEOS);
  return new F();
};
function extraerMetodoClass(fuente, marca) {
  const i = fuente.indexOf(marca);
  const ini = fuente.indexOf('{', i);
  let prof = 0, fin = -1;
  for (let j = ini; j < fuente.length; j++) {
    if (fuente[j] === '{') prof++;
    else if (fuente[j] === '}') { prof--; if (prof === 0) { fin = j + 1; break; } }
  }
  return fuente.slice(i, fin).replace(/^export /, '');
}

/* — c12 REAL: los métodos del RETO DEL DÍA sobre un juego simulado — */
function juegoMock() {
  const store = new Map();
  const glob = {
    CONFIG_DESAFIO, CONFIG_TORNEOS, OPPONENT_STYLES, ELO_CPU,
    T: T_REAL, __ppLang: 'es',
    localStorage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: (k) => store.delete(k),
    },
    __PP_TELE: { evs: [], ev(n, d) { this.evs.push([n, d]); } },
    window: { setTimeout(fn) { if (fn) fn(); } },
    performance: { now: () => 0 },
    console,
  };
  const nombres = Object.keys(glob);
  const f = (nm) => new Function(...nombres,
    'return function ' + extraerMetodo(C12, nm) + ';')(...nombres.map((k) => glob[k]));
  const self = {
    stats: {
      data: { monedas: 0 },
      xp: 0, saves: 0,
      registrarXP(n) { this.xp += n; },
      save() { this.saves++; },
    },
    audio: { played: [], announce(m) { this.played.push(m); } },
    rules: { formato: null, bestOf: 3, scorePlayer: 0, scoreAi: 0,
      totalPoints: 0, oppName: null, message: '' },
    haptic() {},
    disposed: false,
    paddleHand: 0,
    _desafioArma: null,
    desafioMatch: null,
  };
  for (const nm of ['_desafioDiaKey', '_desafioEstado', '_desafioGuarda',
    '_desafioPlan', '_desafioHechoHoy', '_desafioPremio', '_desafioAplica',
    '_desafioRetira', '_desafioResultado']) self[nm] = f(nm);
  self._store = store;
  return self;
}

const planDe = (j, dia) => j._desafioPlan(dia);
const DIA = (n) => {
  const d = new Date(Date.now() + n * 86400000);
  return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) +
    '-' + ('0' + d.getDate()).slice(-2);
};

console.log('— A · DETERMINISMO del plan del día (c12 REAL)');
{
  const j = juegoMock();
  const p1 = planDe(j, '2026-12-03');
  const p2 = planDe(j, '2026-12-03');
  chk(JSON.stringify(p1) === JSON.stringify(p2), 'A1 · misma fecha ⇒ mismo plan exacto');
  chk(p1.rival && p1.formato && p1.situacion && p1.dia === '2026-12-03',
    'A2 · el plan trae rival + formato + situación + día');
  chk(CONFIG_DESAFIO.formatos.includes(p1.formato) &&
      CONFIG_DESAFIO.rivales.includes(p1.rival) &&
      CONFIG_DESAFIO.situaciones.includes(p1.situacion),
    'A3 · las tres piezas salen de los POOL de CONFIG_DESAFIO');
  const fmts = new Set(), rivs = new Set(), sits = new Set();
  for (let n = 0; n < 60; n++) {
    const p = planDe(j, DIA(n));
    fmts.add(p.formato.id); rivs.add(p.rival.id); sits.add(p.situacion.id);
  }
  chk(fmts.size >= 5, `A4 · 60 días recorren los formatos (${fmts.size}/6)`);
  chk(rivs.size >= 6, `A5 · 60 días recorren los rivales (${rivs.size}/12)`);
  chk(sits.size >= 3, `A6 · 60 días recorren las situaciones (${sits.size}/4)`);
  const pEs = planDe(juegoMock(), '2026-12-03');
  chk(JSON.stringify(pEs) === JSON.stringify(p1),
    'A7 · dos partidas distintas el MISMO día ⇒ el MISMO duelo (igual para todo el mundo)');
}

console.log('— B · FORMATO DEL ÁRBITRO (c06 Rules REAL)');
{
  const r = newRules();
  chk(r.formato === null && CONFIG_TORNEOS.partido.puntosGanar === 11,
    'B1 · el árbitro nace con formato null (ITTF de fábrica)');
  // null ⇒ byte a byte: transición a over solo con 11 y +2
  r.mode = 'match'; r.bestOf = 1;
  r.scorePlayer = 10; r.scoreAi = 9; r.state = 'point'; r.stateTimer = 0;
  let ints = r.update(10);
  chk(r.state !== 'over', 'B2 · ITTF: 10-9 NO acaba');
  r.scorePlayer = 11; r.scoreAi = 9; r.state = 'point'; r.stateTimer = 0;
  ints = r.update(10);
  chk(r.state === 'over' && ints.some((i) => i.type === 'game-over'),
    'B3 · ITTF: 11-9 (ventaja 2) SÍ acaba');
}
{
  const r = newRules();
  r.mode = 'match'; r.bestOf = 1;
  r.formato = { puntosGanar: 5, ventajaMinima: 2, igualaEn: 10, saqueCada: 2,
    saqueIguala: 1, pausaPuntoS: 2.2, pausaSupervivenciaS: 1.7,
    bestOfLibre: 3, bestOfFabrica: 1, serieFactor: 2 };
  r.scorePlayer = 4; r.scoreAi = 2; r.state = 'point'; r.stateTimer = 0;
  r.update(10);
  chk(r.state !== 'over', 'B4 · sprint a 5: 4-2 NO acaba');
  r.scorePlayer = 5; r.scoreAi = 2; r.state = 'point'; r.stateTimer = 0;
  r.update(10);
  chk(r.state === 'over', 'B5 · sprint a 5: 5-2 SÍ acaba');
}
{
  const r = newRules();
  r.mode = 'match'; r.bestOf = 1;
  r.formato = { puntosGanar: 11, ventajaMinima: 3, igualaEn: 10, saqueCada: 2,
    saqueIguala: 1, pausaPuntoS: 2.2, pausaSupervivenciaS: 1.7,
    bestOfLibre: 3, bestOfFabrica: 1, serieFactor: 2 };
  r.scorePlayer = 11; r.scoreAi = 9; r.state = 'point'; r.stateTimer = 0;
  r.update(10);
  chk(r.state !== 'over', 'B6 · deuce de 3: 11-9 NO acaba');
  r.scorePlayer = 11; r.scoreAi = 8; r.state = 'point'; r.stateTimer = 0;
  r.update(10);
  chk(r.state === 'over', 'B7 · deuce de 3: 11-8 SÍ acaba');
}
{
  const r = newRules();
  r.firstServer = 'player'; r.gameOpener = 'player'; r.scorePlayer = 0; r.scoreAi = 0;
  r.formato = { puntosGanar: 11, ventajaMinima: 2, igualaEn: 10, saqueCada: 1,
    saqueIguala: 1, pausaPuntoS: 2.2, pausaSupervivenciaS: 1.7,
    bestOfLibre: 3, bestOfFabrica: 1, serieFactor: 2 };
  const rot = [r.computeNextServer()];
  r.totalPoints = 1; rot.push(r.computeNextServer());
  r.totalPoints = 2; rot.push(r.computeNextServer());
  r.totalPoints = 3; rot.push(r.computeNextServer());
  chk(JSON.stringify(rot) === JSON.stringify(['player', 'ai', 'player', 'ai']),
    'B8 · saqueCada 1 (turno único): el saque rota CADA punto');
  r.formato = null; r.totalPoints = 2;
  chk(r.computeNextServer() === 'ai',
    'B9 · formato null, saqueCada 2: 2 puntos ⇒ saca el otro (ITTF intacto)');
}
{
  // SITUACIÓN DE ENTRADA: el plan 0-3 deja la rotación correcta
  const j = juegoMock();
  const plan = planDe(j, '2026-12-19');
  plan.situacion = CONFIG_DESAFIO.situaciones.find((s) => s.ini === 3);
  j._desafioAplica(plan);
  const r = newRules();
  Object.assign(r, j.rules);
  r.firstServer = 'player'; r.gameOpener = 'player';
  r.totalPoints = 3;
  // con saqueCada 2 y 3 puntos jugados: floor(3/2)%2=1 ⇒ saca el otro
  chk(r.computeNextServer() === 'ai',
    'B10 · situación 0-3: la rotación del saque arranca en el punto 3 (no se reinicia)');
}

console.log('— C · RACHA Y PREMIO (c12 REAL sobre storage simulado)');
{
  const j = juegoMock();
  const R = CONFIG_DESAFIO.recompensa;
  chk(j._desafioPremio(1).mon === R.base &&
      j._desafioPremio(2).mon === R.base + R.porRacha &&
      j._desafioPremio(9).mon === R.techo &&
      j._desafioPremio(100).mon === R.techo,
    'C1 · premio: base, +porRacha, techo saturado');
  const dia = planDe(j, DIA(0));
  j.desafioMatch = { dia: dia.dia, nombre: 'TEST', estilo: 'allround',
    preset: 'medium', k: 1 };
  j._desafioResultado(true);
  chk(j._store.has('pp_desafio_v1'), 'C2 · la victoria persiste pp_desafio_v1');
  const st1 = j._desafioEstado();
  chk(st1.racha === 1 && st1.total === 1 && st1.hist[dia.dia],
    'C3 · primera victoria: racha 1, total 1, día marcado');
  chk(j.stats.data.monedas === R.base && j.stats.xp === R.xp && j.stats.saves >= 1,
    `C4 · paga ${R.base} monedas + ${R.xp} XP y guarda`);
  chk(j.desafioMatch === null && j.rules.formato === null && j.rules.oppName === null,
    'C5 · el resultado RETIRA el desafío (canales limpios)');
  // segunda victoria del MISMO día: SIN premio doble
  j.desafioMatch = { dia: dia.dia, nombre: 'TEST', estilo: 'allround',
    preset: 'medium', k: 1 };
  j._desafioResultado(true);
  const st2 = j._desafioEstado();
  chk(j.stats.data.monedas === R.base && st2.total === 1 && st2.racha === 1,
    'C6 · repetir el día NO paga dos veces (guardia pp_desafio_v1)');
  // derrota: no marca, no paga
  const j2 = juegoMock();
  j2.desafioMatch = { dia: DIA(0), nombre: 'TEST', estilo: 'allround',
    preset: 'medium', k: 1 };
  j2._desafioResultado(false);
  const st3 = j2._desafioEstado();
  chk(st3.racha === 0 && st3.total === 0 && !st3.hist[DIA(0)] &&
      j2.stats.data.monedas === 0,
    'C7 · derrota: el día queda ABIERTO y no se paga');
}
{
  // racha encadenada (ayer hecho) y salto de día (reinicia)
  const j = juegoMock();
  const ayer = DIA(-1);
  j.desafioMatch = { dia: ayer, nombre: 'T', preset: 'medium', k: 1, estilo: 'allround' };
  j._desafioResultado(true);
  const hoy = DIA(0);
  j.desafioMatch = { dia: hoy, nombre: 'T', preset: 'medium', k: 1, estilo: 'allround' };
  j._desafioResultado(true);
  const st = j._desafioEstado();
  chk(st.racha === 2 && st.mejor === 2,
    'C8 · ayer+hoy ⇒ racha 2 encadenada (mejor también)');
  chk(j.stats.data.monedas === CONFIG_DESAFIO.recompensa.base +
      (CONFIG_DESAFIO.recompensa.base + CONFIG_DESAFIO.recompensa.porRacha),
    'C9 · el premio del 2.º día escala (+porRacha) sobre el total del monedero');
  // día 4 (salto el 3): racha reinicia a 1
  const dia4 = DIA(2);
  j.desafioMatch = { dia: dia4, nombre: 'T', preset: 'medium', k: 1, estilo: 'allround' };
  j._desafioResultado(true);
  const st4 = j._desafioEstado();
  chk(st4.racha === 1 && st4.total === 3 && st4.mejor === 2,
    'C10 · un día sin jugar REINICIA la racha (mejor se conserva)');
}
{
  // recorte del historial (40 días)
  const j = juegoMock();
  for (let n = -50; n <= 0; n++) {
    const d = DIA(n);
    j.desafioMatch = { dia: d, nombre: 'T', preset: 'easy', k: 1, estilo: 'allround' };
    j._desafioResultado(true);
    j._store.set('pp_desafio_v1_ult', ''); // no-op
    // simular días consecutivos forzando ult: el bucle usa DIA(n) seguidos
  }
  const st = j._desafioEstado();
  chk(Object.keys(st.hist).length <= 40,
    `C11 · el historial se recorta (${Object.keys(st.hist).length} ≤ 40 claves)`);
}

console.log('— D · AUTOCURACIÓN (aplica/retira + hook del constructor)');
{
  const j = juegoMock();
  const plan = planDe(j, '2026-12-03');
  plan.situacion = CONFIG_DESAFIO.situaciones.find((s) => s.ini === 2);
  j._desafioArma = plan;
  j._desafioAplica(j._desafioArma);   // el hook llama AQUÍ con arma viva
  j._desafioArma = null;
  chk(j.rules.formato && j.rules.formato.puntosGanar === plan.formato.puntos &&
      j.rules.formato.ventajaMinima === plan.formato.ventaja,
    'D1 · aplicar el plan llena rules.formato (puntos/ventaja del día)');
  chk(j.rules.bestOf === 1, 'D2 · el reto es SIEMPRE un juego único (bestOf 1)');
  chk(j.rules.scoreAi === 2 && j.rules.totalPoints === 2,
    'D3 · situación 0-2: marcador de entrada + rotación coherente');
  chk(j.desafioMatch && j.desafioMatch.preset === plan.rival.preset &&
      j.desafioMatch.k === plan.rival.k,
    'D4 · canal desafioMatch (preset/k) armado para applyAISkill');
  chk(j.rules.oppName === plan.rival.nombre,
    'D5 · el cartel del árbitro muestra al rival del día');
  j._desafioRetira();
  chk(j.desafioMatch === null && j.rules.formato === null && j.rules.oppName === null,
    'D6 · retiro: formato/canal/nombre a null (el siguiente partido es normal)');
  // el hook REAL del constructor contiene la autocuración (los 15 caminos)
  const hook = extraerMetodo(C12, '_hallMusicaPartidoAplicar'); // sólo para sanity
  chk(C12.includes('if (this._desafioArma) {') &&
      C12.includes('this._desafioAplica(this._desafioArma);') &&
      C12.includes('else if (this.desafioMatch) {') &&
      C12.indexOf('this._desafioRetira();', C12.indexOf('rules.onMatchStart')) > 0 &&
      C12.indexOf('this._desafioRetira();', C12.indexOf('rules.onMatchStart')) <
        C12.indexOf('this.ball = {', C12.indexOf('rules.onMatchStart')),
    'D7 · el hook REAL del árbitro arma/retira el reto en TODOS los startMatch');
}

console.log('— E · i18n (c00 REAL)');
{
  const claves = ['des_lbl', 'des_sub', 'des_jugar', 'des_hecho_hoy', 'des_hecho_sub',
    'des_racha', 'des_mejor', 'des_total', 'des_rival', 'des_formato', 'des_situacion',
    'des_f_clasico', 'des_fd_clasico', 'des_f_sprint', 'des_fd_sprint',
    'des_f_maraton', 'des_fd_maraton', 'des_f_deuce3', 'des_fd_deuce3',
    'des_f_turno1', 'des_fd_turno1', 'des_f_muerte', 'des_fd_muerte',
    'des_s_limpio', 'des_sd_limpio', 'des_s_guante', 'des_sd_guante',
    'des_s_remontada', 'des_sd_remontada', 'des_s_abismo', 'des_sd_abismo',
    'des_premio', 'des_premio_racha', 'des_win_msg', 'des_lose_msg',
    'des_only_local', 'des_cal_titulo',
    'des_d0', 'des_d1', 'des_d2', 'des_d3', 'des_d4', 'des_d5', 'des_d6'];
  const faltaEs = claves.filter((k) => !tablaEs[k]);
  const faltaEn = claves.filter((k) => !tablaEn[k]);
  chk(faltaEs.length === 0, `E1 · es: las ${claves.length} claves des_* existen` +
    (faltaEs.length ? ' — faltan: ' + faltaEs : ''));
  chk(faltaEn.length === 0, `E2 · en: las ${claves.length} claves des_* existen` +
    (faltaEn.length ? ' — faltan: ' + faltaEn : ''));
  chk(claves.every((k) => tablaEs[k] && tablaEs[k].length > 0),
    'E3 · ninguna clave es vacía en es');
}

console.log('— F · DATO (CONFIG_DESAFIO íntegro)');
{
  const fids = CONFIG_DESAFIO.formatos.map((f) => f.id);
  const rids = CONFIG_DESAFIO.rivales.map((r) => r.id);
  chk(new Set(fids).size === fids.length, 'F1 · formatos con id único');
  chk(new Set(rids).size === rids.length, 'F2 · rivales con id único');
  const estilos = new Set(OPPONENT_STYLES.map((s) => s.id));
  chk(CONFIG_DESAFIO.rivales.every((r) => estilos.has(r.estilo)),
    'F3 · todos los estilos existen en OPPONENT_STYLES');
  chk(CONFIG_DESAFIO.rivales.every((r) =>
    ['easy', 'medium', 'hard'].includes(r.preset) &&
    r.k >= 0.7 && r.k <= 1.3),
    'F4 · presets válidos y k dentro del rango legal de escala');
  chk(CONFIG_DESAFIO.formatos.every((f) =>
    f.puntos >= 2 && f.ventaja >= 1 && f.ventaja <= f.puntos &&
    f.saqueCada >= 1 && f.iguala >= 0),
    'F5 · formatos con reglas coherentes (igualaEn alto = deuce imposible, válido)');
  chk(CONFIG_DESAFIO.situaciones.every((s) => s.ini >= 0 && s.ini <= 5),
    'F6 · situaciones dentro del margen 0-5');
  const R = CONFIG_DESAFIO.recompensa;
  chk(R.techo >= R.base && R.porRacha >= 0 && R.xp > 0,
    'F7 · premios coherentes (techo ≥ base, XP > 0)');
  chk(CONFIG_DESAFIO.seleccion.saltoRival >= 0 &&
      CONFIG_DESAFIO.seleccion.saltoFormato >= 0 &&
      CONFIG_DESAFIO.seleccion.saltoSituacion >= 0,
    'F8 · saltos de selección definidos');
}

console.log('— G · CABLEADO (fuentes + arte en disco)');
{
  chk(C02.includes('export const CONFIG_DESAFIO'), 'G1 · c02 exporta CONFIG_DESAFIO');
  chk(C02.includes("desafio: { src: 'assets/externos/icono_desafio.png'") &&
      C02.includes("{ id: 'page:desafio', icono: 'desafio'") &&
      C02.includes("img: 'Jugar/btn_desafio'") &&
      C02.includes("'page:desafio': 'Jugar/desafio.png'"),
    'G2 · c02: icono + tarjeta de rejilla + botón de cartela + recurso');
  chk(C02.includes("desafio: ['C']") &&
      C02.includes("desafio: { tituloKey: 'des_lbl'"),
    'G3 · c02: lados + concha de la página desafio');
  chk(C06.includes('this.formato = null;') &&
      C06.includes('const F2 = this.formato || CONFIG_TORNEOS.partido;') &&
      C06.includes('const F = this.formato || CONFIG_TORNEOS.partido;'),
    'G4 · c06: el formato del día vive en update + computeNextServer');
  chk(C12.includes("case 'desafio': {") &&
      C12.includes("arg === 'desafio' ||") &&
      C12.includes("if (this.menuPage === 'desafio') {") &&
      C12.includes('drawMenuDesafio(rects) {') &&
      C12.includes('this._desafioResultado(it.winner') &&
      C12.includes("'pp_desafio_v1'"),
    'G5 · c12: menuClick + whitelist + dispatch + painter + game-over + reset');
  const artes = [
    'public/assets/externos/icono_desafio.png',
    'public/assets/ui/UI_Default/Jugar/btn_desafio.png',
    'public/assets/ui/UI_Default/Jugar/btn_desafio_on.png',
    'public/assets/ui/UI_Default/Jugar/btn_desafio_en.png',
    'public/assets/ui/UI_Default/Jugar/btn_desafio_on_en.png',
    'public/assets/ui/UI_Default/Jugar/desafio.png',
    'public/assets/ui/UI_Default/Jugar/desafio_en.png',
  ];
  const falta = artes.filter((p) => !existsSync(RAIZ + '/' + p) ||
    statSync(RAIZ + '/' + p).size === 0);
  chk(falta.length === 0, 'G6 · los 7 ficheros de arte existen y no están vacíos' +
    (falta.length ? ' — faltan: ' + falta : ''));
  // gemelas _en idénticas (convención r161)
  const h = (p) => readFileSync(RAIZ + '/' + p).length;
  chk(h('public/assets/ui/UI_Default/Jugar/btn_desafio.png') ===
      h('public/assets/ui/UI_Default/Jugar/btn_desafio_en.png') &&
      h('public/assets/ui/UI_Default/Jugar/desafio.png') ===
      h('public/assets/ui/UI_Default/Jugar/desafio_en.png'),
    'G7 · gemelas _en idénticas (arte sin texto horneado)');
}

console.log(`\nRESULTADO: ${ok} OK · ${fail} FALLOS (test_desafio_fase194 · RETO DEL DÍA)`);
process.exit(fail ? 1 : 0);
