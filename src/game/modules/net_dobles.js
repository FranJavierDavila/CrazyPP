/* =====================================================================
 * CRAZY PING PONG · FASE 251 · c09d — DOBLES 4 · MALLA DE 4 (DoblesMesh)
 * =====================================================================
 * Rama dobles-fase251 · Modo B «2 contra 2, cuatro humanos».
 *
 * TOPOLOGÍA (informe técnico del estudio, §topología): MALLA COMPLETA de
 * 6 enlaces — cada miembro abre transporte propio con los otros 3. La
 * SALA PeerJS (net_engine) sigue siendo el hub de SEÑALIZACIÓN: el
 * anfitrión reenvía {t:'sig'} entre miembros (roster con peerIds) y la
 * voz va en malla con llamadas PeerJS directas entre todos.
 *
 * PARTIDA (fase 251.1): árbitro ÚNICO en el anfitrión (A1) — la misma
 * gramática probada del Modo A. Los golpes propios son SAGRADOS (cada
 * humano detecta el suyo en su casco) y llegan al anfitrión como HIT con
 * slot ('mate'/'ai'/'ai2'); el anfitrión integra en su bola autoritativa
 * y emite SNAP a todos. Slots ITTF (Rules.setDobles): A1='player',
 * A2='mate' (compañero, MISMO lado) · B1='ai' · B2='ai2' (lado contrario).
 *
 * VISTA POR ENLACE: el compañero (mismo lado físico) comparte MI marco →
 * identidad; los del lado contrario ven la mesa girada 180° → espejo/
 * involución (mismas involuciones R del Modo A). La normalización vive
 * AQUÍ: c12 y NetLink consumen TODO ya en marco LOCAL.
 *
 * Degradación honesta: sin RTCPeerConnection o ICE caído, el enlace cae a
 * JSON v1 a 30 Hz por la conn de sala reenviada (pose sustituible).
 * ===================================================================== */

import * as THREE from 'three';
import { NetLink, PPNET } from './net_engine.js';

/* rascadores de módulo (cero allocations por frame) */
const _mP = new THREE.Vector3();
const _mQ = new THREE.Quaternion();

const DB_POSE_HZ = 60;
const DB_POSE_HZ_LOW = 30;
const DB_MAX_PKT = 1200;

/** un enlace de la malla: RTCPeerConnection + 2 canales + reloj lite */
class DbLink {
  constructor(mesh, pid, view, dialer) {
    this.mesh = mesh;
    this.pid = pid;              // peerId del broker
    this.view = view;            // 'mate' | 'opp'
    this.dialer = !!dialer;      // el peerId menor marca la oferta
    this.pc = null;
    this.fast = null; this.fastOpen = false;
    this.rel = null; this.relOpen = false;
    this.v2 = 'pending';         // pending|ok|json
    this.seq = (Math.random() * 0xffff) | 0;
    this.echoTime = 0; this.echoAt = 0;
    this.poseAcc = 0; this._poseHz = DB_POSE_HZ;
    this.lossAcc = 0; this.lossN = 0; this._degraded = false;
    this.remotePose = null; this.remotePoseT = 0;   // {hp,hq,pp,pq,fl} LOCAL
    this.txBuf = new ArrayBuffer(DB_MAX_PKT);
    this.offOk = false;          // ancla gruesa del reloj lista
    this.off = 0;                // offset (otro − mío) ms
  }

  /** sube la RTCPeerConnection; la señal viaja por el relay del anfitrión */
  async conectar(signalOut) {
    const ice = await NetLink.ICE_ASYNC();
    this.pc = new RTCPeerConnection(ice);
    this.fast = this.pc.createDataChannel('f', { ordered: false, maxRetransmits: 0 });
    this.rel = this.pc.createDataChannel('r', { ordered: true });
    this.fast.onopen = () => { this.fastOpen = true; this._quizasUp(); };
    this.rel.onopen = () => { this.relOpen = true; this._quizasUp(); };
    this.fast.onmessage = (e) => this.mesh._onFastDe(this, e.data);
    this.rel.onmessage = (e) => this.mesh._onRelDe(this, e.data);
    this.pc.onicecandidate = (e) => {
      if (e.candidate) signalOut(this.pid, { k: 'ice', c: e.candidate.toJSON() });
    };
    this.pc.onconnectionstatechange = () => {
      if (this.pc && (this.pc.connectionState === 'failed' ||
          this.pc.connectionState === 'closed')) {
        this.mesh.enlaceMuerto(this.pid);
      }
    };
    if (this.dialer) {
      const offer = await this.pc.createOffer();
      await this.pc.setLocalDescription(offer);
      signalOut(this.pid, { k: 'sdp', d: this.pc.localDescription });
    }
  }

  /** señal entrante (SDP/ICE) por el relay */
  async senal(m) {
    if (!this.pc) return;
    try {
      if (m.k === 'sdp') {
        await this.pc.setRemoteDescription(m.d);
        if (m.d.type === 'offer') {
          const ans = await this.pc.createAnswer();
          await this.pc.setLocalDescription(ans);
          this.mesh.signalOut(this.pid, { k: 'sdp', d: this.pc.localDescription });
        }
      } else if (m.k === 'ice' && m.c) {
        await this.pc.addIceCandidate(m.c);
      }
    } catch { /* ICE sigue su curso; el watchdog decide */ }
  }

  _quizasUp() {
    if (this.fastOpen && this.relOpen && this.v2 === 'pending') {
      this.v2 = 'ok';
      this.mesh.enlaceListo(this.pid);
    }
  }

  cierra() {
    try { if (this.fast) this.fast.close(); } catch { /* */ }
    try { if (this.rel) this.rel.close(); } catch { /* */ }
    try { if (this.pc) this.pc.close(); } catch { /* */ }
    this.pc = null; this.fast = null; this.rel = null;
    this.fastOpen = this.relOpen = false;
    this.v2 = 'fail';
  }

  /** emisión de pose (60/30 Hz) + eco NTP en la cabecera */
  enviaPose(g, dt, anchorY) {
    if (this.v2 !== 'ok' || !this.fastOpen) return;
    this.poseAcc += dt;
    const iv = 1 / this._poseHz;
    if (this.poseAcc < iv) return;
    this.poseAcc = 0;
    const pk = {
      seq: (this.seq + 1) & 0xffff, ack: 0, ackBits: 0,
      sendTime: performance.now(), echoTime: this.echoTime,
      echoDelay: this.echoAt ? Math.min(65535, performance.now() - this.echoAt) : 0,
      pose: this.mesh._samplePose(g), evs: null, yAnchor: anchorY,
    };
    this.seq = pk.seq;
    let n = 0;
    try { n = PPNET.encodePacket(this.txBuf, pk); } catch { n = 0; }
    if (n) {
      try { this.fast.send(new Uint8Array(this.txBuf, 0, n)); } catch { /* */ }
    }
  }

  /** evento puntual por el canal fiable (HIT/HANDOFF/claim/JSON de sala) */
  enviaRel(obj) {
    if (this.v2 === 'ok' && this.relOpen) {
      try { this.rel.send(JSON.stringify(obj)); return; } catch { /* */ }
    }
    // v1 honesto: por el relay de sala (el anfitrión reenvía a este peer)
    this.mesh.signalOut(this.pid, { k: 'db-rel', pay: obj });
  }
}

export class DoblesMesh {
  constructor(game) {
    this.game = game;
    this.links = new Map();      // pid → DbLink
    this.roster = null;          // { ms, hostId }
    this.miSlot = null;          // 'player'|'mate'|'ai'|'ai2'
    this.activo = false;
    this._poseAcc = 0;
  }

  /** el juego me armó: alimentar allow-list del guard r146 (fellows) */
  arranca() {
    this.activo = true;
    const net = this.game.net;
    try { net._meshAllow = new Set(); } catch { /* */ }
  }

  apaga() {
    this.activo = false;
    for (const [, l] of this.links) l.cierra();
    this.links.clear();
    try { this.game.net._meshAllow = null; } catch { /* */ }
  }

  /** roster del anfitrión: peers conocidos + slots por orden de llegada */
  roster(r) {
    this.roster = r;
    const net = this.game.net;
    if (!this.activo) this.arranca();
    const allow = net._meshAllow;
    if (allow) {
      allow.clear();
      if (r.hostId && r.hostId !== (net.peer && net.peer.id)) allow.add(r.hostId);
      for (const m of r.ms) if (m.id) allow.add(m.id);
    }
    // dials salientes: el peerId MENOR de cada par inicia la oferta
    if (net.peer) {
      const yo = net.peer.id;
      const otros = [];
      if (r.hostId && r.hostId !== yo) otros.push(r.hostId);
      for (const m of r.ms) if (m.id && m.id !== yo) otros.push(m.id);
      for (const pid of otros) {
        if (this.links.has(pid)) continue;
        const view = this._vistaDe(pid, r);
        const l = new DbLink(this, pid, view, yo < pid);
        this.links.set(pid, l);
        l.conectar((to, pay) => this.signalOut(to, pay)).catch(() => { /* */ });
      }
      // enlaces muertos que ya no están en el roster
      for (const [pid, l] of this.links) {
        if (pid !== r.hostId && !r.ms.some((m) => m.id === pid)) {
          l.cierra();
          this.links.delete(pid);
        }
      }
    }
  }

  /** vista del enlace: mismo lado ('mate') si comparte slot de equipo */
  _vistaDe(pid, r) {
    const yo = this.miSlot || this._slotDe();
    const el = this._slotDePid(pid, r);
    if (!yo || !el) return 'opp';
    const mateYo = yo === 'player' || yo === 'mate';
    const mateEl = el === 'player' || el === 'mate';
    return mateYo === mateEl ? 'mate' : 'opp';
  }

  /** mi slot: anfitrión 'player'; invitados por orden del roster */
  _slotDe() {
    const net = this.game.net;
    if (net.role === 'host') return 'player';
    const ms = (this.roster && this.roster.ms) || [];
    const i = ms.findIndex((m) => m.id === (net.peer && net.peer.id));
    return i === 0 ? 'mate' : i === 1 ? 'ai' : i === 2 ? 'ai2' : null;
  }
  _slotDePid(pid, r) {
    if (pid === r.hostId) return 'player';
    const i = (r.ms || []).findIndex((m) => m.id === pid);
    return i === 0 ? 'mate' : i === 1 ? 'ai' : i === 2 ? 'ai2' : null;
  }

  /** slot de un pid con el roster VIVO (lo consume el árbitro del host) */
  slotDePid(pid) {
    if (!this.roster) return null;
    return this._slotDePid(pid, this.roster);
  }

  /** MI slot (el Invitado se deriva del roster; el host siempre 'player') */
  miSlotDe() {
    return this.miSlot || this._slotDe();
  }

  /** pid del miembro con ese slot (render de la malla en c12) */
  pidDeSlot(sl) {
    if (!this.roster) return null;
    if (sl === 'player') return this.roster.hostId || null;
    const i = sl === 'mate' ? 0 : sl === 'ai' ? 1 : sl === 'ai2' ? 2 : -1;
    const m = (this.roster.ms || [])[i];
    return m ? m.id : null;
  }

  /** salida de señalización: al anfitrión por mi conn de sala (relay) */
  signalOut(to, pay) {
    const net = this.game.net;
    try {
      if (net.role === 'host') {
        // YO soy el relay: directo al destino
        const c = net.guests.get(to) || (net.conn && net.conn.peer === to ? net.conn : null);
        if (c && c.open) c.send({ t: 'sig', from: (net.peer && net.peer.id) || '', pay });
      } else {
        if (net.conn && net.conn.open) net.conn.send({ t: 'sig', to, pay });
      }
    } catch { /* */ }
  }

  /** señalización entrante (reenviada por el anfitrión) */
  sigEntrante(from, pay) {
    const l = this.links.get(from);
    if (l) l.senal(pay).catch(() => { /* */ });
  }

  /** conn ENTRANTE de un fellow (guard r146 → game.onDoblesMeshIn) */
  connEntrante(conn) {
    // el dialer siempre es el peerId menor: si él llamó, yo no marco
    if (!this.links.has(conn.peer)) {
      const r = this.roster || { ms: [], hostId: '' };
      const l = new DbLink(this, conn.peer, this._vistaDe(conn.peer, r), false);
      this.links.set(conn.peer, l);
      l.conectar((to, pay) => this.signalOut(to, pay)).catch(() => { /* */ });
    }
    try { conn.close(); } catch { /* */ }   // la sala no carga juego: solo avisó
  }

  enlaceListo() { /* el estado lo lee lista() */ }
  enlaceMuerto(pid) {
    const l = this.links.get(pid);
    if (l) { l.cierra(); this.links.delete(pid); }
  }

  /** ¿la malla está jugable? (>=2 miembros con enlace) */
  lista() {
    let vivos = 0;
    for (const [, l] of this.links) if (l.v2 === 'ok') vivos++;
    return this.activo && vivos >= 1;
  }

  /* ---------------- emisión por frame (desde c12) ---------------- */
  tick(dt) {
    if (!this.activo) return;
    const g = this.game;
    const anchorY = (typeof DIMS !== 'undefined' && DIMS.tableTopY) || 0;
    for (const [, l] of this.links) l.enviaPose(g, dt, anchorY);
  }

  /** muestra de pose en el marco del cable (igual que NetLink._samplePose) */
  _samplePose(g) {
    const s = this._smp || (this._smp = {
      hp: [0, 0, 0], hq: [0, 0, 0, 1], lp: [0, 0, 0], lq: [0, 0, 0, 1],
      rp: [0, 0, 0], rq: [0, 0, 0, 1], fl: 0,
    });
    if (!g.camera || !g.grips) return null;
    s.hp[0] = g.camera.position.x; s.hp[1] = g.camera.position.y; s.hp[2] = g.camera.position.z;
    s.hq[0] = g.camera.quaternion.x; s.hq[1] = g.camera.quaternion.y;
    s.hq[2] = g.camera.quaternion.z; s.hq[3] = g.camera.quaternion.w;
    let fl = 0;
    for (let i = 0; i < 2; i++) {
      const grip = g.grips[i];
      const tgt = i === 0 ? s.lp : s.rp;
      const tq = i === 0 ? s.lq : s.rq;
      if (grip) {
        tgt[0] = grip.position.x; tgt[1] = grip.position.y; tgt[2] = grip.position.z;
        if (i === g.paddleHand && g.paddleMounts && g.paddleMounts[i]) {
          const qv = _mQ.copy(grip.quaternion).multiply(g.paddleMounts[i].quaternion);
          tq[0] = qv.x; tq[1] = qv.y; tq[2] = qv.z; tq[3] = qv.w;
        } else {
          tq[0] = grip.quaternion.x; tq[1] = grip.quaternion.y;
          tq[2] = grip.quaternion.z; tq[3] = grip.quaternion.w;
        }
        fl |= 1 << i;
        if (i === 0 && i === g.paddleHand) fl |= 4;
      }
    }
    s.fl = fl;
    return s;
  }

  /* ---------------- recepción ---------------- */
  _onFastDe(l, buf) {
    const o = { yAnchor: (typeof DIMS !== 'undefined' && DIMS.tableTopY) || 0 };
    let pkt = null;
    try { pkt = PPNET.decodePacket(buf, o); } catch { pkt = null; }
    if (!pkt) return;
    const now = performance.now();
    l.echoTime = pkt.sendTime; l.echoAt = now;
    // SNAP del anfitrión (autoridad única del Modo B): alimenta el stream
    // v1 de NetLink (remoteBall) — el frame lo decodifica según MI vista.
    if (pkt.evs && pkt.evs.length) {
      for (const ev of pkt.evs) {
        if (ev.t === PPNET.VP.EV.SNAP) {
          const net = this.game.net;
          net.remoteBall = { p: ev.p, v: ev.v, s: ev.s || [0, 0, 0] };
          net.remoteBallT = now;
        }
      }
    }
    if (!pkt.pose) return;
    // NTP lite: ancla por eco del propio paquete (offset otro − mío)
    const el = now - pkt.sendTime;
    if (!l.offOk || Math.abs(el) < 400) { l.off = pkt.sendTime - now + el / 2; l.offOk = true; }
    // normalizo la pose a MI marco según la vista del enlace
    const p = pkt.pose;
    const conv = l.view === 'mate'
      ? (a) => a
      : (a) => [-a[0], a[1], -3.2 - a[2]];
    const cq = l.view === 'mate'
      ? (q) => q
      : (q) => NetLink.conjuga180(q);
    l.remotePose = {
      hp: conv(p.hp), hq: cq(p.hq),
      pp: conv(l.view === 'mate'
        ? (p.fl & 4 ? p.lp : p.rp)
        : (p.fl & 4 ? p.lp : p.rp)),
      pq: cq(p.fl & 4 ? p.lq : p.rq),
      fl: p.fl,
    };
    l.remotePoseT = now;
  }

  _onRelDe(l, txt) {
    let m = null;
    try { m = JSON.parse(txt); } catch { m = null; }
    if (!m) return;
    // v1 honesto: {k:'db-rel'} llegó por el relay de sala → onData de NetLink
    if (m.k === 'db-rel' && m.pay) { this.game.onDoblesRel(l.pid, m.pay); return; }
    this.game.onDoblesRel(l.pid, m);
  }

  /** emisión de eventos de juego (el anfitrión hace fan-out de SNAP) */
  emitirRel(obj) {
    for (const [, l] of this.links) l.enviaRel(obj);
  }

  /** FASE 251 · Modo B · el ANFITRIÓN emite su bola como SNAP binario
   *  (30 Hz) por cada enlace — el stream v1 de los miembros lo consume
   *  applyBallStream con la vista por miembro (dbRaw = soy mate). */
  emiteSnap(bola) {
    if (!this.activo) return;
    this._snapAcc = (this._snapAcc || 0) + 1;
    if (this._snapAcc < 3) return;      // ~30 Hz con tick a 90
    this._snapAcc = 0;
    const T = (typeof DIMS !== 'undefined' && DIMS.tableTopY) || 0;
    const ev = {
      t: PPNET.VP.EV.SNAP, id: (this._snapId = ((this._snapId || 0) + 1) & 0xffff),
      shot: 0, tSnap: performance.now(),
      p: [-bola.pos.x, bola.pos.y - T, -3.2 - bola.pos.z],
      v: [-bola.vel.x, bola.vel.y, -bola.vel.z],
    };
    for (const [, l] of this.links) {
      if (l.v2 === 'ok' && l.fastOpen) {
        try {
          const pk = { seq: (l.seq = (l.seq + 1) & 0xffff), ack: 0, ackBits: 0,
            sendTime: performance.now(), echoTime: l.echoTime,
            echoDelay: l.echoAt ? Math.min(65535, performance.now() - l.echoAt) : 0,
            pose: null, evs: [ev], yAnchor: T };
          const n = PPNET.encodePacket(l.txBuf, pk);
          if (n) l.fast.send(new Uint8Array(l.txBuf, 0, n));
        } catch { /* */ }
      }
    }
  }

  /** el evento rel del compañero/rivales — el juego decide (c12) */
}

/* conjugación 180° del cuaternión visual (hermana de NetLink.quatFromNet) */
if (!NetLink.conjuga180) {
  NetLink.conjuga180 = function (a) {
    const RX = 0, RY = 1, RZ = 0, RW = 0;
    const qx = a[0], qy = a[1], qz = a[2], qw = a[3];
    const tx = RW * qx + RX * qw + RY * qz - RZ * qy;
    const ty = RW * qy - RX * qz + RY * qw + RZ * qx;
    const tz = RW * qz + RX * qy - RY * qx + RZ * qw;
    const tw = RW * qw - RX * qx - RY * qy - RZ * qz;
    const ix = -RX, iy = -RY, iz = -RZ, iw = RW;
    return [
      tw * ix + tx * iw + ty * iz - tz * iy,
      tw * iy - tx * iz + ty * iw + tz * ix,
      tw * iz + tx * iy - ty * ix + tz * iw,
      tw * iw - tx * ix - ty * iy - tz * iz,
    ];
  };
}
