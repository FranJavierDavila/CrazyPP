import {
  CATAPULT_DEFAULT_ARC_HEIGHT_M,
  type CatapultSalvoPhase,
} from '../sharedTypes.ts';

/**
 * Pure, engine-agnostic parabolic trajectory helper for Meta Quest 3 WebXR / Three.js.
 * ZERO Node.js runtime imports.
 */

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface CatapultTrajectorySample {
  progress: number;
  position: Vec3;
  phase: 'FIRING' | 'IN_FLIGHT' | 'IMPACT';
}

function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

/**
 * Deterministic parabolic interpolation between `origin` and `target`.
 * At progress=0 returns `origin`; at progress=0.5 peaks at midY + arcHeight; at progress=1 returns `target`.
 */
export function sampleCatapultParabola(
  origin: Vec3,
  target: Vec3,
  progress: number,
  arcHeight: number = CATAPULT_DEFAULT_ARC_HEIGHT_M,
): Vec3 {
  const t = clamp01(progress);
  const safeArc = Number.isFinite(arcHeight) && arcHeight > 0 ? arcHeight : 0;
  return {
    x: origin.x + (target.x - origin.x) * t,
    y: origin.y + (target.y - origin.y) * t + 4 * safeArc * t * (1 - t),
    z: origin.z + (target.z - origin.z) * t,
  };
}

/**
 * Returns normalized flight progress in [0, 1] from UTC timestamps.
 */
export function computeSalvoProgress(
  launchAtUtc: string,
  impactAtUtc: string,
  nowUtcMs: number,
): number {
  const startMs = Date.parse(launchAtUtc);
  const endMs = Date.parse(impactAtUtc);
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) {
    return nowUtcMs >= endMs ? 1 : 0;
  }
  return clamp01((nowUtcMs - startMs) / (endMs - startMs));
}

/**
 * Single-axis X rotation helper (degrees) for procedural `catapult_arm` animation.
 */
export function computeCatapultArmAngleDeg(
  phase: CatapultSalvoPhase,
  progress: number,
  swingRangeDeg: [number, number] = [-55, 45],
): number {
  const [cockedDeg, releasedDeg] = swingRangeDeg;
  const t = clamp01(progress);
  if (phase === 'CHARGING') return cockedDeg;
  if (phase === 'FIRING') return cockedDeg + (releasedDeg - cockedDeg) * t;
  if (phase === 'IN_FLIGHT') return releasedDeg;
  if (phase === 'IMPACT') return releasedDeg + (cockedDeg - releasedDeg) * (t * 0.35);
  return 0;
}

export function sampleCatapultSalvo(
  origin: Vec3,
  target: Vec3,
  launchAtUtc: string,
  impactAtUtc: string,
  nowUtcMs: number,
  arcHeightM: number = CATAPULT_DEFAULT_ARC_HEIGHT_M,
): CatapultTrajectorySample {
  const progress = computeSalvoProgress(launchAtUtc, impactAtUtc, nowUtcMs);
  const phase: 'FIRING' | 'IN_FLIGHT' | 'IMPACT' =
    progress <= 0 ? 'FIRING' : progress >= 1 ? 'IMPACT' : 'IN_FLIGHT';
  return {
    progress,
    position: sampleCatapultParabola(origin, target, progress, arcHeightM),
    phase,
  };
}
