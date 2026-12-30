import test, { after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  buildRulesetSnapshot,
  loadCampaignConfig,
  materializeSiegeWindowUtc,
} from '../../src/campaign/configLoader.ts';
import {
  BuildingLockedError,
  SiegeClosedError,
  acquireBuildingLockTx,
  closeSiegeTx,
  commitSiegeAttackTx,
  releaseBuildingLockTx,
} from '../../src/campaign/commitSiegeAttackTx.ts';
import { openCampaignSqliteDb, type SqliteDatabaseLike } from '../../src/campaign/sqliteTypes.ts';

const dbPath = path.join(os.tmpdir(), `crazypp_campaign_contention_${process.pid}_${Date.now()}.db`);
const cfg = loadCampaignConfig();
const snapshot = buildRulesetSnapshot(cfg, 5);
const windowUtc = materializeSiegeWindowUtc('2026-01-19', cfg.ruleset);
const OPEN_TS = '2026-01-24T12:00:00.000Z';

let conn1: SqliteDatabaseLike;
let conn2: SqliteDatabaseLike;

function seedSiegeFixture(db: SqliteDatabaseLike, siegeId: string = 'siege_1'): void {
  db.prepare(
    `INSERT INTO campaign_seasons (
       season_id, ruleset_version, timezone, season_weeks, starts_at_utc, ends_at_utc, status
     ) VALUES ('season_1', '1.2.0', 'Europe/Madrid', 4, '2026-01-01T00:00:00.000Z', '2026-02-01T00:00:00.000Z', 'ACTIVE')`,
  ).run();

  db.prepare(
    `INSERT INTO campaign_sieges (
       siege_id, season_id, week_number, division,
       attacker_club_id, defender_club_id, ruleset_snapshot,
       freeze_at_utc, opens_at_utc, closes_at_utc, status
     ) VALUES (?, 'season_1', 1, 5, 'club_blue', 'club_red', ?, ?, ?, ?, 'OPEN')`,
  ).run(
    siegeId,
    JSON.stringify(snapshot),
    windowUtc.freezeAtUtc,
    windowUtc.opensAtUtc,
    windowUtc.closesAtUtc,
  );

  db.prepare(
    `INSERT INTO campaign_siege_morale_snapshots (
       siege_id, club_id, frozen_at_utc,
       participation_bonus_pct, objectives_bonus_pct, challenge_bonus_pct,
       total_bonus_pct, hq_structural_hp_bonus_pct, challenge_tier
     ) VALUES (?, 'club_blue', ?, 2.0, 2.0, 1.0, 5.0, 2.0, 'SILVER')`,
  ).run(siegeId, windowUtc.opensAtUtc);

  for (const b of snapshot.divisionConfig.buildings) {
    db.prepare(
      `INSERT INTO campaign_siege_buildings (
         building_id, siege_id, owner_club_id, slot_index, model_key,
         variant, is_hq, max_hp, current_hp, points, distance_factor,
         aura_type, aura_value, version
       ) VALUES (?, ?, 'club_red', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
    ).run(
      `${siegeId}_red_${b.slotIndex}`,
      siegeId,
      b.slotIndex,
      b.modelKey,
      b.variant ?? null,
      b.isHq ? 1 : 0,
      b.maxHp,
      b.maxHp,
      b.points,
      b.distanceFactor,
      b.aura?.type ?? null,
      b.aura?.value ?? 0,
    );
  }
}

function resetDb(): void {
  if (conn1) { try { conn1.close(); } catch { /* */ } }
  if (conn2) { try { conn2.close(); } catch { /* */ } }
  for (const suffix of ['', '-wal', '-shm']) {
    if (fs.existsSync(dbPath + suffix)) fs.unlinkSync(dbPath + suffix);
  }
  conn1 = openCampaignSqliteDb(dbPath, { applyMigration: true });
  conn2 = openCampaignSqliteDb(dbPath, { applyMigration: false });
  seedSiegeFixture(conn1);
}

beforeEach(() => {
  resetDb();
});

after(() => {
  if (conn1) { try { conn1.close(); } catch { /* */ } }
  if (conn2) { try { conn2.close(); } catch { /* */ } }
  for (const suffix of ['', '-wal', '-shm']) {
    if (fs.existsSync(dbPath + suffix)) fs.unlinkSync(dbPath + suffix);
  }
});

test('SQLite triggers enforce immutable ruleset_snapshot, immutable morale, and zero P2W rewards', () => {
  assert.throws(() => {
    conn1.prepare("UPDATE campaign_sieges SET ruleset_snapshot = '{}' WHERE siege_id = 'siege_1'").run();
  }, /immutable/i);

  assert.throws(() => {
    conn1
      .prepare("UPDATE campaign_siege_morale_snapshots SET total_bonus_pct = 9.0 WHERE siege_id = 'siege_1'")
      .run();
  }, /immutable/i);

  assert.throws(() => {
    conn1
      .prepare("DELETE FROM campaign_siege_morale_snapshots WHERE siege_id = 'siege_1'")
      .run();
  }, /immutable/i);

  assert.throws(() => {
    conn1
      .prepare(
        `INSERT INTO campaign_season_rewards (
           reward_id, season_id, club_id, player_id, lane, badge_code, vr_xp_awarded, competitive_effect
         ) VALUES ('rew_bad', 'season_1', 'club_blue', 'p1', 'rankingDivision', 'INTACT_WALL', 100, 1)`,
      )
      .run();
  }, /CHECK constraint failed/i);
});

test('multi-connection building lock contention allows exactly one live lock and blocks rival', () => {
  const lock1 = acquireBuildingLockTx(conn1, {
    siegeId: 'siege_1',
    buildingId: 'siege_1_red_0',
    attackerClubId: 'club_blue',
    executorKind: 'HUMAN',
    executorId: 'player_1',
    nowUtc: OPEN_TS,
  });

  // Independent connection conn2 must fail with BuildingLockedError
  assert.throws(() => {
    acquireBuildingLockTx(conn2, {
      siegeId: 'siege_1',
      buildingId: 'siege_1_red_0',
      attackerClubId: 'club_blue',
      executorKind: 'WILDCARD_BOT',
      executorId: 'bot_1',
      nowUtc: OPEN_TS,
    });
  }, BuildingLockedError);

  // Committing from rival executor while player_1 holds lock also fails
  assert.throws(() => {
    commitSiegeAttackTx(conn2, {
      siegeId: 'siege_1',
      buildingId: 'siege_1_red_0',
      idempotencyKey: 'rival_key',
      attackerClubId: 'club_blue',
      defenderClubId: 'club_red',
      executorKind: 'WILDCARD_BOT',
      executorId: 'bot_1',
      attackerEnergy: 200,
      nowUtc: OPEN_TS,
    });
  }, BuildingLockedError);

  // Releasing lock frees the building immediately for conn2
  assert.equal(releaseBuildingLockTx(conn1, { lockId: lock1.lockId, executorId: 'player_1', nowUtc: OPEN_TS }), true);
  const lock2 = acquireBuildingLockTx(conn2, {
    siegeId: 'siege_1',
    buildingId: 'siege_1_red_0',
    attackerClubId: 'club_blue',
    executorKind: 'WILDCARD_BOT',
    executorId: 'bot_1',
    nowUtc: OPEN_TS,
  });
  assert.equal(lock2.executorId, 'bot_1');
});

test('idempotent attack replay and serialized destruction never clamp below 0 or double-award points', () => {
  const bId = 'siege_1_red_4'; // Almacen: 550 HP, 140 points, distanceFactor 0.8
  const lock = acquireBuildingLockTx(conn1, {
    siegeId: 'siege_1',
    buildingId: bId,
    attackerClubId: 'club_blue',
    executorKind: 'HUMAN',
    executorId: 'player_1',
    nowUtc: OPEN_TS,
  });

  // First attack: 4 shots * 120 * 1.0 * 1.05 (5% frozen morale) = 504 damage -> HP 550 -> 46
  const r1 = commitSiegeAttackTx(conn1, {
    siegeId: 'siege_1',
    buildingId: bId,
    idempotencyKey: 'atk_key_1',
    attackerClubId: 'club_blue',
    defenderClubId: 'club_red',
    executorKind: 'HUMAN',
    executorId: 'player_1',
    attackerEnergy: 200,
    lockId: lock.lockId,
    nowUtc: OPEN_TS,
  });
  assert.equal(r1.idempotentReplay, false);
  assert.equal(r1.resolution.effectiveDamage, 504);
  assert.equal(r1.resolution.hpAfter, 46);
  assert.equal(r1.resolution.buildingDestroyed, false);

  // Replay on conn2 with same idempotencyKey returns stored result without extra damage
  const replay = commitSiegeAttackTx(conn2, {
    siegeId: 'siege_1',
    buildingId: bId,
    idempotencyKey: 'atk_key_1',
    attackerClubId: 'club_blue',
    defenderClubId: 'club_red',
    executorKind: 'HUMAN',
    executorId: 'player_1',
    attackerEnergy: 200,
    nowUtc: OPEN_TS,
  });
  assert.equal(replay.idempotentReplay, true);
  assert.equal(replay.attackId, r1.attackId);

  // Second attack finishes building: HP 46 -> 0, points = 140
  const r2 = commitSiegeAttackTx(conn2, {
    siegeId: 'siege_1',
    buildingId: bId,
    idempotencyKey: 'atk_key_2',
    attackerClubId: 'club_blue',
    defenderClubId: 'club_red',
    executorKind: 'HUMAN',
    executorId: 'player_2',
    attackerEnergy: 200,
    nowUtc: '2026-01-24T12:00:10.000Z',
  });
  assert.equal(r2.resolution.hpAfter, 0);
  assert.equal(r2.resolution.buildingDestroyed, true);
  assert.equal(r2.resolution.pointsAwarded, 140);

  // Third attack on already destroyed building returns BOARD_CLEARED_NO_OP with 0 extra points
  const r3 = commitSiegeAttackTx(conn1, {
    siegeId: 'siege_1',
    buildingId: bId,
    idempotencyKey: 'atk_key_3',
    attackerClubId: 'club_blue',
    defenderClubId: 'club_red',
    executorKind: 'SUBSTITUTE_BOT',
    executorId: 'sub_1',
    attackerEnergy: 200,
    nowUtc: '2026-01-24T12:00:20.000Z',
  });
  assert.equal(r3.resolution.fallbackOutcome, 'BOARD_CLEARED_NO_OP');
  assert.equal(r3.resolution.pointsAwarded, 0);

  const siegeRow = conn1.prepare("SELECT attacker_points FROM campaign_sieges WHERE siege_id = 'siege_1'").get();
  assert.equal(Number(siegeRow?.attacker_points), 140);
});

test('expired lock reclamation past hardLockCeilingSeconds (90s) and atomic closeSiegeTx', () => {
  acquireBuildingLockTx(conn1, {
    siegeId: 'siege_1',
    buildingId: 'siege_1_red_0',
    attackerClubId: 'club_blue',
    executorKind: 'HUMAN',
    executorId: 'player_1',
    nowUtc: '2026-01-24T12:00:00.000Z',
  });

  // Closing siege while unexpired lock is live must fail
  assert.throws(() => {
    closeSiegeTx(conn2, { siegeId: 'siege_1', nowUtc: '2026-01-24T12:01:00.000Z' });
  }, BuildingLockedError);

  // After 91 s (> hardLockCeilingSeconds 90 s), lock is auto-reaped and siege closes cleanly
  const closed = closeSiegeTx(conn2, { siegeId: 'siege_1', nowUtc: '2026-01-24T12:01:31.000Z' });
  assert.equal(closed.status, 'CLOSED');
  assert.equal(closed.expiredLocks, 1);

  // Further locks or attacks on CLOSED siege fail with SiegeClosedError
  assert.throws(() => {
    acquireBuildingLockTx(conn1, {
      siegeId: 'siege_1',
      buildingId: 'siege_1_red_1',
      attackerClubId: 'club_blue',
      executorKind: 'HUMAN',
      executorId: 'player_2',
      nowUtc: '2026-01-24T12:01:35.000Z',
    });
  }, SiegeClosedError);
});
