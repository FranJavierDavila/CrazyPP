import crypto from 'node:crypto';
import type {
  DivisionNumber,
  RewardsSeasonConfig,
  RulesetConfig,
} from '../configLoader.ts';
import { SiegeClosedError, withImmediateTx } from '../commitSiegeAttackTx.ts';
import type { BuildingPlacementSlot } from '../sharedTypes.ts';
import type { SqliteDatabaseLike } from '../sqliteTypes.ts';

export const PREP_LAYOUT_LIMITS = Object.freeze({
  minX: -0.56,
  maxX: 0.56,
  minZ: -0.84,
  maxZ: -0.10,
});

export interface ClubLeagueEntry {
  clubId: string;
  name: string;
  division: DivisionNumber;
  activeMemberIds: string[];
  seasonPoints: number;
  consecutiveInactiveWeeks?: number;
}

export interface WeeklyClubPairing {
  division: DivisionNumber;
  attackerClubId: string;
  defenderClubId: string;
  isNpcBye: boolean;
}

export function pairDivisionClubsForWeek(
  clubs: ClubLeagueEntry[],
  division: DivisionNumber,
): WeeklyClubPairing[] {
  const sorted = clubs
    .filter((c) => c.division === division)
    .sort((a, b) => b.seasonPoints - a.seasonPoints || a.clubId.localeCompare(b.clubId));

  const pairings: WeeklyClubPairing[] = [];
  for (let i = 0; i < sorted.length; i += 2) {
    const a = sorted[i];
    const b = sorted[i + 1];
    if (b) {
      pairings.push({
        division,
        attackerClubId: a.clubId,
        defenderClubId: b.clubId,
        isNpcBye: false,
      });
    } else {
      pairings.push({
        division,
        attackerClubId: a.clubId,
        defenderClubId: `npc_div_${division}`,
        isNpcBye: true,
      });
    }
  }
  return pairings;
}

export interface ClubWeeklyMatchOutcome {
  clubId: string;
  division: DivisionNumber;
  priorSeasonPoints: number;
  outcome: 'WIN' | 'DRAW' | 'LOSS' | 'NO_ROSTER';
  priorConsecutiveInactiveWeeks?: number;
}

export interface ClubStandingAdjustment {
  clubId: string;
  previousDivision: DivisionNumber;
  nextDivision: DivisionNumber;
  movement: 'PROMOTED' | 'RELEGATED' | 'STAY';
  pointsDelta: number;
  newSeasonPoints: number;
  consecutiveInactiveWeeks: number;
  inactivityFlagged: boolean;
}

export function computeWeeklyStandingsAndPromotions(
  outcomes: ClubWeeklyMatchOutcome[],
  ruleset: Pick<RulesetConfig, 'scoring' | 'inactivity' | 'promotionRelegation'>,
): ClubStandingAdjustment[] {
  const byDivision = new Map<DivisionNumber, ClubWeeklyMatchOutcome[]>();
  for (const o of outcomes) {
    let list = byDivision.get(o.division);
    if (!list) {
      list = [];
      byDivision.set(o.division, list);
    }
    list.push(o);
  }

  const results: ClubStandingAdjustment[] = [];
  for (const [division, group] of byDivision.entries()) {
    const ranked = group
      .map((o) => {
        const pointsDelta =
          o.outcome === 'WIN'
            ? ruleset.scoring.win
            : o.outcome === 'DRAW'
              ? ruleset.scoring.draw
              : o.outcome === 'LOSS'
                ? ruleset.scoring.loss
                : ruleset.inactivity.noRosterPoints;
        const consecutiveInactiveWeeks =
          o.outcome === 'NO_ROSTER' ? (o.priorConsecutiveInactiveWeeks ?? 0) + 1 : 0;
        return {
          ...o,
          pointsDelta,
          newSeasonPoints: o.priorSeasonPoints + pointsDelta,
          consecutiveInactiveWeeks,
          inactivityFlagged:
            consecutiveInactiveWeeks >= ruleset.inactivity.consecutiveWeeksBeforeFlag,
        };
      })
      .sort(
        (a, b) =>
          b.newSeasonPoints - a.newSeasonPoints || a.clubId.localeCompare(b.clubId),
      );

    const pr = ruleset.promotionRelegation;
    const isFull = ranked.length >= pr.minFullGroupSize;
    const upCount = isFull ? pr.fullGroupUp : pr.smallGroupUp;
    const downCount = isFull ? pr.fullGroupDown : pr.smallGroupDown;

    for (let i = 0; i < ranked.length; i++) {
      const r = ranked[i];
      let nextDivision: DivisionNumber = division;
      let movement: 'PROMOTED' | 'RELEGATED' | 'STAY' = 'STAY';

      if (i < upCount && division > 1) {
        nextDivision = (division - 1) as DivisionNumber;
        movement = 'PROMOTED';
      } else if (i >= ranked.length - downCount && ranked.length > upCount && division < 5) {
        nextDivision = (division + 1) as DivisionNumber;
        movement = 'RELEGATED';
      }

      results.push({
        clubId: r.clubId,
        previousDivision: division,
        nextDivision,
        movement,
        pointsDelta: r.pointsDelta,
        newSeasonPoints: r.newSeasonPoints,
        consecutiveInactiveWeeks: r.consecutiveInactiveWeeks,
        inactivityFlagged: r.inactivityFlagged,
      });
    }
  }
  return results;
}

export interface GrantSeasonRewardParams {
  seasonId: string;
  clubId: string;
  playerId: string | null;
  lane: keyof RewardsSeasonConfig['lanes'];
  badgeCode: string;
  requestedVrXp: number;
  weekStartsAtUtc: string;
  weekEndsAtUtc: string;
  rewardsConfig: RewardsSeasonConfig;
  grantedAtUtc?: string;
}

export interface GrantSeasonRewardResult {
  rewardId: string;
  vrXpAwarded: number;
  weeklyRemainingCap: number;
  competitiveEffect: 0;
}

/**
 * Audit A8: enforces both zero pay-to-win (`competitive_effect = 0`) and
 * cross-row weekly VR XP aggregate cap (`<= weeklyVrXpCap = 1500`) inside BEGIN IMMEDIATE.
 */
export function grantSeasonRewardsTx(
  db: SqliteDatabaseLike,
  params: GrantSeasonRewardParams,
): GrantSeasonRewardResult {
  const grantedAtUtc = params.grantedAtUtc ?? new Date().toISOString();
  const normalizedBadge = params.badgeCode.trim().toUpperCase();
  if (!normalizedBadge) {
    throw new Error('badgeCode must be non-empty');
  }
  const safeRequested = Math.max(0, Math.floor(params.requestedVrXp));

  return withImmediateTx(db, () => {
    let vrXpAwarded = Math.min(safeRequested, params.rewardsConfig.weeklyVrXpCap);
    let weeklyRemainingCap = params.rewardsConfig.weeklyVrXpCap - vrXpAwarded;

    if (params.playerId) {
      const sumRow = db
        .prepare(
          `SELECT COALESCE(SUM(vr_xp_awarded), 0) AS total_xp
             FROM campaign_season_rewards
            WHERE player_id = ?
              AND granted_at_utc >= ?
              AND granted_at_utc < ?`,
        )
        .get(params.playerId, params.weekStartsAtUtc, params.weekEndsAtUtc);
      const alreadyGranted = Number(sumRow?.total_xp ?? 0);
      const available = Math.max(0, params.rewardsConfig.weeklyVrXpCap - alreadyGranted);
      vrXpAwarded = Math.min(safeRequested, available);
      weeklyRemainingCap = Math.max(0, available - vrXpAwarded);
    }

    const rewardId = `rew_${crypto.randomUUID()}`;
    db.prepare(
      `INSERT INTO campaign_season_rewards (
         reward_id, season_id, club_id, player_id, lane,
         badge_code, vr_xp_awarded, competitive_effect, granted_at_utc
       ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)`,
    ).run(
      rewardId,
      params.seasonId,
      params.clubId,
      params.playerId,
      params.lane,
      normalizedBadge,
      vrXpAwarded,
      grantedAtUtc,
    );

    return {
      rewardId,
      vrXpAwarded,
      weeklyRemainingCap,
      competitiveEffect: 0,
    };
  });
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export function savePrepLayoutTx(
  db: SqliteDatabaseLike,
  params: {
    siegeId: string;
    clubId: string;
    playerId: string;
    placements: BuildingPlacementSlot[];
    nowUtc?: string;
  },
): { placements: BuildingPlacementSlot[]; updatedAtUtc: string } {
  const nowUtc = params.nowUtc ?? new Date().toISOString();
  return withImmediateTx(db, () => {
    const siege = db
      .prepare('SELECT status, freeze_at_utc FROM campaign_sieges WHERE siege_id = ?')
      .get(params.siegeId);
    if (!siege) {
      throw new Error(`Siege not found: ${params.siegeId}`);
    }
    const status = String(siege.status);
    const freezeAtUtc = String(siege.freeze_at_utc);
    if (status !== 'SCHEDULED' || nowUtc >= freezeAtUtc) {
      throw new SiegeClosedError(
        `Prep layout is frozen for siege ${params.siegeId} (status=${status}, freezeAtUtc=${freezeAtUtc})`,
      );
    }

    const normalized: BuildingPlacementSlot[] = params.placements.map((p) => ({
      slotIndex: Math.max(0, Math.floor(p.slotIndex)),
      modelKey: p.modelKey.trim(),
      posX: Number(clamp(p.posX, PREP_LAYOUT_LIMITS.minX, PREP_LAYOUT_LIMITS.maxX).toFixed(4)),
      posZ: Number(clamp(p.posZ, PREP_LAYOUT_LIMITS.minZ, PREP_LAYOUT_LIMITS.maxZ).toFixed(4)),
    }));

    const upsert = db.prepare(
      `INSERT INTO campaign_club_layouts (
         siege_id, club_id, slot_index, model_key, pos_x, pos_z,
         updated_by_player_id, updated_at_utc
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(siege_id, club_id, slot_index) DO UPDATE SET
         model_key = excluded.model_key,
         pos_x = excluded.pos_x,
         pos_z = excluded.pos_z,
         updated_by_player_id = excluded.updated_by_player_id,
         updated_at_utc = excluded.updated_at_utc`,
    );

    for (const p of normalized) {
      upsert.run(
        params.siegeId,
        params.clubId,
        p.slotIndex,
        p.modelKey,
        p.posX,
        p.posZ,
        params.playerId,
        nowUtc,
      );
    }

    return { placements: normalized, updatedAtUtc: nowUtc };
  });
}

export function loadPrepLayout(
  db: SqliteDatabaseLike,
  siegeId: string,
  clubId: string,
): BuildingPlacementSlot[] {
  const rows = db
    .prepare(
      `SELECT slot_index, model_key, pos_x, pos_z
         FROM campaign_club_layouts
        WHERE siege_id = ? AND club_id = ?
        ORDER BY slot_index ASC`,
    )
    .all(siegeId, clubId);
  return rows.map((r) => ({
    slotIndex: Number(r.slot_index),
    modelKey: String(r.model_key),
    posX: Number(r.pos_x),
    posZ: Number(r.pos_z),
  }));
}
