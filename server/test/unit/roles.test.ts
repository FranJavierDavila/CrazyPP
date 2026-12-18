import test from 'node:test';
import assert from 'node:assert/strict';
import { applyTeamRotation, assignSlotsForTable, type RoleMember } from '../../src/rooms/roles.js';

test('roles: assignSlotsForTable y rotación relay tras N puntos', () => {
  const members: RoleMember[] = [
    { sid: 'a1', team: 'A', role: 'active_player', slot: '', tableId: 0, pointsPlayedOnTurn: 0 },
    { sid: 'a2', team: 'A', role: 'bench', slot: '', tableId: 0, pointsPlayedOnTurn: 0 },
    { sid: 'b1', team: 'B', role: 'active_player', slot: '', tableId: 0, pointsPlayedOnTurn: 0 },
    { sid: 'b2', team: 'B', role: 'spectator', slot: '', tableId: 0, pointsPlayedOnTurn: 0 },
  ];
  assignSlotsForTable(members, 0);
  assert.equal(members[0].slot, 'player');
  assert.equal(members[1].slot, 'bench');
  assert.equal(members[2].slot, 'ai');
  assert.equal(members[3].slot, 'spectator');

  // Punto 1 (rotateEveryPoints = 2): todavía no rota
  const c1 = applyTeamRotation(members, 0, { policy: 'relay', rotateEveryPoints: 2, maxActivePerTeamPerTable: 1 }, 'point');
  assert.equal(c1, false);
  assert.equal(members[0].role, 'active_player');

  // Punto 2: rota a1 -> bench y a2 -> active_player
  const c2 = applyTeamRotation(members, 0, { policy: 'relay', rotateEveryPoints: 2, maxActivePerTeamPerTable: 1 }, 'point');
  assert.equal(c2, true);
  assert.equal(members[0].role, 'bench');
  assert.equal(members[1].role, 'active_player');
  assert.equal(members[1].slot, 'player');
  // b2 es spectator, no bench, así que b1 no rota
  assert.equal(members[2].role, 'active_player');
});
