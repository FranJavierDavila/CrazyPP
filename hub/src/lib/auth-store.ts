import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { z } from "zod";
import {
  createInitialSyncedProgress,
  reconcileSyncPayload,
  type ReconcileResult,
  type SyncedProgressState,
  type SyncPushPayload,
} from "./sync-engine";

import {
  AVAILABLE_AVATARS,
  type PlayerProfile,
  type PrivacySettings,
} from "../config/avatars";

export { AVAILABLE_AVATARS, type PlayerProfile, type PrivacySettings };

export const SESSION_COOKIE_NAME = "cpp_hub_session";
const SESSION_TTL_MS = 14 * 24 * 60 * 60 * 1000; // 14 días
const RESET_TTL_MS = 30 * 60 * 1000; // 30 minutos
const QR_TTL_MS = 5 * 60 * 1000; // 5 minutos

export interface UserAccount {
  id: string;
  email: string;
  passwordSalt: string;
  passwordHash: string;
  role: "user" | "moderator" | "admin";
  status: "active" | "suspended" | "deleted";
  gdprConsentAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuthSession {
  id: string;
  accountId: string;
  tokenHash: string;
  userAgent: string;
  createdAt: string;
  expiresAt: string;
  revokedAt?: string;
}

export interface PasswordResetToken {
  id: string;
  accountId: string;
  tokenHash: string;
  expiresAt: string;
  usedAt?: string;
  createdAt: string;
}

export interface DeviceRecord {
  id: string;
  deviceFingerprint: string;
  kind: "quest3" | "quest2" | "desktop" | "mobile" | "unknown";
  label: string;
  createdAt: string;
  lastSeenAt: string;
}

export interface LocalPlayerProfileRecord {
  id: string;
  deviceId: string;
  localSlotId: string; // 'pp1'..'pp5'
  legacyPid: string;
  displayName: string;
  createdAt: string;
  updatedAt: string;
}

export interface AccountProfileLink {
  id: string;
  accountId: string;
  localProfileId: string;
  deviceId: string;
  localSlotId: string;
  deviceLabel: string;
  localDisplayName: string;
  syncTokenHash: string;
  status: "active" | "revoked";
  linkedAt: string;
  revokedAt?: string;
  lastSyncAt?: string;
}

export interface QrSnapshotSummary {
  monedas: number;
  xp: number;
  elo: number;
  won: number;
  lost: number;
  bestStreak?: number;
  bestRally?: number;
  compras?: string[];
  poderes?: string[];
  paddleSkinsUnlocked?: string[];
}

export interface QrLinkChallenge {
  id: string;
  code: string; // ej. CPP-7X4K
  deviceFingerprint: string;
  deviceKind: DeviceRecord["kind"];
  deviceLabel: string;
  localSlotId: string;
  legacyPid: string;
  displayName: string;
  snapshotSummary: QrSnapshotSummary;
  status: "pending" | "confirmed" | "expired" | "cancelled";
  expiresAt: string;
  createdAt: string;
  confirmedByAccountId?: string;
  confirmedAt?: string;
  linkId?: string;
  // Token entregado UNA SOLA VEZ al visor cuando consulta /status tras confirmación
  pendingOneTimeSyncToken?: string;
}

export interface AuditLogEntry {
  id: string;
  action: string;
  actorAccountId?: string;
  targetId?: string;
  meta?: Record<string, unknown>;
  createdAt: string;
}

interface AuthDatabase {
  accounts: UserAccount[];
  profiles: PlayerProfile[];
  sessions: AuthSession[];
  resetTokens: PasswordResetToken[];
  devices: DeviceRecord[];
  localProfiles: LocalPlayerProfileRecord[];
  links: AccountProfileLink[];
  qrChallenges: QrLinkChallenge[];
  progressByAccount: Record<string, SyncedProgressState>;
  auditLogs: AuditLogEntry[];
}

export const RegisterSchema = z.object({
  email: z.string().trim().email("Email no válido").max(160),
  password: z.string().min(8, "La contraseña debe tener al menos 8 caracteres").max(128),
  handle: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_]{3,20}$/, "Handle: 3–20 caracteres (letras, números o _)"),
  displayName: z.string().trim().min(2).max(24),
  consentAccepted: z.literal(true, {
    errorMap: () => ({ message: "Debes aceptar la política de privacidad (RGPD)." }),
  }),
});

export const LoginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1).max(128),
});

export const UpdateProfileSchema = z.object({
  displayName: z.string().trim().min(2).max(24).optional(),
  avatarId: z.string().trim().max(32).optional(),
  frameId: z.string().trim().max(32).optional(),
  countryIso2: z.string().trim().max(2).toUpperCase().optional(),
  privacy: z
    .object({
      profilePublic: z.boolean().optional(),
      showStats: z.boolean().optional(),
      showActivity: z.boolean().optional(),
      showClub: z.boolean().optional(),
      allowInvites: z.boolean().optional(),
      blockedHandles: z.array(z.string().trim().toLowerCase().max(24)).max(50).optional(),
    })
    .optional(),
});

export const QrCreateSchema = z.object({
  deviceFingerprint: z.string().trim().min(6).max(120),
  deviceKind: z.enum(["quest3", "quest2", "desktop", "mobile", "unknown"]).default("quest3"),
  deviceLabel: z.string().trim().min(2).max(48).default("Meta Quest"),
  localSlotId: z.string().trim().regex(/^pp[1-9]\d*$/, "Slot local inválido (pp1..pp5)"),
  legacyPid: z.string().trim().min(4).max(40),
  displayName: z.string().trim().min(1).max(24),
  snapshotSummary: z
    .object({
      monedas: z.number().int().min(0).max(500000).default(0),
      xp: z.number().int().min(0).max(5000000).default(0),
      elo: z.number().int().min(100).max(5000).default(1000),
      won: z.number().int().min(0).max(100000).default(0),
      lost: z.number().int().min(0).max(100000).default(0),
      bestStreak: z.number().int().min(0).max(10000).optional(),
      bestRally: z.number().int().min(0).max(10000).optional(),
      compras: z.array(z.string().max(80)).max(200).optional(),
      poderes: z.array(z.string().max(60)).max(60).optional(),
      paddleSkinsUnlocked: z.array(z.string().max(60)).max(60).optional(),
    })
    .default({ monedas: 0, xp: 0, elo: 1000, won: 0, lost: 0 }),
});

export class AuthError extends Error {
  public readonly statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = "AuthError";
    this.statusCode = statusCode;
  }
}

function sha256(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString("hex");
}

function verifyPassword(password: string, salt: string, expectedHex: string): boolean {
  const actual = Buffer.from(hashPassword(password, salt), "hex");
  const expected = Buffer.from(expectedHex, "hex");
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

function generateQrCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.randomBytes(6);
  let part = "";
  for (let i = 0; i < 6; i++) {
    part += alphabet[bytes[i] % alphabet.length];
  }
  return `CPP-${part}`;
}

export class AuthStore {
  private readonly filePath: string;

  constructor(filePath?: string) {
    this.filePath = filePath ?? path.join(process.cwd(), "data", "hub-auth.json");
  }

  private emptyDb(): AuthDatabase {
    return {
      accounts: [],
      profiles: [],
      sessions: [],
      resetTokens: [],
      devices: [],
      localProfiles: [],
      links: [],
      qrChallenges: [],
      progressByAccount: {},
      auditLogs: [],
    };
  }

  private readDb(): AuthDatabase {
    if (!fs.existsSync(this.filePath)) {
      return this.emptyDb();
    }
    try {
      const parsed = JSON.parse(fs.readFileSync(this.filePath, "utf8")) as Partial<AuthDatabase>;
      return {
        ...this.emptyDb(),
        ...parsed,
      };
    } catch {
      return this.emptyDb();
    }
  }

  private writeDb(db: AuthDatabase): void {
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    const tmp = `${this.filePath}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(db, null, 2), "utf8");
    fs.renameSync(tmp, this.filePath);
  }

  private pushAudit(
    db: AuthDatabase,
    action: string,
    actorAccountId?: string,
    targetId?: string,
    meta?: Record<string, unknown>
  ): void {
    db.auditLogs.unshift({
      id: crypto.randomUUID(),
      action,
      actorAccountId,
      targetId,
      meta,
      createdAt: new Date().toISOString(),
    });
    if (db.auditLogs.length > 500) {
      db.auditLogs = db.auditLogs.slice(0, 500);
    }
  }

  private createSessionInDb(db: AuthDatabase, accountId: string, userAgent: string): {
    token: string;
    session: AuthSession;
  } {
    const token = crypto.randomBytes(32).toString("hex");
    const now = Date.now();
    const session: AuthSession = {
      id: crypto.randomUUID(),
      accountId,
      tokenHash: sha256(token),
      userAgent: userAgent.slice(0, 120) || "web",
      createdAt: new Date(now).toISOString(),
      expiresAt: new Date(now + SESSION_TTL_MS).toISOString(),
    };
    db.sessions.unshift(session);
    return { token, session };
  }

  public register(
    rawInput: z.infer<typeof RegisterSchema>,
    userAgent = "web"
  ): { account: UserAccount; profile: PlayerProfile; sessionToken: string } {
    const input = RegisterSchema.parse(rawInput);
    const db = this.readDb();
    const email = input.email.toLowerCase();

    if (db.accounts.some((a) => a.email === email && a.status !== "deleted")) {
      throw new AuthError("Ya existe una cuenta registrada con ese correo.", 409);
    }
    if (db.profiles.some((p) => p.handle === input.handle)) {
      throw new AuthError("Ese @handle ya está en uso.", 409);
    }

    const now = new Date().toISOString();
    const salt = crypto.randomBytes(16).toString("hex");
    const account: UserAccount = {
      id: crypto.randomUUID(),
      email,
      passwordSalt: salt,
      passwordHash: hashPassword(input.password, salt),
      role: "user",
      status: "active",
      gdprConsentAt: now,
      createdAt: now,
      updatedAt: now,
    };

    const profile: PlayerProfile = {
      accountId: account.id,
      handle: input.handle,
      displayName: input.displayName,
      avatarId: "none", // Sección 13.1: nunca imponer avatar humano predeterminado
      frameId: "bronce",
      countryIso2: "",
      privacy: {
        profilePublic: true,
        showStats: true,
        showActivity: true,
        showClub: true,
        allowInvites: true,
        blockedHandles: [],
      },
      updatedAt: now,
    };

    db.accounts.unshift(account);
    db.profiles.unshift(profile);
    db.progressByAccount[account.id] = createInitialSyncedProgress();

    const { token } = this.createSessionInDb(db, account.id, userAgent);
    this.pushAudit(db, "account.register", account.id, account.id, { handle: profile.handle });
    this.writeDb(db);

    return { account, profile, sessionToken: token };
  }

  public login(
    rawInput: z.infer<typeof LoginSchema>,
    userAgent = "web"
  ): { account: UserAccount; profile: PlayerProfile; sessionToken: string } {
    const input = LoginSchema.parse(rawInput);
    const db = this.readDb();
    const email = input.email.toLowerCase();

    const account = db.accounts.find((a) => a.email === email && a.status !== "deleted");
    if (!account || !verifyPassword(input.password, account.passwordSalt, account.passwordHash)) {
      this.pushAudit(db, "auth.login_failed", account?.id, email);
      this.writeDb(db);
      throw new AuthError("Credenciales inválidas.", 401);
    }

    if (account.status === "suspended") {
      throw new AuthError("Esta cuenta está suspendida por moderación.", 403);
    }

    const profile = db.profiles.find((p) => p.accountId === account.id);
    if (!profile) {
      throw new AuthError("Perfil no encontrado.", 500);
    }

    const { token } = this.createSessionInDb(db, account.id, userAgent);
    this.pushAudit(db, "auth.login", account.id, account.id);
    this.writeDb(db);

    return { account, profile, sessionToken: token };
  }

  public getSessionContext(sessionToken: string | null | undefined): {
    account: UserAccount;
    profile: PlayerProfile;
    session: AuthSession;
    links: AccountProfileLink[];
    progress: SyncedProgressState;
    activeSessionCount: number;
  } | null {
    if (!sessionToken) return null;
    const db = this.readDb();
    const tokenHash = sha256(sessionToken);
    const nowMs = Date.now();

    const session = db.sessions.find(
      (s) =>
        s.tokenHash === tokenHash &&
        !s.revokedAt &&
        new Date(s.expiresAt).getTime() > nowMs
    );
    if (!session) return null;

    const account = db.accounts.find(
      (a) => a.id === session.accountId && a.status === "active"
    );
    if (!account) return null;

    const profile = db.profiles.find((p) => p.accountId === account.id);
    if (!profile) return null;

    const links = db.links.filter(
      (l) => l.accountId === account.id && l.status === "active"
    );
    const progress =
      db.progressByAccount[account.id] ?? createInitialSyncedProgress();
    const activeSessionCount = db.sessions.filter(
      (s) =>
        s.accountId === account.id &&
        !s.revokedAt &&
        new Date(s.expiresAt).getTime() > nowMs
    ).length;

    return { account, profile, session, links, progress, activeSessionCount };
  }

  public logout(sessionToken: string | null | undefined): void {
    if (!sessionToken) return;
    const db = this.readDb();
    const tokenHash = sha256(sessionToken);
    const session = db.sessions.find((s) => s.tokenHash === tokenHash && !s.revokedAt);
    if (!session) return;
    session.revokedAt = new Date().toISOString();
    this.pushAudit(db, "auth.logout", session.accountId, session.id);
    this.writeDb(db);
  }

  public requestPasswordRecovery(emailRaw: string): { resetToken?: string; expiresAt?: string } {
    const email = emailRaw.trim().toLowerCase();
    const db = this.readDb();
    const account = db.accounts.find((a) => a.email === email && a.status === "active");
    if (!account) {
      // Respuesta neutra para no enumerar emails
      return {};
    }

    const token = crypto.randomBytes(24).toString("hex");
    const expiresAt = new Date(Date.now() + RESET_TTL_MS).toISOString();
    db.resetTokens.unshift({
      id: crypto.randomUUID(),
      accountId: account.id,
      tokenHash: sha256(token),
      expiresAt,
      createdAt: new Date().toISOString(),
    });
    this.pushAudit(db, "auth.recover_requested", account.id, account.id);
    this.writeDb(db);
    return { resetToken: token, expiresAt };
  }

  public resetPassword(token: string, newPassword: string): void {
    if (newPassword.length < 8) {
      throw new AuthError("La nueva contraseña debe tener al menos 8 caracteres.", 400);
    }
    const db = this.readDb();
    const hash = sha256(token.trim());
    const nowMs = Date.now();

    const record = db.resetTokens.find(
      (r) =>
        r.tokenHash === hash &&
        !r.usedAt &&
        new Date(r.expiresAt).getTime() > nowMs
    );
    if (!record) {
      throw new AuthError("El enlace o código de recuperación ha caducado o ya se usó.", 400);
    }

    const account = db.accounts.find((a) => a.id === record.accountId && a.status === "active");
    if (!account) {
      throw new AuthError("Cuenta no disponible.", 404);
    }

    const salt = crypto.randomBytes(16).toString("hex");
    account.passwordSalt = salt;
    account.passwordHash = hashPassword(newPassword, salt);
    account.updatedAt = new Date().toISOString();
    record.usedAt = account.updatedAt;

    // Revocar sesiones previas por seguridad
    for (const s of db.sessions) {
      if (s.accountId === account.id && !s.revokedAt) {
        s.revokedAt = account.updatedAt;
      }
    }

    this.pushAudit(db, "auth.password_reset", account.id, account.id);
    this.writeDb(db);
  }

  public updateProfile(
    accountId: string,
    rawPatch: z.infer<typeof UpdateProfileSchema>
  ): PlayerProfile {
    const patch = UpdateProfileSchema.parse(rawPatch);
    const db = this.readDb();
    const profile = db.profiles.find((p) => p.accountId === accountId);
    if (!profile) {
      throw new AuthError("Perfil no encontrado.", 404);
    }

    if (patch.displayName !== undefined) profile.displayName = patch.displayName;
    if (patch.avatarId !== undefined) {
      const allowed = new Set<string>(AVAILABLE_AVATARS.map((a) => a.id));
      if (!allowed.has(patch.avatarId)) {
        throw new AuthError("Avatar no válido.", 400);
      }
      profile.avatarId = patch.avatarId;
    }
    if (patch.frameId !== undefined) profile.frameId = patch.frameId;
    if (patch.countryIso2 !== undefined) profile.countryIso2 = patch.countryIso2;
    if (patch.privacy) {
      profile.privacy = {
        ...profile.privacy,
        ...patch.privacy,
        blockedHandles:
          patch.privacy.blockedHandles ?? profile.privacy.blockedHandles,
      };
    }
    profile.updatedAt = new Date().toISOString();
    this.pushAudit(db, "profile.update", accountId, accountId);
    this.writeDb(db);
    return profile;
  }

  public getPublicProfile(handleRaw: string): {
    handle: string;
    displayName: string;
    avatarId: string;
    frameId: string;
    countryIso2: string;
    isPrivate: boolean;
    stats?: {
      won: number;
      lost: number;
      xp: number;
      bestStreak: number;
      bestRally: number;
      aces: number;
    };
  } | null {
    const handle = handleRaw.trim().toLowerCase();
    const db = this.readDb();
    const profile = db.profiles.find((p) => p.handle === handle);
    if (!profile) return null;

    const account = db.accounts.find(
      (a) => a.id === profile.accountId && a.status === "active"
    );
    if (!account) return null;

    if (!profile.privacy.profilePublic) {
      return {
        handle: profile.handle,
        displayName: profile.displayName,
        avatarId: "none",
        frameId: "bronce",
        countryIso2: "",
        isPrivate: true,
      };
    }

    const prog = db.progressByAccount[account.id];
    return {
      handle: profile.handle,
      displayName: profile.displayName,
      avatarId: profile.avatarId,
      frameId: profile.frameId,
      countryIso2: profile.countryIso2,
      isPrivate: false,
      stats:
        profile.privacy.showStats && prog
          ? {
              won: prog.won,
              lost: prog.lost,
              xp: prog.xp,
              bestStreak: prog.bestStreak,
              bestRally: prog.bestRally,
              aces: prog.aces,
            }
          : undefined,
    };
  }

  public exportAccountData(accountId: string): Record<string, unknown> {
    const db = this.readDb();
    const account = db.accounts.find((a) => a.id === accountId);
    if (!account) throw new AuthError("Cuenta no encontrada.", 404);
    const profile = db.profiles.find((p) => p.accountId === accountId);
    const links = db.links
      .filter((l) => l.accountId === accountId)
      .map(({ syncTokenHash: _hidden, ...safe }) => safe);
    const progress = db.progressByAccount[accountId] ?? null;

    this.pushAudit(db, "account.gdpr_export", accountId, accountId);
    this.writeDb(db);

    return {
      exportedAt: new Date().toISOString(),
      account: {
        id: account.id,
        email: account.email,
        role: account.role,
        status: account.status,
        gdprConsentAt: account.gdprConsentAt,
        createdAt: account.createdAt,
      },
      profile,
      linkedLocalProfiles: links,
      progress,
    };
  }

  public deleteAccount(accountId: string): void {
    const db = this.readDb();
    const account = db.accounts.find((a) => a.id === accountId && a.status !== "deleted");
    if (!account) throw new AuthError("Cuenta no encontrada.", 404);

    const now = new Date().toISOString();
    account.status = "deleted";
    account.email = `deleted+${account.id}@crazypp.invalid`;
    account.updatedAt = now;

    for (const s of db.sessions) {
      if (s.accountId === accountId && !s.revokedAt) s.revokedAt = now;
    }
    for (const l of db.links) {
      if (l.accountId === accountId && l.status === "active") {
        l.status = "revoked";
        l.revokedAt = now;
      }
    }

    this.pushAudit(db, "account.gdpr_delete", accountId, accountId);
    this.writeDb(db);
  }

  // ==================== VINCULACIÓN MEDIANTE QR ====================

  public createQrChallenge(
    rawInput: z.infer<typeof QrCreateSchema>,
    baseUrl = "https://crazypp.kendra.es"
  ): { challengeId: string; code: string; qrUrl: string; expiresAt: string } {
    const input = QrCreateSchema.parse(rawInput);
    const db = this.readDb();

    // Cancelar retos pendientes previos del mismo dispositivo + slot
    for (const ch of db.qrChallenges) {
      if (
        ch.status === "pending" &&
        ch.deviceFingerprint === input.deviceFingerprint &&
        ch.localSlotId === input.localSlotId
      ) {
        ch.status = "cancelled";
      }
    }

    const now = Date.now();
    const code = generateQrCode();
    const challenge: QrLinkChallenge = {
      id: crypto.randomUUID(),
      code,
      deviceFingerprint: input.deviceFingerprint,
      deviceKind: input.deviceKind,
      deviceLabel: input.deviceLabel,
      localSlotId: input.localSlotId,
      legacyPid: input.legacyPid,
      displayName: input.displayName,
      snapshotSummary: input.snapshotSummary,
      status: "pending",
      expiresAt: new Date(now + QR_TTL_MS).toISOString(),
      createdAt: new Date(now).toISOString(),
    };

    db.qrChallenges.unshift(challenge);
    if (db.qrChallenges.length > 200) {
      db.qrChallenges = db.qrChallenges.slice(0, 200);
    }

    this.pushAudit(db, "qr.create", undefined, challenge.id, {
      deviceKind: input.deviceKind,
      localSlotId: input.localSlotId,
    });
    this.writeDb(db);

    const qrUrl = `${baseUrl.replace(/\/$/, "")}/link?code=${encodeURIComponent(code)}`;
    return {
      challengeId: challenge.id,
      code,
      qrUrl,
      expiresAt: challenge.expiresAt,
    };
  }

  public getQrChallengeStatus(challengeId: string): {
    status: QrLinkChallenge["status"];
    expiresAt: string;
    deviceSyncToken?: string;
    linkId?: string;
  } {
    const db = this.readDb();
    const ch = db.qrChallenges.find((c) => c.id === challengeId);
    if (!ch) {
      throw new AuthError("Reto QR no encontrado.", 404);
    }

    if (ch.status === "pending" && new Date(ch.expiresAt).getTime() <= Date.now()) {
      ch.status = "expired";
      this.writeDb(db);
    }

    let oneTimeToken: string | undefined;
    if (ch.status === "confirmed" && ch.pendingOneTimeSyncToken) {
      oneTimeToken = ch.pendingOneTimeSyncToken;
      delete ch.pendingOneTimeSyncToken; // Entregado una única vez al visor
      this.writeDb(db);
    }

    return {
      status: ch.status,
      expiresAt: ch.expiresAt,
      deviceSyncToken: oneTimeToken,
      linkId: ch.linkId,
    };
  }

  public inspectQrCode(codeRaw: string): {
    code: string;
    deviceKind: DeviceRecord["kind"];
    deviceLabel: string;
    localSlotId: string;
    displayName: string;
    snapshotSummary: QrSnapshotSummary;
    expiresAt: string;
  } {
    const code = codeRaw.trim().toUpperCase();
    const db = this.readDb();
    const ch = db.qrChallenges.find((c) => c.code === code);
    if (!ch) {
      throw new AuthError("Código QR no encontrado.", 404);
    }
    if (ch.status === "confirmed") {
      throw new AuthError("Este código QR ya fue utilizado.", 409);
    }
    if (ch.status === "cancelled") {
      throw new AuthError("Este código QR fue cancelado.", 410);
    }
    if (ch.status === "expired" || new Date(ch.expiresAt).getTime() <= Date.now()) {
      ch.status = "expired";
      this.writeDb(db);
      throw new AuthError("El código QR ha caducado. Genera uno nuevo en el visor.", 410);
    }

    return {
      code: ch.code,
      deviceKind: ch.deviceKind,
      deviceLabel: ch.deviceLabel,
      localSlotId: ch.localSlotId,
      displayName: ch.displayName,
      snapshotSummary: ch.snapshotSummary,
      expiresAt: ch.expiresAt,
    };
  }

  public confirmQrLink(
    accountId: string,
    codeRaw: string
  ): { link: Omit<AccountProfileLink, "syncTokenHash">; reconcile: ReconcileResult } {
    const code = codeRaw.trim().toUpperCase();
    const db = this.readDb();
    const account = db.accounts.find((a) => a.id === accountId && a.status === "active");
    if (!account) {
      throw new AuthError("Cuenta no válida.", 401);
    }

    const ch = db.qrChallenges.find((c) => c.code === code);
    if (!ch) {
      throw new AuthError("Código QR no encontrado.", 404);
    }
    if (ch.status === "confirmed") {
      throw new AuthError("Este código QR ya fue utilizado.", 409);
    }
    if (ch.status === "cancelled") {
      throw new AuthError("Este código QR fue cancelado.", 410);
    }
    if (ch.status === "expired" || new Date(ch.expiresAt).getTime() <= Date.now()) {
      ch.status = "expired";
      this.writeDb(db);
      throw new AuthError("El código QR ha caducado.", 410);
    }

    const now = new Date().toISOString();

    // 1. Registrar o actualizar Dispositivo (nunca identidad global)
    let device = db.devices.find((d) => d.deviceFingerprint === ch.deviceFingerprint);
    if (!device) {
      device = {
        id: crypto.randomUUID(),
        deviceFingerprint: ch.deviceFingerprint,
        kind: ch.deviceKind,
        label: ch.deviceLabel,
        createdAt: now,
        lastSeenAt: now,
      };
      db.devices.unshift(device);
    } else {
      device.lastSeenAt = now;
      device.label = ch.deviceLabel;
    }

    // 2. Registrar o actualizar Perfil Local (único por deviceId + localSlotId)
    let localProfile = db.localProfiles.find(
      (lp) => lp.deviceId === device!.id && lp.localSlotId === ch.localSlotId
    );
    if (!localProfile) {
      localProfile = {
        id: crypto.randomUUID(),
        deviceId: device.id,
        localSlotId: ch.localSlotId,
        legacyPid: ch.legacyPid,
        displayName: ch.displayName,
        createdAt: now,
        updatedAt: now,
      };
      db.localProfiles.unshift(localProfile);
    } else {
      localProfile.displayName = ch.displayName;
      localProfile.legacyPid = ch.legacyPid;
      localProfile.updatedAt = now;
    }

    // 3. Impedir que un perfil local activo vinculado a OTRA cuenta sea secuestrado sin desvincularlo antes
    const activeOtherLink = db.links.find(
      (l) =>
        l.localProfileId === localProfile!.id &&
        l.status === "active" &&
        l.accountId !== accountId
    );
    if (activeOtherLink) {
      throw new AuthError(
        "Este perfil local ya está vinculado a otra cuenta CrazyPP. Desvincúlalo primero desde su cuenta.",
        409
      );
    }

    // Revocar vínculo anterior del mismo usuario+slot si se re-vincula
    for (const l of db.links) {
      if (l.localProfileId === localProfile.id && l.status === "active") {
        l.status = "revoked";
        l.revokedAt = now;
      }
    }

    const rawSyncToken = crypto.randomBytes(32).toString("hex");
    const link: AccountProfileLink = {
      id: crypto.randomUUID(),
      accountId,
      localProfileId: localProfile.id,
      deviceId: device.id,
      localSlotId: ch.localSlotId,
      deviceLabel: device.label,
      localDisplayName: ch.displayName,
      syncTokenHash: sha256(rawSyncToken),
      status: "active",
      linkedAt: now,
      lastSyncAt: now,
    };
    db.links.unshift(link);

    // 4. Reconciliación inicial segura (sin perder monedas, compras ni récords locales)
    const remote = db.progressByAccount[accountId] ?? createInitialSyncedProgress();
    const initialPayload: SyncPushPayload = {
      ledgerEvents:
        ch.snapshotSummary.monedas > 0
          ? [
              {
                idempotencyKey: `migration_initial:${localProfile.id}`,
                delta: ch.snapshotSummary.monedas,
                reason: "migration_initial",
                createdAt: now,
              },
            ]
          : [],
      matchDeltas:
        ch.snapshotSummary.won > 0 ||
        ch.snapshotSummary.lost > 0 ||
        ch.snapshotSummary.xp > 0
          ? [
              {
                matchUuid: `migration_stats:${localProfile.id}`,
                wonDelta: Math.min(1, ch.snapshotSummary.won > 0 ? 1 : 0),
                xpDelta: Math.min(5000, ch.snapshotSummary.xp),
              },
            ]
          : [],
      maxRecords: {
        bestStreak: ch.snapshotSummary.bestStreak ?? 0,
        bestRally: ch.snapshotSummary.bestRally ?? 0,
      },
      sets: {
        compras: ch.snapshotSummary.compras ?? [],
        poderes: ch.snapshotSummary.poderes ?? [],
        paddleSkinsUnlocked: ch.snapshotSummary.paddleSkinsUnlocked ?? [],
      },
    };
    const reconcile = reconcileSyncPayload(remote, initialPayload, "vr");
    db.progressByAccount[accountId] = reconcile.merged;

    // 5. Marcar reto QR como consumido (single-use)
    ch.status = "confirmed";
    ch.confirmedByAccountId = accountId;
    ch.confirmedAt = now;
    ch.linkId = link.id;
    ch.pendingOneTimeSyncToken = rawSyncToken;

    this.pushAudit(db, "qr.confirm", accountId, link.id, {
      localSlotId: ch.localSlotId,
      deviceId: device.id,
      initialCoins: ch.snapshotSummary.monedas,
    });
    this.writeDb(db);

    const { syncTokenHash: _hidden, ...safeLink } = link;
    return { link: safeLink, reconcile };
  }

  public cancelQrChallenge(codeOrId: string): void {
    const db = this.readDb();
    const upper = codeOrId.trim().toUpperCase();
    const ch = db.qrChallenges.find(
      (c) => (c.id === codeOrId || c.code === upper) && c.status === "pending"
    );
    if (!ch) {
      throw new AuthError("No hay ningún reto QR pendiente con ese código.", 404);
    }
    ch.status = "cancelled";
    this.pushAudit(db, "qr.cancel", undefined, ch.id);
    this.writeDb(db);
  }

  public unlinkProfile(accountId: string, linkId: string): void {
    const db = this.readDb();
    const link = db.links.find(
      (l) => l.id === linkId && l.accountId === accountId && l.status === "active"
    );
    if (!link) {
      throw new AuthError("Vínculo no encontrado.", 404);
    }
    link.status = "revoked";
    link.revokedAt = new Date().toISOString();
    this.pushAudit(db, "qr.unlink", accountId, link.id, {
      localSlotId: link.localSlotId,
    });
    this.writeDb(db);
  }

  // ==================== SINCRONIZACIÓN ====================

  public resolveAccountFromSyncToken(syncToken: string): {
    accountId: string;
    linkId: string;
  } | null {
    if (!syncToken) return null;
    const db = this.readDb();
    const hash = sha256(syncToken.trim());
    const link = db.links.find((l) => l.syncTokenHash === hash && l.status === "active");
    if (!link) return null;
    const account = db.accounts.find(
      (a) => a.id === link.accountId && a.status === "active"
    );
    if (!account) return null;
    return { accountId: account.id, linkId: link.id };
  }

  public pushSync(
    accountId: string,
    payload: SyncPushPayload,
    source: "vr" | "web" | "server",
    linkId?: string
  ): ReconcileResult {
    const db = this.readDb();
    const remote = db.progressByAccount[accountId] ?? createInitialSyncedProgress();
    const result = reconcileSyncPayload(remote, payload, source);
    db.progressByAccount[accountId] = result.merged;
    if (linkId) {
      const link = db.links.find((l) => l.id === linkId);
      if (link) link.lastSyncAt = result.merged.updatedAt;
    }
    this.writeDb(db);
    return result;
  }

  public pullSync(accountId: string): SyncedProgressState {
    const db = this.readDb();
    return db.progressByAccount[accountId] ?? createInitialSyncedProgress();
  }

  // ==================== ADMINISTRACIÓN DE USUARIOS ====================

  public adminListUsers(): {
    summary: { total: number; active: number; suspended: number; linkedProfiles: number };
    users: Array<{
      id: string;
      email: string;
      handle: string;
      displayName: string;
      status: UserAccount["status"];
      role: UserAccount["role"];
      linkedProfilesCount: number;
      coinsBalance: number;
      createdAt: string;
    }>;
    recentAudit: AuditLogEntry[];
  } {
    const db = this.readDb();
    const users = db.accounts
      .filter((a) => a.status !== "deleted")
      .map((a) => {
        const prof = db.profiles.find((p) => p.accountId === a.id);
        const linkedProfilesCount = db.links.filter(
          (l) => l.accountId === a.id && l.status === "active"
        ).length;
        const prog = db.progressByAccount[a.id];
        return {
          id: a.id,
          email: a.email,
          handle: prof?.handle ?? "—",
          displayName: prof?.displayName ?? "—",
          status: a.status,
          role: a.role,
          linkedProfilesCount,
          coinsBalance: prog?.coinsBalance ?? 0,
          createdAt: a.createdAt,
        };
      });

    return {
      summary: {
        total: users.length,
        active: users.filter((u) => u.status === "active").length,
        suspended: users.filter((u) => u.status === "suspended").length,
        linkedProfiles: db.links.filter((l) => l.status === "active").length,
      },
      users,
      recentAudit: db.auditLogs.slice(0, 30),
    };
  }

  public adminSetUserStatus(
    accountId: string,
    status: "active" | "suspended"
  ): UserAccount {
    const db = this.readDb();
    const account = db.accounts.find((a) => a.id === accountId && a.status !== "deleted");
    if (!account) {
      throw new AuthError("Usuario no encontrado.", 404);
    }
    account.status = status;
    account.updatedAt = new Date().toISOString();
    if (status === "suspended") {
      for (const s of db.sessions) {
        if (s.accountId === accountId && !s.revokedAt) {
          s.revokedAt = account.updatedAt;
        }
      }
    }
    this.pushAudit(db, `admin.user_${status}`, undefined, accountId);
    this.writeDb(db);
    return account;
  }
}

// Rate limiter genérico en memoria por bucket + IP
const buckets = new Map<string, number[]>();

export function checkRateLimit(
  bucket: string,
  ip: string,
  maxHits: number,
  windowMs: number,
  now = Date.now()
): boolean {
  const key = `${bucket}:${ip}`;
  const prev = buckets.get(key) ?? [];
  const fresh = prev.filter((ts) => now - ts < windowMs);
  if (fresh.length >= maxHits) {
    buckets.set(key, fresh);
    return false;
  }
  fresh.push(now);
  buckets.set(key, fresh);
  return true;
}

export function extractSessionToken(request: Request): string | null {
  const cookieHeader = request.headers.get("cookie") ?? "";
  for (const part of cookieHeader.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k === SESSION_COOKIE_NAME) {
      return decodeURIComponent(rest.join("="));
    }
  }
  return null;
}

export function buildSessionCookieHeader(token: string, clear = false): string {
  const isProd = process.env.NODE_ENV === "production";
  const parts = [
    `${SESSION_COOKIE_NAME}=${clear ? "" : encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    clear ? "Max-Age=0" : `Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`,
  ];
  if (isProd) parts.push("Secure");
  return parts.join("; ");
}

export const defaultAuthStore = new AuthStore();
