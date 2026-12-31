import {
  buildRulesetSnapshot,
  materializeSiegeWindowUtc,
  type CampaignConfigBundle,
  type DivisionNumber,
  type MaterializedSiegeWindowUtc,
  type RulesetConfig,
  type RulesetSnapshot,
} from '../configLoader.ts';
import {
  EXECUTION_ORDER_RANK,
  computeHqMaxHp,
  computeMoraleBonusPct,
  selectBotTarget,
  type DefenderEnergyInputs,
  type MoraleCalculationInput,
  type TargetBuildingState,
} from '../computeAttackResolution.ts';
import {
  acquireBuildingLockTx,
  closeSiegeTx,
  commitSiegeAttackTx,
  withImmediateTx,
  type CloseSiegeResult,
  type CommitSiegeAttackResult,
} from '../commitSiegeAttackTx.ts';
import {
  buildDeterministicCatapultSalvo,
  makeCampaignEnvelope,
  type CampaignServerEvent,
  type CatapultSalvoPayload,
} from '../sharedTypes.ts';
import type { SqliteDatabaseLike } from '../sqliteTypes.ts';

export interface OpenSiegeParams {
  siegeId: string;
  seasonId: string;
  weekNumber: number;
  division: DivisionNumber;
  mondayLocalDate: string;
  attackerClubId: string;
  defenderClubId: string;
  attackerMorale: MoraleCalculationInput;
  defenderMorale: MoraleCalculationInput;
  defenderHqStructuralHpBonusPct?: number;
  seasonStartsAtUtc?: string;
  seasonEndsAtUtc?: string;
  status?: 'SCHEDULED' | 'FROZEN' | 'OPEN';
}

export interface OpenSiegeResult {
  siegeId: string;
  windowUtc: MaterializedSiegeWindowUtc;
  snapshot: RulesetSnapshot;
  buildingsCreated: number;
}

export interface QueuedBotAttack {
  executorKind: 'WILDCARD_BOT' | 'SUBSTITUTE_BOT';
  executorId: string;
  attackerEnergy: number;
  attackIndex?: number;
}

export interface RunBotQueueParams {
  siegeId: string;
  attackerClubId: string;
  defenderClubId: string;
  bots: QueuedBotAttack[];
  defenderEnergyInputs?: DefenderEnergyInputs;
  redTrajectoryBuildingIds?: Set<string>;
  respectHumanPriority?: boolean;
  nowUtc?: string;
}

export interface RunBotQueueResult {
  skippedReason: 'HUMAN_LOCKS_ACTIVE' | null;
  expiredLocksReaped: number;
  results: CommitSiegeAttackResult[];
  salvos: CatapultSalvoPayload[];
}

export class CampaignScheduler {
  private readonly config: CampaignConfigBundle;
  private readonly onBroadcast?: (siegeId: string, event: CampaignServerEvent) => void;

  constructor(opts: {
    config: CampaignConfigBundle;
    onBroadcast?: (siegeId: string, event: CampaignServerEvent) => void;
  }) {
    this.config = opts.config;
    this.onBroadcast = opts.onBroadcast;
  }

  /**
   * Computes Europe/Madrid -> UTC siege windows (DST-safe: 38h spring / 39h standard / 40h autumn).
   */
  computeWeeklyWindowUtc(
    mondayLocalDate: string,
    ruleset: Pick<RulesetConfig, 'timezone' | 'windows'> = this.config.ruleset,
  ): MaterializedSiegeWindowUtc {
    return materializeSiegeWindowUtc(mondayLocalDate, ruleset);
  }

  openSiegeTx(db: SqliteDatabaseLike, params: OpenSiegeParams): OpenSiegeResult {
    const windowUtc = this.computeWeeklyWindowUtc(params.mondayLocalDate);
    const snapshot = buildRulesetSnapshot(this.config, params.division);
    const atkMorale = computeMoraleBonusPct(snapshot.morale, params.attackerMorale);
    const defMorale = computeMoraleBonusPct(snapshot.morale, params.defenderMorale);
    const hqBonusPct = params.defenderHqStructuralHpBonusPct ?? 0;

    return withImmediateTx(db, () => {
      const seasonStart = params.seasonStartsAtUtc ?? windowUtc.freezeAtUtc;
      const seasonEnd =
        params.seasonEndsAtUtc ??
        new Date(Date.parse(seasonStart) + snapshot.ruleset.seasonWeeks * 7 * 86_400_000).toISOString();

      db.prepare(
        `INSERT OR IGNORE INTO campaign_seasons (
           season_id, ruleset_version, timezone, season_weeks,
           starts_at_utc, ends_at_utc, status
         ) VALUES (?, ?, ?, ?, ?, ?, 'ACTIVE')`,
      ).run(
        params.seasonId,
        snapshot.version,
        snapshot.timezone,
        snapshot.ruleset.seasonWeeks,
        seasonStart,
        seasonEnd,
      );

      db.prepare(
        `INSERT INTO campaign_sieges (
           siege_id, season_id, week_number, division,
           attacker_club_id, defender_club_id, ruleset_snapshot,
           freeze_at_utc, opens_at_utc, closes_at_utc, status
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        params.siegeId,
        params.seasonId,
        params.weekNumber,
        params.division,
        params.attackerClubId,
        params.defenderClubId,
        JSON.stringify(snapshot),
        windowUtc.freezeAtUtc,
        windowUtc.opensAtUtc,
        windowUtc.closesAtUtc,
        params.status ?? 'OPEN',
      );

      const insertMorale = db.prepare(
        `INSERT INTO campaign_siege_morale_snapshots (
           siege_id, club_id, frozen_at_utc,
           participation_bonus_pct, objectives_bonus_pct, challenge_bonus_pct,
           total_bonus_pct, hq_structural_hp_bonus_pct, challenge_tier, snapshot_payload
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      );

      insertMorale.run(
        params.siegeId,
        params.attackerClubId,
        windowUtc.opensAtUtc,
        atkMorale.participationBonusPct,
        atkMorale.objectivesBonusPct,
        atkMorale.challengeBonusPct,
        atkMorale.totalBonusPct,
        0,
        params.attackerMorale.challengeTier,
        JSON.stringify(params.attackerMorale),
      );
      insertMorale.run(
        params.siegeId,
        params.defenderClubId,
        windowUtc.opensAtUtc,
        defMorale.participationBonusPct,
        defMorale.objectivesBonusPct,
        defMorale.challengeBonusPct,
        defMorale.totalBonusPct,
        Math.min(snapshot.morale.hqStructuralHpBonusCapPct, Math.max(0, hqBonusPct)),
        params.defenderMorale.challengeTier,
        JSON.stringify(params.defenderMorale),
      );

      const insertBuilding = db.prepare(
        `INSERT INTO campaign_siege_buildings (
           building_id, siege_id, owner_club_id, slot_index, model_key,
           variant, is_hq, max_hp, current_hp, points, distance_factor,
           aura_type, aura_value, version
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      );

      for (const b of snapshot.divisionConfig.buildings) {
        const effectiveMaxHp = computeHqMaxHp(b.maxHp, b.isHq, hqBonusPct, snapshot.morale);
        insertBuilding.run(
          `${params.siegeId}_${params.defenderClubId}_${b.slotIndex}`,
          params.siegeId,
          params.defenderClubId,
          b.slotIndex,
          b.modelKey,
          b.variant ?? null,
          b.isHq ? 1 : 0,
          effectiveMaxHp,
          effectiveMaxHp,
          b.points,
          b.distanceFactor,
          b.aura?.type ?? null,
          b.aura?.value ?? 0,
        );
      }

      return {
        siegeId: params.siegeId,
        windowUtc,
        snapshot,
        buildingsCreated: snapshot.divisionConfig.buildings.length,
      };
    });
  }

  /**
   * Executes queued bot attacks in strict deterministic order:
   * HUMAN (priority locks) -> WILDCARD_BOT -> SUBSTITUTE_BOT.
   */
  runBotQueueTx(db: SqliteDatabaseLike, params: RunBotQueueParams): RunBotQueueResult {
    const nowUtc = params.nowUtc ?? new Date().toISOString();

    const expiredLocksReaped = withImmediateTx(db, () => {
      const res = db
        .prepare(
          `UPDATE campaign_building_locks
              SET state = 'EXPIRED',
                  released_at_utc = ?
            WHERE siege_id = ?
              AND released_at_utc IS NULL
              AND (
                hard_lock_expires_at_utc <= ?
                OR grace_expires_at_utc <= ?
                OR (reconnect_grace_until_utc IS NOT NULL AND reconnect_grace_until_utc <= ?)
                OR (salvo_grace_until_utc IS NOT NULL AND salvo_grace_until_utc <= ?)
              )`,
        )
        .run(nowUtc, params.siegeId, nowUtc, nowUtc, nowUtc, nowUtc);
      return Number(res.changes);
    });

    if (params.respectHumanPriority !== false) {
      const activeHuman = db
        .prepare(
          `SELECT COUNT(*) AS cnt
             FROM campaign_building_locks
            WHERE siege_id = ?
              AND attacker_club_id = ?
              AND executor_kind = 'HUMAN'
              AND released_at_utc IS NULL`,
        )
        .get(params.siegeId, params.attackerClubId);
      if (Number(activeHuman?.cnt ?? 0) > 0) {
        return { skippedReason: 'HUMAN_LOCKS_ACTIVE', expiredLocksReaped, results: [], salvos: [] };
      }
    }

    const siegeRow = db
      .prepare('SELECT ruleset_snapshot FROM campaign_sieges WHERE siege_id = ?')
      .get(params.siegeId);
    if (!siegeRow) {
      throw new Error(`Siege not found: ${params.siegeId}`);
    }
    const snapshot = JSON.parse(String(siegeRow.ruleset_snapshot)) as RulesetSnapshot;

    const sortedBots = [...params.bots].sort((a, b) => {
      const rDiff = EXECUTION_ORDER_RANK[a.executorKind] - EXECUTION_ORDER_RANK[b.executorKind];
      if (rDiff !== 0) return rDiff;
      const idDiff = a.executorId.localeCompare(b.executorId);
      if (idDiff !== 0) return idDiff;
      return (a.attackIndex ?? 0) - (b.attackIndex ?? 0);
    });

    const assignedThisWave = new Set<string>();
    const results: CommitSiegeAttackResult[] = [];
    const salvos: CatapultSalvoPayload[] = [];

    for (const bot of sortedBots) {
      const buildingRows = db
        .prepare(
          `SELECT b.building_id, b.slot_index, b.model_key, b.variant, b.is_hq,
                  b.max_hp, b.current_hp, b.points, b.distance_factor,
                  b.aura_type, b.aura_value,
                  EXISTS (
                    SELECT 1 FROM campaign_building_locks l
                     WHERE l.building_id = b.building_id AND l.released_at_utc IS NULL
                  ) AS is_locked
             FROM campaign_siege_buildings b
            WHERE b.siege_id = ? AND b.owner_club_id = ?
            ORDER BY b.slot_index ASC`,
        )
        .all(params.siegeId, params.defenderClubId);

      const candidates: TargetBuildingState[] = buildingRows.map((row) => ({
        buildingId: String(row.building_id),
        slotIndex: Number(row.slot_index),
        modelKey: String(row.model_key),
        variant: row.variant === null ? null : String(row.variant),
        isHq: Number(row.is_hq) === 1,
        maxHp: Number(row.max_hp),
        currentHp: Number(row.current_hp),
        points: Number(row.points),
        distanceFactor: Number(row.distance_factor),
        auraType: row.aura_type === 'ADJACENT_MITIGATION_PCT' ? 'ADJACENT_MITIGATION_PCT' : null,
        auraValue: Number(row.aura_value),
        isLocked: Number(row.is_locked) === 1,
        isRedTrajectory: params.redTrajectoryBuildingIds?.has(String(row.building_id)) ?? false,
        isAssignedThisWave: assignedThisWave.has(String(row.building_id)),
      }));

      const selection = selectBotTarget(
        snapshot.combatCurve,
        bot.executorKind,
        bot.attackerEnergy,
        candidates,
      );
      const idempotencyKey = `bot:${params.siegeId}:${bot.executorKind}:${bot.executorId}:${bot.attackIndex ?? 0}`;

      if (!selection.target) {
        const fallbackTargetId =
          selection.fallbackOutcome === 'NO_VALID_TARGET_LOW_ENERGY'
            ? (candidates.find((c) => c.currentHp > 0 && !c.isLocked)?.buildingId ?? null)
            : null;
        results.push(
          commitSiegeAttackTx(db, {
            siegeId: params.siegeId,
            buildingId: fallbackTargetId,
            idempotencyKey,
            attackerClubId: params.attackerClubId,
            defenderClubId: params.defenderClubId,
            executorKind: bot.executorKind,
            executorId: bot.executorId,
            attackerEnergy: bot.attackerEnergy,
            defenderEnergyInputs: params.defenderEnergyInputs,
            nowUtc,
          }),
        );
        continue;
      }

      const lock = acquireBuildingLockTx(db, {
        siegeId: params.siegeId,
        buildingId: selection.target.buildingId,
        attackerClubId: params.attackerClubId,
        executorKind: bot.executorKind,
        executorId: bot.executorId,
        nowUtc,
      });

      const res = commitSiegeAttackTx(db, {
        siegeId: params.siegeId,
        buildingId: selection.target.buildingId,
        idempotencyKey,
        attackerClubId: params.attackerClubId,
        defenderClubId: params.defenderClubId,
        executorKind: bot.executorKind,
        executorId: bot.executorId,
        attackerEnergy: bot.attackerEnergy,
        defenderEnergyInputs: params.defenderEnergyInputs,
        lockId: lock.lockId,
        nowUtc,
      });
      assignedThisWave.add(selection.target.buildingId);
      results.push(res);

      if (!res.idempotentReplay && res.resolution.fallbackOutcome === null) {
        const salvo = buildDeterministicCatapultSalvo({
          attackId: res.attackId,
          idempotencyKey,
          attackerType: bot.executorKind,
          attackerClubId: params.attackerClubId,
          targetBuildingId: selection.target.buildingId,
          distanceFactor: selection.target.distanceFactor,
          shotsFired: res.resolution.shotsFired,
          launchAtUtc: res.committedAtUtc,
        });
        salvos.push(salvo);
        this.onBroadcast?.(
          params.siegeId,
          makeCampaignEnvelope('campaign.catapult.salvo_launched', params.siegeId, salvo, res.committedAtUtc),
        );
      }
    }

    return { skippedReason: null, expiredLocksReaped, results, salvos };
  }

  closeDueSieges(
    db: SqliteDatabaseLike,
    nowUtc: string = new Date().toISOString(),
    opts?: { forceExpireActive?: boolean },
  ): CloseSiegeResult[] {
    const dueRows = db
      .prepare(
        `SELECT siege_id
           FROM campaign_sieges
          WHERE status IN ('OPEN', 'RESOLVING')
            AND closes_at_utc <= ?
          ORDER BY closes_at_utc ASC`,
      )
      .all(nowUtc);

    const closedResults: CloseSiegeResult[] = [];
    for (const row of dueRows) {
      const siegeId = String(row.siege_id);
      const closed = closeSiegeTx(db, {
        siegeId,
        forceExpireActive: opts?.forceExpireActive ?? true,
        nowUtc,
      });
      closedResults.push(closed);
      this.onBroadcast?.(
        siegeId,
        makeCampaignEnvelope(
          'campaign.siege.closed',
          siegeId,
          {
            siegeId: closed.siegeId,
            status: 'CLOSED',
            attackerPoints: closed.attackerPoints,
            defenderPoints: closed.defenderPoints,
            winnerClubId: closed.winnerClubId,
            expiredLocks: closed.expiredLocks,
            closedAtUtc: closed.closedAtUtc,
          },
          closed.closedAtUtc,
        ),
      );
    }
    return closedResults;
  }
}
