import type { RulesetSnapshot } from '../configLoader.ts';
import type { ExecutorKind } from '../computeAttackResolution.ts';
import {
  BuildingLockedError,
  OptimisticConcurrencyError,
  SiegeClosedError,
  acquireBuildingLockTx,
  commitSiegeAttackTx,
  releaseBuildingLockTx,
  withImmediateTx,
} from '../commitSiegeAttackTx.ts';
import { ReconnectHoldController } from '../reconnectHoldController.ts';
import type { CampaignAuthVerifier } from './campaignAuth.ts';
import { savePrepLayoutTx } from './campaignLeagueOrchestrator.ts';
import {
  buildDeterministicCatapultSalvo,
  fromPersistedLockState,
  makeCampaignEnvelope,
  toPersistedLockState,
  type ActiveLockSnapshot,
  type AttackCommittedPayload,
  type BuildingPlacementSlot,
  type CampaignServerEvent,
  type CampaignWsErrorCode,
  type CatapultSalvoPayload,
  type MoraleSnapshotView,
  type PersistedLockState,
  type SiegeBuildingSnapshot,
  type SiegeStatus,
} from '../sharedTypes.ts';
import type { SqliteDatabaseLike } from '../sqliteTypes.ts';

const EXECUTOR_KINDS = new Set<ExecutorKind>(['HUMAN', 'WILDCARD_BOT', 'SUBSTITUTE_BOT']);

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isNonEmptyString(v: unknown): v is string {
  return typeof v === 'string' && v.trim().length > 0;
}

export interface CampaignWsHandlersOptions {
  db: SqliteDatabaseLike;
  clock?: () => Date;
  authVerifier?: CampaignAuthVerifier;
  onBroadcast?: (siegeId: string, event: CampaignServerEvent) => void;
}

export class CampaignWsHandlers {
  private readonly db: SqliteDatabaseLike;
  private readonly clock: () => Date;
  private readonly authVerifier?: CampaignAuthVerifier;
  private readonly onBroadcast?: (siegeId: string, event: CampaignServerEvent) => void;
  private readonly controllers = new Map<string, ReconnectHoldController>();
  private readonly clientLocks = new Map<string, Set<string>>();
  private readonly lockOwners = new Map<string, string>();
  private readonly subscribers = new Map<string, Set<string>>();
  private readonly inFlightSalvos = new Map<
    string,
    {
      siegeId: string;
      clientId: string;
      payload: CatapultSalvoPayload;
      resolution: AttackCommittedPayload;
    }
  >();

  constructor(opts: CampaignWsHandlersOptions) {
    this.db = opts.db;
    this.clock = opts.clock ?? (() => new Date());
    this.authVerifier = opts.authVerifier;
    this.onBroadcast = opts.onBroadcast;
  }

  private nowIso(overrideUtc?: string): string {
    return overrideUtc ?? this.clock().toISOString();
  }

  private broadcast(siegeId: string, event: CampaignServerEvent): void {
    this.onBroadcast?.(siegeId, event);
  }

  private makeError(
    siegeId: string,
    code: CampaignWsErrorCode,
    message: string,
    retryable: boolean,
    tsUtc: string,
    extra?: { buildingId?: string; lockId?: string },
  ): CampaignServerEvent {
    return makeCampaignEnvelope(
      'campaign.error',
      siegeId,
      {
        code,
        message,
        retryable,
        ...(extra?.buildingId ? { buildingId: extra.buildingId } : {}),
        ...(extra?.lockId ? { lockId: extra.lockId } : {}),
      },
      tsUtc,
    );
  }

  private trackLock(clientId: string, lockId: string, controller: ReconnectHoldController): void {
    this.controllers.set(lockId, controller);
    this.lockOwners.set(lockId, clientId);
    let set = this.clientLocks.get(clientId);
    if (!set) {
      set = new Set<string>();
      this.clientLocks.set(clientId, set);
    }
    set.add(lockId);
  }

  private untrackLock(lockId: string): void {
    this.controllers.delete(lockId);
    const clientId = this.lockOwners.get(lockId);
    this.lockOwners.delete(lockId);
    if (clientId) {
      const set = this.clientLocks.get(clientId);
      if (set) {
        set.delete(lockId);
        if (set.size === 0) this.clientLocks.delete(clientId);
      }
    }
  }

  private persistControllerState(controller: ReconnectHoldController): void {
    const f = controller.toUtcLockFields();
    const snap = controller.getSnapshot();
    const persistedState = toPersistedLockState(f.state);
    withImmediateTx(this.db, () => {
      this.db
        .prepare(
          `UPDATE campaign_building_locks
              SET state = ?,
                  last_heartbeat_utc = ?,
                  reconnect_grace_until_utc = ?,
                  salvo_grace_until_utc = ?,
                  released_at_utc = ?
            WHERE lock_id = ? AND released_at_utc IS NULL`,
        )
        .run(
          persistedState,
          f.lastHeartbeatUtc,
          f.reconnectGraceUntilUtc,
          f.salvoGraceUntilUtc,
          f.releasedAtUtc,
          snap.lockId,
        );
    });
  }

  private hydrateControllerIfNeeded(lockId: string): ReconnectHoldController | null {
    const existing = this.controllers.get(lockId);
    if (existing) return existing;

    const row = this.db
      .prepare(
        `SELECT l.lock_id, l.siege_id, l.building_id, l.executor_id, l.state,
                l.acquired_at_utc, l.last_heartbeat_utc,
                l.reconnect_grace_until_utc, l.salvo_grace_until_utc,
                l.grace_expires_at_utc, l.hard_lock_expires_at_utc, l.released_at_utc,
                s.ruleset_snapshot
           FROM campaign_building_locks l
           JOIN campaign_sieges s ON s.siege_id = l.siege_id
          WHERE l.lock_id = ? AND l.released_at_utc IS NULL`,
      )
      .get(lockId);
    if (!row) return null;

    const snapshot = JSON.parse(String(row.ruleset_snapshot)) as RulesetSnapshot;
    const salvoIso = row.salvo_grace_until_utc === null ? null : String(row.salvo_grace_until_utc);
    const reconnectIso =
      row.reconnect_grace_until_utc === null ? null : String(row.reconnect_grace_until_utc);
    const runtimeState = fromPersistedLockState(
      String(row.state) as PersistedLockState,
      salvoIso,
    );
    const ctrl = ReconnectHoldController.fromPersisted({
      lockId: String(row.lock_id),
      siegeId: String(row.siege_id),
      buildingId: String(row.building_id),
      executorId: String(row.executor_id),
      state: runtimeState,
      acquiredAtUtcMs: Date.parse(String(row.acquired_at_utc)),
      lastHeartbeatUtcMs: Date.parse(String(row.last_heartbeat_utc)),
      reconnectGraceUntilUtcMs: reconnectIso === null ? null : Date.parse(reconnectIso),
      salvoGraceUntilUtcMs: salvoIso === null ? null : Date.parse(salvoIso),
      graceExpiresAtUtcMs: Date.parse(String(row.grace_expires_at_utc)),
      hardLockCeilingUtcMs: Date.parse(String(row.hard_lock_expires_at_utc)),
      timers: snapshot.ruleset.timers,
    });
    this.controllers.set(lockId, ctrl);
    return ctrl;
  }

  private buildSiegeSnapshotEvent(siegeId: string, tsUtc: string): CampaignServerEvent {
    const siege = this.db
      .prepare(
        `SELECT siege_id, division, ruleset_snapshot, attacker_club_id, defender_club_id,
                freeze_at_utc, opens_at_utc, closes_at_utc, status,
                attacker_points, defender_points, winner_club_id
           FROM campaign_sieges
          WHERE siege_id = ?`,
      )
      .get(siegeId);
    if (!siege) {
      return this.makeError(siegeId, 'INVALID_PAYLOAD', `Siege not found: ${siegeId}`, false, tsUtc);
    }
    const rs = JSON.parse(String(siege.ruleset_snapshot)) as RulesetSnapshot;

    const moraleRows = this.db
      .prepare(
        `SELECT club_id, frozen_at_utc, participation_bonus_pct, objectives_bonus_pct,
                challenge_bonus_pct, total_bonus_pct, hq_structural_hp_bonus_pct, challenge_tier
           FROM campaign_siege_morale_snapshots
          WHERE siege_id = ?
          ORDER BY club_id ASC`,
      )
      .all(siegeId);
    const moraleSnapshot: MoraleSnapshotView[] = moraleRows.map((m) => ({
      clubId: String(m.club_id),
      frozenAtUtc: String(m.frozen_at_utc),
      participationBonusPct: Number(m.participation_bonus_pct),
      objectivesBonusPct: Number(m.objectives_bonus_pct),
      challengeBonusPct: Number(m.challenge_bonus_pct),
      totalBonusPct: Number(m.total_bonus_pct),
      hqStructuralHpBonusPct: Number(m.hq_structural_hp_bonus_pct),
      challengeTier: String(m.challenge_tier) as MoraleSnapshotView['challengeTier'],
    }));

    const buildingRows = this.db
      .prepare(
        `SELECT building_id, owner_club_id, slot_index, model_key, variant, is_hq,
                max_hp, current_hp, points, distance_factor, aura_type, aura_value,
                version, destroyed_at_utc
           FROM campaign_siege_buildings
          WHERE siege_id = ?
          ORDER BY owner_club_id ASC, slot_index ASC`,
      )
      .all(siegeId);
    const buildings: SiegeBuildingSnapshot[] = buildingRows.map((b) => ({
      buildingId: String(b.building_id),
      ownerClubId: String(b.owner_club_id),
      slotIndex: Number(b.slot_index),
      modelKey: String(b.model_key),
      variant: b.variant === null ? null : String(b.variant),
      isHq: Number(b.is_hq) === 1,
      maxHp: Number(b.max_hp),
      currentHp: Number(b.current_hp),
      points: Number(b.points),
      distanceFactor: Number(b.distance_factor),
      auraType: b.aura_type === 'ADJACENT_MITIGATION_PCT' ? 'ADJACENT_MITIGATION_PCT' : null,
      auraValue: Number(b.aura_value),
      version: Number(b.version),
      destroyedAtUtc: b.destroyed_at_utc === null ? null : String(b.destroyed_at_utc),
    }));

    const lockRows = this.db
      .prepare(
        `SELECT lock_id, building_id, attacker_club_id, executor_kind, executor_id,
                state, acquired_at_utc, last_heartbeat_utc,
                reconnect_grace_until_utc, salvo_grace_until_utc,
                grace_expires_at_utc, hard_lock_expires_at_utc
           FROM campaign_building_locks
          WHERE siege_id = ? AND released_at_utc IS NULL
          ORDER BY acquired_at_utc ASC`,
      )
      .all(siegeId);
    const activeLocks: ActiveLockSnapshot[] = lockRows.map((l) => {
      const salvoGraceUntilUtc =
        l.salvo_grace_until_utc === null ? null : String(l.salvo_grace_until_utc);
      return {
        lockId: String(l.lock_id),
        buildingId: String(l.building_id),
        attackerClubId: String(l.attacker_club_id),
        executorKind: String(l.executor_kind) as ExecutorKind,
        executorId: String(l.executor_id),
        state: fromPersistedLockState(String(l.state) as PersistedLockState, salvoGraceUntilUtc),
        acquiredAtUtc: String(l.acquired_at_utc),
        lastHeartbeatUtc: String(l.last_heartbeat_utc),
        reconnectGraceUntilUtc:
          l.reconnect_grace_until_utc === null ? null : String(l.reconnect_grace_until_utc),
        salvoGraceUntilUtc,
        graceExpiresAtUtc: String(l.grace_expires_at_utc),
        hardLockExpiresAtUtc: String(l.hard_lock_expires_at_utc),
      };
    });

    const activeSalvos: CatapultSalvoPayload[] = [];
    const nowMs = Date.parse(tsUtc);
    for (const s of this.inFlightSalvos.values()) {
      if (s.siegeId === siegeId && Date.parse(s.payload.impactAtUtc) > nowMs) {
        activeSalvos.push(s.payload);
      }
    }

    return makeCampaignEnvelope(
      'campaign.siege.snapshot',
      siegeId,
      {
        status: String(siege.status) as SiegeStatus,
        division: Number(siege.division) as 1 | 2 | 3 | 4 | 5,
        rulesetVersion: rs.version,
        attackerClubId: String(siege.attacker_club_id),
        defenderClubId: String(siege.defender_club_id),
        freezeAtUtc: String(siege.freeze_at_utc),
        opensAtUtc: String(siege.opens_at_utc),
        closesAtUtc: String(siege.closes_at_utc),
        attackerPoints: Number(siege.attacker_points),
        defenderPoints: Number(siege.defender_points),
        winnerClubId: siege.winner_club_id === null ? null : String(siege.winner_club_id),
        moraleSnapshot,
        buildings,
        activeLocks,
        activeSalvos,
      },
      tsUtc,
    );
  }

  handleRawMessage(clientId: string, raw: string, nowUtc?: string): CampaignServerEvent[] {
    const tsUtc = this.nowIso(nowUtc);
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return [this.makeError('unknown', 'INVALID_PAYLOAD', 'Malformed JSON envelope', false, tsUtc)];
    }
    return this.handleMessage(clientId, parsed, tsUtc);
  }

  handleMessage(clientId: string, envelope: unknown, nowUtc?: string): CampaignServerEvent[] {
    const tsUtc = this.nowIso(nowUtc);
    const nowMs = Date.parse(tsUtc);

    if (!isPlainObject(envelope)) {
      return [this.makeError('unknown', 'INVALID_PAYLOAD', 'Envelope must be a JSON object', false, tsUtc)];
    }
    const t = envelope.t;
    const siegeId = envelope.siegeId;
    const payload = envelope.payload;

    if (!isNonEmptyString(t) || !isNonEmptyString(siegeId) || !isPlainObject(payload)) {
      return [
        this.makeError(
          isNonEmptyString(siegeId) ? siegeId : 'unknown',
          'INVALID_PAYLOAD',
          'Envelope requires non-empty t, siegeId, and object payload',
          false,
          tsUtc,
        ),
      ];
    }

    try {
      switch (t) {
        case 'campaign.siege.subscribe': {
          const targetSiegeId = isNonEmptyString(payload.siegeId) ? payload.siegeId : siegeId;
          let subs = this.subscribers.get(targetSiegeId);
          if (!subs) {
            subs = new Set<string>();
            this.subscribers.set(targetSiegeId, subs);
          }
          subs.add(clientId);
          return [this.buildSiegeSnapshotEvent(targetSiegeId, tsUtc)];
        }

        case 'campaign.lock.acquire': {
          if (
            !isNonEmptyString(payload.buildingId) ||
            !isNonEmptyString(payload.attackerClubId) ||
            !isNonEmptyString(payload.executorId) ||
            typeof payload.executorKind !== 'string' ||
            !EXECUTOR_KINDS.has(payload.executorKind as ExecutorKind)
          ) {
            return [
              this.makeError(
                siegeId,
                'INVALID_PAYLOAD',
                'campaign.lock.acquire requires buildingId, attackerClubId, executorKind, executorId',
                false,
                tsUtc,
              ),
            ];
          }

          const siegeRow = this.db
            .prepare('SELECT ruleset_snapshot FROM campaign_sieges WHERE siege_id = ?')
            .get(siegeId);
          if (!siegeRow) {
            return [this.makeError(siegeId, 'INVALID_PAYLOAD', `Siege not found: ${siegeId}`, false, tsUtc)];
          }
          if (this.authVerifier) {
            const auth = this.authVerifier.authorizeActor({
              siegeId,
              clubId: payload.attackerClubId,
              executorKind: payload.executorKind as ExecutorKind,
              executorId: payload.executorId,
              action: 'LOCK_ACQUIRE',
              nowUtc: tsUtc,
            });
            if (!auth.ok) {
              return [
                this.makeError(siegeId, 'UNAUTHORIZED', auth.reason, false, tsUtc, {
                  buildingId: payload.buildingId,
                }),
              ];
            }
          }
          const rs = JSON.parse(String(siegeRow.ruleset_snapshot)) as RulesetSnapshot;

          const acquired = acquireBuildingLockTx(this.db, {
            siegeId,
            buildingId: payload.buildingId,
            attackerClubId: payload.attackerClubId,
            executorKind: payload.executorKind as ExecutorKind,
            executorId: payload.executorId,
            nowUtc: tsUtc,
          });

          const ctrl = new ReconnectHoldController({
            lockId: acquired.lockId,
            siegeId,
            buildingId: acquired.buildingId,
            executorId: acquired.executorId,
            acquiredAtUtcMs: Date.parse(acquired.acquiredAtUtc),
            timers: rs.ruleset.timers,
          });
          this.trackLock(clientId, acquired.lockId, ctrl);

          const ev = makeCampaignEnvelope(
            'campaign.lock.acquired',
            siegeId,
            {
              lockId: acquired.lockId,
              buildingId: acquired.buildingId,
              attackerClubId: payload.attackerClubId,
              executorKind: payload.executorKind as ExecutorKind,
              executorId: acquired.executorId,
              acquiredAtUtc: acquired.acquiredAtUtc,
              graceExpiresAtUtc: acquired.graceExpiresAtUtc,
              hardLockExpiresAtUtc: acquired.hardLockExpiresAtUtc,
            },
            tsUtc,
          );
          this.broadcast(siegeId, ev);
          return [ev];
        }

        case 'campaign.lock.heartbeat': {
          if (!isNonEmptyString(payload.lockId) || !isNonEmptyString(payload.buildingId)) {
            return [
              this.makeError(
                siegeId,
                'INVALID_PAYLOAD',
                'campaign.lock.heartbeat requires lockId and buildingId',
                false,
                tsUtc,
              ),
            ];
          }
          const ctrl = this.hydrateControllerIfNeeded(payload.lockId);
          if (!ctrl) {
            return [
              this.makeError(
                siegeId,
                'BUILDING_LOCKED',
                `Active lock not found: ${payload.lockId}`,
                false,
                tsUtc,
                { buildingId: payload.buildingId, lockId: payload.lockId },
              ),
            ];
          }
          const tr = ctrl.onHeartbeat(nowMs);
          this.persistControllerState(ctrl);
          if (tr.snapshot.state === 'EXPIRED') {
            this.untrackLock(payload.lockId);
            const ev = makeCampaignEnvelope(
              'campaign.lock.released',
              siegeId,
              {
                lockId: tr.snapshot.lockId,
                buildingId: tr.snapshot.buildingId,
                state: 'EXPIRED' as const,
                reason: tr.reason,
                releasedAtUtc: tsUtc,
              },
              tsUtc,
            );
            this.broadcast(siegeId, ev);
            return [ev];
          }
          if (tr.changed && tr.reason === 'RECONNECT') {
            const ev = makeCampaignEnvelope(
              'campaign.lock.resumed',
              siegeId,
              {
                lockId: tr.snapshot.lockId,
                buildingId: tr.snapshot.buildingId,
                resumedAtUtc: tsUtc,
                hardLockExpiresAtUtc: new Date(tr.snapshot.hardLockCeilingUtcMs).toISOString(),
              },
              tsUtc,
            );
            this.broadcast(siegeId, ev);
            return [ev];
          }
          return [];
        }

        case 'campaign.lock.release': {
          if (!isNonEmptyString(payload.lockId) || !isNonEmptyString(payload.buildingId)) {
            return [
              this.makeError(
                siegeId,
                'INVALID_PAYLOAD',
                'campaign.lock.release requires lockId and buildingId',
                false,
                tsUtc,
              ),
            ];
          }
          const ctrl = this.controllers.get(payload.lockId);
          const released = releaseBuildingLockTx(this.db, { lockId: payload.lockId, nowUtc: tsUtc });
          if (!released) {
            return [
              this.makeError(
                siegeId,
                'BUILDING_LOCKED',
                `Lock already released or not found: ${payload.lockId}`,
                false,
                tsUtc,
                { buildingId: payload.buildingId, lockId: payload.lockId },
              ),
            ];
          }
          ctrl?.onRelease(nowMs);
          this.untrackLock(payload.lockId);
          const ev = makeCampaignEnvelope(
            'campaign.lock.released',
            siegeId,
            {
              lockId: payload.lockId,
              buildingId: payload.buildingId,
              state: 'RELEASED' as const,
              reason: 'RELEASED' as const,
              releasedAtUtc: tsUtc,
            },
            tsUtc,
          );
          this.broadcast(siegeId, ev);
          return [ev];
        }

        case 'campaign.reconnect.resume': {
          if (
            !isNonEmptyString(payload.lockId) ||
            !isNonEmptyString(payload.buildingId) ||
            !isNonEmptyString(payload.executorId)
          ) {
            return [
              this.makeError(
                siegeId,
                'INVALID_PAYLOAD',
                'campaign.reconnect.resume requires lockId, buildingId, executorId',
                false,
                tsUtc,
              ),
            ];
          }
          const ctrl = this.hydrateControllerIfNeeded(payload.lockId);
          if (!ctrl) {
            return [
              this.makeError(
                siegeId,
                'BUILDING_LOCKED',
                `Lock expired or not found: ${payload.lockId}`,
                false,
                tsUtc,
                { buildingId: payload.buildingId, lockId: payload.lockId },
              ),
            ];
          }
          if (ctrl.getSnapshot().executorId !== payload.executorId) {
            return [
              this.makeError(
                siegeId,
                'UNAUTHORIZED',
                'Executor does not own this lock',
                false,
                tsUtc,
                { buildingId: payload.buildingId, lockId: payload.lockId },
              ),
            ];
          }

          const tr = ctrl.onReconnect(nowMs);
          this.persistControllerState(ctrl);
          if (tr.snapshot.state === 'EXPIRED') {
            this.untrackLock(payload.lockId);
            const relEv = makeCampaignEnvelope(
              'campaign.lock.released',
              siegeId,
              {
                lockId: tr.snapshot.lockId,
                buildingId: tr.snapshot.buildingId,
                state: 'EXPIRED' as const,
                reason: tr.reason,
                releasedAtUtc: tsUtc,
              },
              tsUtc,
            );
            this.broadcast(siegeId, relEv);
            return [
              relEv,
              this.makeError(
                siegeId,
                'BUILDING_LOCKED',
                `Lock expired (${tr.reason})`,
                true,
                tsUtc,
                { buildingId: payload.buildingId, lockId: payload.lockId },
              ),
            ];
          }

          // Rebind lock ownership to reconnecting clientId
          this.untrackLock(payload.lockId);
          this.trackLock(clientId, payload.lockId, ctrl);
          const resumedEv = makeCampaignEnvelope(
            'campaign.lock.resumed',
            siegeId,
            {
              lockId: tr.snapshot.lockId,
              buildingId: tr.snapshot.buildingId,
              resumedAtUtc: tsUtc,
              hardLockExpiresAtUtc: new Date(tr.snapshot.hardLockCeilingUtcMs).toISOString(),
            },
            tsUtc,
          );
          this.broadcast(siegeId, resumedEv);
          return [resumedEv];
        }

        case 'campaign.catapult.charge': {
          if (
            !isNonEmptyString(payload.lockId) ||
            !isNonEmptyString(payload.buildingId) ||
            !isNonEmptyString(payload.executorId) ||
            typeof payload.executorKind !== 'string' ||
            !EXECUTOR_KINDS.has(payload.executorKind as ExecutorKind)
          ) {
            return [
              this.makeError(
                siegeId,
                'INVALID_PAYLOAD',
                'campaign.catapult.charge requires lockId, buildingId, executorKind, executorId',
                false,
                tsUtc,
              ),
            ];
          }
          const ctrl = this.hydrateControllerIfNeeded(payload.lockId);
          if (!ctrl) {
            return [
              this.makeError(
                siegeId,
                'BUILDING_LOCKED',
                `Active lock not found: ${payload.lockId}`,
                false,
                tsUtc,
                { buildingId: payload.buildingId, lockId: payload.lockId },
              ),
            ];
          }
          if (ctrl.getSnapshot().executorId !== payload.executorId) {
            return [
              this.makeError(
                siegeId,
                'UNAUTHORIZED',
                'Executor does not own this lock',
                false,
                tsUtc,
                { buildingId: payload.buildingId, lockId: payload.lockId },
              ),
            ];
          }
          if (this.authVerifier) {
            const lockRow = this.db
              .prepare('SELECT attacker_club_id FROM campaign_building_locks WHERE lock_id = ?')
              .get(payload.lockId);
            if (lockRow) {
              const auth = this.authVerifier.authorizeActor({
                siegeId,
                clubId: String(lockRow.attacker_club_id),
                executorKind: payload.executorKind as ExecutorKind,
                executorId: payload.executorId,
                action: 'CATAPULT_CHARGE',
                nowUtc: tsUtc,
              });
              if (!auth.ok) {
                return [
                  this.makeError(siegeId, 'UNAUTHORIZED', auth.reason, false, tsUtc, {
                    buildingId: payload.buildingId,
                    lockId: payload.lockId,
                  }),
                ];
              }
            }
          }
          const chargingEv = makeCampaignEnvelope(
            'campaign.catapult.charging',
            siegeId,
            {
              lockId: payload.lockId,
              buildingId: payload.buildingId,
              executorKind: payload.executorKind as ExecutorKind,
              executorId: payload.executorId,
              phase: 'CHARGING' as const,
              chargingAtUtc: tsUtc,
            },
            tsUtc,
          );
          this.broadcast(siegeId, chargingEv);
          return [chargingEv];
        }

        case 'campaign.attack.commit': {
          if (
            !isNonEmptyString(payload.idempotencyKey) ||
            !isNonEmptyString(payload.attackerClubId) ||
            !isNonEmptyString(payload.defenderClubId) ||
            !isNonEmptyString(payload.executorId) ||
            typeof payload.executorKind !== 'string' ||
            !EXECUTOR_KINDS.has(payload.executorKind as ExecutorKind) ||
            typeof payload.attackerEnergy !== 'number' ||
            !Number.isFinite(payload.attackerEnergy) ||
            payload.attackerEnergy < 0
          ) {
            return [
              this.makeError(
                siegeId,
                'INVALID_PAYLOAD',
                'campaign.attack.commit requires valid idempotencyKey, clubs, executor, and non-negative attackerEnergy',
                false,
                tsUtc,
              ),
            ];
          }

          if (this.authVerifier) {
            const auth = this.authVerifier.authorizeActor({
              siegeId,
              clubId: payload.attackerClubId,
              executorKind: payload.executorKind as ExecutorKind,
              executorId: payload.executorId,
              action: 'ATTACK_COMMIT',
              nowUtc: tsUtc,
            });
            if (!auth.ok) {
              return [this.makeError(siegeId, 'UNAUTHORIZED', auth.reason, false, tsUtc)];
            }
          }

          const buildingId =
            payload.buildingId === null || payload.buildingId === undefined
              ? null
              : isNonEmptyString(payload.buildingId)
                ? payload.buildingId
                : null;
          const lockId = isNonEmptyString(payload.lockId) ? payload.lockId : undefined;
          const optionalMicroAim =
            isPlainObject(payload.optionalMicroAim) &&
            typeof payload.optionalMicroAim.angleDeg === 'number' &&
            Number.isFinite(payload.optionalMicroAim.angleDeg)
              ? { angleDeg: payload.optionalMicroAim.angleDeg }
              : undefined;

          if (lockId) {
            const ctrl = this.controllers.get(lockId);
            if (ctrl) {
              const tick = ctrl.onTick(nowMs);
              if (tick.snapshot.state === 'EXPIRED') {
                this.persistControllerState(ctrl);
                this.untrackLock(lockId);
                const relEv = makeCampaignEnvelope(
                  'campaign.lock.released',
                  siegeId,
                  {
                    lockId: tick.snapshot.lockId,
                    buildingId: tick.snapshot.buildingId,
                    state: 'EXPIRED' as const,
                    reason: tick.reason,
                    releasedAtUtc: tsUtc,
                  },
                  tsUtc,
                );
                this.broadcast(siegeId, relEv);
              }
            }
          }

          const committed = commitSiegeAttackTx(this.db, {
            siegeId,
            buildingId,
            idempotencyKey: payload.idempotencyKey,
            attackerClubId: payload.attackerClubId,
            defenderClubId: payload.defenderClubId,
            executorKind: payload.executorKind as ExecutorKind,
            executorId: payload.executorId,
            attackerEnergy: payload.attackerEnergy,
            lockId,
            optionalMicroAim,
            nowUtc: tsUtc,
          });

          if (!committed.idempotentReplay && lockId) {
            const ctrl = this.controllers.get(lockId);
            if (ctrl) {
              ctrl.onCommit(nowMs);
              this.untrackLock(lockId);
            }
          }

          const r = committed.resolution;
          let distanceFactor = 1.0;
          if (r.buildingId) {
            const distRow = this.db
              .prepare('SELECT distance_factor FROM campaign_siege_buildings WHERE siege_id = ? AND building_id = ?')
              .get(siegeId, r.buildingId);
            if (distRow && Number.isFinite(Number(distRow.distance_factor))) {
              distanceFactor = Number(distRow.distance_factor);
            }
          }
          const salvo: CatapultSalvoPayload | null =
            r.fallbackOutcome === null && r.buildingId !== null
              ? buildDeterministicCatapultSalvo({
                  attackId: committed.attackId,
                  idempotencyKey: payload.idempotencyKey,
                  attackerType: r.executorKind,
                  attackerClubId: payload.attackerClubId,
                  targetBuildingId: r.buildingId,
                  distanceFactor,
                  shotsFired: r.shotsFired,
                  launchAtUtc: committed.committedAtUtc,
                })
              : null;

          const committedPayload: AttackCommittedPayload = {
            attackId: committed.attackId,
            idempotentReplay: committed.idempotentReplay,
            executorKind: r.executorKind,
            executionOrderRank: r.executionOrderRank,
            buildingId: r.buildingId,
            shotsFired: r.shotsFired,
            defenderEnergy: r.defenderEnergy,
            defenderEnergyDisabled: r.defenderEnergyDisabled,
            moraleBonusPct: r.moraleBonusPct,
            effectiveMitigationPct: r.effectiveMitigationPct,
            rawDamage: r.rawDamage,
            effectiveDamage: r.effectiveDamage,
            hpBefore: r.hpBefore,
            hpAfter: r.hpAfter,
            buildingDestroyed: r.buildingDestroyed,
            pointsAwarded: r.pointsAwarded,
            fallbackOutcome: r.fallbackOutcome,
            committedAtUtc: committed.committedAtUtc,
            salvo,
          };

          const ev = makeCampaignEnvelope(
            'campaign.attack.committed',
            siegeId,
            committedPayload,
            tsUtc,
          );
          this.broadcast(siegeId, ev);

          if (!committed.idempotentReplay && salvo !== null) {
            this.inFlightSalvos.set(salvo.salvoId, {
              siegeId,
              clientId,
              payload: salvo,
              resolution: committedPayload,
            });
            const salvoEv = makeCampaignEnvelope(
              'campaign.catapult.salvo_launched',
              siegeId,
              salvo,
              tsUtc,
            );
            this.broadcast(siegeId, salvoEv);
            return [ev, salvoEv];
          }
          return [ev];
        }

        case 'campaign.layout.update': {
          if (
            !isNonEmptyString(payload.clubId) ||
            !isNonEmptyString(payload.playerId) ||
            !Array.isArray(payload.placements) ||
            payload.placements.length === 0
          ) {
            return [
              this.makeError(
                siegeId,
                'INVALID_PAYLOAD',
                'campaign.layout.update requires clubId, playerId, and non-empty placements array',
                false,
                tsUtc,
              ),
            ];
          }
          const placements: BuildingPlacementSlot[] = [];
          for (const item of payload.placements) {
            if (
              !isPlainObject(item) ||
              typeof item.slotIndex !== 'number' ||
              !Number.isInteger(item.slotIndex) ||
              item.slotIndex < 0 ||
              !isNonEmptyString(item.modelKey) ||
              typeof item.posX !== 'number' ||
              !Number.isFinite(item.posX) ||
              typeof item.posZ !== 'number' ||
              !Number.isFinite(item.posZ)
            ) {
              return [
                this.makeError(
                  siegeId,
                  'INVALID_PAYLOAD',
                  'Each placement requires integer slotIndex, modelKey, finite posX, and finite posZ',
                  false,
                  tsUtc,
                ),
              ];
            }
            placements.push({
              slotIndex: item.slotIndex,
              modelKey: item.modelKey,
              posX: item.posX,
              posZ: item.posZ,
            });
          }
          if (this.authVerifier) {
            const auth = this.authVerifier.authorizeActor({
              siegeId,
              clubId: payload.clubId,
              executorKind: 'HUMAN',
              executorId: payload.playerId,
              action: 'LAYOUT_UPDATE',
              nowUtc: tsUtc,
            });
            if (!auth.ok) {
              return [this.makeError(siegeId, 'UNAUTHORIZED', auth.reason, false, tsUtc)];
            }
          }
          const saved = savePrepLayoutTx(this.db, {
            siegeId,
            clubId: payload.clubId,
            playerId: payload.playerId,
            placements,
            nowUtc: tsUtc,
          });
          const layoutEv = makeCampaignEnvelope(
            'campaign.layout.updated',
            siegeId,
            {
              clubId: payload.clubId,
              placements: saved.placements,
              updatedAtUtc: saved.updatedAtUtc,
            },
            tsUtc,
          );
          this.broadcast(siegeId, layoutEv);
          return [layoutEv];
        }

        default:
          return [
            this.makeError(siegeId, 'INVALID_PAYLOAD', `Unknown campaign event type: ${t}`, false, tsUtc),
          ];
      }
    } catch (err) {
      if (err instanceof BuildingLockedError) {
        return [
          this.makeError(siegeId, 'BUILDING_LOCKED', err.message, true, tsUtc, {
            buildingId: isNonEmptyString(payload.buildingId) ? payload.buildingId : undefined,
            lockId: isNonEmptyString(payload.lockId) ? payload.lockId : undefined,
          }),
        ];
      }
      if (err instanceof SiegeClosedError) {
        return [this.makeError(siegeId, 'SIEGE_CLOSED', err.message, false, tsUtc)];
      }
      if (err instanceof OptimisticConcurrencyError) {
        return [
          this.makeError(siegeId, 'OPTIMISTIC_CONCURRENCY', err.message, true, tsUtc, {
            buildingId: isNonEmptyString(payload.buildingId) ? payload.buildingId : undefined,
          }),
        ];
      }
      return [
        this.makeError(
          siegeId,
          'INVALID_PAYLOAD',
          err instanceof Error ? err.message : String(err),
          false,
          tsUtc,
        ),
      ];
    }
  }

  handleClientDisconnect(
    clientId: string,
    opts?: { salvoInFlight?: boolean; nowUtc?: string },
  ): CampaignServerEvent[] {
    const tsUtc = this.nowIso(opts?.nowUtc);
    const nowMs = Date.parse(tsUtc);
    const lockIds = [...(this.clientLocks.get(clientId) ?? [])];
    const emitted: CampaignServerEvent[] = [];
    let hasActiveSalvo = false;
    for (const s of this.inFlightSalvos.values()) {
      if (s.clientId === clientId && Date.parse(s.payload.impactAtUtc) > nowMs) {
        hasActiveSalvo = true;
        break;
      }
    }

    for (const lockId of lockIds) {
      const ctrl = this.controllers.get(lockId);
      if (!ctrl) {
        this.untrackLock(lockId);
        continue;
      }
      const tr = ctrl.onDisconnect(nowMs, {
        salvoInFlight: opts?.salvoInFlight ?? hasActiveSalvo,
      });
      this.persistControllerState(ctrl);
      const snap = tr.snapshot;

      if (snap.state === 'EXPIRED') {
        this.untrackLock(lockId);
        const relEv = makeCampaignEnvelope(
          'campaign.lock.released',
          snap.siegeId,
          {
            lockId: snap.lockId,
            buildingId: snap.buildingId,
            state: 'EXPIRED' as const,
            reason: tr.reason,
            releasedAtUtc: tsUtc,
          },
          tsUtc,
        );
        this.broadcast(snap.siegeId, relEv);
        emitted.push(relEv);
      } else if (snap.state === 'RECONNECT_HOLD' || snap.state === 'SALVO_GRACE') {
        const holdEv = makeCampaignEnvelope(
          'campaign.lock.hold',
          snap.siegeId,
          {
            lockId: snap.lockId,
            buildingId: snap.buildingId,
            state: snap.state,
            reason: tr.reason,
            reconnectGraceUntilUtc:
              snap.reconnectGraceUntilUtcMs === null
                ? null
                : new Date(snap.reconnectGraceUntilUtcMs).toISOString(),
            salvoGraceUntilUtc:
              snap.salvoGraceUntilUtcMs === null
                ? null
                : new Date(snap.salvoGraceUntilUtcMs).toISOString(),
            hardLockExpiresAtUtc: new Date(snap.hardLockCeilingUtcMs).toISOString(),
          },
          tsUtc,
        );
        this.broadcast(snap.siegeId, holdEv);
        emitted.push(holdEv);
      }
    }

    return emitted;
  }

  tickLocks(nowUtc?: string): CampaignServerEvent[] {
    const tsUtc = this.nowIso(nowUtc);
    const nowMs = Date.parse(tsUtc);
    const emitted: CampaignServerEvent[] = [];

    for (const [lockId, ctrl] of [...this.controllers.entries()]) {
      const tr = ctrl.onTick(nowMs);
      if (!tr.changed) continue;
      this.persistControllerState(ctrl);
      const snap = tr.snapshot;

      if (snap.state === 'EXPIRED') {
        this.untrackLock(lockId);
        const relEv = makeCampaignEnvelope(
          'campaign.lock.released',
          snap.siegeId,
          {
            lockId: snap.lockId,
            buildingId: snap.buildingId,
            state: 'EXPIRED' as const,
            reason: tr.reason,
            releasedAtUtc: tsUtc,
          },
          tsUtc,
        );
        this.broadcast(snap.siegeId, relEv);
        emitted.push(relEv);
      } else if (snap.state === 'RECONNECT_HOLD' || snap.state === 'SALVO_GRACE') {
        const holdEv = makeCampaignEnvelope(
          'campaign.lock.hold',
          snap.siegeId,
          {
            lockId: snap.lockId,
            buildingId: snap.buildingId,
            state: snap.state,
            reason: tr.reason,
            reconnectGraceUntilUtc:
              snap.reconnectGraceUntilUtcMs === null
                ? null
                : new Date(snap.reconnectGraceUntilUtcMs).toISOString(),
            salvoGraceUntilUtc:
              snap.salvoGraceUntilUtcMs === null
                ? null
                : new Date(snap.salvoGraceUntilUtcMs).toISOString(),
            hardLockExpiresAtUtc: new Date(snap.hardLockCeilingUtcMs).toISOString(),
          },
          tsUtc,
        );
        this.broadcast(snap.siegeId, holdEv);
        emitted.push(holdEv);
      }
    }

    // Resolve any committed catapult salvos whose flightDurationMs elapsed
    // (never cancelled even if the launching client disconnected during IN_FLIGHT).
    for (const [salvoId, entry] of [...this.inFlightSalvos.entries()]) {
      if (Date.parse(entry.payload.impactAtUtc) <= nowMs) {
        this.inFlightSalvos.delete(salvoId);
        const res = entry.resolution;
        const resolvedEv = makeCampaignEnvelope(
          'campaign.catapult.salvo_resolved',
          entry.siegeId,
          {
            salvoId: entry.payload.salvoId,
            attackId: entry.payload.attackId,
            idempotencyKey: entry.payload.idempotencyKey,
            attackerType: entry.payload.attackerType,
            targetBuildingId: entry.payload.targetBuildingId,
            phase: 'IMPACT' as const,
            effectiveDamage: res.effectiveDamage,
            hpBefore: res.hpBefore,
            hpAfter: res.hpAfter,
            buildingDestroyed: res.buildingDestroyed,
            pointsAwarded: res.pointsAwarded,
            impactAtUtc: entry.payload.impactAtUtc,
            resolvedAtUtc: tsUtc,
          },
          tsUtc,
        );
        this.broadcast(entry.siegeId, resolvedEv);
        emitted.push(resolvedEv);
      }
    }

    return emitted;
  }
}
