#!/usr/bin/env node
/* CRAZY PING PONG · v3.7.2-NETAAA · fase 189 · ARNÉS DEL NETCODE NUEVO
 * Dos NetLink REALES (c09) + Rules REALES (c06) + PPNET real (c09b) con los
 * métodos REALES de c12 — el patrón r130 (test_r130_multipartida.mjs), con
 * el pegote del juego actualizado a la arquitectura NETAAA:
 *   · el INVITADO lleva _isGuest=true (blindaje T1: ninguna transición
 *     autónoma) y el ANFITRIÓN bombea _needResync → _sendResync(false)
 *     (el mismo pegote que c12 corre en el Quest desde esta fase).
 *
 * Escenarios (VERIFICACIÓN FINAL OBLIGATORIA de la spec NETAAA):
 *   1 · sideFromHost: tabla pura de perspectiva (una sola fuente de verdad)
 *   2 · SAQUE INICIAL DEL HOST (mstart): firstServer/gameOpener/server
 *       espejados por el helper único — startMatch ya NO deja 'player' en
 *       el invitado
 *   3 · PUNTO GANADO/PERDIDO con el invitado BLOQUEADO: nadie transiciona
 *       solo; el anfitrión dicta por resync con secuencia monótona; bola
 *       CONGELADA en el punto y DESCONGELADA al saque (T5)
 *   4 · CAMBIO DE SAQUE cada 2 puntos: rota en el anfitrión y llega al
 *       invitado por resync (sv) — jamás por temporizador local
 *   5 · TRANSICIÓN A LA 2.ª RONDA (set 2 · gameNo++): ITTF abre el otro en
 *       ambos extremos, serie espejada, árbitro del invitado desde blanco
 *   6 · SECUENCIA MONÓTONA _stateSeq: resync viejo/duplicado RECHAZADO,
 *       fresh aplicado (jamás regresa el estado del invitado)
 *   7 · REVANCHA tras 'over': mstart nuevo resetea ambos (gameNo 1, sacador
 *       por fs, bola viva); el 'over' es estable (sin auto-reinicio)
 *   8 · HITSEQ: HIT atrasado descartado (reordenación) · el agujero del
 *       HELD cerrado (reenvío tras el saque nuevo jamás resucita) · HIT
 *       nuevo descongela y hace visible (T3)
 *   9 · JITTERBUF: extrapolación capada a 60 ms con amortiguación y
 *       congelación después (T4)
 *  10 · MITAD DE MESA: el árbitro local sólo reclama en su mitad; el vuelo
 *       del saque sigue determinista en ambos (T5)
 *  11 · TÚNEL: _enterTunnel capoa la pose a 30 Hz; con el búfer SCTP > 16 KiB
 *       la pose/snapshot rutinaria se descarta y lo CRÍTICO (_pend) sale (T4)
 *  12 · JUEGO LOCAL INTACTO: sin _netGuard el árbitro es el de siempre
 * Uso: node --no-warnings scripts/test_netaaa_fase189.mjs
 */
globalThis.window = globalThis;
globalThis.document = {
  hidden: false, visibilityState: 'visible',
  addEventListener: () => {}, removeEventListener: () => {},
  getElementById: () => null, createElement: () => ({}),
};
try { globalThis.navigator = { userAgent: 'node-netaaa' }; } catch (e) { /* getter */ }
globalThis.localStorage = {
  _d: {},
  getItem(k) { return this._d[k] ?? null; },
  setItem(k, v) { this._d[k] = String(v); },
  clear() { this._d = {}; },
  removeItem(k) { delete this._d[k]; },
};
globalThis.removeEventListener = globalThis.removeEventListener || (() => { /* */ });
globalThis.requestAnimationFrame = globalThis.requestAnimationFrame ||
  ((fn) => setTimeout(() => fn(Date.now()), 16));
globalThis.Image = globalThis.Image || class {                       // c11:1122 (champloader)
  constructor() { this.style = {}; }
  setAttribute() { /* */ } addEventListener() { /* */ } removeEventListener() { /* */ }
};
globalThis.addEventListener = globalThis.addEventListener || (() => { /* */ });   // c12 telemetría
// c06 (Rules) no importa T: en el juego ensamblado todo comparte ámbito
// único. Stub neutro para Node (las aserciones son estados/números).
globalThis.T = (k, _v) => k;
globalThis.VERSION = '3.7.2-NETAAA';

// REST2 · rutas RELATIVAS al repo (el arnés vivo en clones: sin rutas
// absolutas de una máquina concreta — mismo patrón que test_rest_fisica.mjs)
import { fileURLToPath } from 'node:url';
const { NetLink } = await import(fileURLToPath(new URL('../src/game/core/c09_red_netlink.js', import.meta.url)));
const { Rules, GameStats } = await import(fileURLToPath(new URL('../src/game/core/c06_logros_stats_ia_rival.js', import.meta.url)));
const { PPNET } = await import(fileURLToPath(new URL('../src/game/core/c09b_red_nucleo.js', import.meta.url)));
const { PingPongGame } = await import(fileURLToPath(new URL('../src/game/core/c12_pingponggame.js', import.meta.url)));
const { CONFIG_TORNEOS } = await import(fileURLToPath(new URL('../src/game/core/c02_cfg_escena.js', import.meta.url)));
const THREE = await import('three');
const V3 = THREE.Vector3;
const CZ = NetLink.TABLE_CZ;   // -1.6 (centro de mesa — DIMS.tableCenterZ)
const PAUSA = CONFIG_TORNEOS.partido.pausaPuntoS;

let ok = 0, fails = 0;
const chk = (c, l) => {
  console.log((c ? '  ✓ ' : '  ✗ FALLO: ') + l);
  if (c) ok++; else fails++;
};
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------- juego falso: el pegote NETAAA de c12 (fase 189) ------------ */
function fakeGame(role, net) {
  const g = Object.assign(Object.create(PingPongGame.prototype), {
    role, net,
    mode: 'match', pendingMode: 'match', doblesActivo: false, inHall: false,
    menuOpen: false, tossed: false, _mjMode: 'match',
    _netStart: null, _netStartWhenReady: false, _netResyncT: null,
    mstarts: 0, revanchas: 0,
    rules: new Rules(),
    ball: { pos: new V3(0, 1.0, CZ + 1.4), vel: new V3(), spin: new V3(), frozen: false },
    ballMesh: { visible: false },
    camera: { position: new V3(0, 1.6, CZ + 2.2), quaternion: { x: 0, y: 0, z: 0, w: 1 } },
    grips: [0, 1].map(() => ({ position: new V3(0, 1.0, CZ + 1.4), quaternion: { x: 0, y: 0, z: 0, w: 1 } })),
    paddleHand: 0, handOf: ['left', 'right'],
    paddleMounts: [{ quaternion: { x: 0, y: 0, z: 0, w: 1 } }, { quaternion: { x: 0, y: 0, z: 0, w: 1 } }],
    controllerPaddles: [{ active: false }, { active: false }],
    renderer: { xr: { isPresenting: false } },
    audio: new Proxy({}, { get: () => () => {} }),
    _dlOn: () => false,
    stats: new GameStats(),
    difficulty: 'medium',
    resetToss() { g.tossed = false; },
    exitHall() { g.inHall = false; },
    closeMenu() { g.menuOpen = false; },
    onNetMatchStart(m) {
      g.mstarts = (g.mstarts || 0) + 1;
      return PingPongGame.prototype.onNetMatchStart.call(g, m);
    },
    processIntents(list) { for (const it of list) g._intent(it); },
    /* _intent · espejo EXACTO del glue NETAAA de processIntents (c12 fase 189):
     * point → claim + CONGELA (T5) · serve → DESHIELA + HELD (T5)
     * game-over → DESHIELA (T5) · serve+gameEnd → lastGame del anfitrión */
    _intent(it) {
      if (it.type === 'point') {
        net.onLocalPointIntent(it);
        if (net.online && net.v2 === 'ok' && g.ball) g.ball.frozen = true;
      } else if (it.type === 'retry-serve') {
        net.onLocalRetryIntent(it);
      } else if (it.type === 'serve') {
        if (net.v2 === 'ok') {
          net.setServeHeld(it.server === 'player');
          g.ballMesh.visible = it.server === 'player';
          if (g.ball) g.ball.frozen = false;
          if (it.gameEnd && net.resetLibro) net.resetLibro();
          if (it.gameEnd && net.online && net.role === 'host') {
            net.lastGame = { w: it.gameEnd.winner, p: it.gameEnd.p, q: it.gameEnd.q };
          }
        }
      } else if (it.type === 'game-over') {
        g.revanchas = (g.revanchas || 0) + 1;
        if (g.ball) g.ball.frozen = false;
      }
    },
    /* tick · el bloque de reglas REAL de c12 (guardia 'over' online incluida)
     * + el BOMBEO NETAAA: el anfitrión que transicionó empuja su verdad */
    tick(dt) {
      const r = g.rules;
      if (!(net.online && r.state === 'over')) {
        for (const it of r.update(dt)) g._intent(it);
      }
      if (net.online && net.v2 === 'ok' && r._needResync) {
        r._needResync = false;
        try { net._sendResync(false); } catch { /* */ }
      }
      if (g._netStart && (!net.online || net.v2 !== 'ok')) { g._netStart = null; }
      if (g._netStart && net.online && net.v2 === 'ok') {
        const leftMs = g._netStart.startAt - net.hostNowMs();
        if (leftMs <= 0) { g._netStart = null; }
      }
    },
  });
  return g;
}

/* ---------- init v2 (réplica de startV2 SIN RTCPeerConnection) --------- */
function preparar(net, game, role) {
  net.game = game; net.role = role;
  net.v2 = 'pending'; net.online = true; net.status = 'online';
  net._pc = null; net._fast = null; net._rel = null;
  net._fastOpen = false; net._relOpen = false;
  net._seq = (Math.random() * 0xffff) | 0;
  net._ackP = 0; net._ackBits = 0; net._ackInit = false;
  net._echoTime = 0; net._echoAt = 0;
  net._pend = []; net._evId = 1; net._fastIn = [];
  net._seenEv = new Map(); net._recvRing = []; net._recvHist = [];
  net._lastPoseAt = 0; net._gaps = 0; net._recvs = 0;
  net._poseAcc = 0; net._snapAcc = 0; net._poseHz = PPNET.VP.POSE_HZ;
  net._tunT = 0; net._tunSalud = 0; net._qosAcc = 0;
  net._txBuf = new ArrayBuffer(PPNET.VP.MAX_PKT);
  net._lossLowT = 0; net._degraded = false;
  net._lastFastAt = 0; net._iceRestarts = 0; net._lastIceTry = 0;
  net._helloDone = false; net._helloTO = null; net._iceQ = [];
  net._tunnel = false; net._v2T0 = performance.now();
  net._buildWarn = false; net.buildPeer = ''; net._verTele = false;
  net._anchors = 0; net._readyMe = false; net._readyOpp = false;
  net._mstart = null; net._mstartAt = 0;
  net._clock = new PPNET.NetClock(role === 'host');
  net._jb = new PPNET.JitterBuf();
  net._ball = new PPNET.BallAuth();
  net._sync = new PPNET.MatchSync(role);
  net._val = new PPNET.Validator();
  net._stats = new PPNET.NetStats(role);
  net._visOff = null; net._visOffMs = 0;
  net._pausedSelf = false; net._pausedRemote = false; net._pausedAt = 0;
  net._lastRelAt = 0; net._claimFallback = null; net._lastHitSent = 0;
  // v3.7.2-NETAAA · EXACTO a startV2 (fase 189): secuencias monótonas a
  // cero + guardia y PERSPECTIVA del árbitro
  net._stateSeq = 0; net._lastStateSeq = 0;
  net._hitSeq = 0; net._lastRecvHitSeq = 0;
  game.rules._netGuard = true;
  game.rules._isGuest = (role === 'guest');   // T1 · startV2 real lo fija así
  PPNET.VP.BUILD = '3.7.2-NETAAA';
}

/* ---------- bus: entrega cruzada con latencia (patrón r130) ------------ */
function cablear(par, latMs = 18) {
  const { H, G } = par;
  const reenvia2 = (destino, data, esFast) => {
    if (par.muerto) return;
    if (esFast && Math.random() < (par.lossFast || 0)) return;
    const clon = (typeof data === 'string') ? data : data.slice(0).buffer;
    const vueltas = (esFast && Math.random() < (par.dupFast || 0)) ? 2 : 1;
    for (let i = 0; i < vueltas; i++) {
      const d = latMs + (esFast ? Math.random() * (par.jitterFast || 0) : 0);
      setTimeout(() => {
        if (typeof clon === 'string') destino.onData(JSON.parse(clon));
        else destino._onFast(clon);
      }, d);
    }
  };
  const dc = (receptor, esFast) => ({
    label: esFast ? 'fast' : 'rel', readyState: 'open', bufferedAmount: 0,
    binaryType: 'arraybuffer',
    send(data) { reenvia2(receptor, data, esFast); },
  });
  H._fast = dc(G, true); H._rel = dc(G, false); H._fastOpen = H._relOpen = true;
  G._fast = dc(H, true); G._rel = dc(H, false); G._fastOpen = G._relOpen = true;
  H.conn = { open: true, send: (msg) => setTimeout(() => G.onData(msg), latMs) };
  G.conn = { open: true, send: (msg) => setTimeout(() => H.onData(msg), latMs) };
  H.online = true; G.online = true;
}

function crearPar(latMs = 18) {
  const H = new NetLink(null), G = new NetLink(null);
  const Hg = fakeGame('host', H), Gg = fakeGame('guest', G);
  preparar(H, Hg, 'host'); preparar(G, Gg, 'guest');
  const par = { H, G, Hg, Gg, muerto: false, busA: {}, busD: {} };
  cablear(par, latMs);
  return par;
}

async function avanzar(seg, { H, G, Hg, Gg } = {}) {
  const paso = 0.016;
  const fin = performance.now() + seg * 1000;
  while (performance.now() < fin) {
    await dormir(paso * 1000);
    Hg.tick(paso); Gg.tick(paso);
    moverBolas(H, G, paso);
    H.frame(paso); G.frame(paso);
  }
}
function moverBolas(H, G, paso) {
  for (const X of [H, G]) {
    if (!X._ball || !X.online) continue;
    const b = X.game.ball;
    if (X._ball.state === 'own' || X._ball.state === 'ghost') {
      b.pos.x += b.vel.x * paso; b.pos.y += b.vel.y * paso; b.pos.z += b.vel.z * paso;
      b.vel.y -= 2.5 * paso;
      if (b.pos.y < 0.76) { b.pos.y = 0.76; b.vel.y = Math.abs(b.vel.y) * 0.7; }
    }
    X.watchOwnCross(b);
    X.observeGhost(b);
  }
}
const sacador = (X) => X._ball.mine;
/** bote reglamentario en la mitad de `Yg` (sin pos: el vuelo del saque es
 *  determinista en ambos árbitros — el gate de mitad NO aplica, como en c05
 *  los eventos REALES llevan pos y el gate T5 los filtra) */
function bote(par, Yg) {
  for (const X2 of [par.H, par.G]) {
    const side = (X2.game === Yg) ? 'player' : 'ai';
    const intents = X2.game.rules.handleEvents([{ type: 'table', side }]);
    X2.game.processIntents(intents);
  }
}
/** rallye de protocolo (patrón r130): saque → devoluciones → doble bote →
 *  el árbitro REAL de cada extremo canta el punto; claims cruzan */
async function jugarRallye(par, devoluciones) {
  const { H, G, Hg, Gg } = par;
  const Xg = sacador(H) ? Hg : Gg;
  const Xn = Xg.net;
  const hacia = Xg === Hg ? -1 : 1;
  const b = Xg.ball;
  b.pos.set(0, 1.0, CZ + hacia * 1.4);
  b.vel.set(0.2 * hacia, 2.2, hacia * 3.2);
  Xg.grips[Xg.paddleHand].position.copy(b.pos);
  await avanzar(0.05, par);
  Xn.netLocalToss();
  await avanzar(0.30, par);
  Xg.rules.beginServeRally(Xg.rules.server);
  Xn.netLocalHit(true);
  await avanzar(0.12, par);
  bote(par, Xg);
  let ultimo = Xg;
  for (let i = 0; i < devoluciones; i++) {
    await avanzar(0.45, par);
    const Yg = ultimo === Hg ? Gg : Hg;
    bote(par, Yg);
    if (Yg.rules.state !== 'rally') break;
    Yg.processIntents(Yg.rules.registerPaddleHit('player', false));
    Yg.grips[Yg.paddleHand].position.copy(Yg.ball.pos);
    await avanzar(0.06, par);
    const haciaY = Yg === Hg ? -1 : 1;
    Yg.ball.vel.set(-0.15 * haciaY, 1.8, haciaY * 3.0);
    Yg.net.netLocalHit(false);
    ultimo = Yg;
  }
  await avanzar(0.35, par);
  bote(par, ultimo === Hg ? Gg : Hg);
  await avanzar(0.20, par);
  bote(par, ultimo === Hg ? Gg : Hg);
  await avanzar(0.6, par);
  for (let i = 0; i < 200 && (Hg.rules.state !== 'serve' || Gg.rules.state !== 'serve'); i++) {
    await avanzar(0.1, par);
  }
  return ultimo;
}

console.log('== NETAAA fase 189 · dos NetLink reales + Rules reales + pegote c12 NETAAA ==');

/* ---------- 1 · sideFromHost (tabla pura) ------------------------------ */
console.log('— 1 · sideFromHost: perspectiva única (helper puro)');
{
  chk(NetLink.sideFromHost('host', false) === 'player' &&
      NetLink.sideFromHost('player', false) === 'player' &&
      NetLink.sideFromHost('guest', false) === 'ai' &&
      NetLink.sideFromHost('ai', false) === 'ai',
    'anfitrión: host/player → player · guest/ai → ai');
  chk(NetLink.sideFromHost('host', true) === 'ai' &&
      NetLink.sideFromHost('player', true) === 'ai' &&
      NetLink.sideFromHost('guest', true) === 'player' &&
      NetLink.sideFromHost('ai', true) === 'player',
    'invitado: host/player → ai (el rival) · guest/ai → player (yo)');
}

/* ---------- 2+3+4 · arranque, punto bloqueado y rotación --------------- */
console.log('— 2 · SAQUE INICIAL DEL HOST (mstart · perspectiva única)');
{
  const par = crearPar();
  const { H, G, Hg, Gg } = par;
  globalThis.__PAR = par;
  H._v2ChannelsUp(); G._v2ChannelsUp();
  await avanzar(1.5, par);
  chk(H.v2 === 'ok' && G.v2 === 'ok', `handshake v2 (H ${H.v2} · G ${G.v2})`);
  chk(Hg.mstarts === 1 && Gg.mstarts === 1, `mstart único (H ${Hg.mstarts} · G ${Gg.mstarts})`);
  chk(Hg.rules.firstServer === 'player' && Gg.rules.firstServer === 'ai',
    `firstServer espejo (H «${Hg.rules.firstServer}» · G «${Gg.rules.firstServer}»)`);
  chk(Gg.rules.gameOpener === 'ai' && Gg.rules.server === 'ai' && Gg.rules.gameNo === 1,
    `invitado: gameOpener/server «${Gg.rules.gameOpener}» anclados ANTES del resetGame (gameNo ${Gg.rules.gameNo})`);
  chk(Hg.rules.server === 'player' && Gg.rules.server === 'ai',
    'sacador espejo — startMatch ya NO deja firstServer=player en el invitado');
  chk(Gg.rules._isGuest === true && Hg.rules._isGuest === false,
    'perspectiva del árbitro: invitado BLOQUEADO (_isGuest) · anfitrión libre');

  console.log('— 3 · PUNTO GANADO/PERDIDO con el invitado BLOQUEADO (T1+T5)');
  // punto directo del anfitrión (aplicado con autoridad local en ambos):
  // cada punto manual avanza rallySeq (como beginServeRally real)
  Hg.rules.rallySeq++; Gg.rules.rallySeq = Hg.rules.rallySeq;
  Hg.rules.applyPoint('player', 'noret_opp');
  Gg.rules.forcePoint('ai', 'noret_opp', Hg.rules.rallySeq);   // espejo en el invitado
  Hg.processIntents([{ type: 'point', winner: 'player', cause: 'noret_opp', rallyHits: 3 }]);
  Gg.processIntents([{ type: 'point', winner: 'ai', cause: 'noret_opp', rallyHits: 3 }]);
  chk(Hg.rules.state === 'point' && Gg.rules.state === 'point', 'ambos en «point»');
  chk(Gg.ball.frozen === true && Hg.ball.frozen === true,
    'bola CONGELADA al cantarse el punto (T5 · nada sigue botando en el vuelo del claim)');
  await avanzar(Math.max(0.2, PAUSA - 0.5), par);
  chk(Gg.rules.state === 'point' && Hg.rules.state === 'point',
    `a ${Math.max(0.2, PAUSA - 0.5).toFixed(1)} s de pausa NADIE transicionó (invitado bloqueado · anfitrión en su pausa)`);
  await avanzar(0.8, par);
  chk(Hg.rules.state === 'serve', `el ANFITRIÓN transicionó al saque (H «${Hg.rules.state}»)`);
  chk(Hg.rules._needResync === false && H._stateSeq >= 1,
    `el anfitrión EMPUJÓ su verdad (_stateSeq ${H._stateSeq} · resync rutina, no disputa · disputas=${H._stats.disputes})`);
  chk(Gg.rules.state === 'serve',
    `el invitado siguió POR RESYNC (G «${Gg.rules.state}» — jamás por temporizador local)`);
  chk(Gg.rules.scorePlayer === 0 && Gg.rules.scoreAi === 1,
    `marcador espejado en el invitado (G ${Gg.rules.scorePlayer}-${Gg.rules.scoreAi})`);
  chk(Gg.ball.frozen === false, 'bola DESCONGELADA por el resync del saque (T5)');
  chk(Gg.rules.serveOwnPending === false && Gg.rules.mustBounceOpp === false &&
      Gg.rules.validBounce === false,
    'banderas de bote del invitado a cero: el rallye nuevo se juzga desde blanco');

  console.log('— 4 · CAMBIO DE SAQUE cada 2 puntos (rota el anfitrión, llega por resync)');
  const svTras1 = Hg.rules.server;
  chk(Gg.rules.server === (svTras1 === 'player' ? 'ai' : 'player'),
    `tras el punto 1 el saque rota en AMBOS (H «${svTras1}» · G «${Gg.rules.server}»)`);
  // segundo punto (para el invitado): congelar → dictar → resync
  Hg.rules.rallySeq++; Gg.rules.rallySeq = Hg.rules.rallySeq;
  Hg.rules.applyPoint('ai', 'noret_you');
  Gg.rules.forcePoint('player', 'noret_you', Hg.rules.rallySeq);
  Hg.processIntents([{ type: 'point', winner: 'ai', cause: 'noret_you', rallyHits: 1 }]);
  Gg.processIntents([{ type: 'point', winner: 'player', cause: 'noret_you', rallyHits: 1 }]);
  await avanzar(PAUSA + 0.6, par);
  chk(Hg.rules.state === 'serve' && Gg.rules.state === 'serve', 'punto 2 dictado y seguido');
  chk(Hg.rules.totalPoints === 2 && Gg.rules.totalPoints === 2, 'dos puntos en ambos');
  const svTras2 = Hg.rules.server;
  chk(svTras2 !== svTras1,
    `tras 2 puntos el saque rota al OTRO (ITTF · H «${svTras2}», abridor era «${svTras1}») `);
  chk(Gg.rules.server === (svTras2 === 'player' ? 'ai' : 'player'),
    `y el invitado lo ve en ESPEJO (G «${Gg.rules.server}») — por resync, sin cálculo local`);

  console.log('— 5 · TRANSICIÓN A LA 2.ª RONDA (set 2 · gameNo++ · ITTF)');
  Hg.rules.scorePlayer = 9; Hg.rules.scoreAi = 7; Hg.rules.totalPoints = 16;
  Gg.rules.scorePlayer = 7; Gg.rules.scoreAi = 9; Gg.rules.totalPoints = 16;
  // el ANFITRIÓN gana dos puntos seguidos → 11-7 y juego (el ganador de un
  // punto no depende de quién saca: es el veredicto del árbitro)
  for (let i = 0; i < 2; i++) {
    Hg.rules.rallySeq++; Gg.rules.rallySeq = Hg.rules.rallySeq;
    Hg.rules.applyPoint('player', 'noret_opp');
    Gg.rules.forcePoint('ai', 'noret_opp', Hg.rules.rallySeq);
    Hg.processIntents([{ type: 'point', winner: 'player', cause: 'noret_opp', rallyHits: 0 }]);
    Gg.processIntents([{ type: 'point', winner: 'ai', cause: 'noret_opp', rallyHits: 0 }]);
    await avanzar(PAUSA + 0.6, par);
  }
  chk(Hg.rules.gameNo === 2 && Gg.rules.gameNo === 2,
    `juego 1 cerrado: LA 2.ª RONDA llega a ambos (gameNo H ${Hg.rules.gameNo} · G ${Gg.rules.gameNo})`);
  chk(Hg.rules.gamesPlayer === 1 && Gg.rules.gamesAi === 1,
    `serie espejada (H juegos ${Hg.rules.gamesPlayer}-${Hg.rules.gamesAi} · G ${Gg.rules.gamesPlayer}-${Gg.rules.gamesAi})`);
  const abridor2H = Hg.rules.server;
  chk(abridor2H === 'ai' && Gg.rules.server === 'player',
    `el juego 2 abre el OTRO (ITTF · gameNo par): H «${abridor2H}» · G «${Gg.rules.server}»`);
  chk(Gg.rules.gameOpener === 'player' && Gg.rules.state === 'serve',
    `abridor del juego 2 anclado en el invitado («${Gg.rules.gameOpener}») — sin bloqueos en la 2.ª ronda`);
  chk(Gg.ball.frozen === false, 'bola viva en el juego 2 (T5)');
  chk(Gg.rules.rallySeq === Hg.rules.rallySeq,
    `rallySeq re-anclado por el resync (H ${Hg.rules.rallySeq} · G ${Gg.rules.rallySeq})`);

  console.log('— 6 · SECUENCIA MONÓTONA _stateSeq (resync viejo RECHAZADO)');
  // espiar el ÚLTIMO resync que recibió el invitado
  let ultimoResync = null;
  const _arReal = G._applyResync.bind(G);
  G._applyResync = (m) => { ultimoResync = m; return _arReal(m); };
  // divergencia FORZADA en el invitado + resync fresh del anfitrión
  Gg.rules.scorePlayer = 42; Gg.rules.scoreAi = 7; Gg.rules.state = 'serve';
  H._sendResync();
  await avanzar(0.3, par);
  const seqViva = ultimoResync && ultimoResync.seq;
  chk(Number.isInteger(seqViva) && seqViva === H._stateSeq,
    `el resync fresh lleva seq correlativa (${seqViva} == _stateSeq ${H._stateSeq})`);
  chk(Gg.rules.scorePlayer === Hg.rules.scoreAi && Gg.rules.scoreAi === Hg.rules.scorePlayer,
    `la divergencia se curó EN ESPEJO (G ${Gg.rules.scorePlayer}-${Gg.rules.scoreAi} ← H ${Hg.rules.scorePlayer}-${Hg.rules.scoreAi})`);
  // REPLAY del mismo paquete (duplicado) → RECHAZADO: el estado no regresa
  Gg.rules.scorePlayer = 99; Gg.rules.scoreAi = 99;   // basura local
  const seqAntes = G._lastStateSeq;
  if (ultimoResync) {   // el duplicado llega por el canal fiable (reenvío tardío)
    G._onRel({ ...ultimoResync });
  }
  chk(G._lastStateSeq === seqAntes && Gg.rules.scorePlayer === 99,
    'el resync DUPLICADO (seq <= _lastStateSeq) se descarta: el estado jamás REGRESA');
  // un resync viejo forjado (seq muy vieja) también fuera
  G._onRel({ k: 'resync', seq: 1, st: 'serve', sp: 0, sa: 0, tp: 0, gp: 0, ga: 0, gn: 1,
    fs: 'player', go: 'player', sv: 'player', rs: 0, ar: 0, bo: 3, md: 'match' });
  chk(G._lastStateSeq === seqAntes,
    'un resync VIEJO forjado (seq=1) no toca el estado del invitado');
}

/* ---------- 7 · 'over' estable + REVANCHA ------------------------------- */
console.log('— 7 · REVANCHA tras over (el reinicio lo dicta el mstart)');
{
  const par = globalThis.__PAR;
  const { H, G, Hg, Gg } = par;
  // cerrar el enfrentamiento: anfitrión 10-0 → un punto suyo → 2-0 serie → over
  Hg.rules.scorePlayer = 10; Hg.rules.scoreAi = 0; Hg.rules.totalPoints = 10;
  Gg.rules.scorePlayer = 0; Gg.rules.scoreAi = 10; Gg.rules.totalPoints = 10;
  Hg.rules.rallySeq++; Gg.rules.rallySeq = Hg.rules.rallySeq;
  Hg.rules.applyPoint('player', 'noret_opp');
  Gg.rules.forcePoint('ai', 'noret_opp', Hg.rules.rallySeq);
  Hg.processIntents([{ type: 'point', winner: 'player', cause: 'noret_opp', rallyHits: 0 }]);
  Gg.processIntents([{ type: 'point', winner: 'ai', cause: 'noret_opp', rallyHits: 0 }]);
  await avanzar(PAUSA + 0.6, par);
  chk(Hg.rules.state === 'over' && Gg.rules.state === 'over',
    `FIN DEL ENFRENTAMIENTO dictado y seguido (H «${Hg.rules.state}» · G «${Gg.rules.state}»)`);
  chk(Hg.rules.gamesPlayer === 2 && Gg.rules.gamesAi === 2, 'serie final 2-0 espejada');
  await avanzar(9.0, par);
  chk(Hg.rules.state === 'over' && Gg.rules.state === 'over',
    "'over' ESTABLE 9 s (ni el anfitrión ni el invitado auto-reinician: la revancha es mstart)");
  // REVANCHA: el anfitrión pulsa EMPEZAR (startOnlineMatch real → mstart)
  if (performance.now() - H._mstartAt < 8000) {
    H._mstartAt = performance.now() - 9000;   // ventana de revancha preparada (patrón r130)
  }
  Hg.startOnlineMatch();
  await avanzar(0.5, par);
  chk(Hg.mstarts === 2 && Gg.mstarts === 2, `mstart de la revancha en ambos (H ${Hg.mstarts} · G ${Gg.mstarts})`);
  chk(Hg.rules.gameNo === 1 && Gg.rules.gameNo === 1 && Hg.rules.state === 'serve' && Gg.rules.state === 'serve',
    'partida nueva: gameNo 1 y «serve» en ambos');
  chk(Gg.rules.firstServer === 'ai' && Gg.rules.server === 'ai',
    `sacador de la revancha por fs del mstart (G «${Gg.rules.firstServer}») — sin herencia del partido anterior`);
  chk(Gg.ball.frozen === false && Hg.ball.frozen === false, 'bola viva en la revancha (T5)');
}

/* ---------- 8 · HITSEQ (T3) --------------------------------------------- */
console.log('— 8 · HITSEQ: atrasado descartado · HELD jamás resucitado · nuevo deshiela');
{
  const net = new NetLink(null);
  const g = fakeGame('guest', net);
  preparar(net, g, 'guest');
  net.v2 = 'ok';
  g.rules.state = 'serve';
  net._ball.setHeld(false);   // bola HELD del rival (saca él)
  const tNow = () => performance.now();
  // HIT del saque del rival (id 11 · shot 1 = shot local 0 + 1)
  const evSaque = { t: PPNET.VP.EV.HIT, id: 11, kind: 1, shot: 1, tHit: tNow(),
    p: [0, 0.5, 0], v: [0, 0, 1], s: [0, 0, 0] };
  net._applyFastEv(evSaque, g);
  chk(net._lastRecvHitSeq === 11 && g.rules.state === 'rally',
    `HIT del saque aceptado (id 11 → hitSeq · rules «${g.rules.state}»)`);
  const rsAntes = g.rules.rallySeq, posAntes = g.ball.pos.z, hitsAntes = net._stats.hits;
  // HIT ATRASADO (id 9 < 11): reordenación del canal fast — descartado entero
  net._applyFastEv({ t: PPNET.VP.EV.HIT, id: 9, kind: 0, shot: 2, tHit: tNow(),
    p: [3, 0.5, 3], v: [0, 0, -9], s: [0, 0, 0] }, g);
  chk(net._lastRecvHitSeq === 11 && g.rules.rallySeq === rsAntes &&
      Math.abs(g.ball.pos.z - posAntes) < 1e-9,
    'el HIT ATRASADO (id 9 < 11) NO teletransporta la bola ni re-canta rallye');
  // EL AGUJERO DEL HELD: saque nuevo (setHeld shot=0) y llega el reenvío del
  // HIT viejo (id 11 · shot 1): el gate de shot (1 > 0) lo dejaba pasar ANTES
  net._ball.setHeld(true);   // ME saque: bola HELD mía, shot 0
  g.rules.state = 'serve'; g.rules.rallySeq = 2; g.rules._appliedRally = 1;
  net._applyFastEv({ t: PPNET.VP.EV.HIT, id: 11, kind: 1, shot: 1, tHit: tNow(),
    p: [0, 0.5, 0], v: [0, 0, 1], s: [0, 0, 0] }, g);
  chk(net._ball.state === 'held' && net._ball.holder === 'me' && g.rules.state === 'serve',
    'el REENVÍO del HIT viejo tras mi saque NO resucita nada (agujero del shot reset cerrado)');
  // HIT NUEVO (id 12 > 11): aceptado → descongela y hace visible (T3).
  // kind 0 en RALLYE (el validador real rechaza un golpe de rallye en saque)
  // y con cadencia REAL ≥ 150 ms (MIN_HIT_GAP: el validador es el de siempre)
  await dormir(160);
  g.rules.state = 'rally';
  g.rules.lastHitter = 'player';   // el último golpe fue MÍO (el rival devuelve)
  g.ball.frozen = true; g.ballMesh.visible = false;
  net._applyFastEv({ t: PPNET.VP.EV.HIT, id: 12, kind: 0, shot: 1, tHit: tNow(),
    p: [0, 0.5, 0.5], v: [0, 0, -2], s: [0, 0, 0] }, g);
  chk(net._lastRecvHitSeq === 12 && g.ball.frozen === false && g.ballMesh.visible === true,
    'HIT nuevo del rival: bola DESCONGELADA y VISIBLE (cero pelotas invisibles)');
  // SNAP viejo (id 10 < 12) descartado también
  const pAntes = g.ball.pos.x;
  net._applyFastEv({ t: PPNET.VP.EV.SNAP, id: 10, shot: 1, tSnap: tNow(),
    p: [5, 0.5, 5], v: [0, 0, 0] }, g);
  chk(Math.abs(g.ball.pos.x - pAntes) < 1e-9, 'el SNAP viejo (id 10 < 12) no mueve la bola');
}

/* ---------- 9 · JITTERBUF capado a 60 ms con amortiguación (T4) --------- */
console.log('— 9 · JITTERBUF: extrapola ≤ 60 ms amortiguado · después CONGELA');
{
  const jb = new PPNET.JitterBuf();
  const out = { hp: [0, 0, 0], hq: [0, 0, 0, 1], lp: [0, 0, 0], lq: [0, 0, 0, 1],
    rp: [0, 0, 0], rq: [0, 0, 0, 1], fl: 0 };
  // dos muestras de pala a 16 ms · v = 1.0 m/s en X
  jb.push(1000, { hp: [0, 1, 0], hq: [0, 0, 0, 1], lp: [0, 1, 0], lq: [0, 0, 0, 1],
    rp: [0, 1, 0], rq: [0, 0, 0, 1], fl: 3 });
  jb.push(1016, { hp: [0.016, 1, 0], hq: [0, 0, 0, 1], lp: [0, 1, 0], lq: [0, 0, 0, 1],
    rp: [0.016, 1, 0], rq: [0, 0, 0, 1], fl: 3 });
  jb.delayMs = 0;
  const r1 = jb.sample(1016 + 40, out);   // +40 ms: dentro del tope
  chk(r1 === 1 && out.hp[0] > 0.016 && out.hp[0] < 0.016 + 0.040 + 1e-6,
    `+40 ms → extrapolada 1 (x=${out.hp[0].toFixed(3)} m < lineal 0.056)`);
  const x40 = out.hp[0];
  const r2 = jb.sample(1016 + 60, out);   // +60 ms: en el límite exacto
  const x60 = out.hp[0];
  chk(r2 === 1, '+60 ms → aún extrapolada (tope EXACTO de la spec)');
  const r3 = jb.sample(1016 + 61, out);   // +61 ms: fuera → congelada
  chk(r3 === 2, '+61 ms → CONGELADA en la última muestra (jamás vuela la pala)');
  chk(x60 > x40 && (x60 - x40) < ((x40 - 0.016) * 0.45),
    `amortiguación exponencial: el paso 40→60 ms decae (${(x60 - x40).toFixed(4)} < 45 % del previo)`);
}

/* ---------- 10 · MITAD DE MESA (T5) ------------------------------------- */
console.log('— 10 · AUTORIDAD POR MITAD DE MESA (mi árbitro sólo reclama lo mío)');
{
  const r = new Rules();
  r._netGuard = true;                 // red v2 activa
  r.state = 'rally'; r.lastHitter = 'player';
  r.mustBounceOpp = true; r.validBounce = false; r.isServeBall = false;
  r.rallySeq = 5; r._appliedRally = 4;
  // el rival no devuelve y la bola muere EN SU MITAD (z < centro): mi
  // árbitro NO reclama — el árbitro del rival lo canta y llega por CLAIM
  const evRival = { type: 'floor', pos: { x: 0, y: 0.2, z: CZ - 1.2 } };
  const iRival = r.handleEvents([evRival]);
  chk(iRival.length === 0 && r.state === 'rally',
    'fallo en la MITAD DEL RIVAL: mi árbitro no reclama (espera su CLAIM)');
  // la bola muere en MI MITAD (z >= centro): mi árbitro reclama — mi golpe
  // se fue fuera (mustBounceOpp) → el punto es del RIVAL, cantado por MÍ
  const evMia = { type: 'floor', pos: { x: 0, y: 0.2, z: CZ + 1.2 } };
  const iMia = r.handleEvents([evMia]);
  chk(iMia.length === 1 && iMia[0].type === 'point' && iMia[0].winner === 'ai' &&
      r._appliedRally === 5,
    `fallo en MI MITAD: reclamo CON autoridad (punto al rival · rallySeq 5 sellado)`);
  // el VUELO DEL SAQUE sigue determinista: serveOwnPending se juzga en ambos
  const r2 = new Rules();
  r2._netGuard = true;
  r2.beginServeRally('ai');           // saca el RIVAL (perspectiva local: lastHitter ai)
  r2.rallySeq = 9; r2._appliedRally = 8;
  const evSaqueRival = { type: 'table', side: 'ai', pos: { x: 0, y: 0.8, z: CZ - 1.0 } };
  const iSaque = r2.handleEvents([evSaqueRival]);
  chk(r2.serveOwnPending === false && iSaque.length === 0,
    'el 1er bote del SAQUE del rival avanza flags (determinista, exempto del gate)');
  // sin red (_netGuard false): el árbitro local lo juzga TODO como siempre
  const r3 = new Rules();
  r3.state = 'rally'; r3.lastHitter = 'player'; r3.mustBounceOpp = true;
  r3.validBounce = false; r3.isServeBall = false; r3.rallySeq = 3; r3._appliedRally = 2;
  const iLocal = r3.handleEvents([{ type: 'floor', pos: { x: 0, y: 0.2, z: CZ - 1.2 } }]);
  chk(iLocal.length === 1 && iLocal[0].type === 'point',
    'JUEGO LOCAL intacto: el árbitro único juzga toda la mesa (regresión cero)');
}

/* ---------- 11 · TÚNEL: 30 Hz + congestión (T4) ------------------------- */
console.log('— 11 · TÚNEL f2: pose capada a 30 Hz · búfer > 16 KiB descarta rutina');
{
  const net = new NetLink(null);
  const g = fakeGame('host', net);
  preparar(net, g, 'host');
  net.v2 = 'pending';            // el túnel SÓLO entra durante la subida (real)
  net._enterTunnel();
  chk(net._tunnel === true && net._poseHz === PPNET.VP.POSE_HZ_LOW,
    `_enterTunnel → pose ${net._poseHz} Hz (capo 30 · la salud ya no sube a 60)`);
  net.v2 = 'ok';                 // la partida sigue VIVA sobre el túnel (r82)
  net._exitTunnel('directo');
  chk(net._poseHz === PPNET.VP.POSE_HZ, `_exitTunnel → pose ${net._poseHz} Hz (el directo vuelve a 60)`);
  // congestión: búfer SCTP 20.000 B · snapshot/pose rutinarias descartadas
  net._tunnel = true;
  net._poseHz = PPNET.VP.POSE_HZ_LOW;
  let enviados = 0;
  net.conn = { dataChannel: { bufferedAmount: 20000 }, send: () => enviados++ };
  net._ball.state = 'own'; net._ball.mine = true;
  net._snapAcc = 1;                 // snapshot vencida
  net._poseAcc = 0;                 // pose aún no vence
  net._pend = [];
  net._sendFast(0.05, performance.now());
  chk(enviados === 0 && net._snapAcc === 0,
    'snapshot RUTINARIA descartada con el búfer > 16 KiB (nada entra en la cola)');
  net._poseAcc = 1;                 // pose vencida también
  net._sendFast(0.05, performance.now());
  chk(enviados === 0, 'pose RUTINARIA descartada (head-of-line blocking evitado)');
  // lo CRÍTICO (_pend · HIT con hitSeq) sale SIEMPRE
  net._pend.push({ ev: { t: PPNET.VP.EV.HIT, id: 7, kind: 0, shot: 1, tHit: performance.now(),
    p: [0, 0.5, 0], v: [0, 0, 1], s: [0, 0, 0] }, seqs: [], done: false });
  net._sendFast(0.05, performance.now());
  chk(enviados === 1, 'el paquete CRÍTICO (_pend · HIT con hitSeq) sale sin descarte');
  chk(net._pend.length === 1, 'y sigue pendiente hasta su ack (retransmisión fiable)');
}

/* ---------- 12 · JUEGO LOCAL INTACTO (regresión cero) -------------------- */
console.log('— 12 · JUEGO LOCAL: el árbitro de siempre, sin guardias NETAAA');
{
  const r = new Rules();
  r.startMatch('match');
  chk(r._netGuard === false && r._isGuest === false && r._needResync === false,
    'sin red: ni guardia, ni perspectiva, ni resync (valores de fábrica)');
  r.state = 'point'; r.stateTimer = 0.05;
  r.update(0.06);
  chk(r.state === 'serve', 'la pausa de punto transiciona sola a «serve» (como siempre)');
  r.state = 'over'; r.stateTimer = 0.05;
  const its = r.update(0.06);
  chk(r.state === 'serve' && its.some((i) => i.type === 'serve'),
    'el «over» local se auto-reinicia a los 8 s (comportamiento intacto)');
  r.retryServe('let');
  chk(r.rallySeq === 1, `retryServe avanza rallySeq también en local (${r.rallySeq})`);
}

console.log(`\nRESULTADO: ${ok} OK · ${fails} FALLO(S) (test_netaaa_fase189 · v3.7.2-NETAAA)`);
process.exit(fails ? 1 : 0);
