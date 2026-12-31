import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildRulesetSnapshot,
  loadCampaignConfig,
  materializeSiegeWindowUtc,
} from '../../src/campaign/configLoader.ts';
import {
  EXECUTION_ORDER_RANK,
  computeAttackResolution,
  computeDefenderEnergy,
  computeDefenseMitigation,
  computeEffectiveShots,
  computeHqMaxHp,
  computeMoraleBonusPct,
  selectBotTarget,
  type TargetBuildingState,
} from '../../src/campaign/computeAttackResolution.ts';

const cfg = loadCampaignConfig();

test('division inheritance div_5 -> div_1 resolves 6..10 buildings and TorreBastion as HQ (A4)', () => {
  assert.equal(cfg.divisions[5].buildings.length, 6);
  assert.equal(cfg.divisions[4].buildings.length, 7);
  assert.equal(cfg.divisions[3].buildings.length, 8);
  assert.equal(cfg.divisions[2].buildings.length, 9);
  assert.equal(cfg.divisions[1].buildings.length, 10);

  for (const div of [5, 4, 3, 2, 1] as const) {
    const hqs = cfg.divisions[div].buildings.filter((b) => b.isHq);
    assert.equal(hqs.length, 1, `div_${div} must have exactly one HQ`);
    assert.equal(hqs[0].modelKey, 'TorreBastion');
  }

  // Overrides applied cleanly down the chain
  assert.equal(cfg.divisions[5].buildings.find((b) => b.modelKey === 'TorreBastion')?.maxHp, 1000);
  assert.equal(cfg.divisions[4].buildings.find((b) => b.modelKey === 'TorreBastion')?.maxHp, 1200);
  assert.equal(cfg.divisions[2].buildings.find((b) => b.modelKey === 'TorreBastion')?.maxHp, 1350);
  assert.equal(cfg.divisions[1].buildings.find((b) => b.modelKey === 'MurallaExterior')?.maxHp, 800);
  assert.equal(cfg.divisions[1].buildings.find((b) => b.modelKey === 'SantuarioReal')?.variant, 'ROYAL_CORE');
});

test('ruleset windows materialize Europe/Madrid -> UTC accurately across DST (38h / 39h / 40h)', () => {
  // Normal winter week (Mon 2026-01-19 -> Sat 2026-01-24 00:00 CET = Fri 23:00Z .. Sun 14:00Z = 39h)
  const winter = materializeSiegeWindowUtc('2026-01-19', cfg.ruleset);
  assert.equal(winter.durationHours, 39);
  assert.equal(winter.opensAtUtc, '2026-01-23T23:00:00.000Z');
  assert.equal(winter.closesAtUtc, '2026-01-25T14:00:00.000Z');

  // Spring-forward week (Mon 2026-03-23 -> clocks jump Sun 2026-03-29 02:00->03:00 => 38h)
  const spring = materializeSiegeWindowUtc('2026-03-23', cfg.ruleset);
  assert.equal(spring.durationHours, 38);
  assert.equal(spring.opensAtUtc, '2026-03-27T23:00:00.000Z');
  assert.equal(spring.closesAtUtc, '2026-03-29T13:00:00.000Z');

  // Fall-back week (Mon 2026-10-19 -> clocks fall back Sun 2026-10-25 03:00->02:00 => 40h)
  const autumn = materializeSiegeWindowUtc('2026-10-19', cfg.ruleset);
  assert.equal(autumn.durationHours, 40);
  assert.equal(autumn.opensAtUtc, '2026-10-23T22:00:00.000Z');
  assert.equal(autumn.closesAtUtc, '2026-10-25T14:00:00.000Z');
});

test('combat_curve: executor multipliers, CEIL rounding, shots clamping, and cosmetic microAim', () => {
  const target: TargetBuildingState = {
    buildingId: 'b1',
    slotIndex: 0,
    modelKey: 'Taller',
    isHq: false,
    maxHp: 600,
    currentHp: 600,
    points: 150,
    distanceFactor: 0.85,
    auraValue: 0,
    adjacentAuraMitigationPct: 0,
  };

  // distanceFactor 0.85 * baseMinEnergyPerShot 50 = 42.5 energy per shot; 1000 energy clamps to maxShotsPerAttack=4
  const shots = computeEffectiveShots(cfg.combatCurve, 1000, 0.85);
  assert.equal(shots.shots, 4);
  assert.equal(shots.energyPerShot, 42.5);

  const human = computeAttackResolution({
    combatCurve: cfg.combatCurve,
    executorKind: 'HUMAN',
    attackerEnergy: 200,
    moraleBonusPct: 0,
    target,
    aliveBuildingsCount: 6,
    optionalMicroAim: { angleDeg: 0 },
  });
  const humanWithAim = computeAttackResolution({
    combatCurve: cfg.combatCurve,
    executorKind: 'HUMAN',
    attackerEnergy: 200,
    moraleBonusPct: 0,
    target,
    aliveBuildingsCount: 6,
    optionalMicroAim: { angleDeg: 5.5 },
  });
  const wildcard = computeAttackResolution({
    combatCurve: cfg.combatCurve,
    executorKind: 'WILDCARD_BOT',
    attackerEnergy: 200,
    moraleBonusPct: 0,
    target,
    aliveBuildingsCount: 6,
  });
  const substitute = computeAttackResolution({
    combatCurve: cfg.combatCurve,
    executorKind: 'SUBSTITUTE_BOT',
    attackerEnergy: 200,
    moraleBonusPct: 0,
    target,
    aliveBuildingsCount: 6,
  });

  // 4 shots * 120 = 480 (HUMAN), 360 (WILDCARD_BOT), 288 (SUBSTITUTE_BOT)
  assert.equal(human.effectiveDamage, 480);
  assert.equal(wildcard.effectiveDamage, 360);
  assert.equal(substitute.effectiveDamage, 288);
  assert.equal(humanWithAim.effectiveDamage, human.effectiveDamage);
  assert.equal(humanWithAim.microAimAppliedCosmetically, true);
  assert.equal(humanWithAim.microAimAffectsCompetitiveResult, false);
  assert.deepEqual(EXECUTION_ORDER_RANK, { HUMAN: 1, WILDCARD_BOT: 2, SUBSTITUTE_BOT: 3 });

  // Verify CEIL rounding: 1 shot * 120 * 1.0 * 1.031 (morale 3.1%) = 123.72 -> CEIL = 124
  const rounded = computeAttackResolution({
    combatCurve: cfg.combatCurve,
    executorKind: 'HUMAN',
    attackerEnergy: 50,
    moraleBonusPct: 3.1,
    target: { ...target, distanceFactor: 1.0 },
    aliveBuildingsCount: 6,
  });
  assert.equal(rounded.rawDamage, 123.72);
  assert.equal(rounded.effectiveDamage, 124);
});

test('defenderEnergy monotonicity, combined 28% cap, minEffectiveDamageRatio, and SUBSTITUTE_BOT rules (A6)', () => {
  const lowE = computeDefenderEnergy(cfg.combatCurve, {
    defensiveBotFactor: 0.2,
    structuralMitigationFactor: 0.2,
    salvoWearFactor: 0.2,
  });
  const highE = computeDefenderEnergy(cfg.combatCurve, {
    defensiveBotFactor: 0.9,
    structuralMitigationFactor: 0.9,
    salvoWearFactor: 0.9,
  });
  assert.ok(highE > lowE);
  assert.ok(Math.abs(lowE - 20) < 1e-9, `Expected lowE ~ 20, got ${lowE}`);
  assert.ok(Math.abs(highE - 90) < 1e-9, `Expected highE ~ 90, got ${highE}`);

  const subMit = computeDefenseMitigation(cfg.combatCurve, 'SUBSTITUTE_BOT', highE);
  assert.equal(subMit.disabled, true);
  assert.equal(subMit.defenseMitigationPct, 0);

  const targetWithHugeAura: TargetBuildingState = {
    buildingId: 'b2',
    slotIndex: 1,
    modelKey: 'Cuartel',
    isHq: false,
    maxHp: 650,
    currentHp: 650,
    points: 160,
    distanceFactor: 1.0,
    auraValue: 0,
    adjacentAuraMitigationPct: 0.25,
  };

  // Human gets 0.25 aura + 0.15 defense = 0.40, capped to combinedAuraAndDefenseCap (0.28)
  const humanRes = computeAttackResolution({
    combatCurve: cfg.combatCurve,
    executorKind: 'HUMAN',
    attackerEnergy: 200,
    moraleBonusPct: 0,
    target: targetWithHugeAura,
    aliveBuildingsCount: 6,
    defenderEnergyInputs: {
      defensiveBotFactor: 1,
      structuralMitigationFactor: 1,
      salvoWearFactor: 1,
    },
  });
  assert.equal(humanRes.effectiveMitigationPct, 0.28);
  assert.equal(humanRes.effectiveDamage, Math.ceil(480 * (1 - 0.28)));

  // Substitute disables defenderEnergy, STILL takes division aura (0.25)
  const subRes = computeAttackResolution({
    combatCurve: cfg.combatCurve,
    executorKind: 'SUBSTITUTE_BOT',
    attackerEnergy: 200,
    moraleBonusPct: 0,
    target: targetWithHugeAura,
    aliveBuildingsCount: 6,
    defenderEnergyInputs: {
      defensiveBotFactor: 1,
      structuralMitigationFactor: 1,
      salvoWearFactor: 1,
    },
  });
  assert.equal(subRes.defenderEnergyDisabled, true);
  assert.equal(subRes.defenseMitigationPct, 0);
  assert.equal(subRes.auraMitigationPct, 0.25);
  assert.equal(subRes.effectiveMitigationPct, 0.25);
  assert.ok(subRes.effectiveDamage >= Math.ceil(subRes.rawDamage * cfg.combatCurve.minEffectiveDamageRatio));
});

test('botTargeting respects locks, avoids red trajectories, spreads targets, and handles fallbacks', () => {
  const candidates: TargetBuildingState[] = [
    {
      buildingId: 'locked',
      slotIndex: 0,
      modelKey: 'Taller',
      isHq: false,
      maxHp: 600,
      currentHp: 100, // finisher!
      points: 150,
      distanceFactor: 0.75,
      auraValue: 0,
      isLocked: true,
    },
    {
      buildingId: 'red',
      slotIndex: 1,
      modelKey: 'Cuartel',
      isHq: false,
      maxHp: 650,
      currentHp: 150, // finisher!
      points: 160,
      distanceFactor: 0.8,
      auraValue: 0,
      isRedTrajectory: true,
    },
    {
      buildingId: 'aura',
      slotIndex: 2,
      modelKey: 'MurallaExterior',
      isHq: false,
      maxHp: 650,
      currentHp: 600,
      points: 160,
      distanceFactor: 0.85,
      auraType: 'ADJACENT_MITIGATION_PCT',
      auraValue: 0.03,
    },
    {
      buildingId: 'hq',
      slotIndex: 3,
      modelKey: 'TorreBastion',
      isHq: true,
      maxHp: 1200,
      currentHp: 1200,
      points: 340,
      distanceFactor: 1.2,
      auraValue: 0,
    },
  ];

  // Skips locked, avoids red, prefers aura-breaker over HQ with corePenalty
  const pick1 = selectBotTarget(cfg.combatCurve, 'WILDCARD_BOT', 100, candidates);
  assert.equal(pick1.target?.buildingId, 'aura');

  // Spread: marking 'aura' assigned shifts bot to next best non-red unlocked target ('hq')
  const spreadCandidates = candidates.map((c) =>
    c.buildingId === 'aura' ? { ...c, isAssignedThisWave: true } : c,
  );
  const pick2 = selectBotTarget(cfg.combatCurve, 'WILDCARD_BOT', 100, spreadCandidates);
  assert.equal(pick2.target?.buildingId, 'hq');

  // Low energy fallback
  const lowEnergy = selectBotTarget(cfg.combatCurve, 'SUBSTITUTE_BOT', 10, candidates);
  assert.equal(lowEnergy.target, null);
  assert.equal(lowEnergy.fallbackOutcome, 'NO_VALID_TARGET_LOW_ENERGY');

  // Board cleared fallback
  const cleared = selectBotTarget(
    cfg.combatCurve,
    'WILDCARD_BOT',
    200,
    candidates.map((c) => ({ ...c, currentHp: 0 })),
  );
  assert.equal(cleared.target, null);
  assert.equal(cleared.fallbackOutcome, 'BOARD_CLEARED_NO_OP');
});

test('morale rounding, 10% damage cap, separate 5% HQ HP bonus, and zero P2W rewards', () => {
  const m = computeMoraleBonusPct(cfg.morale, {
    activeMembersRatio: 1.0,
    completedObjectivePct: 100,
    eligibleRosterSize: 10,
    participantsCount: 5,
    skillIndex: 1.5,
    challengeTier: 'MASTER',
  });
  assert.equal(m.participationBonusPct, 3.0);
  assert.equal(m.objectivesBonusPct, 4.0);
  assert.equal(m.challengeBonusPct, 3.0);
  assert.equal(m.totalBonusPct, 10.0);

  // Separate HQ structural HP bonus capped at 5%
  assert.equal(computeHqMaxHp(1000, true, 12, cfg.morale), 1050);
  assert.equal(computeHqMaxHp(600, false, 5, cfg.morale), 600);

  // Zero pay-to-win invariants from rewards_season.json
  assert.equal(cfg.rewards.payToWinAllowed, false);
  assert.equal(cfg.rewards.weeklyVrXpCap, 1500);
  for (const lane of Object.values(cfg.rewards.lanes)) {
    assert.equal(lane.competitiveEffect, false);
  }

  // Ruleset snapshot is frozen
  const snap = buildRulesetSnapshot(cfg, 1);
  assert.equal(Object.isFrozen(snap), true);
  assert.equal(snap.divisionConfig.buildings.length, 10);
});
