import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { CampaignService } from '../../src/campaign/server/campaignService.ts';
import type { CampaignServerEvent } from '../../src/campaign/sharedTypes.ts';
import { loadConfig } from '../../server/src/config.ts';

function cleanupSqlite(dbPath: string): void {
  for (const suffix of ['', '-wal', '-shm']) {
    const p = dbPath + suffix;
    if (fs.existsSync(p)) {
      try { fs.unlinkSync(p); } catch { /* ignore */ }
    }
  }
}

test('WS integration lifecycle: subscribe -> lock -> HUMAN attack -> disconnect hold -> resume -> SALVO_GRACE -> expire -> bot queue -> close', () => {
  const dbPath = path.join(os.tmpdir(), `crazypp_campaign_srv_${process.pid}_${Date.now()}.db`);
  let nowIso = '2026-01-24T12:00:00.000Z';
  const broadcastLog: CampaignServerEvent[] = [];

  const service = new CampaignService({
    dbPath,
    clock: () => new Date(nowIso),
    onBroadcast: (_siegeId, ev) => broadcastLog.push(ev),
  }).start();

  try {
    const opened = service.scheduler.openSiegeTx(service.db, {
      siegeId: 'siege_int_1',
      seasonId: 'season_int_1',
      weekNumber: 1,
      division: 5,
      mondayLocalDate: '2026-01-19',
      attackerClubId: 'club_blue',
      defenderClubId: 'club_red',
      attackerMorale: {
        activeMembersRatio: 0.7,
        completedObjectivePct: 50,
        eligibleRosterSize: 8,
        participantsCount: 3,
        skillIndex: 1.0,
        challengeTier: 'NONE',
      },
      defenderMorale: {
        activeMembersRatio: 0.5,
        completedObjectivePct: 25,
        eligibleRosterSize: 6,
        participantsCount: 2,
        skillIndex: 0.8,
        challengeTier: 'NONE',
      },
      defenderHqStructuralHpBonusPct: 5.0,
    });
    assert.equal(opened.buildingsCreated, 6);
    assert.equal(opened.windowUtc.durationHours, 39);

    // Verify TorreBastion received 5% HQ structural HP bonus (1000 -> 1050)
    const hqRow = service.db
      .prepare("SELECT max_hp, is_hq FROM campaign_siege_buildings WHERE siege_id = 'siege_int_1' AND model_key = 'TorreBastion'")
      .get();
    assert.equal(Number(hqRow?.is_hq), 1);
    assert.equal(Number(hqRow?.max_hp), 1050);

    // 1. Subscribe
    const subRes = service.wsHandlers.handleRawMessage(
      'client_1',
      JSON.stringify({
        t: 'campaign.siege.subscribe',
        v: '1.2.0',
        tsUtc: nowIso,
        siegeId: 'siege_int_1',
        payload: { siegeId: 'siege_int_1' },
      }),
    );
    assert.equal(subRes[0].t, 'campaign.siege.snapshot');

    // 2. Lock Almacen (slot 4: 550 HP, distanceFactor 0.8)
    const bAlmacen = 'siege_int_1_club_red_4';
    const lockRes = service.wsHandlers.handleRawMessage(
      'client_1',
      JSON.stringify({
        t: 'campaign.lock.acquire',
        v: '1.2.0',
        tsUtc: nowIso,
        siegeId: 'siege_int_1',
        payload: {
          buildingId: bAlmacen,
          attackerClubId: 'club_blue',
          executorKind: 'HUMAN',
          executorId: 'player_1',
        },
      }),
    );
    assert.equal(lockRes[0].t, 'campaign.lock.acquired');
    const lockId1 = lockRes[0].t === 'campaign.lock.acquired' ? lockRes[0].payload.lockId : '';

    // 3. HUMAN attack (morale = 3.0 participation + 2.0 objectives = 5.0%; 4*120*1.0*1.05 = 504)
    const atkRes = service.wsHandlers.handleRawMessage(
      'client_1',
      JSON.stringify({
        t: 'campaign.attack.commit',
        v: '1.2.0',
        tsUtc: nowIso,
        siegeId: 'siege_int_1',
        payload: {
          idempotencyKey: 'key_human_1',
          buildingId: bAlmacen,
          lockId: lockId1,
          attackerClubId: 'club_blue',
          defenderClubId: 'club_red',
          executorKind: 'HUMAN',
          executorId: 'player_1',
          attackerEnergy: 200,
          optionalMicroAim: { angleDeg: 4 },
        },
      }),
    );
    assert.equal(atkRes[0].t, 'campaign.attack.committed');
    if (atkRes[0].t === 'campaign.attack.committed') {
      assert.equal(atkRes[0].payload.effectiveDamage, 504);
      assert.equal(atkRes[0].payload.hpAfter, 46);
      assert.equal(atkRes[0].payload.idempotentReplay, false);
    }

    // Duplicate retry with same idempotencyKey => replay, zero extra damage
    const dupRes = service.wsHandlers.handleRawMessage(
      'client_1',
      JSON.stringify({
        t: 'campaign.attack.commit',
        v: '1.2.0',
        tsUtc: nowIso,
        siegeId: 'siege_int_1',
        payload: {
          idempotencyKey: 'key_human_1',
          buildingId: bAlmacen,
          attackerClubId: 'club_blue',
          defenderClubId: 'club_red',
          executorKind: 'HUMAN',
          executorId: 'player_1',
          attackerEnergy: 200,
        },
      }),
    );
    assert.equal(dupRes[0].t, 'campaign.attack.committed');
    if (dupRes[0].t === 'campaign.attack.committed' && atkRes[0].t === 'campaign.attack.committed') {
      assert.equal(dupRes[0].payload.idempotentReplay, true);
      assert.equal(dupRes[0].payload.attackId, atkRes[0].payload.attackId);
    }

    // 4. Acquire second lock, disconnect (RECONNECT_HOLD 10s), resume at +5s
    const bTaller = 'siege_int_1_club_red_3';
    const lock2Res = service.wsHandlers.handleRawMessage(
      'client_2',
      JSON.stringify({
        t: 'campaign.lock.acquire',
        v: '1.2.0',
        tsUtc: nowIso,
        siegeId: 'siege_int_1',
        payload: {
          buildingId: bTaller,
          attackerClubId: 'club_blue',
          executorKind: 'HUMAN',
          executorId: 'player_2',
        },
      }),
    );
    const lockId2 = lock2Res[0].t === 'campaign.lock.acquired' ? lock2Res[0].payload.lockId : '';
    const originalHardCeiling =
      lock2Res[0].t === 'campaign.lock.acquired' ? lock2Res[0].payload.hardLockExpiresAtUtc : '';

    const holdEvs = service.wsHandlers.handleClientDisconnect('client_2', { nowUtc: nowIso });
    assert.equal(holdEvs[0].t, 'campaign.lock.hold');
    if (holdEvs[0].t === 'campaign.lock.hold') {
      assert.equal(holdEvs[0].payload.state, 'RECONNECT_HOLD');
    }

    nowIso = '2026-01-24T12:00:05.000Z';
    const resumeEvs = service.wsHandlers.handleRawMessage(
      'client_2',
      JSON.stringify({
        t: 'campaign.reconnect.resume',
        v: '1.2.0',
        tsUtc: nowIso,
        siegeId: 'siege_int_1',
        payload: { lockId: lockId2, buildingId: bTaller, executorId: 'player_2' },
      }),
    );
    assert.equal(resumeEvs[0].t, 'campaign.lock.resumed');
    if (resumeEvs[0].t === 'campaign.lock.resumed') {
      assert.equal(resumeEvs[0].payload.hardLockExpiresAtUtc, originalHardCeiling);
    }

    // 5. Disconnect with salvoInFlight => SALVO_GRACE (18s); verify A11 SQLite mapping
    const salvoEvs = service.wsHandlers.handleClientDisconnect('client_2', {
      salvoInFlight: true,
      nowUtc: nowIso,
    });
    assert.equal(salvoEvs[0].t, 'campaign.lock.hold');
    if (salvoEvs[0].t === 'campaign.lock.hold') {
      assert.equal(salvoEvs[0].payload.state, 'SALVO_GRACE');
    }
    const dbLockRow = service.db
      .prepare('SELECT state, salvo_grace_until_utc FROM campaign_building_locks WHERE lock_id = ?')
      .get(lockId2);
    assert.equal(String(dbLockRow?.state), 'RECONNECT_HOLD');
    assert.ok(dbLockRow?.salvo_grace_until_utc !== null);

    // Bot queue while HUMAN lock is unexpired must defer
    const deferred = service.scheduler.runBotQueueTx(service.db, {
      siegeId: 'siege_int_1',
      attackerClubId: 'club_blue',
      defenderClubId: 'club_red',
      bots: [{ executorKind: 'WILDCARD_BOT', executorId: 'wc_1', attackerEnergy: 200 }],
      nowUtc: '2026-01-24T12:00:10.000Z',
    });
    assert.equal(deferred.skippedReason, 'HUMAN_LOCKS_ACTIVE');

    // 6. Advance past 18s salvo grace => tick expires lock
    nowIso = '2026-01-24T12:00:25.000Z';
    const expiredEvs = service.wsHandlers.tickLocks(nowIso);
    assert.equal(expiredEvs.length, 1);
    assert.equal(expiredEvs[0].t, 'campaign.lock.released');
    if (expiredEvs[0].t === 'campaign.lock.released') {
      assert.equal(expiredEvs[0].payload.state, 'EXPIRED');
    }

    // 7. Bot queue passed out of order executes WILDCARD_BOT before SUBSTITUTE_BOT
    const botRun = service.scheduler.runBotQueueTx(service.db, {
      siegeId: 'siege_int_1',
      attackerClubId: 'club_blue',
      defenderClubId: 'club_red',
      bots: [
        { executorKind: 'SUBSTITUTE_BOT', executorId: 'sub_1', attackerEnergy: 200 },
        { executorKind: 'WILDCARD_BOT', executorId: 'wc_1', attackerEnergy: 200 },
      ],
      nowUtc: nowIso,
    });
    assert.equal(botRun.skippedReason, null);
    assert.equal(botRun.results.length, 2);
    assert.equal(botRun.results[0].resolution.executorKind, 'WILDCARD_BOT');
    assert.equal(botRun.results[1].resolution.executorKind, 'SUBSTITUTE_BOT');
    assert.notEqual(
      botRun.results[0].resolution.buildingId,
      botRun.results[1].resolution.buildingId,
    );

    // 8. Close siege automatically once closesAtUtc passes
    const closed = service.scheduler.closeDueSieges(service.db, opened.windowUtc.closesAtUtc);
    assert.equal(closed.length, 1);
    assert.equal(closed[0].status, 'CLOSED');
    assert.ok(broadcastLog.some((e) => e.t === 'campaign.siege.closed'));
  } finally {
    service.stop();
    cleanupSqlite(dbPath);
  }
});

test('invalid WS envelopes are rejected cleanly before opening DB transactions', () => {
  const service = new CampaignService({ dbPath: ':memory:' }).start();
  try {
    const badJson = service.wsHandlers.handleRawMessage('c1', '{bad-json');
    assert.equal(badJson[0].t, 'campaign.error');
    if (badJson[0].t === 'campaign.error') assert.equal(badJson[0].payload.code, 'INVALID_PAYLOAD');

    const badAttack = service.wsHandlers.handleRawMessage(
      'c1',
      JSON.stringify({
        t: 'campaign.attack.commit',
        v: '1.2.0',
        tsUtc: '2026-01-24T12:00:00.000Z',
        siegeId: 'siege_x',
        payload: { idempotencyKey: '', attackerEnergy: -10 },
      }),
    );
    assert.equal(badAttack[0].t, 'campaign.error');
    if (badAttack[0].t === 'campaign.error') assert.equal(badAttack[0].payload.code, 'INVALID_PAYLOAD');
  } finally {
    service.stop();
  }
});

test('CampaignScheduler handles Europe/Madrid DST transitions (38h / 39h / 40h)', () => {
  const service = new CampaignService({ dbPath: ':memory:' }).start();
  try {
    const winter = service.scheduler.computeWeeklyWindowUtc('2026-01-19');
    const spring = service.scheduler.computeWeeklyWindowUtc('2026-03-23');
    const autumn = service.scheduler.computeWeeklyWindowUtc('2026-10-19');
    assert.equal(winter.durationHours, 39);
    assert.equal(spring.durationHours, 38);
    assert.equal(autumn.durationHours, 40);
  } finally {
    service.stop();
  }
});

test('real server config keeps CAMPAIGN_V1_2_ENABLED off by default and toggles cleanly', () => {
  const prev = process.env.CAMPAIGN_V1_2_ENABLED;
  try {
    delete process.env.CAMPAIGN_V1_2_ENABLED;
    assert.equal(loadConfig().campaignV12Enabled, false);
    process.env.CAMPAIGN_V1_2_ENABLED = 'true';
    assert.equal(loadConfig().campaignV12Enabled, true);
  } finally {
    if (prev === undefined) delete process.env.CAMPAIGN_V1_2_ENABLED;
    else process.env.CAMPAIGN_V1_2_ENABLED = prev;
  }
});
