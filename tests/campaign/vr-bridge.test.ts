import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createVrCampaignBridge } from '../../src/campaign/client/vrCampaignBridge.ts';
import { makeCampaignEnvelope } from '../../src/campaign/sharedTypes.ts';

test('vrCampaignBridge handles lock heartbeat, idempotent salvo retry, sleep/wake resume, layout update, and projectile sampling', () => {
  const sent: Array<Record<string, unknown>> = [];
  let nowMs = Date.parse('2026-01-24T12:00:00.000Z');

  const bridge = createVrCampaignBridge({
    siegeId: 'siege_vr',
    clubId: 'club_blue',
    defenderClubId: 'club_red',
    playerId: 'player_vr_1',
    send: (raw) => sent.push(JSON.parse(raw) as Record<string, unknown>),
    now: () => nowMs,
    attackHeartbeatMs: 60_000, // large so timer doesn't fire asynchronously during test
  });

  try {
    bridge.subscribeSiege();
    assert.equal(sent[0].t, 'campaign.siege.subscribe');

    bridge.acquireLock('b_0');
    assert.equal(sent[1].t, 'campaign.lock.acquire');

    // Simulate server lock acquired
    bridge.onRawMessage(
      JSON.stringify(
        makeCampaignEnvelope(
          'campaign.lock.acquired',
          'siege_vr',
          {
            lockId: 'lock_vr_1',
            buildingId: 'b_0',
            attackerClubId: 'club_blue',
            executorKind: 'HUMAN',
            executorId: 'player_vr_1',
            acquiredAtUtc: new Date(nowMs).toISOString(),
            graceExpiresAtUtc: new Date(nowMs + 60_000).toISOString(),
            hardLockExpiresAtUtc: new Date(nowMs + 90_000).toISOString(),
          },
          new Date(nowMs).toISOString(),
        ),
      ),
    );

    assert.equal(bridge.tickHeartbeat(), true);
    assert.equal(sent[2].t, 'campaign.lock.heartbeat');

    bridge.chargeCatapult('lock_vr_1', 'b_0');
    assert.equal(sent[3].t, 'campaign.catapult.charge');

    const key1 = bridge.fireSalvo({ buildingId: 'b_0', lockId: 'lock_vr_1', attackerEnergy: 200 });
    const keyRetry = bridge.retryLastSalvo();
    assert.equal(keyRetry, key1);

    // Simulate sleep/wake reconnect resume
    assert.equal(bridge.resumeAfterSleepWake(), 1);
    assert.equal(sent[sent.length - 1].t, 'campaign.reconnect.resume');

    // Simulate launched salvo and sample parabolic arc at midpoint
    bridge.onRawMessage(
      JSON.stringify(
        makeCampaignEnvelope(
          'campaign.catapult.salvo_launched',
          'siege_vr',
          {
            salvoId: 'salvo_vr_1',
            attackId: 'atk_vr_1',
            idempotencyKey: key1,
            attackerType: 'HUMAN',
            attackerClubId: 'club_blue',
            targetBuildingId: 'b_0',
            originAnchor: 'catapult_club_blue:fx_anchor_muzzle',
            targetAnchor: 'building_b_0:impact_center',
            flightDurationMs: 800,
            arcHeightM: 2.0,
            shotsFired: 4,
            launchAtUtc: new Date(nowMs).toISOString(),
            impactAtUtc: new Date(nowMs + 800).toISOString(),
            phase: 'IN_FLIGHT',
          },
          new Date(nowMs).toISOString(),
        ),
      ),
    );

    const frames = bridge.sampleActiveProjectiles(
      nowMs + 400,
      () => ({ x: 0, y: 0.5, z: -1 }),
      () => ({ x: 0, y: 0.5, z: 1 }),
    );
    assert.equal(frames.length, 1);
    assert.equal(frames[0].progress, 0.5);
    assert.equal(frames[0].phase, 'IN_FLIGHT');
    assert.equal(frames[0].position.y, 2.5);

    // Prep layout update
    bridge.updatePrepLayout([{ slotIndex: 0, modelKey: 'TorreBastion', posX: 0, posZ: -0.6 }]);
    assert.equal(sent[sent.length - 1].t, 'campaign.layout.update');
  } finally {
    bridge.dispose();
  }
});

test('vrCampaignBridge.ts and hub campaign-adapter.ts contain zero Node.js runtime imports', () => {
  for (const file of [
    path.join(process.cwd(), 'src', 'campaign', 'client', 'vrCampaignBridge.ts'),
    path.join(process.cwd(), 'hub', 'src', 'lib', 'campaign-adapter.ts'),
  ]) {
    const src = fs.readFileSync(file, 'utf8');
    assert.equal(/from\s+['"]node:/.test(src), false, `${path.basename(file)} must not import node:*`);
  }
});
