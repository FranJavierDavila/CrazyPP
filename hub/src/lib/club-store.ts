import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { z } from "zod";
import { emitClubEvent } from "./club-realtime";
import {
  CLUB_INSIGNIA_IDS,
  CLUB_MAX_MEMBERS,
  resolveClubDivision,
  resolveClubInsigniaId,
  type ChatChannel,
  type ClientSource,
  type ClubActivityEvent,
  type ClubDetail,
  type ClubInvitation,
  type ClubJoinRequest,
  type ClubMember,
  type ClubMessage,
  type ClubNewsItem,
  type ClubNotification,
  type ClubRecord,
  type ClubRole,
  type ClubSummary,
  type ModerationReportRecord,
  type PresenceRecord,
  type PresenceStatus,
} from "./club-types";

const PRESENCE_TTL_MS = 45 * 1000; // 45s TTL estricto: jamás estados inventados
const CHAT_RATE_WINDOW_MS = 30 * 1000;
const CHAT_RATE_MAX = 10;

interface ClubDatabase {
  clubs: ClubRecord[];
  members: ClubMember[];
  joinRequests: ClubJoinRequest[];
  invitations: ClubInvitation[];
  messages: ClubMessage[];
  activity: ClubActivityEvent[];
  news: ClubNewsItem[];
  presence: PresenceRecord[];
  notifications: ClubNotification[];
  reports: ModerationReportRecord[];
}

export const CreateClubSchema = z.object({
  name: z.string().trim().min(3, "Nombre mínimo 3 caracteres").max(40),
  tag: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{2,5}$/, "Tag de 2 a 5 caracteres alfanuméricos"),
  motto: z.string().trim().max(90).default("Juego limpio y efecto real"),
  description: z.string().trim().max(400).default(""),
  crestIcon: z
    .enum([
      ...CLUB_INSIGNIA_IDS,
      "shield",
      "flame",
      "crown",
      "zap",
      "trophy",
      "star",
    ])
    .default("club1")
    .transform((v) => resolveClubInsigniaId(v)),
  primaryColor: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .default("#0e3b70"),
  accentColor: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .default("#ffd257"),
  hallTheme: z
    .enum([
      "club_classic",
      "arena",
      "dojo",
      "neon",
      "observatory",
      "cabana",
      "skyline",
    ])
    .default("club_classic"),
  visibility: z.enum(["public", "private", "closed"]).default("public"),
  language: z.string().trim().toLowerCase().max(24).default(""),
  minLevel: z.coerce.number().int().min(0).max(200).default(0),
});

export const UpdateClubSchema = CreateClubSchema.partial();

export function roleRank(role: ClubRole): number {
  if (role === "owner" || role === "captain") return 3;
  if (role === "recruiter") return 2;
  return 1;
}

export function isCaptainRole(role: ClubRole): boolean {
  return role === "owner" || role === "captain";
}

function normalizeClub(club: ClubRecord): ClubRecord {
  return {
    ...club,
    crestIcon: resolveClubInsigniaId(club.crestIcon),
    hallTheme: club.hallTheme ?? "club_classic",
    visibility: club.visibility ?? "public",
    language: (club.language ?? "").trim().toLowerCase(),
    minLevel: Math.max(0, Math.min(200, Math.round(Number(club.minLevel ?? 0)))),
    division: resolveClubDivision(club.division),
    maxMembers: club.maxMembers && club.maxMembers > 0 ? club.maxMembers : CLUB_MAX_MEMBERS,
    seasonPoints: Number(club.seasonPoints ?? 0),
    primaryColor: club.primaryColor || "#0e3b70",
    accentColor: club.accentColor || "#ffd257",
  };
}

export const CreateInvitationSchema = z.object({
  maxUses: z.number().int().min(1).max(100).default(10),
  expiresHours: z.number().int().min(1).max(720).default(72),
  requiresApproval: z.boolean().default(false),
});

export const PostMessageSchema = z.object({
  text: z.string().trim().min(1, "Mensaje vacío").max(500, "Máximo 500 caracteres"),
  channel: z.enum(["general", "announcements"]).default("general"),
  clientSource: z.enum(["web", "vr"]).default("web"),
});

export const PostNewsSchema = z.object({
  kind: z.enum(["news", "challenge", "event"]).default("news"),
  title: z.string().trim().min(3).max(80),
  body: z.string().trim().min(3).max(400),
});

export class ClubError extends Error {
  public readonly statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = "ClubError";
    this.statusCode = statusCode;
  }
}

export interface ActorIdentity {
  accountId: string;
  handle: string;
  displayName: string;
  level?: number;
}

function slugify(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 36);
}

function generateInviteCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.randomBytes(6);
  let part = "";
  for (let i = 0; i < 6; i++) {
    part += alphabet[bytes[i] % alphabet.length];
  }
  return `CLB-${part}`;
}

const chatRateBuckets = new Map<string, number[]>();

function checkChatRateLimit(accountId: string, now = Date.now()): boolean {
  const prev = chatRateBuckets.get(accountId) ?? [];
  const fresh = prev.filter((ts) => now - ts < CHAT_RATE_WINDOW_MS);
  if (fresh.length >= CHAT_RATE_MAX) {
    chatRateBuckets.set(accountId, fresh);
    return false;
  }
  fresh.push(now);
  chatRateBuckets.set(accountId, fresh);
  return true;
}

export class ClubStore {
  private readonly filePath: string;

  constructor(filePath?: string) {
    this.filePath = filePath ?? path.join(process.cwd(), "data", "hub-clubs.json");
  }

  private emptyDb(): ClubDatabase {
    return {
      clubs: [],
      members: [],
      joinRequests: [],
      invitations: [],
      messages: [],
      activity: [],
      news: [],
      presence: [],
      notifications: [],
      reports: [],
    };
  }

  private readDb(): ClubDatabase {
    if (!fs.existsSync(this.filePath)) return this.emptyDb();
    try {
      const parsed = JSON.parse(fs.readFileSync(this.filePath, "utf8")) as Partial<ClubDatabase>;
      const merged = { ...this.emptyDb(), ...parsed };
      merged.clubs = (merged.clubs ?? []).map((c) => normalizeClub(c));
      return merged;
    } catch {
      return this.emptyDb();
    }
  }

  private writeDb(db: ClubDatabase): void {
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    const tmp = `${this.filePath}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(db, null, 2), "utf8");
    fs.renameSync(tmp, this.filePath);
  }

  private pushActivity(
    db: ClubDatabase,
    clubId: string,
    type: ClubActivityEvent["type"],
    actorHandle: string,
    summary: string
  ): ClubActivityEvent {
    const ev: ClubActivityEvent = {
      id: crypto.randomUUID(),
      clubId,
      type,
      actorHandle,
      summary,
      createdAt: new Date().toISOString(),
    };
    db.activity.unshift(ev);
    if (db.activity.length > 400) db.activity = db.activity.slice(0, 400);
    return ev;
  }

  private pushNotification(
    db: ClubDatabase,
    accountId: string,
    type: ClubNotification["type"],
    title: string,
    body: string,
    href?: string
  ): void {
    db.notifications.unshift({
      id: crypto.randomUUID(),
      accountId,
      type,
      title,
      body,
      href,
      createdAt: new Date().toISOString(),
    });
    if (db.notifications.length > 600) {
      db.notifications = db.notifications.slice(0, 600);
    }
  }

  private activePresenceForClub(db: ClubDatabase, clubId: string, nowMs = Date.now()): PresenceRecord[] {
    const memberIds = new Set(
      db.members.filter((m) => m.clubId === clubId).map((m) => m.accountId)
    );
    return db.presence.filter(
      (p) =>
        memberIds.has(p.accountId) &&
        nowMs - new Date(p.lastSeenAt).getTime() <= PRESENCE_TTL_MS
    );
  }

  private requireClubBySlug(db: ClubDatabase, slug: string): ClubRecord {
    const club = db.clubs.find((c) => c.slug === slug.trim().toLowerCase());
    if (!club) throw new ClubError("Club no encontrado.", 404);
    return club;
  }

  private getMember(db: ClubDatabase, clubId: string, accountId: string): ClubMember | undefined {
    return db.members.find((m) => m.clubId === clubId && m.accountId === accountId);
  }

  private assertRole(
    db: ClubDatabase,
    clubId: string,
    accountId: string,
    allowed: ClubRole[]
  ): ClubMember {
    const member = this.getMember(db, clubId, accountId);
    if (!member) {
      throw new ClubError("No perteneces a este club.", 403);
    }
    if (!allowed.includes(member.role)) {
      throw new ClubError("No tienes permisos suficientes en este club.", 403);
    }
    return member;
  }

  // ==================== CLUBES ====================

  private computeRankings(
    db: ClubDatabase,
    seasonPointsByClubId?: Map<string, number>
  ): {
    rankingMap: Map<string, number>;
    pointsMap: Map<string, number>;
  } {
    const scored = db.clubs.map((club) => {
      const memberCount = db.members.filter((m) => m.clubId === club.id).length;
      const effectivePoints =
        seasonPointsByClubId?.get(club.id) ?? Number(club.seasonPoints ?? 0);
      return {
        clubId: club.id,
        division: resolveClubDivision(club.division),
        effectivePoints,
        memberCount,
        createdAt: club.createdAt,
      };
    });

    scored.sort((a, b) => {
      if (a.division !== b.division) return a.division - b.division;
      if (a.effectivePoints !== b.effectivePoints) {
        return b.effectivePoints - a.effectivePoints;
      }
      if (a.memberCount !== b.memberCount) return b.memberCount - a.memberCount;
      return a.createdAt.localeCompare(b.createdAt);
    });

    const rankingMap = new Map<string, number>();
    const pointsMap = new Map<string, number>();
    scored.forEach((entry, idx) => {
      rankingMap.set(entry.clubId, idx + 1);
      pointsMap.set(entry.clubId, entry.effectivePoints);
    });
    return { rankingMap, pointsMap };
  }

  public createClub(
    actor: ActorIdentity,
    rawInput: z.input<typeof CreateClubSchema>
  ): ClubRecord {
    const input = CreateClubSchema.parse(rawInput);
    const db = this.readDb();
    let slug = slugify(input.name);
    if (!slug) slug = `club-${crypto.randomBytes(3).toString("hex")}`;
    if (db.clubs.some((c) => c.slug === slug)) {
      slug = `${slug}-${crypto.randomBytes(2).toString("hex")}`;
    }

    const now = new Date().toISOString();
    const club: ClubRecord = {
      id: crypto.randomUUID(),
      slug,
      name: input.name,
      tag: input.tag,
      motto: input.motto,
      description: input.description,
      crestIcon: input.crestIcon,
      primaryColor: input.primaryColor,
      accentColor: input.accentColor,
      hallTheme: input.hallTheme,
      visibility: input.visibility,
      language: input.language,
      minLevel: input.minLevel,
      division: 5,
      maxMembers: CLUB_MAX_MEMBERS,
      seasonPoints: 0,
      ownerAccountId: actor.accountId,
      createdAt: now,
      updatedAt: now,
    };

    const founderMember: ClubMember = {
      id: crypto.randomUUID(),
      clubId: club.id,
      accountId: actor.accountId,
      handle: actor.handle,
      displayName: actor.displayName,
      role: "captain",
      joinedAt: now,
    };

    db.clubs.unshift(club);
    db.members.unshift(founderMember);
    this.pushActivity(
      db,
      club.id,
      "club_created",
      actor.handle,
      `@${actor.handle} fundó el club ${club.name} [${club.tag}]`
    );
    this.writeDb(db);
    return club;
  }

  public listClubs(
    viewerAccountId?: string,
    query?: string,
    seasonPointsByClubId?: Map<string, number>
  ): {
    myClubs: ClubSummary[];
    discoverClubs: ClubSummary[];
  } {
    const db = this.readDb();
    const q = (query ?? "").trim().toLowerCase();
    const nowMs = Date.now();
    const { rankingMap, pointsMap } = this.computeRankings(db, seasonPointsByClubId);

    const toSummary = (club: ClubRecord): ClubSummary => {
      const members = db.members.filter((m) => m.clubId === club.id);
      const viewer = viewerAccountId
        ? members.find((m) => m.accountId === viewerAccountId)
        : undefined;
      return {
        ...club,
        memberCount: members.length,
        maxMembers: club.maxMembers || CLUB_MAX_MEMBERS,
        onlineCount: this.activePresenceForClub(db, club.id, nowMs).length,
        division: resolveClubDivision(club.division),
        ranking: rankingMap.get(club.id) ?? 1,
        seasonPoints: pointsMap.get(club.id) ?? 0,
        viewerRole: viewer?.role,
      };
    };

    const matchesQuery = (c: ClubRecord) =>
      !q ||
      c.name.toLowerCase().includes(q) ||
      c.tag.toLowerCase().includes(q) ||
      c.motto.toLowerCase().includes(q) ||
      (c.language ?? "").toLowerCase().includes(q);

    const byRanking = (a: ClubSummary, b: ClubSummary) => a.ranking - b.ranking;

    const myClubs = viewerAccountId
      ? db.clubs
          .filter(
            (c) =>
              db.members.some((m) => m.clubId === c.id && m.accountId === viewerAccountId) &&
              matchesQuery(c)
          )
          .map(toSummary)
          .sort(byRanking)
      : [];

    const discoverClubs = db.clubs
      .filter((c) => c.visibility === "public" && matchesQuery(c))
      .map(toSummary)
      .sort(byRanking);

    return { myClubs, discoverClubs };
  }

  public getClubDetail(slug: string, viewerAccountId?: string, inviteCode?: string): ClubDetail {
    const db = this.readDb();
    const club = this.requireClubBySlug(db, slug);
    const member = viewerAccountId
      ? this.getMember(db, club.id, viewerAccountId)
      : undefined;

    // Comprobar acceso a clubes privados/cerrados
    if (!member && club.visibility !== "public") {
      const validInvite =
        inviteCode &&
        db.invitations.some(
          (inv) =>
            inv.clubId === club.id &&
            inv.code === inviteCode.trim().toUpperCase() &&
            !inv.revokedAt &&
            inv.uses < inv.maxUses &&
            new Date(inv.expiresAt).getTime() > Date.now()
        );
      if (!validInvite) {
        throw new ClubError(
          "Este club es privado o restringido. Necesitas ser miembro o disponer de una invitación válida.",
          403
        );
      }
    }

    const canManageInvites = Boolean(
      member && (isCaptainRole(member.role) || member.role === "recruiter")
    );
    const { rankingMap } = this.computeRankings(db);

    return {
      club,
      ranking: rankingMap.get(club.id) ?? 1,
      viewerRole: member?.role,
      members: db.members.filter((m) => m.clubId === club.id),
      presence: this.activePresenceForClub(db, club.id),
      activity: db.activity.filter((a) => a.clubId === club.id).slice(0, 25),
      news: db.news.filter((n) => n.clubId === club.id).slice(0, 15),
      pendingRequests: canManageInvites
        ? db.joinRequests.filter((r) => r.clubId === club.id && r.status === "pending")
        : [],
      invitations: canManageInvites
        ? db.invitations.filter((i) => i.clubId === club.id && !i.revokedAt)
        : [],
    };
  }

  public updateClub(
    slug: string,
    actorAccountId: string,
    rawPatch: z.input<typeof UpdateClubSchema>
  ): ClubRecord {
    const patch = UpdateClubSchema.parse(rawPatch);
    const db = this.readDb();
    const club = this.requireClubBySlug(db, slug);
    this.assertRole(db, club.id, actorAccountId, ["owner", "captain"]);

    Object.assign(club, patch, { updatedAt: new Date().toISOString() });
    this.writeDb(db);
    return club;
  }

  // ==================== INGRESO, INVITACIONES Y ROLES ====================

  public joinClub(
    slugOrInvite: { slug?: string; inviteCode?: string; message?: string },
    actor: ActorIdentity
  ): { joined: boolean; pendingApproval: boolean; clubSlug: string } {
    const db = this.readDb();
    let club: ClubRecord | undefined;
    let invitation: ClubInvitation | undefined;

    if (slugOrInvite.inviteCode) {
      const code = slugOrInvite.inviteCode.trim().toUpperCase();
      invitation = db.invitations.find((i) => i.code === code);
      if (!invitation) throw new ClubError("Código de invitación no encontrado.", 404);
      if (invitation.revokedAt) throw new ClubError("Esta invitación fue revocada.", 410);
      if (new Date(invitation.expiresAt).getTime() <= Date.now()) {
        throw new ClubError("Esta invitación ha caducado.", 410);
      }
      if (invitation.uses >= invitation.maxUses) {
        throw new ClubError("Esta invitación alcanzó su límite de usos.", 410);
      }
      club = db.clubs.find((c) => c.id === invitation!.clubId);
      if (!club) throw new ClubError("Club asociado no encontrado.", 404);
    } else if (slugOrInvite.slug) {
      club = this.requireClubBySlug(db, slugOrInvite.slug);
    } else {
      throw new ClubError("Debes indicar un club o un código de invitación.", 400);
    }

    if (this.getMember(db, club.id, actor.accountId)) {
      return { joined: true, pendingApproval: false, clubSlug: club.slug };
    }

    const currentMembers = db.members.filter((m) => m.clubId === club!.id);
    const maxCap = club.maxMembers || CLUB_MAX_MEMBERS;
    if (currentMembers.length >= maxCap) {
      throw new ClubError(
        `Este club ya ha alcanzado el límite máximo de ${maxCap} miembros.`,
        409
      );
    }

    const actorLevel = Number.isFinite(actor.level) ? Number(actor.level) : 1;
    if (club.minLevel > 0 && actorLevel < club.minLevel) {
      throw new ClubError(
        `Este club requiere al menos Nivel ${club.minLevel} para unirse (tu nivel actual es ${actorLevel}).`,
        403
      );
    }

    if (!invitation && club.visibility === "closed") {
      throw new ClubError(
        "Este club está cerrado y solo admite nuevas incorporaciones mediante invitación.",
        403
      );
    }

    const needsApproval = invitation
      ? invitation.requiresApproval
      : club.visibility === "private";

    if (needsApproval) {
      const existing = db.joinRequests.find(
        (r) => r.clubId === club!.id && r.accountId === actor.accountId && r.status === "pending"
      );
      if (!existing) {
        db.joinRequests.unshift({
          id: crypto.randomUUID(),
          clubId: club.id,
          accountId: actor.accountId,
          handle: actor.handle,
          displayName: actor.displayName,
          message: slugOrInvite.message?.trim().slice(0, 200),
          status: "pending",
          createdAt: new Date().toISOString(),
        });
        // Notificar a propietario y capitanes
        const leaders = db.members.filter(
          (m) =>
            m.clubId === club!.id &&
            (m.role === "owner" || m.role === "captain" || m.role === "recruiter")
        );
        for (const leader of leaders) {
          this.pushNotification(
            db,
            leader.accountId,
            "join_request",
            `Solicitud en ${club.name}`,
            `@${actor.handle} ha solicitado unirse al club.`,
            `/clubs/${club.slug}`
          );
        }
        this.writeDb(db);
      }
      return { joined: false, pendingApproval: true, clubSlug: club.slug };
    }

    // Incorporación directa
    const now = new Date().toISOString();
    db.members.push({
      id: crypto.randomUUID(),
      clubId: club.id,
      accountId: actor.accountId,
      handle: actor.handle,
      displayName: actor.displayName,
      role: "member",
      joinedAt: now,
    });
    if (invitation) {
      invitation.uses += 1;
    }
    const ev = this.pushActivity(
      db,
      club.id,
      invitation ? "invitation_used" : "member_joined",
      actor.handle,
      `@${actor.handle} se ha unido al club`
    );
    this.pushNotification(
      db,
      club.ownerAccountId,
      "new_member",
      `Nuevo miembro en ${club.name}`,
      `@${actor.handle} se ha unido a tu club.`,
      `/clubs/${club.slug}`
    );
    this.writeDb(db);
    emitClubEvent({ type: "activity", clubId: club.id, payload: ev });

    return { joined: true, pendingApproval: false, clubSlug: club.slug };
  }

  public createInvitation(
    slug: string,
    actorAccountId: string,
    rawInput: z.infer<typeof CreateInvitationSchema>
  ): ClubInvitation {
    const input = CreateInvitationSchema.parse(rawInput);
    const db = this.readDb();
    const club = this.requireClubBySlug(db, slug);
    this.assertRole(db, club.id, actorAccountId, ["owner", "captain", "recruiter"]);

    const now = Date.now();
    const inv: ClubInvitation = {
      id: crypto.randomUUID(),
      clubId: club.id,
      code: generateInviteCode(),
      createdByAccountId: actorAccountId,
      maxUses: input.maxUses,
      uses: 0,
      expiresAt: new Date(now + input.expiresHours * 3600 * 1000).toISOString(),
      requiresApproval: input.requiresApproval,
      createdAt: new Date(now).toISOString(),
    };
    db.invitations.unshift(inv);
    this.writeDb(db);
    return inv;
  }

  public revokeInvitation(slug: string, actorAccountId: string, invitationId: string): void {
    const db = this.readDb();
    const club = this.requireClubBySlug(db, slug);
    this.assertRole(db, club.id, actorAccountId, ["owner", "captain", "recruiter"]);
    const inv = db.invitations.find((i) => i.id === invitationId && i.clubId === club.id);
    if (!inv) throw new ClubError("Invitación no encontrada.", 404);
    inv.revokedAt = new Date().toISOString();
    this.writeDb(db);
  }

  public reviewJoinRequest(
    slug: string,
    actorAccountId: string,
    requestId: string,
    approve: boolean
  ): void {
    const db = this.readDb();
    const club = this.requireClubBySlug(db, slug);
    this.assertRole(db, club.id, actorAccountId, ["owner", "captain", "recruiter"]);

    const req = db.joinRequests.find(
      (r) => r.id === requestId && r.clubId === club.id && r.status === "pending"
    );
    if (!req) throw new ClubError("Solicitud no encontrada.", 404);

    req.status = approve ? "approved" : "rejected";
    req.reviewedBy = actorAccountId;

    if (approve && !this.getMember(db, club.id, req.accountId)) {
      const currentMembers = db.members.filter((m) => m.clubId === club.id);
      const maxCap = club.maxMembers || CLUB_MAX_MEMBERS;
      if (currentMembers.length >= maxCap) {
        throw new ClubError(
          `Este club ya ha alcanzado el límite máximo de ${maxCap} miembros.`,
          409
        );
      }
      db.members.push({
        id: crypto.randomUUID(),
        clubId: club.id,
        accountId: req.accountId,
        handle: req.handle,
        displayName: req.displayName,
        role: "member",
        joinedAt: new Date().toISOString(),
      });
      const ev = this.pushActivity(
        db,
        club.id,
        "member_joined",
        req.handle,
        `@${req.handle} fue aceptado en el club`
      );
      this.pushNotification(
        db,
        req.accountId,
        "join_approved",
        `¡Bienvenido a ${club.name}!`,
        `Tu solicitud de acceso ha sido aprobada.`,
        `/clubs/${club.slug}`
      );
      emitClubEvent({ type: "activity", clubId: club.id, payload: ev });
    }
    this.writeDb(db);
  }

  public updateMemberRole(
    slug: string,
    actorAccountId: string,
    targetAccountId: string,
    newRole: Exclude<ClubRole, "owner">
  ): ClubMember {
    const db = this.readDb();
    const club = this.requireClubBySlug(db, slug);
    const actor = this.assertRole(db, club.id, actorAccountId, ["owner", "captain"]);

    const target = this.getMember(db, club.id, targetAccountId);
    if (!target) throw new ClubError("Miembro no encontrado.", 404);
    if (target.role === "owner") {
      throw new ClubError("No se puede cambiar el rol del fundador del club.", 403);
    }
    if (actor.role !== "owner" && roleRank(target.role) >= roleRank(actor.role)) {
      throw new ClubError("No puedes modificar el rango de otro Capitán.", 403);
    }

    target.role = newRole;
    this.pushActivity(
      db,
      club.id,
      "role_changed",
      target.handle,
      `@${target.handle} ahora tiene el rol ${newRole === "captain" ? "Capitán" : newRole}`
    );
    this.writeDb(db);
    return target;
  }

  public transferOwnership(
    slug: string,
    actorAccountId: string,
    targetAccountId: string
  ): void {
    const db = this.readDb();
    const club = this.requireClubBySlug(db, slug);
    const currentOwner = this.assertRole(db, club.id, actorAccountId, ["owner", "captain"]);
    const target = this.getMember(db, club.id, targetAccountId);
    if (!target) throw new ClubError("Miembro destino no encontrado.", 404);

    currentOwner.role = "captain";
    target.role = "owner";
    club.ownerAccountId = target.accountId;
    club.updatedAt = new Date().toISOString();
    this.pushActivity(
      db,
      club.id,
      "role_changed",
      target.handle,
      `@${target.handle} es el nuevo Capitán fundador del club`
    );
    this.writeDb(db);
  }

  public muteMember(
    slug: string,
    actorAccountId: string,
    targetAccountId: string,
    minutes: number
  ): void {
    const db = this.readDb();
    const club = this.requireClubBySlug(db, slug);
    const actor = this.assertRole(db, club.id, actorAccountId, ["owner", "captain"]);

    const target = this.getMember(db, club.id, targetAccountId);
    if (!target) throw new ClubError("Miembro no encontrado.", 404);
    if (roleRank(target.role) >= roleRank(actor.role)) {
      throw new ClubError("No puedes silenciar a un miembro de tu mismo rango o superior.", 403);
    }
    target.mutedUntil =
      minutes > 0 ? new Date(Date.now() + minutes * 60 * 1000).toISOString() : undefined;
    this.pushNotification(
      db,
      target.accountId,
      "moderation",
      `Moderación en ${club.name}`,
      minutes > 0
        ? `Has sido silenciado en el chat del club durante ${minutes} minutos.`
        : `Se ha levantado tu silencio en el chat del club.`
    );
    this.writeDb(db);
  }

  public kickMember(slug: string, actorAccountId: string, targetAccountId: string): void {
    const db = this.readDb();
    const club = this.requireClubBySlug(db, slug);
    const actor = this.assertRole(db, club.id, actorAccountId, ["owner", "captain"]);

    const target = this.getMember(db, club.id, targetAccountId);
    if (!target) throw new ClubError("Miembro no encontrado.", 404);
    if (roleRank(target.role) >= roleRank(actor.role)) {
      throw new ClubError("Solo puedes expulsar a jugadores de menor rango.", 403);
    }
    db.members = db.members.filter(
      (m) => !(m.clubId === club.id && m.accountId === targetAccountId)
    );
    this.writeDb(db);
  }

  public leaveClub(slug: string, actorAccountId: string): void {
    const db = this.readDb();
    const club = this.requireClubBySlug(db, slug);
    const member = this.getMember(db, club.id, actorAccountId);
    if (!member) return;

    const clubMembers = db.members.filter((m) => m.clubId === club.id);
    if (isCaptainRole(member.role) && clubMembers.length > 1) {
      const otherCaptains = clubMembers.filter(
        (m) => m.accountId !== actorAccountId && isCaptainRole(m.role)
      );
      if (otherCaptains.length === 0) {
        throw new ClubError(
          "Asciende a otro miembro a Capitán antes de abandonar el club.",
          400
        );
      }
      if (club.ownerAccountId === actorAccountId) {
        club.ownerAccountId = otherCaptains[0].accountId;
      }
    }

    db.members = db.members.filter(
      (m) => !(m.clubId === club.id && m.accountId === actorAccountId)
    );
    if (clubMembers.length <= 1) {
      db.clubs = db.clubs.filter((c) => c.id !== club.id);
    }
    this.writeDb(db);
  }

  // ==================== CHAT COMPARTIDO VR/WEB + MODERACIÓN ====================

  public listMessages(
    slug: string,
    viewerAccountId: string,
    opts: { channel?: ChatChannel; since?: string; blockedHandles?: string[] } = {}
  ): ClubMessage[] {
    const db = this.readDb();
    const club = this.requireClubBySlug(db, slug);
    this.assertRole(db, club.id, viewerAccountId, [
      "owner",
      "captain",
      "recruiter",
      "member",
    ]);

    const blocked = new Set((opts.blockedHandles ?? []).map((h) => h.toLowerCase()));
    const channel = opts.channel ?? "general";

    return db.messages
      .filter((m) => {
        if (m.clubId !== club.id || m.channel !== channel) return false;
        if (blocked.has(m.authorHandle.toLowerCase())) return false;
        if (opts.since && m.createdAt <= opts.since) return false;
        return true;
      })
      .slice(-80)
      .map((m) => (m.deletedAt ? { ...m, text: "[Mensaje eliminado por moderación]" } : m));
  }

  public postMessage(
    slug: string,
    actor: ActorIdentity,
    rawInput: z.infer<typeof PostMessageSchema>
  ): ClubMessage {
    const input = PostMessageSchema.parse(rawInput);
    const db = this.readDb();
    const club = this.requireClubBySlug(db, slug);
    const member = this.assertRole(db, club.id, actor.accountId, [
      "owner",
      "captain",
      "recruiter",
      "member",
    ]);

    if (member.mutedUntil && new Date(member.mutedUntil).getTime() > Date.now()) {
      throw new ClubError("Estás silenciado temporalmente en el chat de este club.", 403);
    }

    if (
      input.channel === "announcements" &&
      member.role !== "owner" &&
      member.role !== "captain"
    ) {
      throw new ClubError("Solo Propietario o Capitán pueden publicar en Anuncios.", 403);
    }

    if (!checkChatRateLimit(actor.accountId)) {
      throw new ClubError("Estás enviando mensajes demasiado rápido. Espera unos segundos.", 429);
    }

    const msg: ClubMessage = {
      id: crypto.randomUUID(),
      clubId: club.id,
      channel: input.channel,
      authorAccountId: actor.accountId,
      authorHandle: actor.handle,
      authorDisplayName: actor.displayName,
      authorRole: member.role,
      clientSource: input.clientSource as ClientSource,
      text: input.text,
      createdAt: new Date().toISOString(),
    };

    db.messages.push(msg);
    if (db.messages.length > 1500) {
      db.messages = db.messages.slice(-1500);
    }
    this.writeDb(db);
    emitClubEvent({ type: "message", clubId: club.id, payload: msg });
    return msg;
  }

  public deleteMessage(slug: string, actorAccountId: string, messageId: string): void {
    const db = this.readDb();
    const club = this.requireClubBySlug(db, slug);
    const member = this.assertRole(db, club.id, actorAccountId, [
      "owner",
      "captain",
      "recruiter",
      "member",
    ]);

    const msg = db.messages.find((m) => m.id === messageId && m.clubId === club.id);
    if (!msg) throw new ClubError("Mensaje no encontrado.", 404);

    const canDelete =
      msg.authorAccountId === actorAccountId ||
      member.role === "owner" ||
      member.role === "captain";
    if (!canDelete) {
      throw new ClubError("No tienes permiso para eliminar este mensaje.", 403);
    }

    msg.deletedAt = new Date().toISOString();
    msg.deletedBy = actorAccountId;
    this.writeDb(db);
    emitClubEvent({
      type: "message_deleted",
      clubId: club.id,
      payload: { messageId: msg.id },
    });
  }

  public reportMessage(
    slug: string,
    actor: ActorIdentity,
    messageId: string,
    reason: string
  ): ModerationReportRecord {
    const db = this.readDb();
    const club = this.requireClubBySlug(db, slug);
    this.assertRole(db, club.id, actor.accountId, [
      "owner",
      "captain",
      "recruiter",
      "member",
    ]);

    const msg = db.messages.find((m) => m.id === messageId && m.clubId === club.id);
    if (!msg) throw new ClubError("Mensaje no encontrado.", 404);

    const report: ModerationReportRecord = {
      id: crypto.randomUUID(),
      clubId: club.id,
      clubName: club.name,
      messageId: msg.id,
      messageExcerpt: msg.text.slice(0, 140),
      reporterAccountId: actor.accountId,
      reporterHandle: actor.handle,
      reason: reason.trim().slice(0, 200) || "Contenido inapropiado",
      status: "open",
      createdAt: new Date().toISOString(),
    };
    db.reports.unshift(report);
    this.writeDb(db);
    return report;
  }

  // ==================== NOTICIAS / RETOS ====================

  public postNews(
    slug: string,
    actor: ActorIdentity,
    rawInput: z.infer<typeof PostNewsSchema>
  ): ClubNewsItem {
    const input = PostNewsSchema.parse(rawInput);
    const db = this.readDb();
    const club = this.requireClubBySlug(db, slug);
    this.assertRole(db, club.id, actor.accountId, ["owner", "captain"]);

    const item: ClubNewsItem = {
      id: crypto.randomUUID(),
      clubId: club.id,
      kind: input.kind,
      title: input.title,
      body: input.body,
      authorHandle: actor.handle,
      createdAt: new Date().toISOString(),
    };
    db.news.unshift(item);
    const ev = this.pushActivity(
      db,
      club.id,
      input.kind === "challenge" ? "challenge_created" : "news_posted",
      actor.handle,
      `@${actor.handle} publicó: ${item.title}`
    );

    const others = db.members.filter(
      (m) => m.clubId === club.id && m.accountId !== actor.accountId
    );
    for (const m of others) {
      this.pushNotification(
        db,
        m.accountId,
        "club_news",
        `${club.name}: ${item.title}`,
        item.body.slice(0, 100),
        `/clubs/${club.slug}`
      );
    }

    this.writeDb(db);
    emitClubEvent({ type: "activity", clubId: club.id, payload: ev });
    return item;
  }

  // ==================== PRESENCIA REAL & NOTIFICACIONES ====================

  public heartbeatPresence(
    actor: ActorIdentity,
    status: PresenceStatus,
    clubId?: string,
    nowMs = Date.now()
  ): PresenceRecord {
    const db = this.readDb();
    const nowIso = new Date(nowMs).toISOString();
    const rec: PresenceRecord = {
      accountId: actor.accountId,
      handle: actor.handle,
      displayName: actor.displayName,
      status,
      clubId,
      lastSeenAt: nowIso,
    };

    const idx = db.presence.findIndex((p) => p.accountId === actor.accountId);
    if (idx === -1) db.presence.push(rec);
    else db.presence[idx] = rec;

    // Purgar caducados > 5 min para mantener archivo limpio
    db.presence = db.presence.filter(
      (p) => nowMs - new Date(p.lastSeenAt).getTime() <= 5 * 60 * 1000
    );
    this.writeDb(db);

    if (clubId) {
      emitClubEvent({
        type: "presence",
        clubId,
        payload: this.activePresenceForClub(db, clubId, nowMs),
      });
    }
    return rec;
  }

  public getActivePresenceForClub(slug: string, nowMs = Date.now()): PresenceRecord[] {
    const db = this.readDb();
    const club = this.requireClubBySlug(db, slug);
    return this.activePresenceForClub(db, club.id, nowMs);
  }

  public listNotifications(accountId: string): {
    unreadCount: number;
    items: ClubNotification[];
  } {
    const db = this.readDb();
    const items = db.notifications
      .filter((n) => n.accountId === accountId)
      .slice(0, 30);
    return {
      unreadCount: items.filter((n) => !n.readAt).length,
      items,
    };
  }

  public markNotificationsRead(accountId: string, ids?: string[]): void {
    const db = this.readDb();
    const now = new Date().toISOString();
    const idSet = ids ? new Set(ids) : null;
    for (const n of db.notifications) {
      if (n.accountId === accountId && !n.readAt) {
        if (!idSet || idSet.has(n.id)) {
          n.readAt = now;
        }
      }
    }
    this.writeDb(db);
  }

  // ==================== ADMIN CLUBES Y REPORTES ====================

  public adminListClubsAndReports(): {
    summary: { clubs: number; memberships: number; openReports: number };
    clubs: Array<ClubRecord & { memberCount: number }>;
    reports: ModerationReportRecord[];
  } {
    const db = this.readDb();
    return {
      summary: {
        clubs: db.clubs.length,
        memberships: db.members.length,
        openReports: db.reports.filter((r) => r.status === "open").length,
      },
      clubs: db.clubs.map((c) => ({
        ...c,
        memberCount: db.members.filter((m) => m.clubId === c.id).length,
      })),
      reports: db.reports.slice(0, 60),
    };
  }

  public adminResolveReport(
    reportId: string,
    status: "resolved" | "dismissed"
  ): ModerationReportRecord {
    const db = this.readDb();
    const rep = db.reports.find((r) => r.id === reportId);
    if (!rep) throw new ClubError("Reporte no encontrado.", 404);
    rep.status = status;
    this.writeDb(db);
    return rep;
  }
}

export const defaultClubStore = new ClubStore();
