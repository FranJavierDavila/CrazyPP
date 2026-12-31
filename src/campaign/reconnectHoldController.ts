import type { RulesetConfig } from './configLoader.ts';

export type HoldState =
  | 'ACTIVE'
  | 'RECONNECT_HOLD'
  | 'SALVO_GRACE'
  | 'COMMITTED'
  | 'RELEASED'
  | 'EXPIRED';

export type HoldEventReason =
  | 'ACQUIRED'
  | 'HEARTBEAT'
  | 'DISCONNECT'
  | 'SALVO_IN_FLIGHT'
  | 'RECONNECT'
  | 'HEARTBEAT_TIMEOUT'
  | 'RECONNECT_TIMEOUT'
  | 'SALVO_TIMEOUT'
  | 'GRACE_TIMEOUT'
  | 'HARD_LOCK_CEILING'
  | 'COMMITTED'
  | 'RELEASED';

export type ReconnectTimers = Pick<
  RulesetConfig['timers'],
  | 'attackHeartbeatMs'
  | 'reconnectGraceSeconds'
  | 'salvoGraceSeconds'
  | 'graceSeconds'
  | 'hardLockCeilingSeconds'
>;

export interface ReconnectHoldSnapshot {
  lockId: string;
  siegeId: string;
  buildingId: string;
  executorId: string;
  state: HoldState;
  acquiredAtUtcMs: number;
  lastHeartbeatUtcMs: number;
  disconnectedAtUtcMs: number | null;
  reconnectGraceUntilUtcMs: number | null;
  salvoGraceUntilUtcMs: number | null;
  graceExpiresAtUtcMs: number;
  hardLockCeilingUtcMs: number;
  releasedAtUtcMs: number | null;
  lastReason: HoldEventReason;
}

export interface HoldTransitionResult {
  snapshot: ReconnectHoldSnapshot;
  changed: boolean;
  reason: HoldEventReason;
  nextDeadlineUtcMs: number | null;
}

function isTerminal(state: HoldState): boolean {
  return state === 'COMMITTED' || state === 'RELEASED' || state === 'EXPIRED';
}

function clampToCeiling(candidateMs: number, ceilingMs: number): number {
  return Math.min(candidateMs, ceilingMs);
}

/**
 * Pure, clock-injectable reconnect & lock-hold state machine for Campaign v1.2.0.
 *
 * Enforces all five ruleset timers:
 *  - attackHeartbeatMs (default 2500 ms)
 *  - reconnectGraceSeconds (default 10 s)
 *  - salvoGraceSeconds (default 18 s)
 *  - graceSeconds (default 60 s)
 *  - hardLockCeilingSeconds (default 90 s, ABSOLUTE & non-extendable)
 */
export class ReconnectHoldController {
  private readonly timers: ReconnectTimers;
  private snap: ReconnectHoldSnapshot;

  constructor(params: {
    lockId: string;
    siegeId: string;
    buildingId: string;
    executorId: string;
    acquiredAtUtcMs: number;
    timers: ReconnectTimers;
  }) {
    this.timers = { ...params.timers };
    const t0 = params.acquiredAtUtcMs;
    const hardCeiling = t0 + this.timers.hardLockCeilingSeconds * 1000;
    const graceEnd = clampToCeiling(t0 + this.timers.graceSeconds * 1000, hardCeiling);

    this.snap = {
      lockId: params.lockId,
      siegeId: params.siegeId,
      buildingId: params.buildingId,
      executorId: params.executorId,
      state: 'ACTIVE',
      acquiredAtUtcMs: t0,
      lastHeartbeatUtcMs: t0,
      disconnectedAtUtcMs: null,
      reconnectGraceUntilUtcMs: null,
      salvoGraceUntilUtcMs: null,
      graceExpiresAtUtcMs: graceEnd,
      hardLockCeilingUtcMs: hardCeiling,
      releasedAtUtcMs: null,
      lastReason: 'ACQUIRED',
    };
  }

  /**
   * Reconstructs a controller from persisted SQLite timestamps without
   * re-deriving hold deadlines (prevents clock drift across server restarts, Audit A11).
   */
  static fromPersisted(params: {
    lockId: string;
    siegeId: string;
    buildingId: string;
    executorId: string;
    state: HoldState;
    acquiredAtUtcMs: number;
    lastHeartbeatUtcMs: number;
    disconnectedAtUtcMs?: number | null;
    reconnectGraceUntilUtcMs: number | null;
    salvoGraceUntilUtcMs: number | null;
    graceExpiresAtUtcMs: number;
    hardLockCeilingUtcMs: number;
    timers: ReconnectTimers;
  }): ReconnectHoldController {
    const ctrl = new ReconnectHoldController({
      lockId: params.lockId,
      siegeId: params.siegeId,
      buildingId: params.buildingId,
      executorId: params.executorId,
      acquiredAtUtcMs: params.acquiredAtUtcMs,
      timers: params.timers,
    });
    const hardCeiling = params.hardLockCeilingUtcMs;
    ctrl.snap = {
      lockId: params.lockId,
      siegeId: params.siegeId,
      buildingId: params.buildingId,
      executorId: params.executorId,
      state: params.state,
      acquiredAtUtcMs: params.acquiredAtUtcMs,
      lastHeartbeatUtcMs: params.lastHeartbeatUtcMs,
      disconnectedAtUtcMs:
        params.disconnectedAtUtcMs !== undefined
          ? params.disconnectedAtUtcMs
          : params.state === 'RECONNECT_HOLD' || params.state === 'SALVO_GRACE'
            ? params.lastHeartbeatUtcMs
            : null,
      reconnectGraceUntilUtcMs:
        params.reconnectGraceUntilUtcMs === null
          ? null
          : clampToCeiling(params.reconnectGraceUntilUtcMs, hardCeiling),
      salvoGraceUntilUtcMs:
        params.salvoGraceUntilUtcMs === null
          ? null
          : clampToCeiling(params.salvoGraceUntilUtcMs, hardCeiling),
      graceExpiresAtUtcMs: clampToCeiling(params.graceExpiresAtUtcMs, hardCeiling),
      hardLockCeilingUtcMs: hardCeiling,
      releasedAtUtcMs: null,
      lastReason:
        params.state === 'SALVO_GRACE'
          ? 'SALVO_IN_FLIGHT'
          : params.state === 'RECONNECT_HOLD'
            ? 'DISCONNECT'
            : 'ACQUIRED',
    };
    return ctrl;
  }

  getSnapshot(): ReconnectHoldSnapshot {
    return { ...this.snap };
  }

  getNextDeadlineUtcMs(): number | null {
    if (isTerminal(this.snap.state)) return null;
    const candidates = [this.snap.graceExpiresAtUtcMs, this.snap.hardLockCeilingUtcMs];
    if (this.snap.state === 'ACTIVE') {
      candidates.push(this.snap.lastHeartbeatUtcMs + this.timers.attackHeartbeatMs);
    }
    if (this.snap.reconnectGraceUntilUtcMs !== null) {
      candidates.push(this.snap.reconnectGraceUntilUtcMs);
    }
    if (this.snap.salvoGraceUntilUtcMs !== null) {
      candidates.push(this.snap.salvoGraceUntilUtcMs);
    }
    return Math.min(...candidates);
  }

  private expire(nowUtcMs: number, reason: HoldEventReason): HoldTransitionResult {
    this.snap.state = 'EXPIRED';
    this.snap.releasedAtUtcMs = nowUtcMs;
    this.snap.lastReason = reason;
    return { snapshot: this.getSnapshot(), changed: true, reason, nextDeadlineUtcMs: null };
  }

  onTick(nowUtcMs: number): HoldTransitionResult {
    if (isTerminal(this.snap.state)) {
      return {
        snapshot: this.getSnapshot(),
        changed: false,
        reason: this.snap.lastReason,
        nextDeadlineUtcMs: null,
      };
    }

    // Absolute ceiling check FIRST — never extendable by heartbeats or reconnects.
    if (nowUtcMs >= this.snap.hardLockCeilingUtcMs) {
      return this.expire(nowUtcMs, 'HARD_LOCK_CEILING');
    }

    if (nowUtcMs >= this.snap.graceExpiresAtUtcMs) {
      return this.expire(nowUtcMs, 'GRACE_TIMEOUT');
    }

    if (
      this.snap.state === 'SALVO_GRACE' &&
      this.snap.salvoGraceUntilUtcMs !== null &&
      nowUtcMs >= this.snap.salvoGraceUntilUtcMs
    ) {
      return this.expire(nowUtcMs, 'SALVO_TIMEOUT');
    }

    if (
      this.snap.state === 'RECONNECT_HOLD' &&
      this.snap.reconnectGraceUntilUtcMs !== null &&
      nowUtcMs >= this.snap.reconnectGraceUntilUtcMs
    ) {
      return this.expire(nowUtcMs, 'RECONNECT_TIMEOUT');
    }

    if (
      this.snap.state === 'ACTIVE' &&
      nowUtcMs - this.snap.lastHeartbeatUtcMs > this.timers.attackHeartbeatMs
    ) {
      // Transition missed heartbeat into bounded reconnect hold window.
      this.snap.state = 'RECONNECT_HOLD';
      this.snap.disconnectedAtUtcMs = nowUtcMs;
      this.snap.reconnectGraceUntilUtcMs = clampToCeiling(
        nowUtcMs + this.timers.reconnectGraceSeconds * 1000,
        this.snap.hardLockCeilingUtcMs,
      );
      this.snap.lastReason = 'HEARTBEAT_TIMEOUT';
      return {
        snapshot: this.getSnapshot(),
        changed: true,
        reason: 'HEARTBEAT_TIMEOUT',
        nextDeadlineUtcMs: this.getNextDeadlineUtcMs(),
      };
    }

    return {
      snapshot: this.getSnapshot(),
      changed: false,
      reason: this.snap.lastReason,
      nextDeadlineUtcMs: this.getNextDeadlineUtcMs(),
    };
  }

  onHeartbeat(nowUtcMs: number): HoldTransitionResult {
    const tick = this.onTick(nowUtcMs);
    if (isTerminal(this.snap.state)) return tick;
    if (this.snap.state === 'RECONNECT_HOLD') {
      return this.onReconnect(nowUtcMs);
    }
    this.snap.lastHeartbeatUtcMs = nowUtcMs;
    this.snap.lastReason = 'HEARTBEAT';
    return {
      snapshot: this.getSnapshot(),
      changed: tick.changed,
      reason: 'HEARTBEAT',
      nextDeadlineUtcMs: this.getNextDeadlineUtcMs(),
    };
  }

  onDisconnect(nowUtcMs: number, opts?: { salvoInFlight?: boolean }): HoldTransitionResult {
    const tick = this.onTick(nowUtcMs);
    if (isTerminal(this.snap.state)) return tick;

    this.snap.disconnectedAtUtcMs = nowUtcMs;
    if (opts?.salvoInFlight) {
      this.snap.state = 'SALVO_GRACE';
      this.snap.salvoGraceUntilUtcMs = clampToCeiling(
        nowUtcMs + this.timers.salvoGraceSeconds * 1000,
        this.snap.hardLockCeilingUtcMs,
      );
      this.snap.reconnectGraceUntilUtcMs = null;
      this.snap.lastReason = 'SALVO_IN_FLIGHT';
    } else {
      this.snap.state = 'RECONNECT_HOLD';
      this.snap.reconnectGraceUntilUtcMs = clampToCeiling(
        nowUtcMs + this.timers.reconnectGraceSeconds * 1000,
        this.snap.hardLockCeilingUtcMs,
      );
      this.snap.salvoGraceUntilUtcMs = null;
      this.snap.lastReason = 'DISCONNECT';
    }

    return {
      snapshot: this.getSnapshot(),
      changed: true,
      reason: this.snap.lastReason,
      nextDeadlineUtcMs: this.getNextDeadlineUtcMs(),
    };
  }

  onReconnect(nowUtcMs: number): HoldTransitionResult {
    const tick = this.onTick(nowUtcMs);
    if (isTerminal(this.snap.state)) return tick;
    if (this.snap.state === 'ACTIVE') {
      this.snap.lastHeartbeatUtcMs = nowUtcMs;
      return {
        snapshot: this.getSnapshot(),
        changed: false,
        reason: 'HEARTBEAT',
        nextDeadlineUtcMs: this.getNextDeadlineUtcMs(),
      };
    }

    this.snap.state = 'ACTIVE';
    this.snap.lastHeartbeatUtcMs = nowUtcMs;
    this.snap.disconnectedAtUtcMs = null;
    this.snap.reconnectGraceUntilUtcMs = null;
    this.snap.salvoGraceUntilUtcMs = null;
    this.snap.lastReason = 'RECONNECT';
    // NOTE: hardLockCeilingUtcMs and graceExpiresAtUtcMs are NEVER extended.
    return {
      snapshot: this.getSnapshot(),
      changed: true,
      reason: 'RECONNECT',
      nextDeadlineUtcMs: this.getNextDeadlineUtcMs(),
    };
  }

  onCommit(nowUtcMs: number): HoldTransitionResult {
    const tick = this.onTick(nowUtcMs);
    if (isTerminal(this.snap.state)) return tick;

    this.snap.state = 'COMMITTED';
    this.snap.releasedAtUtcMs = nowUtcMs;
    this.snap.lastReason = 'COMMITTED';
    return { snapshot: this.getSnapshot(), changed: true, reason: 'COMMITTED', nextDeadlineUtcMs: null };
  }

  onRelease(nowUtcMs: number): HoldTransitionResult {
    if (isTerminal(this.snap.state)) {
      return {
        snapshot: this.getSnapshot(),
        changed: false,
        reason: this.snap.lastReason,
        nextDeadlineUtcMs: null,
      };
    }

    this.snap.state = 'RELEASED';
    this.snap.releasedAtUtcMs = nowUtcMs;
    this.snap.lastReason = 'RELEASED';
    return { snapshot: this.getSnapshot(), changed: true, reason: 'RELEASED', nextDeadlineUtcMs: null };
  }

  toUtcLockFields(): {
    state: HoldState;
    lastHeartbeatUtc: string;
    reconnectGraceUntilUtc: string | null;
    salvoGraceUntilUtc: string | null;
    graceExpiresAtUtc: string;
    hardLockExpiresAtUtc: string;
    releasedAtUtc: string | null;
  } {
    const iso = (ms: number | null) => (ms === null ? null : new Date(ms).toISOString());
    return {
      state: this.snap.state,
      lastHeartbeatUtc: new Date(this.snap.lastHeartbeatUtcMs).toISOString(),
      reconnectGraceUntilUtc: iso(this.snap.reconnectGraceUntilUtcMs),
      salvoGraceUntilUtc: iso(this.snap.salvoGraceUntilUtcMs),
      graceExpiresAtUtc: new Date(this.snap.graceExpiresAtUtcMs).toISOString(),
      hardLockExpiresAtUtc: new Date(this.snap.hardLockCeilingUtcMs).toISOString(),
      releasedAtUtc: iso(this.snap.releasedAtUtcMs),
    };
  }
}
