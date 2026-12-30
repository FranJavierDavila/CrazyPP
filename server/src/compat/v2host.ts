import type { MatchVariant, TeamSide } from '../../../shared/src/constants.js';
import { hostPersp } from '../../../shared/src/frames.js';
import type { LegacyBundle } from '../../../shared/src/legacy.d.js';
import type { Session } from '../session.js';

export interface PeerRoomMeta {
  sk?: string;
  sp?: string;
  mk?: string;
  hp?: Record<string, unknown>;
  av3?: string;
}

export interface PendingOutEvent {
  ev: Record<string, any>;
  addedAt: number;
  seqs: number[];
}

const EMPTY_EVS: any[] = [];

function seqDiff(a: number, b: number): number {
  let d = (a - b) & 0xffff;
  if (d > 0x7fff) d -= 0x10000;
  return d;
}

export class V2HostPeerState {
  readonly side: TeamSide;
  readonly session: Session;

  seq = (Math.random() * 0xffff) | 0;
  ackP = 0;
  ackInit = false;
  recvHist: number[] = [];

  echoTime = 0;
  echoAt = 0;

  private evIdCounter = 0;
  private lastHitId = 0;
  private stateSeq = 0;

  pend: PendingOutEvent[] = [];
  seenEv = new Set<number>();
  seenQueue: number[] = [];

  txBuf: ArrayBuffer;
  lastPose: Record<string, any> | null = null;
  lastPoseAt = 0;
  lastSentAt = 0;
  poseDirty = false;

  helloDone = false;
  readyClient = false;
  readySent = false;
  clientBuild = '';

  constructor(side: TeamSide, session: Session, maxPkt: number) {
    this.side = side;
    this.session = session;
    this.txBuf = new ArrayBuffer(maxPkt);
  }

  resetForNewMatch(): void {
    this.pend.length = 0;
    this.seenEv.clear();
    this.seenQueue.length = 0;
    this.helloDone = false;
    this.readyClient = false;
    this.readySent = false;
  }

  nextEvId(isSnap: boolean): number {
    this.evIdCounter = (this.evIdCounter + 1) & 0xffff;
    if (this.evIdCounter === 0) this.evIdCounter = 1;
    if (!isSnap) {
      this.lastHitId = this.evIdCounter;
    } else if (this.evIdCounter <= this.lastHitId) {
      this.evIdCounter = ((this.lastHitId + 1) & 0xffff) || 1;
    }
    return this.evIdCounter;
  }

  nextStateSeq(): number {
    this.stateSeq += 1;
    return this.stateSeq;
  }

  myAckBits(): number {
    let bits = 0;
    for (const s of this.recvHist) {
      const d = seqDiff(this.ackP, s);
      if (d >= 1 && d <= 32) {
        bits |= 1 << (d - 1);
      }
    }
    return bits >>> 0;
  }

  recordIncomingSeq(seq: number): void {
    if (!this.ackInit || seqDiff(seq, this.ackP) > 0) {
      this.ackP = seq;
      this.ackInit = true;
    }
    this.recvHist.push(seq);
    if (this.recvHist.length > 64) {
      this.recvHist.shift();
    }
  }

  ackOutgoing(ack: number, ackBits: number): void {
    for (let i = this.pend.length - 1; i >= 0; i--) {
      const seqs = this.pend[i].seqs;
      let acked = false;
      for (let j = 0; j < seqs.length; j++) {
        const d = seqDiff(ack, seqs[j]);
        if (d === 0 || (d >= 1 && d <= 32 && (ackBits & (1 << (d - 1))) !== 0)) {
          acked = true;
          break;
        }
      }
      if (acked) {
        this.pend.splice(i, 1);
      }
    }
  }

  markSeenEvent(id: number): boolean {
    if (this.seenEv.has(id)) return false;
    this.seenEv.add(id);
    this.seenQueue.push(id);
    if (this.seenQueue.length > 512) {
      const old = this.seenQueue.shift()!;
      this.seenEv.delete(old);
    }
    return true;
  }

  queueOutEvent(ev: Record<string, any>, isSnap: boolean = false): void {
    if (isSnap) {
      const idx = this.pend.findIndex((p) => p.ev.t === ev.t);
      if (idx >= 0) this.pend.splice(idx, 1);
    }
    const id = this.nextEvId(isSnap);
    this.pend.push({ ev: { ...ev, id }, addedAt: performance.now(), seqs: [] });
    if (this.pend.length > 32) {
      this.pend.shift();
    }
  }
}

export interface V2HostCallbacks {
  onIncomingPose: (peer: V2HostPeerState, pose: Record<string, any>) => void;
  onIncomingEvents: (peer: V2HostPeerState, evs: Array<Record<string, any>>) => void;
  onRelMessage: (peer: V2HostPeerState, m: Record<string, unknown>) => void;
  onBothReady: () => void;
  onRematchRequest: (peer: V2HostPeerState) => void;
  onResyncRequest: (peer: V2HostPeerState) => void;
}

export class V2HostAdapter {
  private readonly peers = new Map<string, V2HostPeerState>();
  private readonly timers = new Set<ReturnType<typeof setTimeout>>();

  constructor(
    private readonly legacy: LegacyBundle,
    private readonly callbacks: V2HostCallbacks,
  ) {}

  addPeer(side: TeamSide, session: Session): V2HostPeerState {
    const state = new V2HostPeerState(side, session, this.legacy.PPNET.VP.MAX_PKT);
    this.peers.set(session.sid, state);
    return state;
  }

  removePeer(sid: string): void {
    this.peers.delete(sid);
  }

  getPeer(sid: string): V2HostPeerState | undefined {
    return this.peers.get(sid);
  }

  getAllPeers(): V2HostPeerState[] {
    return Array.from(this.peers.values());
  }

  handleFastBytes(sid: string, raw: Uint8Array): void {
    const peer = this.peers.get(sid);
    if (!peer) return;

    const { PPNET } = this.legacy;
    const ab = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength);
    const pkt = PPNET.decodePacket(ab, { yAnchor: this.legacy.DIMS.tableTopY });
    if (!pkt) return;

    peer.recordIncomingSeq(pkt.seq);
    peer.echoTime = pkt.sendTime;
    peer.echoAt = performance.now();
    peer.ackOutgoing(pkt.ack, pkt.ackBits);

    if (pkt.pose) {
      peer.lastPose = pkt.pose;
      peer.lastPoseAt = performance.now();
      this.callbacks.onIncomingPose(peer, pkt.pose);
    }

    if (Array.isArray(pkt.evs) && pkt.evs.length > 0) {
      const fresh: Array<Record<string, any>> = [];
      for (const ev of pkt.evs) {
        if (typeof ev.id === 'number' && !peer.markSeenEvent(ev.id)) continue;
        fresh.push(ev);
      }
      if (fresh.length > 0) {
        this.callbacks.onIncomingEvents(peer, fresh);
      }
    }
  }

  handleRelMessage(
    sid: string,
    m: Record<string, unknown>,
    roomCreatorMeta: PeerRoomMeta,
    getRivalMeta: (peer: V2HostPeerState) => PeerRoomMeta,
  ): void {
    const peer = this.peers.get(sid);
    if (!peer) return;
    const { VP } = this.legacy.PPNET;

    switch (m.k) {
      case 'hello2': {
        if (peer.helloDone) return;
        if (m.v !== VP.PROTO || m.ph !== VP.PHYS) {
          peer.session.sendRel({ k: 'v2off', c: 'net_legacy' });
          return;
        }
        peer.helloDone = true;
        peer.clientBuild = typeof m.b === 'string' ? m.b : '';
        if (typeof m.av3 === 'string' && m.av3) peer.session.avatar3d = m.av3.slice(0, 24);
        if (typeof m.sp === 'string' && m.sp) peer.session.palaSkin = m.sp.slice(0, 24);
        if (m.hp && typeof m.hp === 'object' && !Array.isArray(m.hp)) {
          peer.session.hallProfile = m.hp as Record<string, unknown>;
        }

        const rival = getRivalMeta(peer);
        peer.session.sendRel({
          k: 'hello2',
          v: VP.PROTO,
          ph: VP.PHYS,
          // Evita falso buildMismatch en el visor cuando el servidor actúa de anfitrión
          b: peer.clientBuild,
          sk: roomCreatorMeta.sk || '',
          mk: roomCreatorMeta.mk || '',
          sp: rival.sp || '',
          hp: rival.hp || null,
          hpFromRival: true,
          av3: rival.av3 || 'basico',
        });

        // Garantiza avatar 3D, skin de pala y perfil de marcador del rival aunque el otro peer enviara hello2 primero
        for (const other of this.peers.values()) {
          if (other.side !== peer.side && other.helloDone) {
            if (peer.session.avatar3d) {
              other.session.sendRel({ k: 'av3', id: peer.session.avatar3d });
            }
            if (peer.session.palaSkin) {
              other.session.sendRel({ k: 'sp', id: peer.session.palaSkin });
            }
            if (peer.session.hallProfile) {
              other.session.sendRel({ k: 'hp', hp: peer.session.hallProfile });
            }
          }
        }

        // Ráfaga de sincronización de reloj del anfitrión
        for (let i = 0; i < 8; i++) {
          const t = setTimeout(() => {
            this.timers.delete(t);
            if (!this.peers.has(sid)) return;
            peer.session.sendRel({ k: 'tick2', t: performance.now() });
          }, i * 50);
          this.timers.add(t);
        }
        break;
      }
      case 'tick2': {
        if (typeof m.t !== 'number' || !Number.isFinite(m.t)) return;
        peer.session.sendRel({ k: 'tock2', t: performance.now(), e: m.t });
        break;
      }
      case 'tock2': {
        if (!peer.readySent && peer.helloDone) {
          peer.readySent = true;
          peer.session.sendRel({ k: 'ready2' });
        }
        break;
      }
      case 'ready2': {
        peer.readyClient = true;
        if (!peer.readySent) {
          peer.readySent = true;
          peer.session.sendRel({ k: 'ready2' });
        }
        const all = this.getAllPeers();
        if (all.length >= 2 && all.every((p) => p.readyClient)) {
          this.callbacks.onBothReady();
        }
        break;
      }
      case 'resync-req': {
        this.callbacks.onResyncRequest(peer);
        break;
      }
      case 'r': {
        this.callbacks.onRematchRequest(peer);
        break;
      }
      default: {
        this.callbacks.onRelMessage(peer, m);
        break;
      }
    }
  }

  sendMatchStart(
    firstServerSide: TeamSide,
    variant: MatchVariant,
    bestOf: number = 3,
    db: number = 0,
    names?: string[] | null,
  ): void {
    const startAt = performance.now() + this.legacy.PPNET.VP.COUNTDOWN_MS;
    const md = variant === 'duelos' ? 'duelos' : 'match';
    for (const peer of this.peers.values()) {
      const p = hostPersp(firstServerSide, peer.side);
      peer.session.sendRel({
        k: 'mstart',
        sa: startAt,
        fs: p === 'ai' ? 'ai' : 'host',
        bo: bestOf,
        md,
        ...(db ? { db } : {}),
        ...(names ? { nm: names } : {}),
      });
    }
  }

  flushPeer(peer: V2HostPeerState, poseToSend: Record<string, any> | null, forceImmediate: boolean): void {
    const { PPNET, DIMS } = this.legacy;
    const { VP } = PPNET;
    const now = performance.now();
    const needKeepalive = peer.readyClient && (now - peer.lastSentAt >= 1500);
    if (!forceImmediate && !poseToSend && peer.pend.length === 0 && !needKeepalive) {
      return;
    }
    const outPend = peer.pend.length === 0 ? EMPTY_EVS : peer.pend.slice(0, VP.MAX_EVENTS);
    const evs = outPend.length === 0 ? EMPTY_EVS : outPend.map((e) => e.ev);
    if (evs.length === 0 && !poseToSend && !needKeepalive) return;

    peer.seq = (peer.seq + 1) & 0xffff;
    const echoDelay = peer.echoAt
      ? Math.max(0, Math.min(65535, Math.round(now - peer.echoAt)))
      : 0;

    const pk = {
      seq: peer.seq,
      ack: peer.ackP,
      ackBits: peer.myAckBits(),
      sendTime: now,
      echoTime: peer.echoTime,
      echoDelay,
      yAnchor: DIMS.tableTopY,
      pose: poseToSend,
      evs,
    };

    const n = PPNET.encodePacket(peer.txBuf, pk);
    if (n > 0) {
      for (const p of outPend) {
        if (p.ev.t !== VP.EV.SNAP) p.seqs.push(peer.seq);
      }
      peer.lastSentAt = now;
      peer.session.sendFast(new Uint8Array(peer.txBuf, 0, n));
    }

    // Los SNAP no requieren ack persistente (se limpian tras enviarse una vez)
    for (let i = peer.pend.length - 1; i >= 0; i--) {
      if (peer.pend[i].ev.t === VP.EV.SNAP) {
        peer.pend.splice(i, 1);
      }
    }
  }

  dispose(): void {
    for (const t of this.timers) {
      clearTimeout(t);
    }
    this.timers.clear();
    this.peers.clear();
  }
}
