import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { z } from "zod";
import {
  ANNOUNCEMENT_CATEGORIES,
  ANNOUNCEMENT_CTA_ACTIONS,
  ANNOUNCEMENT_MEDIA_KINDS,
  type AnnouncementRecord,
  type AnnouncementSystemSettings,
  type PublicAnnouncementsPayload,
} from "./announcement-types";

interface AnnouncementsDatabase {
  settings: AnnouncementSystemSettings;
  items: AnnouncementRecord[];
}

export class AnnouncementError extends Error {
  public readonly statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = "AnnouncementError";
    this.statusCode = statusCode;
  }
}

export const MIME_BY_EXT: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  mp4: "video/mp4",
  webm: "video/webm",
  mp3: "audio/mpeg",
  ogg: "audio/ogg",
  wav: "audio/wav",
};

export function isSafeMediaUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function isSafeMediaFilename(name: string): boolean {
  return /^[a-zA-Z0-9_-]{8,96}\.(png|jpg|jpeg|webp|gif|mp4|webm|mp3|ogg|wav)$/i.test(
    name
  );
}

export function getAnnouncementMediaDir(): string {
  return path.join(process.cwd(), "data", "announcement-media");
}

const SafeUrlField = z
  .string()
  .trim()
  .max(400)
  .refine(isSafeMediaUrl, "URL no permitida (usa una ruta interna /... o https://)")
  .optional()
  .or(z.literal(""));

export const UpdateSettingsSchema = z.object({
  enabled: z.boolean().optional(),
  initialDelaySec: z.number().int().min(4).max(120).optional(),
  intervalSec: z.number().int().min(6).max(300).optional(),
  defaultDurationSec: z.number().int().min(4).max(60).optional(),
  pauseOnHover: z.boolean().optional(),
});

export const CreateAnnouncementSchema = z.object({
  title: z.string().trim().min(3, "Título mínimo 3 caracteres").max(80),
  subtitle: z.string().trim().max(140).optional().or(z.literal("")),
  body: z.string().trim().min(4, "Texto mínimo 4 caracteres").max(600),
  category: z.enum(ANNOUNCEMENT_CATEGORIES).default("event"),
  badge: z.string().trim().max(32).optional().or(z.literal("")),
  accentHex: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/, "Color hexadecimal inválido")
    .default("#35e0ff"),
  mediaKind: z.enum(ANNOUNCEMENT_MEDIA_KINDS).default("none"),
  mediaUrl: SafeUrlField,
  audioUrl: SafeUrlField,
  durationSec: z.number().int().min(4).max(60).default(10),
  ctaLabel: z.string().trim().max(40).optional().or(z.literal("")),
  ctaAction: z.enum(ANNOUNCEMENT_CTA_ACTIONS).default("none"),
  ctaUrl: SafeUrlField,
  priority: z.number().int().min(1).max(999).default(10),
  active: z.boolean().default(true),
  startsAt: z.string().datetime().optional().or(z.literal("")),
  endsAt: z.string().datetime().optional().or(z.literal("")),
});

export const UpdateAnnouncementSchema = CreateAnnouncementSchema.partial();

function defaultSeedDb(): AnnouncementsDatabase {
  const now = new Date().toISOString();
  return {
    settings: {
      enabled: true,
      initialDelaySec: 12,
      intervalSec: 22,
      defaultDurationSec: 10,
      pauseOnHover: true,
    },
    items: [
      {
        id: "ann_season_1",
        title: "Temporada 1 · Lanzamiento VR",
        subtitle: "Rating Glicko-2 verificado y Liga Oficial de Clubes",
        body: "Ya está activa la temporada inaugural de CrazyPP VR. Compite en Meta Quest con control de integridad física PAL1, sube de Bronce a Maestro VR y suma puntos para tu club.",
        category: "season",
        badge: "TEMPORADA 1",
        accentHex: "#ffd257",
        mediaKind: "image",
        mediaUrl: "/assets/brand/hall_backdrop.jpg",
        durationSec: 10,
        ctaLabel: "Ver Competiciones",
        ctaAction: "section:competitions",
        priority: 1,
        active: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: "ann_rivals_pal1",
        title: "Desafía a los Rivales IA con Física PAL1",
        subtitle: "Cada rival tiene su propio estilo, lectura de efecto y ritmo",
        body: "Desde Máquina hasta los rivales avanzados del circuito: entrena topspin, cortadas y remates con nuestra física propia de mesa y pala diseñada específicamente para WebXR.",
        category: "rival",
        badge: "RIVALES IA",
        accentHex: "#35e0ff",
        mediaKind: "image",
        mediaUrl: "/assets/droide/droide_idle.jpg",
        durationSec: 10,
        ctaLabel: "Conoce CrazyPP",
        ctaAction: "section:discover",
        priority: 2,
        active: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: "ann_clubs_beta",
        title: "Clubes 3D y Programa Beta Meta Quest",
        subtitle: "Salas sociales compartidas entre VR y navegador",
        body: "Crea tu propio club con sala 3D personalizable, chatea en tiempo real entre el visor y la web, y solicita acceso a los primeros torneos cerrados de betatesters.",
        category: "event",
        badge: "BETA ABIERTA",
        accentHex: "#34d399",
        mediaKind: "image",
        mediaUrl: "/assets/club/club_preview.jpg",
        durationSec: 10,
        ctaLabel: "Solicitar Acceso Beta",
        ctaAction: "modal:beta",
        priority: 3,
        active: true,
        createdAt: now,
        updatedAt: now,
      },
    ],
  };
}

/**
 * Repositorio atómico de Anuncios Holográficos configurables desde /admin/announcements.
 */
export class AnnouncementStore {
  private readonly filePath: string;

  constructor(filePath?: string) {
    this.filePath =
      filePath ?? path.join(process.cwd(), "data", "hub-announcements.json");
  }

  private readDb(): AnnouncementsDatabase {
    if (!fs.existsSync(this.filePath)) {
      const seeded = defaultSeedDb();
      this.writeDb(seeded);
      return seeded;
    }
    try {
      const raw = fs.readFileSync(this.filePath, "utf8");
      const parsed = JSON.parse(raw) as Partial<AnnouncementsDatabase>;
      const seeded = defaultSeedDb();
      return {
        settings: {
          ...seeded.settings,
          ...(parsed.settings ?? {}),
        },
        items: Array.isArray(parsed.items) ? parsed.items : seeded.items,
      };
    } catch {
      const seeded = defaultSeedDb();
      this.writeDb(seeded);
      return seeded;
    }
  }

  private writeDb(db: AnnouncementsDatabase): void {
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    const tmp = `${this.filePath}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(db, null, 2), "utf8");
    fs.renameSync(tmp, this.filePath);
  }

  public getPublicFeed(now = new Date()): PublicAnnouncementsPayload {
    const db = this.readDb();
    const nowMs = now.getTime();
    const visible = db.items
      .filter((item) => {
        if (!item.active) return false;
        if (item.startsAt) {
          const s = Date.parse(item.startsAt);
          if (!Number.isNaN(s) && s > nowMs) return false;
        }
        if (item.endsAt) {
          const e = Date.parse(item.endsAt);
          if (!Number.isNaN(e) && e < nowMs) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.priority !== b.priority) return a.priority - b.priority;
        return b.createdAt.localeCompare(a.createdAt);
      });

    return {
      settings: db.settings,
      items: visible,
    };
  }

  public adminList(): AnnouncementsDatabase {
    const db = this.readDb();
    return {
      settings: db.settings,
      items: [...db.items].sort((a, b) => {
        if (a.priority !== b.priority) return a.priority - b.priority;
        return b.createdAt.localeCompare(a.createdAt);
      }),
    };
  }

  public updateSettings(
    patch: z.input<typeof UpdateSettingsSchema>
  ): AnnouncementSystemSettings {
    const parsed = UpdateSettingsSchema.parse(patch);
    const db = this.readDb();
    db.settings = {
      ...db.settings,
      ...parsed,
    };
    this.writeDb(db);
    return db.settings;
  }

  public create(
    input: z.input<typeof CreateAnnouncementSchema>
  ): AnnouncementRecord {
    const parsed = CreateAnnouncementSchema.parse(input);
    const db = this.readDb();
    const now = new Date().toISOString();

    const record: AnnouncementRecord = {
      id: `ann_${crypto.randomBytes(6).toString("hex")}`,
      title: parsed.title,
      subtitle: parsed.subtitle || undefined,
      body: parsed.body,
      category: parsed.category,
      badge: parsed.badge || undefined,
      accentHex: parsed.accentHex,
      mediaKind: parsed.mediaKind,
      mediaUrl: parsed.mediaUrl || undefined,
      audioUrl: parsed.audioUrl || undefined,
      durationSec: parsed.durationSec ?? db.settings.defaultDurationSec,
      ctaLabel: parsed.ctaLabel || undefined,
      ctaAction: parsed.ctaAction,
      ctaUrl: parsed.ctaUrl || undefined,
      priority: parsed.priority,
      active: parsed.active,
      startsAt: parsed.startsAt || undefined,
      endsAt: parsed.endsAt || undefined,
      createdAt: now,
      updatedAt: now,
    };

    db.items.unshift(record);
    this.writeDb(db);
    return record;
  }

  public update(
    id: string,
    patch: z.input<typeof UpdateAnnouncementSchema>
  ): AnnouncementRecord {
    const parsed = UpdateAnnouncementSchema.parse(patch);
    const db = this.readDb();
    const idx = db.items.findIndex((i) => i.id === id);
    if (idx === -1) {
      throw new AnnouncementError("Anuncio no encontrado.", 404);
    }

    const prev = db.items[idx];
    const updated: AnnouncementRecord = {
      ...prev,
      title: parsed.title ?? prev.title,
      subtitle:
        parsed.subtitle !== undefined
          ? parsed.subtitle || undefined
          : prev.subtitle,
      body: parsed.body ?? prev.body,
      category: parsed.category ?? prev.category,
      badge: parsed.badge !== undefined ? parsed.badge || undefined : prev.badge,
      accentHex: parsed.accentHex ?? prev.accentHex,
      mediaKind: parsed.mediaKind ?? prev.mediaKind,
      mediaUrl:
        parsed.mediaUrl !== undefined
          ? parsed.mediaUrl || undefined
          : prev.mediaUrl,
      audioUrl:
        parsed.audioUrl !== undefined
          ? parsed.audioUrl || undefined
          : prev.audioUrl,
      durationSec: parsed.durationSec ?? prev.durationSec,
      ctaLabel:
        parsed.ctaLabel !== undefined
          ? parsed.ctaLabel || undefined
          : prev.ctaLabel,
      ctaAction: parsed.ctaAction ?? prev.ctaAction,
      ctaUrl:
        parsed.ctaUrl !== undefined ? parsed.ctaUrl || undefined : prev.ctaUrl,
      priority: parsed.priority ?? prev.priority,
      active: parsed.active ?? prev.active,
      startsAt:
        parsed.startsAt !== undefined
          ? parsed.startsAt || undefined
          : prev.startsAt,
      endsAt:
        parsed.endsAt !== undefined ? parsed.endsAt || undefined : prev.endsAt,
      updatedAt: new Date().toISOString(),
    };

    db.items[idx] = updated;
    this.writeDb(db);
    return updated;
  }

  public delete(id: string): void {
    const db = this.readDb();
    const next = db.items.filter((i) => i.id !== id);
    if (next.length === db.items.length) {
      throw new AnnouncementError("Anuncio no encontrado.", 404);
    }
    db.items = next;
    this.writeDb(db);
  }
}

export const defaultAnnouncementStore = new AnnouncementStore();
