import { TABLE_CZ, type MatchVariant, type TeamSide } from '../../../shared/src/constants.js';
import {
  canonicalSideFromClient,
  evPosToWire,
  evVecToWire,
  hostPersp,
} from '../../../shared/src/frames.js';
import type { LegacyBundle } from '../../../shared/src/legacy.d.js';
import type { TableScoreInfo } from '../../../shared/src/lobby.js';
import type { V2HostAdapter, V2HostPeerState } from '../compat/v2host.js';
import type { ServerConfig } from '../config.js';
import type { Logger } from '../log.js';
import type { Metrics } from '../metrics.js';
import { BallHistory } from './history.js';
import { validateIncomingHit } from './hitValidator.js';

export class TableSim {
  readonly tableId: number;
  readonly rules: any;
  readonly ball: { pos: any; vel: any; spin: any; frozen: boolean; __netZ?: number };
  readonly history = new BallHistory(128);

  private events: any[] = [];
  private lastHitterSide: TeamSide | null = null;
  private ownerSide: TeamSide | null = 'A';
  private shot = 0;
  private lastHitTMs = 0;
  private lastCrossSentRally = -1;
  private snapAcc = 0;
  private lastClaimApplied = -1;
  private lastPointAnnouncement: { w: 'player' | 'ai'; c: string; rh: number } | null = null;
  private lastGameAnnouncement: { w: 'player' | 'ai'; p: number; q: number; gp: number; ga: number; bo: number } | null = null;
  private lastRetryAnnouncement: string | null = null;
  private active = false;

  constructor(
    tableId: number,
    private readonly variant: MatchVariant,
    private readonly cfg: ServerConfig,
    private readonly legacy: LegacyBundle,
    private readonly v2: V2HostAdapter,
    private readonly log: Logger,
    private readonly metrics: Metrics,
    private readonly onPointOrGameHook?: (event: { type: 'point' | 'over'; winner: TeamSide }) => void,
  ) {
    this.tableId = tableId;
    this.rules = new legacy.Rules();
    this.rules.startMatch(variant);
    this.ball = {
      pos: new legacy.THREE.Vector3(0, legacy.DIMS.tableTopY + 0.02, -1.15),
      vel: new legacy.THREE.Vector3(0, 0, 0),
      spin: new legacy.THREE.Vector3(0, 0, 0),
      frozen: false,
    };
  }

  start(bestOf: number = 3): void {
    this.rules.bestOf = bestOf;
    this.rules.startMatch(this.variant);
    this.active = true;
    this.lastHitterSide = null;
    this.ownerSide = 'A';
    this.shot = 0;
    this.lastHitTMs = 0;
    this.lastClaimApplied = -1;
    this.ball.frozen = false;
    this.ball.vel.set(0, 0, 0);
    this.ball.spin.set(0, 0, 0);
    this.ball.pos.set(0, this.legacy.DIMS.tableTopY + 0.02, -1.15);
    this.history.clear();
  }

  setDobles(opener: TeamSide, names?: Record<string, string>): void {
    this.rules.setDobles({
      opener: opener === 'A' ? 'player' : 'ai',
      names,
    });
  }

  getScoreInfo(): TableScoreInfo {
    return {
      tableId: this.tableId,
      scoreA: this.rules.scorePlayer | 0,
      scoreB: this.rules.scoreAi | 0,
      gamesA: this.rules.gamesPlayer | 0,
      gamesB: this.rules.gamesAi | 0,
      state: String(this.rules.state || 'serve'),
      server: this.rules.server === 'ai' ? 'B' : 'A',
    };
  }

  private getPeers(): V2HostPeerState[] {
    return this.v2.getAllPeers();
  }

  private findPeersOnSide(side: TeamSide): V2HostPeerState[] {
    return this.getPeers().filter((p) => p.side === side);
  }

  private sendToSide(side: TeamSide, ev: Record<string, any>, isSnap: boolean = false): void {
    const tableTopY = this.legacy.DIMS.tableTopY as number;
    const pW = evPosToWire(side, ev.p, tableTopY);
    const vW = evVecToWire(side, ev.v);
    const sW = ev.s ? evVecToWire(side, ev.s) : undefined;
    for (const peer of this.findPeersOnSide(side)) {
      peer.queueOutEvent({ ...ev, p: pW, v: vW, ...(sW ? { s: sW } : {}) }, isSnap);
      if (!isSnap) {
        this.v2.flushPeer(peer, null, true);
      }
    }
  }

  sendResyncToAll(esDisputa: boolean = false): void {
    const r = this.rules;
    const serverSide: TeamSide = r.server === 'ai' ? 'B' : 'A';
    const fsSide: TeamSide = r.firstServer === 'ai' ? 'B' : 'A';
    const goSide: TeamSide = r.gameOpener === 'ai' ? 'B' : 'A';
    const lhSide: TeamSide | null = r.lastHitter === 'player' ? 'A' : r.lastHitter === 'ai' ? 'B' : null;

    for (const peer of this.getPeers()) {
      const sp = peer.side === 'A' ? r.scoreAi : r.scorePlayer;
      const sa = peer.side === 'A' ? r.scorePlayer : r.scoreAi;
      const gp = peer.side === 'A' ? r.gamesAi : r.gamesPlayer;
      const ga = peer.side === 'A' ? r.gamesPlayer : r.gamesAi;

      const pt = this.lastPointAnnouncement
        ? {
            w: hostPersp(this.lastPointAnnouncement.w === 'player' ? 'A' : 'B', peer.side),
            c: this.lastPointAnnouncement.c,
            rh: this.lastPointAnnouncement.rh,
          }
        : null;
      const gw = this.lastGameAnnouncement
        ? {
            w: hostPersp(this.lastGameAnnouncement.w === 'player' ? 'A' : 'B', peer.side),
            p: peer.side === 'A' ? this.lastGameAnnouncement.q : this.lastGameAnnouncement.p,
            q: peer.side === 'A' ? this.lastGameAnnouncement.p : this.lastGameAnnouncement.q,
          }
        : null;

      peer.session.sendRel({
        k: 'resync',
        seq: peer.nextStateSeq(),
        sp,
        sa,
        sv: hostPersp(serverSide, peer.side),
        st: r.state,
        tp: r.totalPoints | 0,
        gp,
        ga,
        gn: r.gameNo | 0,
        fs: hostPersp(fsSide, peer.side),
        go: hostPersp(goSide, peer.side),
        lh: lhSide ? hostPersp(lhSide, peer.side) : null,
        vb: !!r.validBounce,
        rs: r.rallySeq | 0,
        sh: this.shot | 0,
        bo: r.bestOf | 0,
        ar: r._appliedRally | 0,
        md: r.mode,
        pt,
        gw,
        rt: this.lastRetryAnnouncement || null,
      });
    }

    if (esDisputa) this.metrics.resyncsSent++;
    this.lastPointAnnouncement = null;
    this.lastGameAnnouncement = null;
    this.lastRetryAnnouncement = null;
  }

  sendResyncToPeer(peer: V2HostPeerState, rejectReason?: string): void {
    const r = this.rules;
    const serverSide: TeamSide = r.server === 'ai' ? 'B' : 'A';
    const fsSide: TeamSide = r.firstServer === 'ai' ? 'B' : 'A';
    const goSide: TeamSide = r.gameOpener === 'ai' ? 'B' : 'A';
    const lhSide: TeamSide | null = r.lastHitter === 'player' ? 'A' : r.lastHitter === 'ai' ? 'B' : null;
    const sp = peer.side === 'A' ? r.scoreAi : r.scorePlayer;
    const sa = peer.side === 'A' ? r.scorePlayer : r.scoreAi;
    const gp = peer.side === 'A' ? r.gamesAi : r.gamesPlayer;
    const ga = peer.side === 'A' ? r.gamesPlayer : r.gamesAi;

    peer.session.sendRel({
      k: 'resync',
      seq: peer.nextStateSeq(),
      sp,
      sa,
      sv: hostPersp(serverSide, peer.side),
      st: r.state,
      tp: r.totalPoints | 0,
      gp,
      ga,
      gn: r.gameNo | 0,
      fs: hostPersp(fsSide, peer.side),
      go: hostPersp(goSide, peer.side),
      lh: lhSide ? hostPersp(lhSide, peer.side) : null,
      vb: !!r.validBounce,
      rs: r.rallySeq | 0,
      sh: this.shot | 0,
      bo: r.bestOf | 0,
      ar: r._appliedRally | 0,
      md: r.mode,
      pt: null,
      gw: null,
      rt: null,
      ...(rejectReason ? { rej: rejectReason } : {}),
    });
    this.metrics.resyncsSent++;
  }

  handleIncomingEvents(peer: V2HostPeerState, evs: Array<Record<string, any>>): void {
    const { VP } = this.legacy.PPNET;
    const nowMs = performance.now();

    for (const ev of evs) {
      if (ev.t === VP.EV.HIT) {
        const res = validateIncomingHit(
          ev,
          {
            senderSide: peer.side,
            rulesState: this.rules.state,
            rulesServerSide: this.rules.server === 'ai' ? 'B' : 'A',
            lastHitterSide: this.lastHitterSide,
            lastHitTMs: this.lastHitTMs,
            nowMs,
            history: this.history,
            senderPose: peer.lastPose,
            senderPoseAtMs: peer.lastPoseAt,
          },
          this.cfg,
          this.legacy,
        );

        if (!res.ok || !res.posC || !res.velC || !res.spinC) {
          this.metrics.hitsRejected++;
          this.log.debug('Golpe rechazado por servidor', {
            sid: peer.session.sid,
            side: peer.side,
            reason: res.reason,
          });
          this.sendResyncToPeer(peer, res.reason);
          continue;
        }

        this.metrics.hitsAccepted++;
        const kind = ev.kind | 0;
        const rivalSide: TeamSide = peer.side === 'A' ? 'B' : 'A';

        if (kind === 2) {
          // Toss de saque: reenvía al rival para visual
          this.ball.pos.set(res.posC[0], res.posC[1], res.posC[2]);
          this.ball.vel.set(res.velC[0], res.velC[1], res.velC[2]);
          this.ball.spin.set(0, 0, 0);
          this.sendToSide(rivalSide, {
            t: VP.EV.HIT,
            kind: 2,
            shot: this.shot,
            tHit: ev.tHit,
            p: res.posC,
            v: res.velC,
            s: [0, 0, 0],
          });
          continue;
        }

        // Golpe real (saque kind 1 o rally kind 0)
        this.lastHitTMs = typeof ev.tHit === 'number' ? ev.tHit : nowMs;
        this.shot = kind === 1 ? 1 : this.shot + 1;
        this.lastHitterSide = peer.side;
        this.ownerSide = peer.side;
        this.ball.frozen = false;
        this.ball.pos.set(res.posC[0], res.posC[1], res.posC[2]);
        this.ball.vel.set(res.velC[0], res.velC[1], res.velC[2]);
        this.ball.spin.set(res.spinC[0], res.spinC[1], res.spinC[2]);
        this.ball.__netZ = res.posC[2];

        // Transición de reglas ANTES del avance rápido para no perder botes de saque en advSec
        let hitIntents: any[] | undefined;
        if (kind === 1) {
          this.rules.beginServeRally(peer.side === 'A' ? 'player' : 'ai');
          this.lastCrossSentRally = -1;
        } else {
          hitIntents = this.rules.registerPaddleHit(peer.side === 'A' ? 'player' : 'ai');
        }

        // Reenvía el HIT al rival con coordenadas en su marco y tHit original
        this.sendToSide(rivalSide, {
          t: VP.EV.HIT,
          kind,
          shot: this.shot,
          tHit: ev.tHit,
          p: res.posC,
          v: res.velC,
          s: res.spinC,
        });

        if (hitIntents && hitIntents.length > 0) {
          this.processRuleIntents(hitIntents);
        }

        // Avance rápido de física (now - tHit, wrap-safe) con tope 0.25 s
        const { wrapDiff, u32 } = this.legacy.PPNET;
        const rawAdvMs = wrapDiff(u32(nowMs), u32(this.lastHitTMs));
        const advSec = Math.max(0, Math.min(0.25, rawAdvMs / 1000));
        if (advSec > 0.001 && this.rules.state === 'rally' && !this.ball.frozen) {
          const advEvs: any[] = [];
          this.legacy.stepPhysics(advSec, this.ball, [], advEvs);
          if (advEvs.length > 0) {
            const advIntents = this.rules.handleEvents(advEvs);
            if (advIntents && advIntents.length > 0) {
              this.processRuleIntents(advIntents);
            }
          }
        }
        this.history.push(nowMs, this.ball.pos, this.ball.vel, this.ball.spin);
      } else if (ev.t === VP.EV.HANDOFF) {
        if (this.variant === 'duelos' && Array.isArray(ev.p) && Array.isArray(ev.v)) {
          const rivalSide: TeamSide = peer.side === 'A' ? 'B' : 'A';
          const tableTopY = this.legacy.DIMS.tableTopY as number;
          const pC: [number, number, number] =
            peer.side === 'A'
              ? [-ev.p[0], ev.p[1] + tableTopY, -3.2 - ev.p[2]]
              : [ev.p[0], ev.p[1] + tableTopY, ev.p[2]];
          const vC: [number, number, number] =
            peer.side === 'A' ? [-ev.v[0], ev.v[1], -ev.v[2]] : [ev.v[0], ev.v[1], ev.v[2]];
          const sC: [number, number, number] = ev.s
            ? peer.side === 'A' ? [-ev.s[0], ev.s[1], -ev.s[2]] : [ev.s[0], ev.s[1], ev.s[2]]
            : [0, 0, 0];
          this.sendToSide(rivalSide, { ...ev, p: pC, v: vC, s: sC });
        }
      }
    }
  }

  handleClientRel(peer: V2HostPeerState, m: Record<string, unknown>): boolean {
    if (this.variant !== 'duelos') return false;
    if (m.k === 'claim') {
      const rSeq = m.r;
      const wRaw = m.w;
      if (typeof rSeq !== 'number' || !Number.isInteger(rSeq)) return true;
      if (wRaw !== 'player' && wRaw !== 'ai' && wRaw !== 'let') return true;
      if (rSeq <= this.lastClaimApplied) {
        peer.session.sendRel({ k: 'ack', r: rSeq, agree: true });
        return true;
      }
      this.lastClaimApplied = rSeq;
      if (wRaw === 'let') {
        const intents = this.rules.retryServe(typeof m.c === 'string' ? m.c : 'let');
        this.processRuleIntents(intents);
      } else {
        const winnerSide = canonicalSideFromClient(wRaw, peer.side);
        const intents = this.rules.forcePoint(winnerSide === 'A' ? 'player' : 'ai', String(m.c || ''), rSeq);
        this.processRuleIntents(intents);
      }
      peer.session.sendRel({ k: 'ack', r: rSeq, agree: true });
      const rivalSide: TeamSide = peer.side === 'A' ? 'B' : 'A';
      for (const rival of this.findPeersOnSide(rivalSide)) {
        const mappedW = wRaw === 'let' ? 'let' : hostPersp(canonicalSideFromClient(wRaw, peer.side), rival.side);
        rival.session.sendRel({ ...m, w: mappedW });
      }
      return true;
    }
    return false;
  }

  tick(dt: number): void {
    if (!this.active) return;

    if (this.variant === 'match' && this.rules.state === 'rally' && !this.ball.frozen) {
      this.events.length = 0;
      const crossObserver = (b: any) => {
        const cz = TABLE_CZ;
        const pz = b.__netZ === undefined ? b.pos.z : b.__netZ;
        b.__netZ = b.pos.z;
        if ((pz - cz) * (b.pos.z - cz) > 0) return;
        const targetSide: TeamSide | null = b.vel.z < 0 ? 'B' : b.vel.z > 0 ? 'A' : null;
        if (!targetSide || targetSide === this.ownerSide) return;
        if (this.lastCrossSentRally === this.rules.rallySeq && this.ownerSide === targetSide) return;

        this.ownerSide = targetSide;
        this.lastCrossSentRally = this.rules.rallySeq;
        this.sendToSide(targetSide, {
          t: this.legacy.PPNET.VP.EV.HANDOFF,
          shot: this.shot,
          tCross: performance.now(),
          p: [b.pos.x, b.pos.y, b.pos.z],
          v: [b.vel.x, b.vel.y, b.vel.z],
          s: [b.spin.x, b.spin.y, b.spin.z],
        });
      };

      this.legacy.stepPhysics(dt, this.ball, [], this.events, crossObserver);
      this.history.push(performance.now(), this.ball.pos, this.ball.vel, this.ball.spin);

      if (this.events.length > 0) {
        const intents = this.rules.handleEvents(this.events);
        if (intents && intents.length > 0) {
          this.processRuleIntents(intents);
        }
      }

      this.snapAcc += dt;
      const snapIv = 1 / this.cfg.snapHz;
      if (this.snapAcc >= snapIv) {
        this.snapAcc -= snapIv;
        const snapEv = {
          t: this.legacy.PPNET.VP.EV.SNAP,
          shot: this.shot,
          tSnap: performance.now(),
          p: [this.ball.pos.x, this.ball.pos.y, this.ball.pos.z],
          v: [this.ball.vel.x, this.ball.vel.y, this.ball.vel.z],
        };
        if (this.ownerSide !== 'A') this.sendToSide('A', snapEv, true);
        if (this.ownerSide !== 'B') this.sendToSide('B', snapEv, true);
      }
    }

    const timerIntents = this.rules.update(dt);
    if (timerIntents && timerIntents.length > 0) {
      this.processRuleIntents(timerIntents);
    }
  }

  private processRuleIntents(intents: any[]): void {
    for (const it of intents) {
      if (it.type === 'point') {
        this.ball.frozen = true;
        const winnerSide: TeamSide = it.winner === 'ai' ? 'B' : 'A';
        this.lastPointAnnouncement = {
          w: it.winner,
          c: it.cause || '',
          rh: it.rallyHits || 0,
        };

        for (const peer of this.getPeers()) {
          peer.session.sendRel({
            k: 'claim',
            r: this.rules.rallySeq | 0,
            w: hostPersp(winnerSide, peer.side),
            c: it.cause || '',
            rh: it.rallyHits || 0,
          });
        }
        this.sendResyncToAll(false);
        this.onPointOrGameHook?.({ type: 'point', winner: winnerSide });
      } else if (it.type === 'retry-serve') {
        this.ball.frozen = false;
        this.shot = 0;
        this.ownerSide = this.rules.server === 'ai' ? 'B' : 'A';
        this.lastRetryAnnouncement = it.cause || 'let';
        for (const peer of this.getPeers()) {
          peer.session.sendRel({
            k: 'claim',
            r: this.rules.rallySeq | 0,
            w: 'let',
            c: it.cause || 'let',
          });
        }
        this.sendResyncToAll(false);
      } else if (it.type === 'serve') {
        this.ball.frozen = false;
        this.shot = 0;
        this.lastHitterSide = null;
        this.ownerSide = it.server === 'ai' ? 'B' : 'A';
        if (it.gameEnd) {
          this.lastGameAnnouncement = it.gameEnd;
        }
        this.sendResyncToAll(false);
      } else if (it.type === 'game-over') {
        const winnerSide: TeamSide = it.winner === 'ai' ? 'B' : 'A';
        this.sendResyncToAll(false);
        for (const peer of this.getPeers()) {
          peer.session.sendRel({
            k: 'mend',
            w: hostPersp(winnerSide, peer.side),
            r: 'fin',
            sp: peer.side === 'A' ? this.rules.scoreAi : this.rules.scorePlayer,
            sa: peer.side === 'A' ? this.rules.scorePlayer : this.rules.scoreAi,
            gp: peer.side === 'A' ? this.rules.gamesAi : this.rules.gamesPlayer,
            ga: peer.side === 'A' ? this.rules.gamesPlayer : this.rules.gamesAi,
          });
        }
        this.onPointOrGameHook?.({ type: 'over', winner: winnerSide });
      }
    }
  }
}
