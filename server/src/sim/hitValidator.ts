import { TABLE_CZ, type TeamSide } from '../../../shared/src/constants.js';
import { evPosFromWire, evVecFromWire, posePosToCanonical, type Vec3Tuple } from '../../../shared/src/frames.js';
import type { LegacyBundle } from '../../../shared/src/legacy.d.js';
import type { ServerConfig } from '../config.js';
import type { BallHistory } from './history.js';

export interface HitValidationContext {
  senderSide: TeamSide;
  rulesState: string;
  rulesServerSide: TeamSide;
  lastHitterSide: TeamSide | null;
  lastHitTMs: number;
  nowMs: number;
  history: BallHistory;
  senderPose: Record<string, any> | null;
  senderPoseAtMs: number;
}

export interface HitValidationResult {
  ok: boolean;
  reason?: string;
  posC?: Vec3Tuple;
  velC?: Vec3Tuple;
  spinC?: Vec3Tuple;
}

function finite3(a: unknown): a is [number, number, number] {
  return (
    Array.isArray(a) &&
    a.length === 3 &&
    Number.isFinite(a[0]) &&
    Number.isFinite(a[1]) &&
    Number.isFinite(a[2])
  );
}

export function validateIncomingHit(
  ev: Record<string, any>,
  ctx: HitValidationContext,
  cfg: ServerConfig,
  legacy: LegacyBundle,
): HitValidationResult {
  const { VP } = legacy.PPNET;
  const tableTopY = legacy.DIMS.tableTopY as number;

  if (!finite3(ev.p) || !finite3(ev.v) || !finite3(ev.s)) {
    return { ok: false, reason: 'non_finite' };
  }

  const posC = evPosFromWire(ctx.senderSide, ev.p, tableTopY);
  const velC = evVecFromWire(ctx.senderSide, ev.v);
  const spinC = evVecFromWire(ctx.senderSide, ev.s);

  const speed = Math.hypot(velC[0], velC[1], velC[2]);
  if (speed > VP.MAX_BALL_SPEED) {
    return { ok: false, reason: 'speed_exceeded' };
  }

  const spinMag = Math.hypot(spinC[0], spinC[1], spinC[2]);
  if (spinMag > VP.MAX_SPIN) {
    return { ok: false, reason: 'spin_exceeded' };
  }

  const tHit = typeof ev.tHit === 'number' && Number.isFinite(ev.tHit) ? ev.tHit : ctx.nowMs;
  if (tHit > ctx.nowMs + VP.TOL_FUTURE) {
    return { ok: false, reason: 'future_timestamp' };
  }

  const kind = ev.kind | 0;
  if (kind !== 2) {
    const gapMs = (VP.MIN_HIT_GAP || 0.15) * 1000;
    if (ctx.lastHitTMs > 0 && tHit - ctx.lastHitTMs < gapMs) {
      return { ok: false, reason: 'hit_cadence' };
    }
  }

  if (kind === 1 || kind === 2) {
    // Saque o lanzamiento de saque
    if (ctx.rulesState !== 'serve') {
      return { ok: false, reason: 'not_serve_state' };
    }
    if (ctx.rulesServerSide !== ctx.senderSide) {
      return { ok: false, reason: 'not_server' };
    }
    // Comprobación de lado del jugador que saca
    if (ctx.senderSide === 'A' && posC[2] < TABLE_CZ - 0.35) {
      return { ok: false, reason: 'wrong_half_serve' };
    }
    if (ctx.senderSide === 'B' && posC[2] > TABLE_CZ + 0.35) {
      return { ok: false, reason: 'wrong_half_serve' };
    }
    if (ctx.senderPose && ctx.nowMs - ctx.senderPoseAtMs < 500) {
      const fl = ctx.senderPose.fl | 0;
      const padLeft = (fl & 4) !== 0;
      const handRaw = kind === 2 ? (padLeft ? ctx.senderPose.rp : ctx.senderPose.lp) : (padLeft ? ctx.senderPose.lp : ctx.senderPose.rp);
      if (finite3(handRaw)) {
        const handC = posePosToCanonical(ctx.senderSide, handRaw);
        const d = Math.hypot(posC[0] - handC[0], posC[1] - handC[1], posC[2] - handC[2]);
        if (d > VP.HIT_NEAR_PAD) {
          return { ok: false, reason: 'pad_too_far_serve' };
        }
      }
    }
    return { ok: true, posC, velC, spinC };
  }

  // Golpe de rally (kind === 0)
  if (ctx.rulesState !== 'rally') {
    return { ok: false, reason: 'not_rally_state' };
  }
  if (ctx.lastHitterSide === ctx.senderSide) {
    return { ok: false, reason: 'double_hit_side' };
  }

  if (ctx.senderSide === 'A' && posC[2] < TABLE_CZ - 0.40) {
    return { ok: false, reason: 'wrong_half_rally' };
  }
  if (ctx.senderSide === 'B' && posC[2] > TABLE_CZ + 0.40) {
    return { ok: false, reason: 'wrong_half_rally' };
  }

  // Compensación de lag (rewind sobre el historial)
  const rewindMs = ctx.nowMs - tHit;
  if (rewindMs > cfg.hitMaxRewindMs) {
    return { ok: false, reason: 'rewind_too_old' };
  }

  const snap = ctx.history.sampleAt(tHit);
  if (snap) {
    const dist = Math.hypot(posC[0] - snap.px, posC[1] - snap.py, posC[2] - snap.pz);
    if (dist > cfg.hitPosTolM) {
      return { ok: false, reason: 'ball_pos_mismatch' };
    }
  }

  return { ok: true, posC, velC, spinC };
}
