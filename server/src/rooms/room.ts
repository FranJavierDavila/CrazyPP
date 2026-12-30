import {
  MAX_ROOM_MEMBERS,
  ROLE_CODE,
  type MatchVariant,
  type MemberRole,
  type RoomMode,
  type RoomVisibility,
  type TeamSide,
} from '../../../shared/src/constants.js';
import {
  BALL_STATE_BYTES,
  encodeBallStateExt,
  encodeRosterPoses,
  type RosterPoseEntry,
} from '../../../shared/src/extPacket.js';
import { evPosFromWire, evPosToWire, evVecFromWire, evVecToWire, posePosToCanonical, poseQuatToCanonical } from '../../../shared/src/frames.js';
import type { LegacyBundle } from '../../../shared/src/legacy.d.js';
import type { RoomCreatePayload, RoomMemberInfo, TableScoreInfo, TeamRoomConfig } from '../../../shared/src/lobby.js';
import type { ServerConfig } from '../config.js';
import type { Logger } from '../log.js';
import type { Metrics } from '../metrics.js';
import type { Session } from '../session.js';
import { V2HostAdapter, type PeerRoomMeta, type V2HostPeerState } from '../compat/v2host.js';
import { TableSim } from '../sim/tableSim.js';
import { applyTeamRotation, assignSlotsForTable, type RoleMember } from './roles.js';

export interface RoomMember extends RoleMember {
  session: Session;
  v2Peer?: V2HostPeerState;
  remotePoseForThisPeer: Record<string, any> | null;
  reconnectTimer?: ReturnType<typeof setTimeout>;
}

export class Room {
  readonly code: string;
  readonly mode: RoomMode;
  readonly md: MatchVariant;
  readonly vis: RoomVisibility;
  readonly createdAt = performance.now();
  readonly creatorMeta: PeerRoomMeta;
  readonly v2: V2HostAdapter;
  readonly tables: TableSim[] = [];
  readonly teamCfg: TeamRoomConfig;
  readonly tournamentMatchId?: string;
  readonly teamScore = { A: 0, B: 0 };

  private readonly members = new Map<string, RoomMember>();
  private matchStarted = false;
  private paused = false;
  private emptySinceMs: number | null = null;
  private netSendAcc = 0;
  private spectatorAcc = 0;
  private extBuf = new ArrayBuffer(512);
  private ballExtBuf = new ArrayBuffer(BALL_STATE_BYTES);

  constructor(
    code: string,
    payload: RoomCreatePayload,
    private readonly cfg: ServerConfig,
    private readonly legacy: LegacyBundle,
    private readonly log: Logger,
    private readonly metrics: Metrics,
    private readonly onTournamentMatchDone?: (tournamentMatchId: string, winner: TeamSide, scoreA: number, scoreB: number) => void,
    private readonly onRoomBecameEmpty?: (code: string) => void,
  ) {
    this.code = code;
    this.mode = payload.mode;
    this.md = payload.md;
    this.vis = payload.vis;
    this.tournamentMatchId = payload.tournamentMatchId;
    this.teamCfg = payload.teamCfg ?? {
      rotationPolicy: 'relay',
      rotateEveryPoints: 2,
      tableCount: 1,
      targetScore: 11,
    };
    this.creatorMeta = {
      sk: payload.sk,
      sp: payload.sp,
      mk: payload.mk || '',
      hp: payload.hp,
      av3: payload.av3 || 'basico',
    };

    this.v2 = new V2HostAdapter(legacy, {
      onIncomingPose: (peer, pose) => this.handleIncomingPose(peer, pose),
      onIncomingEvents: (peer, evs) => this.handleIncomingEvents(peer, evs),
      onRelMessage: (peer, m) => this.handleRelMessage(peer, m),
      onBothReady: () => this.handleBothReady(),
      onRematchRequest: (peer) => this.handleRematchRequest(peer),
      onResyncRequest: (peer) => {
        const mem = this.members.get(peer.session.sid);
        const sim = this.tables[mem?.tableId ?? 0] ?? this.tables[0];
        sim?.sendResyncToPeer(peer);
      },
    });

    this.netSendAcc = Math.random() * (1 / this.cfg.netSendHz);
    this.spectatorAcc = Math.random() * (1 / this.cfg.spectatorHz);

    const tableCount = this.mode === 'team' ? Math.max(1, Math.min(4, this.teamCfg.tableCount ?? 1)) : 1;
    for (let i = 0; i < tableCount; i++) {
      this.tables.push(
        new TableSim(i, this.md, cfg, legacy, this.v2, log, metrics, (ev) => {
          this.onTableEvent(i, ev);
        }),
      );
    }
  }

  get mainSim(): TableSim {
    return this.tables[0];
  }

  get memberCount(): number {
    return this.members.size;
  }

  get maxMembers(): number {
    if (this.mode === '1v1') return 2;
    if (this.mode === '2v2') return 4;
    return MAX_ROOM_MEMBERS;
  }

  isEmptyLongEnough(nowMs: number, graceMs: number = 15000): boolean {
    if (this.members.size === 0) {
      if (this.emptySinceMs === null) this.emptySinceMs = nowMs;
      return nowMs - this.emptySinceMs >= graceMs;
    }
    this.emptySinceMs = null;
    return false;
  }

  private onTableEvent(tableId: number, ev: { type: 'point' | 'over'; winner: TeamSide }): void {
    if (ev.type === 'point') {
      this.teamScore[ev.winner]++;
    }
    if (this.mode === 'team') {
      const list = Array.from(this.members.values());
      const changed = applyTeamRotation(
        list,
        tableId,
        {
          policy: this.teamCfg.rotationPolicy,
          rotateEveryPoints: this.teamCfg.rotateEveryPoints ?? 2,
          maxActivePerTeamPerTable: 2,
        },
        ev.type,
      );
      if (changed) {
        this.syncV2PeersWithRoles();
        this.broadcastRoomState();
      }
    }
    if (ev.type === 'over' && tableId === 0 && this.tournamentMatchId) {
      const sim = this.tables[0];
      this.onTournamentMatchDone?.(
        this.tournamentMatchId,
        ev.winner,
        sim.rules.scorePlayer | 0,
        sim.rules.scoreAi | 0,
      );
    }
  }

  private syncV2PeersWithRoles(): void {
    for (const m of this.members.values()) {
      if (m.role === 'active_player' && !m.v2Peer) {
        m.v2Peer = this.v2.addPeer(m.team, m.session);
      } else if (m.role !== 'active_player' && m.v2Peer) {
        this.v2.removePeer(m.session.sid);
        m.v2Peer = undefined;
      }
    }
  }

  addMember(session: Session, requestedRole?: MemberRole): { ok: boolean; error?: string; member?: RoomMember } {
    if (this.members.has(session.sid)) {
      return { ok: true, member: this.members.get(session.sid)! };
    }
    if (this.members.size >= this.maxMembers) {
      return { ok: false, error: 'room_full' };
    }

    const activeA = this.countActiveOnTeam('A');
    const activeB = this.countActiveOnTeam('B');
    const team: TeamSide = activeA <= activeB ? 'A' : 'B';

    let role: MemberRole = requestedRole ?? 'active_player';
    const maxPerTeam = this.mode === '1v1' ? 1 : 2;
    if (role === 'active_player' && this.countActiveOnTeam(team) >= maxPerTeam) {
      role = this.mode === 'team' ? 'bench' : 'spectator';
    }

    const tableId = 0;
    const v2Peer = role === 'active_player' ? this.v2.addPeer(team, session) : undefined;

    const member: RoomMember = {
      sid: session.sid,
      session,
      team,
      role,
      slot: role,
      tableId,
      pointsPlayedOnTurn: 0,
      v2Peer,
      remotePoseForThisPeer: null,
    };
    this.members.set(session.sid, member);
    assignSlotsForTable(Array.from(this.members.values()), tableId);
    session.roomCode = this.code;
    this.emptySinceMs = null;

    this.broadcastRoomState();

    const readyToStart =
      (this.mode === '1v1' && this.countActiveOnTeam('A') === 1 && this.countActiveOnTeam('B') === 1) ||
      (this.mode === '2v2' && this.countActiveOnTeam('A') === 2 && this.countActiveOnTeam('B') === 2) ||
      (this.mode === 'team' && this.countActiveOnTeam('A') >= 1 && this.countActiveOnTeam('B') >= 1);

    if (readyToStart) {
      for (const m of this.members.values()) {
        if (m.role === 'active_player') {
          m.session.sendControl({
            t: 'room.ready',
            code: this.code,
            side: m.team,
            team: m.team,
            slot: m.slot,
            tableId: m.tableId,
            mode: this.mode,
            md: this.md,
          });
        }
      }
    }

    return { ok: true, member };
  }

  setMemberRole(sid: string, role: MemberRole, team?: TeamSide): boolean {
    const m = this.members.get(sid);
    if (!m) return false;
    if (team) m.team = team;
    m.role = role;
    assignSlotsForTable(Array.from(this.members.values()), m.tableId);
    this.syncV2PeersWithRoles();
    this.broadcastRoomState();
    return true;
  }

  watchTable(sid: string, tableId: number): boolean {
    const m = this.members.get(sid);
    if (!m || tableId < 0 || tableId >= this.tables.length) return false;
    m.tableId = tableId;
    this.broadcastRoomState();
    return true;
  }

  handleDisconnect(sid: string): void {
    const m = this.members.get(sid);
    if (!m) return;
    if (m.reconnectTimer) {
      clearTimeout(m.reconnectTimer);
    }

    if (m.role === 'active_player' && this.matchStarted) {
      this.paused = true;
      const sim = this.tables[m.tableId] ?? this.tables[0];
      if (sim && sim.rules.state === 'rally') {
        sim.rules.retryServe('let');
        sim.ball.frozen = false;
      }
      for (const other of this.members.values()) {
        if (other.session.sid !== sid && other.session.connected) {
          other.session.sendRel({ k: 'pause', t: performance.now() });
        }
      }
    }

    const graceMs = (this.tournamentMatchId ? this.cfg.tournamentGraceS : this.cfg.reconnectGraceS) * 1000;
    this.broadcastRoomState();

    m.reconnectTimer = setTimeout(() => {
      m.reconnectTimer = undefined;
      if (!m.session.connected) {
        this.expireMember(sid);
      }
    }, graceMs);
  }

  handleResume(sid: string): void {
    const m = this.members.get(sid);
    if (!m) return;
    if (m.reconnectTimer) {
      clearTimeout(m.reconnectTimer);
      m.reconnectTimer = undefined;
    }
    this.paused = false;
    for (const other of this.members.values()) {
      if (other.session.sid !== sid && other.session.connected) {
        other.session.sendRel({ k: 'resume', t: performance.now() });
      }
    }
    if (m.v2Peer) {
      if (!this.matchStarted) m.v2Peer.resetForNewMatch();
      else m.v2Peer.pend.length = 0;
      const sim = this.tables[m.tableId] ?? this.tables[0];
      sim?.sendResyncToPeer(m.v2Peer);
    }
    this.broadcastRoomState();
  }

  private expireMember(sid: string): void {
    const m = this.members.get(sid);
    if (!m) return;
    const wasActive = m.role === 'active_player';
    const loserSide = m.team;
    this.removeMember(sid);

    if (wasActive && this.matchStarted && this.mode === '1v1') {
      this.paused = false;
      const winnerSide: TeamSide = loserSide === 'A' ? 'B' : 'A';
      for (const other of this.members.values()) {
        if (other.session.connected) {
          other.session.sendRel({ k: 'mend', w: 'ai', r: 'abandono' });
        }
      }
      if (this.tournamentMatchId) {
        this.onTournamentMatchDone?.(this.tournamentMatchId, winnerSide, winnerSide === 'A' ? 11 : 0, winnerSide === 'B' ? 11 : 0);
      }
    }
    if (this.members.size === 0) {
      this.onRoomBecameEmpty?.(this.code);
    }
  }

  removeMember(sid: string): void {
    const m = this.members.get(sid);
    if (!m) return;
    if (m.reconnectTimer) clearTimeout(m.reconnectTimer);
    this.members.delete(sid);
    this.v2.removePeer(sid);
    m.session.roomCode = null;
    if (this.members.size === 0) {
      this.emptySinceMs = performance.now();
    } else {
      assignSlotsForTable(Array.from(this.members.values()), m.tableId);
      this.broadcastRoomState();
    }
  }

  getMember(sid: string): RoomMember | undefined {
    return this.members.get(sid);
  }

  getAllMembers(): RoomMember[] {
    return Array.from(this.members.values());
  }

  private countActiveOnTeam(team: TeamSide): number {
    let n = 0;
    for (const m of this.members.values()) {
      if (m.team === team && m.role === 'active_player') n++;
    }
    return n;
  }

  getRivalMeta(peer: V2HostPeerState): PeerRoomMeta {
    for (const m of this.members.values()) {
      if (m.role === 'active_player' && m.team !== peer.side) {
        return {
          sp: m.session.palaSkin,
          av3: m.session.avatar3d,
          hp: m.session.hallProfile,
        };
      }
    }
    return { sp: '', av3: 'basico', hp: undefined };
  }

  handleIncomingPose(peer: V2HostPeerState, pose: Record<string, any>): void {
    for (const m of this.members.values()) {
      if (m.role === 'active_player' && m.team !== peer.side && m.v2Peer) {
        m.remotePoseForThisPeer = pose;
      }
    }
  }

  handleIncomingEvents(peer: V2HostPeerState, evs: Array<Record<string, any>>): void {
    const mem = this.members.get(peer.session.sid);
    const sim = this.tables[mem?.tableId ?? 0] ?? this.tables[0];
    if (sim) {
      sim.handleIncomingEvents(peer, evs);
      return;
    }

    const { VP } = this.legacy.PPNET;
    const tableTopY = this.legacy.DIMS.tableTopY as number;
    for (const ev of evs) {
      if (ev.t === VP.EV.HIT || ev.t === VP.EV.HANDOFF || ev.t === VP.EV.SNAP) {
        const pC = evPosFromWire(peer.side, ev.p, tableTopY);
        const vC = evVecFromWire(peer.side, ev.v);
        const sC = ev.s ? evVecFromWire(peer.side, ev.s) : undefined;
        for (const m of this.members.values()) {
          if (m.role === 'active_player' && m.team !== peer.side && m.v2Peer) {
            const pW = evPosToWire(m.team, pC, tableTopY);
            const vW = evVecToWire(m.team, vC);
            const sW = sC ? evVecToWire(m.team, sC) : undefined;
            m.v2Peer.queueOutEvent({ ...ev, p: pW, v: vW, ...(sW ? { s: sW } : {}) }, ev.t === VP.EV.SNAP);
            if (ev.t !== VP.EV.SNAP) {
              this.v2.flushPeer(m.v2Peer, m.remotePoseForThisPeer, true);
            }
          }
        }
      }
    }
  }

  handleRelMessage(peer: V2HostPeerState, m: Record<string, unknown>): void {
    const mem = this.members.get(peer.session.sid);
    const sim = this.tables[mem?.tableId ?? 0] ?? this.tables[0];
    if (sim && sim.handleClientRel(peer, m)) {
      return;
    }
    for (const other of this.members.values()) {
      if (other.role === 'active_player' && other.session.sid !== peer.session.sid) {
        other.session.sendRel(m);
      }
    }
  }

  handleBothReady(): void {
    if (this.matchStarted) return;
    this.matchStarted = true;
    for (const sim of this.tables) {
      sim.start(3);
      if (this.mode === '2v2') {
        sim.setDobles('A');
      }
    }
    this.v2.sendMatchStart('A', this.md, 3, this.mode === '2v2' ? 2 : 0);
  }

  handleRematchRequest(_peer: V2HostPeerState): void {
    for (const sim of this.tables) {
      sim.start(3);
      if (this.mode === '2v2') sim.setDobles('A');
    }
    this.v2.sendMatchStart('A', this.md, 3, this.mode === '2v2' ? 2 : 0);
  }

  broadcastRoomState(): void {
    const membersInfo: RoomMemberInfo[] = [];
    for (const m of this.members.values()) {
      membersInfo.push({
        sid: m.session.sid,
        name: m.session.name,
        team: m.team,
        role: m.role,
        slot: m.slot,
        tableId: m.tableId,
        connected: m.session.connected,
        avatar3d: m.session.avatar3d,
        palaSkin: m.session.palaSkin,
      });
    }
    const tables: TableScoreInfo[] = this.tables.map((t) => t.getScoreInfo());

    for (const m of this.members.values()) {
      m.session.sendControl({
        t: 'room.state',
        code: this.code,
        mode: this.mode,
        md: this.md,
        vis: this.vis,
        members: membersInfo,
        tables,
        teamScore: this.mode === 'team' ? { ...this.teamScore } : undefined,
        paused: this.paused,
      });
    }
  }

  private emitExtRosterAndSpectators(): void {
    const entries: RosterPoseEntry[] = [];
    let idx = 0;
    for (const m of this.members.values()) {
      const pose = m.v2Peer?.lastPose;
      if (pose && entries.length < 9) {
        entries.push({
          memberIdx: idx,
          roleCode: ROLE_CODE[m.role],
          pose: {
            hp: posePosToCanonical(m.team, pose.hp),
            hq: poseQuatToCanonical(m.team, pose.hq),
            lp: posePosToCanonical(m.team, pose.lp),
            lq: poseQuatToCanonical(m.team, pose.lq),
            rp: posePosToCanonical(m.team, pose.rp),
            rq: poseQuatToCanonical(m.team, pose.rq),
            fl: pose.fl | 0,
          },
        });
      }
      idx++;
    }

    const now = performance.now();
    if (entries.length > 0 && (this.mode === '2v2' || this.mode === 'team')) {
      const nRoster = encodeRosterPoses(this.extBuf, 0, now, entries, this.legacy.DIMS.tableTopY);
      if (nRoster > 0) {
        const pkt = new Uint8Array(this.extBuf, 0, nRoster);
        for (const m of this.members.values()) {
          m.session.sendExt(pkt);
        }
      }
    }

    // Banquillo / espectadores reciben estado de bola de su mesa observada
    for (const m of this.members.values()) {
      if (m.role === 'active_player') continue;
      const sim = this.tables[m.tableId] ?? this.tables[0];
      if (!sim) continue;
      const stateCode = sim.rules.state === 'rally' ? 1 : sim.rules.state === 'point' ? 2 : sim.rules.state === 'over' ? 3 : 0;
      const nBall = encodeBallStateExt(this.ballExtBuf, {
        tableId: sim.tableId,
        tick: 0,
        serverTime: now,
        hitSeq: sim.rules.rallySeq | 0,
        state: stateCode,
        pos: [sim.ball.pos.x, sim.ball.pos.y, sim.ball.pos.z],
        vel: [sim.ball.vel.x, sim.ball.vel.y, sim.ball.vel.z],
        spin: [sim.ball.spin.x, sim.ball.spin.y, sim.ball.spin.z],
      });
      if (nBall > 0) {
        m.session.sendExt(new Uint8Array(this.ballExtBuf, 0, nBall));
      }
    }
  }

  tickPhysics(dt: number): void {
    if (this.paused) return;
    for (const sim of this.tables) {
      sim.tick(dt);
    }
  }

  tickNetwork(dt: number): void {
    this.netSendAcc += dt;
    const sendInterval = 1 / this.cfg.netSendHz;
    if (this.netSendAcc >= sendInterval) {
      this.netSendAcc -= sendInterval;
      if (this.netSendAcc > sendInterval) this.netSendAcc = 0;
      for (const m of this.members.values()) {
        if (m.v2Peer) {
          this.v2.flushPeer(m.v2Peer, m.remotePoseForThisPeer, false);
        }
      }
    }

    if (this.mode !== '1v1') {
      this.spectatorAcc += dt;
      const specIv = 1 / this.cfg.spectatorHz;
      if (this.spectatorAcc >= specIv) {
        this.spectatorAcc -= specIv;
        if (this.spectatorAcc > specIv) this.spectatorAcc = 0;
        this.emitExtRosterAndSpectators();
      }
    }
  }

  tick(dt: number): void {
    this.tickPhysics(dt);
    this.tickNetwork(dt);
  }

  dispose(): void {
    for (const m of this.members.values()) {
      if (m.reconnectTimer) clearTimeout(m.reconnectTimer);
    }
    this.v2.dispose();
    this.members.clear();
  }
}
