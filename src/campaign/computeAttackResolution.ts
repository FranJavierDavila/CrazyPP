import type {
  ChallengeTier,
  CombatCurveConfig,
  ExecutorKind,
  FallbackOutcome,
  MoraleConfig,
} from './configLoader.ts';

export type { ExecutorKind, FallbackOutcome };

export const EXECUTION_ORDER_RANK: Readonly<Record<ExecutorKind, 1 | 2 | 3>> = Object.freeze({
  HUMAN: 1,
  WILDCARD_BOT: 2,
  SUBSTITUTE_BOT: 3,
});

export interface TargetBuildingState {
  buildingId: string;
  slotIndex: number;
  modelKey: string;
  variant?: string | null;
  isHq: boolean;
  maxHp: number;
  currentHp: number;
  points: number;
  distanceFactor: number;
  auraType?: 'ADJACENT_MITIGATION_PCT' | null;
  auraValue: number;
  /** True when another executor currently holds an unexpired lock. */
  isLocked?: boolean;
  /** True when attacking this target crosses a red/high-risk trajectory. */
  isRedTrajectory?: boolean;
  /** True when this target is already assigned to another bot in the same wave. */
  isAssignedThisWave?: boolean;
  /** Sum of ADJACENT_MITIGATION_PCT auras from alive adjacent buildings. */
  adjacentAuraMitigationPct?: number;
}

export interface DefenderEnergyInputs {
  /** Normalized factor [0..1] representing active defensive bot readiness. */
  defensiveBotFactor: number;
  /** Normalized factor [0..1] representing structural defense integrity. */
  structuralMitigationFactor: number;
  /** Normalized factor [0..1] representing remaining freshness against salvo wear. */
  salvoWearFactor: number;
}

export interface OptionalMicroAimInput {
  angleDeg: number;
}

export interface MoraleCalculationInput {
  activeMembersRatio: number;
  completedObjectivePct: number;
  eligibleRosterSize: number;
  participantsCount: number;
  skillIndex: number;
  challengeTier: ChallengeTier;
}

export interface MoraleCalculationResult {
  participationBonusPct: number;
  objectivesBonusPct: number;
  challengeBonusPct: number;
  totalBonusPct: number;
}

export interface AttackResolutionInput {
  combatCurve: CombatCurveConfig;
  executorKind: ExecutorKind;
  attackerEnergy: number;
  /** Frozen morale bonus [0..10] captured at siege open (scales outgoing damage, A6). */
  moraleBonusPct: number;
  target: TargetBuildingState | null;
  /** Total alive buildings remaining on defender board (used for BOARD_CLEARED_NO_OP). */
  aliveBuildingsCount: number;
  defenderEnergyInputs?: DefenderEnergyInputs;
  /** Optional cosmetic micro-aim (guaranteed affectsCompetitiveResult = false). */
  optionalMicroAim?: OptionalMicroAimInput;
}

export interface AttackResolutionResult {
  executorKind: ExecutorKind;
  executionOrderRank: 1 | 2 | 3;
  buildingId: string | null;
  shotsFired: number;
  energyPerShot: number;
  attackerEnergy: number;
  defenderEnergy: number;
  defenderEnergyDisabled: boolean;
  executorMultiplier: number;
  moraleBonusPct: number;
  auraMitigationPct: number;
  defenseMitigationPct: number;
  effectiveMitigationPct: number;
  rawDamage: number;
  effectiveDamage: number;
  hpBefore: number;
  hpAfter: number;
  buildingDestroyed: boolean;
  pointsAwarded: number;
  fallbackOutcome: FallbackOutcome | null;
  microAimAppliedCosmetically: boolean;
  microAimAffectsCompetitiveResult: false;
}

export interface BotTargetSelectionResult {
  target: TargetBuildingState | null;
  score: number | null;
  fallbackOutcome: FallbackOutcome | null;
}

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return v < min ? min : v > max ? max : v;
}

function roundToStep(value: number, step: number): number {
  if (!(step > 0)) return value;
  return Math.round(value / step) * step;
}

function roundHp(value: number, mode: CombatCurveConfig['hpRoundingMode']): number {
  if (mode === 'FLOOR') return Math.floor(value);
  if (mode === 'ROUND') return Math.round(value);
  return Math.ceil(value);
}

/**
 * Computes effective shots for an attack from attacker energy and building distanceFactor.
 * Clamped to [0, maxShotsPerAttack].
 */
export function computeEffectiveShots(
  combatCurve: CombatCurveConfig,
  attackerEnergy: number,
  distanceFactor: number,
): { shots: number; energyPerShot: number } {
  const effDist = Math.max(combatCurve.minDistanceFactor, Number.isFinite(distanceFactor) ? distanceFactor : 1);
  const energyPerShot = combatCurve.baseMinEnergyPerShot * effDist;
  if (!(attackerEnergy > 0) || !(energyPerShot > 0)) {
    return { shots: 0, energyPerShot };
  }
  const rawShots = Math.floor(attackerEnergy / energyPerShot);
  return {
    shots: clamp(rawShots, 0, combatCurve.maxShotsPerAttack),
    energyPerShot,
  };
}

/**
 * Decision A6: bounded, monotonic defenderEnergy composition from combat_curve weights.
 * Formula: energyScale * (w_bot * botFactor + w_struct * structuralFactor + w_wear * salvoWearFactor).
 */
export function computeDefenderEnergy(
  combatCurve: CombatCurveConfig,
  inputs?: DefenderEnergyInputs,
): number {
  if (!inputs) return 0;
  const { weights, energyScale } = combatCurve.defenderEnergy;
  const weighted =
    weights.defensiveBot * clamp(inputs.defensiveBotFactor, 0, 1) +
    weights.structuralMitigation * clamp(inputs.structuralMitigationFactor, 0, 1) +
    weights.salvoWear * clamp(inputs.salvoWearFactor, 0, 1);
  return clamp(energyScale * weighted, 0, energyScale);
}

/**
 * Decision A6: monotonic bounded defense mitigation from defenderEnergy.
 * Disabled against SUBSTITUTE_BOT when disableDefenderEnergyVsSubstitute = true.
 */
export function computeDefenseMitigation(
  combatCurve: CombatCurveConfig,
  executorKind: ExecutorKind,
  defenderEnergy: number,
): { defenseMitigationPct: number; disabled: boolean } {
  const def = combatCurve.defenderEnergy;
  if (executorKind === 'SUBSTITUTE_BOT' && def.disableDefenderEnergyVsSubstitute) {
    return { defenseMitigationPct: 0, disabled: true };
  }
  const ratio = clamp(defenderEnergy / def.referenceEnergy, 0, 1);
  return {
    defenseMitigationPct: clamp(ratio * def.defenseMitigationCap, 0, def.defenseMitigationCap),
    disabled: false,
  };
}

/**
 * Computes frozen morale bonus percentage (capped at morale.maxTotalBonusPct = 10.0%)
 * strictly honoring per-pillar rounding steps.
 */
export function computeMoraleBonusPct(
  morale: MoraleConfig,
  input: MoraleCalculationInput,
): MoraleCalculationResult {
  const partRatio = clamp(input.activeMembersRatio / morale.participation.referenceActiveRatio, 0, 1);
  const participationBonusPct = clamp(
    roundToStep(partRatio * morale.participation.maxBonusPct, morale.participation.roundingStepPct),
    0,
    morale.participation.maxBonusPct,
  );

  // Objectives scale by highest reached milestone percentage (25/50/75/100)
  const sortedMilestones = [...morale.objectives.milestonesPct].sort((a, b) => a - b);
  let reachedPct = 0;
  for (const ms of sortedMilestones) {
    if (input.completedObjectivePct >= ms) reachedPct = ms;
  }
  const objectivesBonusPct = clamp(
    roundToStep((reachedPct / 100) * morale.objectives.maxBonusPct, morale.objectives.roundingStepPct),
    0,
    morale.objectives.maxBonusPct,
  );

  const ch = morale.challengeMoral;
  const tierWeight = ch.tierWeights[input.challengeTier] ?? 0;
  const maxTierWeight = Math.max(...Object.values(ch.tierWeights), 1);
  const participantScale = clamp(input.participantsCount / ch.minParticipantsForFullScale, 0, 1);
  const rosterScale = input.eligibleRosterSize >= ch.minRosterFloor
    ? 1
    : clamp(input.eligibleRosterSize / ch.minRosterFloor, 0, 1);
  const skillScale = clamp(input.skillIndex / ch.targetSkillIndex, 0, 1.5);
  const rawChallenge =
    ch.maxBonusPct * (tierWeight / maxTierWeight) * participantScale * rosterScale * Math.min(1, skillScale);
  const challengeBonusPct = clamp(
    roundToStep(rawChallenge, ch.roundingStepPct),
    0,
    ch.maxBonusPct,
  );

  const totalBonusPct = clamp(
    Number((participationBonusPct + objectivesBonusPct + challengeBonusPct).toFixed(4)),
    0,
    morale.maxTotalBonusPct,
  );

  return {
    participationBonusPct: Number(participationBonusPct.toFixed(2)),
    objectivesBonusPct: Number(objectivesBonusPct.toFixed(2)),
    challengeBonusPct: Number(challengeBonusPct.toFixed(2)),
    totalBonusPct: Number(totalBonusPct.toFixed(2)),
  };
}

/**
 * Decision A4 + A6: separate HQ structural HP bonus (capped at hqStructuralHpBonusCapPct = 5.0%).
 */
export function computeHqMaxHp(
  baseMaxHp: number,
  isHq: boolean,
  hqStructuralHpBonusPct: number,
  morale: MoraleConfig,
): number {
  if (!isHq) return Math.max(1, Math.ceil(baseMaxHp));
  const clampedPct = clamp(hqStructuralHpBonusPct, 0, morale.hqStructuralHpBonusCapPct);
  return Math.max(1, Math.ceil(baseMaxHp * (1 + clampedPct / 100)));
}

/**
 * Deterministic bot target selection respecting active locks, red trajectories,
 * finisher bonuses, aura breakers, inverse distance, core penalty, and target spread.
 */
export function selectBotTarget(
  combatCurve: CombatCurveConfig,
  botKind: 'WILDCARD_BOT' | 'SUBSTITUTE_BOT',
  attackerEnergy: number,
  candidates: TargetBuildingState[],
): BotTargetSelectionResult {
  const alive = candidates.filter((b) => b.currentHp > 0);
  if (alive.length === 0) {
    return { target: null, score: null, fallbackOutcome: 'BOARD_CLEARED_NO_OP' };
  }

  const bt = combatCurve.botTargeting;
  const available = bt.respectActiveLocks ? alive.filter((b) => !b.isLocked) : alive;
  const energyViable = available.filter(
    (b) => computeEffectiveShots(combatCurve, attackerEnergy, b.distanceFactor).shots >= 1,
  );
  if (energyViable.length === 0) {
    return { target: null, score: null, fallbackOutcome: 'NO_VALID_TARGET_LOW_ENERGY' };
  }

  let pool = energyViable;
  if (bt.spreadAcrossDistinctTargets) {
    const unassigned = pool.filter((b) => !b.isAssignedThisWave);
    if (unassigned.length > 0) pool = unassigned;
  }
  if (bt.avoidRedTrajectory) {
    const nonRed = pool.filter((b) => !b.isRedTrajectory);
    if (nonRed.length > 0) pool = nonRed;
  }

  const weights = bt.weightsByKind[botKind];
  const scoreOf = (b: TargetBuildingState): number => {
    const hpRatio = b.maxHp > 0 ? b.currentHp / b.maxHp : 1;
    const isFinisher = hpRatio <= bt.finisherHpRatioThreshold;
    const isAuraBreaker = Boolean(b.auraType && b.auraValue > 0);
    const invDist = 1 / Math.max(combatCurve.minDistanceFactor, b.distanceFactor);
    let score = weights.inverseDistanceWeight * invDist;
    if (isFinisher) score *= weights.finisherBonus;
    if (isAuraBreaker) score *= weights.auraBreakerBonus;
    if (b.isHq || b.variant === 'ROYAL_CORE') score *= weights.corePenalty;
    return score;
  };

  let best: TargetBuildingState | null = null;
  let bestScore = -Infinity;
  for (const b of pool) {
    const s = scoreOf(b);
    const better =
      s > bestScore + 1e-12 ||
      (Math.abs(s - bestScore) <= 1e-12 &&
        best !== null &&
        (b.distanceFactor < best.distanceFactor ||
          (b.distanceFactor === best.distanceFactor && b.slotIndex < best.slotIndex) ||
          (b.distanceFactor === best.distanceFactor &&
            b.slotIndex === best.slotIndex &&
            b.buildingId.localeCompare(best.buildingId) < 0)));
    if (better || best === null) {
      best = b;
      bestScore = s;
    }
  }

  return { target: best, score: bestScore, fallbackOutcome: null };
}

/**
 * Pure, deterministic attack resolution function shared between client preview
 * and authoritative server commit.
 */
export function computeAttackResolution(input: AttackResolutionInput): AttackResolutionResult {
  const { combatCurve, executorKind, attackerEnergy, target, aliveBuildingsCount } = input;
  const executionOrderRank = EXECUTION_ORDER_RANK[executorKind];
  const executorMultiplier = combatCurve.executorMultipliers[executorKind];
  const moraleBonusPct = clamp(input.moraleBonusPct, 0, 10.0);
  const microAimAppliedCosmetically = Boolean(
    input.optionalMicroAim && Number.isFinite(input.optionalMicroAim.angleDeg),
  );

  const makeFallback = (
    outcome: FallbackOutcome,
    energyPerShot: number,
    hpBefore: number,
  ): AttackResolutionResult => ({
    executorKind,
    executionOrderRank,
    buildingId: target ? target.buildingId : null,
    shotsFired: 0,
    energyPerShot,
    attackerEnergy: Math.max(0, attackerEnergy),
    defenderEnergy: 0,
    defenderEnergyDisabled:
      executorKind === 'SUBSTITUTE_BOT' && combatCurve.defenderEnergy.disableDefenderEnergyVsSubstitute,
    executorMultiplier,
    moraleBonusPct,
    auraMitigationPct: 0,
    defenseMitigationPct: 0,
    effectiveMitigationPct: 0,
    rawDamage: 0,
    effectiveDamage: 0,
    hpBefore,
    hpAfter: hpBefore,
    buildingDestroyed: false,
    pointsAwarded: 0,
    fallbackOutcome: outcome,
    microAimAppliedCosmetically,
    microAimAffectsCompetitiveResult: false,
  });

  if (aliveBuildingsCount <= 0 || !target || target.currentHp <= 0) {
    return makeFallback('BOARD_CLEARED_NO_OP', 0, target ? Math.max(0, target.currentHp) : 0);
  }

  const { shots, energyPerShot } = computeEffectiveShots(
    combatCurve,
    attackerEnergy,
    target.distanceFactor,
  );
  if (shots <= 0) {
    return makeFallback('NO_VALID_TARGET_LOW_ENERGY', energyPerShot, target.currentHp);
  }

  const defenderEnergy = computeDefenderEnergy(combatCurve, input.defenderEnergyInputs);
  const { defenseMitigationPct, disabled: defenderEnergyDisabled } = computeDefenseMitigation(
    combatCurve,
    executorKind,
    defenderEnergy,
  );

  const rawAura = Math.max(0, target.adjacentAuraMitigationPct ?? 0);
  const auraMitigationPct =
    executorKind === 'SUBSTITUTE_BOT' && !combatCurve.defenderEnergy.divisionAurasApplyToSubstitute
      ? 0
      : rawAura;

  const effectiveMitigationPct = clamp(
    auraMitigationPct + defenseMitigationPct,
    0,
    combatCurve.combinedAuraAndDefenseCap,
  );

  // Decision A6: morale_bonus_pct scales outgoing damage (separate from HQ structural HP bonus).
  const rawDamage = Number(
    (shots * combatCurve.baseDamagePerShot * executorMultiplier * (1 + moraleBonusPct / 100)).toFixed(4),
  );

  const mitigated = roundHp(rawDamage * (1 - effectiveMitigationPct), combatCurve.hpRoundingMode);
  const minFloor = roundHp(rawDamage * combatCurve.minEffectiveDamageRatio, combatCurve.hpRoundingMode);
  const effectiveDamage = Math.max(minFloor, mitigated);

  const hpBefore = target.currentHp;
  const hpAfter = Math.max(0, hpBefore - effectiveDamage);
  const buildingDestroyed = hpBefore > 0 && hpAfter === 0;
  const pointsAwarded = buildingDestroyed ? target.points : 0;

  return {
    executorKind,
    executionOrderRank,
    buildingId: target.buildingId,
    shotsFired: shots,
    energyPerShot,
    attackerEnergy,
    defenderEnergy,
    defenderEnergyDisabled,
    executorMultiplier,
    moraleBonusPct,
    auraMitigationPct,
    defenseMitigationPct,
    effectiveMitigationPct,
    rawDamage,
    effectiveDamage,
    hpBefore,
    hpAfter,
    buildingDestroyed,
    pointsAwarded,
    fallbackOutcome: null,
    microAimAppliedCosmetically,
    microAimAffectsCompetitiveResult: false,
  };
}
