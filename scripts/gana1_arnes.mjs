#!/usr/bin/env node
/* GANA1 · fase 336 · ARNÉS FUNCIONAL de la economía del tope.
 *
 * Extrae del monolito VIVO (public/game.html) las piezas reales:
 *   MONEDAS_ACCION · ECONOMIA · ECONOMIA_MODOS · DESBLOQUEADORES_GANANCIAS
 *   · class GameStats (completa) · _gananciaAplica (método del Game)
 * y corre los escenarios del encargo con un localStorage de mentira:
 *   1. topeActivo() base = 400 (ECONOMIA.topeDia).
 *   2. Día lleno: cobra() recorta al tope y luego paga 0 en todos los modos.
 *   3. Compra PERMANENTE (+200): tope 600 — cobra vuelve a pagar hasta 600.
 *   4. Compra POTENCIADOR 7 días (+300): tope 900 — paga hasta 900.
 *   5. CADUCIDAD: fin = ayer → tope vuelve a 600, el boost se purga y las
 *      monedas ya ganadas NO se tocan.
 *   6. Rueda del día: diaEco se reinicia y purga caducados.
 *   7. ecoHoy() expone tope/base/extra/globalTope correctos.
 *   8. _gananciaAplica: permanente 1 vez, boost que se EXTIENDE (no apila).
 */
import { readFileSync } from 'node:fs';

const GAME = '/tmp/cpp_fix/public/game.html';
const txt = readFileSync(GAME, 'utf-8');

// ── extractor por llaves (patrón de la casa, extrae_c01.py) ──────────
function bloqueDesde(marcador, cierre = '}\n') {
  const i = txt.indexOf(marcador);
  if (i < 0) throw new Error('no encuentro: ' + marcador);
  let prof = 0, visto = false;
  for (let j = i; j < txt.length; j++) {
    const ch = txt[j];
    if (ch === '{') { prof++; visto = true; }
    else if (ch === '}') {
      prof--;
      if (visto && prof === 0) {
        let fin = j + 1;
        if (txt[fin] === ';') fin++;
        return txt.slice(i, fin);
      }
    }
  }
  throw new Error('sin cierre: ' + marcador);
}
function constLiteral(nombre) {
  const i = txt.indexOf('const ' + nombre + ' = ');
  if (i < 0) throw new Error('no encuentro const ' + nombre);
  const j = txt.indexOf(';', i);
  // el ; de la declaración puede caer DENTRO (strings): buscar fin real por llaves
  let prof = 0, visto = false, fin = -1;
  for (let k = i; k < txt.length; k++) {
    const ch = txt[k];
    if (ch === '{' || ch === '[') { prof++; visto = true; }
    else if (ch === '}' || ch === ']') {
      prof--;
      if (visto && prof === 0) { fin = k + 1; break; }
    }
  }
  if (fin < 0) throw new Error('sin cierre const ' + nombre);
  if (txt[fin] === ';') fin++;
  return txt.slice(i, fin);
}

const piezas = [
  constLiteral('MONEDAS_ACCION'),
  constLiteral('ECONOMIA'),
  constLiteral('ECONOMIA_MODOS'),
  constLiteral('DESBLOQUEADORES_GANANCIAS'),
  bloqueDesde('class GameStats'),
];

// _gananciaAplica del Game (función suelta para invocar con .call)
function extraeMetodo(nombre) {
  const marc = new RegExp('\\n  ' + nombre + '\\(def\\) \\{');
  const m = marc.exec(txt);
  if (!m) throw new Error('no encuentro método ' + nombre);
  const i = m.index + 1;
  let prof = 0, visto = false;
  for (let j = i; j < txt.length; j++) {
    const ch = txt[j];
    if (ch === '{') { prof++; visto = true; }
    else if (ch === '}') {
      prof--;
      if (visto && prof === 0) return txt.slice(i, j + 1);
    }
  }
  throw new Error('sin cierre método ' + nombre);
}
const GAN_APLICA = extraeMetodo('_gananciaAplica');

// ── entorno de mentira ───────────────────────────────────────────────
const LS = new Map();
globalThis.localStorage = {
  getItem: (k) => (LS.has(k) ? LS.get(k) : null),
  setItem: (k, v) => LS.set(k, String(v)),
  removeItem: (k) => LS.delete(k),
};
globalThis.CONFIG_DIFICULTAD = { elo: { inicial: 1050 } };
globalThis.XP_ACCION = { partidoV: 40, partidoD: 12 };
globalThis.window = undefined;   // cobra() guarda typeof window

const codigo = piezas.join('\n\n') +
  '\n\n' + GAN_APLICA + '\n\nglobalThis.__piezas = { MONEDAS_ACCION, ECONOMIA, ECONOMIA_MODOS, DESBLOQUEADORES_GANANCIAS, GameStats, _gananciaAplica: _gananciaAplica };\n';

// _gananciaAplica es un método — lo reconstituimos como función con nombre
const codigoFinal = codigo.replace('_gananciaAplica(def) {', 'function _gananciaAplica(def) {');
const mod = await import('data:text/javascript;base64,' +
  Buffer.from(codigoFinal).toString('base64'));
const { GameStats, _gananciaAplica } = globalThis.__piezas;

// ── arnés de aserciones ──────────────────────────────────────────────
let ok = 0, mal = 0;
function chk(cond, m) {
  if (cond) { ok++; console.log('  ✓ ' + m); }
  else { mal++; console.log('  ✗ FALLO: ' + m); }
}
const fecha = (offD) => {
  const d = new Date();
  d.setDate(d.getDate() + (offD || 0));
  const p2 = (v) => (v < 10 ? '0' : '') + v;
  return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
};

console.log('GANA1 · arnés funcional del tope (piezas REALES del monolito)');
const s = new GameStats();

// 1 · base
chk(s.topeActivo() === 400, '1 topeActivo() base = 400 (hay ' + s.topeActivo() + ')');

// 2 · día lleno paga 0 — se llena por 'logro' (50, sin tope de modo: su
// auto-tope es la lista finita) para cruzar el tope GLOBAL honestamente
let r = s.cobra('logro', 50, 0, 0);
let gir = 1;
while (s.data.diaEco.total < 400 && gir < 40) { s.cobra('logro', 50, 0, 0); gir++; }
chk(s.data.diaEco.total === 400, '2 el día llega exactamente a 400 (hay ' + s.data.diaEco.total + ')');
r = s.cobra('ia', 25, 0, 1);
chk(r.mon === 0 && r.tope === true, '2b cobra() con día lleno paga 0 y avisa tope (mon=' + r.mon + ')');
r = s.cobra('surv', 2, 0, 10);
chk(r.mon === 0, '2c otro modo (surv) también paga 0 con el día lleno');
const monedasAntes = s.data.monedas | 0;
chk(monedasAntes === 400, '2d el monedero cobró exactamente 400 (hay ' + monedasAntes + ')');

// 3 · permanente +200 → 600
s.data.desbloqueos.perm.push('gan_perma');
chk(s.topeActivo() === 600, '3 permanente comprado → topeActivo() = 600 (hay ' + s.topeActivo() + ')');
r = s.cobra('logro', 50, 0, 0);
chk(r.mon === 50, '3b cobra() vuelve a pagar tras la compra (mon=' + r.mon + ')');
gir = 0;
while (s.data.diaEco.total < 600 && gir < 40) { s.cobra('logro', 50, 0, 0); gir++; }
chk(s.data.diaEco.total === 600, '3c el día alcanza el nuevo techo 600 (hay ' + s.data.diaEco.total + ')');
chk((s.cobra('logro', 50, 0, 0)).mon === 0, '3d y de nuevo paga 0 en el techo 600');

// 4 · potenciador +300 → 900
s.data.desbloqueos.boosts.push({ id: 'gan_pot7', fin: fecha(7) });
chk(s.topeActivo() === 900, '4 potenciador vigente → topeActivo() = 900 (hay ' + s.topeActivo() + ')');
r = s.cobra('p2p', 40, 0, 1);
chk(r.mon === 40, '4b cobra() paga en el hueco nuevo (mon=' + r.mon + ')');

// 7 · ecoHoy refleja
const eco = s.ecoHoy();
chk(eco.tope === 900 && eco.base === 400 && eco.extra === 500,
  '7 ecoHoy(): tope=' + eco.tope + ' base=' + eco.base + ' extra=' + eco.extra);
chk(eco.globalTope === ((s.data.diaEco.total | 0) >= 900),
  '7b globalTope consistente con el total del día');

// 5 · caducidad: fin = ayer
s.data.desbloqueos.boosts[0].fin = fecha(-1);
chk(s.topeActivo() === 600, '5 boost caducado → topeActivo() = 600 (hay ' + s.topeActivo() + ')');
chk(s.data.desbloqueos.boosts.length === 0, '5b la purga dentro de topeActivo() limpió el boost');
const monPre = s.data.monedas | 0;
chk(monPre === 640, '5c monedas ya ganadas intactas: 400+50+150+40=640 pagado real (hay ' + monPre + ')');

// 8 · _gananciaAplica real: permanente 1 vez + boost que se extiende
const juego = { stats: s };
_gananciaAplica.call(juego, { tipo: 'permanente', id: 'gan_perma', dias: 0 });
chk(s.data.desbloqueos.perm.filter((x) => x === 'gan_perma').length === 1,
  '8 permanente no se duplica en _gananciaAplica');
s.data.desbloqueos.boosts = [{ id: 'gan_pot7', fin: fecha(3) }];
_gananciaAplica.call(juego, { tipo: 'temporal', id: 'gan_pot7', dias: 7 });
chk(s.data.desbloqueos.boosts.length === 1,
  '8b re-comprar el potenciador EXTIENDE (1 sola entrada, hay ' + s.data.desbloqueos.boosts.length + ')');
chk(s.data.desbloqueos.boosts[0].fin === fecha(7),
  '8c la fecha fin extendida es HOY+7 (hay ' + s.data.desbloqueos.boosts[0].fin + ')');

// 6 · rueda del día purga
s.data.desbloqueos.boosts.push({ id: 'gan_pot7', fin: fecha(-2) });   // caducado extra
s.data.diaEco.dia = fecha(-1);   // día viejo → la próxima cobra rueda
r = s.cobra('ia', 25, 0, 1);
chk(r.mon === 25, '6 nueva rueda del día vuelve a pagar (mon=' + r.mon + ')');
chk(s.data.diaEco.dia === fecha(0) && s.data.diaEco.total === 25,
  '6b diaEco reiniciado (total=' + s.data.diaEco.total + ')');
chk(s.data.desbloqueos.boosts.length === 1 &&
    s.data.desbloqueos.boosts[0].fin === fecha(7),
  '6c la rueda diaria purgó SOLO el caducado — el vigente (fin +7) queda (boosts=' + s.data.desbloqueos.boosts.length + ')');

// 9 · desglose en ecoHoy tras la rueda: perm +200 y boost vigente +300
chk(s.ecoHoy().extra === 500 && s.ecoHoy().tope === 900,
  '9 tras la rueda: extra=500 (perm 200 + boost 300) y tope=900 en ecoHoy (hay extra=' + s.ecoHoy().extra + ' tope=' + s.ecoHoy().tope + ')');

console.log('\\nGANA1 · RESULTADO: ' + ok + ' OK · ' + mal + ' FALLO');
process.exit(mal ? 1 : 0);
