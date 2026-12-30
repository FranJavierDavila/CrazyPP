/**
 * Contratos y validadores ligeros (sin dependencias) del protocolo de control WebSocket (JSON texto).
 */
import {
  CODE_CHARS,
  CODE_LENGTH,
  MAX_CHAT_LEN,
  MAX_NAME_LEN,
  MAX_SKIN_LEN,
  type MatchVariant,
  type MemberRole,
  type RoomMode,
  type RoomVisibility,
  type TeamRotationPolicy,
  type TeamSide,
} from './constants.js';

export interface IceServerConfig {
  urls: string | string[];
  username?: string;
  credential?: string;
}

export interface RoomMemberInfo {
  sid: string;
  name: string;
  team: TeamSide;
  role: MemberRole;
  slot: string;
  tableId: number;
  connected: boolean;
  avatar3d?: string;
  palaSkin?: string;
}

export interface TableScoreInfo {
  tableId: number;
  scoreA: number;
  scoreB: number;
  gamesA: number;
  gamesB: number;
  state: string;
  server: TeamSide;
}

export interface TeamRoomConfig {
  rotationPolicy: TeamRotationPolicy;
  rotateEveryPoints?: number;
  tableCount?: number;
  targetScore?: number;
}

export interface RoomCreatePayload {
  mode: RoomMode;
  md: MatchVariant;
  vis: RoomVisibility;
  mj?: string;
  sk?: string;
  sp?: string;
  mk?: string;
  hp?: Record<string, unknown>;
  av3?: string;
  teamCfg?: TeamRoomConfig;
  tournamentMatchId?: string;
}

export type ClientControlMsg =
  | { t: 'hello'; proto: number; build?: string; name?: string; resume?: string }
  | ({ t: 'room.create' } & RoomCreatePayload)
  | { t: 'room.join'; code: string; role?: MemberRole; sp?: string; av3?: string; hp?: Record<string, unknown> }
  | { t: 'room.leave' }
  | { t: 'room.lookup'; code: string }
  | { t: 'room.watch'; table: number }
  | { t: 'room.setRole'; sid?: string; role: MemberRole; team?: TeamSide }
  | { t: 'chat'; txt: string }
  | { t: 'sig'; to?: string; pay: unknown }
  | { t: 'rel'; m: Record<string, unknown> }
  | { t: 'legacy'; d: Record<string, unknown> }
  | { t: 'ping'; t0: number };

export type ServerControlMsg =
  | { t: 'welcome'; sid: string; resumeToken: string; serverTime: number; ice: IceServerConfig[] }
  | { t: 'room.created'; code: string; mode: RoomMode; vis: RoomVisibility }
  | { t: 'room.lookup.res'; code: string; found: boolean; mode?: RoomMode; members?: number; max?: number }
  | {
      t: 'room.state';
      code: string;
      mode: RoomMode;
      md: MatchVariant;
      vis: RoomVisibility;
      members: RoomMemberInfo[];
      tables: TableScoreInfo[];
      teamScore?: { A: number; B: number };
      paused?: boolean;
    }
  | { t: 'room.ready'; code: string; side: TeamSide; team: TeamSide; slot: string; tableId: number; mode: RoomMode; md: MatchVariant }
  | { t: 'room.error'; code: string; message: string }
  | { t: 'sig'; from: string; pay: unknown }
  | { t: 'rel'; m: Record<string, unknown> }
  | { t: 'legacy'; d: Record<string, unknown> }
  | { t: 'chat'; from: string; name: string; txt: string; ts: number }
  | { t: 'tournament.update'; tournamentId: string; status: string; data: unknown }
  | { t: 'pong'; t0: number; st: number };

const CODE_SET = new Set(CODE_CHARS.split(''));

export function sanitizeName(raw: unknown): string {
  if (typeof raw !== 'string') return 'Player';
  const cleaned = raw.replace(/[\x00-\x1f\x7f<>]/g, '').trim().slice(0, MAX_NAME_LEN);
  return cleaned || 'Player';
}

export function sanitizeShortStr(raw: unknown, maxLen: number = MAX_SKIN_LEN): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\x00-\x1f\x7f]/g, '').trim().slice(0, maxLen);
}

export function sanitizeRoomCode(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const up = raw.trim().toUpperCase();
  if (up.length !== CODE_LENGTH) return '';
  for (let i = 0; i < up.length; i++) {
    if (!CODE_SET.has(up[i])) return '';
  }
  return up;
}

export function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

export function parseClientControlMsg(raw: string): ClientControlMsg | null {
  let obj: unknown;
  try {
    obj = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(obj) || typeof obj.t !== 'string') return null;

  switch (obj.t) {
    case 'hello': {
      const proto = typeof obj.proto === 'number' && Number.isInteger(obj.proto) ? obj.proto : 1;
      return {
        t: 'hello',
        proto,
        build: sanitizeShortStr(obj.build, 32),
        name: sanitizeName(obj.name),
        resume: typeof obj.resume === 'string' ? obj.resume.slice(0, 128) : undefined,
      };
    }
    case 'room.create': {
      const mode: RoomMode =
        obj.mode === '2v2' || obj.mode === 'team' ? obj.mode : '1v1';
      const md: MatchVariant = obj.md === 'duelos' ? 'duelos' : 'match';
      const vis: RoomVisibility = obj.vis === 'pub' ? 'pub' : 'pri';
      let teamCfg: TeamRoomConfig | undefined;
      if (isRecord(obj.teamCfg)) {
        teamCfg = {
          rotationPolicy: obj.teamCfg.rotationPolicy === 'sequence' ? 'sequence' : 'relay',
          rotateEveryPoints:
            typeof obj.teamCfg.rotateEveryPoints === 'number' &&
            Number.isInteger(obj.teamCfg.rotateEveryPoints) &&
            obj.teamCfg.rotateEveryPoints >= 1 &&
            obj.teamCfg.rotateEveryPoints <= 21
              ? obj.teamCfg.rotateEveryPoints
              : 2,
          tableCount:
            typeof obj.teamCfg.tableCount === 'number' &&
            Number.isInteger(obj.teamCfg.tableCount) &&
            obj.teamCfg.tableCount >= 1 &&
            obj.teamCfg.tableCount <= 4
              ? obj.teamCfg.tableCount
              : 1,
          targetScore:
            typeof obj.teamCfg.targetScore === 'number' &&
            Number.isInteger(obj.teamCfg.targetScore) &&
            obj.teamCfg.targetScore >= 1 &&
            obj.teamCfg.targetScore <= 99
              ? obj.teamCfg.targetScore
              : 11,
        };
      }
      return {
        t: 'room.create',
        mode,
        md,
        vis,
        mj: sanitizeShortStr(obj.mj, 24),
        sk: sanitizeShortStr(obj.sk),
        sp: sanitizeShortStr(obj.sp),
        mk: sanitizeShortStr(obj.mk),
        hp: isRecord(obj.hp) ? obj.hp : undefined,
        av3: sanitizeShortStr(obj.av3),
        teamCfg,
        tournamentMatchId: sanitizeShortStr(obj.tournamentMatchId, 64) || undefined,
      };
    }
    case 'room.join': {
      const code = sanitizeRoomCode(obj.code);
      if (!code) return null;
      const role: MemberRole | undefined =
        obj.role === 'active_player' || obj.role === 'bench' || obj.role === 'spectator'
          ? obj.role
          : undefined;
      return {
        t: 'room.join',
        code,
        role,
        sp: sanitizeShortStr(obj.sp),
        av3: sanitizeShortStr(obj.av3),
        hp: isRecord(obj.hp) ? obj.hp : undefined,
      };
    }
    case 'room.leave':
      return { t: 'room.leave' };
    case 'room.lookup': {
      const code = sanitizeRoomCode(obj.code);
      if (!code) return null;
      return { t: 'room.lookup', code };
    }
    case 'room.watch': {
      if (typeof obj.table !== 'number' || !Number.isInteger(obj.table) || obj.table < 0 || obj.table > 16) {
        return null;
      }
      return { t: 'room.watch', table: obj.table };
    }
    case 'room.setRole': {
      if (obj.role !== 'active_player' && obj.role !== 'bench' && obj.role !== 'spectator') {
        return null;
      }
      const team: TeamSide | undefined = obj.team === 'A' || obj.team === 'B' ? obj.team : undefined;
      return {
        t: 'room.setRole',
        sid: typeof obj.sid === 'string' ? obj.sid.slice(0, 64) : undefined,
        role: obj.role,
        team,
      };
    }
    case 'chat': {
      if (typeof obj.txt !== 'string') return null;
      const txt = obj.txt.replace(/[\x00-\x1f\x7f]/g, '').trim().slice(0, MAX_CHAT_LEN);
      if (!txt) return null;
      return { t: 'chat', txt };
    }
    case 'sig': {
      if (obj.pay === undefined) return null;
      return {
        t: 'sig',
        to: typeof obj.to === 'string' ? obj.to.slice(0, 64) : undefined,
        pay: obj.pay,
      };
    }
    case 'rel': {
      if (!isRecord(obj.m)) return null;
      return { t: 'rel', m: obj.m };
    }
    case 'legacy': {
      if (!isRecord(obj.d)) return null;
      return { t: 'legacy', d: obj.d };
    }
    case 'ping': {
      if (typeof obj.t0 !== 'number' || !Number.isFinite(obj.t0)) return null;
      return { t: 'ping', t0: obj.t0 };
    }
    default:
      return null;
  }
}
