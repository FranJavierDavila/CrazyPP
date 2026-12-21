import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import crypto from "node:crypto";
import { z } from "zod";
import { generateDemoSampleReplay } from "./replay-math";
import type {
  HighlightRecord,
  ReplayEvent,
  ReplayFrame,
  ReplayMetadata,
  ReplayPayload,
} from "./replay-types";

interface ReplayIndexDb {
  replays: ReplayMetadata[];
  highlights: HighlightRecord[];
}

export const IngestReplaySchema = z.object({
  title: z.string().trim().min(3).max(80),
  origin: z.enum(["vr_match", "authoritative_server", "ai_demo"]).default("vr_match"),
  engineVersion: z.string().trim().max(40).default("3.16.0-AUD18"),
  physicsVersion: z.string().trim().max(40).default("FIS7-PAL1"),
  playerA: z.string().trim().min(1).max(32),
  playerB: z.string().trim().min(1).max(32),
  finalScore: z.tuple([z.number().int().min(0).max(99), z.number().int().min(0).max(99)]),
  isPublic: z.boolean().default(true),
  frames: z
    .array(
      z.tuple([
        z.number(),
        z.number(),
        z.number(),
        z.number(),
        z.number(),
        z.number(),
        z.number(),
        z.number(),
        z.number(),
        z.number(),
      ])
    )
    .min(2, "La repetición necesita al menos 2 frames")
    .max(15000, "Máximo 15.000 frames por repetición"),
  events: z
    .array(
      z.object({
        tMs: z.number().min(0),
        type: z.enum(["hit", "bounce", "net", "point", "serve", "match_end"]),
        who: z.enum(["A", "B"]).optional(),
        side: z.enum(["A", "B"]).optional(),
        speedKmh: z.number().min(0).max(300).optional(),
        score: z.tuple([z.number().int().min(0), z.number().int().min(0)]).optional(),
        rally: z.number().int().min(0).optional(),
        pos: z.tuple([z.number(), z.number(), z.number()]).optional(),
      })
    )
    .max(3000)
    .default([]),
});

export const CreateHighlightSchema = z.object({
  replayId: z.string().min(1),
  title: z.string().trim().min(3, "Título mínimo 3 caracteres").max(80),
  category: z.enum(["rally", "smash", "match_point", "serve", "skill"]).default("rally"),
  startMs: z.number().int().min(0),
  endMs: z.number().int().min(1000),
});

export class ReplayError extends Error {
  public readonly statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = "ReplayError";
    this.statusCode = statusCode;
  }
}

function slugify(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 38);
}

export class ReplayStore {
  private readonly baseDir: string;
  private readonly indexPath: string;
  private readonly blobsDir: string;

  constructor(baseDir?: string) {
    this.baseDir = baseDir ?? path.join(process.cwd(), "data");
    this.indexPath = path.join(this.baseDir, "hub-replays-index.json");
    this.blobsDir = path.join(this.baseDir, "replays");
  }

  private ensureSeeded(): ReplayIndexDb {
    if (fs.existsSync(this.indexPath)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(this.indexPath, "utf8")) as Partial<ReplayIndexDb>;
        const db: ReplayIndexDb = {
          replays: parsed.replays ?? [],
          highlights: parsed.highlights ?? [],
        };
        if (db.replays.length > 0) return db;
      } catch {
        // re-seed if corrupted
      }
    }

    // Siembra explícitamente etiquetada `ai_demo` (nunca presentada como partida real)
    const demo = generateDemoSampleReplay();
    const id = "demo-maquina-exhibicion";
    const blob = this.writeBlob(id, demo.frames, demo.events);
    const now = new Date().toISOString();

    const demoMeta: ReplayMetadata = {
      id,
      slug: id,
      title: "Demo IA · Exhibición Máquina vs Rival",
      origin: "ai_demo",
      engineVersion: "3.16.0-AUD18",
      physicsVersion: "DEMO-3D",
      playerA: "Máquina (IA)",
      playerB: "Rival (IA)",
      finalScore: demo.finalScore,
      durationMs: demo.durationMs,
      frameCount: demo.frames.length,
      bestRally: demo.bestRally,
      maxSpeedKmh: demo.maxSpeedKmh,
      isPublic: true,
      sizeBytes: blob.sizeBytes,
      views: 0,
      createdAt: now,
    };

    const demoHighlight: HighlightRecord = {
      id: "hl-demo-rally-maquina",
      slug: "demo-rally-maquina",
      replayId: id,
      replaySlug: id,
      origin: "ai_demo",
      title: "Demo IA · Rally de 8 golpes de Máquina",
      category: "rally",
      playerA: "Máquina (IA)",
      playerB: "Rival (IA)",
      startMs: 3600,
      endMs: Math.min(demo.durationMs, 9600),
      createdByHandle: "crazypp_demo",
      views: 0,
      createdAt: now,
    };

    const db: ReplayIndexDb = {
      replays: [demoMeta],
      highlights: [demoHighlight],
    };
    this.writeIndex(db);
    return db;
  }

  private writeIndex(db: ReplayIndexDb): void {
    fs.mkdirSync(this.baseDir, { recursive: true });
    const tmp = `${this.indexPath}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(db, null, 2), "utf8");
    fs.renameSync(tmp, this.indexPath);
  }

  private writeBlob(
    id: string,
    frames: ReplayFrame[],
    events: ReplayEvent[]
  ): { sizeBytes: number } {
    fs.mkdirSync(this.blobsDir, { recursive: true });
    const jsonBuf = Buffer.from(JSON.stringify({ frames, events }), "utf8");
    const gz = zlib.gzipSync(jsonBuf, { level: 9 });
    fs.writeFileSync(path.join(this.blobsDir, `${id}.json.gz`), gz);
    return { sizeBytes: gz.length };
  }

  private readBlob(id: string): { frames: ReplayFrame[]; events: ReplayEvent[] } {
    const gzPath = path.join(this.blobsDir, `${id}.json.gz`);
    if (!fs.existsSync(gzPath)) {
      throw new ReplayError("Datos de repetición no encontrados en almacenamiento.", 404);
    }
    const gz = fs.readFileSync(gzPath);
    const raw = zlib.gunzipSync(gz).toString("utf8");
    return JSON.parse(raw) as { frames: ReplayFrame[]; events: ReplayEvent[] };
  }

  public ingestReplay(
    rawInput: z.infer<typeof IngestReplaySchema>,
    ownerAccountId?: string
  ): ReplayMetadata {
    const input = IngestReplaySchema.parse(rawInput);
    const db = this.ensureSeeded();

    const id = crypto.randomUUID();
    const baseSlug = slugify(input.title) || "replay";
    const slug = `${baseSlug}-${id.slice(0, 6)}`;

    const sortedFrames = [...input.frames].sort((a, b) => a[0] - b[0]);
    const sortedEvents = [...input.events].sort((a, b) => a.tMs - b.tMs);
    const durationMs = Math.max(
      1,
      Math.round(sortedFrames[sortedFrames.length - 1][0] - sortedFrames[0][0])
    );

    let bestRally = 0;
    let maxSpeedKmh = 0;
    for (const ev of sortedEvents) {
      if (typeof ev.rally === "number" && ev.rally > bestRally) bestRally = ev.rally;
      if (typeof ev.speedKmh === "number" && ev.speedKmh > maxSpeedKmh) {
        maxSpeedKmh = ev.speedKmh;
      }
    }

    const { sizeBytes } = this.writeBlob(id, sortedFrames, sortedEvents);

    const meta: ReplayMetadata = {
      id,
      slug,
      title: input.title,
      origin: input.origin,
      engineVersion: input.engineVersion,
      physicsVersion: input.physicsVersion,
      playerA: input.playerA,
      playerB: input.playerB,
      finalScore: input.finalScore,
      durationMs,
      frameCount: sortedFrames.length,
      bestRally,
      maxSpeedKmh,
      isPublic: input.isPublic,
      ownerAccountId,
      sizeBytes,
      views: 0,
      createdAt: new Date().toISOString(),
    };

    db.replays.unshift(meta);
    this.writeIndex(db);
    return meta;
  }

  public listReplays(viewerAccountId?: string): ReplayMetadata[] {
    const db = this.ensureSeeded();
    return db.replays.filter(
      (r) => r.isPublic || (viewerAccountId && r.ownerAccountId === viewerAccountId)
    );
  }

  public getReplay(idOrSlug: string, viewerAccountId?: string): ReplayPayload {
    const db = this.ensureSeeded();
    const meta = db.replays.find((r) => r.id === idOrSlug || r.slug === idOrSlug);
    if (!meta) throw new ReplayError("Repetición no encontrada.", 404);
    if (!meta.isPublic && meta.ownerAccountId !== viewerAccountId) {
      throw new ReplayError("Esta repetición es privada.", 403);
    }

    const blob = this.readBlob(meta.id);
    meta.views += 1;
    this.writeIndex(db);

    return {
      metadata: meta,
      frames: blob.frames,
      events: blob.events,
    };
  }

  public createHighlight(
    rawInput: z.infer<typeof CreateHighlightSchema>,
    creatorHandle: string
  ): HighlightRecord {
    const input = CreateHighlightSchema.parse(rawInput);
    const db = this.ensureSeeded();

    const replay = db.replays.find(
      (r) => r.id === input.replayId || r.slug === input.replayId
    );
    if (!replay) throw new ReplayError("Repetición origen no encontrada.", 404);

    if (input.endMs <= input.startMs) {
      throw new ReplayError("El tiempo final debe ser mayor que el tiempo inicial.", 400);
    }
    const span = input.endMs - input.startMs;
    if (span < 1000 || span > 60000) {
      throw new ReplayError("Un highlight debe durar entre 1 y 60 segundos.", 400);
    }
    if (input.endMs > replay.durationMs + 500) {
      throw new ReplayError("El rango excede la duración de la repetición.", 400);
    }

    const id = crypto.randomUUID();
    const slug = `${slugify(input.title) || "highlight"}-${id.slice(0, 6)}`;
    const record: HighlightRecord = {
      id,
      slug,
      replayId: replay.id,
      replaySlug: replay.slug,
      origin: replay.origin,
      title: input.title,
      category: input.category,
      playerA: replay.playerA,
      playerB: replay.playerB,
      startMs: input.startMs,
      endMs: Math.min(input.endMs, replay.durationMs),
      createdByHandle: creatorHandle,
      views: 0,
      createdAt: new Date().toISOString(),
    };

    db.highlights.unshift(record);
    this.writeIndex(db);
    return record;
  }

  public listHighlights(): HighlightRecord[] {
    const db = this.ensureSeeded();
    return db.highlights;
  }

  public getHighlightWithReplay(slug: string): {
    highlight: HighlightRecord;
    replay: ReplayPayload;
  } {
    const db = this.ensureSeeded();
    const hl = db.highlights.find((h) => h.slug === slug || h.id === slug);
    if (!hl) throw new ReplayError("Highlight no encontrado.", 404);

    const meta = db.replays.find((r) => r.id === hl.replayId);
    if (!meta) throw new ReplayError("Repetición asociada no encontrada.", 404);

    const blob = this.readBlob(meta.id);
    hl.views += 1;
    this.writeIndex(db);

    return {
      highlight: hl,
      replay: {
        metadata: meta,
        frames: blob.frames,
        events: blob.events,
      },
    };
  }
}

export const defaultReplayStore = new ReplayStore();
