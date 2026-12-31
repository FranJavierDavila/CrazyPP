import type { ExecutorKind } from '../configLoader.ts';
import type { SqliteDatabaseLike } from '../sqliteTypes.ts';

export type CampaignAuthAction =
  | 'LOCK_ACQUIRE'
  | 'ATTACK_COMMIT'
  | 'CATAPULT_CHARGE'
  | 'LAYOUT_UPDATE';

export interface CampaignAuthRequest {
  siegeId: string;
  clubId: string;
  executorKind: ExecutorKind;
  executorId: string;
  action: CampaignAuthAction;
  nowUtc: string;
}

export type CampaignAuthDecision =
  | { ok: true }
  | { ok: false; reason: string };

export interface CampaignAuthVerifier {
  authorizeActor(req: CampaignAuthRequest): CampaignAuthDecision;
}

/**
 * Authoritative SQLite verifier enforcing:
 *  - Club belongs to the referenced siege (attacker or defender).
 *  - HUMAN actors and LAYOUT_UPDATE belong to `clubId`, are active, and cleared
 *    the anti-mercenary grace window (`eligible_after_utc <= nowUtc`).
 *  - Server-dispatched bots (`WILDCARD_BOT`, `SUBSTITUTE_BOT`) are allowed for
 *    combat actions only (never `LAYOUT_UPDATE`).
 */
export class SqliteMembershipAuthVerifier implements CampaignAuthVerifier {
  private readonly db: SqliteDatabaseLike;

  constructor(db: SqliteDatabaseLike) {
    this.db = db;
  }

  authorizeActor(req: CampaignAuthRequest): CampaignAuthDecision {
    const siege = this.db
      .prepare(
        `SELECT attacker_club_id, defender_club_id
           FROM campaign_sieges
          WHERE siege_id = ?`,
      )
      .get(req.siegeId);
    if (!siege) {
      return { ok: false, reason: `Siege not found: ${req.siegeId}` };
    }
    const atk = String(siege.attacker_club_id);
    const def = String(siege.defender_club_id);
    if (req.clubId !== atk && req.clubId !== def) {
      return { ok: false, reason: `Club ${req.clubId} is not part of siege ${req.siegeId}` };
    }

    if (req.executorKind !== 'HUMAN') {
      if (req.action === 'LAYOUT_UPDATE') {
        return { ok: false, reason: 'Only HUMAN club members may update prep layout' };
      }
      return { ok: true };
    }

    const row = this.db
      .prepare(
        `SELECT active, eligible_after_utc
           FROM campaign_club_memberships
          WHERE club_id = ? AND player_id = ? AND active = 1`,
      )
      .get(req.clubId, req.executorId);
    if (!row) {
      return {
        ok: false,
        reason: `Player ${req.executorId} is not an active member of club ${req.clubId}`,
      };
    }

    const eligibleAfterUtc = String(row.eligible_after_utc);
    if (req.nowUtc < eligibleAfterUtc) {
      return {
        ok: false,
        reason: `Player ${req.executorId} is still inside anti-mercenary grace until ${eligibleAfterUtc}`,
      };
    }

    return { ok: true };
  }
}
