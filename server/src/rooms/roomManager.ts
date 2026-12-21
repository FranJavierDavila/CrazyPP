import { CODE_CHARS, CODE_LENGTH, type TeamSide } from '../../../shared/src/constants.js';
import type { LegacyBundle } from '../../../shared/src/legacy.d.js';
import type { RoomCreatePayload } from '../../../shared/src/lobby.js';
import type { ServerConfig } from '../config.js';
import type { Logger } from '../log.js';
import type { Metrics } from '../metrics.js';
import type { Session } from '../session.js';
import type { ServerStore } from '../store/store.js';
import type { TournamentService } from '../tournament/service.js';
import { Room } from './room.js';

export class RoomManager {
  private readonly rooms = new Map<string, Room>();

  constructor(
    private readonly cfg: ServerConfig,
    private readonly legacy: LegacyBundle,
    private readonly log: Logger,
    private readonly metrics: Metrics,
    private readonly store?: ServerStore,
    private readonly tournaments?: TournamentService,
  ) {}

  private genCode(): string {
    for (let attempt = 0; attempt < 32; attempt++) {
      let s = '';
      for (let i = 0; i < CODE_LENGTH; i++) {
        s += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
      }
      if (!this.rooms.has(s)) return s;
    }
    throw new Error('No se pudo generar un código de sala único');
  }

  createRoom(session: Session, payload: RoomCreatePayload): { ok: boolean; room?: Room; error?: string } {
    if (this.rooms.size >= this.cfg.maxRooms) {
      return { ok: false, error: 'server_full' };
    }
    if (session.roomCode) {
      this.leaveRoom(session);
    }
    const code = this.genCode();
    const room = new Room(
      code,
      payload,
      this.cfg,
      this.legacy,
      this.log,
      this.metrics,
      (tMatchId, winner, scoreA, scoreB) => this.handleTournamentMatchDone(tMatchId, winner, scoreA, scoreB),
      (emptyCode) => this.deleteRoom(emptyCode),
    );
    this.rooms.set(code, room);
    this.metrics.roomsActive = this.rooms.size;
    room.addMember(session, 'active_player');
    void this.store?.setRoom({
      code,
      mode: room.mode,
      md: room.md,
      vis: room.vis,
      members: room.memberCount,
      updatedAt: Date.now(),
    });
    this.log.info('Sala creada', { code, mode: room.mode, md: room.md, vis: room.vis, sid: session.sid });
    return { ok: true, room };
  }

  private handleTournamentMatchDone(tMatchId: string, winner: TeamSide, scoreA: number, scoreB: number): void {
    if (!this.tournaments) return;
    const [tid, mid] = tMatchId.split(':');
    if (!tid || !mid) return;
    void this.tournaments.getTournament(tid).then((t) => {
      if (!t) return;
      const m = t.matches.find((x) => x.matchId === mid);
      if (!m) return;
      const winnerId = winner === 'A' ? (m.playerA || 'A') : (m.playerB || 'B');
      return this.tournaments!.reportMatchResult(tid, mid, winnerId, scoreA, scoreB);
    });
  }

  private deleteRoom(code: string): void {
    const room = this.rooms.get(code);
    if (!room) return;
    room.dispose();
    this.rooms.delete(code);
    this.metrics.roomsActive = this.rooms.size;
    void this.store?.deleteRoom(code);
  }

  getRoom(code: string): Room | undefined {
    return this.rooms.get(code.toUpperCase());
  }

  leaveRoom(session: Session): void {
    if (!session.roomCode) return;
    const room = this.rooms.get(session.roomCode);
    if (room) {
      room.removeMember(session.sid);
      if (room.memberCount === 0) {
        this.deleteRoom(room.code);
      }
    } else {
      session.roomCode = null;
    }
  }

  listPublicRooms() {
    const out: Array<{ code: string; mode: string; md: string; members: number; max: number }> = [];
    for (const r of this.rooms.values()) {
      if (r.vis === 'pub') {
        out.push({
          code: r.code,
          mode: r.mode,
          md: r.md,
          members: r.memberCount,
          max: r.maxMembers,
        });
      }
    }
    return out;
  }

  tickPhysicsAll(dt: number): void {
    for (const room of this.rooms.values()) {
      room.tickPhysics(dt);
    }
  }

  tickNetworkAll(dt: number): void {
    const now = performance.now();
    for (const [code, room] of this.rooms) {
      if (room.isEmptyLongEnough(now)) {
        this.deleteRoom(code);
        continue;
      }
      room.tickNetwork(dt);
    }
  }

  tickAll(dt: number): void {
    this.tickPhysicsAll(dt);
    this.tickNetworkAll(dt);
  }

  disposeAll(): void {
    for (const room of this.rooms.values()) {
      room.dispose();
    }
    this.rooms.clear();
    this.metrics.roomsActive = 0;
  }
}
