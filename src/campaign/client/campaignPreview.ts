import {
  computeAttackResolution,
  computeDefenseMitigation,
  computeDefenderEnergy,
  type AttackResolutionInput,
  type AttackResolutionResult,
} from '../computeAttackResolution.ts';
import {
  DEFAULT_CRITICAL_HP_RATIO,
  computeBuildingVisualState,
  computeSalvoFlightDurationMs,
  type BuildingDamageVisualState,
} from '../sharedTypes.ts';

/**
 * Lightweight, non-authoritative visual preview wrapper for Hub UI and Meta Quest 3 WebXR.
 * Delegates ALL combat math directly to `computeAttackResolution` so client preview
 * never drifts from the authoritative server commit.
 *
 * ZERO Node.js runtime imports.
 */

export type CampaignPreviewWarning =
  | 'MITIGATION_CAP_28_PCT'
  | 'MIN_DAMAGE_FLOOR_25_PCT'
  | 'DEFENDER_ENERGY_DISABLED_VS_SUBSTITUTE'
  | 'TARGET_LOCKED'
  | 'FALLBACK_LOW_ENERGY'
  | 'FALLBACK_BOARD_CLEARED'
  | 'MICRO_AIM_COSMETIC_ONLY';

export interface ClientAttackPreview {
  /** Always false: final damage and destruction are strictly server-authoritative. */
  authoritative: false;
  resolution: AttackResolutionResult;
  hitMitigationCap: boolean;
  hitMinDamageFloor: boolean;
  projectedVisualState: BuildingDamageVisualState;
  estimatedFlightDurationMs: number;
  warnings: CampaignPreviewWarning[];
}

export function computeClientAttackPreview(
  input: AttackResolutionInput,
): ClientAttackPreview {
  const resolution = computeAttackResolution(input);
  const warnings: CampaignPreviewWarning[] = [];

  if (input.target?.isLocked) {
    warnings.push('TARGET_LOCKED');
  }
  if (resolution.fallbackOutcome === 'NO_VALID_TARGET_LOW_ENERGY') {
    warnings.push('FALLBACK_LOW_ENERGY');
  } else if (resolution.fallbackOutcome === 'BOARD_CLEARED_NO_OP') {
    warnings.push('FALLBACK_BOARD_CLEARED');
  }
  if (resolution.defenderEnergyDisabled) {
    warnings.push('DEFENDER_ENERGY_DISABLED_VS_SUBSTITUTE');
  }
  if (resolution.microAimAppliedCosmetically) {
    warnings.push('MICRO_AIM_COSMETIC_ONLY');
  }

  // Detect whether uncapped (aura + defense) reached combinedAuraAndDefenseCap (28%)
  const defEnergy = computeDefenderEnergy(input.combatCurve, input.defenderEnergyInputs);
  const { defenseMitigationPct } = computeDefenseMitigation(
    input.combatCurve,
    input.executorKind,
    defEnergy,
  );
  const rawAura =
    input.executorKind === 'SUBSTITUTE_BOT' &&
    !input.combatCurve.defenderEnergy.divisionAurasApplyToSubstitute
      ? 0
      : Math.max(0, input.target?.adjacentAuraMitigationPct ?? 0);
  const uncappedMitigation = rawAura + defenseMitigationPct;
  const hitMitigationCap =
    resolution.fallbackOutcome === null &&
    uncappedMitigation >= input.combatCurve.combinedAuraAndDefenseCap - 1e-9;
  if (hitMitigationCap) {
    warnings.push('MITIGATION_CAP_28_PCT');
  }

  // Detect whether effective damage hit the minimum floor (minEffectiveDamageRatio = 25%)
  const minFloorDmg = Math.ceil(resolution.rawDamage * input.combatCurve.minEffectiveDamageRatio);
  const hitMinDamageFloor =
    resolution.fallbackOutcome === null &&
    resolution.rawDamage > 0 &&
    resolution.effectiveDamage <= minFloorDmg;
  if (hitMinDamageFloor) {
    warnings.push('MIN_DAMAGE_FLOOR_25_PCT');
  }

  const maxHp = input.target ? input.target.maxHp : 1;
  const projectedVisualState = computeBuildingVisualState(
    resolution.hpAfter,
    maxHp,
    DEFAULT_CRITICAL_HP_RATIO,
  );
  const estimatedFlightDurationMs =
    resolution.fallbackOutcome === null && input.target
      ? computeSalvoFlightDurationMs(input.target.distanceFactor)
      : 0;

  return {
    authoritative: false,
    resolution,
    hitMitigationCap,
    hitMinDamageFloor,
    projectedVisualState,
    estimatedFlightDurationMs,
    warnings,
  };
}
