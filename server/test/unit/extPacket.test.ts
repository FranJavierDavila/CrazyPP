import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BALL_STATE_BYTES,
  decodeBallStateExt,
  decodeRosterPoses,
  encodeBallStateExt,
  encodeRosterPoses,
  isExtPacket,
  type RosterPoseEntry,
} from '../../../shared/src/extPacket.js';
import { loadLegacy } from '../../../shared/src/legacy.js';

test('extPacket: roundtrip ROSTER_POSES (9 entidades) y rechazo en PPNET.decodePacket', async () => {
  const { PPNET } = await loadLegacy();
  const entries: RosterPoseEntry[] = [];
  for (let i = 0; i < 9; i++) {
    entries.push({
      memberIdx: i,
      roleCode: i % 3,
      pose: {
        hp: [0.1 * i - 0.4, 1.55, -1.2],
        hq: [0, 0.3826834, 0, 0.9238795],
        lp: [-0.25, 1.0, -0.9],
        lq: [0, 0, 0, 1],
        rp: [0.25, 1.02, -0.88],
        rq: [0, 0.7071067, 0, 0.7071067],
        fl: 0b111,
      },
    });
  }

  const buf = new ArrayBuffer(512);
  const n = encodeRosterPoses(buf, 2, 987654, entries);
  assert.equal(n, 7 + 9 * 33);

  const slice = buf.slice(0, n);
  assert.equal(isExtPacket(slice), true);
  assert.equal(PPNET.decodePacket(slice, {}), null);

  const decoded = decodeRosterPoses(slice);
  assert.ok(decoded);
  assert.equal(decoded.tableId, 2);
  assert.equal(decoded.serverTime, 987654);
  assert.equal(decoded.entries.length, 9);
  assert.equal(decoded.entries[4].memberIdx, 4);
  assert.equal(decoded.entries[4].roleCode, 1);
  assert.ok(Math.abs(decoded.entries[4].pose.hp[0] - 0) < 0.001);
  assert.ok(Math.abs(decoded.entries[4].pose.hp[1] - 1.55) < 0.001);
});

test('extPacket: roundtrip BALL_STATE', () => {
  const buf = new ArrayBuffer(64);
  const n = encodeBallStateExt(buf, {
    tableId: 1,
    tick: 4200,
    serverTime: 123456,
    hitSeq: 17,
    state: 1,
    pos: [0.15, 0.95, -1.2],
    vel: [-1.2, 2.3, -5.4],
    spin: [10, -25, 5],
  });
  assert.equal(n, BALL_STATE_BYTES);
  const out = decodeBallStateExt(buf.slice(0, n));
  assert.ok(out);
  assert.equal(out.tableId, 1);
  assert.equal(out.tick, 4200);
  assert.equal(out.hitSeq, 17);
  assert.ok(Math.abs(out.pos[2] - -1.2) < 1e-5);
  assert.ok(Math.abs(out.vel[2] - -5.4) < 1e-5);
  assert.ok(Math.abs(out.spin[1] - -25) < 1e-5);
});
