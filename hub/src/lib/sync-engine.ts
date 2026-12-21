import { z } from "zod";

/**
 * Claves de localStorage de CrazyPP VR que son estrictamente de dispositivo
 * (rendimiento, confort, grips, audio, diagnósticos). NUNCA se sincronizan.
 */
export const LOCAL_ONLY_KEYS = new Set<string>([
  "ppxr_perf_v2",
  "pp_xrhz",
  "ppxr_pending_ar",
  "pp_mesaalto",
  "pp_mesaaltoy",
  "ppxr_grips_v1",
  "pp_hauto_v1",
  "ppxr_amb_v1",
  "ppxr_voz_v1",
  "pp_music",
  "pp_musicvol",
  "pp_fxvol",
  "pp_arcade_vol",
  "pp_arcade_mute",
  "pp_hallmus",
  "pp_sfxbote_v1",
  "pp_botevol",
  "pp_muestras_archivo",
  "pp_tele",
  "pp_tele_q",
  "pp_ga_key",
  "pp_ga_secret",
  "pp_game_server",
  "ppLiveRelay",
]);

export const DAILY_REWARD_COIN_CAP = 400;

export const LedgerReasonSchema = z.enum([
  "migration_initial",
  "match_reward",
  "daily_challenge",
  "shop_purchase",
  "admin_adjust",
]);

export type LedgerReason = z.infer<typeof LedgerReasonSchema>;

export interface CurrencyLedgerEntry {
  idempotencyKey: string;
  delta: number;
  reason: LedgerReason;
  source: "vr" | "web" | "server";
  createdAt: string;
}

export interface MatchDeltaEvent {
  matchUuid: string;
  wonDelta?: number;
  lostDelta?: number;
  pointsWonDelta?: number;
  pointsLostDelta?: number;
  acesDelta?: number;
  xpDelta?: number;
}

export interface EquipmentField {
  value: string;
  updatedAt: string;
}

export interface SyncedProgressState {
  syncSeq: number;
  updatedAt: string;
  // Saldo derivado del ledger inmutable (nunca se sobreescribe a ciegas)
  coinsBalance: number;
  ledger: CurrencyLedgerEntry[];
  // Contadores de partidas (DELTA_QUEUE idempotente por matchUuid)
  appliedMatchUuids: string[];
  won: number;
  lost: number;
  pointsWon: number;
  pointsLost: number;
  aces: number;
  xp: number;
  // Récords máximos (MAX_MERGE)
  bestStreak: number;
  bestRally: number;
  survBest: number;
  comboBest: number;
  stars: number;
  // Conjuntos monotónicos (SET_UNION)
  compras: string[];
  poderes: string[];
  paddleSkinsUnlocked: string[];
  achievements: Record<string, number>;
  trophies: string[];
  // Equipamiento visual (LWW_PER_FIELD validado contra inventario)
  equipped: {
    table?: EquipmentField;
    ball?: EquipmentField;
    paddleSkin?: EquipmentField;
    hall?: EquipmentField;
  };
}

export const SyncPushPayloadSchema = z.object({
  clientSyncSeq: z.number().int().min(0).optional(),
  rawLocalKeysAttempted: z.array(z.string()).optional(),
  ledgerEvents: z
    .array(
      z.object({
        idempotencyKey: z.string().min(4).max(120),
        delta: z.number().int().min(-100000).max(50000),
        reason: LedgerReasonSchema,
        createdAt: z.string().optional(),
      })
    )
    .max(100)
    .optional(),
  matchDeltas: z
    .array(
      z.object({
        matchUuid: z.string().min(4).max(100),
        wonDelta: z.number().int().min(0).max(1).optional(),
        lostDelta: z.number().int().min(0).max(1).optional(),
        pointsWonDelta: z.number().int().min(0).max(200).optional(),
        pointsLostDelta: z.number().int().min(0).max(200).optional(),
        acesDelta: z.number().int().min(0).max(50).optional(),
        xpDelta: z.number().int().min(0).max(5000).optional(),
      })
    )
    .max(100)
    .optional(),
  maxRecords: z
    .object({
      bestStreak: z.number().int().min(0).max(10000).optional(),
      bestRally: z.number().int().min(0).max(10000).optional(),
      survBest: z.number().int().min(0).max(10000).optional(),
      comboBest: z.number().int().min(0).max(10000).optional(),
      stars: z.number().int().min(0).max(100000).optional(),
    })
    .optional(),
  sets: z
    .object({
      compras: z.array(z.string().max(80)).max(400).optional(),
      poderes: z.array(z.string().max(60)).max(100).optional(),
      paddleSkinsUnlocked: z.array(z.string().max(60)).max(100).optional(),
      achievements: z.record(z.string().max(60), z.number().int().min(0)).optional(),
      trophies: z.array(z.string().max(80)).max(200).optional(),
    })
    .optional(),
  equipped: z
    .object({
      table: z.object({ value: z.string().max(60), updatedAt: z.string() }).optional(),
      ball: z.object({ value: z.string().max(60), updatedAt: z.string() }).optional(),
      paddleSkin: z.object({ value: z.string().max(60), updatedAt: z.string() }).optional(),
      hall: z.object({ value: z.string().max(60), updatedAt: z.string() }).optional(),
    })
    .optional(),
});

export type SyncPushPayload = z.infer<typeof SyncPushPayloadSchema>;

export interface ReconcileResult {
  merged: SyncedProgressState;
  rejectedLocalOnlyKeys: string[];
  appliedLedgerCount: number;
  skippedDuplicateLedgerCount: number;
  appliedMatchDeltaCount: number;
  conflictsResolved: string[];
}

export function createInitialSyncedProgress(): SyncedProgressState {
  const now = new Date().toISOString();
  return {
    syncSeq: 0,
    updatedAt: now,
    coinsBalance: 0,
    ledger: [],
    appliedMatchUuids: [],
    won: 0,
    lost: 0,
    pointsWon: 0,
    pointsLost: 0,
    aces: 0,
    xp: 0,
    bestStreak: 0,
    bestRally: 0,
    survBest: 0,
    comboBest: 0,
    stars: 0,
    compras: [],
    poderes: ["bolaloca"],
    paddleSkinsUnlocked: ["clasica"],
    achievements: {},
    trophies: [],
    equipped: {
      table: { value: "azul", updatedAt: "1970-01-01T00:00:00.000Z" },
      ball: { value: "blanca", updatedAt: "1970-01-01T00:00:00.000Z" },
      paddleSkin: { value: "clasica", updatedAt: "1970-01-01T00:00:00.000Z" },
      hall: { value: "anfitrion", updatedAt: "1970-01-01T00:00:00.000Z" },
    },
  };
}

export function isLocalOnlyKey(key: string): boolean {
  if (LOCAL_ONLY_KEYS.has(key)) return true;
  if (key.startsWith("ppxr_diag_") || key.startsWith("pp_tele_")) return true;
  return false;
}

/**
 * Reconcilia de forma determinista el progreso remoto con un payload entrante
 * siguiendo reglas por tipo de dato (nunca "último dato sobrescribe todo").
 */
export function reconcileSyncPayload(
  remote: SyncedProgressState,
  rawPayload: SyncPushPayload,
  source: "vr" | "web" | "server"
): ReconcileResult {
  const payload = SyncPushPayloadSchema.parse(rawPayload);
  const now = new Date().toISOString();
  const todayUtc = now.slice(0, 10);

  const rejectedLocalOnlyKeys = (payload.rawLocalKeysAttempted ?? []).filter((k) =>
    isLocalOnlyKey(k)
  );
  const conflictsResolved: string[] = [];

  // Clon limpio del estado remoto
  const merged: SyncedProgressState = {
    ...remote,
    ledger: [...remote.ledger],
    appliedMatchUuids: [...remote.appliedMatchUuids],
    compras: [...remote.compras],
    poderes: [...remote.poderes],
    paddleSkinsUnlocked: [...remote.paddleSkinsUnlocked],
    achievements: { ...remote.achievements },
    trophies: [...remote.trophies],
    equipped: { ...remote.equipped },
  };

  // 1. SET_UNION monotónica (compras, poderes, palas, logros, trofeos)
  if (payload.sets) {
    if (payload.sets.compras) {
      merged.compras = Array.from(new Set([...merged.compras, ...payload.sets.compras]));
    }
    if (payload.sets.poderes) {
      merged.poderes = Array.from(new Set([...merged.poderes, ...payload.sets.poderes]));
    }
    if (payload.sets.paddleSkinsUnlocked) {
      merged.paddleSkinsUnlocked = Array.from(
        new Set([...merged.paddleSkinsUnlocked, ...payload.sets.paddleSkinsUnlocked])
      );
    }
    if (payload.sets.trophies) {
      merged.trophies = Array.from(new Set([...merged.trophies, ...payload.sets.trophies]));
    }
    if (payload.sets.achievements) {
      for (const [achId, ts] of Object.entries(payload.sets.achievements)) {
        const prevTs = merged.achievements[achId];
        // Conservamos la fecha más antigua de desbloqueo si ya existía
        merged.achievements[achId] =
          typeof prevTs === "number" && prevTs > 0 ? Math.min(prevTs, ts) : ts;
      }
    }
  }

  // 2. MAX_MERGE para récords
  if (payload.maxRecords) {
    if (typeof payload.maxRecords.bestStreak === "number") {
      merged.bestStreak = Math.max(merged.bestStreak, payload.maxRecords.bestStreak);
    }
    if (typeof payload.maxRecords.bestRally === "number") {
      merged.bestRally = Math.max(merged.bestRally, payload.maxRecords.bestRally);
    }
    if (typeof payload.maxRecords.survBest === "number") {
      merged.survBest = Math.max(merged.survBest, payload.maxRecords.survBest);
    }
    if (typeof payload.maxRecords.comboBest === "number") {
      merged.comboBest = Math.max(merged.comboBest, payload.maxRecords.comboBest);
    }
    if (typeof payload.maxRecords.stars === "number") {
      merged.stars = Math.max(merged.stars, payload.maxRecords.stars);
    }
  }

  // 3. DELTA_QUEUE idempotente por matchUuid
  const seenMatches = new Set(merged.appliedMatchUuids);
  let appliedMatchDeltaCount = 0;
  for (const m of payload.matchDeltas ?? []) {
    if (seenMatches.has(m.matchUuid)) {
      conflictsResolved.push(`match_delta_duplicate:${m.matchUuid}`);
      continue;
    }
    seenMatches.add(m.matchUuid);
    merged.appliedMatchUuids.push(m.matchUuid);
    merged.won += m.wonDelta ?? 0;
    merged.lost += m.lostDelta ?? 0;
    merged.pointsWon += m.pointsWonDelta ?? 0;
    merged.pointsLost += m.pointsLostDelta ?? 0;
    merged.aces += m.acesDelta ?? 0;
    merged.xp += m.xpDelta ?? 0;
    appliedMatchDeltaCount += 1;
  }
  if (merged.appliedMatchUuids.length > 500) {
    merged.appliedMatchUuids = merged.appliedMatchUuids.slice(-500);
  }

  // 4. LEDGER_APPEND idempotente para monedas (evita duplicación y respeta tope diario en recompensas)
  const seenLedger = new Set(merged.ledger.map((e) => e.idempotencyKey));
  let rewardCoinsToday = merged.ledger
    .filter(
      (e) =>
        e.createdAt.slice(0, 10) === todayUtc &&
        (e.reason === "match_reward" || e.reason === "daily_challenge") &&
        e.delta > 0
    )
    .reduce((acc, e) => acc + e.delta, 0);

  let appliedLedgerCount = 0;
  let skippedDuplicateLedgerCount = 0;

  for (const ev of payload.ledgerEvents ?? []) {
    if (seenLedger.has(ev.idempotencyKey)) {
      skippedDuplicateLedgerCount += 1;
      conflictsResolved.push(`ledger_duplicate:${ev.idempotencyKey}`);
      continue;
    }

    let effectiveDelta = ev.delta;
    if (
      (ev.reason === "match_reward" || ev.reason === "daily_challenge") &&
      effectiveDelta > 0
    ) {
      const remaining = Math.max(0, DAILY_REWARD_COIN_CAP - rewardCoinsToday);
      if (effectiveDelta > remaining) {
        effectiveDelta = remaining;
        conflictsResolved.push(`daily_coin_cap_clamped:${ev.idempotencyKey}`);
      }
      rewardCoinsToday += effectiveDelta;
    }

    // Evitar saldo negativo en compras concurrentes
    const currentSum = merged.ledger.reduce((acc, item) => acc + item.delta, 0);
    if (effectiveDelta < 0 && currentSum + effectiveDelta < 0) {
      conflictsResolved.push(`insufficient_balance_rejected:${ev.idempotencyKey}`);
      continue;
    }

    seenLedger.add(ev.idempotencyKey);
    merged.ledger.push({
      idempotencyKey: ev.idempotencyKey,
      delta: effectiveDelta,
      reason: ev.reason,
      source,
      createdAt: ev.createdAt || now,
    });
    appliedLedgerCount += 1;
  }

  merged.coinsBalance = Math.max(
    0,
    merged.ledger.reduce((acc, item) => acc + item.delta, 0)
  );

  // 5. LWW_PER_FIELD para equipamiento visual (validando propiedad contra inventario)
  const unlockedTables = new Set([
    "azul",
    ...merged.compras
      .filter((c) => c.startsWith("mesa:"))
      .map((c) => c.slice(5)),
  ]);
  const unlockedBalls = new Set([
    "blanca",
    ...merged.compras
      .filter((c) => c.startsWith("bola:"))
      .map((c) => c.slice(5)),
  ]);
  const unlockedPaddles = new Set(["clasica", ...merged.paddleSkinsUnlocked]);

  const applyLww = (
    key: "table" | "ball" | "paddleSkin" | "hall",
    incoming: EquipmentField | undefined,
    allowedSet?: Set<string>
  ) => {
    if (!incoming) return;
    if (allowedSet && !allowedSet.has(incoming.value)) {
      conflictsResolved.push(`equipment_not_owned:${key}:${incoming.value}`);
      return;
    }
    const current = merged.equipped[key];
    if (!current || incoming.updatedAt >= current.updatedAt) {
      merged.equipped[key] = incoming;
    }
  };

  if (payload.equipped) {
    applyLww("table", payload.equipped.table, unlockedTables);
    applyLww("ball", payload.equipped.ball, unlockedBalls);
    applyLww("paddleSkin", payload.equipped.paddleSkin, unlockedPaddles);
    applyLww("hall", payload.equipped.hall);
  }

  merged.syncSeq = remote.syncSeq + 1;
  merged.updatedAt = now;

  return {
    merged,
    rejectedLocalOnlyKeys,
    appliedLedgerCount,
    skippedDuplicateLedgerCount,
    appliedMatchDeltaCount,
    conflictsResolved,
  };
}
