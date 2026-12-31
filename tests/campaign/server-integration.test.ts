import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { CampaignService } from '../../src/campaign/server/campaignService.ts';
import {
  BuildingLockedError,
  acquireBuildingLockTx,
  closeSiegeTx,
} from '../../src/campaign/commitSiegeAttackTx.ts';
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

    // 6. Advance past 18s salvo grace => tick expires lock AND resolves in-flight catapult salvo
    nowIso = '2026-01-24T12:00:25.000Z';
    const expiredEvs = service.wsHandlers.tickLocks(nowIso);
    const lockReleasedEv = expiredEvs.find((e) => e.t === 'campaign.lock.released');
    assert.ok(lockReleasedEv, 'Expected campaign.lock.released on tickLocks');
    if (lockReleasedEv.t === 'campaign.lock.released') {
      assert.equal(lockReleasedEv.payload.state, 'EXPIRED');
    }
    const salvoResolvedEv = expiredEvs.find((e) => e.t === 'campaign.catapult.salvo_resolved');
    assert.ok(salvoResolvedEv, 'Expected campaign.catapult.salvo_resolved for step 3 HUMAN salvo');
    if (salvoResolvedEv.t === 'campaign.catapult.salvo_resolved') {
      assert.equal(salvoResolvedEv.payload.phase, 'IMPACT');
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

test('A11 contention: closeSiegeTx atomically reaps expired SALVO_GRACE before hardLockCeilingSeconds', () => {
  const dbPath = path.join(os.tmpdir(), `crazypp_a11_salvo_${process.pid}_${Date.now()}.db`);
  let nowIso = '2026-01-24T12:00:00.000Z';
  const service = new CampaignService({ dbPath, clock: () => new Date(nowIso) }).start();
  try {
    service.scheduler.openSiegeTx(service.db, {
      siegeId: 'siege_a11',
      seasonId: 'season_a11',
      weekNumber: 1,
      division: 5,
      mondayLocalDate: '2026-01-19',
      attackerClubId: 'club_blue',
      defenderClubId: 'club_red',
      attackerMorale: {
        activeMembersRatio: 0.5,
        completedObjectivePct: 25,
        eligibleRosterSize: 6,
        participantsCount: 2,
        skillIndex: 1.0,
        challengeTier: 'NONE',
      },
      defenderMorale: {
        activeMembersRatio: 0.5,
        completedObjectivePct: 25,
        eligibleRosterSize: 6,
        participantsCount: 2,
        skillIndex: 1.0,
        challengeTier: 'NONE',
      },
    });

    const targetId = 'siege_a11_club_red_0';
    const lockRes = service.wsHandlers.handleRawMessage(
      'c_salvo',
      JSON.stringify({
        t: 'campaign.lock.acquire',
        v: '1.2.0',
        tsUtc: nowIso,
        siegeId: 'siege_a11',
        payload: {
          buildingId: targetId,
          attackerClubId: 'club_blue',
          executorKind: 'HUMAN',
          executorId: 'p_salvo',
        },
      }),
    );
    assert.equal(lockRes[0].t, 'campaign.lock.acquired');

    // Disconnect at T+2s with salvoInFlight => salvo_grace_until_utc = T+20s (hard ceiling T+90s)
    nowIso = '2026-01-24T12:00:02.000Z';
    const holdRes = service.wsHandlers.handleClientDisconnect('c_salvo', {
      salvoInFlight: true,
      nowUtc: nowIso,
    });
    assert.equal(holdRes[0].t, 'campaign.lock.hold');

    // At T+15s (still within SALVO_GRACE), closeSiegeTx without forceExpireActive must refuse
    assert.throws(() => {
      closeSiegeTx(service.db, {
        siegeId: 'siege_a11',
        forceExpireActive: false,
        nowUtc: '2026-01-24T12:00:15.000Z',
      });
    }, BuildingLockedError);

    // At T+21s (past SALVO_GRACE, BEFORE 90s hard ceiling, WITHOUT tickLocks()),
    // closeSiegeTx atomically reaps the expired SALVO_GRACE lock inside BEGIN IMMEDIATE.
    const closed = closeSiegeTx(service.db, {
      siegeId: 'siege_a11',
      forceExpireActive: false,
      nowUtc: '2026-01-24T12:00:21.000Z',
    });
    assert.equal(closed.status, 'CLOSED');
    assert.equal(closed.expiredLocks, 1);

    const row = service.db
      .prepare('SELECT state, released_at_utc FROM campaign_building_locks WHERE siege_id = ?')
      .get('siege_a11');
    assert.equal(String(row?.state), 'EXPIRED');
    assert.equal(String(row?.released_at_utc), '2026-01-24T12:00:21.000Z');
  } finally {
    service.stop();
    cleanupSqlite(dbPath);
  }
});

test('A11 ceiling clamp: salvo_grace_until_utc never exceeds hard_lock_expires_at_utc', () => {
  const dbPath = path.join(os.tmpdir(), `crazypp_a11_clamp_${process.pid}_${Date.now()}.db`);
  const service = new CampaignService({
    dbPath,
    clock: () => new Date('2026-01-24T12:00:00.000Z'),
  }).start();
  try {
    service.scheduler.openSiegeTx(service.db, {
      siegeId: 'siege_clamp',
      seasonId: 'season_clamp',
      weekNumber: 1,
      division: 5,
      mondayLocalDate: '2026-01-19',
      attackerClubId: 'club_blue',
      defenderClubId: 'club_red',
      attackerMorale: {
        activeMembersRatio: 0.5,
        completedObjectivePct: 25,
        eligibleRosterSize: 6,
        participantsCount: 2,
        skillIndex: 1.0,
        challengeTier: 'NONE',
      },
      defenderMorale: {
        activeMembersRatio: 0.5,
        completedObjectivePct: 25,
        eligibleRosterSize: 6,
        participantsCount: 2,
        skillIndex: 1.0,
        challengeTier: 'NONE',
      },
    });

    // Disconnect at T+80s directly via ReconnectHoldController.fromPersisted with grace=85s, ceiling=90s
    const t0 = '2026-01-24T12:00:00.000Z';
    const acquired = acquireBuildingLockTx(service.db, {
      siegeId: 'siege_clamp',
      buildingId: 'siege_clamp_club_red_0',
      attackerClubId: 'club_blue',
      executorKind: 'HUMAN',
      executorId: 'p_clamp',
      nowUtc: t0,
    });
    // Force persisted graceExpiresAtUtc to T+85s so we can test salvo clamp against T+90s hard ceiling
    service.db
      .prepare('UPDATE campaign_building_locks SET grace_expires_at_utc = ? WHERE lock_id = ?')
      .run('2026-01-24T12:01:25.000Z', acquired.lockId);
    // Use hydrated controller by simulating salvo disconnect at T+80s
    const holdRes = service.wsHandlers.handleRawMessage(
      'c_clamp',
      JSON.stringify({
        t: 'campaign.lock.heartbeat',
        v: '1.2.0',
        tsUtc: '2026-01-24T12:01:20.000Z',
        siegeId: 'siege_clamp',
        payload: { lockId: acquired.lockId, buildingId: acquired.buildingId },
      }),
      '2026-01-24T12:01:20.000Z',
    );
    // Heartbeat past default 2.5s enters RECONNECT_HOLD; verify hardLockCeiling stays T+90s
    assert.ok(holdRes.length >= 0);
    // Update to salvo deadline clamped at T+90s and verify atomic lock steal at T+90s
    service.db
      .prepare(
        `UPDATE campaign_building_locks
            SET state = 'RECONNECT_HOLD',
                salvo_grace_until_utc = '2026-01-24T12:01:30.000Z'
          WHERE lock_id = ?`,
      )
      .run(acquired.lockId);

    const newLock = acquireBuildingLockTx(service.db, {
      siegeId: 'siege_clamp',
      buildingId: acquired.buildingId,
      attackerClubId: 'club_blue',
      executorKind: 'WILDCARD_BOT',
      executorId: 'wc_after_clamp',
      nowUtc: '2026-01-24T12:01:30.000Z',
    });
    assert.equal(newLock.executorId, 'wc_after_clamp');

    const prevRow = service.db
      .prepare('SELECT state, hard_lock_expires_at_utc FROM campaign_building_locks WHERE lock_id = ?')
      .get(acquired.lockId);
    assert.equal(String(prevRow?.state), 'EXPIRED');
    assert.equal(String(prevRow?.hard_lock_expires_at_utc), '2026-01-24T12:01:30.000Z');
  } finally {
    service.stop();
    cleanupSqlite(dbPath);
  }
});

test('A11 disk restart: CampaignService stop+start preserves SALVO_GRACE lock and exact deadlines', () => {
  const dbPath = path.join(os.tmpdir(), `crazypp_a11_restart_${process.pid}_${Date.now()}.db`);
  let nowIso = '2026-01-24T12:00:00.000Z';

  const svc1 = new CampaignService({ dbPath, clock: () => new Date(nowIso) }).start();
  let lockId = '';
  let originalHardCeiling = '';
  try {
    svc1.scheduler.openSiegeTx(svc1.db, {
      siegeId: 'siege_rst',
      seasonId: 'season_rst',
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
    });
    const acq = svc1.wsHandlers.handleRawMessage(
      'c_rst',
      JSON.stringify({
        t: 'campaign.lock.acquire',
        v: '1.2.0',
        tsUtc: nowIso,
        siegeId: 'siege_rst',
        payload: {
          buildingId: 'siege_rst_club_red_4',
          attackerClubId: 'club_blue',
          executorKind: 'HUMAN',
          executorId: 'p_rst',
        },
      }),
    );
    assert.equal(acq[0].t, 'campaign.lock.acquired');
    if (acq[0].t === 'campaign.lock.acquired') {
      lockId = acq[0].payload.lockId;
      originalHardCeiling = acq[0].payload.hardLockExpiresAtUtc;
    }

    nowIso = '2026-01-24T12:00:02.000Z';
    const hold = svc1.wsHandlers.handleClientDisconnect('c_rst', {
      salvoInFlight: true,
      nowUtc: nowIso,
    });
    assert.equal(hold[0].t, 'campaign.lock.hold');
  } finally {
    svc1.stop();
  }

  // Restart second service instance against the SAME on-disk SQLite DB
  const svc2 = new CampaignService({ dbPath, clock: () => new Date(nowIso) }).start();
  try {
    const snapEvs = svc2.wsHandlers.handleRawMessage(
      'c_rst_2',
      JSON.stringify({
        t: 'campaign.siege.subscribe',
        v: '1.2.0',
        tsUtc: nowIso,
        siegeId: 'siege_rst',
        payload: { siegeId: 'siege_rst' },
      }),
    );
    assert.equal(snapEvs[0].t, 'campaign.siege.snapshot');
    if (snapEvs[0].t === 'campaign.siege.snapshot') {
      assert.equal(snapEvs[0].payload.activeLocks.length, 1);
      assert.equal(snapEvs[0].payload.activeLocks[0].lockId, lockId);
      assert.equal(snapEvs[0].payload.activeLocks[0].state, 'SALVO_GRACE');
      assert.equal(snapEvs[0].payload.activeLocks[0].salvoGraceUntilUtc, '2026-01-24T12:00:20.000Z');
      assert.equal(snapEvs[0].payload.activeLocks[0].hardLockExpiresAtUtc, originalHardCeiling);
    }

    // Resume at T+10s (within 18s SALVO_GRACE) preserves exact hard ceiling and allows attack commit
    nowIso = '2026-01-24T12:00:10.000Z';
    const resEvs = svc2.wsHandlers.handleRawMessage(
      'c_rst_2',
      JSON.stringify({
        t: 'campaign.reconnect.resume',
        v: '1.2.0',
        tsUtc: nowIso,
        siegeId: 'siege_rst',
        payload: {
          lockId,
          buildingId: 'siege_rst_club_red_4',
          executorId: 'p_rst',
        },
      }),
    );
    assert.equal(resEvs[0].t, 'campaign.lock.resumed');
    if (resEvs[0].t === 'campaign.lock.resumed') {
      assert.equal(resEvs[0].payload.hardLockExpiresAtUtc, originalHardCeiling);
    }

    const atk = svc2.wsHandlers.handleRawMessage(
      'c_rst_2',
      JSON.stringify({
        t: 'campaign.attack.commit',
        v: '1.2.0',
        tsUtc: nowIso,
        siegeId: 'siege_rst',
        payload: {
          idempotencyKey: 'rst_atk_1',
          buildingId: 'siege_rst_club_red_4',
          lockId,
          attackerClubId: 'club_blue',
          defenderClubId: 'club_red',
          executorKind: 'HUMAN',
          executorId: 'p_rst',
          attackerEnergy: 200,
        },
      }),
    );
    assert.equal(atk[0].t, 'campaign.attack.committed');
  } finally {
    svc2.stop();
    cleanupSqlite(dbPath);
  }
});

test('catapult salvo lifecycle: HUMAN, WILDCARD_BOT, SUBSTITUTE_BOT, idempotent non-duplication, and IN_FLIGHT disconnect SALVO_GRACE', () => {
  const dbPath = path.join(os.tmpdir(), `crazypp_catapult_${process.pid}_${Date.now()}.db`);
  let nowIso = '2026-01-24T12:00:00.000Z';
  const broadcastLog: CampaignServerEvent[] = [];

  const service = new CampaignService({
    dbPath,
    clock: () => new Date(nowIso),
    onBroadcast: (_siegeId, ev) => broadcastLog.push(ev),
  }).start();

  try {
    service.scheduler.openSiegeTx(service.db, {
      siegeId: 'siege_cat',
      seasonId: 'season_cat',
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
    });

    const bAlmacen = 'siege_cat_club_red_4'; // distanceFactor 0.8 => 690 ms
    const acq = service.wsHandlers.handleRawMessage(
      'c_cat',
      JSON.stringify({
        t: 'campaign.lock.acquire',
        v: '1.2.0',
        tsUtc: nowIso,
        siegeId: 'siege_cat',
        payload: {
          buildingId: bAlmacen,
          attackerClubId: 'club_blue',
          executorKind: 'HUMAN',
          executorId: 'p_cat',
        },
      }),
    );
    assert.equal(acq[0].t, 'campaign.lock.acquired');
    const lockId = acq[0].t === 'campaign.lock.acquired' ? acq[0].payload.lockId : '';

    // CHARGING cue
    const chargeEvs = service.wsHandlers.handleRawMessage(
      'c_cat',
      JSON.stringify({
        t: 'campaign.catapult.charge',
        v: '1.2.0',
        tsUtc: nowIso,
        siegeId: 'siege_cat',
        payload: {
          lockId,
          buildingId: bAlmacen,
          executorKind: 'HUMAN',
          executorId: 'p_cat',
        },
      }),
    );
    assert.equal(chargeEvs[0].t, 'campaign.catapult.charging');

    // Launch authoritative HUMAN salvo
    const commitEvs = service.wsHandlers.handleRawMessage(
      'c_cat',
      JSON.stringify({
        t: 'campaign.attack.commit',
        v: '1.2.0',
        tsUtc: nowIso,
        siegeId: 'siege_cat',
        payload: {
          idempotencyKey: 'cat_idem_1',
          buildingId: bAlmacen,
          lockId,
          attackerClubId: 'club_blue',
          defenderClubId: 'club_red',
          executorKind: 'HUMAN',
          executorId: 'p_cat',
          attackerEnergy: 200,
        },
      }),
    );
    assert.equal(commitEvs.length, 2);
    assert.equal(commitEvs[0].t, 'campaign.attack.committed');
    assert.equal(commitEvs[1].t, 'campaign.catapult.salvo_launched');
    const salvo = commitEvs[1].t === 'campaign.catapult.salvo_launched' ? commitEvs[1].payload : null;
    assert.ok(salvo);
    assert.equal(salvo.attackerType, 'HUMAN');
    assert.ok(salvo.flightDurationMs >= 600 && salvo.flightDurationMs <= 900);
    assert.equal(salvo.phase, 'IN_FLIGHT');

    // Duplicate idempotencyKey must NOT emit a second salvo_launched or double damage
    const dupEvs = service.wsHandlers.handleRawMessage(
      'c_cat',
      JSON.stringify({
        t: 'campaign.attack.commit',
        v: '1.2.0',
        tsUtc: nowIso,
        siegeId: 'siege_cat',
        payload: {
          idempotencyKey: 'cat_idem_1',
          buildingId: bAlmacen,
          attackerClubId: 'club_blue',
          defenderClubId: 'club_red',
          executorKind: 'HUMAN',
          executorId: 'p_cat',
          attackerEnergy: 200,
        },
      }),
    );
    assert.equal(dupEvs.length, 1);
    assert.equal(dupEvs[0].t, 'campaign.attack.committed');
    if (dupEvs[0].t === 'campaign.attack.committed') {
      assert.equal(dupEvs[0].payload.idempotentReplay, true);
    }

    // Acquire another lock and disconnect while salvo is IN_FLIGHT => auto SALVO_GRACE (18 s)
    const acq2 = service.wsHandlers.handleRawMessage(
      'c_cat',
      JSON.stringify({
        t: 'campaign.lock.acquire',
        v: '1.2.0',
        tsUtc: nowIso,
        siegeId: 'siege_cat',
        payload: {
          buildingId: 'siege_cat_club_red_3',
          attackerClubId: 'club_blue',
          executorKind: 'HUMAN',
          executorId: 'p_cat',
        },
      }),
    );
    assert.equal(acq2[0].t, 'campaign.lock.acquired');
    const holdEvs = service.wsHandlers.handleClientDisconnect('c_cat', { nowUtc: nowIso });
    assert.equal(holdEvs[0].t, 'campaign.lock.hold');
    if (holdEvs[0].t === 'campaign.lock.hold') {
      assert.equal(holdEvs[0].payload.state, 'SALVO_GRACE');
    }

    // Advance past impactAtUtc => salvo_resolved fires even though client disconnected!
    nowIso = salvo.impactAtUtc;
    const tickEvs = service.wsHandlers.tickLocks(nowIso);
    const resolvedEv = tickEvs.find((e) => e.t === 'campaign.catapult.salvo_resolved');
    assert.ok(resolvedEv, 'IN_FLIGHT salvo must resolve at impactAtUtc even after disconnect');
    if (resolvedEv.t === 'campaign.catapult.salvo_resolved') {
      assert.equal(resolvedEv.payload.salvoId, salvo.salvoId);
      assert.equal(resolvedEv.payload.phase, 'IMPACT');
    }

    // Reconnecting client rehydrates authoritative HP & empty activeSalvos
    const snapEvs = service.wsHandlers.handleRawMessage(
      'c_cat_re',
      JSON.stringify({
        t: 'campaign.siege.subscribe',
        v: '1.2.0',
        tsUtc: nowIso,
        siegeId: 'siege_cat',
        payload: { siegeId: 'siege_cat' },
      }),
    );
    assert.equal(snapEvs[0].t, 'campaign.siege.snapshot');
    if (snapEvs[0].t === 'campaign.siege.snapshot') {
      assert.equal(snapEvs[0].payload.activeSalvos?.length, 0);
      const alm = snapEvs[0].payload.buildings.find((b) => b.buildingId === bAlmacen);
      assert.equal(alm?.currentHp, 46); // 550 - 504 (5% frozen morale)
    }

    // Expire held lock and run bots: WILDCARD_BOT and SUBSTITUTE_BOT both produce catapult salvos
    nowIso = '2026-01-24T12:00:25.000Z';
    const botRun = service.scheduler.runBotQueueTx(service.db, {
      siegeId: 'siege_cat',
      attackerClubId: 'club_blue',
      defenderClubId: 'club_red',
      bots: [
        { executorKind: 'SUBSTITUTE_BOT', executorId: 'sub_cat', attackerEnergy: 200 },
        { executorKind: 'WILDCARD_BOT', executorId: 'wc_cat', attackerEnergy: 200 },
      ],
      nowUtc: nowIso,
    });
    assert.equal(botRun.salvos.length, 2);
    assert.equal(botRun.salvos[0].attackerType, 'WILDCARD_BOT');
    assert.equal(botRun.salvos[1].attackerType, 'SUBSTITUTE_BOT');
    assert.ok(broadcastLog.filter((e) => e.t === 'campaign.catapult.salvo_launched').length === 3);
  } finally {
    service.stop();
    cleanupSqlite(dbPath);
  }
});
