import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadCampaignConfig } from '../../src/campaign/configLoader.ts';
import { CampaignService } from '../../src/campaign/server/campaignService.ts';
import { SqliteMembershipAuthVerifier } from '../../src/campaign/server/campaignAuth.ts';
import {
  computeWeeklyStandingsAndPromotions,
  grantSeasonRewardsTx,
  loadPrepLayout,
  pairDivisionClubsForWeek,
  savePrepLayoutTx,
} from '../../src/campaign/server/campaignLeagueOrchestrator.ts';
import { CampaignWsHandlers } from '../../src/campaign/server/campaignWsHandlers.ts';
import { SiegeClosedError } from '../../src/campaign/commitSiegeAttackTx.ts';

function cleanupSqlite(dbPath: string): void {
  for (const suffix of ['', '-wal', '-shm']) {
    const p = dbPath + suffix;
    if (fs.existsSync(p)) {
      try { fs.unlinkSync(p); } catch { /* ignore */ }
    }
  }
}

const cfg = loadCampaignConfig();

test('SqliteMembershipAuthVerifier rejects spoofers, wrong club, and mercenaries within grace window', () => {
  const dbPath = path.join(os.tmpdir(), `crazypp_auth_${process.pid}_${Date.now()}.db`);
  const nowIso = '2026-01-24T12:00:00.000Z';
  const service = new CampaignService({ dbPath, clock: () => new Date(nowIso) }).start();

  try {
    service.scheduler.openSiegeTx(service.db, {
      siegeId: 'siege_auth',
      seasonId: 'season_auth',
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

    // Insert eligible member + mercenary still inside grace window
    service.db
      .prepare(
        `INSERT INTO campaign_club_memberships (
           membership_id, club_id, player_id, active, joined_at_utc, eligible_after_utc, anti_mercenary_scope
         ) VALUES
           ('m_ok', 'club_blue', 'p_ok', 1, '2026-01-10T00:00:00.000Z', '2026-01-11T00:00:00.000Z', 'WEEK'),
           ('m_merc', 'club_blue', 'p_merc', 1, '2026-01-24T06:00:00.000Z', '2026-01-25T06:00:00.000Z', 'WEEK')`,
      )
      .run();

    const verifier = new SqliteMembershipAuthVerifier(service.db);
    const handlers = new CampaignWsHandlers({
      db: service.db,
      clock: () => new Date(nowIso),
      authVerifier: verifier,
    });

    // Non-member denied
    const spoofRes = handlers.handleRawMessage(
      'c_spoof',
      JSON.stringify({
        t: 'campaign.lock.acquire',
        v: '1.2.0',
        tsUtc: nowIso,
        siegeId: 'siege_auth',
        payload: {
          buildingId: 'siege_auth_club_red_0',
          attackerClubId: 'club_blue',
          executorKind: 'HUMAN',
          executorId: 'p_intruder',
        },
      }),
    );
    assert.equal(spoofRes[0].t, 'campaign.error');
    if (spoofRes[0].t === 'campaign.error') assert.equal(spoofRes[0].payload.code, 'UNAUTHORIZED');

    // Mercenary inside 24h grace denied
    const mercRes = handlers.handleRawMessage(
      'c_merc',
      JSON.stringify({
        t: 'campaign.lock.acquire',
        v: '1.2.0',
        tsUtc: nowIso,
        siegeId: 'siege_auth',
        payload: {
          buildingId: 'siege_auth_club_red_0',
          attackerClubId: 'club_blue',
          executorKind: 'HUMAN',
          executorId: 'p_merc',
        },
      }),
    );
    assert.equal(mercRes[0].t, 'campaign.error');
    if (mercRes[0].t === 'campaign.error') assert.equal(mercRes[0].payload.code, 'UNAUTHORIZED');

    // Eligible member allowed
    const okRes = handlers.handleRawMessage(
      'c_ok',
      JSON.stringify({
        t: 'campaign.lock.acquire',
        v: '1.2.0',
        tsUtc: nowIso,
        siegeId: 'siege_auth',
        payload: {
          buildingId: 'siege_auth_club_red_0',
          attackerClubId: 'club_blue',
          executorKind: 'HUMAN',
          executorId: 'p_ok',
        },
      }),
    );
    assert.equal(okRes[0].t, 'campaign.lock.acquired');
  } finally {
    service.stop();
    cleanupSqlite(dbPath);
  }
});

test('league orchestrator pairs odd clubs with NPC bye and applies promotion/relegation rules', () => {
  const pairings = pairDivisionClubsForWeek(
    [
      { clubId: 'c1', name: 'A', division: 5, activeMemberIds: ['p1'], seasonPoints: 9 },
      { clubId: 'c2', name: 'B', division: 5, activeMemberIds: ['p2'], seasonPoints: 6 },
      { clubId: 'c3', name: 'C', division: 5, activeMemberIds: ['p3'], seasonPoints: 3 },
    ],
    5,
  );
  assert.equal(pairings.length, 2);
  assert.equal(pairings[0].isNpcBye, false);
  assert.equal(pairings[1].isNpcBye, true);
  assert.equal(pairings[1].defenderClubId, 'npc_div_5');

  const adj = computeWeeklyStandingsAndPromotions(
    [
      { clubId: 'c1', division: 5, priorSeasonPoints: 6, outcome: 'WIN' },
      { clubId: 'c2', division: 5, priorSeasonPoints: 3, outcome: 'DRAW' },
      { clubId: 'c3', division: 5, priorSeasonPoints: 0, outcome: 'NO_ROSTER', priorConsecutiveInactiveWeeks: 1 },
    ],
    cfg.ruleset,
  );
  const top = adj.find((a) => a.clubId === 'c1');
  const bottom = adj.find((a) => a.clubId === 'c3');
  assert.equal(top?.movement, 'PROMOTED');
  assert.equal(top?.nextDivision, 4);
  assert.equal(top?.newSeasonPoints, 9);
  assert.equal(bottom?.pointsDelta, 0);
  assert.equal(bottom?.inactivityFlagged, true);
});

test('A8 weekly VR XP aggregate cap (1500) and editable prep layout lock at freezeAtUtc', () => {
  const dbPath = path.join(os.tmpdir(), `crazypp_orch_${process.pid}_${Date.now()}.db`);
  const service = new CampaignService({ dbPath }).start();

  try {
    const opened = service.scheduler.openSiegeTx(service.db, {
      siegeId: 'siege_prep',
      seasonId: 'season_prep',
      weekNumber: 1,
      division: 5,
      mondayLocalDate: '2026-01-19',
      attackerClubId: 'club_blue',
      defenderClubId: 'club_red',
      status: 'SCHEDULED',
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

    // Prep layout succeeds before freezeAtUtc and clamps coordinates safely
    const saved = savePrepLayoutTx(service.db, {
      siegeId: 'siege_prep',
      clubId: 'club_blue',
      playerId: 'p1',
      nowUtc: '2026-01-21T12:00:00.000Z',
      placements: [{ slotIndex: 0, modelKey: 'TorreBastion', posX: 9.0, posZ: -0.6 }],
    });
    assert.equal(saved.placements[0].posX, 0.56);
    assert.equal(loadPrepLayout(service.db, 'siege_prep', 'club_blue').length, 1);

    // Prep layout rejected at or after freezeAtUtc
    assert.throws(() => {
      savePrepLayoutTx(service.db, {
        siegeId: 'siege_prep',
        clubId: 'club_blue',
        playerId: 'p1',
        nowUtc: opened.windowUtc.freezeAtUtc,
        placements: [{ slotIndex: 0, modelKey: 'TorreBastion', posX: 0, posZ: -0.6 }],
      });
    }, SiegeClosedError);

    // A8: grant 1000 then 800 -> second reward clamped to 500 (weekly total 1500)
    const r1 = grantSeasonRewardsTx(service.db, {
      seasonId: 'season_prep',
      clubId: 'club_blue',
      playerId: 'p1',
      lane: 'individualContribution',
      badgeCode: 'VR_ARTILLERY',
      requestedVrXp: 1000,
      weekStartsAtUtc: '2026-01-19T00:00:00.000Z',
      weekEndsAtUtc: '2026-01-26T00:00:00.000Z',
      rewardsConfig: cfg.rewards,
      grantedAtUtc: '2026-01-24T12:00:00.000Z',
    });
    const r2 = grantSeasonRewardsTx(service.db, {
      seasonId: 'season_prep',
      clubId: 'club_blue',
      playerId: 'p1',
      lane: 'consistency',
      badgeCode: 'LINE_SHIELD',
      requestedVrXp: 800,
      weekStartsAtUtc: '2026-01-19T00:00:00.000Z',
      weekEndsAtUtc: '2026-01-26T00:00:00.000Z',
      rewardsConfig: cfg.rewards,
      grantedAtUtc: '2026-01-24T13:00:00.000Z',
    });
    assert.equal(r1.vrXpAwarded, 1000);
    assert.equal(r2.vrXpAwarded, 500);
    assert.equal(r2.weeklyRemainingCap, 0);
    assert.equal(r1.competitiveEffect, 0);
    assert.equal(r2.competitiveEffect, 0);
  } finally {
    service.stop();
    cleanupSqlite(dbPath);
  }
});
