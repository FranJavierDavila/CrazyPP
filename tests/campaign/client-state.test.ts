import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadCampaignConfig } from '../../src/campaign/configLoader.ts';
import { computeAttackResolution } from '../../src/campaign/computeAttackResolution.ts';
import { makeCampaignEnvelope } from '../../src/campaign/sharedTypes.ts';
import {
  advanceClientSalvoPhase,
  computeLockCountdownMs,
  createCampaignClientStore,
  createInitialCampaignClientState,
  reduceCampaignServerEvent,
} from '../../src/campaign/client/campaignClientState.ts';
import { computeClientAttackPreview } from '../../src/campaign/client/campaignPreview.ts';
import {
  computeCatapultArmAngleDeg,
  computeSalvoProgress,
  sampleCatapultParabola,
  sampleCatapultSalvo,
} from '../../src/campaign/client/catapultTrajectory.ts';

const cfg = loadCampaignConfig();

test('client store reduces all 8 WS events immutably and tracks visual damage states', () => {
  const store = createCampaignClientStore(createInitialCampaignClientState(1500));
  let notifications = 0;
  const unsub = store.subscribe(() => { notifications++; });

  const s0 = store.getState();

  // 1. snapshot
  store.dispatch(
    makeCampaignEnvelope('campaign.siege.snapshot', 'siege_c1', {
      status: 'OPEN',
      division: 5,
      rulesetVersion: '1.2.0',
      attackerClubId: 'club_blue',
      defenderClubId: 'club_red',
      freezeAtUtc: '2026-01-23T22:59:00.000Z',
      opensAtUtc: '2026-01-23T23:00:00.000Z',
      closesAtUtc: '2026-01-25T14:00:00.000Z',
      attackerPoints: 0,
      defenderPoints: 0,
      winnerClubId: null,
      moraleSnapshot: [
        {
          clubId: 'club_blue',
          frozenAtUtc: '2026-01-23T23:00:00.000Z',
          participationBonusPct: 2,
          objectivesBonusPct: 2,
          challengeBonusPct: 1,
          totalBonusPct: 5,
          hqStructuralHpBonusPct: 0,
          challengeTier: 'SILVER',
        },
      ],
      buildings: [
        {
          buildingId: 'b_hq',
          ownerClubId: 'club_red',
          slotIndex: 0,
          modelKey: 'TorreBastion',
          variant: null,
          isHq: true,
          maxHp: 1000,
          currentHp: 1000,
          points: 300,
          distanceFactor: 1.2,
          auraType: null,
          auraValue: 0,
          version: 1,
          destroyedAtUtc: null,
        },
      ],
      activeLocks: [],
    }, '2026-01-24T12:00:00.000Z'),
  );
  assert.equal(s0.siegeId, null); // s0 untouched (immutable)
  assert.equal(store.getState().buildingsById['b_hq'].visualState, 'INTACT');
  assert.equal(store.getState().moraleByClub['club_blue'].totalBonusPct, 5);

  // 2. lock.acquired
  store.dispatch(
    makeCampaignEnvelope('campaign.lock.acquired', 'siege_c1', {
      lockId: 'l1',
      buildingId: 'b_hq',
      attackerClubId: 'club_blue',
      executorKind: 'HUMAN',
      executorId: 'p1',
      acquiredAtUtc: '2026-01-24T12:00:00.000Z',
      graceExpiresAtUtc: '2026-01-24T12:01:00.000Z',
      hardLockExpiresAtUtc: '2026-01-24T12:01:30.000Z',
    }, '2026-01-24T12:00:00.000Z'),
  );
  assert.equal(store.getState().activeLocksById['l1'].state, 'ACTIVE');

  // 3. lock.hold (SALVO_GRACE)
  store.dispatch(
    makeCampaignEnvelope('campaign.lock.hold', 'siege_c1', {
      lockId: 'l1',
      buildingId: 'b_hq',
      state: 'SALVO_GRACE',
      reason: 'SALVO_IN_FLIGHT',
      reconnectGraceUntilUtc: null,
      salvoGraceUntilUtc: '2026-01-24T12:00:20.000Z',
      hardLockExpiresAtUtc: '2026-01-24T12:01:30.000Z',
    }, '2026-01-24T12:00:02.000Z'),
  );
  const cd = computeLockCountdownMs(
    store.getState().activeLocksById['l1'],
    Date.parse('2026-01-24T12:00:05.000Z'),
  );
  assert.equal(cd.phase, 'SALVO');
  assert.equal(cd.activeRemainingMs, 15_000);
  assert.equal(cd.hardCeilingRemainingMs, 85_000);

  // 4. lock.resumed
  store.dispatch(
    makeCampaignEnvelope('campaign.lock.resumed', 'siege_c1', {
      lockId: 'l1',
      buildingId: 'b_hq',
      resumedAtUtc: '2026-01-24T12:00:06.000Z',
      hardLockExpiresAtUtc: '2026-01-24T12:01:30.000Z',
    }, '2026-01-24T12:00:06.000Z'),
  );
  assert.equal(store.getState().activeLocksById['l1'].state, 'ACTIVE');

  // 5. attack.committed (1000 -> 600 DAMAGED, then 600 -> 250 CRITICAL, then 250 -> 0 DESTROYED)
  store.dispatch(
    makeCampaignEnvelope('campaign.attack.committed', 'siege_c1', {
      attackId: 'a1',
      idempotentReplay: false,
      executorKind: 'HUMAN',
      executionOrderRank: 1,
      buildingId: 'b_hq',
      shotsFired: 4,
      defenderEnergy: 0,
      defenderEnergyDisabled: false,
      moraleBonusPct: 5,
      effectiveMitigationPct: 0,
      rawDamage: 400,
      effectiveDamage: 400,
      hpBefore: 1000,
      hpAfter: 600,
      buildingDestroyed: false,
      pointsAwarded: 0,
      fallbackOutcome: null,
      committedAtUtc: '2026-01-24T12:00:10.000Z',
    }, '2026-01-24T12:00:10.000Z'),
  );
  assert.equal(store.getState().buildingsById['b_hq'].visualState, 'DAMAGED');
  assert.equal(store.getState().activeLocksById['l1'], undefined);

  const sCrit = reduceCampaignServerEvent(
    store.getState(),
    makeCampaignEnvelope('campaign.attack.committed', 'siege_c1', {
      attackId: 'a2',
      idempotentReplay: false,
      executorKind: 'HUMAN',
      executionOrderRank: 1,
      buildingId: 'b_hq',
      shotsFired: 3,
      defenderEnergy: 0,
      defenderEnergyDisabled: false,
      moraleBonusPct: 5,
      effectiveMitigationPct: 0,
      rawDamage: 350,
      effectiveDamage: 350,
      hpBefore: 600,
      hpAfter: 250,
      buildingDestroyed: false,
      pointsAwarded: 0,
      fallbackOutcome: null,
      committedAtUtc: '2026-01-24T12:00:20.000Z',
    }, '2026-01-24T12:00:20.000Z'),
  );
  assert.equal(sCrit.buildingsById['b_hq'].visualState, 'CRITICAL');

  const sDest = reduceCampaignServerEvent(
    sCrit,
    makeCampaignEnvelope('campaign.attack.committed', 'siege_c1', {
      attackId: 'a3',
      idempotentReplay: false,
      executorKind: 'HUMAN',
      executionOrderRank: 1,
      buildingId: 'b_hq',
      shotsFired: 3,
      defenderEnergy: 0,
      defenderEnergyDisabled: false,
      moraleBonusPct: 5,
      effectiveMitigationPct: 0,
      rawDamage: 300,
      effectiveDamage: 250,
      hpBefore: 250,
      hpAfter: 0,
      buildingDestroyed: true,
      pointsAwarded: 300,
      fallbackOutcome: null,
      committedAtUtc: '2026-01-24T12:00:30.000Z',
    }, '2026-01-24T12:00:30.000Z'),
  );
  assert.equal(sDest.buildingsById['b_hq'].visualState, 'DESTROYED');
  assert.equal(sDest.attackerPoints, 300);

  // 6. lock.released (no-op if already removed)
  store.dispatch(
    makeCampaignEnvelope('campaign.lock.released', 'siege_c1', {
      lockId: 'l1',
      buildingId: 'b_hq',
      state: 'EXPIRED',
      reason: 'RECONNECT_TIMEOUT',
      releasedAtUtc: '2026-01-24T12:00:31.000Z',
    }, '2026-01-24T12:00:31.000Z'),
  );

  // 7. error
  store.dispatch(
    makeCampaignEnvelope('campaign.error', 'siege_c1', {
      code: 'BUILDING_LOCKED',
      message: 'locked',
      retryable: true,
      buildingId: 'b_hq',
    }, '2026-01-24T12:00:32.000Z'),
  );
  assert.equal(store.getState().lastError?.code, 'BUILDING_LOCKED');

  // 8. siege.closed
  store.dispatch(
    makeCampaignEnvelope('campaign.siege.closed', 'siege_c1', {
      siegeId: 'siege_c1',
      status: 'CLOSED',
      attackerPoints: 300,
      defenderPoints: 100,
      winnerClubId: 'club_blue',
      expiredLocks: 0,
      closedAtUtc: '2026-01-25T14:00:00.000Z',
    }, '2026-01-25T14:00:00.000Z'),
  );
  assert.equal(store.getState().status, 'CLOSED');
  assert.equal(store.getState().winnerClubId, 'club_blue');
  assert.equal(store.getState().seasonProgress.payToWinAllowed, false);
  assert.ok(notifications >= 7);

  unsub();
});

test('computeClientAttackPreview matches computeAttackResolution and surfaces cap/sub/cosmetic warnings', () => {
  const input = {
    combatCurve: cfg.combatCurve,
    executorKind: 'HUMAN' as const,
    attackerEnergy: 200,
    moraleBonusPct: 5.0,
    aliveBuildingsCount: 4,
    defenderEnergyInputs: {
      defensiveBotFactor: 1,
      structuralMitigationFactor: 1,
      salvoWearFactor: 1,
    },
    optionalMicroAim: { angleDeg: 5 },
    target: {
      buildingId: 'b_1',
      slotIndex: 0,
      modelKey: 'PuertaFortificada',
      isHq: false,
      maxHp: 750,
      currentHp: 750,
      points: 200,
      distanceFactor: 0.75,
      auraValue: 0,
      adjacentAuraMitigationPct: 0.25, // 0.25 + 0.15 = 0.40 -> capped at 0.28!
      isLocked: true,
    },
  };

  const direct = computeAttackResolution(input);
  const preview = computeClientAttackPreview(input);
  assert.equal(preview.authoritative, false);
  assert.deepEqual(preview.resolution, direct);
  assert.equal(preview.hitMitigationCap, true);
  assert.ok(preview.warnings.includes('MITIGATION_CAP_28_PCT'));
  assert.ok(preview.warnings.includes('TARGET_LOCKED'));
  assert.ok(preview.warnings.includes('MICRO_AIM_COSMETIC_ONLY'));

  const subPreview = computeClientAttackPreview({
    ...input,
    executorKind: 'SUBSTITUTE_BOT',
    target: { ...input.target, isLocked: false },
  });
  assert.equal(subPreview.resolution.defenderEnergyDisabled, true);
  assert.ok(subPreview.warnings.includes('DEFENDER_ENERGY_DISABLED_VS_SUBSTITUTE'));

  const lowEnergyPreview = computeClientAttackPreview({
    ...input,
    attackerEnergy: 10,
  });
  assert.ok(lowEnergyPreview.warnings.includes('FALLBACK_LOW_ENERGY'));
});

test('client modules contain zero Node.js runtime imports (browser/WebXR safe)', () => {
  const clientFiles = [
    path.join(process.cwd(), 'src', 'campaign', 'client', 'campaignClientState.ts'),
    path.join(process.cwd(), 'src', 'campaign', 'client', 'campaignPreview.ts'),
    path.join(process.cwd(), 'src', 'campaign', 'client', 'catapultTrajectory.ts'),
    path.join(process.cwd(), 'src', 'campaign', 'sharedTypes.ts'),
  ];
  for (const file of clientFiles) {
    const src = fs.readFileSync(file, 'utf8');
    assert.equal(
      /from\s+['"]node:/.test(src),
      false,
      `${path.basename(file)} must not import node:* runtime modules`,
    );
  }
});

test('client store tracks catapult salvo lifecycle (IDLE -> CHARGING -> IN_FLIGHT -> IMPACT -> CLOSED)', () => {
  const store = createCampaignClientStore(createInitialCampaignClientState(1500));
  assert.equal(store.getState().catapultPhase, 'IDLE');

  store.dispatch(
    makeCampaignEnvelope('campaign.catapult.charging', 'siege_cat', {
      lockId: 'l_cat',
      buildingId: 'b_1',
      executorKind: 'HUMAN',
      executorId: 'p1',
      phase: 'CHARGING',
      chargingAtUtc: '2026-01-24T12:00:00.000Z',
    }, '2026-01-24T12:00:00.000Z'),
  );
  assert.equal(store.getState().catapultPhase, 'CHARGING');

  const salvoPayload = {
    salvoId: 'salvo_a1',
    attackId: 'a1',
    idempotencyKey: 'idem_1',
    attackerType: 'HUMAN' as const,
    attackerClubId: 'club_blue',
    targetBuildingId: 'b_1',
    originAnchor: 'catapult_club_blue:fx_anchor_muzzle',
    targetAnchor: 'building_b_1:impact_center',
    flightDurationMs: 750,
    arcHeightM: 1.35,
    shotsFired: 3,
    launchAtUtc: '2026-01-24T12:00:01.000Z',
    impactAtUtc: '2026-01-24T12:00:01.750Z',
    phase: 'IN_FLIGHT' as const,
  };
  store.dispatch(
    makeCampaignEnvelope('campaign.catapult.salvo_launched', 'siege_cat', salvoPayload, salvoPayload.launchAtUtc),
  );
  assert.equal(store.getState().catapultPhase, 'IN_FLIGHT');
  assert.equal(Object.keys(store.getState().activeSalvosById).length, 1);
  assert.equal(advanceClientSalvoPhase(salvoPayload, Date.parse('2026-01-24T12:00:01.000Z')), 'FIRING');
  assert.equal(advanceClientSalvoPhase(salvoPayload, Date.parse('2026-01-24T12:00:01.375Z')), 'IN_FLIGHT');
  assert.equal(advanceClientSalvoPhase(salvoPayload, Date.parse('2026-01-24T12:00:01.750Z')), 'IMPACT');

  // Dedupe repeated salvo_launched
  store.dispatch(
    makeCampaignEnvelope('campaign.catapult.salvo_launched', 'siege_cat', salvoPayload, salvoPayload.launchAtUtc),
  );
  assert.equal(Object.keys(store.getState().activeSalvosById).length, 1);

  store.dispatch(
    makeCampaignEnvelope('campaign.catapult.salvo_resolved', 'siege_cat', {
      salvoId: 'salvo_a1',
      attackId: 'a1',
      idempotencyKey: 'idem_1',
      attackerType: 'HUMAN',
      targetBuildingId: 'b_1',
      phase: 'IMPACT',
      effectiveDamage: 300,
      hpBefore: 700,
      hpAfter: 400,
      buildingDestroyed: false,
      pointsAwarded: 0,
      impactAtUtc: salvoPayload.impactAtUtc,
      resolvedAtUtc: salvoPayload.impactAtUtc,
    }, salvoPayload.impactAtUtc),
  );
  assert.equal(store.getState().catapultPhase, 'IMPACT');
  assert.equal(Object.keys(store.getState().activeSalvosById).length, 0);
  assert.equal(store.getState().lastResolvedSalvoId, 'salvo_a1');

  store.dispatch(
    makeCampaignEnvelope('campaign.siege.closed', 'siege_cat', {
      siegeId: 'siege_cat',
      status: 'CLOSED',
      attackerPoints: 0,
      defenderPoints: 0,
      winnerClubId: null,
      expiredLocks: 0,
      closedAtUtc: '2026-01-25T14:00:00.000Z',
    }, '2026-01-25T14:00:00.000Z'),
  );
  assert.equal(store.getState().catapultPhase, 'IDLE');
});

test('catapultTrajectory interpolates parabola accurately at t=0, t=0.5, t=1 and clamps extremes', () => {
  const origin = { x: 0, y: 0.5, z: -2 };
  const target = { x: 4, y: 1.5, z: 2 };
  const arc = 2.0;

  const p0 = sampleCatapultParabola(origin, target, 0, arc);
  const pMid = sampleCatapultParabola(origin, target, 0.5, arc);
  const p1 = sampleCatapultParabola(origin, target, 1, arc);
  assert.deepEqual(p0, origin);
  assert.deepEqual(p1, target);
  assert.equal(pMid.x, 2);
  assert.equal(pMid.y, 1.0 + arc); // midY (1.0) + arcHeight (2.0) = 3.0
  assert.equal(pMid.z, 0);

  assert.deepEqual(sampleCatapultParabola(origin, target, -0.5, arc), origin);
  assert.deepEqual(sampleCatapultParabola(origin, target, 2.0, arc), target);

  assert.equal(computeSalvoProgress('2026-01-24T12:00:00.000Z', '2026-01-24T12:00:00.800Z', Date.parse('2026-01-24T12:00:00.400Z')), 0.5);
  assert.equal(computeCatapultArmAngleDeg('CHARGING', 0), -55);
  assert.equal(computeCatapultArmAngleDeg('IN_FLIGHT', 0.5), 45);
  const sample = sampleCatapultSalvo(
    origin,
    target,
    '2026-01-24T12:00:00.000Z',
    '2026-01-24T12:00:00.800Z',
    Date.parse('2026-01-24T12:00:00.400Z'),
    arc,
  );
  assert.equal(sample.phase, 'IN_FLIGHT');
  assert.equal(sample.position.y, 3.0);
});
