import type { AttackResolutionInput, ExecutorKind } from '../computeAttackResolution.ts';
import {
  makeCampaignEnvelope,
  type BuildingPlacementSlot,
  type CampaignBuildingId,
  type CampaignClubId,
  type CampaignLockId,
  type CampaignPlayerId,
  type CampaignServerEvent,
  type CampaignSiegeId,
} from '../sharedTypes.ts';
import {
  computeLockCountdownMs,
  createCampaignClientStore,
  type CampaignClientStore,
  type LockCountdownView,
} from './campaignClientState.ts';
import {
  computeClientAttackPreview,
  type ClientAttackPreview,
} from './campaignPreview.ts';
import {
  computeCatapultArmAngleDeg,
  sampleCatapultSalvo,
  type Vec3,
} from './catapultTrajectory.ts';

/**
 * Browser & Meta Quest 3 WebXR-safe Campaign v1.2.0 bridge.
 * Manages WS envelopes, 2.5s lock heartbeat, stable idempotency keys for retries,
 * sleep/wake lock resumption, prep layout edits, damage preview, and parabolic
 * projectile sampling without ANY Node.js runtime imports.
 */

export interface VrCampaignBridgeOptions {
  siegeId: CampaignSiegeId;
  clubId: CampaignClubId;
  defenderClubId: CampaignClubId;
  playerId: CampaignPlayerId;
  send: (rawJson: string) => void;
  now?: () => number;
  attackHeartbeatMs?: number;
}

export interface FireSalvoParams {
  buildingId: CampaignBuildingId;
  lockId?: CampaignLockId;
  attackerEnergy: number;
  executorKind?: ExecutorKind;
  optionalMicroAim?: { angleDeg: number };
  idempotencyKey?: string;
}

export interface SampledProjectileFrame {
  salvoId: string;
  targetBuildingId: CampaignBuildingId;
  progress: number;
  phase: 'FIRING' | 'IN_FLIGHT' | 'IMPACT';
  position: Vec3;
  armAngleDeg: number;
}

export interface VrCampaignBridge {
  readonly store: CampaignClientStore;
  onRawMessage(rawJson: string): boolean;
  subscribeSiege(siegeId?: CampaignSiegeId): void;
  acquireLock(buildingId: CampaignBuildingId, executorKind?: ExecutorKind): void;
  releaseLock(lockId: CampaignLockId, buildingId: CampaignBuildingId): void;
  chargeCatapult(lockId: CampaignLockId, buildingId: CampaignBuildingId, executorKind?: ExecutorKind): void;
  fireSalvo(params: FireSalvoParams): string;
  retryLastSalvo(): string | null;
  resumeAfterSleepWake(): number;
  updatePrepLayout(placements: BuildingPlacementSlot[]): void;
  previewAttack(input: AttackResolutionInput): ClientAttackPreview;
  getLockCountdown(lockId: CampaignLockId, nowUtcMs?: number): LockCountdownView | null;
  sampleActiveProjectiles(
    nowUtcMs: number,
    resolveOrigin: (attackerClubId: CampaignClubId) => Vec3,
    resolveTarget: (buildingId: CampaignBuildingId) => Vec3,
  ): SampledProjectileFrame[];
  tickHeartbeat(): boolean;
  dispose(): void;
}

export function createVrCampaignBridge(opts: VrCampaignBridgeOptions): VrCampaignBridge {
  const store = createCampaignClientStore();
  const now = opts.now ?? (() => Date.now());
  const heartbeatMs = opts.attackHeartbeatMs ?? 2500;
  let activeSiegeId = opts.siegeId;
  let seq = 0;
  let heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  const cachedIdempotencyKeys = new Map<string, string>();
  let lastSalvoPayload: { rawJson: string; idempotencyKey: string } | null = null;

  const isoNow = () => new Date(now()).toISOString();

  const findOwnedLock = () => {
    const locks = Object.values(store.getState().activeLocksById);
    return locks.find((l) => l.executorId === opts.playerId) ?? null;
  };

  const syncHeartbeatTimer = () => {
    const owned = findOwnedLock();
    const shouldRun = Boolean(owned && owned.state === 'ACTIVE');
    if (shouldRun && !heartbeatTimer && typeof setInterval === 'function') {
      heartbeatTimer = setInterval(() => {
        tickHeartbeat();
      }, heartbeatMs);
      if (typeof (heartbeatTimer as { unref?: () => void }).unref === 'function') {
        (heartbeatTimer as { unref: () => void }).unref();
      }
    } else if (!shouldRun && heartbeatTimer) {
      clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    }
  };

  const sendEnvelope = (envelope: unknown): string => {
    const raw = JSON.stringify(envelope);
    opts.send(raw);
    return raw;
  };

  const tickHeartbeat = (): boolean => {
    const owned = findOwnedLock();
    if (!owned || owned.state !== 'ACTIVE') return false;
    sendEnvelope(
      makeCampaignEnvelope(
        'campaign.lock.heartbeat',
        activeSiegeId,
        { lockId: owned.lockId, buildingId: owned.buildingId },
        isoNow(),
      ),
    );
    return true;
  };

  return {
    store,

    onRawMessage(rawJson: string): boolean {
      let parsed: unknown;
      try {
        parsed = JSON.parse(rawJson);
      } catch {
        return false;
      }
      if (
        !parsed ||
        typeof parsed !== 'object' ||
        typeof (parsed as { t?: unknown }).t !== 'string' ||
        !(parsed as { t: string }).t.startsWith('campaign.')
      ) {
        return false;
      }
      store.dispatch(parsed as CampaignServerEvent);
      syncHeartbeatTimer();
      return true;
    },

    subscribeSiege(siegeId?: CampaignSiegeId): void {
      if (siegeId) activeSiegeId = siegeId;
      sendEnvelope(
        makeCampaignEnvelope(
          'campaign.siege.subscribe',
          activeSiegeId,
          { siegeId: activeSiegeId },
          isoNow(),
        ),
      );
    },

    acquireLock(buildingId: CampaignBuildingId, executorKind: ExecutorKind = 'HUMAN'): void {
      sendEnvelope(
        makeCampaignEnvelope(
          'campaign.lock.acquire',
          activeSiegeId,
          {
            buildingId,
            attackerClubId: opts.clubId,
            executorKind,
            executorId: opts.playerId,
          },
          isoNow(),
        ),
      );
    },

    releaseLock(lockId: CampaignLockId, buildingId: CampaignBuildingId): void {
      sendEnvelope(
        makeCampaignEnvelope(
          'campaign.lock.release',
          activeSiegeId,
          { lockId, buildingId },
          isoNow(),
        ),
      );
    },

    chargeCatapult(
      lockId: CampaignLockId,
      buildingId: CampaignBuildingId,
      executorKind: ExecutorKind = 'HUMAN',
    ): void {
      sendEnvelope(
        makeCampaignEnvelope(
          'campaign.catapult.charge',
          activeSiegeId,
          { lockId, buildingId, executorKind, executorId: opts.playerId },
          isoNow(),
        ),
      );
    },

    fireSalvo(params: FireSalvoParams): string {
      const cacheKey = `${activeSiegeId}|${params.lockId ?? 'nolock'}|${params.buildingId}`;
      let idemKey = params.idempotencyKey ?? cachedIdempotencyKeys.get(cacheKey);
      if (!idemKey) {
        seq++;
        idemKey = `vr_${opts.playerId}_${activeSiegeId}_${now()}_${seq}`;
        cachedIdempotencyKeys.set(cacheKey, idemKey);
      }
      const rawJson = sendEnvelope(
        makeCampaignEnvelope(
          'campaign.attack.commit',
          activeSiegeId,
          {
            idempotencyKey: idemKey,
            buildingId: params.buildingId,
            ...(params.lockId ? { lockId: params.lockId } : {}),
            attackerClubId: opts.clubId,
            defenderClubId: opts.defenderClubId,
            executorKind: params.executorKind ?? 'HUMAN',
            executorId: opts.playerId,
            attackerEnergy: params.attackerEnergy,
            ...(params.optionalMicroAim ? { optionalMicroAim: params.optionalMicroAim } : {}),
          },
          isoNow(),
        ),
      );
      lastSalvoPayload = { rawJson, idempotencyKey: idemKey };
      return idemKey;
    },

    retryLastSalvo(): string | null {
      if (!lastSalvoPayload) return null;
      opts.send(lastSalvoPayload.rawJson);
      return lastSalvoPayload.idempotencyKey;
    },

    resumeAfterSleepWake(): number {
      const locks = Object.values(store.getState().activeLocksById).filter(
        (l) => l.executorId === opts.playerId,
      );
      for (const l of locks) {
        sendEnvelope(
          makeCampaignEnvelope(
            'campaign.reconnect.resume',
            activeSiegeId,
            { lockId: l.lockId, buildingId: l.buildingId, executorId: opts.playerId },
            isoNow(),
          ),
        );
      }
      return locks.length;
    },

    updatePrepLayout(placements: BuildingPlacementSlot[]): void {
      sendEnvelope(
        makeCampaignEnvelope(
          'campaign.layout.update',
          activeSiegeId,
          {
            clubId: opts.clubId,
            playerId: opts.playerId,
            placements,
          },
          isoNow(),
        ),
      );
    },

    previewAttack(input: AttackResolutionInput): ClientAttackPreview {
      return computeClientAttackPreview(input);
    },

    getLockCountdown(lockId: CampaignLockId, nowUtcMs?: number): LockCountdownView | null {
      const lock = store.getState().activeLocksById[lockId];
      if (!lock) return null;
      return computeLockCountdownMs(lock, nowUtcMs ?? now());
    },

    sampleActiveProjectiles(
      nowUtcMs: number,
      resolveOrigin: (attackerClubId: CampaignClubId) => Vec3,
      resolveTarget: (buildingId: CampaignBuildingId) => Vec3,
    ): SampledProjectileFrame[] {
      const state = store.getState();
      const out: SampledProjectileFrame[] = [];
      for (const s of Object.values(state.activeSalvosById)) {
        const origin = resolveOrigin(s.attackerClubId);
        const target = resolveTarget(s.targetBuildingId);
        const sampled = sampleCatapultSalvo(
          origin,
          target,
          s.launchAtUtc,
          s.impactAtUtc,
          nowUtcMs,
          s.arcHeightM,
        );
        out.push({
          salvoId: s.salvoId,
          targetBuildingId: s.targetBuildingId,
          progress: sampled.progress,
          phase: sampled.phase,
          position: sampled.position,
          armAngleDeg: computeCatapultArmAngleDeg(sampled.phase, sampled.progress),
        });
      }
      return out;
    },

    tickHeartbeat,

    dispose(): void {
      if (heartbeatTimer) {
        clearInterval(heartbeatTimer);
        heartbeatTimer = null;
      }
    },
  };
}
