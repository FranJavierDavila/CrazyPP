import crypto from 'node:crypto';

export interface RoomLookup {
  getRoom(code: string): unknown | undefined;
}

export type SocialState = 'libre' | 'sala' | 'juego';
export type SocialMode = 'normal' | 'duelos' | 'doblesIA' | 'dobles4';
export type SocialVis = 'pub' | 'pri';

export interface PresenceEntry {
  pid: string;
  n: string;
  v: string;
  st: SocialState;
  code: string;
  mj: SocialMode;
  vis: SocialVis;
  pais: string;
  av: string;
  mc: string;
  elo: number;
  xp: number;
  tok: string;
  updatedAt: number;
}

export interface InviteEntry {
  id: number;
  de: string;
  deN: string;
  para: string;
  code: string;
  mj: SocialMode;
  createdAt: number;
}

export interface SocialResponse {
  status: number;
  body: Record<string, unknown>;
}

const PRESENCE_TTL_MS = 90_000;
const INVITE_TTL_MS = 10 * 60_000;
const MAX_INVITES_PER_PLAYER = 8;
const MAX_LIST_PLAYERS = 30;

function pidOk(v: unknown): v is string {
  return typeof v === 'string' && /^[a-zA-Z0-9_-]{4,48}$/.test(v);
}

function cleanText(v: unknown, max: number): string {
  if (typeof v !== 'string') return '';
  return v.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, max);
}

function cleanMode(v: unknown): SocialMode {
  if (v === 'duelos' || v === 'doblesIA' || v === 'dobles4') return v;
  return 'normal';
}

function cleanState(v: unknown): SocialState {
  if (v === 'sala' || v === 'juego') return v;
  return 'libre';
}

function cleanVis(v: unknown): SocialVis {
  return v === 'pub' ? 'pub' : 'pri';
}

function cleanCode(v: unknown): string {
  return cleanText(v, 12).toUpperCase();
}

function cleanInt(v: unknown): number {
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(10_000_000, Math.floor(n));
}

export class SocialService {
  private readonly presence = new Map<string, PresenceEntry>();
  private readonly invites = new Map<string, InviteEntry[]>();
  private nextInviteId = 1;

  constructor(
    private readonly rooms?: RoomLookup,
    private readonly nowFn: () => number = () => Date.now(),
  ) {}

  prune(now: number = this.nowFn()): void {
    const presCutoff = now - PRESENCE_TTL_MS;
    for (const [pid, entry] of this.presence) {
      if (entry.updatedAt < presCutoff) {
        this.presence.delete(pid);
      }
    }
    const invCutoff = now - INVITE_TTL_MS;
    for (const [para, list] of this.invites) {
      const kept = list.filter((i) => i.createdAt >= invCutoff);
      if (kept.length === 0) {
        this.invites.delete(para);
      } else if (kept.length !== list.length) {
        this.invites.set(para, kept);
      }
    }
  }

  heartbeat(body: Record<string, unknown> | null): SocialResponse {
    const now = this.nowFn();
    this.prune(now);

    if (!body) {
      return { status: 400, body: { ok: false, error: 'json inválido' } };
    }

    const pid = body.pid;
    if (body.bye) {
      if (pidOk(pid)) {
        const existing = this.presence.get(pid);
        const givenTok = cleanText(body.tok, 48);
        if (existing && (!givenTok || existing.tok === givenTok)) {
          this.presence.delete(pid);
        }
      }
      return { status: 200, body: { ok: true, bye: true, ts: now } };
    }

    if (!pidOk(pid)) {
      return { status: 400, body: { ok: false, error: 'pid inválido' } };
    }

    const existing = this.presence.get(pid);
    const givenTok = cleanText(body.tok, 48);
    let tok: string;
    if (existing) {
      tok = existing.tok;
    } else if (givenTok && /^[a-zA-Z0-9_-]{8,48}$/.test(givenTok)) {
      tok = givenTok;
    } else {
      tok = crypto.randomBytes(12).toString('hex');
    }

    const st = cleanState(body.st);
    const code = st === 'sala' ? cleanCode(body.code) : '';
    const mj: SocialMode = st === 'sala' ? cleanMode(body.mj) : 'normal';
    const vis: SocialVis = st === 'sala' ? cleanVis(body.vis) : 'pri';

    const entry: PresenceEntry = {
      pid,
      n: cleanText(body.n, 20) || 'Jugador',
      v: cleanText(body.v, 24),
      st,
      code,
      mj,
      vis,
      pais: cleanText(body.pais, 2).toUpperCase(),
      av: cleanText(body.av, 16),
      mc: cleanText(body.mc, 16),
      elo: cleanInt(body.elo),
      xp: cleanInt(body.xp),
      tok,
      updatedAt: now,
    };
    this.presence.set(pid, entry);

    return {
      status: 200,
      body: { ok: true, n: this.presence.size, tok: entry.tok, ts: now },
    };
  }

  getPresence(withList: boolean): SocialResponse {
    const now = this.nowFn();
    this.prune(now);

    if (!withList) {
      return { status: 200, body: { ok: true, n: this.presence.size, ts: now } };
    }

    const jugadores = Array.from(this.presence.values())
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, MAX_LIST_PLAYERS)
      .map((r) => ({
        pid: r.pid,
        n: r.n,
        st: r.st,
        code: r.st === 'sala' && r.vis === 'pub' ? r.code : '',
        mj: r.mj,
        vis: r.vis,
        pais: r.pais,
        av: r.av,
        mc: r.mc,
        elo: r.elo,
        xp: r.xp,
        hace: Math.max(0, Math.round((now - r.updatedAt) / 1000)),
      }));

    return {
      status: 200,
      body: { ok: true, n: this.presence.size, jugadores, ts: now },
    };
  }

  createInvite(body: Record<string, unknown> | null): SocialResponse {
    const now = this.nowFn();
    this.prune(now);

    if (!body) {
      return { status: 400, body: { ok: false, error: 'json inválido' } };
    }

    const de = body.de;
    const para = body.para;
    const code = cleanCode(body.code);

    if (!pidOk(de) || !pidOk(para)) {
      return { status: 400, body: { ok: false, error: 'pid inválido' } };
    }
    if (de === para) {
      return { status: 400, body: { ok: false, error: 'invitar a uno mismo' } };
    }
    if (!/^[A-Z0-9]{4,12}$/.test(code)) {
      return { status: 400, body: { ok: false, error: 'sin código de sala' } };
    }

    const sender = this.presence.get(de);
    const hasActiveServerRoom = Boolean(this.rooms && this.rooms.getRoom(code));
    const hasMatchingPresence = Boolean(sender && sender.st === 'sala' && sender.code === code);
    const mj = cleanMode(body.mj);

    if (!hasMatchingPresence && !hasActiveServerRoom) {
      if (sender) {
        // Tolerancia ante condición de carrera del latido o salas P2P (doblesIA / dobles4)
        sender.st = 'sala';
        sender.code = code;
        sender.mj = mj;
        sender.updatedAt = now;
      } else {
        return { status: 409, body: { ok: false, error: 'sala no activa' } };
      }
    }

    const existing = this.invites.get(para) || [];
    // Deduplicación: si el mismo remitente vuelve a invitar a la misma sala, refresca la invitación
    const filtered = existing.filter((i) => !(i.de === de && i.code === code));
    while (filtered.length >= MAX_INVITES_PER_PLAYER) {
      filtered.shift();
    }

    const entry: InviteEntry = {
      id: this.nextInviteId++,
      de,
      deN: cleanText(body.deN, 20) || (sender && sender.n) || 'Jugador',
      para,
      code,
      mj,
      createdAt: now,
    };
    filtered.push(entry);
    this.invites.set(para, filtered);

    return { status: 200, body: { ok: true, id: entry.id, ts: now } };
  }

  getInvites(pid: string): SocialResponse {
    const now = this.nowFn();
    this.prune(now);

    if (!pidOk(pid)) {
      return { status: 400, body: { ok: false, error: 'pid inválido' } };
    }

    const list = this.invites.get(pid) || [];
    const invitas = list
      .slice()
      .sort((a, b) => b.createdAt - a.createdAt || b.id - a.id)
      .slice(0, MAX_INVITES_PER_PLAYER)
      .map((i) => ({
        id: i.id,
        de: i.de,
        deN: i.deN,
        code: i.code,
        mj: i.mj,
        hace: Math.max(0, Math.round((now - i.createdAt) / 1000)),
      }));

    return { status: 200, body: { ok: true, invitas, ts: now } };
  }

  deleteInvites(pid: string, id?: number): SocialResponse {
    const now = this.nowFn();
    this.prune(now);

    if (!pidOk(pid)) {
      return { status: 400, body: { ok: false, error: 'pid inválido' } };
    }

    const list = this.invites.get(pid);
    if (!list || list.length === 0) {
      return { status: 200, body: { ok: true, borrados: 0 } };
    }

    if (id && id > 0) {
      const kept = list.filter((i) => i.id !== id);
      const removed = list.length - kept.length;
      if (kept.length === 0) this.invites.delete(pid);
      else this.invites.set(pid, kept);
      return { status: 200, body: { ok: true, borrados: removed } };
    }

    const removed = list.length;
    this.invites.delete(pid);
    return { status: 200, body: { ok: true, borrados: removed } };
  }
}
