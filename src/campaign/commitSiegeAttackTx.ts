import crypto from 'node:crypto';
import type { RulesetSnapshot } from './configLoader.ts';
import {
  computeAttackResolution,
  type AttackResolutionResult,
  type DefenderEnergyInputs,
  type ExecutorKind,
  type OptionalMicroAimInput,
} from './computeAttackResolution.ts';
import type { SqliteDatabaseLike } from './sqliteTypes.ts';

export class BuildingLockedError extends Error {
  readonly code = 'BUILDING_LOCKED';
  constructor(message: string) {
    super(message);
    this.name = 'BuildingLockedError';
  }
}

export class SiegeClosedError extends Error {
  readonly code = 'SIEGE_CLOSED';
  constructor(message: string) {
    super(message);
    this.name = 'SiegeClosedError';
  }
}

export class OptimisticConcurrencyError extends Error {
  readonly code = 'OPTIMISTIC_CONCURRENCY';
  constructor(message: string) {
    super(message);
    this.name = 'OptimisticConcurrencyError';
  }
}

function isBusyError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /SQLITE_BUSY|database is locked/i.test(msg);
}

function isUniqueConstraintError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /UNIQUE constraint failed/i.test(msg);
}

function addSecondsIso(baseIso: string, seconds: number): string {
  const ms = Date.parse(baseIso);
  return new Date(ms + seconds * 1000).toISOString();
}

function sleepSync(ms: number): void {
  const buf = new SharedArrayBuffer(4);
  Atomics.wait(new Int32Array(buf), 0, 0, ms);
}

/**
 * Executes a synchronous SQLite write transaction using BEGIN IMMEDIATE
 * (serializing concurrent writers cleanly without SELECT ... FOR UPDATE).
 */
export function withImmediateTx<T>(
  db: SqliteDatabaseLike,
  fn: () => T,
  maxRetries: number = 8,
): T {
  let attempt = 0;
  while (true) {
    try {
      db.exec('BEGIN IMMEDIATE;');
      break;
    } catch (err) {
      if (isBusyError(err) && attempt < maxRetries) {
        attempt++;
        sleepSync(15 * attempt);
        continue;
      }
      throw err;
    }
  }
  try {
    const result = fn();
    db.exec('COMMIT;');
    return result;
  } catch (err) {
    try {
      db.exec('ROLLBACK;');
    } catch {
      /* already rolled back */
    }
    throw err;
  }
}

function reapExpiredLocksInTx(db: SqliteDatabaseLike, siegeId: string, nowUtc: string, buildingId?: string): number {
  const sql = buildingId
    ? `UPDATE campaign_building_locks
          SET state = 'EXPIRED',
              released_at_utc = ?
        WHERE siege_id = ?
          AND building_id = ?
          AND released_at_utc IS NULL
          AND (
            hard_lock_expires_at_utc <= ?
            OR (reconnect_grace_until_utc IS NOT NULL AND reconnect_grace_until_utc <= ?)
            OR (salvo_grace_until_utc IS NOT NULL AND salvo_grace_until_utc <= ?)
          )`
    : `UPDATE campaign_building_locks
          SET state = 'EXPIRED',
              released_at_utc = ?
        WHERE siege_id = ?
          AND released_at_utc IS NULL
          AND (
            hard_lock_expires_at_utc <= ?
            OR (reconnect_grace_until_utc IS NOT NULL AND reconnect_grace_until_utc <= ?)
            OR (salvo_grace_until_utc IS NOT NULL AND salvo_grace_until_utc <= ?)
          )`;
  const res = buildingId
    ? db.prepare(sql).run(nowUtc, siegeId, buildingId, nowUtc, nowUtc, nowUtc)
    : db.prepare(sql).run(nowUtc, siegeId, nowUtc, nowUtc, nowUtc);
  return Number(res.changes);
}

export interface AcquireBuildingLockParams {
  siegeId: string;
  buildingId: string;
  attackerClubId: string;
  executorKind: ExecutorKind;
  executorId: string;
  nowUtc?: string;
}

export interface AcquiredBuildingLock {
  lockId: string;
  siegeId: string;
  buildingId: string;
  executorId: string;
  acquiredAtUtc: string;
  graceExpiresAtUtc: string;
  hardLockExpiresAtUtc: string;
}

export function acquireBuildingLockTx(
  db: SqliteDatabaseLike,
  params: AcquireBuildingLockParams,
): AcquiredBuildingLock {
  const nowUtc = params.nowUtc ?? new Date().toISOString();
  return withImmediateTx(db, () => {
    const siege = db
      .prepare('SELECT status, ruleset_snapshot, opens_at_utc, closes_at_utc FROM campaign_sieges WHERE siege_id = ?')
      .get(params.siegeId);
    if (!siege) {
      throw new Error(`Siege not found: ${params.siegeId}`);
    }
    const status = String(siege.status);
    if (status === 'CLOSED') {
      throw new SiegeClosedError(`Siege ${params.siegeId} is CLOSED`);
    }
    const snapshot = JSON.parse(String(siege.ruleset_snapshot)) as RulesetSnapshot;
    const timers = snapshot.ruleset.timers;

    // Reclaim any stale locks past hardLockCeilingSeconds before inserting
    reapExpiredLocksInTx(db, params.siegeId, nowUtc, params.buildingId);

    const lockId = `lock_${crypto.randomUUID()}`;
    const graceExpiresAtUtc = addSecondsIso(nowUtc, timers.graceSeconds);
    const hardLockExpiresAtUtc = addSecondsIso(nowUtc, timers.hardLockCeilingSeconds);

    try {
      db.prepare(
        `INSERT INTO campaign_building_locks (
           lock_id, siege_id, building_id, attacker_club_id,
           executor_kind, executor_id, state,
           acquired_at_utc, last_heartbeat_utc,
           grace_expires_at_utc, hard_lock_expires_at_utc
         ) VALUES (?, ?, ?, ?, ?, ?, 'ACTIVE', ?, ?, ?, ?)`,
      ).run(
        lockId,
        params.siegeId,
        params.buildingId,
        params.attackerClubId,
        params.executorKind,
        params.executorId,
        nowUtc,
        nowUtc,
        graceExpiresAtUtc,
        hardLockExpiresAtUtc,
      );
    } catch (err) {
      if (isUniqueConstraintError(err)) {
        throw new BuildingLockedError(`Building ${params.buildingId} already has an active lock`);
      }
      throw err;
    }

    return {
      lockId,
      siegeId: params.siegeId,
      buildingId: params.buildingId,
      executorId: params.executorId,
      acquiredAtUtc: nowUtc,
      graceExpiresAtUtc,
      hardLockExpiresAtUtc,
    };
  });
}

export function releaseBuildingLockTx(
  db: SqliteDatabaseLike,
  params: { lockId: string; executorId?: string; nowUtc?: string },
): boolean {
  const nowUtc = params.nowUtc ?? new Date().toISOString();
  return withImmediateTx(db, () => {
    const res = params.executorId
      ? db
          .prepare(
            `UPDATE campaign_building_locks
                SET state = 'RELEASED',
                    released_at_utc = ?
              WHERE lock_id = ?
                AND executor_id = ?
                AND released_at_utc IS NULL`,
          )
          .run(nowUtc, params.lockId, params.executorId)
      : db
          .prepare(
            `UPDATE campaign_building_locks
                SET state = 'RELEASED',
                    released_at_utc = ?
              WHERE lock_id = ?
                AND released_at_utc IS NULL`,
          )
          .run(nowUtc, params.lockId);
    return Number(res.changes) === 1;
  });
}

export interface CommitSiegeAttackParams {
  siegeId: string;
  buildingId: string | null;
  idempotencyKey: string;
  attackerClubId: string;
  defenderClubId: string;
  executorKind: ExecutorKind;
  executorId: string;
  attackerEnergy: number;
  defenderEnergyInputs?: DefenderEnergyInputs;
  optionalMicroAim?: OptionalMicroAimInput;
  adjacentAuraMitigationPct?: number;
  lockId?: string;
  nowUtc?: string;
}

export interface CommitSiegeAttackResult {
  attackId: string;
  idempotentReplay: boolean;
  resolution: AttackResolutionResult;
  committedAtUtc: string;
}

export function commitSiegeAttackTx(
  db: SqliteDatabaseLike,
  params: CommitSiegeAttackParams,
): CommitSiegeAttackResult {
  const nowUtc = params.nowUtc ?? new Date().toISOString();

  return withImmediateTx(db, () => {
    // 1. Idempotency check
    const existing = db
      .prepare(
        `SELECT attack_id, resolution_snapshot, committed_at_utc
           FROM campaign_siege_attacks
          WHERE siege_id = ? AND idempotency_key = ?`,
      )
      .get(params.siegeId, params.idempotencyKey);
    if (existing) {
      return {
        attackId: String(existing.attack_id),
        idempotentReplay: true,
        resolution: JSON.parse(String(existing.resolution_snapshot)) as AttackResolutionResult,
        committedAtUtc: String(existing.committed_at_utc),
      };
    }

    // 2. Read siege and immutable ruleset_snapshot
    const siege = db
      .prepare(
        `SELECT siege_id, attacker_club_id, defender_club_id, ruleset_snapshot,
                opens_at_utc, closes_at_utc, status
           FROM campaign_sieges
          WHERE siege_id = ?`,
      )
      .get(params.siegeId);
    if (!siege) {
      throw new Error(`Siege not found: ${params.siegeId}`);
    }
    const status = String(siege.status);
    if (status === 'CLOSED') {
      throw new SiegeClosedError(`Siege ${params.siegeId} is CLOSED`);
    }
    if (status !== 'OPEN' && status !== 'RESOLVING') {
      throw new SiegeClosedError(`Siege ${params.siegeId} is not accepting attacks (status=${status})`);
    }
    const opensAtUtc = String(siege.opens_at_utc);
    const closesAtUtc = String(siege.closes_at_utc);
    if (nowUtc < opensAtUtc || nowUtc > closesAtUtc) {
      throw new SiegeClosedError(`Attack timestamp ${nowUtc} outside siege window [${opensAtUtc}, ${closesAtUtc}]`);
    }

    const snapshot = JSON.parse(String(siege.ruleset_snapshot)) as RulesetSnapshot;

    // 3. Reap expired locks and verify live lock ownership (when targeting a building)
    let activeLockId: string | null = null;
    if (params.buildingId) {
      reapExpiredLocksInTx(db, params.siegeId, nowUtc, params.buildingId);
      const liveLock = db
        .prepare(
          `SELECT lock_id, executor_id
             FROM campaign_building_locks
            WHERE siege_id = ? AND building_id = ? AND released_at_utc IS NULL`,
        )
        .get(params.siegeId, params.buildingId);
      if (liveLock) {
        if (String(liveLock.executor_id) !== params.executorId) {
          throw new BuildingLockedError(
            `Building ${params.buildingId} is locked by another executor (${String(liveLock.executor_id)})`,
          );
        }
        if (params.lockId && String(liveLock.lock_id) !== params.lockId) {
          throw new BuildingLockedError(`Lock id mismatch for building ${params.buildingId}`);
        }
        activeLockId = String(liveLock.lock_id);
      }
    }

    // 4. Read frozen morale snapshot (defaults to 0% if none persisted yet)
    const moraleRow = db
      .prepare(
        `SELECT total_bonus_pct
           FROM campaign_siege_morale_snapshots
          WHERE siege_id = ? AND club_id = ?`,
      )
      .get(params.siegeId, params.attackerClubId);
    const moraleBonusPct = moraleRow ? Number(moraleRow.total_bonus_pct) : 0;

    // 5. Read target building and alive board count
    const aliveRow = db
      .prepare(
        `SELECT COUNT(*) AS cnt
           FROM campaign_siege_buildings
          WHERE siege_id = ? AND owner_club_id = ? AND current_hp > 0`,
      )
      .get(params.siegeId, params.defenderClubId);
    const aliveBuildingsCount = aliveRow ? Number(aliveRow.cnt) : 0;

    const buildingRow = params.buildingId
      ? db
          .prepare(
            `SELECT building_id, slot_index, model_key, variant, is_hq,
                    max_hp, current_hp, points, distance_factor,
                    aura_type, aura_value, version
               FROM campaign_siege_buildings
              WHERE siege_id = ? AND building_id = ? AND owner_club_id = ?`,
          )
          .get(params.siegeId, params.buildingId, params.defenderClubId)
      : undefined;

    const adjacentAuraSum =
      params.adjacentAuraMitigationPct !== undefined
        ? params.adjacentAuraMitigationPct
        : Number(
            (
              db
                .prepare(
                  `SELECT COALESCE(SUM(aura_value), 0) AS total_aura
                     FROM campaign_siege_buildings
                    WHERE siege_id = ?
                      AND owner_club_id = ?
                      AND current_hp > 0
                      AND aura_type = 'ADJACENT_MITIGATION_PCT'
                      AND building_id <> COALESCE(?, '')`,
                )
                .get(params.siegeId, params.defenderClubId, params.buildingId)?.total_aura ?? 0
            ),
          );

    const resolution = computeAttackResolution({
      combatCurve: snapshot.combatCurve,
      executorKind: params.executorKind,
      attackerEnergy: params.attackerEnergy,
      moraleBonusPct,
      aliveBuildingsCount,
      defenderEnergyInputs: params.defenderEnergyInputs,
      optionalMicroAim: params.optionalMicroAim,
      target: buildingRow
        ? {
            buildingId: String(buildingRow.building_id),
            slotIndex: Number(buildingRow.slot_index),
            modelKey: String(buildingRow.model_key),
            variant: buildingRow.variant === null ? null : String(buildingRow.variant),
            isHq: Number(buildingRow.is_hq) === 1,
            maxHp: Number(buildingRow.max_hp),
            currentHp: Number(buildingRow.current_hp),
            points: Number(buildingRow.points),
            distanceFactor: Number(buildingRow.distance_factor),
            auraType: buildingRow.aura_type === 'ADJACENT_MITIGATION_PCT' ? 'ADJACENT_MITIGATION_PCT' : null,
            auraValue: Number(buildingRow.aura_value),
            adjacentAuraMitigationPct: adjacentAuraSum,
          }
        : null,
    });

    // 6. Apply optimistic update on target building (when not a fallback no-op)
    if (buildingRow && resolution.fallbackOutcome === null) {
      const prevVersion = Number(buildingRow.version);
      const destroyedAtUtc = resolution.buildingDestroyed ? nowUtc : null;
      const upd = db
        .prepare(
          `UPDATE campaign_siege_buildings
              SET current_hp = ?,
                  destroyed_at_utc = CASE WHEN ? IS NOT NULL THEN ? ELSE destroyed_at_utc END,
                  version = version + 1,
                  updated_at_utc = ?
            WHERE building_id = ? AND version = ?`,
        )
        .run(
          resolution.hpAfter,
          destroyedAtUtc,
          destroyedAtUtc,
          nowUtc,
          String(buildingRow.building_id),
          prevVersion,
        );
      if (Number(upd.changes) !== 1) {
        throw new OptimisticConcurrencyError(
          `Concurrent update detected on building ${String(buildingRow.building_id)} (version=${prevVersion})`,
        );
      }

      if (resolution.pointsAwarded > 0) {
        const isAttacker = params.attackerClubId === String(siege.attacker_club_id);
        const col = isAttacker ? 'attacker_points' : 'defender_points';
        db.prepare(
          `UPDATE campaign_sieges
              SET ${col} = ${col} + ?,
                  updated_at_utc = ?
            WHERE siege_id = ?`,
        ).run(resolution.pointsAwarded, nowUtc, params.siegeId);
      }
    }

    // 7. Commit active lock if held
    if (activeLockId) {
      db.prepare(
        `UPDATE campaign_building_locks
            SET state = 'COMMITTED',
                released_at_utc = ?
          WHERE lock_id = ? AND released_at_utc IS NULL`,
      ).run(nowUtc, activeLockId);
    }

    // 8. Record immutable attack log entry
    const attackId = `atk_${crypto.randomUUID()}`;
    db.prepare(
      `INSERT INTO campaign_siege_attacks (
         attack_id, siege_id, building_id, idempotency_key,
         attacker_club_id, defender_club_id, executor_kind, executor_id,
         execution_order_rank, shots_fired, attacker_energy, defender_energy,
         defender_energy_disabled, morale_bonus_pct, aura_mitigation_pct,
         defense_mitigation_pct, effective_mitigation_pct, raw_damage,
         effective_damage, hp_before, hp_after, building_destroyed,
         points_awarded, fallback_outcome, resolution_snapshot, committed_at_utc
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      attackId,
      params.siegeId,
      resolution.fallbackOutcome === null ? params.buildingId : params.buildingId,
      params.idempotencyKey,
      params.attackerClubId,
      params.defenderClubId,
      resolution.executorKind,
      params.executorId,
      resolution.executionOrderRank,
      resolution.shotsFired,
      resolution.attackerEnergy,
      resolution.defenderEnergy,
      resolution.defenderEnergyDisabled ? 1 : 0,
      resolution.moraleBonusPct,
      resolution.auraMitigationPct,
      resolution.defenseMitigationPct,
      resolution.effectiveMitigationPct,
      resolution.rawDamage,
      resolution.effectiveDamage,
      resolution.hpBefore,
      resolution.hpAfter,
      resolution.buildingDestroyed ? 1 : 0,
      resolution.pointsAwarded,
      resolution.fallbackOutcome,
      JSON.stringify(resolution),
      nowUtc,
    );

    return {
      attackId,
      idempotentReplay: false,
      resolution,
      committedAtUtc: nowUtc,
    };
  });
}

export interface CloseSiegeResult {
  siegeId: string;
  status: 'CLOSED';
  attackerPoints: number;
  defenderPoints: number;
  winnerClubId: string | null;
  expiredLocks: number;
  closedAtUtc: string;
}

export function closeSiegeTx(
  db: SqliteDatabaseLike,
  params: { siegeId: string; forceExpireActive?: boolean; nowUtc?: string },
): CloseSiegeResult {
  const nowUtc = params.nowUtc ?? new Date().toISOString();
  return withImmediateTx(db, () => {
    const siege = db
      .prepare(
        `SELECT siege_id, attacker_club_id, defender_club_id,
                attacker_points, defender_points, status
           FROM campaign_sieges
          WHERE siege_id = ?`,
      )
      .get(params.siegeId);
    if (!siege) {
      throw new Error(`Siege not found: ${params.siegeId}`);
    }
    if (String(siege.status) === 'CLOSED') {
      throw new SiegeClosedError(`Siege ${params.siegeId} is already CLOSED`);
    }

    let expiredLocks = reapExpiredLocksInTx(db, params.siegeId, nowUtc);
    const liveRow = db
      .prepare(
        `SELECT COUNT(*) AS cnt
           FROM campaign_building_locks
          WHERE siege_id = ? AND released_at_utc IS NULL`,
      )
      .get(params.siegeId);
    const liveCount = liveRow ? Number(liveRow.cnt) : 0;

    if (liveCount > 0) {
      if (!params.forceExpireActive) {
        throw new BuildingLockedError(
          `Cannot close siege ${params.siegeId}: ${liveCount} unexpired building lock(s) active`,
        );
      }
      const forced = db
        .prepare(
          `UPDATE campaign_building_locks
              SET state = 'EXPIRED',
                  released_at_utc = ?
            WHERE siege_id = ? AND released_at_utc IS NULL`,
        )
        .run(nowUtc, params.siegeId);
      expiredLocks += Number(forced.changes);
    }

    const attackerPoints = Number(siege.attacker_points);
    const defenderPoints = Number(siege.defender_points);
    const winnerClubId =
      attackerPoints > defenderPoints
        ? String(siege.attacker_club_id)
        : defenderPoints > attackerPoints
          ? String(siege.defender_club_id)
          : null;

    db.prepare(
      `UPDATE campaign_sieges
          SET status = 'CLOSED',
              winner_club_id = ?,
              closed_at_utc = ?,
              updated_at_utc = ?
        WHERE siege_id = ?`,
    ).run(winnerClubId, nowUtc, nowUtc, params.siegeId);

    return {
      siegeId: params.siegeId,
      status: 'CLOSED',
      attackerPoints,
      defenderPoints,
      winnerClubId,
      expiredLocks,
      closedAtUtc: nowUtc,
    };
  });
}
