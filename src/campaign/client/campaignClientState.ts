import {
  DEFAULT_CRITICAL_HP_RATIO,
  computeBuildingVisualState,
  type ActiveLockSnapshot,
  type AttackCommittedPayload,
  type BuildingDamageVisualState,
  type BuildingPlacementSlot,
  type CampaignBuildingId,
  type CampaignClubId,
  type CampaignDivision,
  type CampaignErrorPayload,
  type CampaignLockId,
  type CampaignServerEvent,
  type CampaignSiegeId,
  type CatapultSalvoPayload,
  type CatapultSalvoPhase,
  type MoraleSnapshotView,
  type SiegeBuildingSnapshot,
  type SiegeStatus,
  type UtcIsoString,
} from '../sharedTypes.ts';

/**
 * Browser & Meta Quest 3 WebXR-safe immutable state reducer and store
 * consuming `docs/campaign/contracts/ws-events-v1.2.md` server events.
 *
 * ZERO Node.js runtime imports.
 */

export interface ClientBuildingView extends SiegeBuildingSnapshot {
  visualState: BuildingDamageVisualState;
  hpRatio: number;
}

export interface ClientLockView extends ActiveLockSnapshot {
  lastReason: string | null;
}

export type ClientSalvoView = CatapultSalvoPayload;

export interface SeasonProgressView {
  payToWinAllowed: false;
  vrXpEarnedThisWeek: number;
  weeklyVrXpCap: number;
  unlockedClubBadges: string[];
  unlockedPlayerBadges: string[];
}

export interface CampaignClientState {
  siegeId: CampaignSiegeId | null;
  status: SiegeStatus | null;
  division: CampaignDivision | null;
  rulesetVersion: string | null;
  attackerClubId: CampaignClubId | null;
  defenderClubId: CampaignClubId | null;
  freezeAtUtc: UtcIsoString | null;
  opensAtUtc: UtcIsoString | null;
  closesAtUtc: UtcIsoString | null;
  attackerPoints: number;
  defenderPoints: number;
  winnerClubId: CampaignClubId | null;
  moraleByClub: Readonly<Record<CampaignClubId, MoraleSnapshotView>>;
  buildingsById: Readonly<Record<CampaignBuildingId, ClientBuildingView>>;
  activeLocksById: Readonly<Record<CampaignLockId, ClientLockView>>;
  activeSalvosById: Readonly<Record<string, ClientSalvoView>>;
  prepLayoutsByClub: Readonly<Record<CampaignClubId, ReadonlyArray<BuildingPlacementSlot>>>;
  catapultPhase: CatapultSalvoPhase;
  lastResolvedSalvoId: string | null;
  attackHistory: ReadonlyArray<AttackCommittedPayload>;
  lastError: CampaignErrorPayload | null;
  lastEventTsUtc: UtcIsoString | null;
  seasonProgress: SeasonProgressView;
}

export interface LockCountdownView {
  phase: 'RECONNECT' | 'SALVO' | 'GRACE' | 'HARD_CEILING' | 'EXPIRED';
  activeRemainingMs: number;
  graceRemainingMs: number;
  hardCeilingRemainingMs: number;
}

function toBuildingView(b: SiegeBuildingSnapshot): ClientBuildingView {
  const safeMax = Math.max(1, Math.ceil(b.maxHp));
  const safeCur = Math.max(0, Math.min(safeMax, Math.ceil(b.currentHp)));
  return {
    ...b,
    maxHp: safeMax,
    currentHp: safeCur,
    hpRatio: safeCur / safeMax,
    visualState: computeBuildingVisualState(safeCur, safeMax, DEFAULT_CRITICAL_HP_RATIO),
  };
}

export function createInitialCampaignClientState(
  weeklyVrXpCap: number = 1500,
): CampaignClientState {
  return {
    siegeId: null,
    status: null,
    division: null,
    rulesetVersion: null,
    attackerClubId: null,
    defenderClubId: null,
    freezeAtUtc: null,
    opensAtUtc: null,
    closesAtUtc: null,
    attackerPoints: 0,
    defenderPoints: 0,
    winnerClubId: null,
    moraleByClub: {},
    buildingsById: {},
    activeLocksById: {},
    activeSalvosById: {},
    prepLayoutsByClub: {},
    catapultPhase: 'IDLE',
    lastResolvedSalvoId: null,
    attackHistory: [],
    lastError: null,
    lastEventTsUtc: null,
    seasonProgress: {
      payToWinAllowed: false,
      vrXpEarnedThisWeek: 0,
      weeklyVrXpCap: Math.max(0, weeklyVrXpCap),
      unlockedClubBadges: [],
      unlockedPlayerBadges: [],
    },
  };
}

const MAX_ATTACK_HISTORY = 100;

export function reduceCampaignServerEvent(
  state: CampaignClientState,
  event: CampaignServerEvent,
): CampaignClientState {
  switch (event.t) {
    case 'campaign.siege.snapshot': {
      const p = event.payload;
      const moraleByClub: Record<CampaignClubId, MoraleSnapshotView> = {};
      for (const m of p.moraleSnapshot) {
        moraleByClub[m.clubId] = { ...m };
      }
      const buildingsById: Record<CampaignBuildingId, ClientBuildingView> = {};
      for (const b of p.buildings) {
        buildingsById[b.buildingId] = toBuildingView(b);
      }
      const activeLocksById: Record<CampaignLockId, ClientLockView> = {};
      for (const l of p.activeLocks) {
        activeLocksById[l.lockId] = { ...l, lastReason: null };
      }
      const activeSalvosById: Record<string, ClientSalvoView> = {};
      for (const s of p.activeSalvos ?? []) {
        activeSalvosById[s.salvoId] = { ...s };
      }
      return {
        ...state,
        siegeId: event.siegeId,
        status: p.status,
        division: p.division,
        rulesetVersion: p.rulesetVersion,
        attackerClubId: p.attackerClubId,
        defenderClubId: p.defenderClubId,
        freezeAtUtc: p.freezeAtUtc,
        opensAtUtc: p.opensAtUtc,
        closesAtUtc: p.closesAtUtc,
        attackerPoints: p.attackerPoints,
        defenderPoints: p.defenderPoints,
        winnerClubId: p.winnerClubId,
        moraleByClub,
        buildingsById,
        activeLocksById,
        activeSalvosById,
        catapultPhase: Object.keys(activeSalvosById).length > 0 ? 'IN_FLIGHT' : 'IDLE',
        lastError: null,
        lastEventTsUtc: event.tsUtc,
      };
    }

    case 'campaign.lock.acquired': {
      const p = event.payload;
      const nextLock: ClientLockView = {
        lockId: p.lockId,
        buildingId: p.buildingId,
        attackerClubId: p.attackerClubId,
        executorKind: p.executorKind,
        executorId: p.executorId,
        state: 'ACTIVE',
        acquiredAtUtc: p.acquiredAtUtc,
        lastHeartbeatUtc: p.acquiredAtUtc,
        reconnectGraceUntilUtc: null,
        salvoGraceUntilUtc: null,
        graceExpiresAtUtc: p.graceExpiresAtUtc,
        hardLockExpiresAtUtc: p.hardLockExpiresAtUtc,
        lastReason: 'ACQUIRED',
      };
      return {
        ...state,
        activeLocksById: {
          ...state.activeLocksById,
          [p.lockId]: nextLock,
        },
        lastError: null,
        lastEventTsUtc: event.tsUtc,
      };
    }

    case 'campaign.lock.hold': {
      const p = event.payload;
      const existing = state.activeLocksById[p.lockId];
      if (!existing) {
        return { ...state, lastEventTsUtc: event.tsUtc };
      }
      return {
        ...state,
        activeLocksById: {
          ...state.activeLocksById,
          [p.lockId]: {
            ...existing,
            state: p.state,
            reconnectGraceUntilUtc: p.reconnectGraceUntilUtc,
            salvoGraceUntilUtc: p.salvoGraceUntilUtc,
            hardLockExpiresAtUtc: p.hardLockExpiresAtUtc,
            lastReason: p.reason,
          },
        },
        lastEventTsUtc: event.tsUtc,
      };
    }

    case 'campaign.lock.resumed': {
      const p = event.payload;
      const existing = state.activeLocksById[p.lockId];
      if (!existing) {
        return { ...state, lastEventTsUtc: event.tsUtc };
      }
      return {
        ...state,
        activeLocksById: {
          ...state.activeLocksById,
          [p.lockId]: {
            ...existing,
            state: 'ACTIVE',
            lastHeartbeatUtc: p.resumedAtUtc,
            reconnectGraceUntilUtc: null,
            salvoGraceUntilUtc: null,
            hardLockExpiresAtUtc: p.hardLockExpiresAtUtc,
            lastReason: 'RECONNECT',
          },
        },
        lastEventTsUtc: event.tsUtc,
      };
    }

    case 'campaign.lock.released': {
      const p = event.payload;
      if (!(p.lockId in state.activeLocksById)) {
        return { ...state, lastEventTsUtc: event.tsUtc };
      }
      const nextLocks = { ...state.activeLocksById };
      delete nextLocks[p.lockId];
      return {
        ...state,
        activeLocksById: nextLocks,
        lastEventTsUtc: event.tsUtc,
      };
    }

    case 'campaign.attack.committed': {
      const p = event.payload;
      let buildingsById = state.buildingsById;
      let attackerPoints = state.attackerPoints;
      let defenderPoints = state.defenderPoints;
      let activeLocksById = state.activeLocksById;

      if (!p.idempotentReplay && p.buildingId && p.fallbackOutcome === null) {
        const b = state.buildingsById[p.buildingId];
        if (b) {
          const updatedHp = Math.max(0, Math.ceil(p.hpAfter));
          buildingsById = {
            ...state.buildingsById,
            [p.buildingId]: toBuildingView({
              ...b,
              currentHp: updatedHp,
              version: b.version + 1,
              destroyedAtUtc: p.buildingDestroyed ? p.committedAtUtc : b.destroyedAtUtc,
            }),
          };
          if (p.pointsAwarded > 0) {
            if (b.ownerClubId === state.defenderClubId) {
              attackerPoints += p.pointsAwarded;
            } else if (b.ownerClubId === state.attackerClubId) {
              defenderPoints += p.pointsAwarded;
            }
          }
        }
        // Drop any live lock tied to the committed building
        const entries = Object.entries(state.activeLocksById);
        const filtered = entries.filter(([, l]) => l.buildingId !== p.buildingId);
        if (filtered.length !== entries.length) {
          activeLocksById = Object.fromEntries(filtered);
        }
      }

      const alreadyRecorded = state.attackHistory.some((a) => a.attackId === p.attackId);
      const nextHistory = alreadyRecorded
        ? state.attackHistory
        : [...state.attackHistory, p].slice(-MAX_ATTACK_HISTORY);

      return {
        ...state,
        buildingsById,
        activeLocksById,
        attackerPoints,
        defenderPoints,
        attackHistory: nextHistory,
        lastError: null,
        lastEventTsUtc: event.tsUtc,
      };
    }

    case 'campaign.catapult.charging': {
      return {
        ...state,
        catapultPhase: 'CHARGING',
        lastError: null,
        lastEventTsUtc: event.tsUtc,
      };
    }

    case 'campaign.catapult.salvo_launched': {
      const p = event.payload;
      if (p.salvoId in state.activeSalvosById) {
        return { ...state, lastEventTsUtc: event.tsUtc };
      }
      return {
        ...state,
        activeSalvosById: {
          ...state.activeSalvosById,
          [p.salvoId]: { ...p },
        },
        catapultPhase: 'IN_FLIGHT',
        lastError: null,
        lastEventTsUtc: event.tsUtc,
      };
    }

    case 'campaign.catapult.salvo_resolved': {
      const p = event.payload;
      const nextSalvos = { ...state.activeSalvosById };
      delete nextSalvos[p.salvoId];
      const hasMore = Object.keys(nextSalvos).length > 0;
      return {
        ...state,
        activeSalvosById: nextSalvos,
        catapultPhase: hasMore ? 'IN_FLIGHT' : 'IMPACT',
        lastResolvedSalvoId: p.salvoId,
        lastEventTsUtc: event.tsUtc,
      };
    }

    case 'campaign.layout.updated': {
      const p = event.payload;
      return {
        ...state,
        prepLayoutsByClub: {
          ...state.prepLayoutsByClub,
          [p.clubId]: p.placements.map((item) => ({ ...item })),
        },
        lastError: null,
        lastEventTsUtc: event.tsUtc,
      };
    }

    case 'campaign.siege.closed': {
      const p = event.payload;
      return {
        ...state,
        status: 'CLOSED',
        attackerPoints: p.attackerPoints,
        defenderPoints: p.defenderPoints,
        winnerClubId: p.winnerClubId,
        activeLocksById: {},
        activeSalvosById: {},
        catapultPhase: 'IDLE',
        lastError: null,
        lastEventTsUtc: event.tsUtc,
      };
    }

    case 'campaign.error': {
      return {
        ...state,
        lastError: { ...event.payload },
        lastEventTsUtc: event.tsUtc,
      };
    }
  }
}

export function computeLockCountdownMs(
  lock: Pick<
    ActiveLockSnapshot,
    | 'state'
    | 'reconnectGraceUntilUtc'
    | 'salvoGraceUntilUtc'
    | 'graceExpiresAtUtc'
    | 'hardLockExpiresAtUtc'
  >,
  nowUtcMs: number,
): LockCountdownView {
  const hardMs = Date.parse(lock.hardLockExpiresAtUtc);
  const graceMs = Date.parse(lock.graceExpiresAtUtc);
  const hardCeilingRemainingMs = Math.max(0, hardMs - nowUtcMs);
  const graceRemainingMs = Math.max(0, Math.min(graceMs, hardMs) - nowUtcMs);

  if (hardCeilingRemainingMs <= 0) {
    return { phase: 'EXPIRED', activeRemainingMs: 0, graceRemainingMs: 0, hardCeilingRemainingMs: 0 };
  }

  if (lock.state === 'SALVO_GRACE' && lock.salvoGraceUntilUtc) {
    const rem = Math.max(0, Math.min(Date.parse(lock.salvoGraceUntilUtc), hardMs) - nowUtcMs);
    return {
      phase: rem > 0 ? 'SALVO' : 'EXPIRED',
      activeRemainingMs: rem,
      graceRemainingMs,
      hardCeilingRemainingMs,
    };
  }

  if (lock.state === 'RECONNECT_HOLD' && lock.reconnectGraceUntilUtc) {
    const rem = Math.max(0, Math.min(Date.parse(lock.reconnectGraceUntilUtc), hardMs) - nowUtcMs);
    return {
      phase: rem > 0 ? 'RECONNECT' : 'EXPIRED',
      activeRemainingMs: rem,
      graceRemainingMs,
      hardCeilingRemainingMs,
    };
  }

  if (graceRemainingMs <= hardCeilingRemainingMs) {
    return {
      phase: graceRemainingMs > 0 ? 'GRACE' : 'EXPIRED',
      activeRemainingMs: graceRemainingMs,
      graceRemainingMs,
      hardCeilingRemainingMs,
    };
  }

  return {
    phase: 'HARD_CEILING',
    activeRemainingMs: hardCeilingRemainingMs,
    graceRemainingMs,
    hardCeilingRemainingMs,
  };
}

export function advanceClientSalvoPhase(
  salvo: Pick<CatapultSalvoPayload, 'launchAtUtc' | 'impactAtUtc'>,
  nowUtcMs: number,
): 'FIRING' | 'IN_FLIGHT' | 'IMPACT' {
  const launchMs = Date.parse(salvo.launchAtUtc);
  const impactMs = Date.parse(salvo.impactAtUtc);
  if (nowUtcMs <= launchMs) return 'FIRING';
  if (nowUtcMs >= impactMs) return 'IMPACT';
  return 'IN_FLIGHT';
}

export interface CampaignClientStore {
  getState(): CampaignClientState;
  dispatch(event: CampaignServerEvent): CampaignClientState;
  subscribe(listener: () => void): () => void;
}

/**
 * Minimal React `useSyncExternalStore`- and WebXR render-loop-compatible store.
 */
export function createCampaignClientStore(
  initialState: CampaignClientState = createInitialCampaignClientState(),
): CampaignClientStore {
  let state = initialState;
  const listeners = new Set<() => void>();

  return {
    getState: () => state,
    dispatch: (event) => {
      const next = reduceCampaignServerEvent(state, event);
      if (next !== state) {
        state = next;
        for (const fn of listeners) fn();
      }
      return state;
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
