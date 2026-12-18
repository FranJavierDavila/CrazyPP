import test from 'node:test';
import assert from 'node:assert/strict';
import { loadLegacy } from '../../../shared/src/legacy.js';

test('legacy: carga física canónica y Rules y simula bote en mesa + suelo', async () => {
  const { THREE, stepPhysics, Rules, DIMS, PPNET } = await loadLegacy();
  assert.ok(DIMS.tableCenterZ === -1.6);
  assert.ok(PPNET.VP.PROTO === 3);

  const rules = new Rules();
  rules.startMatch('match');
  assert.equal(rules.state, 'serve');

  const ball = {
    pos: new THREE.Vector3(0, 1.0, -0.5),
    vel: new THREE.Vector3(0, 1.0, -5.0),
    spin: new THREE.Vector3(0, 0, 0),
  };
  const events: any[] = [];
  for (let i = 0; i < 120; i++) {
    stepPhysics(1 / 120, ball, [], events);
  }
  const types = events.map((e) => e.type);
  assert.ok(types.includes('table'), 'debe detectar bote en la mesa');
  assert.ok(types.includes('floor'), 'debe detectar caída al suelo');
});
