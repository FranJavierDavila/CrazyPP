import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { z } from "zod";

export const BETA_STATUSES = ["pending", "invited", "active", "rejected"] as const;
export type BetaStatus = (typeof BETA_STATUSES)[number];

export const BETA_INTERESTS = [
  "play_vr",
  "club_founder",
  "web_community",
  "creator",
] as const;
export type BetaInterest = (typeof BETA_INTERESTS)[number];

export interface BetaApplication {
  id: string;
  email: string;
  alias?: string;
  hasVrHeadset: boolean;
  deviceModel?: string;
  interest: BetaInterest;
  status: BetaStatus;
  consentAcceptedAt: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export const BetaCreateSchema = z.object({
  email: z.string().trim().email("Email no válido").max(160),
  alias: z
    .string()
    .trim()
    .max(24, "Máximo 24 caracteres")
    .optional()
    .or(z.literal("")),
  hasVrHeadset: z.boolean(),
  deviceModel: z.string().trim().max(64).optional().or(z.literal("")),
  interest: z.enum(BETA_INTERESTS).default("play_vr"),
  consentAccepted: z.literal(true, {
    errorMap: () => ({ message: "Debes aceptar la política de privacidad (RGPD)." }),
  }),
});

export const BetaPatchSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(BETA_STATUSES).optional(),
  notes: z.string().trim().max(500).optional(),
});

export type BetaCreateInput = z.infer<typeof BetaCreateSchema>;
export type BetaPatchInput = z.infer<typeof BetaPatchSchema>;

export class DuplicateEmailError extends Error {
  constructor() {
    super("Este correo ya tiene una solicitud beta registrada.");
    this.name = "DuplicateEmailError";
  }
}

export class NotFoundError extends Error {
  constructor() {
    super("Solicitud beta no encontrada.");
    this.name = "NotFoundError";
  }
}

/**
 * Repositorio desacoplado de solicitudes Beta.
 * Fase 1: persistencia atómica en JSON local (`hub/data/beta-applications.json`).
 * Fase 2: intercambiable por Prisma/PostgreSQL sin cambiar las rutas API.
 */
export class BetaStore {
  private readonly filePath: string;

  constructor(filePath?: string) {
    this.filePath =
      filePath ?? path.join(process.cwd(), "data", "beta-applications.json");
  }

  private readAll(): BetaApplication[] {
    if (!fs.existsSync(this.filePath)) {
      return [];
    }
    try {
      const raw = fs.readFileSync(this.filePath, "utf8");
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as BetaApplication[]) : [];
    } catch {
      return [];
    }
  }

  private writeAll(items: BetaApplication[]): void {
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    const tmpPath = `${this.filePath}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(items, null, 2), "utf8");
    fs.renameSync(tmpPath, this.filePath);
  }

  public create(input: BetaCreateInput): BetaApplication {
    const parsed = BetaCreateSchema.parse(input);
    const normalizedEmail = parsed.email.toLowerCase();
    const all = this.readAll();

    if (all.some((item) => item.email === normalizedEmail)) {
      throw new DuplicateEmailError();
    }

    const now = new Date().toISOString();
    const record: BetaApplication = {
      id: crypto.randomUUID(),
      email: normalizedEmail,
      alias: parsed.alias ? parsed.alias : undefined,
      hasVrHeadset: parsed.hasVrHeadset,
      deviceModel: parsed.deviceModel ? parsed.deviceModel : undefined,
      interest: parsed.interest,
      status: "pending",
      consentAcceptedAt: now,
      createdAt: now,
      updatedAt: now,
    };

    all.unshift(record);
    this.writeAll(all);
    return record;
  }

  public list(statusFilter?: BetaStatus): BetaApplication[] {
    const all = this.readAll();
    if (!statusFilter) return all;
    return all.filter((item) => item.status === statusFilter);
  }

  public summary(): Record<BetaStatus | "total", number> {
    const all = this.readAll();
    const counts: Record<BetaStatus | "total", number> = {
      total: all.length,
      pending: 0,
      invited: 0,
      active: 0,
      rejected: 0,
    };
    for (const item of all) {
      counts[item.status] += 1;
    }
    return counts;
  }

  public update(patch: BetaPatchInput): BetaApplication {
    const parsed = BetaPatchSchema.parse(patch);
    const all = this.readAll();
    const idx = all.findIndex((item) => item.id === parsed.id);
    if (idx === -1) {
      throw new NotFoundError();
    }

    const updated: BetaApplication = {
      ...all[idx],
      status: parsed.status ?? all[idx].status,
      notes: parsed.notes !== undefined ? parsed.notes : all[idx].notes,
      updatedAt: new Date().toISOString(),
    };

    all[idx] = updated;
    this.writeAll(all);
    return updated;
  }

  public toCsv(items?: BetaApplication[]): string {
    const rows = items ?? this.readAll();
    const escape = (val: unknown): string => {
      const s = String(val ?? "");
      if (/[",\n\r]/.test(s)) {
        return `"${s.replace(/"/g, '""')}"`;
      }
      return s;
    };
    const header = [
      "id",
      "email",
      "alias",
      "hasVrHeadset",
      "deviceModel",
      "interest",
      "status",
      "consentAcceptedAt",
      "notes",
      "createdAt",
    ].join(",");

    const lines = rows.map((r) =>
      [
        r.id,
        r.email,
        r.alias ?? "",
        r.hasVrHeadset ? "true" : "false",
        r.deviceModel ?? "",
        r.interest,
        r.status,
        r.consentAcceptedAt,
        r.notes ?? "",
        r.createdAt,
      ]
        .map(escape)
        .join(",")
    );

    return [header, ...lines].join("\n");
  }
}

// Rate limiter en memoria por IP (5 solicitudes / 15 min)
const RATE_WINDOW_MS = 15 * 60 * 1000;
const RATE_MAX = 5;
const rateHits = new Map<string, number[]>();

export function checkBetaRateLimit(ipKey: string, now = Date.now()): boolean {
  const prev = rateHits.get(ipKey) ?? [];
  const fresh = prev.filter((ts) => now - ts < RATE_WINDOW_MS);
  if (fresh.length >= RATE_MAX) {
    rateHits.set(ipKey, fresh);
    return false;
  }
  fresh.push(now);
  rateHits.set(ipKey, fresh);
  return true;
}

export function isAdminAuthorized(request: Request): boolean {
  const envToken = process.env.HUB_ADMIN_TOKEN?.trim();
  const expected =
    envToken || (process.env.NODE_ENV === "development" ? "crazypp-dev-admin" : "");
  if (!expected) return false;

  const authHeader = request.headers.get("authorization") ?? "";
  const bearer = authHeader.toLowerCase().startsWith("bearer ")
    ? authHeader.slice(7).trim()
    : "";
  const headerToken = (request.headers.get("x-admin-token") ?? "").trim();
  const provided = bearer || headerToken;
  if (!provided || provided.length !== expected.length) return false;

  try {
    return crypto.timingSafeEqual(Buffer.from(provided), Buffer.from(expected));
  } catch {
    return false;
  }
}

export const defaultBetaStore = new BetaStore();
