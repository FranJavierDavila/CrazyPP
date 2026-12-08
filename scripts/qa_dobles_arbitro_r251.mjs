/* FASE 251 · QA del ÁRBITRO ITTF DE DOBLES (Rules) — banco Node.
 * Verifica: slots + alternancia entre compañeros (ITTF 2.8.1) + rueda de
 * saque A1→B1→A2→B2 + saque diagonal (ITTF 2.6.2) + regresión 1v1. */
process.env.CPP_RAIZ = process.env.CPP_RAIZ || '/home/z/my-project/CrazyPP';

/* patrón del arnés r130: el monolito comparte ámbito — en Node, stubs */
globalThis.T = (k, _v) => k;
globalThis.VERSION = '3.11.34-R258';
globalThis.window = globalThis.window || globalThis;
globalThis.localStorage = globalThis.localStorage || {
  _m: new Map(),
  getItem(k) { return this._m.has(k) ? this._m.get(k) : null; },
  setItem(k, v) { this._m.set(k, String(v)); },
  removeItem(k) { this._m.delete(k); },
  clear() { this._m.clear(); },
};
globalThis.Image = globalThis.Image || class {
  constructor() { this.style = {}; }
  setAttribute() { /* */ } addEventListener() { /* */ } removeEventListener() { /* */ }
};
globalThis.addEventListener = globalThis.addEventListener || (() => { /* */ });
globalThis.removeEventListener = globalThis.removeEventListener || (() => { /* */ });

const { Rules } = await import('/home/z/my-project/CrazyPP/src/game/core/c06_logros_stats_ia_rival.js');

let ok = 0, fails = 0;
const chk = (c, l) => { console.log((c ? '  ✓ ' : '  ✗ FALLO: ') + l); c ? ok++ : fails++; };

/* ------------------------------------------------------------------ */
const r = new Rules();

// 0 · REGRESIÓN 1v1: sin setDobles, el árbitro es el de siempre
chk(r.dbSlots === null, '1v1 · dbSlots nulo de fábrica');
r.state = 'rally';
r.beginServeRally('player');
chk(r.registerPaddleHit('player').length === 1, '1v1 · doble golpe sigue siendo falta');
r2_reset(r);

function r2_reset(rr) {
  rr.state = 'serve'; rr.scorePlayer = 0; rr.scoreAi = 0; rr.totalPoints = 0;
  rr.rallySeq = 0; rr._appliedRally = -1; rr.lastHitter = null; rr.lastSlot = null;
  rr.rallyHits = 0; rr.serveOwnPending = false; rr.mustBounceOpp = false;
  rr.validBounce = false; rr.netTouched = false; rr.isServeBall = false;
  rr.gameOpener = 'player'; rr.firstServer = 'player';
}

// 1 · RUEDA DE SAQUE A1→B1→A2→B2 (abre el jugador)
r.setDobles({ opener: 'player', names: { player: 'YO', mate: 'PAR', ai: 'IA1', ai2: 'IA2' } });
chk(r.dbSlots && r.dbSlots.srvOrder[0] === 'player', 'dobles · rueda arranca en A1');
r.totalPoints = 0; chk(r.computeNextServer() === 'player' && r.nextServerSlot === 'player', 'rueda · punto 0 = A1 (jugador)');
r.totalPoints = 2; chk(r.computeNextServer() === 'ai' && r.nextServerSlot === 'ai', 'rueda · punto 2 = B1 (IA 1)');
r.totalPoints = 4; chk(r.computeNextServer() === 'player' && r.nextServerSlot === 'mate', 'rueda · punto 4 = A2 (compañero)');
r.totalPoints = 6; chk(r.computeNextServer() === 'ai' && r.nextServerSlot === 'ai2', 'rueda · punto 6 = B2 (IA 2)');
r.totalPoints = 8; chk(r.computeNextServer() === 'player' && r.nextServerSlot === 'player', 'rueda · punto 8 = vuelve A1');

// 2 · ALTERNANCIA ITTF 2.8.1: el mismo SLOT dos veces PARA SU EQUIPO =
//     falta (aunque el rival haya golpeado en medio: A1→B1→A1 es falta)
const simulaBotesSaque = (rr, xPropio, xReceptor) => {
  // vuelo completo del saque: bote propio (derecho) + bote en el receptor
  rr.handleEvents([{ type: 'table', side: rr.lastHitter,
    pos: { x: xPropio, y: 0.76, z: rr.lastHitter === 'player' ? -2.2 : 2.2 } }]);
  rr.handleEvents([{ type: 'table', side: rr.lastHitter === 'player' ? 'ai' : 'player',
    pos: { x: xReceptor, y: 0.76, z: rr.lastHitter === 'player' ? 2.2 : -2.2 } }]);
};

r2_reset(r);
r.setDobles({ opener: 'player', names: { player: 'YO', mate: 'PAR', ai: 'IA1', ai2: 'IA2' } });
r.state = 'rally';
r.beginServeRally('player', 'player');          // A1 saca
simulaBotesSaque(r, 0.4, -0.4);                 // saque diagonal correcto
r.registerPaddleHit('ai', true, 'ai');          // B1 devuelve (remoto: sin volea)
let ints = r.registerPaddleHit('player', true, 'player');   // A1 repite → FALTA ITTF
chk(ints.length === 1 && ints[0].winner === 'ai', 'ITTF 2.8.1 · A1 dos veces (con B1 en medio) → falta');

// 2b · alternancia LEGAL: A1 → B1 → A2 → B2 → A2 → B1 → A1 todo legal
r2_reset(r);
r.setDobles({ opener: 'player', names: { player: 'YO', mate: 'PAR', ai: 'IA1', ai2: 'IA2' } });
r.state = 'rally';
r.beginServeRally('player', 'player');
simulaBotesSaque(r, 0.4, -0.4);
const seqLegal = [
  ['ai', 'ai'], ['player', 'mate'], ['ai', 'ai2'],
  ['player', 'player'], ['ai', 'ai'], ['player', 'mate'],
];
let legalOk = true;
for (const [wq, sq] of seqLegal) {
  if (r.registerPaddleHit(wq, true, sq).length) { legalOk = false; break; }
}
chk(legalOk, 'alternancia legal · 6 golpes alternando compañeros → sin faltas');

// 2c · A2 dos veces para su equipo (B en medio) → falta
r2_reset(r);
r.setDobles({ opener: 'player', names: { player: 'YO', mate: 'PAR', ai: 'IA1', ai2: 'IA2' } });
r.state = 'rally';
r.beginServeRally('player', 'player');
simulaBotesSaque(r, 0.4, -0.4);
r.registerPaddleHit('ai', true, 'ai');
r.registerPaddleHit('player', true, 'mate');
r.registerPaddleHit('ai', true, 'ai2');
ints = r.registerPaddleHit('player', true, 'mate');   // A2 repite → falta
chk(ints.length === 1 && ints[0].winner === 'ai', 'alternancia · A2 dos veces → falta');

// 3 · EQUIPO: los golpes de 'mate' puntúan al equipo 'player'
r2_reset(r);
r.setDobles({ opener: 'player', names: { player: 'YO', mate: 'PAR', ai: 'IA1', ai2: 'IA2' } });
r.state = 'rally';
r.beginServeRally('ai', 'ai');
r.registerPaddleHit('player', false, 'player');
r.registerPaddleHit('ai', false, 'ai2');
const preP = r.scorePlayer;
ints = r.applyPoint('player', 'noret_opp');   // punto del EQUIPO jugador (por A2)
chk(r.scorePlayer === preP + 1, 'equipos · el punto de A2 suma al equipo jugador');

// 4 · SAQUE DIAGONAL (ITTF 2.6.2): bote propio fuera del campo derecho = falta
r2_reset(r);
r.setDobles({ opener: 'player', names: { player: 'YO', mate: 'PAR', ai: 'IA1', ai2: 'IA2' } });
r.state = 'rally';
r.beginServeRally('player', 'player');
r.totalPoints = 0;
ints = r.handleEvents([{ type: 'table', side: 'player', pos: { x: -0.4, y: 0.76, z: -2.2 } }]);
chk(ints.length === 1 && ints[0].cause === 'srvdiag', 'diagonal · 1er bote en campo IZQUIERDO del sacador → falta');
r2_reset(r);
r.setDobles({ opener: 'player', names: { player: 'YO', mate: 'PAR', ai: 'IA1', ai2: 'IA2' } });
r.state = 'rally';
r.beginServeRally('player', 'player');
chk(r.handleEvents([{ type: 'table', side: 'player', pos: { x: 0.4, y: 0.76, z: -2.2 } }]).length === 0, 'diagonal · 1er bote en campo DERECHO (x>0) → correcto');
chk(r.handleEvents([{ type: 'table', side: 'ai', pos: { x: -0.4, y: 0.76, z: 2.2 } }]).length === 0, 'diagonal · 2º bote en el derecho del RECEPTOR (x<0) → rally vivo');

// 5 · NOMBRES por slot
chk(r.nombreSlot('player') === 'YO', 'nombres · slot player');
chk(r.nombreSlot('mate') === 'PAR', 'nombres · slot mate');

// 6 · APAGADO: setDobles(null) restaura el árbitro clásico
r.setDobles(null);
chk(r.dbSlots === null && r.lastSlot === null, 'apagado · sin dobles');
r2_reset(r);
r.state = 'rally';
r.beginServeRally('player');
ints = r.registerPaddleHit('ai', true, 'ai2');   // remoto: sin juicio de volea
chk(ints.length === 0, 'apagado · el slot ai2 NO activa alternancia (1v1 intacto)');

console.log(`\nRESULTADO: ${ok} OK · ${fails} FALLOS`);
process.exit(fails ? 1 : 0);
