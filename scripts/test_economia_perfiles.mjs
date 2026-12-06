#!/usr/bin/env node
/* r241 · ECON1 + PERFILES · TESTS DE ECONOMÍA (node, sin navegador).
 * Ejecuta la FUENTE REAL (GameStats de c06 + tablas de c02) sobre un
 * localStorage de stub y verifica la POLÍTICA completa:
 *   · topes por modo (*TopeDia en MONEDAS_ACCION, resueltos por
 *     ECONOMIA_MODOS — data-driven, el mismo camino que la UI),
 *   · el tope GLOBAL del día (ECONOMIA.topeDia) con recorte parcial,
 *   · la rueda del día (diaEco se recrea al cambiar la fecha),
 *   · los PUNTOS ÚNICOS de cobro (unlock/recordMatch/premio/cobra),
 *   · los LOGROS AUTOMÁTICOS de las victorias (primera/racha3/gigante,
 *     +50 cada uno vía unlock→cobra) contados en las expectativas,
 *   · el estado del panel ecoHoy() (filas, cnt saneado, tope del modo).
 * Cero aleatoriedad: todo determinista. */
import { MONEDAS_ACCION, ECONOMIA, ECONOMIA_MODOS } from '../src/game/core/c02_cfg_escena.js';

// ── stub de localStorage ANTES de importar c06 (el constructor lee/escribe)
const __LS = new Map();
globalThis.localStorage = {
  getItem: (k) => (__LS.has(k) ? __LS.get(k) : null),
  setItem: (k, v) => { __LS.set(k, String(v)); },
  removeItem: (k) => { __LS.delete(k); },
  key: (i) => (Array.from(__LS.keys())[i] ?? null),
  get length() { return __LS.size; },
  clear() { __LS.clear(); },
};

const { GameStats } = await import('../src/game/core/c06_logros_stats_ia_rival.js');

let ok = 0, fallos = 0;
const CHECK = (nombre, cond) => {
  if (cond) { ok++; console.log('  ✓ ' + nombre); }
  else { fallos++; console.log('  ✗ FALLO: ' + nombre); }
};
const nuevo = () => { __LS.clear(); return new GameStats(); };

console.log('1 · TABLAS DE POLÍTICA (c02, fuente viva)');
CHECK('iaTopeDia = 12', MONEDAS_ACCION.iaTopeDia === 12);
CHECK('p2pTopeDia = 10', MONEDAS_ACCION.p2pTopeDia === 10);
CHECK('survOleadasDia = 60', MONEDAS_ACCION.survOleadasDia === 60);
CHECK('champEtapasDia = 8', MONEDAS_ACCION.champEtapasDia === 8);
CHECK('champTituloDia = 1', MONEDAS_ACCION.champTituloDia === 1);
CHECK('carreraEtapasDia = 3', MONEDAS_ACCION.carreraEtapasDia === 3);
CHECK('trainMetasDia = 5', MONEDAS_ACCION.trainMetasDia === 5);
CHECK('retoTopeDia = 1', MONEDAS_ACCION.retoTopeDia === 1);
CHECK('tope global = 400', ECONOMIA.topeDia === 400);
const tiles = new Set(ECONOMIA_MODOS.map((f) => f.tile));
CHECK('los tiles del hub cubiertos por ECONOMIA_MODOS',
  ['start', 'survgo', 'traingo', 'tut:go', 'page:desafio', 'carrera:abre', 'mjnorm', 'mjduel']
    .every((t) => tiles.has(t)));
CHECK('todas las filas llevan acc y ek', ECONOMIA_MODOS.every((f) => f.acc && f.ek));

console.log('2 · TOPE DEL MODO IA (12 partidos/día, sin logros: derrotas)');
{
  const s = nuevo();
  for (let i = 0; i < 12; i++) s.recordMatch(false, 'medium', { modo: 'ia', oppElo: 1000 });
  CHECK('12 derrotas pagan 12×8 = 96', (s.data.monedas | 0) === 96);
  s.recordMatch(false, 'medium', { modo: 'ia', oppElo: 1000 });
  CHECK('la 13.ª derrota NO paga (modo agotado)', (s.data.monedas | 0) === 96);
  const eco = s.ecoHoy();
  const fIa = eco.filas.find((f) => f.acc === 'ia');
  CHECK('ecoHoy: ia cnt saneado 12/12 con tope', fIa && fIa.cnt === 12 && fIa.cap === 12 && fIa.tope);
}

console.log('3 · VICTORIAS HARD: logros automáticos + topes combinados');
{
  const s = nuevo();
  // victoria 1 dispara primera (+50) y gigante si hard (+50); la 3.ª, racha3 (+50)
  for (let i = 0; i < 3; i++) s.recordMatch(true, 'hard', { modo: 'ia', oppElo: 1000 });
  CHECK('3 victorias hard = 3×30 + 3 logros×50 = 240',
    (s.data.monedas | 0) === 240);
  for (let i = 3; i < 12; i++) s.recordMatch(true, 'hard', { modo: 'ia', oppElo: 1000 });
  // 360 + 150 = 510 > 400 → el tope GLOBAL recorta el día a 400 exactos
  CHECK('12 victorias hard topan con el global: 400 exactos',
    (s.data.monedas | 0) === 400 && s.ecoHoy().globalTope);
}

console.log('4 · TOPE GLOBAL con recorte PARCIAL y bloqueo (cobros directos)');
{
  const s = nuevo();
  s.cobra('ia', 360, 0, 12);   // día a 360 con la cuota de partidos agotada
  const r1 = s.unlock('test_logro_x');   // logro +50: sólo caben 40
  CHECK('el logro NUEVO se desbloquea aunque el cobro se recorte', r1 === true);
  CHECK('cabe parcialmente: 360+40 = 400', (s.data.monedas | 0) === 400);
  CHECK('globalTope=true al llegar a 400', s.ecoHoy().globalTope === true);
  const r2 = s.unlock('test_logro_y');
  CHECK('un logro SIGUE desbloqueándose con el día agotado', r2 === true);
  CHECK('el monedero no pasa de 400 hoy', (s.data.monedas | 0) === 400);
  const c = s.cobra('ia', 30, 40, 1);
  CHECK('cobra() paga 0 y marca tope con el día agotado', c.mon === 0 && c.tope === true);
  CHECK('el XP no se recorta aunque el cobro sí', c.xp === 40);
}

console.log('5 · P2P con su cuota de 10 duelos/día');
{
  const s = nuevo();
  for (let i = 0; i < 10; i++) s.recordMatch(true, 'medium', { modo: 'p2p', oppElo: 1000 });
  CHECK('10 duelos p2p = 10×40 + primera(50) → el global recorta a 400',
    (s.data.monedas | 0) === 400);
  s.recordMatch(true, 'medium', { modo: 'p2p', oppElo: 1000 });
  CHECK('el 11.º duelo paga 0 (global agotado)', (s.data.monedas | 0) === 400);
  const fP2p = s.ecoHoy().filas.find((f) => f.acc === 'p2p');
  CHECK('ecoHoy: p2p cnt 10/10 con tope', fP2p && fP2p.cnt === 10 && fP2p.tope);
}

console.log('6 · PREMIOS no-match (el bug de premio() muerto, ahora vivo)');
{
  const s = nuevo();
  const rS = s.premio('surv', { oleadas: 12 });
  CHECK('surv 12 oleadas pagan 24', rS.mon === 24 && (s.data.monedas | 0) === 24);
  const rC = s.premio('carrera', { nueva: true });
  CHECK('carrera etapa NUEVA paga 60', rC.mon === 60);
  const rC2 = s.premio('carrera', { nueva: false });
  CHECK('carrera etapa REPETIDA paga 10', rC2.mon === 10);
  const rC3 = s.premio('carrera', { nueva: true });
  CHECK('la 3.ª etapa del día paga 60', rC3.mon === 60);
  const rC4 = s.premio('carrera', { nueva: true });
  CHECK('la 4.ª etapa NO paga (carreraEtapasDia=3) y marca tope',
    rC4.mon === 0 && rC4.tope === true);
}
{
  const s = nuevo();
  const rT = s.premio('champ', { titulo: true });
  CHECK('coronación paga 300', rT.mon === 300);
  const rT2 = s.premio('champ', { titulo: true });
  CHECK('la 2.ª coronación del día NO paga (champTituloDia=1)', rT2.mon === 0);
  const rE = s.premio('champ', {});
  CHECK('premio de etapa de campeonato paga 40', rE.mon === 40 && (s.data.monedas | 0) === 340);
}
{
  const s = nuevo();
  for (let i = 0; i < 5; i++) s.premio('train', { meta: true });
  CHECK('5 metas de entrenamiento pagan 5×20 = 100', (s.data.monedas | 0) === 100);
  const rM6 = s.premio('train', { meta: true });
  CHECK('la 6.ª meta NO paga (trainMetasDia=5)', rM6.mon === 0 && rM6.tope);
  const rU = s.premio('tut');
  CHECK('tutorial completado paga 50 (cuota propia del flag)', rU.mon === 50);
}

console.log('7 · RUEDA DEL DÍA (cambio de fecha local)');
{
  const s = nuevo();
  s.premio('tut');   // +50 hoy
  const guardado = JSON.parse(localStorage.getItem('ppxr_stats_v1'));
  guardado.diaEco.dia = '2000-01-01';   // dia VIEJO: la rueda debe girar
  localStorage.setItem('ppxr_stats_v1', JSON.stringify(guardado));
  const s2 = new GameStats();
  const r = s2.premio('train', { meta: true });
  CHECK('con fecha vieja el contador se reinicia y paga', r.mon === 20);
  CHECK('el dia nuevo queda registrado', s2.data.diaEco.dia !== '2000-01-01');
}

console.log('8 · MIGRACIÓN tolerante (stats viejas sin diaEco)');
{
  __LS.clear();
  localStorage.setItem('ppxr_stats_v1', JSON.stringify({
    won: 3, lost: 1, monedas: 125,   // datos de la era r85 sin diaEco
  }));
  const s = new GameStats();
  CHECK('las monedas legadas se conservan (125)', (s.data.monedas | 0) === 125);
  const eco = s.ecoHoy();
  CHECK('ecoHoy nace limpio (total 0, no globalTope)',
    eco.total === 0 && eco.globalTope === false);
  // la 1.ª victoria dispara TAMBIÉN el logro «primera» (+50): 125+50+25 = 200
  s.recordMatch(true, 'medium', { modo: 'ia', oppElo: 1000 });
  CHECK('1.ª victoria tras migrar = logro primera (50) + partido (25) = 200',
    (s.data.monedas | 0) === 200);
}

console.log('9 · XP no se recorta (progresión, no moneda)');
{
  const s = nuevo();
  for (let i = 0; i < 12; i++) s.recordMatch(true, 'hard', { modo: 'ia', oppElo: 1000 });
  const xpA = s.data.xp | 0;
  s.recordMatch(true, 'hard', { modo: 'ia', oppElo: 1000 });
  CHECK('la 13.ª partida agotada SIGUE dando XP', (s.data.xp | 0) > xpA);
}

console.log('\nRESULTADO: ' + ok + ' OK · ' + fallos + ' FALLOS' +
  (fallos ? ' — ECONOMÍA EN ROJO' : ' (test_economia_perfiles · política r241)'));
process.exit(fallos ? 1 : 0);
