import type { ChallengeTier, DivisionNumber, ExecutorKind, FallbackOutcome } from './configLoader.ts';
import type { HoldEventReason, HoldState } from './reconnectHoldController.ts';

/**
 * Shared Campaign of Clubs v1.2.0 contracts and type aliases.
 *
 * Alignment notes (verified against hub/src/lib/club-types.ts):
 *  - CampaignDivision (1..5, 5 lowest) matches ClubDivision.
 *  - CAMPAIGN_TEAM_SLOTS (10) matches CLUB_MAX_MEMBERS (10).
 *  - All entity IDs are TEXT strings compatible with Hub records.
 *  - Zero Node.js runtime imports: safe for server, Hub UI, and WebXR clients.
 */

export const CAMPAIGN_VERSION = '1.2.0' as const;
export const CAMPAIGN_TIMEZONE = 'Europe/Madrid' as const;
export const CAMPAIGN_TEAM_SLOTS = 10 as const;

export type CampaignDivision = DivisionNumber;
export type CampaignClubId = string;
export type CampaignPlayerId = string;
export type CampaignSiegeId = string;
export type CampaignBuildingId = string;
export type CampaignLockId = string;
export type CampaignSeasonId = string;
export type CampaignAttackId = string;
export type UtcIsoString = string;

export type SiegeStatus = 'SCHEDULED' | 'FROZEN' | 'OPEN' | 'RESOLVING' | 'CLOSED';
export type BuildingDamageVisualState = 'INTACT' | 'DAMAGED' | 'CRITICAL' | 'DESTROYED';

export const DEFAULT_CRITICAL_HP_RATIO = 0.35;

export function computeBuildingVisualState(
  currentHp: number,
  maxHp: number,
  criticalThresholdRatio: number = DEFAULT_CRITICAL_HP_RATIO,
): BuildingDamageVisualState {
  if (!(currentHp > 0)) return 'DESTROYED';
  const ratio = maxHp > 0 ? currentHp / maxHp : 1;
  if (ratio <= criticalThresholdRatio) return 'CRITICAL';
  if (currentHp < maxHp) return 'DAMAGED';
  return 'INTACT';
}

/**
 * Audit Finding A11 bridge:
 * SQLite table `campaign_building_locks.state` CHECK allows
 * ('ACTIVE', 'RECONNECT_HOLD', 'COMMITTED', 'RELEASED', 'EXPIRED'),
 * while runtime HoldState and WS events also expose 'SALVO_GRACE'.
 * We map 'SALVO_GRACE' <-> ('RECONNECT_HOLD', salvo_grace_until_utc != NULL) losslessly.
 */
export type PersistedLockState =
  | 'ACTIVE'
  | 'RECONNECT_HOLD'
  | 'COMMITTED'
  | 'RELEASED'
  | 'EXPIRED';

export type RuntimeLockState = HoldState;

export function toPersistedLockState(state: RuntimeLockState): PersistedLockState {
  if (state === 'SALVO_GRACE') return 'RECONNECT_HOLD';
  return state;
}

export function fromPersistedLockState(
  state: PersistedLockState,
  salvoGraceUntilUtc: UtcIsoString | null,
): RuntimeLockState {
  if (state === 'RECONNECT_HOLD' && salvoGraceUntilUtc !== null) {
    return 'SALVO_GRACE';
  }
  return state;
}

// ----------------------------------------------------------------------------
// WebSocket Envelope & Error Codes (docs/campaign/contracts/ws-events-v1.2.md)
// ----------------------------------------------------------------------------

export type CampaignWsErrorCode =
  | 'BUILDING_LOCKED'
  | 'SIEGE_CLOSED'
  | 'OPTIMISTIC_CONCURRENCY'
  | 'INVALID_PAYLOAD'
  | 'UNAUTHORIZED';

export interface CampaignWsEnvelope<T extends string, P> {
  t: T;
  v: typeof CAMPAIGN_VERSION;
  tsUtc: UtcIsoString;
  siegeId: CampaignSiegeId;
  payload: P;
}

// ----------------------------------------------------------------------------
// Shared View Models
// ----------------------------------------------------------------------------

export interface MoraleSnapshotView {
  clubId: CampaignClubId;
  frozenAtUtc: UtcIsoString;
  participationBonusPct: number;
  objectivesBonusPct: number;
  challengeBonusPct: number;
  totalBonusPct: number;
  hqStructuralHpBonusPct: number;
  challengeTier: ChallengeTier;
}

export interface SiegeBuildingSnapshot {
  buildingId: CampaignBuildingId;
  ownerClubId: CampaignClubId;
  slotIndex: number;
  modelKey: string;
  variant: string | null;
  isHq: boolean;
  maxHp: number;
  currentHp: number;
  points: number;
  distanceFactor: number;
  auraType: 'ADJACENT_MITIGATION_PCT' | null;
  auraValue: number;
  version: number;
  destroyedAtUtc: UtcIsoString | null;
}

export interface ActiveLockSnapshot {
  lockId: CampaignLockId;
  buildingId: CampaignBuildingId;
  attackerClubId: CampaignClubId;
  executorKind: ExecutorKind;
  executorId: string;
  state: RuntimeLockState;
  acquiredAtUtc: UtcIsoString;
  lastHeartbeatUtc: UtcIsoString;
  reconnectGraceUntilUtc: UtcIsoString | null;
  salvoGraceUntilUtc: UtcIsoString | null;
  graceExpiresAtUtc: UtcIsoString;
  hardLockExpiresAtUtc: UtcIsoString;
}

// ----------------------------------------------------------------------------
// Client -> Server Event Payloads
// ----------------------------------------------------------------------------

export interface LockAcquirePayload {
  buildingId: CampaignBuildingId;
  attackerClubId: CampaignClubId;
  executorKind: ExecutorKind;
  executorId: string;
}

export interface LockHeartbeatPayload {
  lockId: CampaignLockId;
  buildingId: CampaignBuildingId;
}

export interface LockReleasePayload {
  lockId: CampaignLockId;
  buildingId: CampaignBuildingId;
}

export interface AttackCommitPayload {
  idempotencyKey: string;
  buildingId: CampaignBuildingId | null;
  lockId?: CampaignLockId;
  attackerClubId: CampaignClubId;
  defenderClubId: CampaignClubId;
  executorKind: ExecutorKind;
  executorId: string;
  attackerEnergy: number;
  optionalMicroAim?: { angleDeg: number };
}

export interface ReconnectResumePayload {
  lockId: CampaignLockId;
  buildingId: CampaignBuildingId;
  executorId: string;
}

export interface SiegeSubscribePayload {
  siegeId: CampaignSiegeId;
}

export type CampaignClientEvent =
  | CampaignWsEnvelope<'campaign.lock.acquire', LockAcquirePayload>
  | CampaignWsEnvelope<'campaign.lock.heartbeat', LockHeartbeatPayload>
  | CampaignWsEnvelope<'campaign.lock.release', LockReleasePayload>
  | CampaignWsEnvelope<'campaign.attack.commit', AttackCommitPayload>
  | CampaignWsEnvelope<'campaign.reconnect.resume', ReconnectResumePayload>
  | CampaignWsEnvelope<'campaign.siege.subscribe', SiegeSubscribePayload>;

// ----------------------------------------------------------------------------
// Server -> Client Event Payloads
// ----------------------------------------------------------------------------

export interface SiegeSnapshotPayload {
  status: SiegeStatus;
  division: CampaignDivision;
  rulesetVersion: string;
  attackerClubId: CampaignClubId;
  defenderClubId: CampaignClubId;
  freezeAtUtc: UtcIsoString;
  opensAtUtc: UtcIsoString;
  closesAtUtc: UtcIsoString;
  attackerPoints: number;
  defenderPoints: number;
  winnerClubId: CampaignClubId | null;
  moraleSnapshot: MoraleSnapshotView[];
  buildings: SiegeBuildingSnapshot[];
  activeLocks: ActiveLockSnapshot[];
}

export interface LockAcquiredPayload {
  lockId: CampaignLockId;
  buildingId: CampaignBuildingId;
  attackerClubId: CampaignClubId;
  executorKind: ExecutorKind;
  executorId: string;
  acquiredAtUtc: UtcIsoString;
  graceExpiresAtUtc: UtcIsoString;
  hardLockExpiresAtUtc: UtcIsoString;
}

export interface LockHoldPayload {
  lockId: CampaignLockId;
  buildingId: CampaignBuildingId;
  state: 'RECONNECT_HOLD' | 'SALVO_GRACE';
  reason: HoldEventReason;
  reconnectGraceUntilUtc: UtcIsoString | null;
  salvoGraceUntilUtc: UtcIsoString | null;
  hardLockExpiresAtUtc: UtcIsoString;
}

export interface LockResumedPayload {
  lockId: CampaignLockId;
  buildingId: CampaignBuildingId;
  resumedAtUtc: UtcIsoString;
  hardLockExpiresAtUtc: UtcIsoString;
}

export interface LockReleasedPayload {
  lockId: CampaignLockId;
  buildingId: CampaignBuildingId;
  state: 'COMMITTED' | 'RELEASED' | 'EXPIRED';
  reason: HoldEventReason;
  releasedAtUtc: UtcIsoString;
}

export interface AttackCommittedPayload {
  attackId: CampaignAttackId;
  idempotentReplay: boolean;
  executorKind: ExecutorKind;
  executionOrderRank: 1 | 2 | 3;
  buildingId: CampaignBuildingId | null;
  shotsFired: number;
  defenderEnergy: number;
  defenderEnergyDisabled: boolean;
  moraleBonusPct: number;
  effectiveMitigationPct: number;
  rawDamage: number;
  effectiveDamage: number;
  hpBefore: number;
  hpAfter: number;
  buildingDestroyed: boolean;
  pointsAwarded: number;
  fallbackOutcome: FallbackOutcome | null;
  committedAtUtc: UtcIsoString;
}

export interface SiegeClosedPayload {
  siegeId: CampaignSiegeId;
  status: 'CLOSED';
  attackerPoints: number;
  defenderPoints: number;
  winnerClubId: CampaignClubId | null;
  expiredLocks: number;
  closedAtUtc: UtcIsoString;
}

export interface CampaignErrorPayload {
  code: CampaignWsErrorCode;
  message: string;
  retryable: boolean;
  buildingId?: CampaignBuildingId;
  lockId?: CampaignLockId;
}

export type CampaignServerEvent =
  | CampaignWsEnvelope<'campaign.siege.snapshot', SiegeSnapshotPayload>
  | CampaignWsEnvelope<'campaign.lock.acquired', LockAcquiredPayload>
  | CampaignWsEnvelope<'campaign.lock.hold', LockHoldPayload>
  | CampaignWsEnvelope<'campaign.lock.resumed', LockResumedPayload>
  | CampaignWsEnvelope<'campaign.lock.released', LockReleasedPayload>
  | CampaignWsEnvelope<'campaign.attack.committed', AttackCommittedPayload>
  | CampaignWsEnvelope<'campaign.siege.closed', SiegeClosedPayload>
  | CampaignWsEnvelope<'campaign.error', CampaignErrorPayload>;

export function makeCampaignEnvelope<T extends string, P>(
  t: T,
  siegeId: CampaignSiegeId,
  payload: P,
  tsUtc: UtcIsoString = new Date().toISOString(),
): CampaignWsEnvelope<T, P> {
  return { t, v: CAMPAIGN_VERSION, tsUtc, siegeId, payload };
}
