import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evPosFromWire,
  evPosToWire,
  evVecFromWire,
  evVecToWire,
  hostPersp,
  mirrorPos,
  mirrorQuat,
  mirrorVec,
  posePosToCanonical,
  poseQuatToCanonical,
} from '../../../shared/src/frames.js';
import { loadLegacy } from '../../../shared/src/legacy.js';

test('frames: involuciones mirrorPos, mirrorVec y mirrorQuat', async () => {
  const p: [number, number, number] = [0.42, 1.05, -0.75];
  assert.deepEqual(mirrorPos(mirrorPos(p)), p);

  const v: [number, number, number] = [-3.1, 2.4, -7.8];
  assert.deepEqual(mirrorVec(mirrorVec(v)), v);

  const q: [number, number, number, number] = [0.12, -0.45, 0.33, 0.82];
  assert.deepEqual(mirrorQuat(mirrorQuat(q)), q);

  // Comprobación contra NetLink.quatFromNet
  const { THREE, NetLink } = await loadLegacy();
  const out = new THREE.Quaternion();
  NetLink.quatFromNet(q, out);
  const mq = mirrorQuat(q);
  assert.ok(Math.abs(out.x - mq[0]) < 1e-6);
  assert.ok(Math.abs(out.y - mq[1]) < 1e-6);
  assert.ok(Math.abs(out.z - mq[2]) < 1e-6);
  assert.ok(Math.abs(out.w - mq[3]) < 1e-6);
});

test('frames: roundtrip de eventos entre clientes A/B y marco canónico C', () => {
  const canonicalP: [number, number, number] = [0.25, 0.92, -0.60]; // lado A (z > -1.6)
  const canonicalV: [number, number, number] = [1.5, 2.1, -6.4];

  // Cliente A ve su propio marco como C y emite con _stateNet (espejado a B)
  const wireFromA_P: [number, number, number] = [-canonicalP[0], canonicalP[1] - 0.76, -3.2 - canonicalP[2]];
  const wireFromA_V: [number, number, number] = [-canonicalV[0], canonicalV[1], -canonicalV[2]];

  const backC_P = evPosFromWire('A', wireFromA_P);
  const backC_V = evVecFromWire('A', wireFromA_V);
  for (let i = 0; i < 3; i++) {
    assert.ok(Math.abs(backC_P[i] - canonicalP[i]) < 1e-6);
    assert.ok(Math.abs(backC_V[i] - canonicalV[i]) < 1e-6);
  }

  // El servidor reenvía a B -> B debe verlo en su marco local (espejado respecto a C)
  const wireToB_P = evPosToWire('B', backC_P);
  const wireToB_V = evVecToWire('B', backC_V);
  assert.ok(Math.abs(wireToB_P[0] - -0.25) < 1e-6);
  assert.ok(Math.abs(wireToB_P[2] - (-3.2 - -0.60)) < 1e-6); // -2.60 (en mitad opuesta de B)
  assert.ok(Math.abs(wireToB_V[2] - 6.4) < 1e-6); // viniendo hacia B (+z en marco de B)

  // Ahora B responde desde zLocal = -0.50 (que en C es -3.2 - (-0.50) = -2.70)
  const localB: [number, number, number] = [0.1, 0.88, -0.50];
  const wireFromB_P: [number, number, number] = [-localB[0], localB[1] - 0.76, -3.2 - localB[2]];
  const canFromB = evPosFromWire('B', wireFromB_P);
  assert.ok(Math.abs(canFromB[0] - -0.1) < 1e-6);
  assert.ok(Math.abs(canFromB[2] - -2.7) < 1e-6);
  assert.deepEqual(posePosToCanonical('B', localB), [-0.1, 0.88, -2.7]);
  assert.deepEqual(poseQuatToCanonical('A', [0, 0, 0, 1]), [0, 0, 0, 1]);
});

test('frames: perspectiva hostPersp', () => {
  assert.equal(hostPersp('A', 'A'), 'ai');
  assert.equal(hostPersp('B', 'A'), 'player');
  assert.equal(hostPersp('B', 'B'), 'ai');
  assert.equal(hostPersp('A', 'B'), 'player');
});
