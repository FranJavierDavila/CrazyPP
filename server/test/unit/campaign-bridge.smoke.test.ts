import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { WebSocket } from 'ws';
import { createCampaignBridgeIfEnabled, resolveCampaignPaths } from '../../src/campaignBridge.js';
import { loadConfig } from '../../src/config.js';
import { startServer } from '../../src/index.js';
import { Logger } from '../../src/log.js';

function cleanupSqlite(dbPath: string): void {
  for (const suffix of ['', '-wal', '-shm']) {
    const p = dbPath + suffix;
    if (fs.existsSync(p)) {
      try {
        fs.unlinkSync(p);
      } catch {
        /* ignore */
      }
    }
  }
}

function getMondayUtcIso(now: Date): string {
  const day = now.getUTCDay(); // 0=Sun..6=Sat
  const diffToMon = (day + 6) % 7;
  const mon = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - diffToMon));
  return mon.toISOString().slice(0, 10);
}

function openWs(url: string): Promise<{ ws: WebSocket; recvJson: (pred: (m: any) => boolean, timeoutMs?: number) => Promise<any> }> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    const queue: any[] = [];
    const waiters: Array<{ pred: (m: any) => boolean; res: (m: any) => void; rej: (e: Error) => void; timer: ReturnType<typeof setTimeout> }> = [];

    ws.on('message', (data) => {
      let msg: any;
      try {
        msg = JSON.parse(String(data));
      } catch {
        return;
      }
      const idx = waiters.findIndex((w) => w.pred(msg));
      if (idx >= 0) {
        const w = waiters.splice(idx, 1)[0];
        clearTimeout(w.timer);
        w.res(msg);
      } else {
        queue.push(msg);
      }
    });

    ws.once('error', reject);
    ws.once('open', () => {
      const recvJson = (pred: (m: any) => boolean, timeoutMs: number = 5000) => {
        const existingIdx = queue.findIndex(pred);
        if (existingIdx >= 0) {
          return Promise.resolve(queue.splice(existingIdx, 1)[0]);
        }
        return new Promise<any>((res, rej) => {
          const timer = setTimeout(() => {
            const wi = waiters.findIndex((x) => x.res === res);
            if (wi >= 0) waiters.splice(wi, 1);
            rej(new Error(`Timed out waiting for WS message after ${timeoutMs} ms`));
          }, timeoutMs);
          waiters.push({ pred, res, rej, timer });
        });
      };
      resolve({ ws, recvJson });
    });
  });
}

test('campaignBridge returns null when CAMPAIGN_V1_2_ENABLED is false', async () => {
  const cfg = loadConfig({ campaignV12Enabled: false });
  const bridge = await createCampaignBridgeIfEnabled(cfg, new Logger(false));
  assert.equal(bridge, null);
});

test('real server smoke test: CAMPAIGN_V1_2_ENABLED=true persists siege and RECONNECT_HOLD lock across restart on disk SQLite', async () => {
  const tmpDb = path.join(os.tmpdir(), `crazypp_srv_smoke_${process.pid}_${Date.now()}.db`);
  const paths = resolveCampaignPaths();
  assert.ok(paths, 'resolveCampaignPaths() must locate campaignService.ts');

  const siegeId = 'siege_smoke_1';
  const monday = getMondayUtcIso(new Date());

  try {
    // Seed an open siege directly on the temporary disk SQLite database
    const mod = (await import(pathToFileURL(paths.entryPath).href)) as {
      CampaignService: new (opts: { dbPath: string; configDir: string; migrationPath: string }) => any;
    };
    const seeder = new mod.CampaignService({
      dbPath: tmpDb,
      configDir: paths.configDir,
      migrationPath: paths.migrationPath,
    }).start();
    try {
      seeder.scheduler.openSiegeTx(seeder.db, {
        siegeId,
        seasonId: 'season_smoke',
        weekNumber: 1,
        division: 5,
        mondayLocalDate: monday,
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
    } finally {
      seeder.stop();
    }

    // Server #1: boot real server with CAMPAIGN_V1_2_ENABLED=true + disk SQLite
    const srv1 = await startServer({
      host: '127.0.0.1',
      port: 0,
      campaignV12Enabled: true,
      campaignDbPath: tmpDb,
    });
    let lockId = '';
    const buildingId = `${siegeId}_club_red_0`;
    try {
      const c1 = await openWs(`ws://127.0.0.1:${srv1.port}/ws`);
      await c1.recvJson((m) => m.t === 'welcome');

      c1.ws.send(
        JSON.stringify({
          t: 'campaign.siege.subscribe',
          v: '1.2.0',
          tsUtc: new Date().toISOString(),
          siegeId,
          payload: { siegeId },
        }),
      );
      const snap1 = await c1.recvJson((m) => m.t === 'campaign.siege.snapshot');
      assert.equal(snap1.payload.status, 'OPEN');
      assert.equal(snap1.payload.buildings.length, 6);

      c1.ws.send(
        JSON.stringify({
          t: 'campaign.lock.acquire',
          v: '1.2.0',
          tsUtc: new Date().toISOString(),
          siegeId,
          payload: {
            buildingId,
            attackerClubId: 'club_blue',
            executorKind: 'HUMAN',
            executorId: 'player_smoke',
          },
        }),
      );
      const acq = await c1.recvJson((m) => m.t === 'campaign.lock.acquired');
      lockId = acq.payload.lockId;
      assert.ok(lockId.startsWith('lock_'));

      // Closing WS triggers handleDisconnect -> persists RECONNECT_HOLD on disk
      const closedPromise = new Promise<void>((r) => c1.ws.once('close', () => r()));
      c1.ws.close();
      await closedPromise;
      await new Promise((r) => setTimeout(r, 100));
    } finally {
      await srv1.close();
    }

    // Server #2: full restart against the exact same SQLite file on disk
    const srv2 = await startServer({
      host: '127.0.0.1',
      port: 0,
      campaignV12Enabled: true,
      campaignDbPath: tmpDb,
    });
    try {
      const c2 = await openWs(`ws://127.0.0.1:${srv2.port}/ws`);
      await c2.recvJson((m) => m.t === 'welcome');

      c2.ws.send(
        JSON.stringify({
          t: 'campaign.siege.subscribe',
          v: '1.2.0',
          tsUtc: new Date().toISOString(),
          siegeId,
          payload: { siegeId },
        }),
      );
      const snap2 = await c2.recvJson((m) => m.t === 'campaign.siege.snapshot');
      assert.equal(snap2.payload.status, 'OPEN');
      assert.equal(snap2.payload.activeLocks.length, 1);
      assert.equal(snap2.payload.activeLocks[0].lockId, lockId);
      assert.equal(snap2.payload.activeLocks[0].state, 'RECONNECT_HOLD');

      // Resume persisted lock after restart & release cleanly
      c2.ws.send(
        JSON.stringify({
          t: 'campaign.reconnect.resume',
          v: '1.2.0',
          tsUtc: new Date().toISOString(),
          siegeId,
          payload: { lockId, buildingId, executorId: 'player_smoke' },
        }),
      );
      const resumed = await c2.recvJson((m) => m.t === 'campaign.lock.resumed');
      assert.equal(resumed.payload.lockId, lockId);

      c2.ws.send(
        JSON.stringify({
          t: 'campaign.lock.release',
          v: '1.2.0',
          tsUtc: new Date().toISOString(),
          siegeId,
          payload: { lockId, buildingId },
        }),
      );
      const released = await c2.recvJson((m) => m.t === 'campaign.lock.released');
      assert.equal(released.payload.state, 'RELEASED');

      const closedPromise = new Promise<void>((r) => c2.ws.once('close', () => r()));
      c2.ws.close();
      await closedPromise;
    } finally {
      await srv2.close();
    }
  } finally {
    cleanupSqlite(tmpDb);
  }
});
