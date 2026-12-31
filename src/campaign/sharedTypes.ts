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
export type CatapultSalvoPhase = 'IDLE' | 'CHARGING' | 'FIRING' | 'IN_FLIGHT' | 'IMPACT';

export const DEFAULT_CRITICAL_HP_RATIO = 0.35;
export const CATAPULT_MIN_FLIGHT_MS = 600;
export const CATAPULT_MAX_FLIGHT_MS = 900;
export const CATAPULT_DEFAULT_ARC_HEIGHT_M = 1.35;

/**
 * Deterministically maps building distanceFactor into [600, 900] ms flight time.
 */
export function computeSalvoFlightDurationMs(distanceFactor: number): number {
  const d = Number.isFinite(distanceFactor) ? distanceFactor : 1.0;
  const ratio = Math.max(0, Math.min(1, (d - 0.5) / 1.0));
  return Math.max(
    CATAPULT_MIN_FLIGHT_MS,
    Math.min(CATAPULT_MAX_FLIGHT_MS, Math.round(CATAPULT_MIN_FLIGHT_MS + ratio * (CATAPULT_MAX_FLIGHT_MS - CATAPULT_MIN_FLIGHT_MS))),
  );
}

export function buildDeterministicCatapultSalvo(params: {
  attackId: CampaignAttackId;
  idempotencyKey: string;
  attackerType: ExecutorKind;
  attackerClubId: CampaignClubId;
  targetBuildingId: CampaignBuildingId;
  distanceFactor: number;
  shotsFired: number;
  launchAtUtc: UtcIsoString;
  arcHeightM?: number;
}): CatapultSalvoPayload {
  const flightDurationMs = computeSalvoFlightDurationMs(params.distanceFactor);
  const impactAtUtc = new Date(Date.parse(params.launchAtUtc) + flightDurationMs).toISOString();
  return {
    salvoId: `salvo_${params.attackId}`,
    attackId: params.attackId,
    idempotencyKey: params.idempotencyKey,
    attackerType: params.attackerType,
    attackerClubId: params.attackerClubId,
    targetBuildingId: params.targetBuildingId,
    originAnchor: `catapult_${params.attackerClubId}:fx_anchor_muzzle`,
    targetAnchor: `building_${params.targetBuildingId}:impact_center`,
    flightDurationMs,
    arcHeightM: params.arcHeightM ?? CATAPULT_DEFAULT_ARC_HEIGHT_M,
    shotsFired: params.shotsFired,
    launchAtUtc: params.launchAtUtc,
    impactAtUtc,
    phase: 'IN_FLIGHT',
  };
}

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

export interface BuildingPlacementSlot {
  slotIndex: number;
  modelKey: string;
  posX: number;
  posZ: number;
}

export interface LayoutUpdatePayload {
  clubId: CampaignClubId;
  playerId: CampaignPlayerId;
  placements: BuildingPlacementSlot[];
}

export interface LayoutUpdatedPayload {
  clubId: CampaignClubId;
  placements: BuildingPlacementSlot[];
  updatedAtUtc: UtcIsoString;
}

export interface CatapultChargePayload {
  lockId: CampaignLockId;
  buildingId: CampaignBuildingId;
  executorKind: ExecutorKind;
  executorId: string;
}

export type CampaignClientEvent =
  | CampaignWsEnvelope<'campaign.lock.acquire', LockAcquirePayload>
  | CampaignWsEnvelope<'campaign.lock.heartbeat', LockHeartbeatPayload>
  | CampaignWsEnvelope<'campaign.lock.release', LockReleasePayload>
  | CampaignWsEnvelope<'campaign.attack.commit', AttackCommitPayload>
  | CampaignWsEnvelope<'campaign.reconnect.resume', ReconnectResumePayload>
  | CampaignWsEnvelope<'campaign.siege.subscribe', SiegeSubscribePayload>
  | CampaignWsEnvelope<'campaign.catapult.charge', CatapultChargePayload>
  | CampaignWsEnvelope<'campaign.layout.update', LayoutUpdatePayload>;

// ----------------------------------------------------------------------------
// Server -> Client Event Payloads
// ----------------------------------------------------------------------------

export interface CatapultSalvoPayload {
  salvoId: string;
  attackId: CampaignAttackId;
  idempotencyKey: string;
  attackerType: ExecutorKind;
  attackerClubId: CampaignClubId;
  targetBuildingId: CampaignBuildingId;
  originAnchor: string;
  targetAnchor: string;
  flightDurationMs: number;
  arcHeightM: number;
  shotsFired: number;
  launchAtUtc: UtcIsoString;
  impactAtUtc: UtcIsoString;
  phase: 'IN_FLIGHT';
}

export interface CatapultChargingPayload {
  lockId: CampaignLockId;
  buildingId: CampaignBuildingId;
  executorKind: ExecutorKind;
  executorId: string;
  phase: 'CHARGING';
  chargingAtUtc: UtcIsoString;
}

export interface CatapultSalvoResolvedPayload {
  salvoId: string;
  attackId: CampaignAttackId;
  idempotencyKey: string;
  attackerType: ExecutorKind;
  targetBuildingId: CampaignBuildingId;
  phase: 'IMPACT';
  effectiveDamage: number;
  hpBefore: number;
  hpAfter: number;
  buildingDestroyed: boolean;
  pointsAwarded: number;
  impactAtUtc: UtcIsoString;
  resolvedAtUtc: UtcIsoString;
}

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
  activeSalvos?: CatapultSalvoPayload[];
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
  salvo?: CatapultSalvoPayload | null;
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
  | CampaignWsEnvelope<'campaign.catapult.charging', CatapultChargingPayload>
  | CampaignWsEnvelope<'campaign.catapult.salvo_launched', CatapultSalvoPayload>
  | CampaignWsEnvelope<'campaign.catapult.salvo_resolved', CatapultSalvoResolvedPayload>
  | CampaignWsEnvelope<'campaign.layout.updated', LayoutUpdatedPayload>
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
