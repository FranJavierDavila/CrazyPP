import test from 'node:test';
import assert from 'node:assert/strict';
import { RemoteRoster } from '../../../client/src/remoteRoster.js';
import type { PoseSample } from '../../../shared/src/extPacket.js';

function makePose(x: number): PoseSample {
  return {
    hp: [x, 1.5, -1.0],
    hq: [0, 0, 0, 1],
    lp: [x - 0.2, 1.0, -0.8],
    lq: [0, 0, 0, 1],
    rp: [x + 0.2, 1.0, -0.8],
    rq: [0, 0, 0, 1],
    fl: 0b111,
  };
}

test('RemoteRoster: interpola hasta 9 entidades a tasa de visor (120 Hz)', () => {
  const roster = new RemoteRoster();
  roster.setNetworkRate(20); // interpDelay = 100 ms

  for (let i = 0; i < 9; i++) {
    roster.push(i, 1000, makePose(i * 0.1));
    roster.push(i, 1050, makePose(i * 0.1 + 1.0));
  }

  const out = makePose(0);
  // renderTime = 1125 - 100 = 1025 (justo a mitad entre 1000 y 1050)
  for (let i = 0; i < 9; i++) {
    const ok = roster.sample(i, 1125, out);
    assert.equal(ok, true);
    assert.ok(Math.abs(out.hp[0] - (i * 0.1 + 0.5)) < 1e-4, `entidad ${i} interpolada al 50%`);
  }
});
