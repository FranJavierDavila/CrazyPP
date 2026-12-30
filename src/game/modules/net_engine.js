/* =====================================================================
 * CRAZY PING PONG · MOD90 (v3.8.0) · MOTOR DE RED (NetLink + PPNET)
 * =====================================================================
 * Artefacto REPRODUCIBLE generado por scripts/gen_mod90.py desde
 * c09_red_netlink.js + c09b_red_nucleo.js. NO editar a mano: regenerar.
 *
 * · PPNET (núcleo binario: claims/ACK/watchdog/extrapolación) y NetLink
 *   (salas PeerJS host/guest, voz MediaConnection, NETAAA con sideFromHost,
 *   _sendResync/_applyResync, hitSeq, congestión bufferedAmount) — VERBATIM.
 * · stepPhysics llega por IMPORT REAL del motor de física (mismas reglas:
 *   una sola ecuación); T/DIMS/mountQuatFor/PALA_* por initNetEngine desde
 *   el shim (tras c00/c01/c02) o el wrapper core/c09 (Node).
 * · VERSION via __NET_BUILD: el shim pasa el const VERSION del monolito;
 *   el wrapper pasa '' — EXACTAMENTE lo que Node veía hasta hoy.
 * · La telemetría sigue por window.__PP_TELE (c00 la cuelga de window:
 *   c00:3910) — cero wiring.
 * ===================================================================== */
import * as THREE from 'three';
import { stepPhysics } from './physics_engine.js';

/* MOD90 · dependencias enchufables (antes: import de c00/c01/c02 + ámbito
 * compartido del monolito para VERSION). */
let T = null;
let DIMS = null;
let mountQuatFor = null;
let PALA_BLADE_Y = 0;
let PALA_GRIP_Y = 0;
let PALA_SCALE = 1;
let __NET_BUILD = '';
export function initNetEngine({ T: t, DIMS: d, mountQuatFor: mq,
    PALA_BLADE_Y: pby, PALA_GRIP_Y: pgy, PALA_SCALE: ps, VERSION: v } = {}) {
  if (t) T = t;
  if (d) DIMS = d;
  if (mq) mountQuatFor = mq;
  if (typeof pby === 'number') PALA_BLADE_Y = pby;
  if (typeof pgy === 'number') PALA_GRIP_Y = pgy;
  if (typeof ps === 'number') PALA_SCALE = ps;
  __NET_BUILD = (typeof v === 'string') ? v : '';
}

/* ═══════════ c09_red_netlink.js (verbatim, salvo VP.BUILD) ═══════════ */
/* FASE 251 · DOBLES · rascadores reutilizados de la involución dbRaw
 * (cero allocations por paquete — el estándar del bundle desde r43). */
const _dbTmpP = new THREE.Vector3();
const _dbTmpV = new THREE.Vector3();
const _dbTmpS = new THREE.Vector3();

export class NetLink {
  constructor(game) {
    this.game = game;
    this.peer = null;
    this.conn = null;          // DataConnection
    this.call = null;          // MediaConnection (voz)
    this.micStream = null;
    this.remoteAudio = null;   // <audio autoplay> con la voz del rival
    this.role = null;          // 'host' | 'guest'
    // r74 · FASE 169 · modalidad y visibilidad de MI sala (viajan en el
    // latido de presencia): el listado público sólo anuncia vis='pub'.
    // PRIVADA por defecto: una sala jamás se anuncia salvo elección.
    this.modoSala = 'normal';  // 'normal' | 'duelos' | 'doblesIA' | 'dobles4'
    this.visSala = 'pri';      // 'pub' | 'pri'
    // FASE 251 · DOBLES · sala ampliada: el 1v1 sigue siendo host + 1
    // invitado (this.conn); DOBLES 4 admite hasta 2 invitados MESH extra
    // (sólo señalización/voz/roster — la partida corre por los enlaces v2
    // de la malla que c09d abre entre cada par). _salaMax lo fija hostRoom.
    this._salaMax = 2;
    this.guests = new Map();       // peerId → DataConnection (invitados extra)
    this._guestNames = new Map();  // peerId → nombre declarado ('hi')
    // AVT5 · fase 323 · avatar 3D equipado del peer (tú nunca te ves:
    // tu avatar es lo que el OTRO jugador ve). 1v1: _av3Peer · extras de
    // sala: _av3Extras. Viaja en el saludo 'hi' y en {t:'av3'} (idempotente,
    // reenviable al equipar — los peers viejos ignoran el campo extra).
    this._av3Peer = '';
    this._av3Extras = new Map();
    this.status = 'off';       // off|creating|waiting|joining|online|error
    this.code = '';            // código de sala (propio o introducido)
    this.online = false;
    this.micOn = true;
    this.voiceState = 'off';   // off|asking|on|denied|error
    this.statusMsg = '';
    this.owner = 'host';       // quién simula la bola ('host'|'guest')
    this.remotePaddle = null;  // { p:[x,y,z], q:[x,y,z,w], t }
    this.remoteBall = null;    // { p:[x,y,z], v:[x,y,z], s:[x,y,z], t }
    this.remoteBallT = 0;
    this._outEvs = [];         // eventos locales pendientes de enviar
    this._inEvs = [];          // eventos del rival pendientes de aplicar
    this._pendingHits = [];    // golpeos del rival pendientes (host)
    this._sendAcc = 0;
    this._lastSyncKey = '';
    this._overKey = '';
    this._padPrev = null;      // v2.91: muestra anterior de la pala rival
    this._retryIds = 0;
    this._lastHitSent = 0;   // v2.51: marca temporal del último golpeo propio
    this._joinTO = null;     // v2.51: watchdog de unión
    // v2.25: paquete de PUNTO/LET pendiente de adjuntar al próximo sync
    // (el anfitrión lo captura en processIntents; send-once)
    this.lastPoint = null;   // { w:'player'|'ai', c:causa, rh:n }
    this.lastRetry = null;   // causa del LET (texto neutro)
    // r128 · A1 (auditoría r120): claims remotos EN VERIFICACIÓN — el punto
    // no se aplica hasta que mi árbitro local lo confirma o vence la ventana
    // (cruces ghost: el rival puede ser el único que vio el punto, r122).
    this._held = null;        // Map rallyId → { m, wMapped, timer }
    this._lastClaimMs = 0;    // cadencia: anti-ráfaga de claims forjados
    // v3.7.2-NETAAA · T2/T3 · SECUENCIAS MONÓTONAS DE SESIÓN (jamás se
    // resetean con el saque — al contrario que rallySeq/shot):
    //  · _stateSeq: cada resync del ANFITRIÓN lleva un correlativo; el
    //    invitado descarta resyncs viejos o duplicados (m.seq <= _lastStateSeq).
    //  · _hitSeq/_lastRecvHitSeq: identidad de GOLPEO — un paquete atrasado
    //    del canal fast/túnel no puede teletransportar la bola atrás ni
    //    devolverla a HELD tras el saque siguiente (el agujero del shot,
    //    que sí se resetea a 0 en cada setHeld).
    this._stateSeq = 0; this._lastStateSeq = 0;
    this._hitSeq = 0; this._lastRecvHitSeq = 0;
  }

  available() { return typeof Peer !== 'undefined'; }

  static CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';   // sin 0/O/1/I/L
  static ROOM_PREFIX = 'ppxr3-';
  static TABLE_CZ = -1.6;   // DIMS.tableCenterZ (eje de giro del espejo)
  // v2.27: causas que provocan el "ohh" del público (antes un regex sobre el
  // texto; ahora claves — válido en ambos idiomas)
  static OHH_CAUSES = new Set([
    'let', 'serve_net', 'serve_net_touch', 'serve_out', 'net_stay', 'wall', 'out',
  ]);

  /** A2 (r129 · ola 3) · BROKER DE SEÑALIZACIÓN CONFIGURABLE: por defecto
   *  el cloud público de PeerJS (0.peerjs.com, sin SLA — el hallazgo A2).
   *  Si globalThis.PP_SIGNAL_ENDPOINT lleva una URL (p. ej.
   *  «https://mi-dominio/peerjs»), las salas se registran en el PeerServer
   *  PROPIO (mini-services/peer-server en el VPS del dueño, detrás de
   *  Caddy) SIN tocar la lógica de juego: mismo protocolo, mismo cliente.
   *  El valor se lee al abrir el peer: puede fijarse antes de host/join. */
  static _signalOpts() {
    const ep = (typeof globalThis !== 'undefined') ? globalThis.PP_SIGNAL_ENDPOINT : null;
    if (!ep) return undefined;                       // cloud por defecto (como siempre)
    try {
      const u = new URL(String(ep));
      if (u.protocol !== 'https:' && u.protocol !== 'http:') return undefined;
      return {
        host: u.hostname,
        port: Number(u.port) || (u.protocol === 'https:' ? 443 : 80),
        path: (u.pathname || '/').replace(/\/+$/, '') + '/',
        secure: u.protocol === 'https:',
      };
    } catch (e) {
      console.warn('PP_SIGNAL_ENDPOINT inválido, se usa el cloud de PeerJS:', ep);
      return undefined;
    }
  }

  genCode() {
    // r128 · A3 (auditoría r120): crypto.getRandomValues en vez de
    // Math.random (xorshift128+ es reconstruible a partir de sus salidas).
    // Se mantienen 5 símbolos: la UI de unión valida /^[A-Z0-9]{5}$/ y el
    // código se dicta por voz; el salto real de seguridad es el broker
    // propio (A2, ola 3 del plan).
    const buf = new Uint32Array(5);
    try {
      (typeof crypto !== 'undefined' ? crypto : window.crypto).getRandomValues(buf);
    } catch (e) {
      for (let i = 0; i < 5; i++) buf[i] = (Math.random() * 0x100000000) >>> 0;
    }
    let s = '';
    for (let i = 0; i < 5; i++) {
      s += NetLink.CODE_CHARS[buf[i] % NetLink.CODE_CHARS.length];
    }
    return s;
  }

  mySide() { return this.role === 'host' ? 'host' : 'guest'; }
  oppSide() { return this.role === 'host' ? 'guest' : 'host'; }
  isRoomHost() {
    if (this._srvSide === 'A') return true;
    if (this._srvSide === 'B') return false;
    return this.role === 'host';
  }

  /* --- transformación de marcos: mi marco <-> marco del rival -----------
   * Rotación de 180° en Y alrededor del centro de la mesa: (x,z) -> (-x, -3.2-z).
   * Es una involución. v2.25: se aplica UNA sola vez y SOLO al RECIBIR —
   * se emite en crudo (posiciones locales) y el otro extremo la aplica al
   * pintar la pala rival, aplicar la bola por red y validar golpeos/botes.
   * v2.91 · ALTURA ANCLADA A LA MESA: la Y viaja RELATIVA AL TAPALETTE
   * (y - tableTopY) y el receptor la restituye con SU tapa (y + tableTopY).
   * Antes la Y cruzaba en crudo y cada instalación con su suelo del
   * guardian a distinta altura veía la bola del rival botar sobre una
   * «mesa fantasma» 10 cm por encima de la propia. */
  static posToNet(p) {
    const T = DIMS.tableTopY;
    return [-p.x, p.y - T, -3.2 - p.z];
  }
  /* v3.6.73 · r81 · CONVENCIÓN ÚNICA DEL CABLE: el paquete viaja YA en el
   * marco del RECEPTOR (el emisor aplica el espejo 180° UNA vez con
   * posToNet/_stateNet — la involución R(z) = −3.2−z manda «mi lado» al
   * «lado del otro»). Antes el receptor VOLVÍA a aplicar R al recibir
   * (posFromNet/posFromNetArr): R∘R = identidad → la bola y la pala del
   * rival aterrizaban en el marco CRUDO del emisor (¡lado contrario de la
   * mesa!) — el defecto de fondo del multijugador «cosmético» desde v2.19.
   * Al recibir solo queda re-anclar la Y al tapete propio (la Y viaja
   * relativa a la mesa desde v2.91). Los VECTORES (velocidad/spin) ya
   * viajan espejados por el emisor en v2 (_velNet/_spinNet) → identidad;
   * en v1 el emisor los manda en crudo → sus receptores SÍ espejan una
   * vez (vecFromNet/spinFromNet intactos). Eventos v1 (botes): crudo →
   * espejo al recibir (drainNetwork, intacto). UN solo espejo por camino. */
  static posFromNet(a, out) {
    const T = DIMS.tableTopY;
    out.set(a[0], a[1] + T, a[2]);
    return out;
  }
  static vecToNet(v) { return [-v.x, v.y, -v.z]; }
  static vecFromNet(a, out) { out.set(-a[0], a[1], -a[2]); return out; }
  /** v2.25: helpers de EMISIÓN en crudo (THREE -> array plano). */
  static rawPos(p) { return [p.x, p.y, p.z]; }
  static rawQuat(q) { return [q.x, q.y, q.z, q.w]; }
  /** v2.25: el spin TAMBIÉN se espeja al recibir (pseudovector bajo giro
   *  propio de 180° en Y: (-x, y, -z)) — si no, el efecto Magnus curvaría
   *  la bola al revés en el marco del receptor. */
  static spinFromNet(a, out) { out.set(-a[0], a[1], -a[2]); return out; }

  /** r132 · F (7ª pasada · FUZZING): geometría SANEADA en la frontera del
   *  cable. Un paquete corrupto o hostil (NaN, strings, arrays cortos)
   *  JAMÁS puede NaN-izar la bola: en física real un NaN de posición o
   *  velocidad es PERMANENTE (la bola muere sin recuperación). */
  static arrOk(a, n) {
    return Array.isArray(a) && a.length >= n &&
      a.slice(0, n).every((v) => typeof v === 'number' && Number.isFinite(v));
  }

  /* v2.25 · REMAPEO DE CAUSAS por punto de vista. El anfitrión redacta la
   * causa del punto desde SU perspectiva ('tu rival' = el invitado). En el
   * invitado la frase debe contarme la historia INVERSA.
   * Pares exactos producidos por Rules (host-relativo <-> invitado): */
  static CAUSE_SWAP = [
    // v2.27: las causas viajan como CLAVES (neutras por idioma); aquí solo
    // se intercambian las que cambian de perspectiva (yo <-> mi rival).
    ['own_you', 'own_opp'],
    ['dbl_you', 'dbl_opp'],
    ['back_you', 'back_opp'],
    ['noret_you', 'noret_opp'],
  ];
  static remapCause(c, forGuest) {
    if (!forGuest || !c) return c || '';
    for (const [a, b] of NetLink.CAUSE_SWAP) {
      if (c === a) return b;
      if (c === b) return a;
    }
    return c;   // causas neutras (doble golpe, LET, saque fuera…)
  }

  /* v3.7.2-NETAAA · T2 · PERSPECTIVA ÚNICA MAPEADA: TODO identificador de
   * bando emitido por el ANFITRIÓN ('host'/'guest' del cable o 'player'/'ai'
   * de sus reglas) se traduce al marco LOCAL con UNA sola función pura.
   * En el anfitrión 'host'/'player' = YO ('player'); en el invitado = el
   * RIVAL ('ai'). Espejo exacto del flip() del applySync v1 y del ternario
   * del onNetMatchStart de c12 — ahora una sola fuente de verdad, pura y
   * testeable en Node. */
  static sideFromHost(side, isGuest) {
    const hostMe = (side === 'host' || side === 'player');
    if (!isGuest) return hostMe ? 'player' : 'ai';
    return hostMe ? 'ai' : 'player';
  }
  static quatFromNet(a, out) {
    // v2.91 · CONJUGACIÓN COMPLETA por el espejo: q' = R ⊗ q ⊗ R⁻¹ con
    // R = giro de 180° en Y = (0,1,0,0). Antes sólo R ⊗ q: la orientación
    // llegaba mal girada (pala vertical vista horizontal/tumbada).
    out.set(a[0], a[1], a[2], a[3]);
    const RX = 0, RY = 1, RZ = 0, RW = 0;
    const qx = out.x, qy = out.y, qz = out.z, qw = out.w;
    // t = R ⊗ q
    const tx = RW * qx + RX * qw + RY * qz - RZ * qy;
    const ty = RW * qy - RX * qz + RY * qw + RZ * qx;
    const tz = RW * qz + RX * qy - RY * qx + RZ * qw;
    const tw = RW * qw - RX * qx - RY * qy - RZ * qz;
    // out = t ⊗ R⁻¹  (R⁻¹ = (0,-1,0,0): el 180° es su propia inversa)
    const ix = -RX, iy = -RY, iz = -RZ, iw = RW;
    out.set(
      tw * ix + tx * iw + ty * iz - tz * iy,
      tw * iy - tx * iz + ty * iw + tz * ix,
      tw * iz + tx * iy - ty * ix + tz * iw,
      tw * iw - tx * ix - ty * iy - tz * iz,
    );
    return out;
  }
  static quatToNet(q) {
    // v2.91: se envía el cuaternión VISUAL en crudo (q_grip ⊗ q_mount);
    // el receptor aplica la conjugación completa en quatFromNet.
    return [q.x, q.y, q.z, q.w];
  }
  /** r79: inversos de arrays planos (eventos fast → marco local).
   *  r81: el wire ya viene en MI marco (espejo del emisor) — solo Y+T. */
  static posFromNetArr(a) {
    const T = DIMS.tableTopY;
    return new THREE.Vector3(a[0], a[1] + T, a[2]);
  }
  static vecFromNetArr(a) { return new THREE.Vector3(a[0], a[1], a[2]); }
  static spinFromNetArr(a) { return new THREE.Vector3(a[0], a[1], a[2]); }

  /* v3.6.73 · r81 · ESPEJO DE POSE (solo X/Z):
   * La POSE del rival viaja con la Y ANCLADA AL TAPETE por el códec
   * (wPos/rPos con yAnchor: sale y−T_anfitrión y entra y+T_propio —
   * v2.91), así que al recibir YA está a la altura correcta sobre MI
   * mesa. Añadir T OTRA VEZ (posFromNet) flotaba al rival ~76 cm por
   * encima de su altura real («los movimientos no calibran bien»).
   * El espejo de pose sólo gira X/Z (la involución de 180°); la Y pasa
   * tal cual. NUEVO para poses; posFromNet sigue para BOLAS/eventos
   * (esas viajan con Y relativa y SÍ necesitan el +T al recibir). */
  static posFromNetPose(a, out) {
    out.set(-a[0], a[1], -3.2 - a[2]);
    return out;
  }
  /* FASE 251 · DOBLES ONLINE · pose del COMPAÑERO (mismo lado físico):
   * la pose viaja cruda (marco local del emisor) y el compañero RECENTRA
   * la mesa igual que yo — su marco local ES mi marco compartido. La
   * involución R(z) = −3.2−z lo mandaría al lado contrario: identidad
   * pura. Hermana de posFromNetPose para el modo dobles. */
  static posFromNetPoseRaw(a, out) {
    out.set(a[0], a[1], a[2]);
    return out;
  }
  static quatFromNetRaw(a, out) {
    out.set(a[0], a[1], a[2], a[3]);
    return out;
  }
  /* FASE 251 · DOBLES · INVOLUCIÓN R del wire pre-espejado → marco
   * compartido: en Modo A el emisor pre-espeja (posToNet/_stateNet) para
   * el receptor OPUESTO; el COMPAÑERO del mismo lado deshace ese espejo
   * con la misma involución (−x, −3.2−z) y recupera las coordenadas del
   * marco compartido. out reutilizable — cero allocations por paquete. */
  static posInvolucra(a, out) {
    const o = out || _dbTmpP;
    o.set(-a[0], a[1] + DIMS.tableTopY, -3.2 - a[2]);
    return o;
  }
  static vecInvolucra(a, out) {
    const o = out || _dbTmpV;
    o.set(-a[0], a[1], -a[2]);
    return o;
  }
  static spinInvolucra(a, out) {
    const o = out || _dbTmpS;
    o.set(-a[0], a[1], -a[2]);
    return o;
  }
  /** pose cruda (marco del emisor, Y ya anclada a MI tapete) → marco NET
   *  canónico de eventos ([-x, y−T, −3.2−z]) — el MISMO marco de ev.p
   *  para que el validador compare peras con peras (spec §12). */
  static poseToNetFrame(a) {
    const T = DIMS.tableTopY;
    return [-a[0], a[1] - T, -3.2 - a[2]];
  }

  /** v2.91 · La propiedad de la bola SIGUE AL SACADOR durante el saque:
   *  si saco YO, yo simulo (toss real + físicas + contacto propio); si
   *  saca el rival, sigo su emisión. Antes el dueño quedaba fijo en
   *  'host': el INVITADO no podía sacar — su lanzamiento era pisado en
   *  cada frame por la emisión atrasada del anfitrión y la bola se caía
   *  al suelo sin poder golpearla.
   *  v3.6.71 · r79: con transporte v2 el dueño lo conduce la FSM de la
   *  bola (HELD/OWN/GHOST/AUTH) — aquí sólo se sincroniza desde ella. */
  syncServeOwner() {
    if (!this.online || !this.game || !this.game.rules) return;
    if (this.v2 === 'ok') { this._syncOwnerFromBall(); return; }
    const r = this.game.rules;
    if (r.state !== 'serve') return;
    // r.server está en perspectiva LOCAL ('player' = yo) en ambos roles:
    // el anfitrión manda su 'sv' y applySync lo remapea al invitado.
    const iServe = r.server === 'player';
    const want = iServe ? this.mySide() : this.oppSide();
    if (this.owner !== want) this.owner = want;
  }

  setStatus(st, msg) {
    this.status = st;
    if (msg !== undefined) this.statusMsg = msg || '';
    this.game?.onNetStatus?.();
  }

  /** r126 · P4.1: ¿el rival habla otro BUILD? (estado vivo del HELLO v2).
   *  Devuelve verCompara(peer, mine) o null si los builds coinciden. */
  buildMismatch() {
    return this._buildWarn ? PPNET.verCompara(this.buildPeer, PPNET.VP.BUILD) : null;
  }

  /* ---------------- crear sala (anfitrión) ---------------- */
  hostRoom() {
    if (!this.available()) { this.setStatus('error', T('net_unavailable')); return; }
    // v2.24: guardia de re-entrada (evita destruir una sala que ya se está
    // creando si el evento llega duplicado o se insiste a cañón)
    if (this.status === 'creating' || this.status === 'waiting') return;
    this.teardown();
    this.role = 'host';
    this.code = this.genCode();
    // FASE 251 · DOBLES · capacidad de la sala por modalidad: 1v1 y
    // «2 humanos + 2 IA» = 2; «dobles4» = 4 (host + 3 invitados).
    this._salaMax = (this.modoSala === 'dobles4') ? 4 : 2;
    this.setStatus('creating', T('status_creating'));
    // v2.25: micrófono TEMPRANO, en este gesto 2D del menú (fuera de VR).
    // Pedirlo en plena sesión XR provoca el cambio de ruta de audio de
    // Android en el casco y dejaba el WebAudio del juego mudo. Si se
    // deniega, se sigue sin voz (igual que antes).
    this.initVoice({ auto: true }).catch(() => { /* sin voz, sin problema */ });
    this.openPeer(NetLink.ROOM_PREFIX + this.code, () => {
      this.setStatus('waiting', T('status_waiting', { c: this.code }));
    });
  }

  /* ---------------- unirse con código (invitado) ---------------- */
  joinRoom(code, opts) {
    if (!this.available()) { this.setStatus('error', T('net_unavailable')); return; }
    if (this.status === 'joining' || this.status === 'online') return;   // v2.24
    this.teardown();
    this.role = 'guest';
    this.code = (code || '').toUpperCase().trim();
    // FASE 251 · DOBLES 4 · salaSolo: el invitado 2.º/3.er se une SOLO a
    // la sala (señalización/voz/roster) — su partida corre por los enlaces
    // de la malla que DoblesMesh abre hacia cada miembro, no por this.conn.
    this._salaSolo = !!(opts && opts.salaSolo);
    if (!/^[A-Z0-9]{5}$/.test(this.code)) {
      this.setStatus('error', T('invalid_code'));
      return;
    }
    this.setStatus('joining', T('status_joining', { c: this.code }));
    // v2.51: watchdog — si la sala no responde en 15 s (código muerto u
    // ocupada), error claro en vez de quedarse en 'joining' para siempre.
    this._joinTO = window.setTimeout(() => {
      if (this.status === 'joining' && !this.online) {
        // r140 · el watchdog del join hace TEARDOWN: antes sólo setStatus —
        // el peer seguía registrado en el broker, el micro capturando y un
        // conn tardío resucitaba la sesión DESPUÉS del error mostrado.
        this.teardown();
        this.setStatus('error', T('room_not_found', { c: this.code }));
      }
    }, 15000);
    // v2.25: micrófono temprano (mismo motivo que en hostRoom)
    this.initVoice({ auto: true }).catch(() => { /* sin voz, sin problema */ });
    this.openPeer(null, () => {
      const conn = this.peer.connect(NetLink.ROOM_PREFIX + this.code, { reliable: true });
      this.wireConn(conn);
    });
  }

  openPeer(id, onReady) {
    const gen = (this._peerGen = (this._peerGen || 0) + 1);
    const cached = NetLink._iceRem && (Date.now() - NetLink._iceRemT0 < NetLink.ICE_REM_TTL)
      ? NetLink._iceRem.iceServers : null;
    if (cached && cached.length) {
      this._openPeerWithIce(id, onReady, cached);
      return;
    }
    NetLink.ICE_ASYNC()
      .then((cfg) => {
        if (this._peerGen !== gen) return;
        const servs = (cfg && Array.isArray(cfg.iceServers) && cfg.iceServers.length)
          ? cfg.iceServers : NetLink.ICE_CFG().iceServers;
        this._openPeerWithIce(id, onReady, servs);
      })
      .catch(() => {
        if (this._peerGen !== gen) return;
        this._openPeerWithIce(id, onReady, NetLink.ICE_CFG().iceServers);
      });
  }

  _openPeerWithIce(id, onReady, iceServers) {
    try {
      // A2 (r129): el broker lo elige PP_SIGNAL_ENDPOINT (PeerServer propio
      // del dueño) o el cloud de PeerJS si no hay configuración — ver
      // _signalOpts(). Inyecta siempre iceServers (Cloudflare TURN + STUN).
      const sigOpts = NetLink._signalOpts() || {};
      const opts = Object.assign({}, sigOpts,
        Array.isArray(iceServers) && iceServers.length
          ? { config: { iceServers } } : {});
      this.peer = id ? new Peer(id, opts) : new Peer(undefined, opts);
    } catch (e) {
      this.setStatus('error', T('net_fail', { m: e.message }));
      return;
    }
    this.peer.on('open', () => { this._retryIds = 0; onReady && onReady(); });
    this.peer.on('connection', (conn) => {     // lado anfitrión
      // r146 · F1 (10ª revisión de red): el guard r122 sólo protegía al
      // ANFITRIÓN — un INVITADO (id aleatorio del broker) ACEPTABA la
      // conexión entrante de cualquier peer que conociera su id: el
      // intruso disparaba «this.conn !== conn» → cerraba la conexión
      // legítima del join y ADOPTABA la hostil (secuestro de la sesión
      // del invitado: «Rival conectado» y partida contra el atacante,
      // con mstart/startV2 del secuestrador). El invitado SOLO inicia
      // salidas (wireConn/joinRoom): toda conexión ENTRANTE se rechaza.
      if (this.role !== 'host') {
        // FASE 251 · DOBLES 4 · la malla de 4 NECESITA que los invitados
        // acepten conexiones entrantes de FELLOWS (el dialer es el peerId
        // menor de cada par — nunca los dos). El guard r146 sigue cerrando
        // todo lo demás: sólo pasa un peerId presente en el allow-list que
        // DoblesMesh alimenta con el roster, y la conn va al módulo.
        if (this._meshAllow && this._meshAllow.has(conn.peer)) {
          this.game?.onDoblesMeshIn?.(conn);
          return;
        }
        try { conn.close(); } catch { /* */ } return;
      }
      // r122 · una sala = un rival: con conexión VIVA se rechaza el nuevo;
      // si sólo queda un RESTO cerrado de una sesión anterior se aparta y
      // se acepta el entrante (antes un conn a medio abrir era reemplazado
      // en silencio → startV2 dos veces y dos peers alimentando onData).
      // FASE 251 · DOBLES 4 · TODOS los invitados entran como extra de
      // SALA (señalización/voz/roster): la partida corre íntegramente por
      // la malla de 6 enlaces que c09d arma — uniforme y sin fantasmas.
      if (this.conn && this.conn.open) {
        if ((this._salaMax || 2) > 2 && this.guests.size < (this._salaMax - 2) &&
            !this.guests.has(conn.peer)) {
          this._wireExtra(conn);
          return;
        }
        conn.close(); return;
      }
      // FASE 251 · en dobles4 ni el PRIMER invitado abre camino 1v1
      if (this.modoSala === 'dobles4') { this._wireExtra(conn); return; }
      if (this.conn && this.conn !== conn) { try { this.conn.close(); } catch { /* */ } }
      this.wireConn(conn);
    });
    this.peer.on('call', (call) => {           // voz entrante (anfitrión)
      this.call = call;
      const answer = (stream) => {
        try { call.answer(stream || undefined); this.wireCall(call); }
        catch { try { call.answer(); this.wireCall(call); } catch { /* */ } }
      };
      if (this.micStream) answer(this.micStream);
      // v2.25: con tope — si el micro no responde, se responde igualmente
      // (con silencio) para que la voz del otro llegue
      else this.initVoiceWithCap({ auto: true }).then(answer).catch(() => answer());
    });
    this.peer.on('error', (err) => {
      const t = err?.type || '';
      if (t === 'unavailable-id' && this.role === 'host' && this._retryIds < 4) {
        this._retryIds++;
        this.code = this.genCode();
        try { this.peer.destroy(); } catch { /* */ }
        this.peer = null;
        this.openPeer(NetLink.ROOM_PREFIX + this.code, () => {
          this.setStatus('waiting', T('status_waiting', { c: this.code }));
        });
        return;
      }
      if (t === 'peer-unavailable') {
        // r146 · F2 (10ª revisión de red): el peer-unavailable del join hace
        // TEARDOWN — hermano del watchdog r140: el peer seguía REGISTRADO en
        // el broker y un conn tardío podía resucitar la sesión después del
        // error mostrado (sala muerta → «Rival conectado» zombi).
        this.teardown();
        this.setStatus('error', T('room_not_found', { c: this.code }));
      } else if (t === 'network' || t === 'server-error' || t === 'socket-error') {
        this.setStatus('error', T('no_lobby_server'));
      } else if (this.status !== 'online') {
        this.setStatus('error', T('mj_error') + ': ' + t);
      }
      // r140 · ERROR FATAL = limpieza parcial: el micro seguía capturando
      // (testigo verde en Quest indefinido) tras un error sin pulsar
      // Cancelar. 'network'/'disconnected' se dejan (recuperables —
      // peer.on('disconnected') reintenta); el resto corta el micro.
      if (t !== 'network' && t !== 'disconnected' &&
          this.micStream) {
        try { this.micStream.getTracks().forEach((tr) => tr.stop()); } catch { /* */ }
        this.micStream = null;
        this.voiceState = 'off';
      }
    });
    this.peer.on('disconnected', () => {
      try { this.peer.reconnect(); } catch { /* */ }
    });
  }

  wireConn(conn) {
    this.conn = conn;
    conn.on('open', () => {
      this.online = true;
      this.owner = 'host';       // el saque inicial siempre es del anfitrión
      this.setStatus('online', T('opp_connected'));
      // v3.6.71 · r79: subir el transporte binario v2 (fast + reliable) —
      // la partida arrancará con el MATCH_START sincronizado (spec §3.8)
      // FASE 251 · DOBLES 4 · salaSolo: nada de transporte de partida —
      // el miembro extra vive en la sala (voz/roster) y su juego corre
      // por la malla de DoblesMesh.
      if (!this._salaSolo) {
        this.startV2();
        this.game?.startOnlineSession();
      } else {
        this.setStatus('online', T('opp_connected'));
        this.game?.onSalaSoloLista?.();
      }
      this.game?.audio?.kick();  // v2.25: rescate de audio al abrir la sesión
      // AVT5 · fase 323 · el avatar 3D propio cruza al peer en cuanto la
      // conn abre (AMBOS roles — el saludo 'hi' con nombre solo lo manda
      // el invitado; el anfitrión cruza el suyo por aquí).
      try { this.send({ t: 'av3', av: String(this.game?.netAvatar3d?.() || '').slice(0, 16) }); } catch { /* */ }
      this.initVoice({ auto: true }).catch(() => { /* sin voz, sin problema */ });
      // FASE 251 · DOBLES 4 · el anfitrión anuncia el roster (1 humano
      // conectado) para que la malla de 4 se arme desde el primer segundo.
      if (this.role === 'host' && ((this._salaMax || 2) > 2 || this.modoSala === 'dobles4')) {
        this.broadcastSala({ t: 'roster', ms: this._rosterMS(), hostId: this.peer ? this.peer.id : '' });
        this.game?.onDoblesRoster?.(this._rosterMS(), this.peer ? this.peer.id : '');
      }
      if (this.role === 'guest' && this.peer) {
        // v2.25: la llamada de voz la INICIA EL INVITADO hacia el ID de la
        // sala (el anfitrión responde en peer.on('call')). Antes la iniciaba
        // el anfitrión hacia su PROPIO id: bucle consigo mismo y el rival
        // sin voz ni en un sentido ni en el otro. Con tope de micro: si
        // getUserMedia cuelga, se llama con el stream silencioso.
        this.initVoiceWithCap({ auto: true }).then((stream) => {
          if (this.peer && this.online) {
            const c = this.peer.call(NetLink.ROOM_PREFIX + this.code, stream || undefined);
            if (c) this.wireCall(c);
          }
        });
        // FASE 251 · DOBLES · saludo de sala: el nombre propio alimenta el
        // roster que el anfitrión difunde (nombres de los 4 en el marcador).
        // AVT5 · el 'hi' también lleva el avatar 3D equipado (av).
        try { this.send({ t: 'hi', n: String(this.game?.netNombre?.() || '').slice(0, 16),
          av: String(this.game?.netAvatar3d?.() || '').slice(0, 16) }); } catch { /* */ }
      }
    });
    conn.on('data', (d) => this.onData(d, conn));
    conn.on('close', () => this.onPeerGone(T('peer_gone')));
    conn.on('error', () => this.onPeerGone(T('conn_lost')));
  }

  /* ------------- FASE 251 · DOBLES · sala de 4 (sala MESH) -------------
   * El anfitrión acepta hasta _salaMax−1 invitados: el PRIMERO por el
   * camino 1v1 completo (wireConn) y los EXTRA como invitados de SALA
   * (señalización/voz/roster). La malla de datos de la partida la abre
   * c09d (DoblesMesh) entre cada par con su propio transporte v2; el
   * anfitrión aquí SOLO reenvía señalización ({t:'sig'}) y difunde el
   * roster ({t:'roster'}) con los peerId del broker de cada miembro. */
  _wireExtra(conn) {
    this.guests.set(conn.peer, conn);
    conn.on('data', (d) => this._onSalaJSON(conn, d));
    conn.on('close', () => this._extraGone(conn));
    conn.on('error', () => this._extraGone(conn));
    conn.on('open', () => {
      // el recién llegado recibe el roster completo y el resto también
      try {
        conn.send({ t: 'modo', md: this.modoSala, salaSolo: 1 });
        conn.send({ t: 'roster', ms: this._rosterMS(), hostId: this.peer ? this.peer.id : '' });
        // AVT5 · fase 323 · el avatar 3D del anfitrión al extra que entra
        conn.send({ t: 'av3', av: String(this.game?.netAvatar3d?.() || '').slice(0, 16) });
      } catch { /* */ }
      this.broadcastSala({ t: 'roster', ms: this._rosterMS(), hostId: this.peer ? this.peer.id : '' }, conn.peer);
      this.game?.onDoblesRoster?.(this._rosterMS(), this.peer ? this.peer.id : '');
    });
  }

  /** roster actual (sin el anfitrión: su id viaja aparte en hostId) */
  _rosterMS() {
    const ms = [];
    if (this.conn && this.conn.open) ms.push({ id: this.conn.peer, n: this._guestNames.get(this.conn.peer) || '' });
    for (const [pid] of this.guests) ms.push({ id: pid, n: this._guestNames.get(pid) || '' });
    return ms;
  }

  /** AVT5 · fase 323 · avatar 3D equipado del PEER (1v1) — c12 lo pinta
   *  como el cuerpo skinned del rival humano. '' = sin dato aún (el rival
   *  usa el Máquina por defecto, regla del dueño). */
  peerAvatar3d() { return this._av3Peer || ''; }
  /** avatar 3D equipado de un invitado extra de sala (dobles4). */
  extraAvatar3d(pid) { return this._av3Extras.get(pid) || ''; }
  /** reenvía el avatar 3D propio (al equipar en Mi Perfil — c12). */
  enviaAvatar3d(av) {
    try { this.send({ t: 'av3', av: String(av || '').slice(0, 16) }); } catch { /* */ }
    if ((this._salaMax || 2) > 2) {
      try { this.broadcastSala({ t: 'av3', av: String(av || '').slice(0, 16) }); } catch { /* */ }
    }
  }

  /** FASE 251 · DOBLES 4 · mstart por todo el roster (el anfitrión de
   *  dobles4 no tiene this.conn: el JSON de control viaja por broadcast) */
  sendRelSala(obj) {
    try { if (this.conn && this.conn.open) this.conn.send(obj); } catch { /* */ }
    this.broadcastSala(obj);
  }

  /** JSON de sala de los invitados extra: saludo, señalización de la
   *  malla y nada más (la partida no corre por esta conn). */
  _onSalaJSON(conn, d) {
    if (!d || typeof d !== 'object') return;
    if (d.t === 'hi') {
      if (d.n) {
        this._guestNames.set(conn.peer, String(d.n).slice(0, 16));
        this.broadcastSala({ t: 'roster', ms: this._rosterMS(), hostId: this.peer ? this.peer.id : '' });
        this.game?.onDoblesRoster?.(this._rosterMS(), this.peer ? this.peer.id : '');
      }
      // AVT5 · fase 323 · el avatar 3D del extra que saluda
      if (d.av) this._av3Extras.set(conn.peer, String(d.av).slice(0, 16));
      return;
    }
    if (d.t === 'sig' && d.to) {
      // relay de señalización de la malla: al invitado destino si está
      const dst = this.guests.get(d.to);
      try { if (dst && dst.open) dst.send({ t: 'sig', from: conn.peer, pay: d.pay }); } catch { /* */ }
      return;
    }
  }

  _extraGone(conn) {
    if (this.guests.get(conn.peer) === conn) this.guests.delete(conn.peer);
    this._guestNames.delete(conn.peer);
    // abandono digno: el roster actualizado avisa a todos (c09d decide UX)
    this.broadcastSala({ t: 'roster', ms: this._rosterMS(), hostId: this.peer ? this.peer.id : '' });
    this.game?.onDoblesRoster?.(this._rosterMS(), this.peer ? this.peer.id : '');
  }

  /** difunde un JSON de sala a TODOS los miembros (anfitrión → invitados) */
  broadcastSala(obj, exceptId) {
    try {
      if (this.conn && this.conn.open && this.conn.peer !== exceptId) this.conn.send(obj);
      for (const [pid, c] of this.guests) {
        if (pid !== exceptId && c.open) c.send(obj);
      }
    } catch { /* */ }
  }

  wireCall(call) {
    call.on('stream', (remote) => {
      this.voiceState = 'on';
      try {
        if (!this.remoteAudio) {
          this.remoteAudio = document.createElement('audio');
          this.remoteAudio.autoplay = true;
          document.body.appendChild(this.remoteAudio);
        }
        this.remoteAudio.srcObject = remote;
        this.remoteAudio.play?.().catch(() => { /* */ });
      } catch { /* */ }
      // v2.25: al llegar la voz del rival el sistema puede haber re-enrutado
      // la salida (foco de audio de Android): rescate suave del WebAudio.
      this.game?.audio?.kick();
      this.game?.onNetStatus?.();
    });
    call.on('close', () => {
      if (this.voiceState === 'on') this.voiceState = 'off';
      // r143 · la voz muerta limpia SUS recursos: el chip quedaba en 'on'
      // y srcObject con el stream residual el resto de la sesión
      try { if (this.remoteAudio) this.remoteAudio.srcObject = null; } catch { /* */ }
      if (this.call === call) this.call = null;
    });
  }

  async _canAutoMic() {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      return false;
    }
    if (this.game && this.game.renderer && this.game.renderer.xr && this.game.renderer.xr.isPresenting) {
      return false;
    }
    return true;
  }

  async initVoice(opts) {
    if (this.micStream) return this.micStream;
    // NETFIX1 · jamás lanzar diálogo 2D de permiso de micro dentro de WebXR
    if (opts && opts.auto) {
      const ok = await this._canAutoMic();
      if (!ok) {
        if (this.voiceState !== 'denied') this.voiceState = 'off';
        return null;
      }
    }
    // r143 · GUARD DE PROMESA EN VUELO: hostRoom, conn.open y la respuesta
    // de la llamada disparan initVoice casi a la vez — sin esto, cada
    // llamada disparaba OTRO getUserMedia y los streams huérfanos quedaban
    // capturando para siempre (teardown sólo paraba el ÚLTIMO).
    if (this._vozReq) return this._vozReq;
    // r143 · SELLO DE SESIÓN (el patrón _v2T0 de las ofertas v2, r130·4):
    // un getUserMedia que resuelve DESPUÉS del teardown re-abría el micro
    // con la sesión muerta — LED del casco encendido en el menú sin sesión
    const gen = this._vozGen || 0;
    this.voiceState = 'asking';
    this.game?.onNetStatus?.();
    this._vozReq = (async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
          video: false,
        });
        if (gen !== (this._vozGen || 0)) {
          try { stream.getTracks().forEach((t) => t.stop()); } catch { /* */ }
          this.voiceState = 'off';
          this.game?.onNetStatus?.();
          return null;
        }
        // r143 · el mic TARDÍO (>4 s: se respondió la llamada con el stream
        // silencioso) por fin SUBE a la llamada viva — antes quedaba solo
        // guardado: voiceState 'on', LED encendido y el rival sin oír NADA
        try {
          const pc = this.call && this.call._pc;
          const snd = pc && pc.getSenders &&
            pc.getSenders().find((s) => s.track && s.track.kind === 'audio');
          if (snd) await snd.replaceTrack(stream.getAudioTracks()[0]);
        } catch { /* sin renegociación posible: queda el silencio */ }
        this.micStream = stream;
        stream.getAudioTracks().forEach((t) => { t.enabled = this.micOn; });
        this.voiceState = 'on';
        this.game?.onNetStatus?.();
        return stream;
      } catch (e) {
        // r143 · clasificar: sin hardware de micro ≠ permiso denegado
        this.voiceState = (e && e.name === 'NotFoundError') ? 'error' : 'denied';
        this.game?.onNetStatus?.();
        throw e;
      } finally {
        this._vozReq = null;
      }
    })();
    return this._vozReq;
  }

  /** v2.25: stream SILENTE de respaldo (sin micrófono). Si getUserMedia se
   *  queda colgado o se deniega, la llamada igualmente se establece y la
   *  voz del RIVAL se oye (solo no se transmitirá la nuestra). */
  silentStream() {
    if (this._silent) return this._silent;
    // r143 · sin sesión viva NO se crea el AudioContext (segundo hermano
    // del sello de initVoice): el ctx corría en el menú tras un teardown
    if (!this.online && !this.peer && !this.conn) return null;
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return null;
      const ctx = new Ctor();
      const dst = ctx.createMediaStreamDestination();
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      g.gain.value = 0;                     // silencio total
      osc.connect(g); g.connect(dst);
      osc.start();
      this._silentCtx = ctx;      // r122: cerrarlo en teardown (fuga AudioContext)
      this._silent = dst.stream;
      return this._silent;
    } catch { return null; }
  }

  /** v2.25: initVoice con TOPE de 4 s. Algunos navegadores dejan
   *  getUserMedia colgado sin responder nunca: sin este tope, la llamada de
   *  voz no llegara a iniciarse jamás y nadie oirá a nadie. Al vencer el
   *  tope se sigue con el stream silencioso. */
  initVoiceWithCap(opts) {
    return new Promise((resolve) => {
      let done = false;
      const gen = this._vozGen || 0;        // r143 · sello de sesión
      const finish = (s, st) => {
        if (done) return;
        done = true;
        window.clearTimeout(t);
        if (gen !== (this._vozGen || 0)) { resolve(null); return; }   // r143
        if (st) this.voiceState = st;
        this.game?.onNetStatus?.();
        resolve(s || this.silentStream());
      };
      const t = window.setTimeout(() => finish(this.micStream, this.micStream ? 'on' : 'error'), 4000);
      this.initVoice(opts).then((s) => finish(s)).catch(() => finish(null, 'denied'));
    });
  }

  toggleMic() {
    this.micOn = !this.micOn;
    if (this.micStream) this.micStream.getAudioTracks().forEach((t) => { t.enabled = this.micOn; });
    return this.micOn;
  }

  send(msg) {
    try { if (this.conn && this.conn.open) this.conn.send(msg); } catch { /* */ }
  }

  /* --------------- bucle: emitir pose/bola/eventos/sync (20 Hz) --------------- */
  tick(dt) {
    if (!this.online) return;
    if (this.v2 === 'pending') return;   // r79: durante la subida no hay v1
    if (this.v2 === 'ok') return;        // r79: el transporte v2 usa frame()
    this._sendAcc += dt;
    if (this._sendAcc < 0.033) return;   // v2.91: 30 Hz (antes 20 — partida a trompicones)
    this._sendAcc = 0;
    const g = this.game;
    const pad = g.controllerPaddles[g.paddleHand];
    const pkt = { k: 'p', pad: null, b: null, e: null };
    if (pad?.active && g.grips[g.paddleHand]) {
      // v2.91 · Se envía el CENTRO DE LA PALETA y la orientación VISUAL
      // completa (q_grip ⊗ q_montura de la mano que la sostiene). Antes se
      // enviaba el punto de agarre en crudo y sin el giro de montura: el
      // receptor pintaba la pala del rival RODADA (vertical⇔horizontal) y
      // desplazada (origen de hoja vs origen de agarre).
      const hand = g.paddleHand;
      const gp = g.grips[hand];
      const mq = (g.paddleMounts[hand] && g.paddleMounts[hand].quaternion)
        || mountQuatFor(hand);
      if (!NetLink._sQ1) {
        NetLink._sQ1 = new THREE.Quaternion();
        NetLink._sV1 = new THREE.Vector3();
      }
      const qVis = NetLink._sQ1.copy(gp.quaternion).multiply(mq);
      NetLink._sV1.set(0, (PALA_BLADE_Y - PALA_GRIP_Y) * PALA_SCALE, 0)
        .applyQuaternion(qVis).add(gp.position);   // centro de la hoja en rig
      pkt.pad = NetLink.posToNet(NetLink._sV1).concat(NetLink.quatToNet(qVis));
    }
    if (this.owner === this.mySide()) {
      pkt.b = {
        p: NetLink.posToNet(g.ball.pos),
        v: NetLink.rawPos(g.ball.vel),
        s: [+g.ball.spin.x.toFixed(2), +g.ball.spin.y.toFixed(2), +g.ball.spin.z.toFixed(2)],
      };
    }
    if (this._outEvs.length) { pkt.e = this._outEvs; this._outEvs = []; }
    if (this.role === 'host') {
      const r = g.rules;
      pkt.y = {
        st: r.state, sv: r.server, sp: r.scorePlayer, sa: r.scoreAi,
        ms: r.message, md: r.mode, ow: this.owner, rh: r.rallyHits,
        // FASE 251 · DOBLES · slot sacador (perspectiva del ANFITRIÓN; el
        // invitado lo remapea: host 'player' = invitado 'mate', y viceversa)
        ss: r.nextServerSlot || '',
        // v3.6.29 · MEJOR DE 3: la serie viaja con el estado (bo=objetivo,
        // gp/ga juegos ganados; el invitado los espeja con perspectiva)
        bo: r.bestOf, gp: r.gamesPlayer, ga: r.gamesAi,
      };
      // v2.25: causa estructural del último punto / LET (send-once)
      if (this.lastPoint) { pkt.y.pt = this.lastPoint; this.lastPoint = null; }
      if (this.lastRetry) { pkt.y.rt = this.lastRetry; this.lastRetry = null; }
      // v3.6.29: resultado del ÚLTIMO JUEGO terminado (send-once, como pt/rt)
      if (this.lastGame) { pkt.y.gw = this.lastGame; this.lastGame = null; }
      if (r.state === 'over') pkt.y.wn = r.scorePlayer > r.scoreAi ? 'player' : 'ai';
    }
    this.send(pkt);
    // FASE 251 · DOBLES 4 · el sync del estado también llega a los
    // miembros de sala (el anfitrión de dobles4 no tiene this.conn).
    if ((this._salaMax || 2) > 2 && this.role === 'host') {
      this.broadcastSala(pkt);
    }
  }

  /** Recoge los eventos de física del ÚLTIMO frame (el dueño los emite).
   *  v2.51 CRÍTICO: los eventos REENVIADOS por la red (drainNetwork los
   *  inyecta con remote:true) NO se re-emiten — antes cada bote del rival
   *  volvía a la red en bucle infinito a 20 Hz: tormenta de eventos (más de
   *  55.000 en 45 s medida en el banco), puntos fantasma en el árbitro del
   *  anfitrión, marcas eternas en la mesa y audio en ametralladora.
   *  v3.6.71 · r79: el transporte v2 NO envía botes — el rival los oye de
   *  SU simulación local (fantasma o autoridad), como dicta la spec §8. */
  collectEvents(events) {
    if (!this.online) return;
    if (this.v2 === 'ok') return;
    const T = DIMS.tableTopY;
    for (const e of events) {
      if (e.remote) continue;                    // v2.51: jamás re-emitir
      // v2.91: la Y viaja anclada al tapete (y - T), como toda posición
      if (e.type === 'table') this._outEvs.push(['T', e.pos.x, e.pos.y - T, e.pos.z]);
      else if (e.type === 'net') this._outEvs.push(['N', e.pos.x, e.pos.y - T, e.pos.z]);
      else if (e.type === 'floor') this._outEvs.push(['F', e.pos.x, e.pos.y - T, e.pos.z]);
      else if (e.type === 'wall') this._outEvs.push(['W', e.pos.x, e.pos.y - T, e.pos.z]);
    }
  }

  /** Anuncia un golpeo local (tras aplicar la velocidad ya corregida).
   *  v2.25: emisión EN CRUDO — el receptor aplica el espejo UNA vez.
   *  v2.51: se marca _lastHitSent para que applySync no pise el claim
   *  local con el ow atrasado del anfitrión (flap de propiedad).
   *  v3.6.71 · r79: el transporte v2 no pasa por aquí (netLocalHit). */
  sendHit(isServe) {
    if (!this.online) return;
    if (this.v2 === 'ok') { this.netLocalHit(isServe); return; }
    const g = this.game;
    this.owner = this.mySide();
    this._lastHitSent = performance.now();
    this.send({
      k: 'h', sv: isServe ? 1 : 0,
      // v3.7.2-NETAAA · T3: hitSeq de sesión — el receptor descarta golpeos
      // ATRASADOS (reenvío v1 a 30 Hz sobre enlace congestionado). Builds
      // viejos no lo envían y el gate del receptor sólo actúa con campo.
      hs: ++this._hitSeq,
      p: NetLink.posToNet(g.ball.pos),
      v: NetLink.rawPos(g.ball.vel),
      s: [+g.ball.spin.x.toFixed(2), +g.ball.spin.y.toFixed(2), +g.ball.spin.z.toFixed(2)],
      // FASE 251 · DOBLES · mv=1 «soy tu COMPAÑERO»: el receptor aplica la
      // involución R al wire pre-espejado (marco compartido). El 1v1 y los
      // rivales del lado contrario van con mv=0 (identidad+Y, como siempre).
      mv: (this.game && this.game.doblesNet && this.game._dbMiSlot() === 'mate') ? 1 : 0,
    });
  }

  sendRematch() { this.send({ k: 'r' }); }
  sendMode(md) { this.send({ k: 'm', md }); }
  /** r84 · DUELOS LOCOS: aviso FIABLE de «disparé mi poder» (solo UX en
   *  el receptor; el efecto real viaja por pose/HIT — §DUELOS en c12). */
  sendDueloPower(id) { this.sendRel({ k: 'pow', p: id }); }

  /* --------------- recepción --------------- */
  onData(d, cIn) {
    if (!d || typeof d !== 'object') return;
    // r140 · GUARDIA DE SESIÓN (5ª pasada multi-agente): las entregas
    // tardías tras el teardown (WebRTC drena los encolados al cerrar) no
    // tocan el juego — espejo de la guardia r132·9ª de _onRel, que sólo
    // cubría el canal reliable. Sólo 'bye' pasa (anuncia la despedida).
    if (!this.online && d.k !== 'bye') return;
    // v3.6.71 · r79: señalización y control del transporte v2 (por la
    // DataConnection PeerJS o por el canal reliable propio, mismo formato)
    if (d.k === 'sdp') { this._v2RemoteDesc(d.d); return; }
    if (d.k === 'ice') { this._onIce(d.c); return; }
    // FASE 251 · DOBLES · sala de 4: roster difundido por el anfitrión y
    // señalización de la malla reenviada (from = peerId del emisor real).
    if (d.t === 'roster') { this.game?.onDoblesRoster?.(Array.isArray(d.ms) ? d.ms : [], d.hostId || ''); return; }
    if (d.t === 'sig') { this.game?.onDoblesSig?.(String(d.from || ''), d.pay); return; }
    if (d.t === 'hi') {
      // FASE 251 · el saludo llega por CUALQUIER conn de sala (en dobles4
      // el anfitrión no tiene this.conn: mapea por la conn entrante)
      const pidHi = (cIn && cIn.peer) || (this.conn && this.conn.peer);
      if (this.role === 'host' && pidHi && d.n) {
        this._guestNames.set(pidHi, String(d.n).slice(0, 16));
        if ((this._salaMax || 2) > 2) {
          this.broadcastSala({ t: 'roster', ms: this._rosterMS(), hostId: this.peer ? this.peer.id : '' });
          this.game?.onDoblesRoster?.(this._rosterMS(), this.peer ? this.peer.id : '');
        }
      }
      // AVT5 · fase 323 · el avatar 3D equipado del peer (lo verá SU rival)
      if (d.av) {
        this._av3Peer = String(d.av).slice(0, 16);
        try { this.game?.onPeerAvatar3D?.(this._av3Peer); } catch { /* */ }
      }
      return;
    }
    if (d.t === 'av3') {
      // AVT5 · fase 323 · reenvío del avatar 3D equipado (al equipar)
      const av3N = String(d.av || '').slice(0, 16);
      if (av3N) {
        this._av3Peer = av3N;
        try { this.game?.onPeerAvatar3D?.(av3N); } catch { /* */ }
      }
      return;
    }
    if (d.k === 'resync-bc' && d.m) {
      // FASE 251 · DOBLES 4 · resync del anfitrión por broadcast de sala
      if (this.role === 'guest') this._applyResync(d.m);
      return;
    }
    if (d.t === 'modo' && this.role === 'guest' && d.salaSolo) {
      // el anfitrión me aceptó como invitado EXTRA de una sala dobles4:
      // aborto el transporte de partida que el open pudo haber armado y
      // paso a miembro de sala (la malla tomará el mando del juego).
      this._salaSolo = true;
      try { if (this._pc) { this._pc.close(); } } catch { /* */ }
      this._pc = null; this._fast = null; this._rel = null;
      this._fastOpen = false; this._relOpen = false;
      this.v2 = 'fail';
      this.setStatus('online', T('opp_connected'));
      this.game?.onSalaSoloLista?.();
      return;
    }
    // v3.6.74 · r82 · paquete fast encapsulado por el TÚNEL PeerJS: mismo
    // camino que un paquete del DataChannel propio (binario intacto)
    if (d.k === 'f2' && d.b) {
      let b = d.b;
      if (!(b instanceof ArrayBuffer) && b.buffer) {
        b = b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
      }
      if (b instanceof ArrayBuffer) this._onFast(b);
      return;
    }
    switch (d.k) {
      case 'hello2': case 'tick2': case 'tock2': case 'ready2':
      case 'mstart': case 'claim': case 'ack': case 'resync': case 'resync-req':
      case 'pause': case 'resume': case 'mend': case 'v2off': case 'hallv':
      // r140 · 'pow' AÑADIDO al routing: los poderes de DUELOS viajan por
      // sendRel (canal fiable → onData) y aquí se DESCARTABAN — el arnés
      // antiguo entregaba el rel directamente a _onRel y enmascaraba el
      // bug: en producción el rival jamás veía el poder del otro (r84).
      // r141 · 'ice-restart': el aviso de reparación ICE extiende el
      // régimen de silencio del RECEPTOR (25 s) mientras dura el apretón.
      case 'pow': case 'ice-restart': case 'av3':
        this._onRel(d);
        return;
    }
    if (d.k === 'p') {
      // r140 · el tráfico v1 PRUEBA VIDA: la frescura del watchdog (r112)
      // sólo la escribía _onRel — tras un _v2Fail a v1 la partida moría a
      // los ~12 s con el rival vivo emitiendo 'p'/'h' a 30 Hz (el objetivo
      // declarado de r132·11ª, «degrada LIMPIO a v1», era falso).
      this._lastRelAt = performance.now();
      // r132 · F: sub-campos validados en la frontera (arrOk) — la muestra
      // corrupta se descarta entera y no entra en estado del juego
      if (d.pad && NetLink.arrOk(d.pad, 7)) {
        // v2.91: se guarda TAMBIÉN la muestra anterior para estimar la
        // velocidad de la pala rival (muerte adelantada suave)
        if (this.remotePaddle) this._padPrev = this.remotePaddle;
        this.remotePaddle = { p: d.pad.slice(0, 3), q: d.pad.slice(3, 7), t: performance.now() };
      }
      if (d.b && NetLink.arrOk(d.b.p, 3) && NetLink.arrOk(d.b.v, 3)) {
        this.remoteBall = d.b;
        this.remoteBallT = performance.now();
      }
      if (Array.isArray(d.e) && d.e.length) {
        const evs = d.e.filter((ev) => Array.isArray(ev) && ev.length >= 4 &&
          typeof ev[0] === 'string' &&
          [1, 2, 3].every((i) => typeof ev[i] === 'number' && Number.isFinite(ev[i])));
        if (evs.length) this._inEvs.push(...evs);
      }
      // r140 · el sync v1 es ESPEJO DEL ANFITRIÓN: sólo el invitado lo
      // aplica — sin este gate, un {k:'p', y:…} del invitado envenenaba
      // las reglas del ANFITRÍO (árbitro) y podía forjar fin de partida
      // + ELO (st='over' dispara recordMatch). La frontera vive en
      // applySync (whitelist completa, abajo).
      if (d.y && this.role === 'guest') this.applySync(d.y);
      return;
    }
    if (d.k === 'h') {
      // r140 · vida v1 también en los golpeos (mismo motivo que 'p')
      this._lastRelAt = performance.now();
      // v3.7.2-NETAAA · T3: hitSeq — un golpeo ATRASADO (reenvío v1 tras
      // congestión) jamás teletransporta la bola atrás ni resucita un HELD.
      if (Number.isFinite(d.hs)) {
        if (d.hs <= this._lastRecvHitSeq) return;
        this._lastRecvHitSeq = d.hs;
      }
      // v2.25: solo el anfitrión encola golpeos para validarlos. En el
      // invitado un golpeo del anfitrión significa "la bola ahora es suya":
      // se cambia el dueño AL INSTANTE (sin esperar al siguiente sync) y no
      // se encola (antes crecía sin límite en el invitado: fuga de memoria).
      // v2.51: la bola del golpeo se aplica INMEDIATAMENTE (posición,
      // velocidad y spin del paquete) — antes el invitado mostraba la bola
      // congelada hasta el siguiente paquete 'p' (hasta 50 ms de bola muerta
      // en cada golpeo del anfitrión).
      if (this.role === 'host') {
        // r132 · F: sólo se encola golpeo con geometría sana (el legítimo
        // SIEMPRE la lleva — sendHit manda p/v incondicionalmente)
        // FASE 251 · DOBLES · sello del EMISOR: el pid alimenta el slot
        // ITTF ('mate'/'ai'/'ai2') que drainNetwork anota en el árbitro.
        if (NetLink.arrOk(d.p, 3) && NetLink.arrOk(d.v, 3)) {
          d._dbPid = (cIn && cIn.peer) || '';
          this._pendingHits.push(d);
        }
      }
      else {
        if (this.owner !== 'host') this.owner = 'host';
        const g = this.game;
        if (g && NetLink.arrOk(d.p, 3) && NetLink.arrOk(d.v, 3)) {
          NetLink.posFromNet(d.p, g.ball.pos);
          NetLink.vecFromNet(d.v, g.ball.vel);
          if (NetLink.arrOk(d.s, 3)) NetLink.spinFromNet(d.s, g.ball.spin);
          this.remoteBall = { p: d.p.slice(), v: d.v.slice(),
            s: NetLink.arrOk(d.s, 3) ? d.s.slice() : null };
          this.remoteBallT = performance.now();
        }
      }
      return;
    }
    if (d.k === 'r') {    // el invitado pide revancha
      // r142 · 'r' y 'm' son VIDA REAL del par: se retornaban SIN sellar
      // _lastRelAt — el anfitrión procesaba la revancha, emitía el mstart
      // y MORÍA IGUAL a los 12 s (invitado con cuenta atrás huérfana:
      // partida zombi asimétrica en el filo del watchdog).
      this._lastRelAt = performance.now();
      // r75 · v3.6.166 · GUARDA ANTI DOBLE ARRANQUE (el saque fantasma de
      // la segunda partida): la revancha de AMBOS pulsada casi a la vez
      // dispara DOS mstart con startAt distintos (el propio del anfitrión
      // y el del 'r' que llega ~RTT después) — dos resetMatch encadenados
      // y el saque/bola desacollados («yo tenía que sacar y la bola la
      // tenía el rival»). Una sola partida nueva por ventana: si hay un
      // mstart en los últimos 8 s o el partido está vivo (serve/rally),
      // el pedido que llega tarde se IGNORA — el mstart en vuelo manda.
      const st = this.game && this.game.rules ? this.game.rules.state : '';
      const enMarcha = st === 'rally' || st === 'serve';
      const recien = performance.now() - (this._mstartAt || 0) < 8000;
      if (this.role === 'host' && !recien && !enMarcha) this.game.startOnlineMatch();
      return;
    }
    if (d.k === 'm') {
      this._lastRelAt = performance.now();   // r142 · vida real (ver 'r')
      if (this.role === 'host' && (d.md === 'match' || d.md === 'survival')) {
        this.game.switchMode(d.md);
        // r131 · FIX #11 (6ª auditoría · código no auditado): ECO DE MODO —
        // el 'm' sólo viaja del que PIDE: el anfitrión cambiaba en LOCAL y
        // el invitado que pidió SUPERVIVENCIA jamás recibía confirmación
        // (seguía en PARTIDO: cartel, voz y modo divergían entre extremos).
        // El eco reutiliza la rama espejo del invitado (FASE 144). Sin
        // bucle: el invitado no re-envía y la guardia mode===mode de
        // switchMode filtra los repetidos (arnés R1-R4).
        this.sendMode(d.md);
        // r143 · SUPERVIVENCIA sin ancla de saque: no hay mstart (va por
        // 'm') y cada extremo nacía con SU sacador local ('player'
        // hardcode en c06:272) → DOS bolas HELD, ningún saque, y sin cura
        // (la supervivencia está excluida de claims y del auto-resync del
        // mstart). El resync del anfitrión re-ancla al invitado (fs/go/sv/
        // rs/sh) — el reliable garantiza que llegue DESPUÉS del propio 'm'.
        if (d.md === 'survival') this._sendResync();
      } else if (this.role === 'guest' && d.md === 'survival') {
        // v3.6.142 · FASE 144 · el anfitrión arrancó SUPERVIVENCIA: el
        // invitado cambia SU modo en espejo (antes el mensaje sólo lo
        // entendía el anfitrión — la supervivencia online quedaba muerta
        // si la pedía el anfitrión). El estado de la partida vive en el
        // sync; esto alinea modo, cartel y voz en el extremo invitado.
        this.game.switchMode('survival');
      }
      return;
    }
    if (d.k === 'bye') this.onPeerGone(T('peer_closed'));
  }

  /** Estado del partido recibido del anfitrión (reglas sombra).
   *  v2.25 · SINCRONÍA POR PUNTO DE VISTA: el anfitrión etiqueta TODO desde
   *  su perspectiva ('player'=anfitrión, 'ai'=invitado). En el invitado esas
   *  etiquetas significan lo contrario ('player' soy YO), así que se
   *  intercambian marcador y sacador y se remapea el ganador. Antes el
   *  invitado veía el marcador invertido, sostenía la bola cuando sacaba el
   *  rival y celebraba los puntos del otro. Los MENSAJES del anfitrión están
   *  en su perspectiva: se regeneran localmente, nunca se copian. */
  applySync(y) {
    const g = this.game;
    if (!g || !g.rules) return;
    // r140 · FRONTERA DEL SYNC v1 (5ª pasada multi-agente): r132 saneó
    // pad/b/e pero el paquete `y` entraba EN CRUDO — un peer corrupto
    // escribía state/marcador/bestOf arbitrarios y forjaba fin de partida
    // con ELO PERSISTIDO (st='over' + wn). Whitelist igual que
    // _applyResync (r132·8ª): dominio de st, números finitos acotados,
    // etiquetas de dominio y ganador COHERENTE con el marcador espejado.
    const ST_OK = { serve: 1, rally: 1, point: 1, over: 1 };
    // r141 · N6 (convergencia): ENTEROS (rh/bo fraccionarios minteaban la
    // lógica de rotación) y ow de dominio REAL v1 ['host','guest'] —
    // 'player'/'ai' jamás los produce un build legítimo.
    const num = (v, max) => (Number.isInteger(v) &&
      v >= 0 && v <= max) ? v : null;
    const et = (v, ok, dflt) => (ok.includes(v) ? v : dflt);
    const sp = num(y.sp, 99), sa = num(y.sa, 99);
    if (!y.st || !ST_OK[y.st] || sp === null || sa === null) return;
    const wn = et(y.wn, ['player', 'ai'], '');
    // el fin de partido declarado debe cuadrar con el marcador (el
    // ganador va arriba — un 'over' imposible no celebra ni puntúa ELO)
    const wnSano = !wn || (y.st !== 'over') ||
      (wn === 'player' ? sp > sa : sa > sp);
    y = {
      st: y.st, sp, sa,
      sv: et(y.sv, ['player', 'ai'], 'player'),
      ss: et(y.ss, ['player', 'mate', 'ai', 'ai2'], ''),
      ow: et(y.ow, ['host', 'guest'], 'host'),
      md: et(y.md, ['match', 'survival', 'duelos'], 'match'),
      rh: num(y.rh, 999) || 0, bo: num(y.bo, 5) || 1,
      gp: num(y.gp, 5) || 0, ga: num(y.ga, 5) || 0,
      wn: wnSano ? wn : '',
      pt: y.pt && typeof y.pt === 'object' ? {
        w: et(y.pt.w, ['player', 'ai'], 'ai'),
        c: typeof y.pt.c === 'string' ? y.pt.c.slice(0, 32) : '',
        rh: num(y.pt.rh, 999) || 0,
      } : null,
      rt: typeof y.rt === 'string' ? y.rt.slice(0, 32) : null,
      gw: y.gw && typeof y.gw === 'object' ? {
        w: et(y.gw.w, ['player', 'ai'], 'ai'),
        p: num(y.gw.p, 99) || 0, q: num(y.gw.q, 99) || 0,
      } : null,
    };
    const r = g.rules;
    // v2.51 · ANTI-FLAP: tras un golpeo propio el invitado RECLAMA la bola
    // (owner='guest' en sendHit). El sync del anfitrión todavía lleva su
    // ow='host' ANTIGUO durante ~RTT+50 ms; aceptarlo anulaba el golpeo:
    // la bola saltaba de mi simulación a su emisión atrasada y volvía
    // (movimiento caótico en cada intercambio). Con un claim local reciente
    // y en rallye, se ignora el ow='host' hasta que el anfitrión confirma
    // ('guest') o el estado cambia (la autoridad del árbitro manda siempre
    // fuera de 'rally').
    const localClaim = this.role === 'guest' && this.owner === 'guest' &&
      r.state === 'rally' && this._lastHitSent &&
      (performance.now() - this._lastHitSent) < 600;
    if (y.ow === 'guest' || !localClaim) this.owner = y.ow || 'host';
    const guest = this.role === 'guest';
    const my = guest ? y.sa : y.sp;        // MI marcador
    const op = guest ? y.sp : y.sa;        // el del rival
    const srv = (guest ? y.sv === 'ai' : y.sv === 'player') ? 'player' : 'ai';
    // FASE 251 · DOBLES · slot sacador con PERSPECTIVA: el 'player' del
    // anfitrión es SU humano (para el invitado = 'mate') y su 'mate' es el
    // invitado (= 'player'). Los slots de IA son posición compartida.
    if (y.ss) {
      r.nextServerSlot = guest
        ? (y.ss === 'player' ? 'mate' : y.ss === 'mate' ? 'player' : y.ss)
        : y.ss;
    }
    const prevMy = r.scorePlayer, prevOp = r.scoreAi;
    const prevState = r.state, prevMode = r.mode;
    r.state = y.st; r.server = srv;
    r.scorePlayer = my; r.scoreAi = op;
    r.mode = y.md; r.rallyHits = y.rh || 0;
    // v3.6.29: la serie del anfitrión se espeja CON PERSPECTIVA (gp es suyo)
    r.bestOf = y.bo || 1;
    r.gamesPlayer = guest ? (y.ga || 0) : (y.gp || 0);
    r.gamesAi = guest ? (y.gp || 0) : (y.ga || 0);
    g.mode = y.md; g.pendingMode = y.md;
    if (y.pt) this.lastPoint = y.pt;
    if (y.rt) this.lastRetry = y.rt;
    if (y.gw) this.lastGame = y.gw;

    // ---- MENSAJES LOCALES (perspectiva propia; nunca el texto del rival) --
    if (r.state === 'point' && this.lastPoint) {
      const lp = this.lastPoint;
      const wLocal = guest ? (lp.w === 'player' ? 'ai' : 'player') : lp.w;
      const c = T('cause_' + NetLink.remapCause(lp.c, guest), { opp: r.opp() });
      const rallyTxt = lp.rh >= 6 ? T('rally_suffix', { n: lp.rh }) : '';
      r.message = wLocal === 'player'
        ? T('point_you', { cause: c, rally: rallyTxt })
        : T('point_opp', { opp: r.opp(), cause: c, rally: rallyTxt });
    } else if (r.state === 'serve') {
      if (this.lastRetry) r.message = T('retry_serve', { cause: T('cause_' + this.lastRetry, { opp: r.opp() }) });
      else r.message = srv === 'player'
        ? T('serve_go')
        : T('serve_opp', { opp: r.opp() });
    } else if (r.state === 'over') {
      const won = my > op;
      // v2.26/2.27: mensajes alineados con los carteles oficiales, en el idioma local
      // v3.6.29 · MEJOR DE 3: el cierre anuncia el ENFRENTAMIENTO completo
      r.message = (r.bestOf > 1 && r.mode === 'match')
        ? (won
          ? T('over_win_bo', { p: my, q: op, a: r.gamesPlayer, b: r.gamesAi })
          : T('over_lose_bo', { opp: r.opp(), p: my, q: op, a: r.gamesPlayer, b: r.gamesAi }))
        : (won
          ? T('over_win', { p: my, q: op })
          : T('over_lose', { p: my, q: op }));
    }
    if (r.state !== 'point') this.lastPoint = null;
    if (r.state !== 'serve') this.lastRetry = null;

    // ---- SONIDO/MEGAFONÍA LOCAL (el invitado antes callaba en online) -----
    const OHH_CAUSES = NetLink.OHH_CAUSES;
    if ((my !== prevMy || op !== prevOp) && r.state !== 'over') {
      const iWon = my > prevMy;
      g.audio.point(iWon);
      if (iWon) g.audio.applause(false);
      else if (this.lastPoint?.c && OHH_CAUSES.has(this.lastPoint.c)) g.audio.ohh();
      if (g.renderer.xr.isPresenting) {
        g.haptic(g.paddleHand, iWon ? 0.85 : 0.4, iWon ? 110 : 60);
      }
    }
    if (r.state === 'serve' && prevState !== 'serve' && r.mode !== 'survival' && !this.lastGame) {
      g.audio.announce(T('ann_score', { p: r.scorePlayer, q: r.scoreAi,
        who: srv === 'player' ? T('who_you') : T('opp_rival') }));
    }
    // v3.6.29 · MEJOR DE 3: fin de juego SIN fin del enfrentamiento — el
    // anfitrión lo señala con gw (una sola vez, como pt/rt); el invitado lo
    // anuncia en SU idioma y SU perspectiva y consume la señal.
    if (r.state === 'serve' && this.lastGame && r.mode === 'match' && r.bestOf > 1) {
      const gw = this.lastGame;
      const wLocal = guest ? (gw.w === 'player' ? 'ai' : 'player') : gw.w;
      const pL = guest ? gw.q : gw.p;
      const qL = guest ? gw.p : gw.q;
      g.audio.announce(wLocal === 'player'
        ? T('ann_game_you', { p: pL, q: qL, a: r.gamesPlayer, b: r.gamesAi })
        : T('ann_game_opp', { opp: r.opp(), p: pL, q: qL, a: r.gamesPlayer, b: r.gamesAi }), true);
      this.lastGame = null;
    }
    if (r.state !== 'serve') this.lastGame = null;
    if (prevMode !== r.mode && (r.mode === 'match' || r.mode === 'survival')) {
      g.audio.announce(r.mode === 'survival' ? T('mode_survival') : T('mode_match'), true);
    }

    // ---- FIN DE PARTIDO con perspectiva remapeada ----
    if (y.st === 'over' && y.wn) {
      const k = `${y.wn}|${my}-${op}`;
      if (k !== this._overKey) {
        this._overKey = k;
        const iWon = guest ? y.wn === 'ai' : y.wn === 'player';
        g.startFanfare(iWon);
        g.audio.applause(iWon);
        g.audio.announce(iWon
          ? T('ann_victory', { p: r.scorePlayer, q: r.scoreAi })
          : T('ann_match_end', { opp: r.opp(), p: r.scoreAi, q: r.scorePlayer }), true);
        // M4 (r118) · ELO P2P: duelo humano — K=32 y rival SIMÉTRICO
        // (oppElo = tu propio ELO: esperado 0,5; ganar +16, perder −16).
        // Sin protocolo nuevo: el ELO del remoto viajará cuando el dueño
        // quiera (hoy la paridad simétrica es honesta y estable).
        try {
          g.celebrate(g.stats.recordMatch(iWon, g.difficulty,
            { modo: 'p2p', oppElo: g.stats.data.elo }));
        } catch (eEL) {
          g.celebrate(g.stats.recordMatch(iWon, g.difficulty));
        }
        g.emitStats();
      }
    } else {
      this._overKey = '';
    }
  }

  /** Aplica la bola recibida por red (solo cuando el dueño es el rival).
   *  v3.6.71 · r79: con transporte v2 la bola rival NO llega por stream —
   *  la simula el fantasma con la física real (devuelve false siempre). */
  applyBallStream(ball, dt) {
    if (this.v2 === 'ok') return false;
    const s = this.remoteBall;
    if (!s) return false;
    const tmp = this._tv || (this._tv = new THREE.Vector3());
    const tvv = this._tv2 || (this._tv2 = new THREE.Vector3());
    const age = Math.min(0.22, Math.max(0, (performance.now() - this.remoteBallT) / 1000));
    // FASE 251 · DOBLES · dbRaw: la pos v1 llega pre-espejada (posToNet) —
    // el compañero del mismo lado aplica la involución R para recuperar el
    // marco compartido; la velocidad/spin v1 viajan CRUDOS → sin espejo.
    if (this.dbRaw) {
      tmp.set(-s.p[0], s.p[1] + DIMS.tableTopY, -3.2 - s.p[2]);
      tvv.set(s.v[0], s.v[1], s.v[2]);
    } else {
      NetLink.posFromNet(s.p, tmp);
      NetLink.vecFromNet(s.v, tvv);
    }
    // cinemática EXACTA: p += v·age + ½g·age² con la velocidad SIN tocar;
    // después v += g·age (v2.91: el orden equivocado aplicaba 1,5 g)
    tmp.addScaledVector(tvv, age);
    tmp.y += 0.5 * DIMS.gravity * age * age;
    tvv.y += DIMS.gravity * age;
    const f = 1 - Math.exp(-20 * dt);
    ball.pos.lerp(tmp, f);
    ball.vel.lerp(tvv, 1 - Math.exp(-14 * dt));
    if (s.s) NetLink.spinFromNet(s.s, ball.spin);   // v2.25: spin espejado
    return true;
  }

  /** Host: aplica golpeos pendientes del invitado; ambos: suena la bola rival. */
  drainNetwork(game) {
    // eventos del rival (botes/red/suelo): al marco LOCAL
    if (this._inEvs.length) {
      const C = NetLink.TABLE_CZ;
      const T = DIMS.tableTopY;
      const evs = this._inEvs; this._inEvs = [];
      for (const [t, x, y, z] of evs) {
        // v2.91: espejo + reanclar la Y al TAPALETTE propio (y + T)
        // FASE 251 · DOBLES · dbRaw: el wire v1 de eventos viaja CRUDO y
        // el compañero del mismo lado comparte el marco del emisor —
        // identidad en x/z (solo re-anclar la Y al tapete propio).
        const lx = this.dbRaw ? x : -x;
        const ly = y + T;
        const lz = this.dbRaw ? z : -3.2 - z;
        const pos = new THREE.Vector3(lx, ly, lz);
        // v2.51: remote:true — marca los eventos REENVIADOS para que
        // collectEvents NO los mande otra vez por la red (eco infinito)
        if (t === 'T') game.events.push({ type: 'table', side: lz > C ? 'player' : 'ai', speed: 1.5, pos, remote: true });
        else if (t === 'N') game.events.push({ type: 'net', speed: 1.5, pos, remote: true });
        else if (t === 'F') game.events.push({ type: 'floor', speed: 1.5, pos, remote: true });
        else if (t === 'W') game.events.push({ type: 'wall', speed: 1.5, pos, remote: true });
      }
    }
    // golpeos del rival (solo el anfitrión valida y puntúa)
    if (this.role === 'host' && this._pendingHits.length) {
      const hits = this._pendingHits; this._pendingHits = [];
      // r140 · CADENCIA v1 (5ª pasada multi-agente): el flood de {k:'h'}
      // con geometría válida reglaba puntos por «doble golpe» (el 2º
      // golpeo consecutivo es falta) e inflaba rallySeq con beginServeRally
      // repetido. ≥150 ms entre golpeos y ≤2 por frame — un humano real no
      // golpea más rápido.
      let vistos = 0;
      for (const h of hits) {
        if (++vistos > 2) break;
        const nowHl = performance.now();
        if (nowHl - (this._lastNetHitT || 0) < 150) continue;
        this._lastNetHitT = nowHl;
        const g = game;
        // v2.51: un golpeo del rival SOLO es procesable en rallye, o en
        // saque si se declara como tal (sv=1). En 'point'/'over' el golpeo
        // llega atrasado: se descarta sin teleportar la bola ni robar el
        // dueño (antes desplazaba la bola a una posición fantasma).
        const st = g.rules.state;
        if (st !== 'rally' && !(st === 'serve' && h.sv)) continue;
        // r132 · F: geometría validada también aquí (redundante con la
        // frontera del onData: defensa en profundidad)
        if (!NetLink.arrOk(h.p, 3) || !NetLink.arrOk(h.v, 3)) continue;
        // FASE 251 · DOBLES · la vista la declara el EMISOR (mv): su
        // compañero de lado aplica la involución R al wire pre-espejado;
        // el rival del lado contrario y el 1v1 leen identidad+Y. La MISMA
        // regla unifica el Modo A (siempre mv=1) y el Modo B (por slot).
        const invol = h.mv === 1 || (h.mv === undefined && this.dbRaw);
        if (invol) {
          g.ball.pos.set(-h.p[0], h.p[1] + DIMS.tableTopY, -3.2 - h.p[2]);
          g.ball.vel.set(h.v[0], h.v[1], h.v[2]);
          if (h.s) g.ball.spin.set(h.s[0], h.s[1], h.s[2]);
        } else {
          NetLink.posFromNet(h.p, g.ball.pos);
          NetLink.vecFromNet(h.v, g.ball.vel);
          if (h.s) NetLink.spinFromNet(h.s, g.ball.spin);   // v2.25: espejado
        }
        this.owner = 'guest';
        g.audio.paddle(
          THREE.MathUtils.clamp(g.ball.pos.x / 2.5, -1, 1),
          Math.min(1, g.ball.vel.length() / 9),
        );
        g.haptic(g.paddleHand, 0.3, 40);
        // FASE 251 · DOBLES · slot ITTF por EMISOR: pid → slot de la malla
        // ('mate'/'ai'/'ai2'); Modo A (sin malla): el remoto es el mate; 1v1: 'ai'.
        const slH = (this.game && this.game.mesh && h._dbPid)
          ? (this.game.mesh.slotDePid(h._dbPid) || 'mate')
          : (this.dbRaw ? 'mate' : 'ai');
        if (h.sv) g.rules.beginServeRally(slH === 'mate' ? 'player' : 'ai', slH);
        else g.processIntents(g.rules.registerPaddleHit(
          slH === 'mate' ? 'player' : 'ai', true, slH));
      }
    }
  }

  /* =====================================================================
   *  v3.6.71 · r79 — CRAZY LINK v2 · TRANSPORTE BINARIO DE DOBLE CANAL
   *  Spec «Netcode multijugador online — Ping Pong VR (WebXR)» v1.0:
   *    · El GOLPE PROPIO es sagrado: colisión local, sonido y háptica en
   *      el mismo frame; la red nunca la retrasa.
   *    · AUTORIDAD POR MITAD DE MESA: quien tiene la bola en su mitad
   *      decide botes/fallos/puntos; traspaso (BALL_HANDOFF) al cruzar
   *      la red limpiamente; autoridad provisional a los 300 ms.
   *    · Puntos por POINT_CLAIM → POINT_ACK (rallyId = totalPoints) y
   *      RESYNC_STATE del anfitrión como árbitro final.
   *    · Reloj compartido (ancla gruesa por reliable + refinado NTP por
   *      la cabecera fast), jitter buffer del avatar y validación.
   *  PeerJS sigue siendo la SALA (código, presencia, voz) y además el
   *  canal de SEÑALIZACIÓN (SDP/ICE) de una RTCPeerConnection propia con
   *  dos DataChannels: fast {ordered:false, maxRetransmits:0} (tipo UDP)
   *  y reliable {ordered:true} (control JSON, mensajes raros).
   *  Si la subida falla → degradación HONESTA al modo v1 (30 Hz JSON).
   *  ===================================================================== */

  /* r125 · P4 — ICE para la PRIMERA PARTIDA REAL sobre internet:
   *  · LOCAL (fallback inmediato): STUN Google + Cloudflare. El TURN público
   *    OpenRelay/metered.ca que ocupaba este sitio está MUERTO y las
   *    credenciales fijas jamás deben vivir en código público — fuera.
   *  · REMOTO: el worker crazypp-tele sirve /api/ice con TURN de Cloudflare
   *    Realtime (credenciales efímeras, TTL 6 h). ICE_ASYNC() lo consulta
   *    (tope 4 s) y cachea 4 min; worker caído → STUN local honesto.
   *  El túnel PeerJS r82 queda como última red de emergencia (intacto).
   *  ICE_CFG() se conserva: es el fallback local y lo usan los tests. */
  static ICE_CFG() {
    return {
      iceServers: [
        { urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] },
      ],
      iceCandidatePoolSize: 4,
    };
  }

  static ICE_REM_TTL = 4 * 60 * 1000;   // caché de la respuesta del worker
  static ICE_FAIL_TTL = 60 * 1000;      // si el worker falla, no martillear
  static _iceRem = null;                // cfg remoto sano (caché)
  static _iceRemT0 = 0;
  static _iceFailT0 = 0;

  /** base del worker: PP_ICE_ENDPOINT manda (QA/banco); si no, se deriva
   *  del endpoint de telemetría (mismo worker): /api/tele → /api — hermana
   *  de c09c.base(). '' = sin worker → STUN local. */
  static _iceBase() {
    try {
      if (typeof globalThis !== 'undefined' && globalThis.PP_ICE_ENDPOINT) {
        return String(globalThis.PP_ICE_ENDPOINT).replace(/\/+$/, '');
      }
      const ep = (typeof globalThis !== 'undefined' && globalThis.PP_TELEMETRY_ENDPOINT) || '';
      if (!ep) return '';
      const m = ep.match(/^(.*\/)api\/tele\/?$/);
      return m ? m[1] + 'api' : '';
    } catch { return ''; }
  }

  /** cinturón Y tirantes del lado juego: urls válidas, sin :53 (los
   *  navegadores lo bloquean — nota oficial CF), TURN sin credencial fuera. */
  static _sanearICE(lista) {
    if (!Array.isArray(lista)) return [];
    const fuera = [];
    for (const s of lista) {
      if (!s || !Array.isArray(s.urls)) continue;
      const urls = s.urls.filter((u) =>
        typeof u === 'string' && /^(stun|turn|turns):/.test(u) && !/:53(\?|$)/.test(u));
      if (!urls.length) continue;
      if (/^turn/.test(urls[0]) &&
          (typeof s.username !== 'string' || !s.username ||
           typeof s.credential !== 'string' || !s.credential)) continue;
      const limpio = { urls };
      if (typeof s.username === 'string' && s.username) limpio.username = s.username;
      if (typeof s.credential === 'string' && s.credential) limpio.credential = s.credential;
      fuera.push(limpio);
    }
    return fuera;
  }

  /** cfg para RTCPeerConnection: remoto fresco si hay; STUN local si no. */
  static async ICE_ASYNC() {
    const ahora = Date.now();
    if (NetLink._iceRem && ahora - NetLink._iceRemT0 < NetLink.ICE_REM_TTL) return NetLink._iceRem;
    if (NetLink._iceFailT0 && ahora - NetLink._iceFailT0 < NetLink.ICE_FAIL_TTL) return NetLink.ICE_CFG();
    const base = NetLink._iceBase();
    if (!base) return NetLink.ICE_CFG();
    try {
      const ctl = (typeof AbortSignal !== 'undefined' && AbortSignal.timeout) ? AbortSignal.timeout(4000) : undefined;
      const iceUrl = /\/api$/i.test(base) ? (base + '/ice') : (base + '/api/ice');
      const r = await fetch(iceUrl, { signal: ctl });
      if (!r.ok) throw new Error('http ' + r.status);
      const j = await r.json();
      const servs = NetLink._sanearICE(j && j.iceServers);
      if (!servs.length) throw new Error('sin iceServers');
      const cfg = { iceServers: servs, iceCandidatePoolSize: 4 };
      NetLink._iceRem = cfg; NetLink._iceRemT0 = ahora; NetLink._iceFailT0 = 0;
      return cfg;
    } catch {
      NetLink._iceFailT0 = ahora;
      return NetLink.ICE_CFG();
    }
  }

  /** FASE 0 · subida del transporte. El INVITADO ofrece; el anfitrión
   *  responde; el ICE viaja por la DataConnection PeerJS existente. */
  startV2() {
    if (typeof PPNET === 'undefined' || typeof RTCPeerConnection === 'undefined') {
      this._v2Fail(T('net_legacy'));           // sin piezas: v1 honesto
      return;
    }
    this.v2 = 'pending';                        // pending|ok|fail
    this._pc = null; this._fast = null; this._rel = null;
    this._fastOpen = false; this._relOpen = false;
    this._seq = (Math.random() * 0xffff) | 0;
    this._ackP = 0; this._ackBits = 0;
    this._ackInit = false;                      // r37: ack SOLO avanza
    this._echoTime = 0; this._echoAt = 0;       // eco del último paquete recibido
    this._pend = [];                            // eventos pendientes de ack
    this._evId = 1;
    this._fastIn = [];                          // eventos entrantes a drenar
    this._seenEv = new Map();                   // dedupe por eventId
    this._recvRing = [];                        // seqs recibidos (pérdida)
    this._recvHist = [];                        // seqs recibidos (ack/ackBits)
    this._lastPoseAt = 0;                       // frescura del avatar
    this._gaps = 0; this._recvs = 0;
    this._poseAcc = 0; this._snapAcc = 0;
    this._poseHz = PPNET.VP.POSE_HZ;
    // r77 · FASE 173 · GARANTÍA DE RED: salud del túnel (ventanas de 2 s
    // para subir 30→60 Hz) y latido de QoS (net_qos cada 60 s en partida)
    this._tunT = 0; this._tunSalud = 0; this._qosAcc = 0;
    // r43 · BÚFER DE TX REUTILIZADO: antes cada paquete (60 pose + ~20 snap
    // por segundo) nacía en un `new ArrayBuffer(1200)` y viajaba con un
    // `buf.slice()` — ~160 allocations + copias por segundo ALIMENTANDO AL
    // GC en plena partida: los micro-parones del Quest («a trompicones»).
    // Ahora el códec escribe SIEMPRE aquí y se envía una VISTA (n bytes;
    // RTCDataChannel.send copia la vista de forma síncrona: reutilizar el
    // búfer es seguro). El túnel PeerJS conserva el slice (serializa).
    this._txBuf = new ArrayBuffer(PPNET.VP.MAX_PKT);
    this._lossLowT = 0; this._degraded = false;
    this._lastFastAt = 0; this._iceRestarts = 0;
    // r130·3 · FIX FUGA DE SESIÓN (bug #6 de la 3ª auditoría): startV2
    // re-inicializa casi todo, pero estos sellos de la sesión ANTERIOR
    // sobrevivían al teardown y contaminaban la partida nueva:
    //  · _mstartAt → mstartReciente()/guardia del 'r' (c09:660) suprimía el
    //    mstart de la SESIÓN 2 durante 8 s tras el último mstart de la
    //    sesión 1 («creo la sala nueva, le doy a jugar y no pasa nada» — el
    //    rival espera un arranque que el anfitrión silencia).
    //  · _lastIceTry → reinicioVivo (frame 1500) dejaba SILENCIO en 25 s
    //    durante los primeros 15 s de la sesión nueva: un rival muerto de
    //    verdad tardaba el doble en detectarse.
    //  · _lastRemoteHitT → cadencia: sólo hacía el juicio MÁS permisivo,
    //    se resetea por higiene. (_visOff/_lastRelAt ya se resetean más
    //    abajo, en el bloque de FSM de esta misma función.)
    this._lastIceTry = 0; this._mstartAt = 0;
    this._lastRemoteHitT = 0;
    // FASE 251 · DOBLES ONLINE (Modo A «2 humanos + 2 IA»): los dos
    // humanos son COMPAÑEROS (mismo lado físico, marco compartido) y el
    // anfitrión dueña las dos IA del lado contrario. dbRaw activa:
    //  · POSE del remoto → identidad (posFromNetPoseRaw) en c12;
    //  · BOLA v2/eventos → el receptor aplica la involución R (el emisor
    //    ya pre-espeja: R∘preespejo = marco compartido);
    //  · emisión AX de poses de IA (solo el anfitrión).
    // El 1v1 clásico no toca ninguno de estos flags: camino intacto.
    this.dbRaw = false;
    this.dbAISend = null;          // [{pp,pq}, …] poses de IA a emitir
    this.remoteAI = null;          // últimas poses de IA recibidas (guest)
    this.remoteAIT = 0;            // frescura de remoteAI (performance.now)
    this._aiAcc = 0;               // acumulador de la cadencia AX (30 Hz)
    // r140 · el dedupe de 'over' también por sesión: un rival NUEVO con el
    // mismo ganador|marcador en la partida 2 volvía a celebrar... al revés:
    // sin reset, el 'over' de la sesión 2 con la MISMA firma que la sesión
    // 1 no celebraba ni registraba ELO en ese extremo.
    this._overKey = '';
    // v3.7.2-NETAAA · T2/T3: secuencias monótonas POR SESIÓN — una revancha
    // o reconexión empieza el conteo de cero (el rival nuevo no hereda
    // correlativos de la sesión anterior).
    this._stateSeq = 0; this._lastStateSeq = 0;
    this._hitSeq = 0; this._lastRecvHitSeq = 0;
    this._helloDone = false; this._helloTO = null;
    this._iceQ = [];                            // r81: ICE tempranos en cola
    this._iceVigilado = false; this._iceOkT = null;   // r125: diagnóstico ICE
    this._tunnel = false;                       // r82: túnel PeerJS (emergencia)
    this._v2T0 = performance.now();             // r82: nacimiento de la subida
    this._buildWarn = false;                    // r82: HELLO con build distinto
    this.buildPeer = '';                        // r126: build del rival (HELLO)
    this._verTele = false;                      // r126: ver_mismatch una vez por sesión
    this._anchors = 0; this._readyMe = false; this._readyOpp = false;
    this._mstart = null;                        // {startAt, fs, bo}
    this._clock = new PPNET.NetClock(this.role === 'host');
    this._jb = new PPNET.JitterBuf();
    this._ball = new PPNET.BallAuth();
    this._sync = new PPNET.MatchSync(this.role);
    this._val = new PPNET.Validator();
    this._stats = new PPNET.NetStats(this.role);
    // r79: la guardia anti-doble-punto del árbitro SOLO con red v2
    // v3.7.2-NETAAA · T1: _isGuest congela las transiciones autónomas del
    // árbitro en el INVITADO (point→serve, gameNo++/resetGame, over→start):
    // esas transiciones las dicta el anfitrión por resync/mstart.
    try {
      if (this.game && this.game.rules) {
        this.game.rules._netGuard = true;
        this.game.rules._isGuest = (this.role === 'guest');
      }
    } catch { /* */ }
    this._visOff = null; this._visOffMs = 0;    // corrección/catch-up visual
    this._visDeltaBuf = new THREE.Vector3();    // P1: buffer Zero-GC para visDelta()
    this._pausedSelf = false; this._pausedRemote = false; this._pausedAt = 0;
    this._lastRelAt = 0; this._claimFallback = null;
    PPNET.VP.BUILD = __NET_BUILD;   // MOD90: VERSION via initNetEngine (shim) o '' (Node, como hoy)
    // pausa por visor quitado / pestaña oculta (spec §10)
    this._onVis = () => {
      if (this.v2 !== 'ok' || !this.online) return;
      this._pausedSelf = document.hidden;
      if (document.hidden) this.sendRel({ k: 'pause', t: this._clock.nowHost(performance.now()) });
      else this.sendRel({ k: 'resume', t: this._clock.nowHost(performance.now()) });
    };
    document.addEventListener('visibilitychange', this._onVis);
    if (this.role === 'guest') this._v2Offer();
    // r81 · watchdog de HELLO con ventanas GENEROSAS: el ICE de redes reales
    // (hotspots, NAT simétricos con STUN lento) puede tardar 10-15 s en
    // abrir; con 9 s el transporte moría ANTES de nacer y la partida caía
    // al modo compatible v1. 22 s de gracia total antes de degradar.
    this._helloTO = window.setTimeout(() => {
      if (this.v2 === 'pending') this._v2Fail(T('net_legacy'));
    }, 22000);
  }

  async _v2Offer() {
    // r130·4 · FIX #9 (4ª auditoría): CARRERA ASÍNCRONA — el pc se creaba
    // DESPUÉS de un await de RED (ICE_ASYNC → fetch /api/ice, hasta 1-3 s
    // con la caché fría). Un teardown en esa ventana (cancelar la sala,
    // salir del menú) dejaba `this._pc = pc` asignado DESPUÉS de la
    // limpieza: un RTCPeerConnection VIVO filtrado (agente ICE + asignación
    // TURN sin cerrar, repetible cada intento). Sello de sesión: _v2T0 lo
    // re-estampa cada startV2 y teardown lo pone a 0 — si cambió, el vuelo
    // asíncrono pertenece a una sesión muerta: se cierra SU pc y se aborta.
    const sesion = this._v2T0;
    try {
      const cfg = await NetLink.ICE_ASYNC();
      if (!sesion || this._v2T0 !== sesion) return;        // cancelada: nada creado aún
      const pc = new RTCPeerConnection(cfg);
      this._pc = pc;
      this._fast = pc.createDataChannel('fast', { ordered: false, maxRetransmits: 0 });
      this._rel = pc.createDataChannel('rel', { ordered: true });
      this._wireDC();
      this._vigilarICE(pc);
      pc.onicecandidate = (e) => {
        if (e.candidate) this.send({ k: 'ice', c: e.candidate.toJSON ? e.candidate.toJSON() : e.candidate });
      };
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      if (!sesion || this._v2T0 !== sesion) {   // cancelada en plena oferta
        try { pc.close(); } catch { /* */ }
        if (this._pc === pc) { this._pc = null; this._fast = null; this._rel = null; }
        return;
      }
      this.send({ k: 'sdp', d: { type: pc.localDescription.type, sdp: pc.localDescription.sdp } });
    } catch (e) {
      // r130·4: el fallo sólo degrada la sesión VIVA (pending). Sobre una
      // sesión ya desmontada (o la siguiente) era un _v2Fail fantasma.
      if (sesion && this._v2T0 === sesion && this.v2 === 'pending') this._v2Fail(T('net_legacy'));
    }
  }

  /** descripción remota SDP: el anfitrión recibe la OFERTA (y responde);
   *  el invitado recibe la RESPUESTA. */
  async _v2RemoteDesc(desc) {
    // r130·4 · FIX #9 (la otra mitad): mismo patrón que _v2Offer — el pc
    // nace tras un await de red y un teardown en la ventana lo filtraba
    // (y el catch llamaba _v2Fail sobre una sesión ya muerta).
    const sesion = this._v2T0;
    try {
      if (!desc || !desc.type) return;
      if (!this._pc) {
        const cfg = await NetLink.ICE_ASYNC();
        if (!sesion || this._v2T0 !== sesion) return;      // cancelada: nada creado aún
        const pc = new RTCPeerConnection(cfg);
        this._pc = pc;
        this._vigilarICE(pc);
        pc.onicecandidate = (e) => {
          if (e.candidate) this.send({ k: 'ice', c: e.candidate.toJSON ? e.candidate.toJSON() : e.candidate });
        };
        pc.ondatachannel = (e) => {
          if (e.channel.label === 'fast') this._fast = e.channel;
          else if (e.channel.label === 'rel') this._rel = e.channel;
          this._wireDC();
        };
      } else if (!sesion || this._v2T0 !== sesion) {
        return;                                 // pc de OTRA sesión: no tocar
      }
      await this._pc.setRemoteDescription(desc);
      if (!sesion || this._v2T0 !== sesion) return;        // desmontada en pleno vuelo
      // r81 · ICE tempranos: los candidatos que llegaron ANTES de la
      // descripción remota se encolaban y morían en silencio (addIceCandidate
      // rechaza sin remoteDescription) — en redes reales dejaba el ICE a medio
      // abrir y la partida sin canal fast. Se drenan ahora, en orden.
      const q = this._iceQ || [];
      this._iceQ = [];
      for (const c of q) {
        try { this._pc.addIceCandidate(c).catch(() => { /* */ }); } catch { /* */ }
      }
      if (desc.type === 'offer') {
        const ans = await this._pc.createAnswer();
        await this._pc.setLocalDescription(ans);
        if (!sesion || this._v2T0 !== sesion) return;
        this.send({ k: 'sdp', d: { type: ans.type, sdp: ans.sdp } });
      }
    } catch (e) {
      // r130·4: el fallo sólo degrada la sesión VIVA (pending); sobre una
      // desmontada (o la siguiente) era un _v2Fail fantasma con mensaje.
      if (sesion && this._v2T0 === sesion && this.v2 === 'pending') this._v2Fail(T('net_legacy'));
    }
  }

  /** r81 · candidato ICE entrante: si la descripción remota aún no está,
   *  se ENCOLA (se drena en _v2RemoteDesc); si ya está, se aplica. */
  _onIce(c) {
    if (!c) return;
    try {
      const rd = this._pc && this._pc.remoteDescription;
      if (this._pc && rd && rd.type) this._pc.addIceCandidate(c).catch(() => { /* */ });
      else {
        const q = (this._iceQ = this._iceQ || []);
        // r140 · tope duro: un flood de ICE sin remoteDescription crecía
        // sin límite por sesión (memoria). 64 sobra para cualquier ICE
        // legítimo (el drenaje de _v2RemoteDesc lo consume al abrir).
        if (q.length < 64) q.push(c);
      }
    } catch { /* */ }
  }

  /** r37 (v3.6.133) · REINICIO DE ICE REAL: oferta nueva con iceRestart
   *  por la señalización viva (el TÚNEL PeerJS del menú, no el enlace
   *  caído). Sólo el INVITADO la emite (el anfitrión responde en
   *  _v2RemoteDesc — sin glare por diseño); el reinicio refresca los
   *  candidatos de los DOS extremos en una sola renegociación. El error
   *  se traga: si la señalización también murió, el silencio corta. */
  async _iceRestartIntento() {
    try {
      const pc = this._pc;
      if (!pc || pc.signalingState === 'closed') return;
      const of = await pc.createOffer({ iceRestart: true });
      await pc.setLocalDescription(of);
      this.send({ k: 'sdp', d: { type: pc.localDescription.type, sdp: pc.localDescription.sdp } });
      // r141 · AVISO DE REINICIO al par: la gracia de 25 s del régimen
      // reinicioVivo sólo la tenía el EMISOR — el ANFITRIÓN ejecutaba
      // onPeerGone a los 12 s y el 2º reintento (t≈15 s) llegaba a un
      // enlace ya muerto. El receptor extiende SU silencio 15 s por aviso.
      // r142 · por this.send (la MISMA vía que el SDP, señalización PeerJS
      // viva): sendRel prefería _rel — el ICE CAÍDO — y dc.send() con ICE
      // disconnected NO lanza, bufferiza en SCTP muerto: el aviso era
      // letra muerta justo en su escenario diana.
      this.send({ k: 'ice-restart' });
    } catch { /* sin recuperación posible: el watchdog de silencio decide */ }
  }

  /* r125 · P4 — diagnóstico del ENLACE REAL: qué camino abrió el ICE
   *  (host=LAN · srflx=internet directo · relay=TURN) y con qué RTT.
   *  Un evento net_ice por partida (y failed si muere) — telemetría
   *  anónima que JAMÁS rompe la red. */
  _vigilarICE(pc) {
    if (!pc || this._iceVigilado) return;
    this._iceVigilado = true;
    const tele = (d) => {
      try { window.__PP_TELE && window.__PP_TELE.ev && window.__PP_TELE.ev('net_ice', d); } catch { /* */ }
    };
    pc.oniceconnectionstatechange = () => {
      let st = '';
      try { st = pc.iceConnectionState || ''; } catch { /* */ }
      if ((st === 'connected' || st === 'completed') && !this._iceOkT) {
        this._iceOkT = setTimeout(() => { this._iceOkT = null; this._iceStats(pc, tele); }, 1500);
      } else if (st === 'failed') {
        tele({ st: 'failed', v2: this.v2, tun: !!this._tunnel });
      }
    };
  }

  async _iceStats(pc, tele) {
    try {
      const rep = await pc.getStats();
      let par = null;
      const cands = new Map();
      rep.forEach((x) => {
        if (x.type === 'candidate-pair') {
          if (x.selected || x.nominated || x.state === 'succeeded') {
            par = (x.selected || x.nominated) ? x : (par || x);
          }
        } else if (x.type === 'local-candidate' || x.type === 'remote-candidate') {
          cands.set(x.id, x);
        }
      });
      if (!par) return;
      const loc = cands.get(par.localCandidateId);
      const rem = cands.get(par.remoteCandidateId);
      tele({
        st: 'ok',
        via: this._tunnel ? 'tunel' : 'p2p',
        lt: (loc && loc.candidateType) || '?',
        rt: (rem && rem.candidateType) || '?',
        rtt: (par.currentRoundTripTime != null) ? Math.round(par.currentRoundTripTime * 1000) : null,
      });
    } catch { /* telemetría jamás rompe la red */ }
  }

  _wireDC() {
    if (this._fast) {
      this._fast.binaryType = 'arraybuffer';
      this._fast.onopen = () => {
        this._fastOpen = true;
        this._v2ChannelsUp();
      };
      this._fast.onmessage = (e) => this._onFast(e.data);
      this._fast.onerror = () => { /* el watchdog de ICE decide */ };
      this._fast.onclose = () => { this._fastOpen = false; };
    }
    if (this._rel) {
      this._rel.onopen = () => {
        this._relOpen = true;
        this._v2ChannelsUp();
      };
      this._rel.onmessage = (e) => {
        try { this._onRel(JSON.parse(typeof e.data === 'string' ? e.data : String(e.data))); }
        catch { /* json inválido: ignorar */ }
      };
      this._rel.onclose = () => { this._relOpen = false; };
    }
  }

  _v2ChannelsUp() {
    // v3.6.74 · r82 · los canales «suben» por DOS caminos: DC propios abiertos
    // (P2P) o túnel PeerJS activo (el ICE no llegó a abrir pero la sala vive)
    if (!((this._fastOpen && this._relOpen) || this._tunnel) || this.v2 !== 'pending') return;
    // HELLO (reliable): versión de protocolo, build y ballPhysics (spec §3.5)
    // r23 · + hp: HALL DEL ANFITRIÓN (F2) — perfil OPCIONAL del dueño
    // (logros, skins, cifras) para vestir la pared de insignias del
    // invitado. Builds viejos no lo envían ni lo leen (JSON tolerante:
    // PROTO/PHYS/códec intactos — mismo patrón que `sk`, r21).
    this.sendRel({ k: 'hello2', v: PPNET.VP.PROTO, ph: PPNET.VP.PHYS, b: PPNET.VP.BUILD,
      sk: (this.game && typeof this.game.bolaSkin === 'string' && this.game.bolaSkin) || 'blanca',   // r21 · skin de bola del dueño (la viste el invitado)
      sp: (this.game && typeof this.game.palaSkinPropia === 'function') ? this.game.palaSkinPropia() : 'clasica',   // r45 · skin de pala propia (la viste el PEER — la pala es de cada uno)
      mk: (this.game && typeof this.game.mesaSkin === 'string' && this.game.mesaSkin) || 'azul',
      hp: (this.game && typeof this.game.hallProfile === 'function') ? this.game.hallProfile() : undefined,   // r23 · hall profile del anfitrión
      av3: (this.game && typeof this.game.miAvatar3DId === 'function') ? this.game.miAvatar3DId() : 'basico' });   // Fase B · avatar 3D del peer
    if (this._helloTO) { window.clearTimeout(this._helloTO); this._helloTO = null; }
    // r81 · 15 s para el HELLO de respuesta (el ICE ya está abierto aquí:
    // esto sólo cubre un peer colgado a medias)
    this._helloTO = window.setTimeout(() => {
      if (this.v2 === 'pending') this._v2Fail(T('net_legacy'));
    }, 15000);
  }

  _onRel(m) {
    if (!m || typeof m !== 'object') return;
    // r132 · 9ª (arnés T, churn de sesiones): un paquete en vuelo que llega
    // TRAS el teardown (WebRTC entrega los encolados durante el cierre) no
    // puede tocar interior ya anulado — this._sync.onAck() crasheaba con
    // TypeError y la página perdía el handler de datos. Enlace muerto:
    // TODO paquete entrante es basura (el _lastRelAt tampoco debe refrescar:
    // el watchdog de un enlace reconstruido parte de su propia vida).
    if (!this.online) return;
    this._lastRelAt = performance.now();
    switch (m.k) {
      case 'hello2': {
        // r132 · F + r140 · el hello2 es UNO por sesión (startV2 resetea
        // _helloDone, la re-entrada O sigue funcionando) — un SEGUNDO
        // hello2 se ignora en CUALQUIER estado v2: antes, en 'pending', un
        // segundo hello2 (eco o hostil) re-disparaba la ráfaga de 8 tick2
        // (amplificación 8:1) y uno con v/ph distintos forzaba _v2Fail de
        // un enlace sano.
        if (this._helloDone) break;
        if (m.v !== PPNET.VP.PROTO || m.ph !== PPNET.VP.PHYS) {
          this._v2Fail(T('net_legacy'));        // protocolo/física distintos → v1
          return;
        }
        // v3.6.74 · r82 · BUILD TOLERANTE: el número de build ya NO rompe el
        // enlace — el cable v2 depende de PROTO/PHYS y el códec es idéntico.
        // Antes, dos cascos con la caché desigual (uno en 3.6.72 y otro en
        // 3.6.73) rechazaban el HELLO y caían EN SILENCIO al v1 cosmético:
        // el dueño veía «movimiento de palas pero poco más». Ahora el enlace
        // sube igual y se AVISA (menú + voz) para recargar ambos visores.
        // r126 · P4.1 · BUILD TOLERANTE pero AVISADO EN LA SALA: el aviso
        // vivía SOLO en el menú y con la visera puesta nadie lo veía (P4
        // real: host 3.6.114 vs invitado 3.6.102 → bola espejada, pala a
        // 45º y sin voz, con PROTO/PHYS iguales). Ahora la sala entera se
        // entera (mensaje en pista + voz + fila del panel) y la telemetría
        // lo cuenta como ver_mismatch.
        const vc = PPNET.verCompara(m.b, PPNET.VP.BUILD);
        const habiaAviso = this._buildWarn;
        this._buildWarn = !vc.igual;
        this.buildPeer = vc.peer;
        if (this._buildWarn) {
          this.statusMsg = T('net_build_warn', { a: vc.peerC, b: vc.mineC });
          this.game?.onNetStatus?.();
          this.game?.onBuildMismatch?.(vc);
          if (!this._verTele) {
            this._verTele = true;
            try { window.__PP_TELE?.ev?.('ver_mismatch', { peer: vc.peer, mine: vc.mine }); } catch { /* */ }
          }
        } else if (habiaAviso) {
          // pareja NUEVA con build idéntico: limpia el aviso heredado
          this.statusMsg = '';
          this.game?.onBuildMismatch?.(null);
        }
        this._helloDone = true;
        // r21 (v3.6.117) · SKIN DE BOLA DEL ANFITRIÓN: campo OPCIONAL del
        // HELLO v2 — los builds viejos no lo envían y NUNCA lo leen (JSON
        // tolerante: PROTO/PHYS/códec intactos). El juego decide: sólo el
        // invitado la viste (la bola es UNA para ambos: la del host).
        try {
          const skR = (typeof m.sk === 'string') ? m.sk.slice(0, 24) : '';
          if (skR) this.game?.onPeerSkin?.(skR);
        } catch { /* cosmético: jamás rompe el enlace */ }
        // r45 · SKIN DE PALA DEL PEER (campo OPCIONAL `sp` del HELLO v2):
        // la pala es DE CADA UNO — aquí SÍ visten ambos extremos (el
        // anfitrión ve la pala del invitado y el invitado la del
        // anfitrión). Builds viejos no la envían y NUNCA la leen (JSON
        // tolerante: PROTO/PHYS/códec intactos — mismo patrón que `sk`).
        try {
          const spR = (typeof m.sp === 'string') ? m.sp.slice(0, 24) : '';
          if (spR) this.game?.onPeerPala?.(spR);
        } catch { /* cosmético: jamás rompe el enlace */ }
        try {
          const mkR = (typeof m.mk === 'string') ? m.mk.slice(0, 24) : '';
          if (mkR) this.game?.onPeerMesa?.(mkR);
        } catch { /* cosmético: jamás rompe el enlace */ }
        // r23 (v3.6.118) · HALL DEL ANFITRIÓN (F2): campo OPCIONAL `hp` del
        // HELLO v2 — el invitado lo sanea en onPeerHall y su hall se viste
        // con EL DEL ANFITRIÓN. Builds viejos no lo envían y NUNCA lo leen.
        try {
          if (m.hp && typeof m.hp === 'object' && !(this._srvSide === 'A' && !m.hpFromRival)) {
            this.game?.onPeerHall?.(m.hp);
          }
          if (!this._p2p && typeof this.isServerTransport === 'function' && this.isServerTransport()) {
            if (this.game && typeof this.game.hallProfile === 'function') {
              const myHp = this.game.hallProfile();
              if (myHp && typeof myHp === 'object') this.sendRel({ k: 'hp', hp: myHp });
            }
            if (this.game && typeof this.game.palaSkinPropia === 'function') {
              const mySp = this.game.palaSkinPropia();
              if (typeof mySp === 'string' && mySp) this.sendRel({ k: 'sp', id: mySp.slice(0, 24) });
            }
          }
        } catch { /* cosmético: jamás rompe el enlace */ }
        // Fase B · AVATAR 3D equipado por el peer (opcional · JSON tolerante)
        try {
          if (typeof m.av3 === 'string' && m.av3) this.game?.onPeerAvatar3D?.(m.av3);
        } catch { /* cosmético: jamás rompe el enlace */ }
        // ráfaga de reloj: 8 intercambios a ~50 ms (spec §3.6)
        for (let i = 0; i < 8; i++) {
          window.setTimeout(() => {
            if (this.v2 === 'ok' || this.v2 === 'pending') {
              this.sendRel({ k: 'tick2', t: performance.now() });
            }
          }, i * 50);
        }
        break;
      }
      case 'av3': {
        // Fase B · cambio de avatar 3D en caliente del peer
        try {
          if (typeof m.id === 'string' && m.id) this.game?.onPeerAvatar3D?.(m.id);
        } catch { /* cosmético */ }
        break;
      }
      case 'hp': {
        try {
          if (m.hp && typeof m.hp === 'object') this.game?.onPeerHall?.(m.hp);
        } catch { /* cosmético */ }
        break;
      }
      case 'sp': {
        try {
          if (typeof m.id === 'string' && m.id) this.game?.onPeerPala?.(m.id.slice(0, 24));
        } catch { /* cosmético */ }
        break;
      }
      case 'mk': {
        try {
          if (typeof m.id === 'string' && m.id) this.game?.onPeerMesa?.(m.id.slice(0, 24));
        } catch { /* cosmético */ }
        break;
      }
      case 'tick2': {
        // r140 · frontera del reloj: un tick2 basura no se ecoa (el par
        // sanitario completo vive en tock2 y en PPNET.NetClock.anchor)
        if (!Number.isFinite(m.t)) break;
        this.sendRel({ k: 'tock2', t: performance.now(), e: m.t });
        break;
      }
      case 'tock2': {
        // r140 · FRONTERA DEL RELOJ (5ª pasada multi-agente): t/e no
        // finitos o un sesgo absurdo (>60 s entre mi t y el suyo) se
        // descartan — 6 tock2 basura ya no pueden envenenar el reloj
        // compartido (offset NaN/1e15 era IRREVERSIBLE: validador sin
        // frenos temporales, avatar NaN, cuenta atrás muerta).
        const nowT = performance.now();
        const rttT = nowT - m.e;
        if (!Number.isFinite(m.e) || !Number.isFinite(m.t) || m.t < 0 ||
            rttT < -50 || rttT > 15000) break;
        // ancla gruesa: mi t de envío, su t completo, mi t de recepción
        this._clock.anchor(m.e, m.t, nowT);
        this._clock.apply(nowT, false);
        this._anchors++;
        if (this._anchors >= 6 && !this._readyMe) {
          this._readyMe = true;
          this.sendRel({ k: 'ready2' });
          this._v2MaybeStart();
        }
        break;
      }
      case 'ready2': {
        this._readyOpp = true;
        this._v2MaybeStart();
        break;
      }
      case 'mstart': {
        // MATCH_START del anfitrión: instante futuro + primer sacador
        // r84 · + md: modo de la partida ('match'|'duelos') — autoridad del
        // anfitrión; el invitado ignora su propia elección del submenú.
        // r132 · F: sa no finito = paquete corrupto → descartado (el
        // watchdog/resync re-ancla la partida; jamás countdown con NaN).
        // r132 · 10ª (matriz U): el mstart es AUTORIDAD DEL ANFITRIÓN —
        // sólo el invitado lo aplica (mismo gate que el resync). Sin esto,
        // un mstart spoofado desde el lado invitado reseteaba la partida
        // DEL PROPIO anfitrión (doble autoridad → bola/saque desacoplados).
        if (this.role !== 'guest') break;
        if (!Number.isFinite(m.sa)) break;
        // r140 · ventana de validez del arranque: un sa gigante o muy
        // atrasado (corrupción — la clase que r132·8ª saneó en resync pero
        // no aquí) pasaba el gate y clavaba una cuenta atrás INFINITA en el
        // invitado (zombi del saque: holdLock cada frame, watchdog alimentado
        // por el fast del anfitrión). ±60 s de vuelo es generoso para
        // cualquier RTT real.
        if (this._clock &&
            Math.abs(m.sa - this._clock.nowHost(performance.now())) > 60000) {
          break;
        }
        // r140 · bo acotado (1..5) y fs de dominio: un bo basura
        // contaminaba bestOf y la rotación de juegos del «mejor de N»
        const boMs = (Number.isInteger(m.bo) && m.bo >= 1 && m.bo <= 5)
          ? m.bo : 3;
        const fsMs = (m.fs === 'host' || m.fs === 'ai') ? m.fs : 'host';
        // FASE 251 · DOBLES · variante en el mstart (autoridad del anfitrión):
        // db 0 = 1v1 clásico · db 1 = Modo A «2 humanos + 2 IA» · db 2 = Modo
        // B «4 humanos» · nm = nombres de los 4 slots [A1,A2,B1,B2].
        const dbM = (m.db === 1 || m.db === 2) ? m.db : 0;
        const nmM = Array.isArray(m.nm)
          ? m.nm.slice(0, 4).map((xN) => String(xN || '').slice(0, 12))
          : null;
        this._mstart = { startAt: m.sa, fs: fsMs, bo: boMs, md: (m.md === 'duelos') ? 'duelos' : 'match', db: dbM, nm: nmM };
        this.game?.onNetMatchStart?.(this._mstart);
        break;
      }
      case 'ice-restart': {
        // r141 · el par está reparando SU ICE: extiendo MI gracia de
        // silencio a 25 s (reinicioVivo) — sin esto el anfitrión mataba la
        // partida a los 12 s y el 2º reintento del invitado llegaba tarde.
        // r142 · TOPE (2/sesión) + CADENCIA (8 s) + sólo con el fast ya
        // mudo >3 s: sin tope, un aviso cada <15 s congelaba el watchdog
        // v1 PARA SIEMPRE (zombi indetectable) y posponía mi PROPIO
        // reintento ICE (el mismo sello _lastIceTry limita ambos); en v2
        // sano forzaba el espejo temprano a ~6 s (degradación por spam).
        const ahoraI = performance.now();
        if (this.v2 === 'ok' && (this._iceAvisos | 0) < 2 &&
            ahoraI - (this._iceAvisoAt || 0) > 8000 &&
            (!this._lastFastAt || ahoraI - this._lastFastAt > 3000)) {
          this._iceAvisos = (this._iceAvisos | 0) + 1;
          this._iceAvisoAt = ahoraI;
        }
        break;
      }
      case 'pow': {
        // r84 · DUELOS LOCOS: el rival disparó un poder — aviso UX puro
        // (mensaje + voz en el extremo receptor); tolerante e idempotente.
        this.game?.onRemoteDueloPower?.(m.p);
        break;
      }
      case 'claim': {
        // r141 · el camino de claims corre SOLO en v2: en v1 degradado el
        // host re-ancla al invitado por applySync y ningún build legítimo
        // envía claims por v1 (nacen de MatchSync.localPoint, que exige
        // sesión v2) — sin el gate, un claim BIEN FORMADO por v1 aplicaba
        // puntos sin plausibilidad ni ventana de 600 ms (la verificación
        // r128 exigía v2==='ok' pero el camino clásico no lo miraba).
        if (this.v2 !== 'ok') break;
        if (!this._sync) break;
        this._stats.claims++;
        const g = this.game;
        // el ganador del claim viaja en perspectiva DEL EMISOR: espejar a
        // la mía para confrontarlo con lo que YO apliqué (spec §7/§9).
        // r81 · el espejo es SIEMPRE el intercambio (el emisor llama
        // «player» a SÍ mismo; para mí ese mismo jugador es «ai»): antes
        // el anfitrión NO intercambiaba y un CLAIM del invitado se leía
        // al revés (punto al revés y desacuerdos enmascarados).
        const wMapped = m.w === 'let' ? 'let'
          : (m.w === 'player' ? 'ai' : 'player');
        // r128 · A1 (auditoría r120): un CLAIM forjado ({r, w}) se aplicaba
        // SIN confrontar — onClaim marcaba aplicado y agree:true al primero
        // que llegaba (verificado en Node: 11 de 11 claims aplicados). Ahora
        // un claim aplicable al estado local pasa por VERIFICACIÓN: el
        // árbitro local tiene 600 ms de ventaja antes de aplicarlo y un
        // claim IMPOSIBLE (rallyId que salta, ganador inválido o ráfaga)
        // no se aplica nunca — el host responde con su verdad (resync).
        // Claims antiguos sin rallyId (r < r82) y duplicados siguen por el
        // camino clásico, y el invitado mantiene al host como autoridad.
        // r140 · CLAIM LEGACY CERRADO (5ª pasada multi-agente): PROTO 3 ya
        // rechaza builds < r82 en el HELLO — el camino legacy está MUERTO.
        // Un claim sin rallyId numérico o con ganador inválido es basura/
        // hostil: se descarta SIN aplicar y SIN ack. Antes _sync.onClaim
        // lo aplicaba al primer paquete (puntos fantasma ilimitados,
        // verificado en Node: 0-0 → 1-0 → 2-0 con {k:'claim',w:'basura'})
        // y dejaba applied=no-numérico → todo claim legítimo posterior
        // caía como implausible: libro de reclamos inutilizado.
        const legacy = (typeof m.r !== 'number') || !Number.isInteger(m.r) ||
          (m.w !== 'player' && m.w !== 'ai' && m.w !== 'let');
        if (legacy) {
          this._stats.disputes++;
          break;
        }
        const duplicado = this._sync && m.r <= this._sync.applied;
        if (!legacy && !duplicado && g && this._sync && this.v2 === 'ok') {
          if (PPNET.claimPlausible(m, this._sync.applied, performance.now(),
              this._lastClaimMs || 0)) {
            this._lastClaimMs = performance.now();
            this._holdClaim(m, wMapped);
            break;
          }
          this._stats.disputes++;                       // implausible: rechazo
          if (this.role === 'host') this._sendResync();
          // r140 · el invitado TAMBIÉN responde: su claim rechazado pedía
          // la verdad del árbitro (resync-req) — antes moría sin respuesta
          // (pending eterno del reclamante, divergencia sin cura; el
          // CLAIM_TIMEOUT/_claimFallback eran código muerto).
          else this.sendRel({ k: 'resync-req' });
          break;
        }
        const r = this._sync.onClaim(m, wMapped);
        this.sendRel(r.ack);
        if (r.apply && g) this._applyRemoteClaim(m, wMapped);
        if (!r.agree && this.role === 'host') this._sendResync();
        break;
      }
      case 'ack': {
        const r = this._sync.onAck(m);
        if (r.dispute && this.role === 'host') this._sendResync();
        break;
      }
      case 'resync': {
        if (this.role === 'guest') this._applyResync(m);
        // r128 · A1: el estado se reinció — ningún claim en espera puede
        // aplicarse ya (aplicarían un punto sobre una partida reinciada).
        this._limpiaHeld();
        break;
      }
      case 'resync-req': {
        // r122 · el receptor rechazó un saque/HIT legal: pide resync y el
        // anfitrión responde con la autoridad (spec §9).
        if (this.role === 'host') this._sendResync();
        break;
      }
      case 'pause': {
        this._pausedRemote = true;
        this._pausedAt = performance.now();
        this.game?.onNetPause?.(true);
        break;
      }
      case 'resume': {
        this._pausedRemote = false;
        // r142 · gracia de 5 s para el espejo temprano: el 'resume' sella
        // _lastRelAt y el rival puede tardar segundos en re-emitir pose
        // (App resume en Quest) — sin gracia, UN mensaje de reanudación
        // degradaba la partida tras un apagón o una pausa larga.
        this._lastResumeAt = performance.now();
        this.game?.onNetPause?.(false);
        break;
      }
      case 'mend': {
        this.game?.onNetMatchEnd?.(m);
        break;
      }
      case 'hallv': {
        // r38 (v3.6.134) · EL SALÓN DEL ANFITRIÓN EN VIVO: la cancha de la
        // partida se re-viste y su pista suena en la otra pantalla al vuelo.
        this.game?.onPeerHallVar?.(m.v);
        break;
      }
      case 'v2off': {
        // r132 · 8ª: igual que el hello2 (guardia F) — un v2off del rival
        // sólo tiene sentido DURANTE el handshake (v2='pending'); en un
        // enlace vivo un v2off corrupto/hostil NO degrada la partida en
        // marcha (el watchdog se ocupa de un rival de verdad muerto).
        // r140 · PERO si MI fast lleva >3 s mudo (el rival dejó de enviarme
        // fast: degradó de verdad, r132·11ª), el aviso es LEGÍTIMO y degrado
        // en ESPEJO — antes el 'ok' lo ignoraba siempre, seguía emitiendo a
        // un canal muerto y su watchdog lo mataba a los 12 s (la partida
        // acababa igual, con ~12 s de rival congelado).
        const fastMudo = !this._lastFastAt ||
          (performance.now() - this._lastFastAt > 3000);
        if (this.v2 !== 'pending' && !(this.v2 === 'ok' && fastMudo)) break;
        this._v2Fail(T('net_legacy'));
        // r142 · el MOTIVO viaja en c (la revancha rechazada en v1 responde
        // net_v2_down): el pedido del invitado ya no muere sin feedback en
        // SU pantalla (sólo el host veía el cartel)
        if (typeof m.c === 'string' && m.c && this.game?.rules) {
          this.game.rules.message = T(m.c);
        }
        break;
      }
    }
  }

  _v2MaybeStart() {
    if (!(this._readyMe && this._readyOpp) || this.v2 !== 'pending') return;
    this.v2 = 'ok';
    this._stats.t0 = performance.now();
    if (this.role === 'host') {
      // r130 · FIX DOBLE ARRANQUE: si el juego ya pidió arrancar mientras la
      // subida estaba en marcha (_netStartWhenReady, c12 startOnlineMatch con
      // v2 'pending'), el arranque diferido de onNetV2Ready (abajo) envía SU
      // mstart. Enviar TAMBIÉN el automático eran DOS mstart seguidos (dos
      // resetMatch encadenados en el invitado con startAt distintos — la
      // bola y el saque re-anclados en mitad de cuenta atrás: «la bola al
      // empezar una nueva partida no se asigna correctamente»).
      // r140 · EL DUELO NO IRRUMPE (5ª pasada multi-agente): con una
      // sesión pendiente de aceptación (_dueloPend, alerta r74) el
      // auto-mstart arrancaba la partida SIN la aceptación del dueño —
      // teletransporte a la cancha y nukeo del campeonato/entreno en curso
      // con el SÍ/NO en decorado. El mstart real lo emite _dueloArrancar
      // al aceptar (startOnlineMatch con _dueloForceStart).
      if (!(this.game && this.game._netStartWhenReady) &&
          !(this.game && this.game._dueloPend)) {
        // el anfitrión fija el instante de inicio en SU reloj (spec §3.8)
        const startAt = this._clock.nowHost(performance.now()) + PPNET.VP.COUNTDOWN_MS;
        const fs = 'host';
        // r84 · DUELOS LOCOS: el modo de la partida viaja en el mstart (md) —
        // lo decide la tarjeta que el anfitrión eligió en el submenú
        // (_mjMode: 'normal'|'duelos'); el invitado lo recibe y obedece.
        const md = (this.game && this.game._mjMode === 'duelos') ? 'duelos' : 'match';
        this.sendRel({ k: 'mstart', sa: startAt, fs, bo: 3, md });
        this._mstart = { startAt, fs, bo: 3, md };
        this.game?.onNetMatchStart?.(this._mstart);
      }
    }
    this.game?.onNetV2Ready?.();     // r79: arranque diferido si pidió revancha durante la subida
    this.game?.onNetStatus?.();
  }

  /** r130 · ¿hay un mstart en los últimos 8 s? (la guardia del 'r' la usa
   *  desde r75; ahora también startOnlineMatch, para que un pulsón del
   *  anfitrión o el arranque diferido no DOBLEN una cuenta atrás viva). */
  mstartReciente() {
    return performance.now() - (this._mstartAt || 0) < 8000;
  }

  /** FASE 1 · bucle por frame (c12 animate): pose 60 Hz + eventos + snaps */
  frame(dt) {
    if (!this.online) return;
    // r130 · FIX TDZ: el watchdog de silencio (r112·H3, recreado en el
    // rebase d706efa) leía `now` ANTES de su declaración. Oculto en QA con
    // los canales mudos (el cortocircuito && no evaluaba), en partida REAL
    // el primer paquete recibido ponía _lastFastAt/_lastRelAt y el siguiente
    // frame() moría con ReferenceError: la red dejaba de EMITIR (pose,
    // eventos, sync) y la partida quedaba zombi. La declaración se IZA aquí.
    const now = performance.now();

    // v3.6.74 · r82 · TÚNEL DE EMERGENCIA (antes del gate de v2: en
    // 'pending' este bucle es el único latido que puede activarlo): si el
    // ICE del transporte propio no abre en 8 s PERO la sala PeerJS sigue
    // viva (el dueño VEÍA a su rival moverse — ese camino DEMOSTRADO
    // funciona hasta tras CGNAT), el canal fast viaja ENCAPSULADO por la
    // DataConnection PeerJS: la FSM v2 entera (reloj, FS de bola,
    // validador, claims) corre idéntica sobre un tubo fiable. Adiós a la
    // degradación silenciosa al v1 cosmético.
    if (this.v2 === 'pending' && !this._tunnel && !this._fastOpen &&
        performance.now() - (this._v2T0 || 0) > 11000 &&
        this.conn && this.conn.open) {
      this._enterTunnel();
    }
    // r112 (H3 de la auditoría r111) · WATCHDOG DE SILENCIO UNIFICADO —
    // antes del gate de v2: ahora también ampara a la v1. Tres regímenes:
    //  · v1 / túnel: TODO el tráfico va por la DataConnection — la frescura
    //    de CUALQUIERA de los dos caminos (reliable/fast) prueba vida y el
    //    silencio de AMBOS mata. Antes el watchdog no corría aquí (el gate
    //    de v1 salía antes) y un rival muerto sin cierre limpio (app
    //    matada, SCTP sin FIN) dejaba online=true indefinidamente.
    //  · pausa anunciada (r36): SILENCIO 60 s — régimen de la pausa.
    //  · reinicio de ICE en vuelo (r37): SILENCIO 25 s — el apretón tarda.
    //  · v2 sano: el canal FAST manda — si muere solo él (dc.onclose con
    //    transporte vivo) la partida se corta igual: el AND antiguo
    //    (reliable Y fast mudos a la vez) congelaba la partida para siempre.
    // r142 · la gracia de 25 s también la arma el AVISO del rival
    // ('ice-restart' → _iceAvisoAt, con tope/cadencia en su case): antes
    // compartían el MISMO sello con el reintento propio, y un par hostil
    // congelaba el watchdog y mi autocuración con un solo mensaje.
    const reinicioVivo = (this._lastIceTry && (now - this._lastIceTry) < 15000) ||
      (this._iceAvisoAt && (now - this._iceAvisoAt) < 15000);
    // r140 · pausa 30 s (antes 60): el régimen de pausa multiplicaba por 5
    // la detección — un rival muerto EN PAUSA (visor quitado y app matada
    // sin FIN de SCTP) dejaba al superviviente un minuto congelado.
    const esSrv = !this._p2p && typeof this.isServerTransport === 'function' && this.isServerTransport();
    const SILENCIO = this._pausedRemote ? 35000 : (esSrv ? 35000 : (reinicioVivo ? 25000 : 12000));
    if (this._tunnel || this.v2 !== 'ok') {
      const ultVida = Math.max(this._lastRelAt || 0, this._lastFastAt || 0);
      if (ultVida && now - ultVida > SILENCIO) {
        this.onPeerGone(T('conn_lost') + ' [SILENCIO]');
        return;
      }
    } else if (this._lastFastAt && now - this._lastRelAt < 3000 &&
        now - this._lastFastAt > 6000 &&
        !(this._iceAvisoAt && now - this._iceAvisoAt < 15000) &&
        !this._pausedRemote && now - (this._lastResumeAt || 0) > 5000) {
      // r140b · ESPEJO TEMPRANO, inmune a los regímenes de 25/30 s: si mi
      // fast lleva 6 s mudo PERO el reliable fluye (<3 s), el rival está
      // EMITIENDO v1 a 30 Hz — degradó de verdad y la espera del régimen
      // (25 s del invitado por los reintentos ICE r112) sólo añade
      // segundos de rival congelado. El _lastFastAt DEBE existir (el fast
      // tuvo que haber vivido para poder morir: con 0, now-0>6000 era
      // siempre cierto y mataba sesiones sanas tras el handshake).
      // r142 · EXENCIONES anti-falso-positivo: SOLO el aviso del RIVAL
      // (_iceAvisoAt — mi PROPIO reintento ICE no me dice nada del estado
      // del rival: con reinicioVivo completo, el invitado que reintenta su
      // ICE a los 5 s (r112) bloqueaba el espejo y volvía al régimen de
      // 25 s), pausa remota y gracia de 5 s tras el resume (el App resume
      // del Quest tarda en re-emitir: UN mensaje de reanudación no puede
      // degradar la partida).
      this._v2Fail(T('net_legacy'));
      this._mirrorFire = (this._mirrorFire | 0) + 1;
      return;
    } else if (this._lastFastAt && now - this._lastFastAt > SILENCIO) {
      // r140 · el fast murió pero el reliable FLOJE (el rival degradó a v1
      // y me emite 'p' a 30 Hz): degrado en ESPEJO en vez de matar la
      // partida — antes la muerte era segura a los 12 s aunque el rival
      // siguiera jugando en v1 (v2off sólo se honraba en 'pending').
      if (this._lastRelAt && now - this._lastRelAt < 3000) {
        this._v2Fail(T('net_legacy'));
        return;
      }
      this.onPeerGone(T('conn_lost') + ' [SILENCIO]');
      return;
    }
    if (this.v2 !== 'ok') { this.tick(dt); return; }   // v1 honesto
    // r77 · FASE 173 · SALIDA DEL TÚNEL: el ICE directo (hoy CON EL TURN de
    // Cloudflare el handshake puede tardar >11 s — hotspot, NAT simétrica)
    // puede abrir DESPUÉS de que el túnel tomó el mando. Si AMBOS canales
    // propios abren, el túnel se retira SOLO: pose a 60 Hz y el watchdog
    // de ICE vuelve a armar (el túnel ya no lo tapa).
    if (this._tunnel && this._fastOpen && this._relOpen) {
      this._exitTunnel('directo');
    }
    // r77 · FASE 173 · TÚNEL ADAPTATIVO: el túnel SCTP ENTRA a 30 Hz
    // (seguro contra head-of-line), pero el relevo de Cloudflare es un
    // enlace SANO cuando el ICE directo no abre. Salud = DOS ventanas de
    // 2 s con muestra suficiente, pérdida < 4 % y jitter < 18 ms → el
    // túnel sube a 60 Hz; si se aprieta, vuelve a 30 en el momento. La
    // pose es reemplazable (contrapresión r75): el cambio de cadencia no
    // toca la FSM ni la fiabilidad de los eventos.
    this._tunT -= dt;
    if (this._tunnel && this._tunT <= 0) {
      this._tunT = 2;
      const lw = this._lossWin();
      const sano = lw.n >= 30 && lw.g / Math.max(1, lw.g + lw.n) < 0.04 &&
        (!this._clock || this._clock.jitter < 18);
      this._tunSalud = sano ? this._tunSalud + 1 : 0;
      // v3.7.2-NETAAA · T4 (spec del dueño): la pose en TÚNEL queda CAPADA
      // a 30 Hz SIEMPRE — el SCTP fiable+ordenado del relevo convierte 60 Hz
      // en parones de cola (head-of-line). La salud del enlace ya NO sube la
      // cadencia en túnel (sigue midiendo para QoS); el ICE directo (sin
      // túnel) vuelve a 60 Hz por _exitTunnel.
      const quiero = PPNET.VP.POSE_HZ_LOW;
      if (this._poseHz !== quiero) {
        this._poseHz = quiero;
        this._teleQos(quiero === PPNET.VP.POSE_HZ ? 'tun_sube' : 'tun_baja');
      }
    }
    // r77 · FASE 173 · QOS CON DATOS: la garantía del dueño se DEMUESTRA
    // con números: un net_qos cada 60 s de enlace (ping, jitter, pérdida,
    // cadencia, camino) deja la calidad de CADA duelo en el panel de
    // telemetría — y qosTexto() la enseña en AJUSTES al momento.
    this._qosAcc += dt;
    if (this._qosAcc >= 60) { this._qosAcc = 0; this._teleQos('latido'); }
    this._clock.apply(now, this.game?.rules?.state === 'rally');
    // r37 (v3.6.133) · watchdog de ICE: sin paquetes fast 5 s → REINICIO
    // DE ICE REAL (spec §11). La r125 llamaba pc.restartIce(), que SÓLO
    // arma una bandera interna del agente: sin una oferta nueva
    // (createOffer iceRestart → setLocal → 'sdp') el ICE NUNCA se
    // renegociaba — el enlace muerto (Wi-Fi→LTE, router que cambia la
    // ruta) se quedaba helado hasta que el silencio de 12 s mataba la
    // partida. Ahora el INVITADO (el que ofrece por diseño, sin riesgo
    // de glare) renegocia de verdad por la señalización viva (PeerJS) y
    // el anfitrión responde por el camino que ya existía (_v2RemoteDesc:
    // setRemoteDescription + answer). UNA renegociación refresca los
    // candidatos de AMBOS extremos. SÓLO EL INVITADO ofrece: si el enlace
    // muere para los dos a la vez, dos ofertas simultáneas serían glare
    // SDP (setRemoteDescription en have-local-offer revienta) — con un
    // solo ofensor el papel de cada extremo es el del arranque y no hay
    // colisión posible. (r82: sólo en modo P2P — con túnel el ICE es
    // irrelevante)
    if (!this._tunnel && this.role === 'guest' && this._lastFastAt &&
        now - this._lastFastAt > 5000 &&
        now - (this._lastIceTry || 0) > PPNET.VP.ICE_RESTART_MS &&
        this._iceRestarts < PPNET.VP.ICE_RESTART_MAX) {
      this._iceRestarts++;
      this._lastIceTry = now;
      this._iceRestartIntento();
    }
    // r112 (H3): el watchdog de silencio VIVÍA AQUÍ (tras el gate de v2, con
    // el AND reliable+fast) — se movió ANTES del gate unificado con la v1.
    this._sendFast(dt, now);
    this._drainFast();
  }

  _sendFast(dt, now) {
    if (!this._tunnel && (!this._fast || !this._fastOpen)) return;
    // pose a POSE_HZ (o 30 en degradado), desde el RAF de la sesión XR
    const iv = 1 / this._poseHz;
    this._poseAcc += dt;
    const g = this.game;
    const hasPose = !!(g && g.camera && g.grips);
    let evs = null;
    // v3.7.2-NETAAA · T4 · CONTROL DE CONGESTIÓN DEL TÚNEL: el búfer del
    // canal se mide ANTES de decidir CUALQUIER envío (pose o snapshot). En
    // túnel el dc es el DataChannel SCTP interno de PeerJS (fiable+ordenado;
    // fallback conn._dc por builds de la librería): una cola creciente son
    // SEGUNDOS de retraso aplicados a todo lo que viene detrás
    // (Head-of-Line Blocking) — la pose y el snapshot son REEMPLAZABLES y
    // se descartan; los eventos CRÍTICOS (_pend: HIT con hitSeq, HANDOFF)
    // siguen su camino (retransmisión fiable cada tick de pose ≤ 33 ms
    // hasta ack — jamás se descartan).
    const dc = this._tunnel
      ? (this.conn && (this.conn.dataChannel || this.conn._dc))
      : this._fast;
    const bp = dc && typeof dc.bufferedAmount === 'number' ? dc.bufferedAmount : 0;
    const tunAhogado = this._tunnel && bp > 16384;
    // BALL_SNAP mientras la bola vuela en MI lado (spec §5) — r77 · la
    // cadencia del SNAP SIGUE a la pose: 20 Hz con enlace apretado, 30 Hz
    // cuando el enlace va sano (túnel capado a 30 · T4, o directo a 60) —
    // la bola que ve el RIVAL fluye con el mismo ritmo que el enlace aguanta.
    const snapHz = this._poseHz >= PPNET.VP.POSE_HZ ? 30 : PPNET.VP.SNAP_HZ;
    const srvMode = !this._p2p && typeof this.isServerTransport === 'function' && this.isServerTransport();
    if (!srvMode && this._ball.mine && (this._ball.state === 'own' || this._ball.state === 'auth')) {
      this._snapAcc += dt;
      if (this._snapAcc >= 1 / snapHz) {
        this._snapAcc = 0;
        if (!tunAhogado) {          // T4: snapshot RUTINARIA — descartada si el SCTP ahoga
          evs = evs || [];
          evs.push({
            t: PPNET.VP.EV.SNAP, id: this._evId++, shot: this._ball.shot,
            tSnap: Math.round(this._clock.nowHost(now)),
            p: this._stateNet(g.ball.pos, null), v: this._velNet(g.ball.vel),
          });
          this._stats.snaps++;
          // SNAP no es fiable ni con ack (spec §5): va directo
          const pk = { seq: (this._seq + 1) & 0xffff, ack: this._ackP, ackBits: this._myAckBits(),
            sendTime: now, echoTime: this._echoTime, echoDelay: this._echoAt ? Math.min(65535, now - this._echoAt) : 0,
            pose: null, evs, yAnchor: DIMS.tableTopY };
          this._seq = pk.seq;
          // r112 (H6 de la auditoría r111): sellar el SNAP en el reloj — sin
          // markSent el eco del rival no produce muestra NTP (el paquete viaja
          // con sendTime pero el reloj no conoce su salida) y hasta un tercio
          // de las llegadas no refinaban el NTP con bola propia en vuelo.
          this._clock.markSent(now);
          const n = PPNET.encodePacket(this._txBuf, pk);   // r43: búfer reutilizado
          if (n) this._fastSend(this._txOut(n), now);
          evs = null;
        }
      }
    }
    // FASE 251 · DOBLES · paquete AX: poses de la IA (solo anfitrión, Modo
    // A) a 30 Hz fijos — 21 HDR + 1 contador + 2×10 B ≈ 52 B. La pala de la
    // IA es LENTA frente a un humano: sin jitter buffer, c12 interpola con
    // su suavizado exponencial. Sin pose/eventos: el ACK/eco sigue vivo
    // (la cabecera viaja siempre) para que el reloj NTP no muera.
    if (this.dbAISend && this.dbAISend.length) {
      this._aiAcc += dt;
      if (this._aiAcc >= 1 / PPNET.VP.AI_HZ && bp <= 32768) {
        this._aiAcc = 0;
        const pkAI = {
          seq: (this._seq + 1) & 0xffff, ack: this._ackP, ackBits: this._myAckBits(),
          sendTime: now, echoTime: this._echoTime,
          echoDelay: this._echoAt ? Math.min(65535, now - this._echoAt) : 0,
          pose: null, evs: null, ai: this.dbAISend, yAnchor: DIMS.tableTopY,
        };
        this._seq = pkAI.seq;
        this._clock.markSent(now);
        const nA = PPNET.encodePacket(this._txBuf, pkAI);
        if (nA) this._fastSend(this._txOut(nA), now);
      }
    }
    if (this._poseAcc < iv) {
      // los eventos de golpe/traspaso NO esperan al tick de pose (spec §5)
      if (this._pend.length) this._flushEvents(now);
      return;
    }
    // r75 · v3.6.166 · CONTRAPRESIÓN — la otra mitad del «a saltos y
    // trompicones»: el DataChannel (y el túnel SCTP FIABLE+ORDENADO por el
    // relevo de PeerJS) ENCOLA cuando la red no da abasto; una cola
    // creciente son segundos de retraso y el buffer del receptor salta al
    // llegar la ráfaga (head-of-line blocking en el túnel: un paquete
    // perdido congela TODOS los que vienen detrás). La pose es REEMPLAZABLE
    // (la nueva corrige la vieja — spec §5): si el canal arrastra cola,
    // este tick de pose NO se envía; los eventos SÍ (viajan en el paquete
    // o en su _flushEvents — son la parte irremplazable).
    // v3.7.2-NETAAA · T4: dc/bp se miden ARRIBA (antes del snapshot) y el
    // túnel añade su umbral propio de 16 KiB para pose/snapshot rutinaria.
    if (bp > 131072) return;                        // ahogado: ni eventos (van al próximo tick)
    if (bp > 32768 && !this._pend.length) return;   // pose nueva descarta la vieja
    if (tunAhogado && !this._pend.length) return;   // T4: túnel — pose rutinaria fuera
    this._poseAcc = 0;
    const pose = hasPose ? this._samplePose(g) : null;
    // reenvío de eventos no confirmados (spec §5: hasta ack, máx 8/paquete)
    const pendEvs = this._pend.slice(0, PPNET.VP.MAX_EVENTS).map((e) => e.ev);
    const pk = {
      seq: (this._seq + 1) & 0xffff,
      ack: this._ackP, ackBits: this._myAckBits(),
      sendTime: now, echoTime: this._echoTime,
      echoDelay: this._echoAt ? Math.min(65535, now - this._echoAt) : 0,
      pose,
      evs: pendEvs.length ? pendEvs : null,
    };
    this._seq = pk.seq;
    this._clock.markSent(now);
    // r43: yAnchor viaja en el paquete (el spread {...pk} moría aquí)
    pk.yAnchor = DIMS.tableTopY;
    const n2 = PPNET.encodePacket(this._txBuf, pk);   // r43: búfer reutilizado
    if (!n2) return;
    // r36 (v3.6.132): seq sólo a los que VIAJAN en este paquete (los 8
    // primeros) — el ack no puede dar por recibido lo que no se envió
    for (const e of this._pend.slice(0, PPNET.VP.MAX_EVENTS)) e.seqs.push(pk.seq);
    this._fastSend(this._txOut(n2), now);
  }

  /** r43 · la SALIDA del búfer reutilizado: DataChannel directo = VISTA
   *  (cero copia/cero allocation — send() clona los bytes de la vista);
   *  túnel PeerJS = slice (BinaryPack serializa su propia copia igual). */
  _txOut(n) {
    return this._tunnel ? this._txBuf.slice(0, n)
      : new Uint8Array(this._txBuf, 0, n);
  }

  _flushEvents(now) {
    // r112 (H7 de la auditoría r111): MISMO criterio de salida que _sendFast
    // (1477) — en túnel _fast/_fastOpen no abren por construcción, así que la
    // guardia vieja volvía los flushes inmediatos de HIT/HANDOFF/cruce no-ops
    // y los eventos críticos esperaban al tick de pose (~33 ms extra cada uno).
    // En túnel sigue el camino normal: _fastSend ya encapsula por conn.
    if (!this._pend.length ||
        (!this._tunnel && (!this._fast || !this._fastOpen))) return;
    const pk = {
      seq: (this._seq + 1) & 0xffff, ack: this._ackP, ackBits: this._myAckBits(),
      sendTime: now, echoTime: this._echoTime,
      echoDelay: this._echoAt ? Math.min(65535, now - this._echoAt) : 0,
      pose: null,
      evs: this._pend.slice(0, PPNET.VP.MAX_EVENTS).map((e) => e.ev),
      yAnchor: DIMS.tableTopY,
    };
    this._seq = pk.seq;
    this._clock.markSent(now);
    const n = PPNET.encodePacket(this._txBuf, pk);   // r43: búfer reutilizado
    if (!n) return;
    // r36 (v3.6.132): seq sólo a los que VIAJAN en este paquete (los 8
    // primeros) — el ack no puede dar por recibido lo que no se envió
    for (const e of this._pend.slice(0, PPNET.VP.MAX_EVENTS)) e.seqs.push(pk.seq);
    this._fastSend(this._txOut(n), now);
  }

  _fastSend(buf, now) {
    // P1 · simulador opcional de latencia/jitter (0 coste cuando está apagado)
    const _simD = (typeof window !== 'undefined' && window.__PP_NETLAB_DELAY_MS) || 0;
    if (_simD > 0 && !this._simBypass) {
      const _simJ = (typeof window !== 'undefined' && window.__PP_NETLAB_JITTER_MS) || 0;
      const dMs = Math.max(0, _simD + (_simJ ? (Math.random() - 0.5) * 2 * _simJ : 0));
      const copy = buf && typeof buf.slice === 'function' ? buf.slice(0) : buf;
      window.setTimeout(() => {
        if (!this.online) return;
        this._simBypass = true;
        try { this._fastSend(copy, performance.now()); } finally { this._simBypass = false; }
      }, dMs);
      return;
    }
    // v3.6.74 · r82 · vía TÚNEL: el paquete binario viaja encapsulado por
    // la DataConnection PeerJS (binario intacto; el receptor lo desenreda
    // en onData y entra por el MISMO _onFast). PeerJS serializa ArrayBuffer
    // como binario sin tocar — a cambio de fiabilidad/orden (SCTP fiable):
    // el jitter buffer y la FSM ya toleran ese régimen.
    if (this._tunnel) {
      try { this.conn.send({ k: 'f2', b: buf }); } catch { /* conn cerrándose */ }
      return;
    }
    // r132 · 11ª (soak de estrés, volcado del flake): un DataChannel sin
    // `send` utilizable (stub transitorio, SCTP en cierre, replace async)
    // enmudecía al EMISOR en silencio — el try tragaba el TypeError cada
    // frame y el watchdog del RIVAL mataba la partida a los 12 s sin un
    // solo diagnóstico. Ahora el fallo persistente (>1.5 s de intentos)
    // degrada LIMPIO a v1 (_v2Fail: espejo cosmético, la partida sigue) en
    // vez de morir zombi; los fallos transitorios del cierre no disparan.
    try {
      if (!this._fast || typeof this._fast.send !== 'function') {
        throw new Error('dc sin send');
      }
      this._fast.send(buf);
      this._fsErrT = 0;
    } catch (_e) {
      if (this.v2 === 'ok' && this.online) {
        if (!this._fsErrT) this._fsErrT = now;
        if (now - this._fsErrT > 1500) {
          this._fsErrT = 0;
          try { this._v2Fail(T('net_legacy')); } catch { /* ya degradado */ }
          return;
        }
      } else {
        this._fsErrT = 0;
      }
    }
  }

  /** v3.6.74 · r82 · activa el túnel PeerJS para el canal fast */
  _enterTunnel() {
    if (this._tunnel || this.v2 !== 'pending') return;
    this._tunnel = true;
    this._stats.turn = true;   // reutiliza la marca «camino no directo»
    // r75 · v3.6.166 · el túnel es SCTP FIABLE+ORDENADO por internet: a
    // 60 Hz cada pérdida cuesta un parón de TODA la cola (head-of-line) —
    // 30 Hz honestos desde el origen + contrapresión (ver _sendFast).
    // r77 · FASE 173 · ya NO es para siempre: _tunSalud vigila el enlace
    // y sube a 60 Hz cuando aguanta; y si el ICE directo abre después,
    // _exitTunnel retira el túnel y devuelve el mando al camino rápido.
    this._poseHz = PPNET.VP.POSE_HZ_LOW;
    this._tunT = 0; this._tunSalud = 0;
    this._v2ChannelsUp();
  }

  /** r77 · FASE 173 · retira el túnel: el ICE directo abrió DESPUÉS (con
   *  el TURN de Cloudflare el handshake lento ya tiene final feliz) — la
   *  pose vuelve a 60 Hz por el camino rápido y el watchdog de ICE vuelve
   *  a armar (el gate `!this._tunnel` deja de taparlo). Deja huella QoS. */
  _exitTunnel(why) {
    if (!this._tunnel) return;
    this._tunnel = false;
    this._poseHz = PPNET.VP.POSE_HZ;
    this._tunT = 0; this._tunSalud = 0;
    try { this.game?.onNetStatus?.(); } catch { /* */ }
    this._teleQos('exit_tun_' + (why || 'ok'));
  }

  /** r77 · FASE 173 · CALIDAD DE SERVICIO legible: la garantía del dueño
   *  hecha números — camino, ping, jitter, pérdida de la ventana y
   *  cadencia de pose actual. Todo de las señales que YA medía el enlace
   *  (reloj compartido r79 + ventana de pérdida r36). */
  qos() {
    if (this.v2 !== 'ok') {
      return { e: 'off', ping: 0, jit: 0, per: 0, hz: 0, tun: this._tunnel ? 1 : 0 };
    }
    const rs = this._clock ? this._clock.rttStats() : { med: 0 };
    const lw = this._lossWin();
    const per = Math.round((1 - lw.n / Math.max(1, lw.g + lw.n)) * 100);
    const jit = Math.round(this._clock?.jitter || 0);
    const ping = Math.round(rs.med || 0);
    const directo = !this._tunnel;
    let e;
    if (directo) e = this._degraded ? 'ajustada'
      : (ping > 0 && ping < 60 && jit < 15 && per < 2 ? 'excelente' : 'bien');
    else e = this._poseHz >= PPNET.VP.POSE_HZ ? 'tun60' : 'tun30';
    return { e, ping, jit, per, hz: this._poseHz, tun: this._tunnel ? 1 : 0 };
  }

  /** r77 · una línea para el subtítulo de AJUSTES › RENDIMIENTO:
   *  «RED 24 ms · EXCELENTE» — i18n con las claves net_* de c00. */
  qosTexto() {
    try {
      const q = this.qos();
      if (q.e === 'off') return '';
      const est = T('net_q_' + q.e);
      return T('net_red', { p: q.ping, e: est });
    } catch { return ''; }
  }

  /** r77 · huella de QoS en telemetría (jamás rompe la red — patrón r82) */
  _teleQos(ev) {
    try {
      if (window.__PP_TELE && window.__PP_TELE.ev && this.v2 === 'ok') {
        window.__PP_TELE.ev('net_qos', Object.assign({ ev: ev || 'q' }, this.qos()));
      }
    } catch { /* telemetría jamás rompe la red */ }
  }

  /** muestreo de pose: cabeza (cámara XR) + manos (grips), en marco NET */
  _samplePose(g) {
    const out = this._poseSmp || (this._poseSmp = {
      hp: [0, 0, 0], hq: [0, 0, 0, 1], lp: [0, 0, 0], lq: [0, 0, 0, 1],
      rp: [0, 0, 0], rq: [0, 0, 0, 1], fl: 0,
    });
    const cam = g.camera;
    out.hp[0] = cam.position.x; out.hp[1] = cam.position.y; out.hp[2] = cam.position.z;
    out.hq[0] = cam.quaternion.x; out.hq[1] = cam.quaternion.y;
    out.hq[2] = cam.quaternion.z; out.hq[3] = cam.quaternion.w;
    let fl = 0;
    for (let i = 0; i < 2; i++) {
      const grip = g.grips[i];
      const tgt = i === 0 ? out.lp : out.rp;
      const tq = i === 0 ? out.lq : out.rq;
      if (grip) {
        const gConn = !g.connected || g.connected[i] !== false;
        const gMoved = (grip.position.x * grip.position.x + grip.position.y * grip.position.y + grip.position.z * grip.position.z) > 1e-6;
        if (gConn || gMoved) {
          tgt[0] = grip.position.x; tgt[1] = grip.position.y; tgt[2] = grip.position.z;
          // v3.6.94 · r102 · LA MANO CON PALA VIAJA COMO CUATERNIÓN VISUAL:
          // q = grip ⊗ montura viva (paddleMounts[i] ya lleva
          // mountQuatFor(handOf) ⊗ gripOffsetQ — la MISMA fórmula probada del
          // camino v1). Antes viajaba el grip CRUDO y el receptor multiplicaba
          // la montura SIN conjugarla por el espejo de 180°: R⊗(grip⊗M)⊗R⁻¹
          // es (R⊗grip⊗R⁻¹)⊗(R⊗M⊗R⁻¹), y (R⊗grip⊗R⁻¹)⊗M difiere en el roll
          // completo de la montura (~166°) — el rival veía la pala RODADA y su
          // hoja desplazada ~26 cm del verdadero («multijugador imposible»).
          // El receptor (c12) ya NO multiplica nada: quatFromNet conjuga el
          // visual entero, igual que hacía el camino v1 desde v2.91.
          if (i === g.paddleHand) {
            const mq = (g.paddleMounts && g.paddleMounts[i] && g.paddleMounts[i].quaternion)
              || mountQuatFor(g.handOf && g.handOf[i] === 'left' ? 'left' : 'right');
            const qv = NetLink._poseQ || (NetLink._poseQ = new THREE.Quaternion());
            qv.copy(grip.quaternion).multiply(mq);
            tq[0] = qv.x; tq[1] = qv.y; tq[2] = qv.z; tq[3] = qv.w;
          } else {
            tq[0] = grip.quaternion.x; tq[1] = grip.quaternion.y;
            tq[2] = grip.quaternion.z; tq[3] = grip.quaternion.w;
          }
          fl |= 1 << i;                                  // mano rastreada
        }
      }
    }
    // r110 · SEMÁNTICA DEL BIT 4 = «pala en la mano IZQUIERDA (slot 0)»
    if (g.paddleHand === 0 && g.grips && g.grips[0]) fl |= 4;
    // v3.6.74 · r82 · LATERALIDAD FÍSICA de la mano de la pala (bit 8):
    // el hueco del mando (slot 0/1) NO es la mano física — un jugador
    // diestro puede llevar la pala en el slot izquierdo. El avatar del
    // rival necesita la MANO REAL para su montura (mountQuatFor), si no
    // la pala del avatar nace rodada 90° en los jugadores con huecos
    // cruzados. (La pala del validador usa la POSICIÓN — sin cambio.)
    if (g.grips[g.paddleHand] && g.handOf && g.handOf[g.paddleHand] === 'left') fl |= 8;
    // r84 · DUELOS LOCOS · GIGANTE (bit 16): el tamaño de MI pala viaja en
    // la pose — el avatar rival crece/decrece sin mensaje ni códec nuevo
    // (POSE=31 B intacto: el bit comparte el byte fl ya existente)
    // r39 · la MEGA del Arcano comparte el bit 16: el rival VE la pala
    // grande igual que la GIGANTE de r84 (mismo transporte, gratis).
    if (g._dlOn && (g._dlOn('gigante') || g._dlOn('mega'))) fl |= 16;
    out.fl = fl;
    return out;
  }

  /** estado de bola a arrays de marco NET (espejo de emisión, en crudo) */
  _stateNet(v3, arr) {
    const T = DIMS.tableTopY;
    if (arr) {
      arr[0] = -v3.x; arr[1] = v3.y - T; arr[2] = -3.2 - v3.z;
      return arr;
    }
    return [-v3.x, v3.y - T, -3.2 - v3.z];
  }
  _velNet(v3) { return [-v3.x, v3.y, -v3.z]; }
  /* r48 · CLAMP DEL CABLE: LOCA (y el EFECTO del Arcano) multiplica el giro
   * local ×2 y el tope LOCAL sube a spinMax×efectoSpinTope = 330 rad/s —
   * pero el validador §12 del RECEPTOR rechaza spin > VP.MAX_SPIN (220) como
   * GRAVE: golpe desaparecido + resync-req en plena partida. El giro LOCAL
   * queda intacto (la curva que yo veo es la buena); sólo lo que VIAJA se
   * clampa a la magnitud máxima legal — el receptor integra la curva al
   * máximo que su árbitro acepta. Emisión por _spinNet = un solo punto que
   * cubre localHit, crossedNet y cualquier evolución futura. */
  _spinNet(v3) {
    const MAX = PPNET.VP.MAX_SPIN;
    const m = Math.hypot(v3.x, v3.y, v3.z);
    if (m > MAX && m > 0) {
      const k = MAX / m;
      return [-v3.x * k, v3.y * k, -v3.z * k];
    }
    return [-v3.x, v3.y, -v3.z];
  }

  _onFast(buf) {
    // P1 · simulador opcional de latencia/jitter en recepción (0 coste si off)
    const _simD = (typeof window !== 'undefined' && window.__PP_NETLAB_DELAY_MS) || 0;
    if (_simD > 0 && !this._simInBypass) {
      const _simJ = (typeof window !== 'undefined' && window.__PP_NETLAB_JITTER_MS) || 0;
      const dMs = Math.max(0, _simD + (_simJ ? (Math.random() - 0.5) * 2 * _simJ : 0));
      const copy = buf && typeof buf.slice === 'function' ? buf.slice(0) : buf;
      window.setTimeout(() => {
        if (!this.online) return;
        this._simInBypass = true;
        try { this._onFast(copy); } finally { this._simInBypass = false; }
      }, dMs);
      return;
    }
    if (this.v2 !== 'ok') {
      // r140 · un paquete fast DECODIFICADO prueba vida aunque yo esté
      // degradado a v1 y no lo consuma — antes el degradado moría de
      // hambre a los ~12 s mientras el rival (aún en v2) seguía emitiendo
      // pose (la partida viva se cortaba por un lado solo).
      this._onFastVida(buf);
      return;
    }
    const now = performance.now();
    const o = this._pktIn || (this._pktIn = {});
    o.yAnchor = DIMS.tableTopY;                    // ancla Y del tapete
    o.evs = [];
    // r123 · ESCUDO DEL CANAL FAST (hardening F1): un paquete malformado
    // (nEvs > bytes reales) lanzaba RangeError DENTRO del handler del
    // datachannel y abortaba el procesado del paquete (eco NTP, acks,
    // reloj, pérdida). Ahora se descarta como caído y el enlace sigue.
    let pkt = null;
    try { pkt = PPNET.decodePacket(buf, o); } catch (_e) { pkt = null; }
    if (!pkt) return;
    // r140 · la frescura se sella DESPUÉS de decodificar: una lluvia de
    // paquetes binarios basura ya no mantiene el watchdog «vivo» (partida
    // zombi frente a un par roto/hostil que sólo emite ruido).
    this._lastFastAt = now;
    // v3.6.74 · r82 · ECO NTP VIVO: la cabecera fast lleva echoTime/echoDelay
    // para que EL OTRO reconstruya t1 y refine el reloj (spec §4) — pero
    // estos dos campos nunca se escribían (solo a 0 en startV2): el refinado
    // NTP estaba MUERTO y el offset quedaba congelado en el ancla gruesa.
    // Con el ancla sesgada (fácil ±30-80 ms en Wi-Fi real) el validador
    // rechazaba por «tHit en el futuro» TODOS los golpes remotos del
    // partido, sin UI y sin recuperación. Ahora cada paquete recibido
    // alimenta el eco del siguiente.
    this._echoTime = pkt.sendTime;
    this._echoAt = now;
    this._onAckFrom(pkt);
    this._clock.onPacket(pkt, now);
    this._trackLoss(pkt.seq);
    if (pkt.pose) {
      // muestra del rival al jitter buffer (marco NET, reloj HOST)
      this._lastPoseAt = now;
      // v3.6.74 · r82 · SELLO POR CAPTURA, no por llegada: la muestra se
      // estampa con el sendTime del EMISOR reconstruido en reloj HOST
      // (mismo truco wrap-safe de NetClock.onPacket). Estampar con la
      // llegada retrasaba cada muestra un one-way entero (~17-50 ms) y el
      // validador juzgaba el golpe con la pose ANTERIOR al instante real.
      const tRef = this._clock.nowHost(now);
      const tHost = tRef + PPNET.wrapDiff(pkt.sendTime, PPNET.u32(tRef));
      this._jb.push(tHost, {
        hp: pkt.pose.hp, hq: pkt.pose.hq, lp: pkt.pose.lp, lq: pkt.pose.lq,
        rp: pkt.pose.rp, rq: pkt.pose.rq, fl: pkt.pose.fl,
      });
      this._jb.autoDelay(this._poseHz, this._clock.jitter);
    }
    // FASE 251 · DOBLES · poses de IA entrantes (Modo A, lado del guest):
    // se guardan con marca de frescura — c12 las interpola y pinta.
    if (pkt.ai && pkt.ai.length) {
      this.remoteAI = pkt.ai;
      this.remoteAIT = now;
    }
    for (const ev of pkt.evs) {
      if (this._seenEv.has(ev.id)) continue;             // dedupe (spec §10)
      this._seenEv.set(ev.id, now);
      if (this._seenEv.size > 256) {
        // poda del mapa de dedupe
        for (const [k, t] of this._seenEv) if (now - t > 5000) this._seenEv.delete(k);
        // r142 · tope DURO: la poda sólo quita entradas >5 s — un flood de
        // ids nuevos en <5 s crecía el Map sin límite (memoria)
        if (this._seenEv.size > 512) {
          const exceso = this._seenEv.size - 512;
          let quita = 0;
          for (const k of this._seenEv.keys()) {
            this._seenEv.delete(k);
            if (++quita >= exceso) break;
          }
        }
      }
      if (ev.t !== PPNET.VP.EV.SNAP) this._fastIn.push(ev);
      else this._fastIn.push(ev);
    }
  }

  /** r140 · vida desde el canal fast en modo degradado: decodificar el
   *  paquete (sin aplicarlo) basta para probar que el par respira — el
   *  degradado no muere de hambre mientras el rival siga jugando en v2. */
  _onFastVida(buf) {
    const o = this._pktIn || (this._pktIn = {});
    o.yAnchor = DIMS.tableTopY;
    o.evs = [];
    let pkt = null;
    try { pkt = PPNET.decodePacket(buf, o); } catch (_e) { pkt = null; }
    if (pkt) this._lastFastAt = performance.now();
  }

  _onAckFrom(pkt) {
    // (a) confirma MIS eventos contenidos en paquetes ya acked (spec §5)
    for (let i = this._pend.length - 1; i >= 0; i--) {
      const e = this._pend[i];
      for (const s of e.seqs) {
        if (this._ackCovers(pkt.ack, pkt.ackBits, s)) { e.done = true; break; }
      }
      if (e.done) this._pend.splice(i, 1);
    }
    // (b) registra el seq recibido para mi propio ack/ackBits de envío
    //     r37 (v3.6.133) · el ack SOLO AVANZA: en el canal sin orden un
    //     paquete viejo que llega tarde movía _ackP hacia ATRÁS y la
    //     máscara dejaba de cubrir los seqs recientes — el rival
    //     retransmitía eventos YA entregados hasta que un paquete nuevo
    //     restauraba la ventana (tráfico y presión de dedupe de más).
    //     r37b · el seq es u16: el wrapDiff u32 del reloj se pierde en la
    //     envoltura de 16 bits (0xffff→0 le parece un salto de −65535) —
    //     se usa _seqDiff, la MISMA aritmética que _ackCovers/_myAckBits.
    if (!this._ackInit || NetLink._seqDiff(pkt.seq, this._ackP) > 0) {
      this._ackP = pkt.seq;
      this._ackInit = true;
    }
    this._recvHist.push(pkt.seq);
    if (this._recvHist.length > 40) this._recvHist.shift();
  }
  /** r37 (v3.6.133) · diferencia con envoltura u16 para los SEQ del canal
   *  fast (el PPNET.wrapDiff del reloj es u32: en el giro 0xffff→0 de los
   *  seq ve un salto hacia atrás de 65535 y los acks/máscaras/pérdida se
   *  quedaban CIEGOS durante media vuelta del contador (~18 min a 60 Hz,
   *  una partida larga lo cruza). Firma con signo, como wrapDiff. */
  static _seqDiff(a, b) {
    let d = (a - b) & 0xffff;
    if (d >= 0x8000) d -= 0x10000;
    return d;
  }
  _ackCovers(ack, bits, seq) {
    if (seq === ack) return true;
    const d = NetLink._seqDiff(ack, seq);
    if (d > 0 && d <= 32) return ((bits >>> (d - 1)) & 1) === 1;
    return false;
  }
  /** máscara de los 32 seq anteriores al último recibido (spec §5) */
  _myAckBits() {
    let bits = 0;
    for (const s of this._recvHist) {
      if (s === this._ackP) continue;
      const d = NetLink._seqDiff(this._ackP, s);
      if (d >= 1 && d <= 32) bits |= (1 << (d - 1));
    }
    return bits >>> 0;
  }
  _trackLoss(seq) {
    const ring = this._recvRing;
    const last = ring.length ? ring[ring.length - 1] : seq;
    const d = NetLink._seqDiff(seq, last);   // r37: u16-safe (el giro 0xffff→0 NO es un salto)
    // r36 (v3.6.132) · hueco de PÉRDIDA real: 2..64 paquetes. Un salto
    // mayor es una PARADA (reinicio de ICE, pestaña congelada), no pérdida:
    // antes se sumaba entero a _gaps (acumulativo DE POR VIDA) y un único
    // atasco de 5 s (watchdog de ICE) dejaba la pose degradada a 30 Hz
    // PARA SIEMPRE — la recuperación exigía <4 % de pérdida vital,
    // imposible tras el atasco (y con ~15 pérdidas totales en la sesión,
    // ya no se recuperaba ni sin atascos).
    if (d > 1 && d <= 64) this._gaps += d - 1;
    ring.push(seq);
    if (ring.length > 128) ring.shift();
    // r36 (v3.6.132) · ventana VIVA: los huecos que cuentan son los DENTRO
    // del anillo (span − recibidos); cuando la ráfaga de pérdida sale de
    // la ventana, el ratio cae y la pose recupera sus 60 Hz (spec §11:
    // «pérdida SOSTENIDA», no vitalicia).
    const lw = this._lossWin();
    this._recvs = lw.n;
    const loss = lw.g / Math.max(1, lw.g + lw.n);
    // r75 · v3.6.166 · degradación también por JITTER: el Wi-Fi del casco
    // (ahorro de energía, dos cascos en la misma red) junta paquetes SIN
    // «perderlos» — llegadas en ráfaga con huecos — y a 60 Hz el resultado
    // es exactamente el «va a saltos» del informe: la cola entra en ráfaga,
    // el buffer escupe y se vacía. Bajar a 30 Hz en jitter EMA > 28 ms
    // (recuperar con < 18 ms) reparte las ráfagas.
    const jitterAlto = this._clock && this._clock.jitter > 28;
    if (loss > PPNET.VP.LOSS_LOW || jitterAlto) {
      this._lossLowT += 1;
      if (this._lossLowT > 90 && !this._degraded) { this._degraded = true; this._poseHz = PPNET.VP.POSE_HZ_LOW; }
    } else {
      this._lossLowT = Math.max(0, this._lossLowT - 2);
      const jitterOk = !this._clock || this._clock.jitter < 18;
      if (this._degraded && loss < 0.04 && jitterOk) {
        this._degraded = false;
        // P1: recuperar a 60 Hz también en túnel WSS (baja a 30 solo si hay pérdida/jitter)
        this._poseHz = PPNET.VP.POSE_HZ;
      }
    }
  }

  /** r36 (v3.6.132) · huecos y recibidos DENTRO de la ventana del anillo
   *  (anillo NO monótono por reordenación: clamp a ≥0 y al total contado
   *  — el mismo número que usa _trackLoss y el que enseña netInfo). */
  _lossWin() {
    const ring = this._recvRing || [];
    const n = ring.length;
    if (n < 2) return { g: 0, n };
    const span = NetLink._seqDiff(ring[n - 1], ring[0]);   // r37: u16-safe
    const g = Math.max(0, Math.min(this._gaps, span - (n - 1)));
    return { g, n };
  }

  /* ---- eventos de bola del juego (llamados por c12) ---- */

  /** golpeo LOCAL (sagrado): mismo frame, sin esperar red (spec §1) */
  netLocalHit(isServe) {
    if (this.v2 !== 'ok') { this.sendHit(isServe); return; }
    const g = this.game;
    const nowH = this._clock.nowHost(performance.now());
    // v3.7.2-NETAAA · T3 · SECUENCIA DE GOLPEO: cada toss/golpe propio
    // avanza el contador monótono de sesión. En el cable v2 la identidad
    // del evento es su `id` (monótono, jamás se resetea con el saque — a
    // diferencia de `shot`); el receptor lo usa como hitSeq para descartar
    // paquetes atrasados. En v1 viaja explícito como `hs`.
    this._hitSeq++;
    const ev = this._ball.localHit(isServe, {
      p: this._stateNet(g.ball.pos), v: this._velNet(g.ball.vel), s: this._spinNet(g.ball.spin),
    }, nowH);
    this._queueEv(ev);
    this._flushEvents(performance.now());   // inmediato, sin esperar tick
    this._stats.hits++;
    this._stats.maxBallSpeed = Math.max(this._stats.maxBallSpeed, g.ball.vel.length());
    this._syncOwnerFromBall();
    // el catch-up visual nace en el PRÓXIMO golpe del rival
    this._visOffMs = 0; this._visOff = null;
  }

  /** lanzamiento al aire del saque (visual para el rival, spec §10) */
  netLocalToss() {
    if (this.v2 !== 'ok') return;
    const g = this.game;
    const nowH = this._clock.nowHost(performance.now());
    this._hitSeq++;   // v3.7.2-NETAAA · T3: el toss también es golpeo (hitSeq)
    const ev = this._ball.localToss({
      p: this._stateNet(g.ball.pos), v: this._velNet(g.ball.vel), s: [0, 0, 0],
    }, nowH);
    this._queueEv(ev);
    this._flushEvents(performance.now());
  }

  /** cruce limpio del plano de la red con bola propia → BALL_HANDOFF */
  watchOwnCross(ball) {
    if (this.v2 !== 'ok') return;
    const cz = DIMS.tableCenterZ;
    const pz = ball.__netZ === undefined ? ball.pos.z : ball.__netZ;
    ball.__netZ = ball.pos.z;
    if (this._ball.state !== 'own') return;
    if ((pz - cz) * (ball.pos.z - cz) > 0) return;      // sin cruce aún
    const nowH = this._clock.nowHost(performance.now());
    const ev = this._ball.crossedNet({
      p: this._stateNet(ball.pos), v: this._velNet(ball.vel), s: this._spinNet(ball.spin),
    }, nowH);
    if (ev) {
      this._queueEv(ev);
      this._flushEvents(performance.now());
      this._stats.handoffs++;
      this._syncOwnerFromBall();
    }
  }

  /** observación del fantasma (cruce sin traspaso → provisional, spec §7) */
  observeGhost(ball) {
    if (this.v2 !== 'ok') return;
    const cz = DIMS.tableCenterZ;
    const pz = ball.__netZ === undefined ? ball.pos.z : ball.__netZ;
    ball.__netZ = ball.pos.z;
    if (this._ball.state === 'ghost' &&
        (pz - cz) * (ball.pos.z - cz) <= 0) {
      this._ball.observeGhostCross(this._clock.nowHost(performance.now()));
    }
    if (this._ball.maybeProvisional(this._clock.nowHost(performance.now()))) {
      this._stats.provAuth++;
      this._syncOwnerFromBall();
    }
  }

  /** la bola murió en MI mitad (doble bote/fuera/red/…): reclamo (spec §7)
   *  r81: la identidad del rallye es rules.rallySeq (rallyId NO existía:
   *  undefined en los CLAIM → el libro de reclamos colisionaba a partir del
   *  primer punto y el marcador se congelaba en ambos extremos). */
  ballDiedLocal(winnerLocal, cause) {
    if (this.v2 !== 'ok') return null;
    const g = this.game;
    const r = g.rules;
    const rallyId = r.rallySeq;
    const isAuth = this._ballMineAtDeath();
    const dec = this._sync.localPoint(rallyId, winnerLocal, cause,
      r.scorePlayer, r.scoreAi, isAuth, performance.now());
    if (dec.send) {
      this._stats.claims++;
      this.sendRel(dec.send);
      this._claimFallback = { r: rallyId, t: performance.now() };
    }
    return dec;
  }

  _ballMineAtDeath() {
    // la autoridad al morir: la bola estaba en mi poder (auth/own/provisional)
    return this._ball.mine;
  }

  /** LET detectado localmente: con física idéntica en ambos extremos, los
   *  dos lados detectan el LET de sus botes (reales o fantasma) y aplican
   *  retryServe sin red — el siguiente saque re-alinea rallySeq. */
  retryLet(cause) {
    if (this.v2 !== 'ok') return { apply: true, send: null };
    return { apply: true, send: null };
  }

  /* r128 · A1 (auditoría r120): VERIFICACIÓN DE CLAIMS. El claim remoto
   * queda EN ESPERA 600 ms para dar al árbitro local la primera oportunidad;
   * se resuelve por (a) punto local del mismo rally (confronta ganadores:
   * ack y, si difieren, resync del host) o (b) timeout — en cruces ghost el
   * rival puede ser el único que vio el punto (r122) y se aplica tal cual.
   * El ack se envía al RESOLVER, no al recibir. */
  _holdClaim(m, wMapped) {
    if (!this._held) this._held = new Map();
    if (this._held.has(m.r)) return;                 // dedup del mismo rally
    const timer = window.setTimeout(() => {
      const h = this._held && this._held.get(m.r);
      if (!h) return;
      this._held.delete(m.r);
      const resp = this._sync.onClaim(m, wMapped);   // aplicará (r > applied)
      this.sendRel(resp.ack);
      if (resp.apply && this.game) this._applyRemoteClaim(m, wMapped);
      if (!resp.agree && this.role === 'host') this._sendResync();
      // r142 · la ventana sale de la CONSTANTE (c09b VP.CLAIM_TIMEOUT era
      // código muerto: 0,7 s declarados vs 600 ms hardcodeados)
    }, Math.round((PPNET.VP.CLAIM_TIMEOUT || 0.6) * 1000));
    this._held.set(m.r, { m, wMapped, timer });
  }

  _resolverHeld(r, winnerLocal) {
    if (!this._held) return;
    const h = this._held.get(r);
    if (!h) return;
    this._held.delete(r);
    window.clearTimeout(h.timer);
    const agree = (h.m.w === 'let') || (winnerLocal === h.wMapped);
    this.sendRel({ k: 'ack', r, agree });
    if (!agree && this.role === 'host') this._sendResync();
  }

  /** r128 · A1: el estado se reinció — ningún claim en espera puede
   *  aplicarse ya (aplicarían un punto sobre una partida reinciada). */
  _limpiaHeld() {
    if (!this._held) return;
    for (const h of this._held.values()) {
      try { window.clearTimeout(h.timer); } catch { /* */ }
    }
    this._held.clear();
  }

  /** r130 · FIX LIBRO DE RECLAMOS ENTRE PARTIDAS: MatchSync.applied
   *  sobrevivía al mstart (sólo onResync lo ponía a −1 y el resync lo
   *  aplica el INVITADO). El rally 1 de la revancha colisionaba con el
   *  rally 1 del partido anterior: los claims caían por el camino
   *  «duplicado» SIN confrontación — si los dos extremos discrepaban,
   *  la divergencia era INVISIBLE (sin dispute, sin resync) hasta que
   *  rallySeq superaba al applied viejo. La partida nueva REINICIA el
   *  libro y limpia claims en espera (lo llama onNetMatchStart de c12,
   *  único punto por el que pasan TODOS los arranques). */
  resetLibro() {
    if (this._sync) this._sync.onResync();
    this._limpiaHeld();
    this._lastClaimMs = 0;
  }

  _applyRemoteClaim(m, wMapped) {
    const g = this.game;
    if (!g) return;
    if (m.w === 'let') {
      // LET del rival (su mitad): repetir saque si mi árbitro no lo vio
      if (g.rules.state === 'rally') {
        // r140 · la causa llega saneada de frontera (32 car): el texto
        // arbitrario sin tope se pintaba entero en el HUD cada frame
        g.processIntents(g.rules.retryServe(typeof m.c === 'string'
          ? m.c.slice(0, 32) : 'let'));
      }
      return;
    }
    // reclamo en perspectiva YA espejada (wMapped): imponer el punto.
    // r112 (H4 de la auditoría r111): el claim SIEMPRE procede del otro
    // extremo — la causa se remapea siempre a mi perspectiva, también
    // cuando el anfitrión aplica el claim de un invitado (antes solo se
    // invertía si el receptor era invitado y el host leía «culpa tuya»
    // la culpa real del rival).
    g.processIntents(g.rules.forcePoint(wMapped,
      NetLink.remapCause(typeof m.c === 'string' ? m.c.slice(0, 32) : '',
        true), m.r));
  }

  _sendResync(esDisputa = true) {
    const r = this.game?.rules;
    if (!r) return;
    // v3.7.2-NETAAA · T2: el resync por CAMBIO DE ESTADO del anfitrión
    // (point→serve, juego nuevo) es RUTINA del protocolo nuevo, no una
    // disputa — la telemetría de disputas sólo cuenta las curas.
    if (esDisputa) this._stats.disputes++;
    // r142 · los claims EN ESPERA del EMISOR mueren con el resync: el
    // re-anclaje es la verdad final — aplicar un held 600 ms DESPUÉS
    // (timer del hold) escribía ENCIMA de la verdad ya adoptada por ambos
    // extremos (ack agree=true que nadie re-anclaba → divergencia sin
    // dispute ni cura). _resolverHeld ya limpia antes de llamar aquí.
    this._limpiaHeld();
    // v3.7.2-NETAAA · T2 · RESYNC COMPLETO CON SECUENCIA MONÓTONA: el
    // correlativo `seq` (++_stateSeq) deja fuera a los resyncs viejos o
    // duplicados; el paquete lleva la SERIE (bo), el MODO (md), la
    // identidad del rallye RESUELTO (ar = _appliedRally real del anfitrión)
    // y los anuncios send-once pendientes (pt/gw/rt) para que el invitado
    // reconstruya voz/cartel/sonido sin esperar el espejo v1.
    const seq = ++this._stateSeq;
    this.sendRel({
      k: 'resync', seq, sp: r.scorePlayer, sa: r.scoreAi, sv: r.server,
      st: r.state, tp: r.totalPoints, gp: r.gamesPlayer, ga: r.gamesAi,
      gn: r.gameNo, fs: r.firstServer,
      // r122 · el abridor del juego viaja también (computeNextServer lo
      // deriva de gameOpener): sin él, un resync que cruce el cambio de
      // juego (mejor de 3) rotaba el saque al revés todo el juego nuevo.
      go: r.gameOpener,
      // v3.6.74 · r82 · banderas del ÁRBITRO: sin ellas el resincronizado
      // seguía juzgando el rally con lastHitter/validBounce suyos (puntos
      // fantasma tras un RESYNC en pleno intercambio)
      lh: r.lastHitter || null, vb: !!r.validBounce,
      // r48 · IDENTITY DEL RALLYE: si el rechazo de un saque/HIT dejó al
      // receptor con rallySeq/shot ATRÁS, el correlativo del validador
      // rechazaría TODO el rallye siguiente (degradación a puntuación por
      // CLAIM del anfitrión). El resync lleva el rallySeq vivo y el
      // aplicador lo ancla (appliedRally incluido — sin él el guardia
      // anti-duplicado bloquearía el CLAIM del rallye re-anclado).
      rs: r.rallySeq | 0,
      // v3.6.142 · FASE 144 · correlativo de GOLPES del rallye vivo
      // (BallAuth.shot — ctx.lastShot del validador): sin él, un resync
      // en RALLYE (st ≠ 'serve') re-anclaba rallySeq pero dejaba el shot
      // del receptor ATRÁS → el próximo HIT del anfitrión caía como
      // TRAMPA grave (shot X ≠ Y+1) y la partida se degradaba a CLAIM.
      // Autoridad del anfitrión: su contador viaja y el aplicador lo
      // re-ancla (en saque no hace falta: setHeld lo re-arma a 0).
      sh: this._ball ? (this._ball.shot | 0) : 0,
      // r130·3 · FIX #8 (arnés M adverso, run 5): el GANADOR del último
      // rallye resuelto, en perspectiva del ANFITRIÓN — el aplicador
      // re-ancla el libro de reclamos (MatchSync.applied/appliedW) que
      // onResync() deja a −1: sin él, el libro del invitado divergía del
      // del anfitrión tras CUALQUIER cura por resync (divergencia
      // invisible, exactamente la clase que el r130 selló al empezar
      // partida). Tolerante: builds viejos no lo envían (appliedW=null).
      aw: this._sync ? this._sync.appliedW : null,
      // v3.7.2-NETAAA · T2: campos NUEVOS del resync completo (tolerantes:
      // builds viejos los ignoran). ar viaja con el rallye ya RESUELTO
      // (en rally vivo el anfitrión conserva el rally anterior — jamás
      // envenena las guardias anti-duplicado del receptor, fix r130).
      bo: r.bestOf | 0,
      ar: r._appliedRally | 0,
      md: r.mode,
      pt: this.lastPoint || null,
      gw: this.lastGame || null,
      rt: this.lastRetry || null,
    });
    // FASE 251 · DOBLES 4 · el anfitrión de dobles4 no tiene this.conn:
    // el resync y TODO control de partida viajan por broadcast de sala.
    if ((this._salaMax || 2) > 2) this.broadcastSala({ k: 'resync-bc', m: {
      seq, sp: r.scorePlayer, sa: r.scoreAi, sv: r.server,
      st: r.state, tp: r.totalPoints, gp: r.gamesPlayer, ga: r.gamesAi,
      gn: r.gameNo, fs: r.firstServer, go: r.gameOpener,
      lh: r.lastHitter || null, vb: !!r.validBounce,
      rs: r.rallySeq | 0, sh: this._ball ? (this._ball.shot | 0) : 0,
      aw: this._sync ? this._sync.appliedW : null,
      bo: r.bestOf | 0, ar: r._appliedRally | 0, md: r.mode,
      pt: this.lastPoint || null, gw: this.lastGame || null,
      rt: this.lastRetry || null,
    } });
    // v3.7.2-NETAAA · T2: los anuncios son SEND-ONCE — se limpian al
    // salir (el siguiente resync lleva los nuevos, nunca repetidos).
    this.lastPoint = null; this.lastGame = null; this.lastRetry = null;
  }

  _applyResync(m) {
    const r = this.game?.rules;
    if (!r) return;
    // r132 · 8ª (soak S): el resync es la AUTORIDAD del anfitrión re-anchando
    // la partida — un paquete corrupto/hostil NO puede envenenar el estado
    // sombra (antes st/sa/sp/sv/fs se aplicaban EN CRUDO: state=undefined,
    // marcador con strings/NaN, server basura — el juego del invitado quedaba
    // errático). Sólo se acepta un resync numéricamente sano; si se pierde
    // uno legítimo, el watchdog y el siguiente resync re-anclan.
    if (m.st !== 'serve' && m.st !== 'rally' && m.st !== 'point' && m.st !== 'over') return;
    const numOk = (v) => typeof v === 'number' && Number.isFinite(v) &&
      v >= 0 && Number.isInteger(v);
    if (![m.sa, m.sp, m.tp, m.gp, m.ga, m.gn].every(numOk)) return;
    if ((m.sv !== 'player' && m.sv !== 'ai') ||
        (m.fs !== 'player' && m.fs !== 'ai')) return;
    // r140 · go/lh también de dominio: forjar gameOpener/lastHitter con
    // basura rompía la rotación ITTF del juego nuevo (divergencia de HELD
    // tipo «yo tenía que sacar»). null/undefined son legítimos (el
    // anfitrión manda lh:null cuando no hay golpeador aún).
    if (m.go != null && m.go !== 'player' && m.go !== 'ai') return;
    if (m.lh != null && m.lh !== 'player' && m.lh !== 'ai') return;
    // v3.7.2-NETAAA · T2: SECUENCIA MONÓTONA — un resync VIEJO o duplicado
    // (reenvío tardío del canal fiable) jamás REGRESA el estado del
    // invitado. Builds viejos sin `seq` siguen entrando (compatibilidad:
    // el gate sólo actúa con el campo presente).
    if (m.seq !== undefined) {
      if (!Number.isInteger(m.seq) || m.seq <= this._lastStateSeq) return;
      this._lastStateSeq = m.seq;
    }
    if (m.rej && this._stats) {
      this._stats.hitsRejected = (this._stats.hitsRejected || 0) + 1;
      this._stats.lastRejectReason = String(m.rej);
    }
    this._sync.onResync();
    // r122 · FIX MARCADOR INVERTIDO: sp/sa/sv/fs/gp/ga/lh viajan en
    // perspectiva del ANFITRIÓN («player» = él) y se aplicaban EN CRUDO —
    // el único camino que no remapeaba (v1 applySync y mstart sí): el
    // invitado quedaba con el marcador del revés, sumaba sus puntos en el
    // hueco del rival y podía coronar victoria/ELO falsos. Espejo EXACTO
    // del applySync v1 (líneas ~624-640).
    const gu = this.role === 'guest';
    // v3.7.2-NETAAA · T2: PERSPECTIVA ÚNICA MAPEADA — el helper PURO de
    // NetLink sustituye al flip() local (misma semántica para 'player'/'ai';
    // una sola fuente de verdad para todo identificador del anfitrión).
    const flip = (x) => NetLink.sideFromHost(x, gu);
    r.scorePlayer = gu ? m.sa : m.sp;
    r.scoreAi = gu ? m.sp : m.sa;
    r.server = gu ? flip(m.sv) : m.sv;
    r.state = m.st; r.totalPoints = m.tp;
    r.gamesPlayer = gu ? m.ga : m.gp;
    r.gamesAi = gu ? m.gp : m.ga;
    r.gameNo = m.gn;
    r.firstServer = gu ? flip(m.fs) : m.fs;
    r.gameOpener = m.go !== undefined ? (gu ? flip(m.go) : m.go) : r.gameOpener;
    // v3.7.2-NETAAA · T2: la SERIE (bo) y el MODO (md) viajan con el resync
    // completo (dominios acotados — un valor basura no toca el partido).
    if (Number.isInteger(m.bo) && m.bo >= 1 && m.bo <= 5) r.bestOf = m.bo;
    if (m.md === 'match' || m.md === 'duelos' || m.md === 'survival') r.mode = m.md;
    // r82: el árbitro de mitad hereda las banderas del anfitrión
    if (m.lh !== undefined) r.lastHitter = gu ? flip(m.lh) : m.lh;
    if (m.vb !== undefined) r.validBounce = !!m.vb;
    // r48 · rallySeq del anfitrión (identidad del rallye vivo): re-ancla la
    // identidad y la guardia anti-duplicado — tras un rechazo de saque el
    // correlativo del validador vuelve a cuadrar y el CLAIM del rallye
    // re-anclado NO queda bloqueado por _appliedRally viejo.
    // v3.7.2-NETAAA · T2: el anclaje admite TAMBIÉN rs=0 — al cerrar un
    // juego, el resetGame del anfitrión deja el correlativo a CERO y el
    // invitado (bloqueado, sin resetGame propio) sólo puede aprenderlo del
    // resync: sin esto, el juego 2 del mejor de N arrastraba el rallySeq del
    // juego 1 y el correlativo del validador rompía TODO el juego nuevo.
    if (Number.isInteger(m.rs) && m.rs >= 0 && m.rs < 100000) {
      r.rallySeq = m.rs;
      // r130·3 · FIX #7 (arnés M adverso): _appliedRally SOLO si el rallye
      // que viaja ya está RESUELTO en el anfitrión (st ≠ 'rally'). En un
      // resync EN RALLYE VIVO, marcar rs como aplicado envenenaba las DOS
      // guardias del receptor: su detección local del punto (netGuard de
      // applyPoint) Y el CLAIM/forcePoint del anfitrión — el punto de ese
      // rallye jamás se aplicaba en el invitado (H 9-8 · G 7-9: el orden
      // rechazo→resync→punto lo disparaba bajo pérdida). El re-anclaje del
      // rallySeq se mantiene SIEMPRE (el correlativo del validador lo
      // necesita); sólo el sello de «aplicado» es condicional.
      if (m.st !== 'rally') r._appliedRally = m.rs;
      // r130·3 · FIX #8: el LIBRO de reclamos se re-ancla con la verdad del
      // anfitrión cuando el rallye viaja resuelto (onResync() lo deja a −1
      // para el mstart, pero en MITAD DE PARTIDA eso divergía el libro sin
      // tocar el marcador). aw = ganador aplicado en perspectiva anfitrión.
      if (m.st !== 'rally' && this._sync && typeof m.rs === 'number' && m.rs > 0) {
        this._sync.applied = m.rs;
        this._sync.appliedW = (m.aw === 'player' || m.aw === 'ai')
          ? (gu ? flip(m.aw) : m.aw) : null;
      }
    }
    // v3.7.2-NETAAA · T2: _appliedRally REAL del anfitrión (m.ar) — la
    // verdad del libro de reclamos sin inferirla del estado. En rally vivo
    // el anfitrión conserva el rally ANTERIOR (jamás envenena las guardias
    // anti-duplicado del receptor — fix r130 intacto); si el build es viejo
    // (sin ar) manda el condicional de arriba.
    if (Number.isInteger(m.ar) && m.ar >= -1 && m.ar < 1000000) {
      r._appliedRally = m.ar;
    }
    // r48 · y si el resync aterriza en SAQUE, la FSM de bola vuelve al HELD
    // reglamentario (shot a 0 — el correlativo del próximo saque cuadra;
    // camino del agent A: «si m.st === 'serve', re-armar setHeld»).
    if (m.st === 'serve') {
      // v3.7.2-NETAAA · T2/T5: el saque nuevo LIBERA todo bloqueo del punto
      // anterior — bola descongelada, banderas de bote a cero (el árbitro
      // del invitado juzga el rallye nuevo desde blanco) y propiedad de la
      // bola 100 % alineada con r.server (T3: cero pelotas invisibles).
      r.serveOwnPending = false;
      r.mustBounceOpp = false;
      r.validBounce = false;
      const gb = this.game && this.game.ball;
      if (gb) gb.frozen = false;
      if (this._ball) this._ball.setHeld(r.server === 'player');
      this.syncServeOwner();
    }
    // v3.7.2-NETAAA · T2: fin del enfrentamiento — la bola muerta vuelve a
    // volar decorativa durante la fanfarria (idéntico al camino local).
    if (m.st === 'over' && this.game && this.game.ball) {
      this.game.ball.frozen = false;
    }
    // v3.6.142 · FASE 144 · resync EN RALLYE (st ≠ 'serve'): re-ancla el
    // correlativo de golpes del validador (ctx.lastShot = _ball.shot).
    // Hoy sólo se re-anclaba en saque vía setHeld: en rallye vivo un HIT
    // perdido dejaba el shot atrás y el próximo HIT del anfitrión caía
    // como trampa grave. Sólo el NÚMERO — el estado visual de la bola lo
    // reconcilia el próximo evento HIT/HANDOFF (autoridad: anfitrión).
    if (m.st !== 'serve' && Number.isInteger(m.sh) && m.sh >= 0 &&
        m.sh < 1000000 && this._ball) {
      this._ball.shot = m.sh;
    }
    // r142 · el resync repinta el ESTADO VISIBLE del saque: aterrizar en
    // 'serve' con sacador distinto dejaba el cartel anterior («tu saque»
    // fantasma) y tossed residual bloqueando el gatillo hasta un intent
    // real (agent A7) — el juego repinta cartel y limpia el saque.
    if (m.st === 'serve') this.game?.onNetResyncPost?.(r);
    // v3.7.2-NETAAA · T2: ANUNCIOS LOCALES con el resync completo — voz,
    // sonido y cartel en PERSPECTIVA del invitado (espejo del applySync v1;
    // pt/gw/rt son send-once: el anfitrión los limpió al emitir).
    try {
      const g2 = this.game;
      if (g2 && g2.audio) {
        if (m.pt && typeof m.pt === 'object') {
          const wL = (m.pt.w === 'player') ? 'ai' : 'player';
          const cL = T('cause_' + NetLink.remapCause(
            typeof m.pt.c === 'string' ? m.pt.c.slice(0, 32) : '', true),
            { opp: r.opp() });
          r.message = wL === 'player'
            ? T('point_you', { cause: cL, rally: '' })
            : T('point_opp', { opp: r.opp(), cause: cL, rally: '' });
          g2.audio.point(wL === 'player');
          if (wL === 'player') g2.audio.applause(false);
        }
        if (typeof m.rt === 'string' && m.rt) {
          r.message = T('retry_serve',
            { cause: T('cause_' + NetLink.remapCause(m.rt.slice(0, 32), true)) });
        }
        if (m.gw && typeof m.gw === 'object' &&
            r.mode === 'match' && r.bestOf > 1) {
          const wL = (m.gw.w === 'player') ? 'ai' : 'player';
          const pL = gu ? m.gw.q : m.gw.p;
          const qL = gu ? m.gw.p : m.gw.q;
          g2.audio.announce(wL === 'player'
            ? T('ann_game_you', { p: pL, q: qL, a: r.gamesPlayer, b: r.gamesAi })
            : T('ann_game_opp', { opp: r.opp(), p: pL, q: qL, a: r.gamesPlayer, b: r.gamesAi }),
            true);
        }
      }
    } catch (eAn) { /* el anuncio jamás rompe el resync */ }
  }

  /** intents de PUNTO local (processIntents, c12): enviar/suprimir
   *  r81: rallySeq como identidad del rallye (ver ballDiedLocal). */
  onLocalPointIntent(it) {
    if (this.v2 !== 'ok') return true;    // v1: siempre aplicar (host arbiter)
    const g = this.game;
    const isAuth = this._ballMineAtDeath();
    const dec = this._sync.localPoint(g.rules.rallySeq, it.winner, it.cause || '',
      g.rules.scorePlayer, g.rules.scoreAi, isAuth, performance.now());
    if (dec.send) {
      this._stats.claims++;
      this.sendRel(dec.send);
      // r82: rallyId NO existía (undefined) — la identidad real es rallySeq
      this._claimFallback = { r: g.rules.rallySeq, t: performance.now() };
    }
    // r128 · A1: si había un claim remoto EN ESPERA para este rally, se
    // resuelve con mi veredicto local (ack al rival + resync si difieren).
    if (dec.apply && this._held && this._held.size) {
      this._resolverHeld(g.rules.rallySeq, it.winner);
    }
    return dec.apply;
  }

  onLocalRetryIntent(it) {
    return this.retryLet(it.cause || 'let');
  }

  /** saque determinista desde el marcador (spec §9): HELD del sacador.
   *  r130 · FIX (bug #3 de la auditoría): TODOS los llamadores (c12 ×4)
   *  pasan un BOOLEANO (rules.server === 'player'), pero aquí se comparaba
   *  con el STRING 'player' → setHeld(false) SIEMPRE: la bola quedaba
   *  HELD del RIVAL en los DOS extremos (nadie tenía la bola propia) y
   *  sólo el resync (setHeld directo, booleano correcto) corría al
   *  invitado. Ahora tolera booleano y string. */
  setServeHeld(serverLocal) {
    if (this.v2 !== 'ok') return;
    const mio = serverLocal === true || serverLocal === 'player';
    this._ball.setHeld(mio);
    this._syncOwnerFromBall();
    const g = this.game;
    if (g && !mio) {
      // bola del rival: quieta hasta su lanzamiento (visual honesta)
      g.ball.vel.set(0, 0, 0);
      g.ball.spin.set(0, 0, 0);
    }
  }

  _syncOwnerFromBall() {
    this.owner = this._ball.mine ? this.mySide() : this.oppSide();
  }

  _queueEv(ev) {
    // v3.6.74 · r82 · IDENTIDAD ÚNICA EN LA COLA (punto de estrangulamiento):
    // HIT (netLocalHit), TOSS (localToss) y HANDOFF (crossedNet) nacían SIN
    // id y el códec los sellaba con `e.id & 0xffff` = **0** — el dedupe del
    // receptor (`_seenEv.has(ev.id)`) se comía TODO evento tras el primero:
    // punto 1 «funcionaba» (la autoridad provisional de 300 ms enmascaraba
    // el traspaso deduplicado) y desde el punto 2 el receptor jamás veía
    // saques, golpes ni traspasos («veo las palas pero no puedo jugar la
    // bola»). Los SNAP ya traían id propio; el resto lo recibe AQUÍ.
    if (ev.id === undefined || ev.id === null) ev.id = this._evId++;
    // r141 · el EMISOR tampoco envía eventos no finitos (un NaN local de la
    // física viajaba, el rival descartaba el PAQUETE entero y su espejo se
    // congelaba mientras el NaN persistiera — la frontera del receptor
    // queda como cinturón)
    const arrFin = (a) => !a || (Array.isArray(a) && a.every(Number.isFinite));
    if (!arrFin(ev.p) || !arrFin(ev.v) || !arrFin(ev.s)) return;
    this._pend.push({ ev, seqs: [], done: false });
    if (this._pend.length > 24) {
      // r140 · el techo descarta primero SNAP (corrección suave que se
      // re-emite cada ~100 ms): antes soltaba el evento más VIEJO, que
      // podía ser el HIT/HANDOFF que sostiene el rallye (el rival jugaba
      // con la trayectoria vieja → muertes distintas → claims cruzados).
      const iSnap = this._pend.findIndex((e) => e.ev.t === PPNET.VP.EV.SNAP);
      this._pend.splice(iSnap >= 0 ? iSnap : 0, 1);
    }
  }

  /** drenado de eventos entrantes (c12 animate, antes de la física) */
  _drainFast() {
    if (!this._fastIn.length) return;
    const g = this.game;
    if (!g) { this._fastIn.length = 0; return; }
    const evs = this._fastIn;
    this._fastIn = [];
    for (const ev of evs) this._applyFastEv(ev, g);
  }

  _predictBallForward(p, v, s, dtSec, writeSpin = false) {
    if (!(dtSec > 0.001)) return;
    let pb = this._predBall;
    if (!pb) {
      pb = {
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        spin: new THREE.Vector3(),
        __ghost: true,
        __ppAcc: 0,
      };
      this._predBall = pb;
    }
    const predEvs = this._predEvs || (this._predEvs = []);
    pb.pos.copy(p);
    pb.vel.copy(v);
    if (s) pb.spin.copy(s);
    else pb.spin.set(0, 0, 0);
    pb.__ppAcc = 0;
    predEvs.length = 0;
    stepPhysics(dtSec, pb, [], predEvs);
    predEvs.length = 0;
    p.copy(pb.pos);
    v.copy(pb.vel);
    if (writeSpin && s) s.copy(pb.spin);
  }

  _addVisOff(dx, dy, dz, ms = 85) {
    let ox = dx, oy = dy, oz = dz;
    const cur = this._visOff;
    if (cur && cur.t > 0 && cur.ms > 0) {
      const k = Math.pow(Math.max(0, cur.t / cur.ms), 1.4);
      ox += cur.x * k;
      oy += cur.y * k;
      oz += cur.z * k;
    }
    const mag = Math.hypot(ox, oy, oz);
    if (mag > 0.35 && mag > 0) {
      const sc = 0.35 / mag;
      ox *= sc; oy *= sc; oz *= sc;
    }
    if (cur) {
      cur.x = ox; cur.y = oy; cur.z = oz;
      cur.ms = ms; cur.t = ms;
    } else {
      this._visOff = { x: ox, y: oy, z: oz, ms, t: ms };
    }
  }

  _applyFastEv(ev, g) {
    // v3.7.2-NETAAA · T3 · SECUENCIA MONÓTONA hitSeq: el `id` del evento es
    // el correlativo de SESIÓN (jamás se resetea con el saque, al contrario
    // que `shot`). Un HIT/HANDOFF/SNAP atrasado por reordenación del canal
    // fast o por reenvío tras pérdida NO puede teletransportar la bola
    // hacia atrás ni devolverla a HELD tras el saque siguiente. Los
    // golpeos aceptados (HIT/HANDOFF) avanzan el contador; los SNAP lo
    // confrontan sin avanzarlo (el snapshot no es un golpe: avanzarlo a
    // 30 Hz podría tragarse el HIT nuevo que vuela justo detrás).
    if (Number.isFinite(ev.id)) {
      if (ev.id <= this._lastRecvHitSeq) return;
      if (ev.t !== PPNET.VP.EV.SNAP) this._lastRecvHitSeq = ev.id;
    }
    // r142 · GATE DE SHOT ante reordenación (el fast es unordered): un
    // HANDOFF(n) que llegara ANTES que el HIT(n) fijaba shot=n y el HIT
    // posterior caía en el correlativo como TRAMPA FALSA (resync-req +
    // sospechosa, Wi-Fi multipath real). El evento atrasado se descarta:
    // el orden real lo cura el próximo paquete en secuencia.
    if (this._ball && typeof ev.shot === 'number') {
      if (ev.t === PPNET.VP.EV.HIT && ev.shot <= this._ball.shot) return;
      if (ev.t === PPNET.VP.EV.HANDOFF && ev.shot < this._ball.shot) return;
    }
    const nowH = this._clock.nowHost(performance.now());
    if (ev.t === PPNET.VP.EV.SNAP) {
      // r110 · REPARACIÓN DE SERVE ATASCADO: SNAPs sólo emite quien tiene la
      // bola viva (own/auth). Si MI bola sigue HELD del rival (holder='opp')
      // y llegan SNAPs, su saque YA está en el aire en su casco — el TOSS o
      // el HIT del saque se perdió o fue rechazado — y yo me quedaría con la
      // bola congelada en la mano PARA SIEMPRE («no deja ni sacar ni
      // jugar»). Libero el hold y paso a fantasma DESDE el estado del SNAP:
      // el glue toma el mando y el rallye sigue siendo honesto.
      if (this._ball.state === 'held' && this._ball.holder === 'opp') {
        this._ball.state = 'ghost';
        this._ball.mine = false;
        const pR = NetLink.posFromNetArr(ev.p);
        const vR = NetLink.vecFromNetArr(ev.v);
        g.ball.pos.copy(pR);
        g.ball.vel.copy(vR);
        if (g.ballMesh) g.ballMesh.visible = true;
        g.ball.frozen = false;   // v3.7.2-NETAAA · T3: bola viva del rival
        g._netTossLive = true;   // r43: sellado con _netTossAt (caduca 2,5 s)
        g._netTossAt = performance.now();
        return;
      }
      // corrección suave del fantasma (sin ack, spec §5/§8)
      if (this._ball.state === 'ghost') {
        // FASE 251 · DOBLES · dbRaw: involución R al wire pre-espejado
        // (marco compartido); el 1v1 lee el wire tal cual (convención r81).
        const p = this.dbRaw ? NetLink.posInvolucra(ev.p) : NetLink.posFromNetArr(ev.p);
        const v = this.dbRaw ? NetLink.vecInvolucra(ev.v) : NetLink.vecFromNetArr(ev.v);
        // Compensar latencia unidireccional (wrap-safe) antes de comparar
        const rawAge = (typeof ev.tSnap === 'number' && Number.isFinite(ev.tSnap))
          ? PPNET.wrapDiff(PPNET.u32(nowH), ev.tSnap) : 0;
        const ageSec = Math.max(0, Math.min(0.10, rawAge / 1000));
        if (ageSec > 0.001) {
          this._predictBallForward(p, v, g.ball.spin, ageSec, false);
        }
        const err = g.ball.pos.distanceTo(p);
        if (err < 0.06) {
          // Banda muerta de 6 cm: evita micro-tirones a 30 Hz por jitter Wi-Fi
          if (err > 0.02) g.ball.vel.lerp(v, 0.08);
        } else if (err <= 0.60) {
          const ox = g.ball.pos.x, oy = g.ball.pos.y, oz = g.ball.pos.z;
          const D = DIMS;
          const enJuicio = Math.abs(p.x) <= D.tableHalfWidth + 0.30 &&
            Math.abs(p.z - D.tableCenterZ) <= D.tableHalfLength + 0.30 &&
            p.y <= D.tableTopY + 0.42;
          const kP = enJuicio ? 0.28 : 0.16;
          const kV = enJuicio ? 0.22 : 0.12;
          g.ball.pos.lerp(p, kP);
          g.ball.vel.lerp(v, kV);
          this._addVisOff(ox - g.ball.pos.x, oy - g.ball.pos.y, oz - g.ball.pos.z, 85);
        } else {
          g.ball.pos.copy(p);
          g.ball.vel.copy(v);
          this._visOff = null;
        }
      }
      return;
    }
    if (ev.t === PPNET.VP.EV.HIT) {
      // r122 · guardia de estado (espejo de la v1, ~781-784): un HIT
      // atrasado/duplicado (retransmisión tras pérdida) NO puede resucitar
      // un rallye ya puntuado — antes beginServeRally('ai') corría
      // incondicional y revivía el rallye con el punto ya contado.
      const stG = g.rules.state;
      if (stG !== 'rally' && !(stG === 'serve' && (ev.kind === 1 || ev.kind === 2))) {
        return;
      }
      // validación del receptor (spec §12) — r81: pose en el marco NET y
      // en el instante del golpe (antes: marco crudo del emisor contra
      // ev.p espejado → TODO golpe remoto rechazado por distancia absurda)
      const pad = this._remotePadNet(ev.kind, ev.tHit);
      const ctx = {
        nowHost: nowH, lastShot: this._ball.shot, lastHitT: this._lastRemoteHitT,
        padPos: pad,
      };
      const v = this._val.hit(ev, ctx);
      if (!v.ok) {
        if (this._val.serious >= 3) { this._stats.suspect = true; }
        // r122 · red de seguridad: un saque/HIT legal rechazado (p.ej.
        // «tHit en el futuro» con ancla gruesa mala al inicio) dejaba este
        // lado ATASCADO para siempre — reglas en 'serve' sin intent que
        // las mueva. El rechazo pide resync: el atasco se repara en un RTT.
        const nowMs = performance.now();
        if (nowMs - (this._lastResyncReq || 0) > 1000) {
          this._lastResyncReq = nowMs;
          if (this.role === 'host') this._sendResync();
          else this.sendRel({ k: 'resync-req' });
        }
        return;
      }
      // r121 · la CADENCIA cuenta GOLPES, no lanzamientos: el toss (kind 2)
      // NO es un golpeo — un saque ejecutado rápido tras el lanzamiento
      // (~150-200 ms, humano real con toss bajo) es juego legal, no trampa.
      // Antes el toss sellaba _lastRemoteHitT y el saque llegaba «<150 ms
      // después del golpe anterior» → RECHAZADO → el rival «no deja sacar».
      if (ev.kind !== 2) this._lastRemoteHitT = ev.tHit;
      // v3.7.2-NETAAA · T3: golpe NUEVO del rival aceptado → la bola VIVE:
      // descongelada y visible (cero pelotas invisibles tras un punto).
      g.ball.frozen = false;
      if (g.ballMesh) g.ballMesh.visible = true;
      // r81 · posFromNetArr devuelve THREE.Vector3: el glue r79 lo INDEXABA
      // (p[0] = undefined → bola NaN → «no llega nada del rival»). copy().
      // FASE 251 · DOBLES · dbRaw: involución R al wire pre-espejado (la
      // velocidad/spin v2 viajan espejados → también involución) y el golpe
      // remoto es del COMPAÑERO (slot 'mate', equipo 'player').
      const p = this.dbRaw ? NetLink.posInvolucra(ev.p) : NetLink.posFromNetArr(ev.p);
      const vl = this.dbRaw ? NetLink.vecInvolucra(ev.v) : NetLink.vecFromNetArr(ev.v);
      const sl = this.dbRaw ? NetLink.spinInvolucra(ev.s) : NetLink.spinFromNetArr(ev.s);
      g.ball.pos.copy(p);
      g.ball.vel.copy(vl);
      g.ball.spin.copy(sl);
      if (ev.kind === 2) {
        // lanzamiento al aire del saque del rival: SOLO visual (spec §10)
        // r81: la bola HELD se libera YA en mi lado (el rival la tiene en
        // el aire) — antes seguía holdLock y congelada hasta el golpe
        this._ball.state = 'ghost';
        this._ball.mine = false;
        g.ballMesh.visible = true;
        g._netTossLive = true;   // r43: sellado con _netTossAt (caduca 2,5 s)
        g._netTossAt = performance.now();
        return;
      }
      // avance de nacimiento: dt·k con tope (spec §8)
      const ff = this._ball.onRemoteHit(ev, nowH, PPNET.VP.FF_K, PPNET.VP.FF_MAX);
      if (ff.adv > 0.001) {
        const ghostEvs = this._ghostEvs || (this._ghostEvs = []);
        stepPhysics(ff.adv, g.ball, [], ghostEvs);
        ghostEvs.length = 0;   // los botes del fantasma suenan por processEvents
      }
      this._stats.hits++;
      this._stats.maxBallSpeed = Math.max(this._stats.maxBallSpeed, g.ball.vel.length());
      // catch-up visual: la bola se dibuja retrasada interpDelay→0 en 200 ms
      this._visOffMs = PPNET.VP.CATCHUP_MS;
      // regla: saque (kind 1) o golpe de rallye (kind 0)
      // FASE 251 · DOBLES · dbRaw: el golpeador se DEDUCE de la mitad del
      // golpe en el marco compartido (z = −3.2 − ev.p[2] > TABLE_CZ ⇒ lado
      // humano ⇒ COMPAÑERO; z < TABLE_CZ ⇒ lado IA ⇒ la IA del anfitrión).
      // Sólo un humano alcanza bolas en su lado y sólo las IA golpean en el
      // suyo: determinista, sin bytes nuevos en el cable.
      if (ev.kind === 1) {
        if (this.dbRaw) {
          const zCom = -3.2 - ev.p[2];
          if (zCom > NetLink.TABLE_CZ) g.rules.beginServeRally('player', 'mate');
          else g.rules.beginServeRally('ai');
        } else {
          g.rules.beginServeRally('ai');
        }
      } else if (this.dbRaw) {
        const zCom2 = -3.2 - ev.p[2];
        if (zCom2 > NetLink.TABLE_CZ) {
          g.processIntents(g.rules.registerPaddleHit('player', true, 'mate'));
        } else {
          g.processIntents(g.rules.registerPaddleHit('ai', true));
        }
      } else {
        g.processIntents(g.rules.registerPaddleHit('ai', true));   // r81: golpe remoto
      }
      // sonido del golpe del rival DESDE la simulación local (spec §8)
      g.audio.paddle(
        THREE.MathUtils.clamp(g.ball.pos.x / 2.5, -1, 1),
        Math.min(1, g.ball.vel.length() / 9),
      );
      this._syncOwnerFromBall();
      return;
    }
    if (ev.t === PPNET.VP.EV.HANDOFF) {
      // r112 (H2 de la auditoría r111): guardia de estado como la rama HIT
      // (2225) — un HANDOFF atrasado que llegue fuera del rallye vivo
      // (punto cantado o saque retenido) no debe teleportar g.ball ni
      // robar la autoridad del lanzamiento del rival (spec §8).
      if (g.rules.state !== 'rally') return;
      // mi fantasma ya voló hasta ahora: comparar y corregir (spec §8)
      // v3.7.2-NETAAA · T3: traspaso aceptado → bola viva y visible.
      g.ball.frozen = false;
      if (g.ballMesh) g.ballMesh.visible = true;
      const p = this.dbRaw ? NetLink.posInvolucra(ev.p) : NetLink.posFromNetArr(ev.p);
      const vl = this.dbRaw ? NetLink.vecInvolucra(ev.v) : NetLink.vecFromNetArr(ev.v);
      const sl = this.dbRaw ? NetLink.spinInvolucra(ev.s) : NetLink.spinFromNetArr(ev.s);
      const rawCross = (typeof ev.tCross === 'number' && Number.isFinite(ev.tCross))
        ? PPNET.wrapDiff(PPNET.u32(nowH), ev.tCross) : 0;
      const dtCross = Math.max(0, Math.min(0.12, rawCross / 1000));
      if (dtCross > 0.001) {
        this._predictBallForward(p, vl, sl, dtCross, true);
      }
      // Comparar en el MISMO marco local del receptor (Y relativa a mesa)
      const T_Y = DIMS.tableTopY;
      const mineLoc = this._mineLocBuf || (this._mineLocBuf = [0, 0, 0]);
      mineLoc[0] = g.ball.pos.x; mineLoc[1] = g.ball.pos.y - T_Y; mineLoc[2] = g.ball.pos.z;
      const evLoc = this._evLocBuf || (this._evLocBuf = [0, 0, 0]);
      evLoc[0] = p.x; evLoc[1] = p.y - T_Y; evLoc[2] = p.z;
      const evForAuth = { shot: ev.shot, tCross: ev.tCross, p: evLoc };
      const corr = this._ball.onHandoff(evForAuth, mineLoc, nowH);
      if (this._stats) {
        const errCm = Math.round((corr.err || 0) * 100);
        this._stats.lastCorrCm = errCm;
        if (errCm > (this._stats.maxCorrCm || 0)) this._stats.maxCorrCm = errCm;
      }
      if (corr.kind === 'smooth' && corr.vec) {
        g.ball.pos.copy(p);
        g.ball.vel.copy(vl);
        g.ball.spin.copy(sl);
        // absorber el salto en lo visual: old - new = +corr.vec (decae en 80 ms)
        this._addVisOff(corr.vec[0], corr.vec[1], corr.vec[2], corr.ms);
      } else if (corr.kind === 'snap') {
        g.ball.pos.copy(p);
        g.ball.vel.copy(vl);
        g.ball.spin.copy(sl);
        this._visOff = null;
        this._stats.corrSnap++;
      } else {
        g.ball.vel.lerp(vl, 0.35);
        g.ball.spin.lerp(sl, 0.35);
        this._stats.corrNone++;
      }
      if (corr.kind === 'smooth') this._stats.corrSmooth++;
      this._syncOwnerFromBall();
    }
  }

  /** v3.6.73 · r81: pose de la pala del rival EN EL INSTANTE del evento,
   *  en el MISMO marco NET canónico de ev.p ([-x, y−T, −3.2−z]) para que
   *  la validación §12 compare distancias reales.
   *  · MARCO: la pose cruda del JB vive en el marco del EMISOR (con Y ya
   *    anclada a MI tapete por el códec). Antes se comparaba CONTRA ev.p
   *    (marco espejado, Y relativa) → distancia absurda (>2 m) y TODO
   *    golpe remoto rechazado: «no deja sacar ni jugar». Ahora la
   *    convertimos con poseToNetFrame (espejo exacto de _stateNet).
   *  · INSTANTE: se muestrea la muestra más próxima a ev.tHit (reloj
     *  host) — no la de reproducción retrasada del avatar (JB.sample).
   *  · MANO: en el golpe (kind 0/1) la PALA (fl&4); en el LANZAMIENTO del
   *    saque (kind 2) la mano LIBRE de la bola (la que lanza no es la que
   *    lleva la pala) — si sólo hay una mano rastreada, esa. */
  _remotePadNet(kind, tHit) {
    if (!this._jb || !this._jb.s.length) return null;
    // r121 · POSE FRESCA: la muestra para juzgar es la MÁS PRÓXIMA a tHit en
    // AMBAS direcciones (no sólo la última ≤ tHit) y debe estar a ±150 ms
    // (VP.POSE_FRESH_MS). Antes, un hueco sin pose (arranque, degradación,
    // ráfaga de pérdida) dejaba juzgar el saque/golpe contra la última
    // muestra VIEJA — una pala fantasma en un sitio que el rival abandonó
    // hace segundos — y el rechazo injusto congelaba el saque del rival
    // («no deja sacar ni jugar»). Sin pose contemporánea NO se juzga la
    // distancia (chequeo omitido); los frenos duros del validador siguen.
    let pick = null, best = Infinity;
    for (let i = this._jb.s.length - 1; i >= 0; i--) {
      const d = Math.abs(this._jb.s[i].t - tHit);
      if (d < best) { best = d; pick = this._jb.s[i]; }
    }
    if (!pick || best > PPNET.VP.POSE_FRESH_MS) return null;
    const s = pick;
    const leftTrk = !!(s.fl & 1), rightTrk = !!(s.fl & 2), padLeft = !!(s.fl & 4);
    let hand;
    if (kind === 2) {
      // lanzamiento: la mano de la bola (la NO pala, si está rastreada)
      if (padLeft && rightTrk) hand = s.rp;
      else if (!padLeft && leftTrk) hand = s.lp;
      else hand = padLeft ? s.lp : s.rp;
    } else {
      hand = padLeft ? s.lp : s.rp;
    }
    if (!hand) return null;
    return NetLink.poseToNetFrame(hand);
  }

  /** delta visual de la bola (catch-up + correcciones sumadas, Zero-GC) o null */
  visDelta(dt) {
    if (this.v2 !== 'ok') return null;
    let has = false;
    let ox = 0, oy = 0, oz = 0;
    if (this._visOff && this._visOff.t > 0) {
      const k = Math.pow(Math.max(0, this._visOff.t / this._visOff.ms), 1.4);
      this._visOff.t -= dt * 1000;
      ox += this._visOff.x * k;
      oy += this._visOff.y * k;
      oz += this._visOff.z * k;
      has = true;
      if (this._visOff.t <= 0) this._visOff = null;
    }
    if (this._visOffMs > 0) {
      const frac = this._visOffMs / PPNET.VP.CATCHUP_MS;
      this._visOffMs = Math.max(0, this._visOffMs - dt * 1000);
      const g = this.game;
      const v = g && g.ball && g.ball.vel;
      if (v && this._jb) {
        const d = (this._jb.delayMs / 1000) * frac;
        const dy = Math.max(-0.16, Math.min(0.16, -v.y * d));
        ox += -v.x * d;
        oy += dy;
        oz += -v.z * d;
        has = true;
      }
    }
    if (!has) return null;
    if (!this._visDeltaBuf) this._visDeltaBuf = new THREE.Vector3();
    return this._visDeltaBuf.set(ox, oy, oz);
  }

  /** muestra del avatar rival para el render (spec §6) */
  avatarSample(out) {
    if (this.v2 !== 'ok') return -1;
    const tHost = this._clock.nowHost(performance.now());
    return this._jb.sample(tHost, out);
  }

  pingMs() {
    if (this.v2 !== 'ok') return -1;
    return this._clock.rttStats().med;
  }
  hostNowMs() {
    return this.v2 === 'ok' ? this._clock.nowHost(performance.now()) : performance.now();
  }
  avatarStaleMs() {
    if (this.v2 !== 'ok' || !this._jb || !this._jb.s.length) return 1e9;
    return performance.now() - this._lastPoseAt;
  }
  degraded() { return this.v2 === 'ok' && this._degraded; }
  ballMine() { return this.v2 === 'ok' ? this._ball.mine : this.owner === this.mySide(); }
  ballState() { return this.v2 === 'ok' ? this._ball.state : 'legacy'; }
  v2Paused() { return this.v2 === 'ok' && (this._pausedSelf || this._pausedRemote); }
  pausedRemoteLong() {
    return this._pausedRemote && (performance.now() - this._pausedAt) > PPNET.VP.PAUSE_GRACE * 1000;
  }
  netReport() {
    if (this.v2 !== 'ok') return { mode: 'legacy-v1' };
    this._stats.tEnd = performance.now();
    return { mode: 'binario-v2', ...this._stats.summary(this._clock),
      val: { rejects: this._val.rejects, serious: this._val.serious,
             // r82: las CAUSAS de rechazo viajan en telemetría — diagnóstico
             // a distancia de un partido real fallido sin pedir logs al dueño
             log: this._val.log.slice(0, 8) } };
  }

  /** v3.6.74 · r82 · estado del enlace para HUD/QA/telemetría (visible:
   *  el dueño SABE en qué viaja la partida — P2P, túnel, v1 — y con qué
   *  salud de reloj/validador). window.__PP_NET = this en c12. */
  netInfo() {
    if (this.v2 !== 'ok') {
      return { v2: this.v2 || 'off', via: this.online ? 'sala' : '-',
        online: !!this.online, buildWarn: !!this._buildWarn };
    }
    const rs = this._clock ? this._clock.rttStats() : { med: 0, p95: 0, min: 0 };
    const lw = this._lossWin();   // r36 (v3.6.132): pérdida de la VENTANA
    return {
      v2: 'ok', via: this._tunnel ? 'tunel' : 'p2p', online: true,
      buildWarn: !!this._buildWarn,
      rtt: rs.med, rttP95: rs.p95, jitter: Math.round(this._clock.jitter || 0),
      clockOff: Math.round(this._clock.offset || 0), clockReady: !!this._clock.ready,
      jbDelay: Math.round(this._jb.delayMs || 0), starves: this._jb.starves || 0,
      loss: Math.round((1 - lw.n / Math.max(1, lw.g + lw.n)) * 100),
      ball: this._ball.state, shot: this._ball.shot, mine: this._ball.mine,
      val: { rej: this._val.rejects, serious: this._val.serious,
             log: this._val.log.slice(0, 6) },
    };
  }

  /** r82 · telemetría del enlace en CUALQUIER fin (no solo game-over):
   *  una sesión rota a mitad también deja huella diagnosticable */
  _teleReport(reason) {
    try {
      if (window.__PP_TELE && window.__PP_TELE.ev && this.v2) {
        const rep = this.netReport();
        rep.end = reason || 'fin';
        window.__PP_TELE.ev('net_match', rep);
      }
    } catch { /* telemetría jamás rompe la red */ }
  }

  _v2Fail(msg) {
    if (this.v2 === 'fail') return;
    this.v2 = 'fail';
    // r140 · ARMAR el watchdog al degradar: _lastRelAt sólo lo escribía
    // _onRel — un _v2Fail ANTES de cualquier paquete reliable dejaba
    // ultVida=0 (falsy) y el zombi de r112·H3 jamás se detectaba. Con el
    // sello aquí, la degradación arranca su propio reloj de vida (el
    // tráfico v1 que llegue lo refresca desde onData).
    this._lastRelAt = this._lastRelAt || performance.now();
    try { this._pc && this._pc.close(); } catch { /* */ }
    this._pc = null; this._fast = null; this._rel = null;
    this._fastOpen = this._relOpen = false;
    if (this._onVis) { document.removeEventListener('visibilitychange', this._onVis); this._onVis = null; }
    if (this._helloTO) { window.clearTimeout(this._helloTO); this._helloTO = null; }
    this.setStatus(this.online ? 'online' : 'off', msg);
    this.send({ k: 'v2off' });   // avisa al otro para que degrade igual
    // r140 · aviso al juego: la cuenta atrás del mstart moría CLAVADA (su
    // expiración exige v2==='ok' y cuatro guardias exigen !this._netStart —
    // saque bloqueado para siempre en el camino v1).
    try { this.game?.onNetV2Fail?.(); } catch { /* */ }
    this.game?.onNetStatus?.();
  }

  /** fimre del match (reliable) al terminar */
  sendMatchEnd(result) {
    if (this.v2 !== 'ok') return;
    this._stats.result = result;
    this._teleReport(result);
    this.sendRel({ k: 'mend', r: result });
  }

  sendRel(m) {
    if (this._rel && this._relOpen) {
      try { this._rel.send(JSON.stringify(m)); return; } catch { /* */ }
    }
    this.send(m);   // fallback: DataConnection PeerJS (fiable y ordenada)
  }

  onPeerGone(msg) {
    const wasOnline = this.online;
    const prevStatus = this.status;
    if (wasOnline && this.v2) this._teleReport('peer_gone');   // r82: diagnóstico
    this.teardown();
    // r140 · un joining abortado (el anfitrión cerró la sala mientras
    // conectaba) volvía al landing MUDO: con wasOnline=false el mensaje se
    // descartaba — ahora el corte en 'joining' se explica («sala no
    // encontrada») igual que el peer-unavailable.
    const msgFinal = wasOnline ? msg
      : (prevStatus === 'joining' && this.code
        ? T('room_not_found', { c: this.code }) : '');
    // r141 · el aborto de un joining aterriza en 'error' (el ÚNICO panel
    // que pinta statusMsg): en 'off' el mensaje era invisible — media
    // tinta del fix r140 (g), confirmada por la auditoría de lobby.
    this.setStatus(prevStatus === 'joining' && msgFinal ? 'error' : 'off', msgFinal);
    // r140 · la frescura de la sesión viaja al juego: el ELO por abandono
    // (r132 FASE 144) leía net.online que teardown acaba de poner a false —
    // la rama era código muerto y el abandono quedaba impune.
    if (wasOnline) this.game?.onNetEnded?.(msg, wasOnline);
  }

  cancel() {
    this.teardown();
    this.setStatus('off', '');
  }

  hangup() {
    // r79: firma honesta del abandono antes de cortar (spec §11)
    try { if (this.v2 === 'ok') this.sendMatchEnd('abandono'); } catch { /* */ }
    this.send({ k: 'bye' });
    // r37 (v3.6.133) · i18n: el texto del colgado viajaba hardcodeado en
    // español — un jugador en inglés cerraba su sala y leía español
    this.onPeerGone(T('bye_self'));
  }

  teardown() {
    // v3.6.71 · r79: limpieza del transporte v2
    try { if (this._onVis) document.removeEventListener('visibilitychange', this._onVis); } catch { /* */ }
    this._onVis = null;
    try { this._pc && this._pc.close(); } catch { /* */ }
    this._pc = null; this._fast = null; this._rel = null;
    this._fastOpen = this._relOpen = false;
    this.v2 = null;
    this._clock = null; this._jb = null; this._ball = null;
    this._sync = null; this._val = null; this._stats = null;
    this._pend = []; this._fastIn = []; this._seenEv = null;
    this._recvHist = null; this._mstart = null;
    this._pausedSelf = this._pausedRemote = false;
    // r142 · sellos que NO pueden sobrevivir a la sesión: _mstartAt viejo
    // hacía que mstartReciente() tragara el PRIMER EMPEZAR de la sala nueva
    // (sala rápida tras abandono, hasta 8 s); _iceAvisoAt/_lastResumeAt
    // abrían gracias de 25/5 s con un par que ya no existe.
    this._mstartAt = 0;
    this._iceAvisos = 0; this._iceAvisoAt = 0; this._lastResumeAt = 0;
    // r128 · A1: sin claims en espera al desmontar la sesión
    this._limpiaHeld();
    this._held = null; this._lastClaimMs = 0;
    try { this.conn?.close(); } catch { /* */ }
    try { this.call?.close(); } catch { /* */ }
    try { this.peer?.destroy(); } catch { /* */ }
    try { this.micStream?.getTracks().forEach((t) => t.stop()); } catch { /* */ }
    if (this.remoteAudio) { try { this.remoteAudio.srcObject = null; } catch { /* */ } }
    this.conn = null; this.call = null; this.peer = null; this.micStream = null;
    this._silent = null;
    if (this._silentCtx) {   // r122: cerrar el AudioContext del stream silencioso (fuga por reconexión)
      try { this._silentCtx.close().catch(() => { /* */ }); } catch { /* */ }
      this._silentCtx = null;
    }
    this.online = false;
    // FASE 251 · DOBLES · la sala ampliada muere con la sesión: invitados
    // extra, nombres y flags de marco compartido/AX vueltos a fábrica.
    try { for (const [, cg] of this.guests) { try { cg.close(); } catch { /* */ } } } catch { /* */ }
    this.guests = new Map();
    this._guestNames = new Map();
    this._av3Peer = '';            // AVT5 · fase 323 · el avatar del peer muere con la sesión
    this._av3Extras = new Map();
    this._salaMax = 2;
    this._salaSolo = false;
    this.dbRaw = false;
    this.dbAISend = null;
    this.remoteAI = null; this.remoteAIT = 0;
    // r143 · sello de la capa de VOZ: los getUserMedia/silentStream en
    // vuelo que resuelvan DESPUÉS de aquí se auto-destruyen (hermanos del
    // sello _v2T0 de las ofertas v2) · y el timer de diagnóstico ICE no
    // debe llamar getStats() sobre una pc cerrada
    this._vozGen = (this._vozGen || 0) + 1;
    this._vozReq = null;
    if (this._iceOkT) { clearTimeout(this._iceOkT); this._iceOkT = null; }
    this.remotePaddle = null; this.remoteBall = null;
    this._padPrev = null;                               // v2.91
    this._outEvs = []; this._inEvs = []; this._pendingHits = [];
    this.lastPoint = null; this.lastRetry = null;   // v2.25
    this.lastGame = null;                           // v3.6.29 (higiene de sesión)
    this._lastHitSent = 0;                          // v2.51
    // v3.7.2-NETAAA · T1/T2: la guardia y la perspectiva mueren con la
    // sesión (una partida local tras salir online es árbitro único de
    // nuevo) y las secuencias monótonas vuelven a cero.
    this._stateSeq = 0; this._lastStateSeq = 0;
    this._hitSeq = 0; this._lastRecvHitSeq = 0;
    try {
      if (this.game && this.game.rules) {
        this.game.rules._netGuard = false;
        this.game.rules._isGuest = false;
      }
    } catch { /* */ }
    if (this._joinTO) { window.clearTimeout(this._joinTO); this._joinTO = null; }
    if (this._helloTO) { window.clearTimeout(this._helloTO); this._helloTO = null; }   // r122: no matar la sesión NUEVA en reconexión rápida
    this.voiceState = 'off';
    this.owner = 'host';
    this._srvSide = '';
    // r130·4 · FIX #9: invalida el sello de sesión — los vuelos asíncronos
    // (_v2Offer/_v2RemoteDesc) que despierten DESPUÉS de este teardown
    // detectan el cambio de _v2T0 y abortan cerrando su pc (sin fuga).
    this._v2T0 = 0;
    this._peerGen = (this._peerGen || 0) + 1;
  }
}

/* =====================================================================
 *  ORQUESTADOR · sesión WebXR, mandos Quest 3, saque con mano libre,
 *  háptica y bucle principal
 * ===================================================================== */
// v2.28: arte de la cabecera del MENÚ PRINCIPAL (data URL JPEG incrustado
// por build_html.py — recorte del logo CRAZY PING PONG del arte del juego)


/* ═══════════ c09b_red_nucleo.js (verbatim, salvo ver selfcheck) ═══════════ */

export const PPNET = (() => {
  /* =====================================================================
   *  c09b_red_nucleo.js · PPNET — NÚCLEO DE RED MULTIJUGADOR BINARIO (r79)
   *  Spec: «Netcode multijugador online — Ping Pong VR (WebXR)» v1.0 ·
   *  26-oct-2026 (dictada por el dueño). Principios:
   *    1. El golpe propio es SAGRADO (se resuelve local, sin esperar red).
   *    2. AUTORIDAD POR MITAD DE MESA: quien tiene la bola en SU mitad
   *       decide botes, fallos y puntos de esa mitad.
   *    3. Lo visual del rival nunca afecta a la jugabilidad.
   *    4. Todo se mide (simulador de red + telemetría desde el hito 1).
   *  MÓDULO PURO: sin THREE, sin DOM, sin window — corre idéntico en el
   *  Quest (game.html), en QA Playwright (bucle local) y en Node
   *  (scripts/test_red_nucleo.mjs). Constantes VERSIONADAS (VP) — el
   *  HELLO compara PROTO y PHYS y rechaza pareja incompatible.
   *  =====================================================================
   *  Canales (net/transport):
   *    · fast     — RTCDataChannel {ordered:false, maxRetransmits:0}
   *                 (tipo UDP): paquetes binarios de pose + eventos.
   *    · reliable — RTCDataChannel {ordered:true}: JSON de control
   *                 (HELLO, READY, MATCH_START, POINT_CLAIM/ACK,
   *                 PAUSE/RESUME, RESYNC_STATE, MATCH_END, LEAVE).
   *  Espacio común de mesa: origen en el CENTRO de la superficie, x
   *  ancho, y arriba, z a lo largo; el HOST vive en -z y el invitado en
   *  +z (el espejo 180° de NetLink ya lo implementa — aquí todo viaja
   *  en crudo y cada extremo aplica su espejo UNA vez al recibir).
   *  ===================================================================== */

  /* ---------- 0 · PARÁMETROS (spec §17 — valores iniciales) ----------- */
  const VP = {
    // v3.6.94 · r102 · PROTO 2: la mano-con-pala de la pose viaja ahora como
    // CUATERNIÓN VISUAL (grip ⊗ montura viva — antes grip crudo). Dos cascos
    // con versiones distintas RECHAZAN el HELLO y caen a v1 en vez de
    // interpretar mal el cable (pala del rival rodada/desplazada).
    // r110 · PROTO 3: semántica del bit4 de pose corregida (pala=mano IZQ
    // slot 0 — antes se ponía en cualquier mano). Builds mezclados no pueden
    // compartir cable: RECHAZO de HELLO → v1 honesto y jugable.
    PROTO: 3,             // versión del protocolo binario (HELLO)
    PHYS: 1,              // versión de ballPhysics compartida (HELLO)
    BUILD: '',            // hash de build (lo rellena el juego: VERSION)

    POSE_HZ: 60,          // frecuencia de pose (30 en degradado)
    POSE_HZ_LOW: 30,      // conexión degradada (pérdida sostenida >10 %)
    SNAP_HZ: 20,          // BALL_SNAP mientras la bola vuela en mi lado

    INTERP_MIN: 40,       // retraso de reproducción del avatar (ms)
    // r75 · v3.6.166 · 120→220: en Wi-Fi real de casco (ahorro de energía,
    // dos cascos en la misma red, bandas mezcladas) el jitter EMA supera de
    // sobra 30-40 ms y el tope 120 VACIABA el buffer (starves → freeze →
    // salto al llegar la ráfaga) — el «a saltos y trompicones» del informe
    // del dueño con Quest 3 + Quest 2. El retraso del avatar es PURAMENTE
    // visual (principio 3 de la spec: lo visual del rival nunca afecta a la
    // jugabilidad): mejor 200 ms de respiro que un salto seco.
    INTERP_MAX: 220,
    EXTRAP_MAX: 0.160,    // extrapolación máxima del avatar (s) (r75: 100→160)
    // v3.7.2-NETAAA · T4 · TOPE DE EXTRAPOLACIÓN DEL RIVAL: la pala del
    // rival extrapola a lo sumo 60 ms y con AMORTIGUACIÓN EXPONENCIAL
    // (EXTRAP_TAU): en micro-cortes Wi-Fi converge a la última muestra real
    // en vez de volar con velocidad constante atravesando la mesa (los
    // 160 ms lineales de EXTRAP_MAX lanzaban la pala medio metro). Sólo
    // afecta al AVATAR (visual, principio 3 de la spec) — el cable no cambia.
    EXTRAP_CAP: 0.060,    // extrapolación máx. del avatar (s) — NETAAA
    EXTRAP_TAU: 0.025,    // constante de tiempo de la amortiguación (s)

    FF_K: 0.88,           // P1: avance de la bola al nacer (× tiempo en tránsito)
    FF_MAX: 0.165,        // P1: avance máximo (s)

    CATCHUP_MS: 140,      // P1: retraso visual inicial en el golpe del rival (ms)
    CORR_MIN: 0.02,       // <2 cm: nada
    CORR_MAX: 0.45,       // P1: 2-45 cm: corregir + absorber salto suave
    CORR_SMOOTH: 0.110,   // P1: decaimiento suave (110 ms)
    HANDOFF_TIMEOUT: 0.300, // s sin traspaso tras el cruce → autoridad provisional

    ICE_RESTART_MS: 10000,   // reintento de ICE antes de abandonar (ms)
    ICE_RESTART_MAX: 2,

    MAX_RTT_PAIR: 0.200,  // emparejamiento: RTT máximo aceptado (s) — spec §3.1

    MAX_BALL_SPEED: 30,   // validación: rapidez máxima aceptada (m/s)
    // r110 · MAX_SPIN 160→220: un giro legal ya supera 160 con muñeca rápida
    // (spinImpulse 9·m/s sobre rel 12-18 m/s en el enderezado 5.5) — rechazar
    // un golpe LEGÍTIMO regala un punto y congela el rallye («imposible
    // golpear la bola»). El cap local DIMS.spinMax (90) sigue mandando en el
    // juego normal; 220 sólo corta trampas groseras.
    MAX_SPIN: 220,        // validación: giro máximo aceptado (rad/s)
    MIN_HIT_GAP: 0.150,   // no más de un golpe cada 150 ms
    // r110 · HIT_NEAR_PAD 0,60→0,85: con JB+latencia real la pose del
    // instante exacto puede faltar ±1 muestra y el follow-through de un
    // smash recorre 25-60 cm — 0,60 rechazaba golpes honestos. 0,85 sigue
    // siendo imposible para quien no esté cerca de la bola.
    HIT_NEAR_PAD: 0.85,   // el golpe ocurrió a <85 cm de la pala del rival
    // r110 · TOL_FUTURE 120→250: el ancla gruesa del reloj puede errar ~un
    // one-way (±40-80 ms en Wi-Fi real) y el eco NTP tarda unos paquetes en
    // afinar — los PRIMEROS golpes de cada partida se rechazaban por «tHit
    // en el futuro» sin motivo real.
    TOL_FUTURE: 250,      // validación: tHit como máx. 250 ms en el futuro
                          // (r82: el ancla gruesa del reloj puede errar ~un
                          //  one-way; el eco NTP refinado la corrige en vivo)
    // r121 · POSE FRESCA PARA JUZGAR (spec §12): la muestra de pose con la
    // que se valida un golpe/saque remoto debe ser CONTEMPORÁNEA al evento
    // (±150 ms ≈ 2-3 muestras a 60 Hz + un one-way). Antes se aceptaba la
    // última muestra ≤ tHit AUNQUE viniera de un hueco sin pose (arranque,
    // degradación, ráfaga de pérdida): el validador juzgaba un saque
    // honesto contra una pala FANTASMA de hace segundos → rechazo injusto
    // → el receptor «no deja sacar ni jugar». Sin pose fiable el chequeo de
    // distancia se OMITE (los frenos duros — velocidad, giro, cadencia,
    // correlativo — siguen; y mejor un chequeo menos que un partido roto).
    POSE_FRESH_MS: 150,

    LOSS_LOW: 0.10,       // pérdida sostenida >10 % → avisar y bajar pose

    HDR: 21,              // cabecera fast: 21 bytes exactos (spec §5)
    POSE: 31,             // bloque de pose: 31 bytes exactos (spec §5)
    MAX_EVENTS: 8,        // eventos reenviables por paquete (spec §5)
    MAX_PKT: 1200,        // tamaño absoluto máximo de paquete fast
    // FASE 251 · DOBLES · poses de la IA en el cable (Modo A): el host
    // emite las palas de sus dos IA como bloques de 10 bytes
    // (pos i16×3 anclada al tapete + quat u32) tras la pose humana.
    AI_MAX: 3,
    AI_HZ: 30,            // cadencia del paquete AX (la IA es lenta: 30 basta)

    EV: { HIT: 1, HANDOFF: 2, SNAP: 3 },

    CLK_N: 16,            // muestras de reloj retenidas
    CLK_LOW: 4,           // mediana del offset de las 4 de menor RTT
    CLK_SMOOTH: 1.0,      // deslizar el offset como máximo 1 ms por segundo
    CLK_JUMP: 30,         // saltar el offset sólo si el error supera 30 ms

    COUNTDOWN_MS: 3000,   // MATCH_START: startAt = hostNow + 3000 (spec §3.8)
    PAUSE_GRACE: 3.0,     // s de pausa del rival antes de detener el reloj
    CLAIM_TIMEOUT: 0.7,   // s esperando el CLAIM del rival antes de aplicar el mío
  };

  /* ---------- 1 · matemáticas puras ---------------------------------- */
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;

  /** diferencia con envoltura u32 (los relojes viajan como u32 ms) */
  function wrapDiff(a, b) {
    let d = (a - b) >>> 0;
    if (d > 0x80000000) d -= 0x100000000;
    return d;                     // con signo, ms
  }
  const u32 = (x) => x >>> 0;

  function median(arr) {
    if (!arr.length) return 0;
    const s = arr.slice().sort((a, b) => a - b);
    const m = s.length >> 1;
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  }

  /** cuaternión [x,y,z,w] normalizado (arrays planos, sin THREE) */
  function qNorm(q) {
    const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1;
    return [q[0] / l, q[1] / l, q[2] / l, q[3] / l];
  }
  /** slerp de cuaterniones planos (mínimo camino) */
  function qSlerp(a, b, t) {
    let dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
    let bb = b;
    if (dot < 0) { bb = [-b[0], -b[1], -b[2], -b[3]]; dot = -dot; }
    if (dot > 0.9995) {
      return qNorm([
        lerp(a[0], bb[0], t), lerp(a[1], bb[1], t),
        lerp(a[2], bb[2], t), lerp(a[3], bb[3], t),
      ]);
    }
    const th = Math.acos(clamp(dot, -1, 1));
    const s = Math.sin(th);
    const wa = Math.sin((1 - t) * th) / s, wb = Math.sin(t * th) / s;
    return [
      a[0] * wa + bb[0] * wb, a[1] * wa + bb[1] * wb,
      a[2] * wa + bb[2] * wb, a[3] * wa + bb[3] * wb,
    ];
  }
  const pLerp = (a, b, t, out) => {
    out[0] = lerp(a[0], b[0], t); out[1] = lerp(a[1], b[1], t); out[2] = lerp(a[2], b[2], t);
    return out;
  };

  /* ---------- 2 · códec binario (spec §5) ----------------------------
   * Cabecera 21 B: [ver|flags u8][seq u16][ack u16][ackBits u32]
   *                [sendTime u32][echoTime u32][echoDelay u16][nEvs u16]
   * Pose 31 B (flag bit0): 3 nodos (cabeza, mano izq., mano der.) ×
   *   (pos 3×i16 @0,5 mm anclada al tapete + quat «smallest three» 32 bit)
   *   + 1 B de flags de pose (bit0: pala en mano IZQ; bit2: cabeza rastreada;
   *   bit3: manos rastreadas).
   * Eventos (flag bit1): u16 n + n × [tipo u8][eventId u16][carga]:
   *   HIT(0x01)     kind u8 · shot u16 · tHit u32 · pos/vel/spin 3×f32
   *   HANDOFF(0x02) shot u16 · tCross u32 · pos/vel/spin 3×f32
   *   SNAP(0x03)    shot u16 · tSnap u32 · pos 3×f32 · vel 3×f32
   * F flags: bit0 lleva pose · bit1 lleva eventos.                            */
  const F_POSE = 1, F_EV = 2, F_AI = 4;   // FASE 251: bloque de poses de IA

  class Writer {
    constructor(buf) { this.dv = new DataView(buf); this.n = 0; }
    w8(v) { this.dv.setUint8(this.n, v); this.n += 1; return this; }
    w16(v) { this.dv.setUint16(this.n, v, true); this.n += 2; return this; }
    w32(v) { this.dv.setUint32(this.n, v >>> 0, true); this.n += 4; return this; }
    i16(v) { this.dv.setInt16(this.n, v, true); this.n += 2; return this; }
    f32(v) { this.dv.setFloat32(this.n, v, true); this.n += 4; return this; }
  }
  class Reader {
    constructor(buf) { this.dv = new DataView(buf); this.n = 0; this.len = buf.byteLength; }
    r8() { const v = this.dv.getUint8(this.n); this.n += 1; return v; }
    r16() { const v = this.dv.getUint16(this.n, true); this.n += 2; return v; }
    r32() { const v = this.dv.getUint32(this.n, true); this.n += 4; return v; }
    ri16() { const v = this.dv.getInt16(this.n, true); this.n += 2; return v; }
    rf32() { const v = this.dv.getFloat32(this.n, true); this.n += 4; return v; }
  }

  /** quat → 32 bit «smallest three»: 2 bit índice + 3×10 bit. Se ENVÍA el
   *  componente de MAYOR magnitud como índice y los tres MENORES (siempre
   *  en [-√3/2, √3/2], pues el mayor ≥ 0,5) mapeados a [0, 1023] con
   *  centro 511,5; el mayor se reconstruye con raíz y convención >= 0
   *  (negando el cuaternión entero si hace falta — q ≡ −q).              */
  const QSCALE = 511.5 / 0.8660254037844386;   // ≈ 590,53 unidades por 1
  function quatPack(q) {
    const n = qNorm(q);
    // convención: el componente DESCARTADO (el mayor) es >= 0
    let mi = 0, ma = Math.abs(n[0]);
    for (let i = 1; i < 4; i++) if (Math.abs(n[i]) > ma) { mi = i; ma = Math.abs(n[i]); }
    const s = n[mi] < 0 ? -1 : 1;
    let out = 0, sh = 20;
    for (let i = 0; i < 4; i++) {
      if (i === mi) continue;
      const v = clamp(Math.round(n[i] * s * QSCALE + 511.5), 0, 1023);
      out |= v << sh;
      sh -= 10;
    }
    out |= mi << 30;
    return out >>> 0;
  }
  function quatUnpack(u, out) {
    const mi = (u >>> 30) & 3;
    const rest = [];
    for (let i = 0, sh = 20; i < 3; i++, sh -= 10) {
      rest.push((((u >>> sh) & 1023) - 511.5) / QSCALE);
    }
    let sumSq = 0;
    for (const r of rest) sumSq += r * r;
    const s0 = Math.sqrt(Math.max(0, 1 - sumSq));
    const q = [0, 0, 0, 0];
    let k = 0;
    for (let i = 0; i < 4; i++) {
      if (i === mi) q[i] = s0; else q[i] = rest[k++];
    }
    out[0] = q[0]; out[1] = q[1]; out[2] = q[2]; out[3] = q[3];
    return out;
  }

  const P16 = 2000;   // 0,5 mm por unidad (spec §5: ±16 m con i16)
  function wPos(w, p, yAnchor) {
    for (let i = 0; i < 3; i++) {
      const v = (i === 1 && yAnchor) ? p[1] - yAnchor : p[i];
      w.i16(clamp(Math.round(v * P16), -32768, 32767));
    }
  }
  function rPos(r, out, yAnchor) {
    for (let i = 0; i < 3; i++) {
      const v = r.ri16() / P16;
      out[i] = (i === 1 && yAnchor) ? v + yAnchor : v;
    }
    return out;
  }

  /** codifica un paquete fast completo; devuelve el nº de bytes escritos */
  function encodePacket(buf, p) {
    const w = new Writer(buf);
    let flags = 0;
    if (p.pose) flags |= F_POSE;
    if (p.evs && p.evs.length) flags |= F_EV;
    if (p.ai && p.ai.length) flags |= F_AI;   // FASE 251: DOBLES
    w.w8((VP.PROTO << 4) | (flags & 15));
    w.w16(p.seq & 0xffff).w16(p.ack & 0xffff).w32(p.ackBits >>> 0);
    w.w32(u32(p.sendTime)).w32(u32(p.echoTime)).w16(p.echoDelay & 0xffff);
    const nEvs = p.evs ? Math.min(p.evs.length, VP.MAX_EVENTS) : 0;
    w.w16(nEvs);
    if (p.pose) {
      const yA = p.yAnchor || 0;
      // orden fijo: cabeza · mano izquierda · mano derecha
      wPos(w, p.pose.hp, yA); w.w32(quatPack(p.pose.hq));
      wPos(w, p.pose.lp, yA); w.w32(quatPack(p.pose.lq));
      wPos(w, p.pose.rp, yA); w.w32(quatPack(p.pose.rq));
      w.w8(p.pose.fl & 255);
    }
    // FASE 251 · DOBLES · bloques de IA (x/z CRUDOS compartidos — igual
    // que la pose humana, que también viaja sin espejo; ancla Y idéntica:
    // sale y−T al emitir y rPos devuelve y+T absoluto al decodificar). El
    // compañero del mismo lado lee estos arrays con posFromNetPoseRaw.
    if (flags & F_AI) {
      const nas = Math.min(p.ai.length, VP.AI_MAX);
      w.w8(nas);
      const yAI = p.yAnchor || 0;
      for (let i = 0; i < nas; i++) {
        wPos(w, p.ai[i].pp, yAI);
        w.w32(quatPack(p.ai[i].pq));
      }
    }
    for (let i = 0; i < nEvs; i++) {
      const e = p.evs[i];
      w.w8(e.t).w16(e.id & 0xffff);
      if (e.t === VP.EV.HIT) {
        w.w8(e.kind & 255).w16(e.shot & 0xffff).w32(u32(e.tHit));
        for (let k = 0; k < 3; k++) w.f32(e.p[k]);
        for (let k = 0; k < 3; k++) w.f32(e.v[k]);
        for (let k = 0; k < 3; k++) w.f32(e.s[k]);
      } else if (e.t === VP.EV.HANDOFF) {
        w.w16(e.shot & 0xffff).w32(u32(e.tCross));
        for (let k = 0; k < 3; k++) w.f32(e.p[k]);
        for (let k = 0; k < 3; k++) w.f32(e.v[k]);
        for (let k = 0; k < 3; k++) w.f32(e.s[k]);
      } else if (e.t === VP.EV.SNAP) {
        w.w16(e.shot & 0xffff).w32(u32(e.tSnap));
        for (let k = 0; k < 3; k++) w.f32(e.p[k]);
        for (let k = 0; k < 3; k++) w.f32(e.v[k]);
      }
    }
    if (w.n > VP.MAX_PKT) return 0;   // violación del tamaño: paquete nulo
    return w.n;
  }

  /** decodifica; si `out` existe reutiliza sus arrays (cero asignaciones) */
  function decodePacket(buf, out) {
    if (buf.byteLength < VP.HDR) return null;
    const r = new Reader(buf);
    const b0 = r.r8();
    const ver = (b0 >>> 4) & 15, flags = b0 & 15;
    if (ver !== VP.PROTO) return null;
    const o = out || {};
    o.seq = r.r16(); o.ack = r.r16(); o.ackBits = r.r32();
    o.sendTime = r.r32(); o.echoTime = r.r32(); o.echoDelay = r.r16();
    const nEvs = r.r16();
    o.pose = null; o.evs = [];
    if (flags & F_POSE) {
      const yA = o.yAnchor || 0;
      const pv = o._pose || (o._pose = {
        hp: [0, 0, 0], hq: [0, 0, 0, 1],
        lp: [0, 0, 0], lq: [0, 0, 0, 1],
        rp: [0, 0, 0], rq: [0, 0, 0, 1], fl: 0,
      });
      rPos(r, pv.hp, yA); quatUnpack(r.r32(), pv.hq);
      rPos(r, pv.lp, yA); quatUnpack(r.r32(), pv.lq);
      rPos(r, pv.rp, yA); quatUnpack(r.r32(), pv.rq);
      pv.fl = r.r8();
      o.pose = pv;
    }
    // FASE 251 · DOBLES · bloques de IA entrantes (arrays reutilizados)
    if (flags & F_AI) {
      const nAI = Math.min(r.r8(), VP.AI_MAX);
      const avs = o._ai || (o._ai = []);
      avs.length = nAI;
      const yAI2 = o.yAnchor || 0;
      for (let i = 0; i < nAI; i++) {
        const sAI = avs[i] || (avs[i] = { pp: [0, 0, 0], pq: [0, 0, 0, 1] });
        rPos(r, sAI.pp, yAI2);
        quatUnpack(r.r32(), sAI.pq);
      }
      o.ai = avs;
    } else if (o.ai) {
      o.ai.length = 0;
    }
    // r123 · CAP AL MÁXIMO DEL PROTOCOLO (spec §5, hardening): el emisor
    // YA sella a MAX_EVENTS (8) al codificar — aceptar más (hasta 16) sólo
    // ampliaba la superficie de un paquete corrupto/hostil.
    for (let i = 0; i < nEvs && i < VP.MAX_EVENTS; i++) {
      const t = r.r8(), id = r.r16();
      // r140 · FRONTERA FAST (5ª pasada multi-agente): los f32 del cable
      // pueden llevar NaN/Infinity (el r132·F saneaba la frontera JSON v1,
      // no los eventos binarios) — un evento no finito se descarta ENTERO
      // (antes g.ball.pos.lerp(NaN) mataba la bola para siempre). La pose
      // ya era inmune (cuantización i16+quat → siempre finita).
      const finitos = (a) => a.every(Number.isFinite);
      if (t === VP.EV.HIT) {
        const kind = r.r8(), shot = r.r16(), tHit = r.r32();
        const p = [r.rf32(), r.rf32(), r.rf32()];
        const v = [r.rf32(), r.rf32(), r.rf32()];
        const s = [r.rf32(), r.rf32(), r.rf32()];
        if (!finitos(p) || !finitos(v) || !finitos(s) ||
            !Number.isFinite(tHit)) return null;
        o.evs.push({ t, id, kind, shot, tHit, p, v, s });
      } else if (t === VP.EV.HANDOFF) {
        const shot = r.r16(), tCross = r.r32();
        const p = [r.rf32(), r.rf32(), r.rf32()];
        const v = [r.rf32(), r.rf32(), r.rf32()];
        const s = [r.rf32(), r.rf32(), r.rf32()];
        if (!finitos(p) || !finitos(v) || !finitos(s) ||
            !Number.isFinite(tCross)) return null;
        o.evs.push({ t, id, shot, tCross, p, v, s });
      } else if (t === VP.EV.SNAP) {
        const shot = r.r16(), tSnap = r.r32();
        const p = [r.rf32(), r.rf32(), r.rf32()];
        const v = [r.rf32(), r.rf32(), r.rf32()];
        if (!finitos(p) || !finitos(v) || !Number.isFinite(tSnap)) return null;
        o.evs.push({ t, id, shot, tSnap, p, v });
      } else {
        return null;   // tipo desconocido: paquete inválido
      }
    }
    return o;
  }

  /* ---------- 3 · reloj compartido, RTT y jitter (spec §4) -----------
   * Sin pings aparte: la cabecera de CADA paquete fast lleva
   * sendTime/echoTime/echoDelay. Cada llegada produce una muestra NTP:
   *   t1 = mi sendTime que el otro acaba de ecoar (mi reloj, completo)
   *   t2 = sendTime del otro − echoDelay (su reloj al recibir mi paquete)
   *   t3 = sendTime del otro (su reloj al enviarme)
   *   t4 = mi reloj al recibir
   *   rtt    = (t4 − t1) − echoDelay
   *   offset = ((t2 − t1) + (t3 − t4)) / 2   (otro − mío)
   * La envoltura u32 de los relojes se resuelve con un ANCLA GRUESA por
   * el canal fiable (números completos, sin envoltura): guest/host
   * intercambian una vez su performance.now() y fijan offset±rtt/2; a
   * partir de ahí cada sendTime u32 del rival se reconstruye completo
   * prediciendo con el offset vigente y corrigiendo por envoltura. El
   * HOST es el reloj de la partida (isRef): sus marcas de tiempo ya son
   * de host; el invitado sella con local + offset.
   * Filtro: últimas 16 muestras → mediana del offset de las 4 de menor
   * RTT. Suavizado: deslizar ≤1 ms/s; salto sólo si el error >30 ms y
   * NUNCA durante un rallye (spec §4).                                     */
  class NetClock {
    constructor(isRef) {
      this.isRef = !!isRef;     // el host no aplica offset para sellar
      this.offset = 0;          // ms; otro − mío
      this.coarse = false;      // ancla gruesa recibida
      this.rtt = 0;
      this.jitter = 0;          // ms (EMA estilo RFC 3550)
      this.rttMin = Infinity;
      this.rtts = [];
      this.samples = [];        // {rtt, off}
      this._sent = [];          // ring de mis sendTime completos
      this._prevArr = 0;
      this._lastApply = 0;
      this._target = undefined;
      this.ready = false;
    }
    /** registro de envío para recuperar t1 completo desde el eco u32 */
    markSent(fullMs) {
      this._sent.push(fullMs);
      // r142 · anillo de 32 (antes 8 ≈ 100 ms a 75-90 paq/s): con RTT real
      // >130 ms el eco u32 no encontraba su t1 y la muestra NTP se saltaba
      // — el offset quedaba clavado en el ancla gruesa justo en los
      // enlaces lentos, donde TOL_FUTURE decide golpes
      if (this._sent.length > 32) this._sent.shift();
    }
    _fullFromEcho(echoU32) {
      for (let i = this._sent.length - 1; i >= 0; i--) {
        if (u32(this._sent[i]) === echoU32) return this._sent[i];
      }
      return null;
    }
    /** ANCLA GRUESA por canal fiable (spec §3.6: ráfaga inicial de 8
     *  intercambios; aquí cada intercambio fija un candidato y el
     *  filtro de abajo elige). mySent/myRecv en MI reloj completo. */
    anchor(mySentFull, peerFull, myRecvFull) {
      // r140 · ancla saneada: muestras no finitas o un sesgo absurdo
      // (>10 s entre relojes) se descartan sin tocar el reloj — 6 tock2
      // basura ya no pueden fijar un offset NaN/1e15 irreversible.
      if (![mySentFull, peerFull, myRecvFull].every(Number.isFinite)) return 0;
      const rawRtt = myRecvFull - mySentFull;
      if (rawRtt < -50 || rawRtt > 15000) return 0;
      const rtt = Math.max(0, rawRtt);
      const off = peerFull - (mySentFull + rtt / 2);
      if (!Number.isFinite(off)) return rtt;
      if (this.samples.length > 0 && this._target !== undefined && Math.abs(off - this._target) > 10000) {
        return rtt;
      }
      this.coarse = true;
      this._sample(rtt, off);
      return rtt;
    }
    /** llamada al llegar CADA paquete fast */
    onPacket(pkt, localNowMs) {
      // jitter de llegada (EMA de la desviación del intervalo esperado)
      if (this._prevArr) {
        const iv = Math.max(1, localNowMs - this._prevArr);
        this.jitter += (Math.abs(iv - 16.7) - this.jitter) / 16;
      }
      this._prevArr = localNowMs;
      const t1 = this._fullFromEcho(pkt.echoTime);
      if (t1 === null) return;                    // aún no ecoó nada mío
      // t3 completo: predecir con el offset vigente + corrección de envoltura
      const pred = localNowMs + this.offset;
      const t3full = pred + wrapDiff(pkt.sendTime, u32(pred));
      const t2 = t3full - pkt.echoDelay;
      const t4 = localNowMs;
      const rtt = (t4 - t1) - pkt.echoDelay;
      if (rtt < 0 || rtt > 3000) return;          // muestra anómala
      const off = ((t2 - t1) + (t3full - t4)) / 2;
      this._sample(rtt, off);
    }
    _sample(rtt, off) {
      if (!Number.isFinite(rtt) || !Number.isFinite(off)) return;   // r140
      this.rtt = rtt;
      if (rtt < this.rttMin) this.rttMin = rtt;
      this.rtts.push(rtt);
      if (this.rtts.length > 64) this.rtts.shift();
      this.samples.push({ rtt, off });
      if (this.samples.length > VP.CLK_N) this.samples.shift();
      const byRtt = this.samples.slice().sort((a, b) => a.rtt - b.rtt);
      const low = byRtt.slice(0, Math.min(VP.CLK_LOW, byRtt.length));
      this._target = median(low.map((s) => s.off));
      this.ready = this.samples.length >= 4;
    }
    /** aplica el offset objetivo con suavizado (espec §4) */
    apply(nowMs, inRally) {
      if (this._target === undefined) return;
      if (!this._lastApply) this._lastApply = nowMs;
      const err = this._target - this.offset;
      if (!this.ready) { this.offset = this._target; this._lastApply = nowMs; return; }
      if (Math.abs(err) > VP.CLK_JUMP && !inRally) {
        this.offset = this._target;               // salto sólo fuera de rallye
        this._lastApply = nowMs;
        return;
      }
      const maxStep = (VP.CLK_SMOOTH / 1000) * Math.max(0, nowMs - this._lastApply);
      this._lastApply = nowMs;
      this.offset += clamp(err, -maxStep, maxStep);
    }
    /** reloj del HOST en ms (el invitado suma su offset; el host es ref) */
    nowHost(localNowMs) { return this.isRef ? localNowMs : localNowMs + this.offset; }
    /** RTT mediana y p95 (ms) para telemetría e icono de ping */
    rttStats() {
      if (!this.rtts.length) return { med: 0, p95: 0, min: 0 };
      const s = this.rtts.slice().sort((a, b) => a - b);
      return {
        med: Math.round(median(this.rtts)),
        p95: Math.round(s[Math.min(s.length - 1, Math.floor(s.length * 0.95))]),
        min: Math.round(this.rttMin === Infinity ? 0 : this.rttMin),
      };
    }
  }

  /* ---------- 4 · jitter buffer del avatar (spec §6) -----------------
   * Reproducción con retraso controlado: sample(nowHost - interpDelay);
   * interpolación lineal de posición + slerp de rotación; sin datos →
   * extrapolar ≤100 ms con velocidad y después CONGELAR (contador de
   * vaciados para telemetría).                                        */
  class JitterBuf {
    constructor(cap) {
      this.cap = cap || 64;
      this.s = [];              // {t, hp,hq,lp,lq,rp,rq, vx,vy,vz}
      this.delayMs = VP.INTERP_MIN;
      this.starves = 0;         // veces que el buffer se vació (telemetría)
      this.extraps = 0;
      this._frozen = false;
    }
    push(tHost, sam) {
      // descartar muestras antiguas (paquetes desordenados)
      if (this.s.length && tHost <= this.s[this.s.length - 1].t) return false;
      // v3.6.74 · r82 · CLON OBLIGATORIO: el decodificador REUTILIZA sus
      // arrays (_pose del objeto out) — guardando referencias, TODAS las
      // muestras del buffer apuntaban a los mismos números: la historia
      // era siempre la última pose (aliasing total). Consecuencias en
      // dispositivo real: interpolación del avatar muerta (velocidad 0) y
      // el validador §12 juzgaba el golpe con la pose del ÚLTIMO paquete
      // (el follow-through de un smash recorre 25-60 cm → rechazos masivos
      // con latencia real; con el simulador a 0 ms pasaba de rositas).
      this.s.push({
        t: tHost,
        hp: [sam.hp[0], sam.hp[1], sam.hp[2]], hq: [sam.hq[0], sam.hq[1], sam.hq[2], sam.hq[3]],
        lp: [sam.lp[0], sam.lp[1], sam.lp[2]], lq: [sam.lq[0], sam.lq[1], sam.lq[2], sam.lq[3]],
        rp: [sam.rp[0], sam.rp[1], sam.rp[2]], rq: [sam.rq[0], sam.rq[1], sam.rq[2], sam.rq[3]],
        fl: sam.fl,
      });
      if (this.s.length > this.cap) this.s.shift();
      this._frozen = false;
      return true;
    }
    clear() { this.s.length = 0; this._frozen = false; }
    /** retraso adaptativo: clamp(2·intervalo + 3·jitter, 40, 220) ms
     *  r75 · 2→3×jitter: el 2× cubría la MEDIA del jitter, no su PICO — con
     *  Wi-Fi de casco real la media engaña (ráfagas de ahorro de energía:
     *  llegadas juntas + huecos) y el buffer se vaciaba entre ráfaga y
     *  ráfaga. El 3× reserva para el pico; el tope INTERP_MAX 220 manda. */
    autoDelay(poseHz, jitterMs) {
      const iv = 1000 / Math.max(1, poseHz);
      this.delayMs = clamp(2 * iv + 3 * jitterMs, VP.INTERP_MIN, VP.INTERP_MAX);
    }
    /** muestreo en tNowHost - delayMs; out = {hp,hq,lp,lq,rp,rq,fl}
     *  devuelve 0 OK · 1 extrapolada · 2 congelada · -1 vacío */
    sample(tNowHost, out) {
      const t = tNowHost - this.delayMs;
      if (!this.s.length) { this.starves++; return -1; }
      if (t <= this.s[0].t) { this._copy(this.s[0], out); return 0; }
      const last = this.s[this.s.length - 1];
      if (t >= last.t) {
        const gap = (t - last.t) / 1000;
        const prev2 = this.s.length > 1 ? this.s[this.s.length - 2] : null;
        // v3.7.2-NETAAA · T4 · JITTERBUF: extrapolación CAPADA a 60 ms con
        // amortiguación exponencial — el desplazamiento total converge a
        // v·τ (τ = EXTRAP_TAU) en vez de crecer lineal e indefinido: la pala
        // del rival ya NO atraviesa la mesa ni salta al cerrarse la ráfaga
        // tras un micro-corte Wi-Fi. Pasado el tope, CONGELA (como siempre).
        if (gap <= VP.EXTRAP_CAP && prev2) {
          const dtS = Math.max(1e-3, (last.t - prev2.t) / 1000);
          this._copy(last, out);
          const damp = 1 - Math.exp(-gap / VP.EXTRAP_TAU);   // 0→1, asíntota
          out.hp[0] += ((last.hp[0] - prev2.hp[0]) / dtS) * VP.EXTRAP_TAU * damp;
          out.hp[1] += ((last.hp[1] - prev2.hp[1]) / dtS) * VP.EXTRAP_TAU * damp;
          out.hp[2] += ((last.hp[2] - prev2.hp[2]) / dtS) * VP.EXTRAP_TAU * damp;
          this.extraps++;
          return 1;
        }
        if (!this._frozen) this.starves++;
        this._frozen = true;
        this._copy(last, out);
        return 2;
      }
      // búsqueda del par que rodea t (buffer pequeño: lineal desde el final)
      let i = this.s.length - 1;
      while (i > 0 && this.s[i - 1].t > t) i--;
      const a = this.s[i - 1], b = this.s[i];
      const k = clamp((t - a.t) / Math.max(1e-6, b.t - a.t), 0, 1);
      pLerp(a.hp, b.hp, k, out.hp);
      const q = qSlerp(a.hq, b.hq, k); out.hq[0] = q[0]; out.hq[1] = q[1]; out.hq[2] = q[2]; out.hq[3] = q[3];
      pLerp(a.lp, b.lp, k, out.lp);
      const ql = qSlerp(a.lq, b.lq, k); out.lq[0] = ql[0]; out.lq[1] = ql[1]; out.lq[2] = ql[2]; out.lq[3] = ql[3];
      pLerp(a.rp, b.rp, k, out.rp);
      const qr = qSlerp(a.rq, b.rq, k); out.rq[0] = qr[0]; out.rq[1] = qr[1]; out.rq[2] = qr[2]; out.rq[3] = qr[3];
      out.fl = b.fl;
      return 0;
    }
    _copy(s, out) {
      for (let i = 0; i < 3; i++) { out.hp[i] = s.hp[i]; out.lp[i] = s.lp[i]; out.rp[i] = s.rp[i]; }
      for (let i = 0; i < 4; i++) { out.hq[i] = s.hq[i]; out.lq[i] = s.lq[i]; out.rq[i] = s.rq[i]; }
      out.fl = s.fl;
    }
    /** v3.6.73 · r81: muestra del buffer MÁS PRÓXIMA a tHost (la de mayor
     *  t ≤ tHost dentro de la ventana) — para VALIDAR un golpe en SU
     *  instante exacto (spec §12), no en el instante retrasado de
     *  reproducción del avatar (interpDelay 40-120 ms). Sin muestra dentro
     *  de la ventana devuelve null (el validador no puede juzgar).
     *  out opcional: {hp,hq,lp,lq,rp,rq,fl} reutilizable. */
    nearest(tHost, out, winMs) {
      const W = winMs || 250;
      if (!this.s.length) return null;
      let pick = null;
      for (let i = this.s.length - 1; i >= 0; i--) {
        if (this.s[i].t <= tHost) { pick = this.s[i]; break; }
      }
      if (!pick) pick = this.s[0];                     // todas futuras: la más antigua
      if (Math.abs(tHost - pick.t) > W) return null;   // desfasada: no juzga
      if (out) { this._copy(pick, out); return out; }
      return pick;
    }
  }

  /* ---------- 5 · FSM de la bola: autoridad por mitad (spec §7) -------
   * HELD(remoto) → GHOST_FLIGHT (simulación visual del saque/golpe del
   * rival) → (traspaso) AUTH_MY_SIDE → (mi golpe) OWN_FLIGHT →
   * (cruce limpio de la red) GHOST_FLIGHT → … · DEAD = punto terminado.
   * Regla de oro: SOLO puedo golpear con la bola en AUTH_MY_SIDE (o
   * OWN_FLIGHT justo tras mi golpe, blindado por cooldown).             */
  class BallAuth {
    constructor() {
      this.state = 'idle';      // idle|held|own|ghost|auth|dead
      this.holder = null;       // en 'held': 'me' | 'opp'
      this.mine = false;        // la física de la bola la conduzco YO
      this.shot = 0;            // nº de golpe del rallye (correlativo)
      this.rally = 0;           // rallyId (totalPoints en el momento del saque)
      this._crossT = 0;         // ms host del cruce pendiente de traspaso
      this._crossed = false;    // mi fantasma cruzó y espero BALL_HANDOFF
      this._provAuth = false;   // autoridad provisional activa (spec §7)
      this._catchT = 0;         // catch-up visual restante (ms)
      this._corr = null;        // corrección visual pendiente {vx,vy,vz,ms}
      this.lastHitHostT = 0;    // mi último golpe (para cadencia propia)
    }
    reset() {
      this.state = 'idle'; this.holder = null; this.mine = false;
      this.shot = 0; this._crossed = false; this._provAuth = false;
      this._catchT = 0; this._corr = null;
    }
    setHeld(mine) {
      this.state = 'held'; this.holder = mine ? 'me' : 'opp';
      this.mine = !!mine; this.shot = 0;
      this._crossed = false; this._provAuth = false; this._catchT = 0; this._corr = null;
    }
    /** golpeo LOCAL (sagrado): emite el evento y pasa a OWN_FLIGHT */
    localHit(isServe, state, nowHostMs) {
      this.shot++;
      this.state = 'own'; this.mine = true;
      this.lastHitHostT = nowHostMs;
      this._crossed = false; this._provAuth = false;
      return {
        t: VP.EV.HIT, kind: isServe ? 1 : 0, shot: this.shot,
        tHit: Math.round(nowHostMs), p: state.p, v: state.v, s: state.s,
      };
    }
    /** lanzamiento al aire del saque (visual para el rival, spec §10) */
    localToss(state, nowHostMs) {
      return {
        t: VP.EV.HIT, kind: 2, shot: this.shot,
        tHit: Math.round(nowHostMs), p: state.p, v: state.v, s: state.s,
      };
    }
    /** recibo el golpe del rival: nace mi fantasma; el glue lo avanza
     *  dt·k con tope (spec §8). Devuelve el avance a simular (s). */
    onRemoteHit(ev, nowHostMs, k, ffMax) {
      this.shot = ev.shot;
      this.state = 'ghost';
      this.mine = false;
      this._crossed = false; this._provAuth = false;
      const el = Math.max(0, Math.min(250, wrapDiff(u32(nowHostMs), u32(ev.tHit)))) / 1000;
      return { adv: Math.min(ffMax, el * k), el };
    }
    /** mi bola cruza limpiamente el plano de la red → BALL_HANDOFF */
    crossedNet(state, nowHostMs) {
      if (this.state !== 'own') return null;
      this.state = 'ghost'; this.mine = false;
      this._crossed = false;
      return {
        t: VP.EV.HANDOFF, shot: this.shot, tCross: Math.round(nowHostMs),
        p: state.p, v: state.v, s: state.s,
      };
    }
    /** recibo el traspaso: corrección según umbrales 2 cm / 30 cm (spec §8) */
    onHandoff(ev, myPos, nowHostMs) {
      this.shot = ev.shot;
      const wasGhost = this.state === 'ghost' || this.state === 'auth';
      this.state = 'auth'; this.mine = true;
      this._crossed = false;
      const dtErr = Math.max(0, Math.min(250, wrapDiff(u32(nowHostMs), u32(ev.tCross)))) / 1000;
      // error contra mi fantasma (el glue ya avanzó myPos hasta ahora)
      const ex = myPos[0] - ev.p[0], ey = myPos[1] - ev.p[1], ez = myPos[2] - ev.p[2];
      const err = Math.hypot(ex, ey, ez);
      let kind = 'snap';
      if (wasGhost && err < VP.CORR_MIN) kind = 'none';
      else if (wasGhost && err < VP.CORR_MAX) kind = 'smooth';
      return { kind, err, dtErr, vec: kind === 'smooth' ? [ex, ey, ez] : null, ms: VP.CORR_SMOOTH * 1000 };
    }
    /** SNAP del rival: corrección suave del fantasma (sin ack, spec §5) */
    onSnap() { /* el glue aplica el lerp; aquí sólo estadística */ }
    /** el fantasma cruzó y no llega traspaso: autoridad provisional */
    maybeProvisional(nowHostMs) {
      if (this.state !== 'ghost' || !this._crossed || this._provAuth) return false;
      if ((nowHostMs - this._crossT) / 1000 < VP.HANDOFF_TIMEOUT) return false;
      this.state = 'auth'; this.mine = true; this._provAuth = true;
      return true;
    }
    /** registra el cruce del fantasma (observado por el glue cada frame) */
    observeGhostCross(nowHostMs) {
      if (this.state === 'ghost' && !this._crossed) {
        this._crossed = true; this._crossT = nowHostMs;
      }
    }
    die() { this.state = 'dead'; this.mine = false; return true; }
    canHit() { return this.mine; }
  }

  /* ---------- 6 · validación de eventos recibidos (spec §12) ----------
   * Trampas groseras: rapidez/giro máximos, shot correlativo, cadencia
   * ≥150 ms y golpe a <60 cm de la pala del avatar rival. Tres fallos
   * graves en una partida → partida marcada como sospechosa.            */
  class Validator {
    constructor() { this.rejects = 0; this.serious = 0; this.log = []; }
    hit(ev, ctx) {
      const r = this._hit(ev, ctx);
      if (!r.ok) {
        this.rejects++;
        if (r.serious) this.serious++;
        if (this.log.length < 20) this.log.push(r.why);
      }
      return r;
    }
    _hit(ev, ctx) {
      const sp = Math.hypot(ev.v[0], ev.v[1], ev.v[2]);
      if (!(sp <= VP.MAX_BALL_SPEED)) return { ok: false, why: `vel ${sp.toFixed(1)} > ${VP.MAX_BALL_SPEED}`, serious: true };
      const sp2 = Math.hypot(ev.s[0], ev.s[1], ev.s[2]);
      if (!(sp2 <= VP.MAX_SPIN)) return { ok: false, why: `spin ${sp2.toFixed(0)} > ${VP.MAX_SPIN}`, serious: true };
      if (ctx.nowHost !== undefined && ev.tHit > ctx.nowHost + VP.TOL_FUTURE) {
        return { ok: false, why: 'tHit en el futuro', serious: true };
      }
      // v3.6.74 · r82 · el LANZAMIENTO (kind 2) NO lleva correlativo: sale
      // con el shot del HELD (0 en el primer saque) y NO incrementa —
      // exigirle shot+1 RECHAZABA SIEMPRE el toss del rival (el receptor se
      // quedaba con la bola HELD congelada e invisible y, si el HIT del
      // saque también caía, atascado en 'serve' para siempre: «no deja
      // sacar ni jugar»). El correlativo lo porta el HIT (kind 0/1).
      if (ev.kind !== 2 && ctx.lastShot !== undefined && ev.shot !== ctx.lastShot + 1) {
        return { ok: false, why: `shot ${ev.shot} ≠ ${ctx.lastShot + 1}`, serious: true };
      }
      if (ctx.lastHitT !== undefined && ev.kind !== 2 &&
          (ev.tHit - ctx.lastHitT) < VP.MIN_HIT_GAP * 1000) {
        return { ok: false, why: 'cadencia <150 ms', serious: false };
      }
      if (ctx.padPos && ctx.padPos.length === 3) {
        const d = Math.hypot(ev.p[0] - ctx.padPos[0], ev.p[1] - ctx.padPos[1], ev.p[2] - ctx.padPos[2]);
        if (d > VP.HIT_NEAR_PAD) return { ok: false, why: `golpe a ${d.toFixed(2)} m de la pala`, serious: true };
      }
      return { ok: true, why: '' };
    }
  }

  /* ---------- 7 · simulador de red (solo desarrollo, spec §14) -------- */
  class NetSim {
    constructor(cfg) {
      this.lat = cfg.lat || 0;      // ms de latencia fija (uno-way)
      this.jit = cfg.jit || 0;      // ms de jitter
      this.loss = cfg.loss || 0;    // 0..1
      this.dup = cfg.dup || 0;      // 0..1
      this.reorder = cfg.reorder || 0;
      this.seed = (cfg.seed || 123456789) >>> 0;
      this.q = [];
    }
    _rnd() {   // xorshift determinista (tests reproducibles)
      let x = this.seed;
      x ^= x << 13; x >>>= 0; x ^= x >> 17; x ^= x << 5; x >>>= 0;
      this.seed = x;
      return x / 4294967296;
    }
    /** entrega programada de un paquete saliente */
    emit(buf, nowMs, deliver) {
      if (this._rnd() < this.loss) return;                  // perdido
      const d = this.lat + (this.jit ? (this._rnd() * 2 - 1) * this.jit : 0);
      const t = nowMs + Math.max(0, d);
      const n = this._rnd() < this.dup ? 2 : 1;
      for (let i = 0; i < n; i++) {
        const tt = t + (i > 0 ? 4 + this._rnd() * 12 : 0);
        this.q.push({ t: tt, buf, deliver });
      }
      if (this._rnd() < this.reorder && this.q.length > 2) {
        const i = this.q.length - 1;
        const j = this.q.length - 2;
        const tmp = this.q[i]; this.q[i] = this.q[j]; this.q[j] = tmp;
      }
    }
    pump(nowMs) {
      let n = 0;
      this.q.sort((a, b) => a.t - b.t);
      while (this.q.length && this.q[0].t <= nowMs) {
        const it = this.q.shift();
        it.deliver(it.buf);
        n++;
      }
      return n;
    }
  }

  /* ---------- 8 · telemetría por partida (spec §14) ------------------- */
  class NetStats {
    constructor(role) {
      this.role = role;
      this.t0 = 0; this.tEnd = 0;
      this.turn = false;          // pasó por TURN
      this.hits = 0; this.handoffs = 0; this.snaps = 0;
      this.corrNone = 0; this.corrSmooth = 0; this.corrSnap = 0;
      this.lastCorrCm = 0; this.maxCorrCm = 0;
      this.hitsRejected = 0; this.lastRejectReason = '';
      this.provAuth = 0;
      this.claims = 0; this.acks = 0; this.disputes = 0;
      this.maxBallSpeed = 0;
      this.result = '';           // 'win' | 'loss' | 'abandono' | ''
      this.suspect = false;
    }
    summary(clock) {
      const rs = clock ? clock.rttStats() : { med: 0, p95: 0, min: 0 };
      return {
        role: this.role, dur: this.tEnd ? Math.round((this.tEnd - this.t0) / 1000) : 0,
        rtt: rs, jitter: Math.round((clock && clock.jitter) || 0),
        turn: this.turn, hits: this.hits, handoffs: this.handoffs, snaps: this.snaps,
        corr: [this.corrNone, this.corrSmooth, this.corrSnap],
        provAuth: this.provAuth, claims: this.claims, acks: this.acks,
        disputes: this.disputes, vmax: Math.round(this.maxBallSpeed * 10) / 10,
        result: this.result, suspect: this.suspect,
      };
    }
  }

  /* ---------- 9 · libro de reclamos de punto (spec §7/§9) -------------
   * Quien tiene AUTORIDAD cuando la bola muere reclama (POINT_CLAIM con
   * rallyId, ganador, motivo, marcador y shotNumber). El otro responde
   * POINT_ACK si el reclamo encaja con SUS hechos. Reclamos simultáneos
   * del mismo rallyId: gana el primero que recibe el HOST.               */
  class MatchSync {
    constructor(role) {
      this.role = role;                 // 'host' | 'guest'
      this.pending = null;              // mi CLAIM en vuelo {r, w, c, sp, sa}
      this.applied = -1;                // último rallyId resuelto localmente
      this.appliedW = null;             // ganador LOCAL con el que lo resolví
      this.disputes = 0;
    }
    /** mi árbitro detectó un punto: AMBOS lados aplican su detección
     *  local (el fantasma es la misma física); el CLAIM/ACK confronta
     *  ambos resultados y el HOST resincroniza si discrepan (spec §7). */
    localPoint(r, w, c, sp, sa, isAuth, nowMs) {
      if (this.applied === r) return { apply: false, send: null };
      this.applied = r;
      this.appliedW = w;
      if (isAuth) {
        this.pending = { r, w, c, sp, sa };
        return { apply: true, send: { k: 'claim', r, w, c, sp, sa } };
      }
      // r122 · también SIN autoridad se envía el CLAIM: tras un cruce ambos
      // extremos son ghost — si cada uno aplicó un punto DISTINTO nadie
      // reclamaba y la divergencia del marcador era indetectable. onClaim
      // ya confronta (agree/dispute → resync del host) y, si el rival no
      // aplicó nada, su _applyRemoteClaim recupera el punto perdido.
      return { apply: true, send: { k: 'claim', r, w, c, sp, sa } };
    }
    /** llega CLAIM del rival; devuelve el ACK y si debo aplicar.
     *  mappedW = el ganador del claim YA espejado a MI perspectiva. */
    onClaim(cl, mappedW) {
      // r140 · guardia monótona (defensa en profundidad): sin rallyId
      // numérico NO se aplica NI se envenena el libro; un claim ATRASADO
      // (r < aplicado) es duplicado puro — antes `applied = cl.r` REGRESABA
      // el libro y un claim viejo volvía a contar un punto del mismo rallye.
      // r141 · ENTERO (2.5 minteaba la igualdad y duplicaba el punto).
      if (!Number.isInteger(cl.r) || cl.r < 0) {
        return { ack: { k: 'ack', r: -1, agree: false }, apply: false,
          agree: false };
      }
      if (this.applied === cl.r ||
          (typeof this.applied === 'number' && cl.r < this.applied)) {
        const agree = (mappedW === undefined) || (cl.w === 'let') ||
          (this.appliedW === mappedW);
        return { ack: { k: 'ack', r: cl.r, agree }, apply: false, agree };
      }
      this.applied = cl.r;
      this.appliedW = mappedW || null;
      this.pending = null;
      return { ack: { k: 'ack', r: cl.r, agree: true }, apply: true, agree: true };
    }
    /** llega ACK a mi CLAIM; comparar marcadores (perspectiva propia) */
    onAck(ack) {
      // r142 · casar ack.r con mi pendiente y procesar agree:false SIEMPRE:
      // antes, un ack de OTRO rallye limpiaba mi pendiente (el ack del
      // rallye NUEVO llegaba después y su agree:false se tragaba con
      // ok:true — divergencia de marcador sin dispute ni resync en vuelo)
      if (this.pending && this.pending.r !== ack.r) {
        return { ok: true, stale: true };      // ack de un rallye viejo
      }
      if (this.pending) this.pending = null;
      if (ack.agree === false) { this.disputes++; return { ok: false, dispute: true }; }
      return { ok: true };
    }
    /** RESYNC del host (autoridad final): adoptar tal cual */
    onResync() { this.pending = null; this.applied = -1; this.appliedW = null; }
  }

  /* ---------- r126 · P4.1 · comparación honesta de builds (HELLO b=) ---
   * El HELLO v2 lleva el BUILD desde r82, pero el aviso vivía SOLO en el
   * menú (invisible con la visera puesta). La primera partida real (P4:
   * host 3.6.114 vs invitado 3.6.102) acabó en bola espejada, pala a 45º
   * y sin voz — cable COMPATIBLE (PROTO/PHYS iguales) con semánticas
   * distintas. verCompara es la decisión pura y testable: igual SOLO si
   * ambos builds existen y son idénticos. */
  function verCompara(peer, mine) {
    const p = (typeof peer === 'string') ? peer : '';
    const m = (typeof mine === 'string') ? mine : '';
    const igual = p !== '' && m !== '' && p === m;
    return {
      igual,
      peer: p, mine: m,
      peerC: p ? p.slice(-6) : '?',
      mineC: m ? m.slice(-6) : '?',
    };
  }

  /* r128 · A1 (auditoría r120): plausibilidad de un CLAIM entrante —
   * función PURA y testable en Node (test_r128_claims.mjs). Un claim sólo
   * entra a verificación si su rallyId es el siguiente (máx +2 de sesgo de
   * red), el ganador es válido y respeta la cadencia de 250 ms: bloquea
   * ráfagas forjadas y saltos imposibles. Los duplicados (r ≤ aplicado) NO
   * son «implausible»: siguen por el camino clásico de confrontación. */
  function claimPlausible(cl, lastApplied, nowMs, lastClaimMs) {
    // r141 · rallyId ENTERO: 2.5 minteaba (claimPlausible true) y burlaba
    // la guardia de applyPoint (_appliedRally=2 ≠ 2.5 → punto doble del
    // mismo rallye) — rallySeq/totalPoints son siempre enteros.
    if (!cl || !Number.isInteger(cl.r) || cl.r < 0) return false;
    if (cl.r <= lastApplied) return false;               // duplicado/antiguo
    if (cl.r > lastApplied + 2) return false;            // salto imposible
    if (cl.w !== 'player' && cl.w !== 'ai' && cl.w !== 'let') return false;
    if (typeof nowMs === 'number' && typeof lastClaimMs === 'number' &&
        nowMs - lastClaimMs < 250) return false;         // ráfaga forjada
    return true;
  }

  /* ---------- r127 · P4.2 · autodiagnóstico contra la web -----------
   * verCompara sólo ve al RIVAL. Si los DOS cascos retoman pestañas
   * viejas de la MISMA versión, el enlace queda limpio y el desajuste
   * con la web es invisible (lección P4: boots de 3.6.100/107/108/110/
   * 111 conviviendo). verSelf es la decisión pura y testable del propio
   * build (arranque) contra PAGES-VERSION.txt, que el service worker
   * sirve RED PRIMERO. Mismas convenciones que verCompara: igual SOLO
   * si ambas cadenas existen y son idénticas; '?' si falta un lado. */
  function verSelf(mine, site) {
    const m = (typeof mine === 'string') ? mine : '';
    const s = (typeof site === 'string') ? site : '';
    const igual = m !== '' && s !== '' && m === s;
    return {
      igual,
      mine: m, site: s,
      mineC: m ? m.slice(-6) : '?',
      siteC: s ? s.slice(-6) : '?',
    };
  }

  /* ---------- r127 · P4.2 · AUTODIAGNÓSTICO DE VERSIÓN AL ARRANCAR ---
   * Al arrancar, el juego pregunta a PAGES-VERSION.txt?now=<ts> — el SW
   * lo sirve RED PRIMERO (VIVAS): fresco siempre que haya Internet — y
   * compara la versión de la web con el build corriendo. Distinto →
   * game.onSelfcheckOutdated(vs) (aviso EN LA SALA: pista + megáfono +
   * fila del panel). Telemetría ver_selfcheck UNA vez por sesión y
   * SIEMPRE (coincida o no): es el censo de builds vivos que P4
   * necesita para ver los «boots conviviendo». Sin red, sin fichero o
   * sin sello → silencio absoluto: fire-and-forget, jamás bloquea el
   * arranque ni el juego offline. Vive en el núcleo para no estirar el
   * grafo DEPS-FASE2: c12 ya importa PPNET. */
  let _selfTele = false;   // censo: una sola emisión ver_selfcheck por sesión
  async function selfcheckVersion(game) {
    try {
      const resp = await fetch('PAGES-VERSION.txt?now=' + Date.now(), {
        cache: 'no-store',
        signal: (typeof AbortSignal !== 'undefined' && AbortSignal.timeout)
          ? AbortSignal.timeout(4000) : undefined,
      });
      if (!resp || !resp.ok) return;
      const txt = await resp.text();
      const m = /^version=(.+)$/m.exec(txt || '');
      if (!m) return;                     // fichero sin sello → nada
      const site = m[1].trim();
      const mine = __NET_BUILD;   // MOD90: idem
      const vs = verSelf(mine, site);
      try {
        if (!_selfTele) {
          _selfTele = true;
          const g = (typeof window !== 'undefined') ? window : globalThis;
          g.__PP_TELE?.ev?.('ver_selfcheck', { mine: vs.mine, site: vs.site });
        }
      } catch (eT) { /* la telemetría nunca revienta */ }
      if (!vs.igual && game && typeof game.onSelfcheckOutdated === 'function') {
        game.onSelfcheckOutdated(vs);
      }
    } catch (e) { /* sin red / timeout: silencio, el arranque manda */ }
  }

  return {
    VP, clamp, lerp, wrapDiff, u32, median, qNorm, qSlerp, pLerp,
    Writer, Reader, quatPack, quatUnpack, encodePacket, decodePacket,
    F_POSE, F_EV, F_AI,
    NetClock, JitterBuf, BallAuth, Validator, NetSim, NetStats, MatchSync,
    verCompara, verSelf, selfcheckVersion, claimPlausible,
  };
})();


/* MOD90 · REGISTRO: exports ES (arriba) + namespace globalThis + globales
 * individuales para QA y arneses. */
const PP_NET_API = { NetLink, PPNET };
if (typeof globalThis !== 'undefined') {
  globalThis.PP_NET = { init: initNetEngine, api: PP_NET_API };
  try {
    globalThis.PPNET = PPNET;
    globalThis.NetLink = NetLink;
  } catch (e) { /* */ }
}
