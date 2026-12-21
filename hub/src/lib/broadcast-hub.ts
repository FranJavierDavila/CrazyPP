import crypto from "node:crypto";
import { z } from "zod";
import type { ReplayEvent, ReplayFrame } from "./replay-types";
import {
  BROADCAST_ANIM_STATES,
  type AvatarManifest,
  type BroadcastBallState,
  type BroadcastFrameMessage,
  type BroadcastPlayerSlot,
  type BroadcastSessionSnapshot,
  type BroadcastSportEvent,
  type CompactPlayerPose,
  type QuestBenchmarkReport,
} from "./broadcast-types";

const MAX_SESSIONS = 50;
const SESSION_TTL_MS = 2 * 60 * 60 * 1000;
const MAX_RECENT_EVENTS = 120;
const MAX_DEDUP_IDS = 500;
const MAX_BENCHMARKS = 30;
const MAX_RECORDED_FRAMES = 2700; // 90 s @ 30 Hz

const Tuple7Schema = z.tuple([
  z.number(),
  z.number(),
  z.number(),
  z.number(),
  z.number(),
  z.number(),
  z.number(),
]);

const Tuple3Schema = z.tuple([z.number(), z.number(), z.number()]);

export const AvatarManifestSchema = z.object({
  manifestVersion: z.literal("1.0").default("1.0"),
  playerId: z.string().trim().min(1).max(80),
  displayName: z.string().trim().min(1).max(40),
  clubTag: z.string().trim().max(8).optional(),
  countryIso2: z.string().trim().max(4).optional(),
  avatarId: z.string().trim().min(1).max(32),
  avatarVersion: z.string().trim().max(16).default("1.0"),
  bodyVariant: z.enum(["male", "female", "droid"]).default("male"),
  rigVersion: z.literal("mixamo-65-v1").default("mixamo-65-v1"),
  heightM: z.number().min(1.2).max(2.25).default(1.76),
  handedness: z.enum(["right", "left"]).default("right"),
  outfit: z
    .object({
      primaryHex: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#1d4ed8"),
      secondaryHex: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#0f172a"),
      accentHex: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#35e0ff"),
      jerseyLabel: z.string().trim().max(16).optional(),
    })
    .default({ primaryHex: "#1d4ed8", secondaryHex: "#0f172a", accentHex: "#35e0ff" }),
  accessories: z
    .array(
      z.object({
        id: z.string().trim().min(1).max(40),
        bone: z.string().trim().min(1).max(60),
        modelUrl: z.string().trim().max(200).optional(),
        colorHex: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
      })
    )
    .max(8)
    .default([]),
  paddle: z.object({
    skinId: z.string().trim().min(1).max(32).default("clasica"),
    modelUrl: z.string().trim().min(1).max(200).default("/assets/models/pala_pro.glb"),
    rubberHex: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#d9383a"),
    edgeHex: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#f5f5f4"),
    gripHex: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#a16207"),
  }),
  badges: z
    .object({
      avatar2dId: z.string().trim().max(24).optional(),
      frameId: z.string().trim().max(24).optional(),
      insigniaIds: z.array(z.string().trim().max(32)).max(12).default([]),
    })
    .default({ insigniaIds: [] }),
  assets: z.object({
    modelUrl: z.string().trim().min(1).max(200),
    fallbackAvatarId: z.enum(["basico", "female", "maquina"]).default("basico"),
  }),
  updatedAt: z.string().optional(),
});

export const CompactPlayerPoseSchema = z.object({
  slot: z.enum(["A", "B"]),
  seq: z.number().int().min(0),
  gameTimeMs: z.number().min(0),
  flags: z.number().int().min(0).max(255).default(7),
  root: z.tuple([z.number(), z.number(), z.number(), z.number()]).optional(),
  head: Tuple7Schema,
  leftHand: Tuple7Schema,
  rightHand: Tuple7Schema,
  paddle: Tuple7Schema,
  animState: z.enum(BROADCAST_ANIM_STATES).default("ready"),
});

export const BroadcastBallSchema = z.object({
  seq: z.number().int().min(0),
  gameTimeMs: z.number().min(0),
  p: Tuple3Schema,
  v: Tuple3Schema,
  spin: Tuple3Schema.optional(),
  state: z.enum(["serve", "rally", "point", "over"]).default("rally"),
});

export const BroadcastEventSchema = z.object({
  eventId: z.string().trim().min(1).max(80),
  gameTimeMs: z.number().min(0),
  type: z.enum(["hit", "bounce", "net", "point", "serve", "match_end"]),
  slot: z.enum(["A", "B"]).optional(),
  side: z.enum(["A", "B"]).optional(),
  speedKmh: z.number().min(0).max(300).optional(),
  score: z.tuple([z.number().int().min(0).max(99), z.number().int().min(0).max(99)]).optional(),
  rally: z.number().int().min(0).max(999).optional(),
  pos: Tuple3Schema.optional(),
});

export const IngestPoseBatchSchema = z.object({
  poses: z.array(CompactPlayerPoseSchema).max(4).optional(),
  ball: BroadcastBallSchema.optional(),
  score: z.tuple([z.number().int().min(0).max(99), z.number().int().min(0).max(99)]).optional(),
  games: z.tuple([z.number().int().min(0).max(9), z.number().int().min(0).max(9)]).optional(),
  serverSlot: z.enum(["A", "B"]).optional(),
  rally: z.number().int().min(0).max(999).optional(),
  events: z.array(BroadcastEventSchema).max(16).optional(),
});

export const QuestBenchmarkSchema = z.object({
  slot: z.enum(["A", "B"]),
  mode: z.enum(["off", "pose_only", "pose_and_sport"]),
  durationSec: z.number().min(1).max(600),
  fpsAvg: z.number().min(0).max(240),
  fpsMin: z.number().min(0).max(240),
  xrCpuWorkMsAvg: z.number().min(0).max(100),
  serializeUsAvg: z.number().min(0).max(100000),
  serializeUsP95: z.number().min(0).max(100000),
  heapUsedMb: z.number().min(0).max(8192),
  bandwidthKbps: z.number().min(0).max(100000),
  sentFrames: z.number().int().min(0),
  droppedFrames: z.number().int().min(0),
});

export type BroadcastSseEvent =
  | { event: "manifest"; data: { slot: BroadcastPlayerSlot; manifest: AvatarManifest } }
  | { event: "frame"; data: BroadcastFrameMessage }
  | { event: "benchmark"; data: QuestBenchmarkReport };

type SseListener = (msg: BroadcastSseEvent) => void;

interface InternalSession {
  matchId: string;
  title: string;
  status: "live" | "waiting" | "ended";
  createdAt: string;
  updatedAt: string;
  lastTouchMs: number;
  manifests: Partial<Record<BroadcastPlayerSlot, AvatarManifest>>;
  latestPoses: Partial<Record<BroadcastPlayerSlot, CompactPlayerPose>>;
  ball: BroadcastBallState | null;
  score: [number, number];
  games: [number, number];
  serverSlot: BroadcastPlayerSlot;
  rally: number;
  recentEvents: BroadcastSportEvent[];
  recordedFrames: ReplayFrame[];
  recordOriginMs: number | null;
  dedupIds: string[];
  dedupSet: Set<string>;
  benchmarks: QuestBenchmarkReport[];
  listeners: Set<SseListener>;
}

function sanitizeMatchId(raw?: string): string {
  const cleaned = (raw ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "")
    .slice(0, 32);
  return cleaned || `live-${crypto.randomBytes(3).toString("hex")}`;
}

/**
 * Broker en memoria de baja latencia para CrazyPP Live 3D Broadcast.
 * - Soporta incorporación a mitad de partido (late-join con ambos AvatarManifests).
 * - Descarta poses antiguas fuera de secuencia (`seq <= lastSeq`).
 * - Deduplica eventos deportivos críticos por `eventId`.
 * - Colas acotadas para evitar fugas de memoria.
 */
export class BroadcastHub {
  private readonly sessions = new Map<string, InternalSession>();

  private pruneStale(): void {
    const now = Date.now();
    for (const [id, sess] of this.sessions) {
      if (now - sess.lastTouchMs > SESSION_TTL_MS && sess.listeners.size === 0) {
        this.sessions.delete(id);
      }
    }
    while (this.sessions.size > MAX_SESSIONS) {
      const oldestKey = this.sessions.keys().next().value;
      if (!oldestKey) break;
      this.sessions.delete(oldestKey);
    }
  }

  public createOrGetSession(matchIdRaw?: string, title?: string): BroadcastSessionSnapshot {
    this.pruneStale();
    const matchId = sanitizeMatchId(matchIdRaw);
    let sess = this.sessions.get(matchId);
    if (!sess) {
      const nowIso = new Date().toISOString();
      sess = {
        matchId,
        title: title?.trim().slice(0, 80) || `Sala LIVE · ${matchId.toUpperCase()}`,
        status: "waiting",
        createdAt: nowIso,
        updatedAt: nowIso,
        lastTouchMs: Date.now(),
        manifests: {},
        latestPoses: {},
        ball: null,
        score: [0, 0],
        games: [0, 0],
        serverSlot: "A",
        rally: 0,
        recentEvents: [],
        recordedFrames: [],
        recordOriginMs: null,
        dedupIds: [],
        dedupSet: new Set(),
        benchmarks: [],
        listeners: new Set(),
      };
      this.sessions.set(matchId, sess);
    } else if (title?.trim()) {
      sess.title = title.trim().slice(0, 80);
    }
    return this.toSnapshot(sess);
  }

  private getOrCreateInternal(matchIdRaw: string): InternalSession {
    const matchId = sanitizeMatchId(matchIdRaw);
    if (!this.sessions.has(matchId)) {
      this.createOrGetSession(matchId);
    }
    return this.sessions.get(matchId)!;
  }

  private toSnapshot(sess: InternalSession): BroadcastSessionSnapshot {
    return {
      matchId: sess.matchId,
      title: sess.title,
      status: sess.status,
      createdAt: sess.createdAt,
      updatedAt: sess.updatedAt,
      viewerCount: sess.listeners.size,
      manifests: { ...sess.manifests },
      latestPoses: { ...sess.latestPoses },
      ball: sess.ball,
      score: [...sess.score] as [number, number],
      games: [...sess.games] as [number, number],
      serverSlot: sess.serverSlot,
      rally: sess.rally,
      recentEvents: [...sess.recentEvents],
      benchmarks: [...sess.benchmarks],
    };
  }

  public listSessions(): BroadcastSessionSnapshot[] {
    this.pruneStale();
    return Array.from(this.sessions.values())
      .sort((a, b) => b.lastTouchMs - a.lastTouchMs)
      .map((s) => this.toSnapshot(s));
  }

  public getSnapshot(matchIdRaw: string): BroadcastSessionSnapshot | null {
    const sess = this.sessions.get(sanitizeMatchId(matchIdRaw));
    return sess ? this.toSnapshot(sess) : null;
  }

  public upsertManifest(
    matchIdRaw: string,
    slot: BroadcastPlayerSlot,
    rawManifest: z.input<typeof AvatarManifestSchema>
  ): AvatarManifest {
    const parsed = AvatarManifestSchema.parse(rawManifest);
    const sess = this.getOrCreateInternal(matchIdRaw);
    const nowIso = new Date().toISOString();
    const manifest: AvatarManifest = {
      ...parsed,
      updatedAt: nowIso,
    };
    sess.manifests[slot] = manifest;
    sess.updatedAt = nowIso;
    sess.lastTouchMs = Date.now();

    this.emit(sess, { event: "manifest", data: { slot, manifest } });
    return manifest;
  }

  public ingestPoseBatch(
    matchIdRaw: string,
    rawInput: z.input<typeof IngestPoseBatchSchema>
  ): {
    acceptedPoses: number;
    droppedStalePoses: number;
    acceptedEvents: number;
  } {
    const parsed = IngestPoseBatchSchema.parse(rawInput);
    const sess = this.getOrCreateInternal(matchIdRaw);
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();

    const acceptedPoses: CompactPlayerPose[] = [];
    let droppedStalePoses = 0;

    if (parsed.poses) {
      for (const pose of parsed.poses) {
        const prev = sess.latestPoses[pose.slot];
        if (prev && pose.seq <= prev.seq) {
          droppedStalePoses += 1;
          continue;
        }
        const stamped: CompactPlayerPose = { ...pose, serverTimeMs: nowMs };
        sess.latestPoses[pose.slot] = stamped;
        acceptedPoses.push(stamped);
      }
    }

    let ballOut: BroadcastBallState | undefined;
    if (parsed.ball) {
      if (!sess.ball || parsed.ball.seq >= sess.ball.seq) {
        sess.ball = parsed.ball;
        ballOut = parsed.ball;
      }
    }

    if (parsed.score) sess.score = parsed.score;
    if (parsed.games) sess.games = parsed.games;
    if (parsed.serverSlot) sess.serverSlot = parsed.serverSlot;
    if (typeof parsed.rally === "number") sess.rally = parsed.rally;

    const acceptedEvents: BroadcastSportEvent[] = [];
    if (parsed.events) {
      for (const ev of parsed.events) {
        if (sess.dedupSet.has(ev.eventId)) continue;
        sess.dedupSet.add(ev.eventId);
        sess.dedupIds.push(ev.eventId);
        if (sess.dedupIds.length > MAX_DEDUP_IDS) {
          const evicted = sess.dedupIds.shift();
          if (evicted) sess.dedupSet.delete(evicted);
        }
        sess.recentEvents.push(ev);
        if (sess.recentEvents.length > MAX_RECENT_EVENTS) {
          sess.recentEvents = sess.recentEvents.slice(-MAX_RECENT_EVENTS);
        }
        if (ev.score) sess.score = ev.score;
        if (typeof ev.rally === "number") sess.rally = ev.rally;
        acceptedEvents.push(ev);
      }
    }

    sess.status = "live";
    sess.updatedAt = nowIso;
    sess.lastTouchMs = nowMs;

    // Grabación automática acotada (90 s @ 30 Hz) para exportar a Repetición 3D sin coste extra de red
    if (sess.ball) {
      if (sess.recordOriginMs === null) sess.recordOriginMs = nowMs;
      const tRel = Math.max(0, Math.round(nowMs - sess.recordOriginMs));
      const lastRec = sess.recordedFrames[sess.recordedFrames.length - 1];
      if (!lastRec || tRel - lastRec[0] >= 30) {
        const pA = sess.latestPoses.A?.paddle ?? [0.25, 1.0, 1.45];
        const pB = sess.latestPoses.B?.paddle ?? [-0.25, 1.0, -1.45];
        const bp = sess.ball.p;
        sess.recordedFrames.push([
          tRel,
          Math.round(bp[0] * 1000) / 1000,
          Math.round(bp[1] * 1000) / 1000,
          Math.round(bp[2] * 1000) / 1000,
          Math.round(pA[0] * 1000) / 1000,
          Math.round(pA[1] * 1000) / 1000,
          Math.round(pA[2] * 1000) / 1000,
          Math.round(pB[0] * 1000) / 1000,
          Math.round(pB[1] * 1000) / 1000,
          Math.round(pB[2] * 1000) / 1000,
        ]);
        if (sess.recordedFrames.length > MAX_RECORDED_FRAMES) {
          sess.recordedFrames.shift();
        }
      }
    }

    if (
      acceptedPoses.length > 0 ||
      ballOut ||
      acceptedEvents.length > 0 ||
      parsed.score
    ) {
      this.emit(sess, {
        event: "frame",
        data: {
          serverTimeMs: nowMs,
          poses: acceptedPoses,
          ball: ballOut,
          score: parsed.score,
          games: parsed.games,
          serverSlot: parsed.serverSlot,
          rally: parsed.rally,
          events: acceptedEvents,
        },
      });
    }

    return {
      acceptedPoses: acceptedPoses.length,
      droppedStalePoses,
      acceptedEvents: acceptedEvents.length,
    };
  }

  public recordBenchmark(
    matchIdRaw: string,
    rawInput: z.input<typeof QuestBenchmarkSchema>
  ): QuestBenchmarkReport {
    const parsed = QuestBenchmarkSchema.parse(rawInput);
    const sess = this.getOrCreateInternal(matchIdRaw);
    const report: QuestBenchmarkReport = {
      ...parsed,
      matchId: sess.matchId,
      recordedAt: new Date().toISOString(),
    };
    sess.benchmarks.unshift(report);
    if (sess.benchmarks.length > MAX_BENCHMARKS) {
      sess.benchmarks = sess.benchmarks.slice(0, MAX_BENCHMARKS);
    }
    sess.lastTouchMs = Date.now();
    this.emit(sess, { event: "benchmark", data: report });
    return report;
  }

  /**
   * Exporta el buffer circular grabado de una sesión LIVE al formato exacto de `ReplayStore` (Fase 4).
   */
  public exportToReplayPayload(
    matchIdRaw: string,
    titleOverride?: string
  ): {
    title: string;
    origin: "vr_match" | "authoritative_server";
    engineVersion: string;
    physicsVersion: string;
    playerA: string;
    playerB: string;
    finalScore: [number, number];
    isPublic: boolean;
    frames: ReplayFrame[];
    events: ReplayEvent[];
  } {
    const sess = this.sessions.get(sanitizeMatchId(matchIdRaw));
    if (!sess || sess.recordedFrames.length < 2) {
      throw new Error("No hay suficientes frames grabados en esta sala LIVE.");
    }
    const baseT = sess.recordedFrames[0][0];
    const normalizedFrames: ReplayFrame[] = sess.recordedFrames.map((f) => [
      Math.max(0, f[0] - baseT),
      f[1],
      f[2],
      f[3],
      f[4],
      f[5],
      f[6],
      f[7],
      f[8],
      f[9],
    ]);

    const mappedEvents: ReplayEvent[] = sess.recentEvents.map((ev) => ({
      tMs: Math.max(0, ev.gameTimeMs),
      type: ev.type,
      who: ev.slot,
      side: ev.side,
      speedKmh: ev.speedKmh,
      score: ev.score,
      rally: ev.rally,
      pos: ev.pos,
    }));

    return {
      title:
        titleOverride?.trim().slice(0, 80) ||
        `LIVE 3D · ${sess.manifests.A?.displayName ?? "Jugador A"} vs ${
          sess.manifests.B?.displayName ?? "Jugador B"
        }`,
      origin: "vr_match",
      engineVersion: "3.16.0-AUD18",
      physicsVersion: "FIS7-PAL1",
      playerA: sess.manifests.A?.displayName ?? "Jugador A",
      playerB: sess.manifests.B?.displayName ?? "Jugador B",
      finalScore: [...sess.score] as [number, number],
      isPublic: true,
      frames: normalizedFrames,
      events: mappedEvents,
    };
  }

  public subscribe(matchIdRaw: string, listener: SseListener): () => void {
    const sess = this.getOrCreateInternal(matchIdRaw);
    sess.listeners.add(listener);
    return () => {
      sess.listeners.delete(listener);
    };
  }

  private emit(sess: InternalSession, msg: BroadcastSseEvent): void {
    for (const fn of sess.listeners) {
      try {
        fn(msg);
      } catch {
        // Un espectador desconectado nunca bloquea la retransmisión
      }
    }
  }
}

const globalHub = globalThis as unknown as { __cppBroadcastHub?: BroadcastHub };
export const defaultBroadcastHub =
  globalHub.__cppBroadcastHub ?? (globalHub.__cppBroadcastHub = new BroadcastHub());
