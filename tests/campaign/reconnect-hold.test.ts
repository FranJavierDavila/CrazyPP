import test from 'node:test';
import assert from 'node:assert/strict';
import { loadCampaignConfig } from '../../src/campaign/configLoader.ts';
import { ReconnectHoldController } from '../../src/campaign/reconnectHoldController.ts';

const cfg = loadCampaignConfig();
const T0 = Date.parse('2026-01-24T12:00:00.000Z');

function makeController(): ReconnectHoldController {
  return new ReconnectHoldController({
    lockId: 'lock_1',
    siegeId: 'siege_1',
    buildingId: 'b_0',
    executorId: 'player_1',
    acquiredAtUtcMs: T0,
    timers: cfg.ruleset.timers,
  });
}

test('reconnectHoldController: heartbeat keeps lock ACTIVE and missed heartbeat enters 10s RECONNECT_HOLD', () => {
  const c = makeController();
  const hb = c.onHeartbeat(T0 + 2000);
  assert.equal(hb.snapshot.state, 'ACTIVE');
  assert.equal(hb.reason, 'HEARTBEAT');

  // Missed heartbeat (> 2500ms after T0+2000 = T0+4500) -> enters RECONNECT_HOLD (10s window)
  const miss = c.onTick(T0 + 4600);
  assert.equal(miss.snapshot.state, 'RECONNECT_HOLD');
  assert.equal(miss.reason, 'HEARTBEAT_TIMEOUT');
  assert.equal(miss.snapshot.reconnectGraceUntilUtcMs, T0 + 14600);

  // Reconnect within 10s restores ACTIVE
  const rec = c.onReconnect(T0 + 10000);
  assert.equal(rec.snapshot.state, 'ACTIVE');
  assert.equal(rec.reason, 'RECONNECT');
});

test('reconnectHoldController: disconnect expires after 10s reconnectGraceSeconds', () => {
  const c = makeController();
  const disc = c.onDisconnect(T0 + 1000);
  assert.equal(disc.snapshot.state, 'RECONNECT_HOLD');
  assert.equal(disc.snapshot.reconnectGraceUntilUtcMs, T0 + 11000);

  // Still inside window at 10.9s
  assert.equal(c.onTick(T0 + 10999).snapshot.state, 'RECONNECT_HOLD');
  // Expires exactly at 11.0s
  const exp = c.onTick(T0 + 11000);
  assert.equal(exp.snapshot.state, 'EXPIRED');
  assert.equal(exp.reason, 'RECONNECT_TIMEOUT');
});

test('reconnectHoldController: salvoInFlight disconnect grants 18s salvoGraceSeconds', () => {
  const c = makeController();
  const disc = c.onDisconnect(T0 + 2000, { salvoInFlight: true });
  assert.equal(disc.snapshot.state, 'SALVO_GRACE');
  assert.equal(disc.snapshot.salvoGraceUntilUtcMs, T0 + 20000);

  assert.equal(c.onTick(T0 + 19999).snapshot.state, 'SALVO_GRACE');
  const exp = c.onTick(T0 + 20000);
  assert.equal(exp.snapshot.state, 'EXPIRED');
  assert.equal(exp.reason, 'SALVO_TIMEOUT');
});

test('reconnectHoldController: graceSeconds (60s) and hardLockCeilingSeconds (90s) are non-extendable', () => {
  const c = makeController();
  // Repeated heartbeats every 2s never extend graceExpiresAtUtcMs (T0+60s) or hardLockCeilingUtcMs (T0+90s)
  for (let ms = 2000; ms <= 58000; ms += 2000) {
    const r = c.onHeartbeat(T0 + ms);
    assert.equal(r.snapshot.state, 'ACTIVE');
    assert.equal(r.snapshot.graceExpiresAtUtcMs, T0 + 60000);
    assert.equal(r.snapshot.hardLockCeilingUtcMs, T0 + 90000);
  }
  const exp = c.onTick(T0 + 60000);
  assert.equal(exp.snapshot.state, 'EXPIRED');
  assert.equal(exp.reason, 'GRACE_TIMEOUT');

  // Verify hard ceiling clamp when a custom graceSeconds exceeds hardLockCeilingSeconds
  const c2 = new ReconnectHoldController({
    lockId: 'lock_2',
    siegeId: 'siege_1',
    buildingId: 'b_1',
    executorId: 'player_2',
    acquiredAtUtcMs: T0,
    timers: { ...cfg.ruleset.timers, graceSeconds: 120, hardLockCeilingSeconds: 90 },
  });
  assert.equal(c2.getSnapshot().graceExpiresAtUtcMs, T0 + 90000);
  const exp2 = c2.onTick(T0 + 90000);
  assert.equal(exp2.snapshot.state, 'EXPIRED');
  assert.equal(exp2.reason, 'HARD_LOCK_CEILING');
  assert.equal(c2.toUtcLockFields().hardLockExpiresAtUtc, '2026-01-24T12:01:30.000Z');
});
